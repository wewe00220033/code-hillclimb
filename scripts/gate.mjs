#!/usr/bin/env node
// gate.mjs: the deterministic gate. No models and no network.
//
//   init     <project-dir> [--out <verify.json>]           suggest a config from the tests that are there, and print it.
//                                                          Without --out, "root" fits <project-dir>/.code-hillclimb/verify.json
//   lock     <config.json> <lock.json> [--relock "why"]    hash the config and every locked file
//   verify   <config.json> <lock.json> [--report out.json] check the hashes, then run every check
//            [--expect <files>] [--expect-lines n] [--base <commit>]   warn when the change is bigger than the request
//   holdout  <config.json> <lock.json> <project> [--report private.json]
//                                                          run tests the builder never sees, and print only the result
//   snapshot <src-dir> <dst-dir>                           copy a project to a new, isolated folder
//   schema                                                 print the verify.json schema and a complete example
//   prove-fix <config.json> <lock.json> [--base <commit>]  prove locked tests fail on base (default HEAD~1) and pass on HEAD
//
// Git is only read (--expect and prove-fix); nothing is checked out or reset. Exit codes: 0 passed, 1 failed, 2 bad input, 3 tampered.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { changeWarnings, measureChange } from './lib/change.mjs';
import { CliError, printJson, readJson, requirePositionals, runCli, splitList, wholeNumber } from './lib/cli.mjs';
import { CLIMB_FOLDER, EVENTS_FILE, EVENTS_VARIABLE, gateSummary, watched } from './lib/events.mjs';
import { runProcess, stripAnsi } from './lib/process.mjs';
import { suggestConfig } from './lib/suggest.mjs';

const EXIT = { passed: 0, failed: 1, tampered: 3 };
// A summary can come before a long list of details, so failures are counted in far more output than the report keeps.
const COUNTED_OUTPUT = 5_000_000;
const REPORTED_OUTPUT = 8_000;
const MAX_FAILURE_LINES = 10;
const MAX_FAILURE_LINE = 240;
// Best first. A failing test's name says the most, and a log can hold many ERROR lines before the first name.
const FAILED_TEST = /\bFAILED |\bnot ok |✖ /;
const ERROR_LINE = /\bERROR /;
const FAILURE_DETAIL = /AssertionError|Traceback|(?:Error|Exception): /;
const SHELL_FOLDERS = ['PWD', 'OLDPWD', 'INIT_CWD'];

const GENERATED = new Set(['.git', 'node_modules', '__pycache__', '.pytest_cache', '.venv', 'venv']);
const AGENT_CONFIG = new Set([
  '.claude', '.codex', '.cursor', '.gemini', '.opencode', 'opencode.json', 'opencode.jsonc', '.mcp.json',
  'claude.md', 'agents.md', 'gemini.md', '.cursorrules', 'copilot-instructions.md',
]);
const SENSITIVE = [
  /^\.env(\..+)?$/, /\.(pem|key|pfx|p12|jks|keystore)$/, /^id_(rsa|dsa|ecdsa|ed25519)/,
  /^\.(npmrc|pypirc|netrc|envrc|git-credentials|htpasswd)$/, /^credentials(\.json)?$/,
];
const ENV_SAMPLE = /^\.env\.(example|sample|template)$/;

// ---------- config ----------

const isText = value => typeof value === 'string' && value.trim() !== '';
const isCommand = value => isText(value) || (Array.isArray(value) && value.length > 0 && value.every(isText));

function assertPattern(check) {
  if (check.failuresPattern === undefined) return;
  try {
    new RegExp(check.failuresPattern);
  } catch (error) {
    throw new CliError(`check "${check.name}": failuresPattern is not a valid expression: ${error.message}`);
  }
}

const CONFIG_KEYS = new Set(['root', 'lock', 'checks']);
const CHECK_KEYS = new Set(['name', 'command', 'timeoutMs', 'cwd', 'failuresPattern']);

function rejectUnknownKeys(object, allowed, label) {
  if (!object || typeof object !== 'object' || Array.isArray(object)) throw new CliError(`${label} must be a JSON object`);
  const unknown = Object.keys(object).filter(key => !allowed.has(key));
  if (unknown.length) throw new CliError(`${label}: unknown key(s): ${unknown.join(', ')} (allowed: ${[...allowed].join(', ')})`);
}

