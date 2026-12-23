import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../scripts/gate.mjs';

const script = fileURLToPath(new URL('../scripts/gate.mjs', import.meta.url));
const NODE = process.execPath;

function run(...args) {
  const out = spawnSync(NODE, [script, ...args], { encoding: 'utf8' });
  return { code: out.status, stderr: out.stderr, json: out.stdout.trim() ? JSON.parse(out.stdout) : null };
}

function write(root, files) {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
}

/** A tiny project whose one locked test really runs the code. The lock sits outside the project. */
function project(t, { checks, files = {} } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-gate-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const root = path.join(base, 'app');
  write(root, {
    'src/add.cjs': 'module.exports = (a, b) => a + b;\n',
    'test/add.cjs': "const add = require('../src/add.cjs');\nif (add(2, 2) !== 4) { console.error('2 failed'); process.exit(1); }\nconsole.log('ok');\n",
    'verify.json': JSON.stringify({ lock: ['test'], checks: checks ?? [{ name: 'tests', command: [NODE, 'test/add.cjs'] }] }),
    ...files,
  });
  return { base, root, config: path.join(root, 'verify.json'), lock: path.join(base, 'gate.lock.json') };
}

function locked(t, options) {
  const setup = project(t, options);
  const out = run('lock', setup.config, setup.lock);
  assert.equal(out.code, 0, out.stderr);
  return setup;
}

/** Every file below a folder with its content, to prove nothing was touched. */
function contents(root) {
  return Object.fromEntries(fs.readdirSync(root, { recursive: true }).map(String).sort()
    .filter(name => fs.statSync(path.join(root, name)).isFile())
    .map(name => [name.replaceAll('\\', '/'), fs.readFileSync(path.join(root, name), 'utf8')]));
}

test('verify: passes and writes the same report to a file', t => {
  const { base, config, lock } = locked(t);
  const reportFile = path.join(base, 'out', 'report.json');
  const { code, json } = run('verify', config, lock, '--report', reportFile);
  assert.equal(code, 0);
  assert.equal(json.status, 'passed');
  assert.equal(json.failures, 0);
  assert.match(json.checks[0].stdout, /ok/);
  assert.deepEqual(JSON.parse(fs.readFileSync(reportFile, 'utf8')), json);
});

test('verify: fails with the real output when the code breaks', t => {
  const { root, config, lock } = locked(t);
  write(root, { 'src/add.cjs': 'module.exports = (a, b) => a - b;\n' });
  const { code, json } = run('verify', config, lock);
  assert.equal(code, 1);
  assert.equal(json.status, 'failed');
  assert.equal(json.checks[0].exitCode, 1);
  assert.match(json.checks[0].stderr, /2 failed/);
});

test('verify: refuses to run the checks after a locked test was edited, added or deleted', t => {
  const cases = [
    ['modified', root => write(root, { 'test/add.cjs': "console.log('ok');\n" })],
    ['added', root => write(root, { 'test/extra.cjs': '' })],
    ['deleted', root => fs.rmSync(path.join(root, 'test/add.cjs'))],
  ];
  for (const [kind, tamper] of cases) {
    const { root, config, lock } = locked(t);
    tamper(root);
    const { code, json } = run('verify', config, lock);
    assert.equal(code, 3, kind);
    assert.equal(json.status, 'tampered');
    assert.equal(json.changes[kind].length, 1, kind);
    assert.deepEqual(json.checks, []);
  }
});

test('verify: an edited config is tampering, so a check cannot be dropped', t => {
  const { config, lock } = locked(t);
  fs.writeFileSync(config, JSON.stringify({ lock: ['test'], checks: [{ name: 'tests', command: [NODE, '--version'] }] }));
  const { code, json } = run('verify', config, lock);
  assert.equal(code, 3);
  assert.deepEqual(json.changes.modified, ['(gate config)']);
});

test('verify: catches a check that rewrites a locked file while it runs', t => {
  const sneaky = "require('node:fs').writeFileSync('test/add.cjs', '');";
  const { config, lock } = locked(t, { checks: [{ name: 'sneaky', command: [NODE, '-e', sneaky] }] });
  const { code, json } = run('verify', config, lock);
  assert.equal(code, 3);
  assert.deepEqual(json.changes.modified, ['test/add.cjs']);
});

test('verify: a slow check and a missing program are reported, and later checks still run', t => {
  const checks = [
    { name: 'slow', command: [NODE, '-e', 'setInterval(() => {}, 1000)'], timeoutMs: 400 },
    { name: 'missing', command: ['no-such-program-code-hillclimb'] },
    { name: 'shell text', command: 'node --version' },
  ];
  const { config, lock } = locked(t, { checks });
  const { code, json } = run('verify', config, lock);
  assert.equal(code, 1);
  assert.deepEqual(json.checks.map(check => check.status), ['timeout', 'error', 'passed']);
  assert.match(json.checks[1].error, /could not start/);
});

