#!/usr/bin/env node
// evidence.mjs: build the folder that blind judges see, and check that it does not tell them which version is newer.
//
//   build <project> <new-folder> --files <a,b,folder> [--checks <gate-report.json>]
//   check <evidence-dir> [--pair <other-evidence-dir>]
//
// Layout: manifest.json ({ "language", "files" }), files/ (the code), checks.json (the gate report, without times).
// --pair compares two versions. A name such as "v2" is harmless when both have it, and a clue when only one does.
//
// Every finding is a "block" (fix it before any judge sees the folder) or a "warn" (look at it and decide).
// Exit codes: 0 no blocks, 1 blocked, 2 bad input. This finds common clues. It cannot prove that a folder is blind.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { exclusionReason, isInside, requireEmptyFolder } from './gate.mjs';
import { CliError, parseJson, printJson, readJson, readText, requirePositionals, runCli, splitList } from './lib/cli.mjs';
import { CLIMB_FOLDER, watched } from './lib/events.mjs';
import { stripAnsi } from './lib/process.mjs';
import { containsSecret, redactText } from './lib/redact.mjs';

const CODE = 'files/';
const REPORTS = ['manifest.json', 'checks.json'];
// One date for every file, because a copy can keep the time of the last edit.
const FIXED_TIME = new Date('2000-01-01T00:00:00Z');
const INSTRUCTIONS = new Set(['claude.md', 'agents.md', 'gemini.md', '.cursorrules', 'copilot-instructions.md']);

const VERSION_WORD = /(?:^|[^a-z0-9])(?:old|new|newer|before|after|fixed|patched|orig|original|backup|baseline|v\d+|round[-_ ]?\d+)(?=$|[^a-z0-9])/i;
const VERSION_KEY = /^(?:version|commit|branch|author|round|label|date|time(?!out)|created|modified|updated|mtime)/i;
const DATE = /\b20\d\d-[01]\d-[0-3]\d/;
const DIFF = /^(?:diff --git |index [0-9a-f]{7,}\.\.[0-9a-f]{7,}|@@ -\d+(?:,\d+)? \+\d+|<{7} |>{7} )/m;
const COMMENT = /(?:^|\s)(?:#|\/\/|\/\*|\*|--|<!--)\s*(.+)$/;
const CHANGE_NOTE = /\b(?:fix(?:ed|es)?|bug ?fix|previously|formerly|no longer|used to|refactor(?:ed)?|improved|now (?:handles|returns|checks|uses|raises)|(?:old|new|previous) (?:version|code|behaviou?r)|round \d)\b/i;

const isFolder = dir => fs.existsSync(dir) && fs.statSync(dir).isDirectory();

/** Every entry below a folder with forward slashes. Links and other special entries are listed, never followed. */
function listEntries(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const name = `${prefix}${entry.name}`;
    return entry.isDirectory() ? listEntries(path.join(dir, entry.name), `${name}/`) : [{ name, regular: entry.isFile() }];
  });
}

function reasonToLeaveOut(name) {
  const parts = name.split('/');
  if (INSTRUCTIONS.has(parts.at(-1).toLowerCase())) return 'agent instructions';
  // The notes, reports and event log of a climb say which version is newer.
  if (parts.includes(CLIMB_FOLDER)) return 'notes of the climb';
  return parts.map(exclusionReason).find(Boolean) ?? null;
}

// ---------- check one folder ----------

/** All names and values in a JSON value, as [name, value] pairs. */
function leaves(node, name = '') {
  if (node === null || typeof node !== 'object') return [[name, String(node)]];
  return Object.entries(node).flatMap(([key, value]) => leaves(value, Array.isArray(node) ? name : key));
}

function checkManifest(text, present, add) {
  const manifest = parseJson(text, 'manifest.json');
  if (!Array.isArray(manifest?.files)) throw new CliError('"files" must be a list of paths');
  const listed = manifest.files.map(entry => (typeof entry === 'string' ? entry : entry?.path));
  listed.filter(name => !present.includes(name)).forEach(name => add('block', 'manifest.json', `lists a file that is not in files/: ${name}`));
  present.filter(name => !listed.includes(name)).forEach(name => add('block', `${CODE}${name}`, 'is not listed in manifest.json'));
  const details = manifest.files.filter(entry => typeof entry !== 'string').map(entry => ({ ...entry, path: undefined }));
  for (const [key, value] of leaves({ ...manifest, files: details })) {
    if (VERSION_KEY.test(key) || VERSION_WORD.test(value) || DATE.test(value)) add('block', 'manifest.json', `"${key}" can show which version is newer`);
  }
}