function validateCheck(check) {
  if (!isText(check?.name)) throw new CliError('every check needs a name');
  rejectUnknownKeys(check, CHECK_KEYS, `check "${check.name}"`);
  if (!isCommand(check.command)) throw new CliError(`check "${check.name}": command must be text or a list of text`);
  if (check.timeoutMs !== undefined && !(Number.isInteger(check.timeoutMs) && check.timeoutMs > 0)) {
    throw new CliError(`check "${check.name}": timeoutMs must be a positive whole number`);
  }
  if (check.cwd !== undefined && !isText(check.cwd)) throw new CliError(`check "${check.name}": cwd must be text`);
  assertPattern(check);
}

export function loadConfig(configPath) {
  const file = path.resolve(configPath);
  const config = readJson(file, 'config');
  rejectUnknownKeys(config, CONFIG_KEYS, 'config');
  if (config.root !== undefined && !isText(config.root)) throw new CliError('config "root" must be text');
  if (!Array.isArray(config.lock) || !config.lock.length || !config.lock.every(isText)) {
    throw new CliError('config "lock" must list at least one file or folder');
  }
  if (!Array.isArray(config.checks) || !config.checks.length) throw new CliError('config "checks" must list at least one check');
  config.checks.forEach(validateCheck);
  if (new Set(config.checks.map(check => check.name)).size !== config.checks.length) throw new CliError('check names must be unique');
  const root = path.resolve(path.dirname(file), config.root ?? '.');
  return { file, root, lock: config.lock, checks: config.checks };
}

export function isInside(outer, inner) {
  const relative = path.relative(outer, inner);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

/** The path below the project root with forward slashes, so a lock also fits a snapshot of the project. */
function relativeTo(root, target) {
  if (!isInside(root, target)) throw new CliError(`path is outside the project root: ${target}`);
  return path.relative(root, target).split(path.sep).join('/');
}

// ---------- lock ----------

const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

/** The gate writes its own event log, so that file cannot count as a change to a locked project. */
function filesUnder(target) {
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) throw new CliError(`cannot lock a link: ${target}`);
  if (!stat.isDirectory()) return target.endsWith(path.sep + EVENTS_FILE) ? [] : [target];
  return fs.readdirSync(target).filter(name => !GENERATED.has(name)).sort()
    .flatMap(name => filesUnder(path.join(target, name)));
}

function hashLocked(root, entries) {
  const targets = entries.map(entry => path.resolve(root, entry));
  targets.forEach(target => relativeTo(root, target));
  const files = targets.filter(target => fs.existsSync(target)).flatMap(filesUnder);
  return Object.fromEntries(files.map(file => [relativeTo(root, file), sha256(file)]));
}

export function createLock(configPath, lockPath, relockReason) {
  if (fs.existsSync(lockPath) && !isText(relockReason)) {
    throw new CliError(`${lockPath} already exists. Pass --relock "why" to replace it on purpose.`);
  }
  const config = loadConfig(configPath);
  const missing = config.lock.filter(entry => !fs.existsSync(path.resolve(config.root, entry)));
  if (missing.length) throw new CliError(`locked path not found: ${missing.join(', ')}`);
  const files = hashLocked(config.root, config.lock);
  if (!Object.keys(files).length) throw new CliError('the locked paths hold no files');
  const lock = {
    version: 1,
    lockedAt: new Date().toISOString(),
    reason: relockReason ?? 'initial',
    configSha256: sha256(config.file),
    entries: config.lock,
    files,
  };
  writeJson(lockPath, lock);
  return lock;
}

function loadLock(lockPath) {
  const lock = readJson(lockPath, 'lock');
  if (lock.version !== 1 || !isText(lock.configSha256) || !Array.isArray(lock.entries) || !lock.files) {
    throw new CliError(`not a gate lock file: ${lockPath}`);
  }
  return lock;
}

function changesSince(lock, root) {
  const now = hashLocked(root, lock.entries);
  return {
    modified: Object.keys(lock.files).filter(file => now[file] && now[file] !== lock.files[file]),
    deleted: Object.keys(lock.files).filter(file => !now[file]),
    added: Object.keys(now).filter(file => !lock.files[file]),
  };
}

const hasChanges = changes => Object.values(changes).some(list => list.length > 0);

// ---------- checks ----------

