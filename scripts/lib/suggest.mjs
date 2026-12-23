// Suggest a gate config from the tests a project already has. Only ever reads the project.
import fs from 'node:fs';
import path from 'node:path';
import { CliError, readJson } from './cli.mjs';
import { findOnPath } from './tools.mjs';

const NODE_TEST = /(?:^|\/)test\/.*\.[cm]?[jt]s$|\.test\.[cm]?[jt]s$/;
const PYTHON_TEST = /(?:^|\/)tests\/.*\.py$|(?:^|\/)(?:test_[^/]*|[^/]*_test)\.py$/;
const PYTHON_SETTINGS = ['pyproject.toml', 'pytest.ini', 'conftest.py'];
const TEST_FOLDER = /^(?:.*?\/)?tests?(?=\/)/;
const TEST_TIMEOUT_MS = 300_000;

const NODE_CHECK = { name: 'node tests', command: ['node', '--test'], timeoutMs: TEST_TIMEOUT_MS };
const PYTHON_CHECK = {
  name: 'python tests',
  command: ['python', '-B', '-m', 'pytest', '-q', '-p', 'no:cacheprovider'],
  timeoutMs: TEST_TIMEOUT_MS,
  failuresPattern: '(\\d+) failed',
};
const SECRETS_CHECK = { name: 'secrets', command: 'gitleaks dir . --redact --no-banner' };

/** Every file of the project itself, with forward slashes. Hidden folders and installed packages are left out. */
function projectFiles(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.isFile()) return [prefix + entry.name];
    if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules') return [];
    const folder = path.join(dir, entry.name);
    const isVirtualEnvironment = fs.existsSync(path.join(folder, 'pyvenv.cfg'));
    return isVirtualEnvironment ? [] : projectFiles(folder, `${prefix}${entry.name}/`);
  });
}

/** A test folder is locked as a whole, so its fixtures and any new file in it count too. */
const lockEntry = file => file.match(TEST_FOLDER)?.[0] ?? file;

/** `node --test` can pass without running anything when the tests belong to another runner. */
function nodeNotes(dir) {
  const script = readJson(path.join(dir, 'package.json'), 'package.json')?.scripts?.test;
  if (!script || /\bnode\b.*--test\b/.test(script)) return [];
  return [`package.json runs its tests with "${script}", not with "node --test". Change the command if that is the right one.`];
}

function nodePart(dir, files) {
  const tests = files.includes('package.json') ? files.filter(file => NODE_TEST.test(file)) : [];
  return tests.length ? { lock: tests, check: NODE_CHECK, notes: nodeNotes(dir) } : null;
}

function pythonPart(files) {
  const tests = files.filter(file => PYTHON_TEST.test(file));
  if (!tests.length && !files.includes('pyproject.toml')) return null;
  const notes = tests.length ? [] : ['pyproject.toml is there, but no Python tests were found. pytest fails until there is one.'];
  return { lock: [...tests, ...PYTHON_SETTINGS.filter(name => files.includes(name))], check: PYTHON_CHECK, notes };
}

/** `configDir` is where the config will be saved, because "root" is relative to it. */
export function suggestConfig(projectDir, configDir) {
  const dir = path.resolve(projectDir);
  const files = projectFiles(dir).sort();
  const parts = [nodePart(dir, files), pythonPart(files)].filter(Boolean);
  if (!parts.length) throw new CliError(`no Node or Python tests found in ${dir}. Write one first, or start from assets/verify.example.json.`);
  const config = {
    root: path.relative(configDir, dir).split(path.sep).join('/') || '.',
    lock: [...new Set(parts.flatMap(part => part.lock).map(lockEntry))],
    checks: [...parts.map(part => part.check), ...(findOnPath('gitleaks') ? [SECRETS_CHECK] : [])],
  };
  return { config, notes: parts.flatMap(part => part.notes) };
}