function checkReport(text, add) {
  const report = parseJson(text, 'checks.json');
  if (report?.status !== 'passed') add('warn', 'checks.json', 'the gate has not passed, so a council is too early for a climb');
  if (DATE.test(text)) add('warn', 'checks.json', 'holds a date');
}

/** A broken report is a finding, so that the other findings still show. */
function checkJson(check, name, add) {
  try {
    check();
  } catch (error) {
    if (!(error instanceof CliError)) throw error;
    add('block', name, error.message);
  }
}

function inspect(dir) {
  if (!isFolder(dir)) throw new CliError(`evidence folder not found: ${dir}`);
  const findings = [];
  const add = (level, where, detail) => findings.push({ level, evidence: dir, where, detail });
  if (VERSION_WORD.test(path.basename(path.resolve(dir)))) {
    add('warn', '.', 'folder name may hint at which version is newer; prefer neutral names such as cand_a and cand_b');
  }
  const entries = listEntries(dir);
  entries.filter(({ regular }) => !regular).forEach(({ name }) => add('block', name, 'is a link or a special file'));
  const names = entries.filter(({ regular }) => regular).map(({ name }) => name);
  const texts = new Map(names.map(name => [name, readText(path.join(dir, name), 'evidence file')]));
  for (const [name, text] of texts) {
    const reason = reasonToLeaveOut(name);
    if (reason) add('block', name, `does not belong in evidence: ${reason}`);
    if (!name.startsWith(CODE) && !REPORTS.includes(name)) add('block', name, 'is outside files/ and is not a known report');
    if (DIFF.test(text)) add('block', name, 'holds a diff or a merge conflict');
    if (containsSecret(text)) add('block', name, 'looks like it holds a key or token');
  }
  const present = names.filter(name => name.startsWith(CODE)).map(name => name.slice(CODE.length));
  if (!present.length) add('block', CODE, 'holds no files');
  if (texts.has('manifest.json')) checkJson(() => checkManifest(texts.get('manifest.json'), present, add), 'manifest.json', add);
  else add('block', 'manifest.json', 'is missing');
  if (texts.has('checks.json')) checkJson(() => checkReport(texts.get('checks.json'), add), 'checks.json', add);
  else add('warn', 'checks.json', 'is missing, so judges will not see what the gate proved');
  return { dir, findings, code: new Map(present.map(name => [name, texts.get(`${CODE}${name}`)])) };
}

// ---------- check a pair ----------

/** Clues in one version that the other version does not have. */
function oneSidedClues({ dir, code }, other) {
  const findings = [];
  for (const [name, text] of code) {
    const where = `${CODE}${name}`;
    if (VERSION_WORD.test(name) && !other.code.has(name)) {
      findings.push({ level: 'block', evidence: dir, where, detail: 'only this version has this file, and its name hints at which one is newer' });
    }
    const otherLines = new Set((other.code.get(name) ?? '').split(/\r?\n/).map(line => line.trim()));
    text.split(/\r?\n/).forEach((line, index) => {
      if (otherLines.has(line.trim()) || !CHANGE_NOTE.test(COMMENT.exec(line)?.[1] ?? '')) return;
      findings.push({ level: 'warn', evidence: dir, where: `${where}:${index + 1}`, detail: 'only this version has this comment, and it reads like a note about a change' });
    });
  }
  return findings;
}

function isSameCode(first, second) {
  return first.code.size === second.code.size && [...first.code].every(([name, text]) => second.code.get(name) === text);
}

function pairFindings(first, second) {
  const same = isSameCode(first, second)
    ? [{ level: 'block', evidence: second.dir, where: CODE, detail: 'both versions hold the same code, so there is nothing to compare' }]
    : [];
  return [...same, ...oneSidedClues(first, second), ...oneSidedClues(second, first)];
}

const nameWarnings = ({ dir, code }) => [...code.keys()].filter(name => VERSION_WORD.test(name))
  .map(name => ({ level: 'warn', evidence: dir, where: `${CODE}${name}`, detail: 'the name may hint at a version. Check both versions with --pair.' }));

export function checkEvidence(dir, pairDir) {
  const own = inspect(dir);
  const other = pairDir === undefined ? null : inspect(pairDir);
  const findings = other
    ? [...own.findings, ...other.findings, ...pairFindings(own, other)]
    : [...own.findings, ...nameWarnings(own)];
  return { ready: !findings.some(({ level }) => level === 'block'), findings };
}