/** A program can exit with 0 and still time out, when something it left behind keeps running. That is a failure too. */
function countFailures(check, { exitCode, timedOut, error, stdout, stderr }) {
  const matches = check.failuresPattern ? [...`${stdout}${stderr}`.matchAll(new RegExp(check.failuresPattern, 'g'))] : [];
  const reported = Number(matches.at(-1)?.[1] ?? 0) || 0;
  const finished = exitCode === 0 && !timedOut && !error;
  return finished ? reported : Math.max(1, reported);
}

function statusOf({ error, timedOut, failures }) {
  if (error) return 'error';
  if (timedOut) return 'timeout';
  return failures ? 'failed' : 'passed';
}

/** The few lines that say why a check failed, which hundreds of warnings can bury or push out of the report. */
function findFailureLines({ failuresPattern }, { stdout, stderr }) {
  const lines = stripAnsi(`${stdout}\n${stderr}`).split(/[\r\n]+/).map(line => line.trim());
  const patterns = [FAILED_TEST, ERROR_LINE, ...(failuresPattern ? [new RegExp(failuresPattern)] : []), FAILURE_DETAIL];
  const found = patterns.flatMap(pattern => lines.filter(line => pattern.test(line)));
  return [...new Set(found.map(line => line.slice(0, MAX_FAILURE_LINE)))].slice(0, MAX_FAILURE_LINES);
}

async function runCheck(check, root) {
  const started = Date.now();
  const cwd = path.resolve(root, check.cwd ?? '.');
  const result = await runProcess(check.command, { cwd, timeoutMs: check.timeoutMs, maxOutput: COUNTED_OUTPUT });
  const failures = countFailures(check, result);
  const failureLines = failures ? findFailureLines(check, result) : [];
  const { timedOut, ...run } = result;
  const [stdout, stderr] = [run.stdout, run.stderr].map(output => output.slice(-REPORTED_OUTPUT));
  const status = statusOf({ error: run.error, timedOut, failures });
  const report = { name: check.name, status, failures, durationMs: Date.now() - started, ...run, stdout, stderr };
  return failureLines.length ? { ...report, failureLines } : report;
}

/** One at a time: checks often share build folders, ports or a database. */
async function runChecks(config) {
  const results = [];
  for (const check of config.checks) results.push(await runCheck(check, config.root));
  return results;
}

/** The change is measured before the checks run, because a check can write files of its own. */
async function compareWithRequest(root, { base, expect, expectLines }) {
  const change = await measureChange(root, base);
  return { change, warnings: changeWarnings(change, { expect, expectLines }) };
}

/** Hashes are checked before the checks run, and again after, because a check can rewrite a locked file. */
export async function verify(configPath, lockPath, request) {
  const lock = loadLock(lockPath);
  const lockSha256 = sha256(lockPath);
  if (!fs.existsSync(configPath)) throw new CliError(`config not found: ${configPath}`);
  if (sha256(configPath) !== lock.configSha256) {
    return { status: 'tampered', lockSha256, changes: { modified: ['(gate config)'], deleted: [], added: [] }, checks: [] };
  }
  const config = loadConfig(configPath);
  const before = changesSince(lock, config.root);
  if (hasChanges(before)) return { status: 'tampered', lockSha256, changes: before, checks: [] };
  const growth = request && await compareWithRequest(config.root, request);
  const checks = await runChecks(config);
  const changes = changesSince(lock, config.root);
  const failures = checks.reduce((sum, check) => sum + check.failures, 0);
  if (hasChanges(changes)) return { status: 'tampered', lockSha256, changes, failures, checks };
  return { status: failures ? 'failed' : 'passed', lockSha256, failures, checks, ...growth };
}

// ---------- snapshot ----------

/** Why a file or folder with this name must not leave the project, or null. */
export function exclusionReason(name) {
  const lower = name.toLowerCase();
  if (GENERATED.has(lower)) return 'generated';
  if (AGENT_CONFIG.has(lower)) return 'agent-config';
  if (!ENV_SAMPLE.test(lower) && SENSITIVE.some(pattern => pattern.test(lower))) return 'sensitive';
  return null;
}

/** The real location of a path that may not exist yet, so links cannot hide an overlap. */
function realTarget(target) {
  if (fs.existsSync(target)) return fs.realpathSync.native(target);
  const parent = path.dirname(target);
  if (parent === target) throw new CliError(`drive not found: ${target}`);
  return path.join(realTarget(parent), path.basename(target));
}

export function requireEmptyFolder(target) {
  if (fs.existsSync(target) && (!fs.statSync(target).isDirectory() || fs.readdirSync(target).length)) {
    throw new CliError(`the target folder must be new or empty: ${target}`);
  }
}

