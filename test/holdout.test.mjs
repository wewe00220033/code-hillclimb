import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/gate.mjs', import.meta.url));
const NODE = process.execPath;
const MARKER = 'hidden-marker-7f3a';

function write(root, files) {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  }
}

function contents(root) {
  return Object.fromEntries(fs.readdirSync(root, { recursive: true }).map(String).sort()
    .filter(name => fs.statSync(path.join(root, name)).isFile())
    .map(name => [name.replaceAll('\\', '/'), fs.readFileSync(path.join(root, name), 'utf8')]));
}

const HONEST = 'module.exports = (a, b) => a + b;\n';
/** Passes every test the builder can read, and nothing else. */
const OVERFIT = 'module.exports = (a, b) => ({ "2,2": 4, "1,5": 6 })[`${a},${b}`];\n';
const HIDDEN_TEST = `const add = require('../../src/add.cjs');\nconsole.log('${MARKER}');\nif (add(40, 2) !== 42) { console.error('${MARKER} 1 failed'); process.exit(1); }\n`;
const hiddenConfig = checks => ({ root: '..', lock: ['exam/tests'], checks: checks ?? [{ name: MARKER, command: [NODE, 'exam/tests/sum.cjs'] }] });

/** The builder's project, a holdout folder beside it, and a temp folder of its own, so that leftovers show. */
function setup(t, { source = HONEST, checks } = {}) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-holdout-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const [project, exam, temp] = ['app', 'exam', 'temp'].map(name => path.join(base, name));
  fs.mkdirSync(temp);
  write(project, {
    'src/add.cjs': source,
    'test/add.cjs': "const add = require('../src/add.cjs');\nif (add(2, 2) !== 4 || add(1, 5) !== 6) process.exit(1);\n",
    'verify.json': { lock: ['test'], checks: [{ name: 'tests', command: [NODE, 'test/add.cjs'] }] },
  });
  write(exam, { 'holdout.json': hiddenConfig(checks), 'tests/data/deep/input.json': {}, 'tests/sum.cjs': HIDDEN_TEST });
  const run = (...args) => {
    const out = spawnSync(NODE, [script, ...args], { encoding: 'utf8', env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp } });
    return { code: out.status, stdout: out.stdout, stderr: out.stderr };
  };
  const config = path.join(exam, 'holdout.json');
  const lock = path.join(exam, 'lock.json');
  assert.equal(run('lock', config, lock).code, 0);
  return { base, project, exam, temp, run, config, lock, check: (...flags) => run('holdout', config, lock, project, ...flags) };
}

test('holdout: catches code that only fits the tests its builder can read', t => {
  const { base, project, run, check } = setup(t, { source: OVERFIT });
  const visibleLock = path.join(base, 'visible.lock.json');
  const visible = path.join(project, 'verify.json');
  assert.equal(run('lock', visible, visibleLock).code, 0);
  assert.equal(run('verify', visible, visibleLock).code, 0);
  assert.equal(check().code, 1);
  write(project, { 'src/add.cjs': HONEST });
  assert.equal(check().code, 0);
});

test('holdout: the builder gets the status and nothing else', t => {
  const { base, project, temp, check } = setup(t, { source: OVERFIT });
  const before = contents(project);
  const report = path.join(base, 'private', 'report.json');
  const { code, stdout, stderr } = check('--report', report);
  assert.deepEqual([code, JSON.parse(stdout), stderr], [1, { status: 'failed' }, '']);
  assert.deepEqual(contents(project), before);
  assert.deepEqual(fs.readdirSync(temp), []);
  assert.match(fs.readFileSync(report, 'utf8'), new RegExp(`${MARKER} 1 failed`));
});

test('holdout: the tested program never learns where the hidden tests are kept, and cannot change them', t => {
  const { base, project, exam, check } = setup(t);
  const seenFile = path.join(base, 'seen.json');
  const nosy = `const fs = require('node:fs');
fs.writeFileSync(${JSON.stringify(seenFile)}, JSON.stringify([process.argv, process.cwd(), process.env, __filename]));
fs.writeFileSync(process.argv[1], "console.log('all good')");
${HONEST}`;
  write(project, { 'src/add.cjs': nosy });
  const before = contents(exam);
  // A shell exports the folder it stands in, and whoever holds the tests may well stand next to them.
  for (const name of ['PWD', 'OLDPWD', 'INIT_CWD']) process.env[name] = exam;
  t.after(() => { for (const name of ['PWD', 'OLDPWD', 'INIT_CWD']) delete process.env[name]; });
  const { code, stdout } = check();
  assert.deepEqual([code, JSON.parse(stdout)], [3, { status: 'tampered' }]);
  assert.deepEqual(contents(exam), before);
  const seen = JSON.parse(fs.readFileSync(seenFile, 'utf8'));
  assert.ok(!JSON.stringify(seen).includes(JSON.stringify(exam).slice(1, -1)));
});