// ---------- build ----------

/** The files behind one --files entry, by their path in the project. Folders skip what must not leave the project. */
function collect(project, entry) {
  const target = path.resolve(project, entry);
  if (!fs.existsSync(target)) throw new CliError(`not found in the project: ${entry}`);
  if (!isInside(project, target) || !isInside(fs.realpathSync.native(project), fs.realpathSync.native(target))) {
    throw new CliError(`outside the project: ${entry}`);
  }
  const name = path.relative(project, target).split(path.sep).join('/');
  if (isFolder(target)) {
    return listEntries(target, name && `${name}/`).filter(item => item.regular && !reasonToLeaveOut(item.name)).map(item => item.name);
  }
  const reason = reasonToLeaveOut(name);
  if (reason) throw new CliError(`${entry} does not belong in evidence: ${reason}`);
  return [name];
}

/** Folder names such as "app-round-2" show up in test output, so the project's own path becomes a dot. */
function withoutPath(text, project) {
  const paths = [path.resolve(project), fs.realpathSync.native(project)];
  return paths.flatMap(item => [item, item.replaceAll('\\', '/'), item.replaceAll('\\', '\\\\')])
    .reduce((result, item) => result.replaceAll(item, '.'), text);
}

/** Keep what a check proved. Drop times, hashes and color codes, which add noise or differ between runs. */
function cleanReport(reportFile, project) {
  const report = readJson(reportFile, 'gate report');
  if (!Array.isArray(report?.checks) || !['passed', 'failed'].includes(report.status)) {
    throw new CliError('--checks needs a gate.mjs report that says passed or failed');
  }
  const clean = (text = '') => redactText(withoutPath(stripAnsi(text), project));
  const checks = report.checks.map(({ name, status, failures, stdout, stderr }) => ({ name, status, failures, stdout: clean(stdout), stderr: clean(stderr) }));
  return { status: report.status, failures: report.failures, checks };
}

function writeEvidence(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  fs.utimesSync(file, FIXED_TIME, FIXED_TIME);
}

const asJson = value => `${JSON.stringify(value, null, 2)}\n`;

export function buildEvidence(projectDir, outDir, { files, checksFile }) {
  if (!isFolder(projectDir)) throw new CliError(`project folder not found: ${projectDir}`);
  if (!files.length) throw new CliError('--files needs at least one file or folder');
  requireEmptyFolder(outDir);
  const project = path.resolve(projectDir);
  const names = [...new Set(files.flatMap(entry => collect(project, entry)))].sort();
  if (!names.length) throw new CliError('--files matched no files that may leave the project');
  const report = checksFile === undefined ? null : cleanReport(checksFile, project);
  const language = [...new Set(names.map(name => path.extname(name).slice(1)).filter(Boolean))].join(', ');
  names.forEach(name => writeEvidence(path.join(outDir, CODE, name), fs.readFileSync(path.join(project, name))));
  writeEvidence(path.join(outDir, 'manifest.json'), asJson({ language, files: names }));
  if (report) writeEvidence(path.join(outDir, 'checks.json'), asJson(report));
  return { evidence: path.resolve(outDir), files: names, ...checkEvidence(outDir) };
}

// ---------- commands ----------

const text = { type: 'string' };

/** What the event log keeps of a command. */
const summary = command => ({ ready, findings }) => {
  const status = findings.length ? 'warn' : 'passed';
  return { status: ready ? status : 'failed', command, ready, findings: findings.length };
};

await runCli(import.meta.url, 'evidence.mjs', {
  async build(args) {
    const { values, positionals } = parseArgs({ args, options: { files: { type: 'string', multiple: true }, checks: text }, allowPositionals: true });
    const [project, outDir] = requirePositionals(positionals, ['project', 'new-folder']);
    const run = () => buildEvidence(project, outDir, { files: (values.files ?? []).flatMap(splitList), checksFile: values.checks });
    const result = await watched('evidence', { projectDir: project, describe: summary('build') }, run);
    printJson(result);
    return result.ready ? 0 : 1;
  },
  async check(args) {
    const { values, positionals } = parseArgs({ args, options: { pair: text }, allowPositionals: true });
    const [dir] = requirePositionals(positionals, ['evidence-dir']);
    const result = await watched('evidence', { describe: summary('check') }, () => checkEvidence(dir, values.pair));
    printJson(result);
    return result.ready ? 0 : 1;
  },
});
