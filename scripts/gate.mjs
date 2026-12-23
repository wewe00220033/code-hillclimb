#!/usr/bin/env node
// gate.mjs: the deterministic gate. No models, no network, no Git commands.
//
//   lock     <config.json> <lock.json> [--relock "why"]    hash the config and every locked file
//   verify   <config.json> <lock.json> [--report out.json] check the hashes, then run every check
//   snapshot <src-dir> <dst-dir>                           copy a project to a new, isolated folder
//
// Exit codes: 0 passed, 1 a check failed, 2 bad input, 3 a locked file changed.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, readJson, requirePositionals, runCli } from './lib/cli.mjs';
import { runProcess } from './lib/process.mjs';

const EXIT = { passed: 0, failed: 1, tampered: 3 };

const GENERATED = new Set(['.git', 'node_modules', '__pycache__', '.pytest_cache', '.venv', 'venv']);
const AGENT_CONFIG = new Set(['.claude', '.codex', '.cursor', '.gemini', '.opencode', 'opencode.json', 'opencode.jsonc', '.mcp.json']);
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

function validateCheck(check) {
  if (!isText(check?.name)) throw new CliError('every check needs a name');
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
  if (!Array.isArray(config.lock) || !config.lock.length || !config.lock.every(isText)) {
    throw new CliError('config "lock" must list at least one file or folder');
  }
  if (!Array.isArray(config.checks) || !config.checks.length) throw new CliError('config "checks" must list at least one check');
  config.checks.forEach(validateCheck);
  if (new Set(config.checks.map(check => check.name)).size !== config.checks.length) throw new CliError('check names must be unique');
  const root = path.resolve(path.dirname(file), config.root ?? '.');
  relativeTo(root, file);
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

function filesUnder(target) {
  const stat = fs.lstatSync(target);
  if (stat.isSymbolicLink()) throw new CliError(`cannot lock a link: ${target}`);
  if (!stat.isDirectory()) return [target];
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

async function runCheck(check, root) {
  const started = Date.now();
  const cwd = path.resolve(root, check.cwd ?? '.');
  const result = await runProcess(check.command, { cwd, timeoutMs: check.timeoutMs });
  const failures = countFailures(check, result);
  const { timedOut, ...run } = result;
  return { name: check.name, status: statusOf({ error: run.error, timedOut, failures }), failures, durationMs: Date.now() - started, ...run };
}

/** One at a time: checks often share build folders, ports or a database. */
async function runChecks(config) {
  const results = [];
  for (const check of config.checks) results.push(await runCheck(check, config.root));
  return results;
}

/** Hashes are checked before the checks run, and again after, because a check can rewrite a locked file. */
export async function verify(configPath, lockPath) {
  const lock = loadLock(lockPath);
  const lockSha256 = sha256(lockPath);
  if (!fs.existsSync(configPath)) throw new CliError(`config not found: ${configPath}`);
  if (sha256(configPath) !== lock.configSha256) {
    return { status: 'tampered', lockSha256, changes: { modified: ['(gate config)'], deleted: [], added: [] }, checks: [] };
  }
  const config = loadConfig(configPath);
  const before = changesSince(lock, config.root);
  if (hasChanges(before)) return { status: 'tampered', lockSha256, changes: before, checks: [] };
  const checks = await runChecks(config);
  const changes = changesSince(lock, config.root);
  const failures = checks.reduce((sum, check) => sum + check.failures, 0);
  if (hasChanges(changes)) return { status: 'tampered', lockSha256, changes, failures, checks };
  return { status: failures ? 'failed' : 'passed', lockSha256, failures, checks };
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

/** Only ever reads the source and only ever writes to a new or empty target. */
export function snapshot(sourceDir, targetDir) {
  if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) throw new CliError(`source folder not found: ${sourceDir}`);
  const source = fs.realpathSync.native(sourceDir);
  const target = realTarget(path.resolve(targetDir));
  if (isInside(source, target) || isInside(target, source)) throw new CliError('the source and the snapshot must not contain each other');
  requireEmptyFolder(target);
  const result = { source, target, copied: 0, excluded: [] };
  copyTree(source, target, source, result);
  return result;
}

// ---------- commands ----------

await runCli(import.meta.url, 'gate.mjs', {
  lock(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { relock: { type: 'string' } } });
    const [config, lock] = requirePositionals(positionals, ['config.json', 'lock.json']);
    const { files, reason } = createLock(config, lock, values.relock);
    printJson({ status: 'locked', lock: path.resolve(lock), lockSha256: sha256(lock), reason, files: Object.keys(files) });
  },
  async verify(args) {
    const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { report: { type: 'string' } } });
    const [config, lock] = requirePositionals(positionals, ['config.json', 'lock.json']);
    const report = await verify(config, lock);
    if (values.report) writeJson(values.report, report);
    printJson(report);
    return EXIT[report.status];
  },
  snapshot(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    printJson(snapshot(...requirePositionals(positionals, ['src-dir', 'dst-dir'])));
  },
});