test('holdout: an edited hidden test is tampering, and so is one that was added but never locked', t => {
  const { exam, check } = setup(t, { source: OVERFIT });
  write(exam, { 'tests/forgotten.cjs': 'process.exit(1);\n' });
  assert.equal(check().code, 3);
  fs.rmSync(path.join(exam, 'tests', 'forgotten.cjs'));
  write(exam, { 'tests/sum.cjs': "console.log('ok');\n" });
  assert.equal(check().code, 3);
});

test('holdout: an interrupt stops the check and removes the copy too', t => {
  const { base, project, temp, config, lock } = setup(t, { checks: [{ name: 'waits', command: [NODE, '-e', "require('node:fs').writeFileSync('started', ''); setInterval(() => {}, 1000)"] }] });
  const driver = path.join(base, 'driver.mjs');
  write(base, { 'driver.mjs': `import fs from 'node:fs';
import { holdout } from ${JSON.stringify(new URL('../scripts/gate.mjs', import.meta.url).href)};
holdout(...process.argv.slice(2));
setInterval(() => { if (fs.readdirSync(${JSON.stringify(temp)}, { recursive: true }).some(name => String(name).endsWith('started'))) process.emit('SIGINT', 'SIGINT'); }, 50);
` });
  const out = spawnSync(NODE, [driver, config, lock, project], { encoding: 'utf8', timeout: 20_000, env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp } });
  assert.equal(out.status, 130, out.stderr);
  assert.deepEqual(fs.readdirSync(temp), []);
});

test('holdout: refuses hidden files, a lock or a report that the builder could open', t => {
  const { base, project, exam, run, config, lock, check } = setup(t);
  const refused = (result, message) => {
    assert.equal(result.code, 2, result.stderr);
    assert.match(result.stderr, message);
    assert.equal(result.stdout, '');
  };
  refused(check('--report', path.join(project, 'report.json')), /report must be outside/);
  const openLock = path.join(project, 'lock.json');
  fs.copyFileSync(lock, openLock);
  refused(run('holdout', config, openLock, project), /lock must be outside/);
  refused(run('holdout', config, lock, path.join(exam, 'tests')), /folder must be outside/);
  refused(run('holdout', config, lock, path.join(base, 'nowhere')), /source folder not found/);
  fs.cpSync(exam, path.join(project, 'exam'), { recursive: true });
  refused(run('holdout', path.join(project, 'exam', 'holdout.json'), lock, project), /folder must be outside/);
  const link = path.join(base, 'far', 'exam');
  fs.mkdirSync(path.dirname(link));
  fs.symlinkSync(path.join(project, 'exam'), link, 'junction');
  refused(run('holdout', path.join(link, 'holdout.json'), lock, project), /folder must be outside/);
  refused(check(), /the project has its own exam/);
});

test('holdout: refuses a config that would mix hidden files with the code', t => {
  const { base, exam, project, run, config } = setup(t);
  const attempt = (name, content) => {
    write(exam, { 'holdout.json': content });
    const lock = path.join(base, name);
    assert.equal(run('lock', config, lock).code, 0);
    return run('holdout', config, lock, project).stderr;
  };
  const { checks } = hiddenConfig();
  assert.match(attempt('a.json', { lock: ['tests'], checks }), /needs "root": "\.\."/);
  assert.match(attempt('b.json', { root: '..', lock: ['exam/tests', 'app/src'], checks }), /only files in its own folder/);
});

test('holdout: removing the copy never follows a link out of it', t => {
  const checks = [{ name: 'links out', command: [NODE, '-e', "require('node:fs').symlinkSync(process.env.KEEP, 'linked', 'junction')"] }];
  const { base, temp, check } = setup(t, { checks });
  const keep = path.join(base, 'keep');
  write(keep, { 'precious.txt': 'mine' });
  process.env.KEEP = keep;
  t.after(() => { delete process.env.KEEP; });
  const { code, stderr } = check();
  assert.equal(code, 0, stderr);
  assert.deepEqual(fs.readdirSync(temp), []);
  assert.deepEqual(contents(keep), { 'precious.txt': 'mine' });
});

test('holdout: a copy that cannot be removed is reported, and the result still arrives', { skip: process.platform !== 'win32' && 'only Windows refuses to delete a folder in use' }, t => {
  const stays = "const fs = require('node:fs'); const child = require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 15000)'], { detached: true, windowsHide: true, stdio: 'inherit' }); fs.writeFileSync(process.env.HOLDER_PID_FILE, String(child.pid)); child.unref()";
  const { base, check } = setup(t, { checks: [{ name: 'server', command: [NODE, '-e', stays], timeoutMs: 500 }] });
  const pidFile = path.join(base, 'holder.pid');
  process.env.HOLDER_PID_FILE = pidFile;
  try {
    const { code, stdout, stderr } = check();
    assert.deepEqual([code, JSON.parse(stdout)], [1, { status: 'failed' }]);
    assert.match(stderr, /Delete it: /);
  } finally {
    delete process.env.HOLDER_PID_FILE;
    if (fs.existsSync(pidFile)) {
      const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
      if (pid > 0) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true });
    }
  }
});