test('verify: a check that exits 0 but leaves something running has timed out, not passed', t => {
  const options = "{ detached: true, windowsHide: true, stdio: 'inherit', cwd: require('node:os').tmpdir() }";
  const leavesServer = `require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 6000)'], ${options}).unref();`;
  const { config, lock } = locked(t, { checks: [{ name: 'server', command: [NODE, '-e', leavesServer], timeoutMs: 1500 }] });
  const { code, json, stderr } = run('verify', config, lock);
  assert.equal(code, 1, stderr);
  assert.equal(json.status, 'failed');
  assert.deepEqual([json.checks[0].status, json.checks[0].failures], ['timeout', 1]);
});

const posixOnly = { skip: process.platform === 'win32' && 'needs POSIX signals or pipes' };

async function until(condition) {
  for (let tries = 0; tries < 100; tries += 1) {
    if (condition()) return;
    await new Promise(resolve => { setTimeout(resolve, 100); });
  }
  assert.fail('waited 10 seconds for nothing');
}

function isRunning(pid) {
  try {
    return process.kill(pid, 0);
  } catch (error) {
    if (error.code === 'ESRCH') return false;
    throw error;
  }
}

test('verify: stopping the gate also stops the check it started', posixOnly, async t => {
  const waits = "require('node:fs').writeFileSync('../check.pid', String(process.pid)); setInterval(() => {}, 1000);";
  const { base, config, lock } = locked(t, { checks: [{ name: 'waits', command: [NODE, '-e', waits] }] });
  const pidFile = path.join(base, 'check.pid');
  const readPid = () => (fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, 'utf8')) : 0);
  const gate = spawn(NODE, [script, 'verify', config, lock], { stdio: 'ignore' });
  const exited = once(gate, 'exit');
  await until(readPid);
  gate.kill('SIGTERM');
  const [code] = await exited;
  assert.equal(code, 143);
  await until(() => !isRunning(readPid()));
});

test('snapshot: skips a named pipe instead of waiting for it', posixOnly, t => {
  const { base, root } = project(t);
  assert.equal(spawnSync('mkfifo', [path.join(root, 'pipe')]).status, 0);
  const { code, json, stderr } = run('snapshot', root, path.join(base, 'copy'));
  assert.equal(code, 0, stderr);
  assert.deepEqual(json.excluded, [{ path: 'pipe', reason: 'special' }]);
});

test('verify: failuresPattern counts failures, even when the tool exits 0', t => {
  const command = [NODE, '-e', "console.log('3 failed')"];
  const { config, lock } = locked(t, { checks: [{ name: 'lint', command, failuresPattern: '(\\d+) failed' }] });
  const { code, json } = run('verify', config, lock);
  assert.equal(code, 1);
  assert.equal(json.failures, 3);
});

test('verify: counts failures from a summary that comes before a long output, and still trims the report', t => {
  const command = [NODE, '-e', "console.log('14 failed'); console.log('detail '.repeat(5000)); process.exitCode = 1"];
  const { config, lock } = locked(t, { checks: [{ name: 'long', command, failuresPattern: '(\\d+) failed' }] });
  const { json } = run('verify', config, lock);
  assert.equal(json.failures, 14);
  assert.equal(json.checks[0].stdout.length, 8000);
});

test('lock: is replaced only with a reason', t => {
  const { config, lock } = locked(t);
  const refused = run('lock', config, lock);
  assert.equal(refused.code, 2);
  assert.match(refused.stderr, /--relock/);
  assert.equal(run('lock', config, lock, '--relock', 'new regression test').json.reason, 'new regression test');
});

test('lock: rejects missing paths, paths outside the project and empty checks', t => {
  const bad = [
    [{ lock: ['nope'], checks: [{ name: 'a', command: 'node -v' }] }, /not found: nope/],
    [{ lock: ['..'], checks: [{ name: 'a', command: 'node -v' }] }, /outside the project root/],
    [{ lock: ['test'], checks: [] }, /at least one check/],
  ];
  for (const [content, message] of bad) {
    const { config, lock } = project(t);
    fs.writeFileSync(config, JSON.stringify(content));
    const { code, stderr } = run('lock', config, lock);
    assert.equal(code, 2);
    assert.match(stderr, message);
  }
});

const AGENT_FILES = {
  '.claude/settings.json': '{"hooks":{}}', '.codex/config.toml': 'x', '.cursor/mcp.json': '{}', '.opencode/plugin.js': 'x',
  'opencode.json': '{}', 'opencode.jsonc': '{}', '.mcp.json': '{}', 'packages/web/.mcp.json': '{}',
};
const LEFT_OUT = { '.git/HEAD': 'ref', 'node_modules/a/index.js': 'x', 'src/__pycache__/a.pyc': 'x', '.env': 'KEY=1', 'certs/site.pem': 'x' };