/** Links can lead out of the project, and reading a pipe or a socket can wait forever. */
function specialKind(entry) {
  if (entry.isSymbolicLink()) return 'link';
  return entry.isFile() || entry.isDirectory() ? null : 'special';
}

function copyTree(from, to, base, result) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const source = path.join(from, entry.name);
    const reason = specialKind(entry) ?? exclusionReason(entry.name);
    if (reason) {
      result.excluded.push({ path: path.relative(base, source), reason });
    } else if (entry.isDirectory()) {
      copyTree(source, path.join(to, entry.name), base, result);
    } else {
      fs.copyFileSync(source, path.join(to, entry.name), fs.constants.COPYFILE_EXCL);
      result.copied += 1;
    }
  }
}

function requireFolder(dir) {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new CliError(`source folder not found: ${dir}`);
}

/** Only ever reads the source and only ever writes to a new or empty target. */
export function snapshot(sourceDir, targetDir) {
  requireFolder(sourceDir);
  const source = fs.realpathSync.native(sourceDir);
  const target = realTarget(path.resolve(targetDir));
  if (isInside(source, target) || isInside(target, source)) throw new CliError('the source and the snapshot must not contain each other');
  requireEmptyFolder(target);
  const result = { source, target, copied: 0, excluded: [] };
  copyTree(source, target, source, result);
  return result;
}

// ---------- holdout ----------

/** Compares real locations, so a link inside the project cannot make the hidden files look far away. */
function requireApart(projectDir, target, label) {
  const [project, other] = [projectDir, target].map(item => realTarget(path.resolve(item)));
  if (isInside(project, other) || isInside(other, project)) throw new CliError(`${label} must be outside the project, away from the builder`);
}

/** Puts the config and the locked files next to the copied code, where they sit next to their own config. */
function addHiddenFiles(root, copy, names) {
  for (const name of names) {
    fs.mkdirSync(path.dirname(path.join(copy, name)), { recursive: true });
    fs.copyFileSync(path.join(root, name), path.join(copy, name));
  }
}

