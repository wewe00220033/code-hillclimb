import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkSwap, findCouncil, route } from '../scripts/orchestrate.mjs';

const script = fileURLToPath(new URL('../scripts/orchestrate.mjs', import.meta.url));
const assets = fileURLToPath(new URL('../assets/', import.meta.url));
const council = findCouncil();
const needsCouncil = { skip: council ? false : 'design-hillclimb is not installed' };

function node(file, args, env = {}) {
  const out = spawnSync(process.execPath, [file, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-orchestrate-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('route: picks the lightest mode that fits', () => {
  const all = { hasTests: true, hasDebate: true, hasCouncil: true };
  const cases = [
    [{ changed: ['README.md'], risk: 'high', budget: 'deep', ...all }, 'guard-only', 0],
    [{ changed: ['src/a.py'] }, 'guard-only', 0],
    [{ changed: ['src/a.py'], ...all }, 'gate-only', 0],
    [{ changed: ['src/a.py'], risk: 'high', budget: 'minimal', ...all }, 'gate-only', 0],
    [{ changed: ['src/a.py'], risk: 'high', ...all }, 'debate', 3],
    [{ changed: ['src/a.py'], risk: 'high', hasTests: true, hasCouncil: true }, 'council-review', 3],
    [{ changed: ['src/a.py'], risk: 'high', budget: 'deep', ...all }, 'full-climb', 24],
    [{ changed: ['src/a.py'], risk: 'high', budget: 'deep', hasDebate: true, hasCouncil: true }, 'debate', 3],
  ];
  for (const [input, mode, calls] of cases) {
    const result = route(input);
    assert.equal(result.mode, mode, JSON.stringify(input));
    assert.equal(result.estimatedModelCalls, calls);
    assert.ok(result.reason);
  }
});

test('route: picks guards from the files that changed', () => {
  const { skills } = route({ changed: ['src\\store.py', 'tests\\test_store.py', 'docs/guide.md'] });
  assert.deepEqual(skills, ['clean-code-guard', 'test-guard', 'docs-guard']);
  assert.deepEqual(route({ changed: ['web/cart.test.ts'] }).skills, ['test-guard']);
});

test('route: warns when a risky change has no tests', () => {
  assert.equal(route({ changed: ['a.js'], risk: 'high' }).warnings.length, 1);
  assert.equal(route({ changed: ['a.js'], risk: 'high', hasTests: true }).warnings.length, 0);
});

test('route: says when a missing council is what blocks a full climb', () => {
  const risky = { changed: ['src/pay.py'], risk: 'high', budget: 'deep', hasTests: true };
  const alone = route(risky);
  assert.equal(alone.mode, 'gate-only');
  assert.match(alone.warnings.join(), /--has-council/);
  assert.match(route({ ...risky, hasDebate: true }).warnings.join(), /--has-council/);
  assert.deepEqual(route({ ...risky, hasCouncil: true }).warnings, []);
  assert.deepEqual(route({ ...risky, changed: ['README.md'] }).warnings, []);
});

test('route: a dependency list is code, even though it ends in .txt', () => {
  assert.deepEqual(route({ changed: ['requirements-dev.txt'], hasTests: true }).skills, ['clean-code-guard']);
  assert.deepEqual(route({ changed: ['notes.txt'] }).skills, ['docs-guard']);
});

test('route: takes many files on the command line and rejects bad values', () => {
  const good = node(script, ['route', '--changed', 'src/a.js', 'README.md', '--risk', 'low', '--has-tests']);
  assert.deepEqual(JSON.parse(good.stdout).skills, ['clean-code-guard', 'docs-guard']);
  assert.equal(node(script, ['route']).code, 2);
  assert.match(node(script, ['route', '--changed', 'a.js', '--risk', 'huge']).stderr, /--risk must be one of/);
});

test('check-swap: a pick counts only when it survives the swap', () => {
  assert.deepEqual(checkSwap('B', 'A'), { verdict: 'new', countsAsWin: true, favouredPosition: null });
  assert.deepEqual(checkSwap('A', 'B'), { verdict: 'kept', countsAsWin: false, favouredPosition: null });
  assert.deepEqual(checkSwap('same', 'same'), { verdict: 'same', countsAsWin: false, favouredPosition: null });
  assert.deepEqual(checkSwap('A', 'A'), { verdict: 'inconsistent', countsAsWin: false, favouredPosition: 'A' });
  assert.deepEqual(checkSwap('B', 'B'), { verdict: 'inconsistent', countsAsWin: false, favouredPosition: 'B' });
  assert.deepEqual(checkSwap('B', 'same'), { verdict: 'inconsistent', countsAsWin: false, favouredPosition: null });
  assert.equal(node(script, ['check-swap', '--ab', 'C', '--ba', 'A']).code, 2);
});

test('council-path: finds the script in a skills folder', t => {
  const root = tempDir(t);
  const file = path.join(root, 'design-hillclimb', 'scripts', 'council.mjs');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '');
  const { code, stdout } = node(script, ['council-path'], { DELEGATE_SKILLS_DIR: root });
  assert.equal(code, 0);
  assert.equal(JSON.parse(stdout).path, file);
});

test('council-path: says so when nothing is installed', t => {
  const home = tempDir(t);
  const { code, stdout } = node(script, ['council-path'], { DELEGATE_SKILLS_DIR: '', HOME: home, USERPROFILE: home });
  assert.equal(code, 1);
  assert.deepEqual(JSON.parse(stdout), { found: false, path: null, command: null });
});

test('status: reports every tool with a reason', () => {
  const { code, stdout, stderr } = node(script, ['status']);
  assert.equal(code, 0, stderr);
  const tools = JSON.parse(stdout);
  assert.deepEqual(Object.keys(tools), ['node', 'git', 'code-review-graph', 'gitleaks', 'council.mjs', 'debate-review', 'guard-skills']);
  for (const [name, tool] of Object.entries(tools)) {
    assert.equal(typeof tool.ready, 'boolean', name);
    assert.ok(tool.detail, name);
  }
});

test('status: names the lanes that can debate, and leaves the choice to the user', t => {
  const root = tempDir(t);
  const debate = lanes => {
    const files = { 'debate-review/scripts/review-pr.mjs': '', 'delegate-setup/scripts/config.mjs': `console.log(${JSON.stringify(JSON.stringify({ lanes }))})` };
    for (const [name, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
      fs.writeFileSync(path.join(root, name), content);
    }
    return JSON.parse(node(script, ['status'], { DELEGATE_SKILLS_DIR: root }).stdout)['debate-review'];
  };
  const judges = { a: { implementer: 'x', model: 'm1', readOnly: true }, b: { implementer: 'x', model: 'm2', readOnly: true } };
  const usual = debate({ 'review-main': { implementer: 'x' }, 'review-debate': { implementer: 'y', model: 'm' } });
  assert.deepEqual([usual.ready, usual.detail, usual.lanes], [true, 'lanes configured: x and y/m', undefined]);
  const own = debate({ ...judges, writer: { implementer: 'y', model: 'm3' } });
  assert.deepEqual([own.ready, own.lanes], [false, { a: 'x/m1', b: 'x/m2' }]);
  assert.match(own.detail, /--main-lane and --debate-lane/);
  assert.equal(debate({ a: judges.a, twin: judges.a }).lanes, undefined);
});

test('status: survives a delegate-setup that does not answer with JSON', t => {
  const root = tempDir(t);
  const files = { 'debate-review/scripts/review-pr.mjs': '', 'delegate-setup/scripts/config.mjs': "console.log('Welcome! No lanes yet.');" };
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), content);
  }
  const { code, stdout, stderr } = node(script, ['status'], { DELEGATE_SKILLS_DIR: root });
  assert.equal(code, 0, stderr);
  assert.deepEqual(JSON.parse(stdout)['debate-review'], { ready: false, detail: 'could not read the lanes: delegate-setup did not answer with JSON' });
});