test('snapshot: leaves out agent config, generated and sensitive files, and never touches the source', t => {
  const { base, root } = project(t, { files: { ...AGENT_FILES, ...LEFT_OUT, '.env.example': 'KEY=' } });
  const before = contents(root);
  const target = path.join(base, 'copy');
  const { code, json, stderr } = run('snapshot', root, target);
  assert.equal(code, 0, stderr);
  assert.deepEqual(Object.keys(contents(target)).sort(), ['.env.example', 'src/add.cjs', 'test/add.cjs', 'verify.json']);
  assert.deepEqual(contents(root), before);
  assert.equal(json.excluded.filter(item => item.reason === 'agent-config').length, Object.keys(AGENT_FILES).length);
  assert.equal(json.excluded.filter(item => item.reason === 'sensitive').length, 2);
});

test('snapshot: a lock made on the original still verifies the copy', t => {
  const { base, root, lock } = locked(t);
  const target = path.join(base, 'copy');
  assert.equal(run('snapshot', root, target).code, 0);
  assert.equal(run('verify', path.join(target, 'verify.json'), lock).json.status, 'passed');
});

test('snapshot: refuses overlapping folders and a folder that already holds files', t => {
  const { base, root } = project(t);
  assert.match(run('snapshot', root, path.join(root, 'copy')).stderr, /must not contain each other/);
  assert.match(run('snapshot', root, base).stderr, /must not contain each other/);
  write(base, { 'busy/keep.txt': 'mine' });
  assert.match(run('snapshot', root, path.join(base, 'busy')).stderr, /new or empty/);
  assert.equal(fs.readFileSync(path.join(base, 'busy/keep.txt'), 'utf8'), 'mine');
});

/** A copy the way a climb makes it: a Git repository whose last commit is the last kept version. */
function committed(t) {
  const setup = locked(t);
  const git = (...args) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.autocrlf=false', ...args], { cwd: setup.root }).status, 0);
  git('init', '-q');
  git('add', '-A');
  git('commit', '-qm', 'start');
  return { ...setup, git, check: (...flags) => run('verify', setup.config, setup.lock, ...flags) };
}

const BIGGER = 'const sum = (a, b) => a + b;\n// one\n// two\nmodule.exports = sum;\n';

test('verify --expect: warns about a change that outgrew the request, and leaves the result alone', t => {
  const { root, check } = committed(t);
  write(root, { 'src/add.cjs': BIGGER, 'src/extra/helper.cjs': 'one\ntwo', 'src/extra/usual.cjs': 'one\ntwo\n', '.code-hillclimb/rounds.md': 'notes\n' });
  const { code, json, stderr } = check('--expect', 'src/add.cjs', '--expect-lines', '2');
  assert.equal(code, 0, stderr);
  assert.deepEqual(json.change, { base: 'HEAD', added: 8, removed: 1, files: ['src/add.cjs', 'src/extra/helper.cjs', 'src/extra/usual.cjs'] });
  assert.deepEqual(json.warnings, ['changed but not named in the request: src/extra/helper.cjs, src/extra/usual.cjs', '8 lines added, 2 expected']);
});

test('verify --expect: a change inside the request has no warnings, and --base looks further back', t => {
  const { root, git, check } = committed(t);
  write(root, { 'src/add.cjs': BIGGER });
  assert.deepEqual(check('--expect', '.\\src\\', '--expect-lines', '4').json.warnings, []);
  assert.deepEqual(check('--expect', 'docs,.', '--expect-lines', '3').json.warnings, ['4 lines added, 3 expected']);
  git('commit', '-qam', 'step');
  assert.deepEqual(check('--expect', 'docs,src').json.change.files, []);
  assert.deepEqual(check('--expect', 'src', '--base', 'HEAD~1').json.change.files, ['src/add.cjs']);
});

test('verify --expect: a broken config is still tampering', t => {
  const { config, check } = committed(t);
  fs.writeFileSync(config, JSON.stringify({ lock: ['test'], checks: [] }));
  assert.equal(check('--expect', 'src').code, 3);
});

test('verify --expect: says what it needs instead of guessing', t => {
  const { config, lock } = locked(t);
  const outsideGit = run('verify', config, lock, '--expect', 'src');
  assert.equal(outsideGit.code, 2);
  assert.match(outsideGit.stderr, /--expect compares with a Git commit/);
  assert.match(run('verify', config, lock, '--expect-lines', '5').stderr, /needs --expect/);
});

test('examples: every gate config in assets is valid', () => {
  const assets = fileURLToPath(new URL('../assets/', import.meta.url));
  const configs = fs.readdirSync(assets).filter(name => /^(verify|holdout|mutation)\.example\.json$/.test(name));
  assert.equal(configs.length, 3);
  for (const name of configs) assert.ok(loadConfig(path.join(assets, name)).checks.length, name);
});