/** A program that a check left running can hold files open, and then Windows refuses to delete them. */
function removeCopy(copy) {
  try {
    fs.rmSync(copy, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch (error) {
    console.error(`gate.mjs: a copy of the hidden tests is still there (${error.code}). Delete it: ${copy}`);
  }
}

/**
 * Runs hidden tests in a throwaway copy of the project. The originals are only read, and neither the project
 * nor the tested program is told where they are.
 */
export async function holdout(configPath, lockPath, projectDir) {
  const { file, root } = loadConfig(configPath);
  const folder = path.basename(path.dirname(file));
  if (root !== path.dirname(path.dirname(file))) throw new CliError('a holdout config needs "root": ".."');
  const lock = loadLock(lockPath);
  if (!Object.keys(lock.files).every(name => name.startsWith(`${folder}/`))) throw new CliError(`a holdout may lock only files in its own folder: ${folder}`);
  requireApart(projectDir, path.dirname(file), 'the holdout folder');
  requireApart(projectDir, lockPath, 'the holdout lock');
  const changes = changesSince(lock, root);
  if (hasChanges(changes)) return { status: 'tampered', changes, checks: [] };
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-'));
  // An interrupt ends this script at once, without reaching "finally".
  const cleanUp = () => removeCopy(temporary);
  process.once('exit', cleanUp);
  try {
    const copy = path.join(temporary, 'project');
    snapshot(projectDir, copy);
    if (fs.existsSync(path.join(copy, folder))) throw new CliError(`the project has its own ${folder}. Give the holdout folder another name.`);
    const config = path.relative(root, file);
    addHiddenFiles(root, copy, [config, ...Object.keys(lock.files)]);
    return await verify(path.join(copy, config), lockPath);
  } finally {
    process.off('exit', cleanUp);
    cleanUp();
  }
}

// ---------- prove-fix ----------

/** Describes the config rules that loadConfig enforces, for tools that build or check a config. */
function configSchema() {
  return {
    allowedKeys: [...CONFIG_KEYS],
    checkKeys: [...CHECK_KEYS],
    fields: {
      root: { type: 'string', required: false, default: '.', description: 'project root, relative to the config file' },
      lock: { type: 'array', items: 'string', minItems: 1, required: true, description: 'files or folders (inside root) to hash and protect' },
      checks: { type: 'array', minItems: 1, required: true, uniqueNames: true },
    },
    checks: {
      fields: {
        name: { type: 'string', required: true, unique: true },
        command: { type: ['string', 'array'], items: 'string', minItems: 1, required: true },
        timeoutMs: { type: 'integer', minimum: 1, required: false },
        cwd: { type: 'string', required: false, description: 'working folder, relative to root' },
        failuresPattern: { type: 'string', format: 'regex', captureGroup: 1, required: false },
      },
    },
    example: {
      root: '.',
      lock: ['test'],
      checks: [{ name: 'tests', command: ['node', '--test'], timeoutMs: 300000, cwd: '.', failuresPattern: '(\\d+) failed' }],
    },
  };
}

/** Runs a read-only git or tar command, or throws a CliError with what it said. */
async function runArchiveTool(command, cwd) {
  const { exitCode, error, stderr } = await runProcess(command, { cwd });
  if (exitCode !== 0 || error) throw new CliError(`${command[0]} failed: ${error ?? (stderr.trim() || `exit ${exitCode}`)}`);
}

async function gitRootOf(root) {
  const { exitCode, error, stdout, stderr } = await runProcess(['git', 'rev-parse', '--show-toplevel'], { cwd: root });
  if (exitCode !== 0 || error) throw new CliError(`prove-fix needs a Git repository: ${error ?? (stderr.trim() || `exit ${exitCode}`)}`);
  return path.resolve(root, stdout.trim());
}

/** Unpacks <commit> into a throwaway folder without touching the user's working tree. */
async function extractCommit(root, commit, temporary) {
  const repoRoot = await gitRootOf(root);
  const extractDir = path.join(temporary, 'repo');
  const tarFile = path.join(temporary, 'base.tar');
  fs.mkdirSync(extractDir, { recursive: true });
  await runArchiveTool(['git', 'archive', '--format=tar', '--output', tarFile, commit], root);
  await runArchiveTool(['tar', '-xf', tarFile, '-C', extractDir], root);
  return path.resolve(extractDir, path.relative(fs.realpathSync.native(repoRoot), fs.realpathSync.native(root)));
}

/**
 * Runs the same config and locked files on <commit>, to show the tests fail without the fix.
 * The current config and lock are only read, and the temporary copy is always removed.
 */
export async function proveFix(configPath, lockPath, base = 'HEAD~1') {
  const head = await verify(configPath, lockPath);
  if (head.status !== 'passed') {
    const status = head.status === 'tampered' ? 'tampered' : 'head_failed';
    return { report: { status, base, headStatus: head.status, headFailures: head.failures ?? 0 }, code: EXIT[head.status] };
  }
  const { file, root } = loadConfig(configPath);
  const lock = loadLock(lockPath);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-prove-fix-'));
  const cleanUp = () => removeCopy(temporary);
  process.once('exit', cleanUp);
  try {
    const baseRoot = await extractCommit(root, base, temporary);
    // Put the config where its own relative "root" lands on baseRoot, byte for byte so the lock hash still fits.
    const baseConfig = path.resolve(baseRoot, path.relative(root, path.dirname(file)), path.basename(file));
    if (!isInside(temporary, baseConfig)) throw new CliError(`config folder is too far outside the project root: ${file}`);
    // Drop old copies of locked entries first, so stale tests from base cannot count as extra locked files.
    for (const entry of lock.entries) {
      const target = path.resolve(baseRoot, entry);
      relativeTo(baseRoot, target);
      fs.rmSync(target, { recursive: true, force: true });
    }
    fs.mkdirSync(path.dirname(baseConfig), { recursive: true });
    fs.copyFileSync(file, baseConfig);
    addHiddenFiles(root, baseRoot, Object.keys(lock.files));
    const result = await verify(baseConfig, lockPath);
    const headFields = { headStatus: 'passed', headFailures: 0 };
    if (result.status === 'failed') {
      return { report: { status: 'proven', base, baseStatus: 'failed', baseFailures: result.failures, ...headFields }, code: 0 };
    }
    if (result.status === 'passed') {
      return {
        report: {
          status: 'unproven',
          reason: 'locked checks already passed on base commit',
          base,
          baseStatus: 'passed',
          baseFailures: 0,
          ...headFields,
        },
        code: 1,
      };
    }
    return { report: { status: 'tampered', base, baseStatus: result.status, ...headFields }, code: 3 };
  } finally {
    process.off('exit', cleanUp);
    cleanUp();
  }
}

// ---------- commands ----------

const text = { type: 'string' };

/** The project a config belongs to, for the event log. A config usually sits in the project's .code-hillclimb folder. */
function projectOf(configPath) {
  const folder = path.dirname(path.resolve(configPath));
  return path.basename(folder) === CLIMB_FOLDER ? path.dirname(folder) : folder;
}

await runCli(import.meta.url, 'gate.mjs', {
  async init(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { out: text } });
    const [project] = requirePositionals(positionals, ['project-dir']);
    if (values.out !== undefined && !isText(values.out)) throw new CliError('--out needs a file name');
    if (values.out && fs.existsSync(values.out)) throw new CliError(`${values.out} already exists, and init never replaces a file`);
    requireFolder(project);
    const out = path.resolve(values.out ?? path.join(project, CLIMB_FOLDER, 'verify.json'));
    const describe = ({ config }) => ({ status: 'passed', checks: config.checks.map(({ name }) => ({ name })) });
    const { config, notes } = await watched('init', { projectDir: project, describe }, () => suggestConfig(project, path.dirname(out)));
    if (values.out) writeJson(out, config);
    notes.forEach(note => console.error(`gate.mjs: ${note}`));
    printJson(config);
  },
  /** The event says only that a lock was made: the config may be the one for the hidden tests. */
  async lock(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { relock: text } });
    const [config, lock] = requirePositionals(positionals, ['config.json', 'lock.json']);
    const describe = () => ({ status: 'passed' });
    const { files, reason } = await watched('lock', { projectDir: projectOf(config), describe }, () => createLock(config, lock, values.relock));
    printJson({ status: 'locked', lock: path.resolve(lock), lockSha256: sha256(lock), reason, files: Object.keys(files) });
  },
  async verify(args) {
    const options = { report: text, expect: { type: 'string', multiple: true }, 'expect-lines': text, base: { type: 'string', default: 'HEAD' } };
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options });
    const [config, lock] = requirePositionals(positionals, ['config.json', 'lock.json']);
    const request = { base: values.base, expect: (values.expect ?? []).flatMap(splitList), expectLines: wholeNumber(values['expect-lines'], '--expect-lines', 0) };
    if (!request.expect.length && request.expectLines !== undefined) throw new CliError('--expect-lines needs --expect with the files of the request');
    const run = () => verify(config, lock, request.expect.length ? request : undefined);
    const report = await watched('gate', { projectDir: projectOf(config), describe: gateSummary }, run);
    if (values.report) writeJson(values.report, report);
    printJson(report);
    return EXIT[report.status];
  },
  /** Prints the status alone. Names, output and even the number of failures would help a builder guess the tests. */
  async holdout(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { report: text } });
    const [config, lock, project] = requirePositionals(positionals, ['config.json', 'lock.json', 'project']);
    if (values.report) requireApart(project, values.report, 'the holdout report');
    // Without "describe", the event holds the status alone.
    const report = await watched('holdout', { projectDir: project }, () => {
      // Shells and npm export the folder they were started in, and a check would inherit it.
      // A hidden test that uses these scripts would also write what it does to the event log.
      [...SHELL_FOLDERS, EVENTS_VARIABLE].forEach(name => delete process.env[name]);
      return holdout(config, lock, project);
    });
    if (values.report) writeJson(values.report, { hidden: true, ...report });
    printJson({ status: report.status });
    return EXIT[report.status];
  },
  async snapshot(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    const [source, target] = requirePositionals(positionals, ['src-dir', 'dst-dir']);
    const describe = ({ copied, excluded }) => ({ status: 'passed', copied, excluded: excluded.length });
    printJson(await watched('snapshot', { projectDir: source, describe }, () => snapshot(source, target)));
  },
  async schema(args) {
    parseArgs({ args, allowPositionals: false });
    printJson(configSchema());
  },
  async 'prove-fix'(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { base: text } });
    const [config, lock] = requirePositionals(positionals, ['config.json', 'lock.json']);
    const base = values.base ?? 'HEAD~1';
    if (!isText(base)) throw new CliError('--base needs a Git commit');
    const describe = ({ report }) => ({ status: report.status === 'proven' ? 'passed' : 'failed', base: report.base, proveStatus: report.status });
    const { report, code } = await watched('prove-fix', { projectDir: projectOf(config), describe }, () => proveFix(config, lock, base));
    printJson(report);
    return code;
  },
});