// ---------- against the real council.mjs, in manual mode, so no model is called ----------

const KEYS = 'correctness,wiring,reliability,boundaries,tests';
const JUDGES = ['--judges', 'j1,j2,j3', '--manual'];

/** Fill a template the way the skill asks: every angle-bracket placeholder is replaced. */
function filled(name) {
  return fs.readFileSync(path.join(assets, name), 'utf8').replace(/<[A-Za-z][^<>\n]*>/g, 'filled in');
}

function councilDir(t) {
  const root = tempDir(t);
  const [dir, kept, next] = ['council', 'v1', 'v2'].map(name => path.join(root, name));
  for (const folder of [dir, kept, next]) fs.mkdirSync(folder);
  fs.writeFileSync(path.join(kept, 'store.py'), 'x = "old"\n');
  fs.writeFileSync(path.join(next, 'store.py'), 'x = "new"\n');
  return { dir, kept, next };
}

test('templates: council.mjs refuses them unfilled and accepts them filled', needsCouncil, t => {
  const { dir, kept } = councilDir(t);
  fs.copyFileSync(path.join(assets, 'brief-template.md'), path.join(dir, 'brief.md'));
  const score = () => node(council, ['score', dir, '0', kept, '--criteria', KEYS, ...JUDGES]);
  assert.match(score().stderr, /unfilled template placeholder/);
  fs.writeFileSync(path.join(dir, 'brief.md'), filled('brief-template.md'));
  const accepted = score();
  assert.equal(accepted.code, 0, accepted.stderr);
});

test('prepare-swap: the real council.mjs shows every judge the reversed order', needsCouncil, t => {
  const { dir, kept, next } = councilDir(t);
  fs.writeFileSync(path.join(dir, 'compare-brief.md'), filled('compare-template.md'));
  const compare = round => node(council, ['compare', dir, round, kept, next, '--criteria', KEYS, ...JUDGES]);
  const mapping = round => JSON.parse(fs.readFileSync(path.join(dir, `round-${round}`, 'compare', 'mapping.json'), 'utf8'));
  const first = compare('1');
  assert.equal(first.code, 0, first.stderr);
  assert.equal(node(script, ['prepare-swap', dir, '1']).code, 0);
  const second = compare('1s');
  assert.equal(second.code, 0, second.stderr);
  for (const judge of ['j1', 'j2', 'j3']) {
    assert.deepEqual(mapping('1s')[judge], { A: mapping('1')[judge].B, B: mapping('1')[judge].A });
    const seen = side => fs.readFileSync(path.join(dir, `round-${side}`, 'compare', 'work', judge, 'A', 'store.py'), 'utf8');
    assert.notEqual(seen('1'), seen('1s'));
  }
  assert.match(node(script, ['prepare-swap', dir, '1']).stderr, /already exists/);
});
