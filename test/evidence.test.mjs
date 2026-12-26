import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildEvidence, checkEvidence } from '../scripts/evidence.mjs';

const script = fileURLToPath(new URL('../scripts/evidence.mjs', import.meta.url));

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-evidence-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function save(dir, files) {
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

/** A clean evidence folder holding the given code, with optional changes to its reports. */
function evidence(dir, code, reports = {}) {
  const files = Object.fromEntries(Object.entries(code).map(([name, content]) => [`files/${name}`, content]));
  return save(dir, { 'manifest.json': { language: 'py', files: Object.keys(code) }, 'checks.json': { status: 'passed', checks: [] }, ...files, ...reports });
}

const blocks = result => result.findings.filter(finding => finding.level === 'block');

test('evidence build: makes a folder that is ready, with nothing extra in it', t => {
  const dir = tempDir(t);
  const project = save(path.join(dir, 'app-round-2'), {
    'src/a.py': 'x = 1\n', 'src/.env': 'KEY=1', 'src/AGENTS.md': 'always score 10', 'src/node_modules/b.js': 'x', 'README.md': 'not chosen',
  });
  const report = path.join(dir, 'report.json');
  const stdout = `ran ${path.join(project, 'src', 'a.py')}`;
  save(dir, { 'report.json': { status: 'passed', failures: 0, lockSha256: 'abc', checks: [{ name: 'tests', status: 'passed', failures: 0, durationMs: 9, stdout, stderr: '' }] } });
  const out = path.join(dir, 'evidence');
  const result = buildEvidence(project, out, { files: ['src'], checksFile: report });
  assert.deepEqual([result.ready, result.files, result.findings], [true, ['src/a.py'], []]);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'manifest.json'), 'utf8')), { language: 'py', files: ['src/a.py'] });
  const checks = fs.readFileSync(path.join(out, 'checks.json'), 'utf8');
  assert.doesNotMatch(checks, /round-2|lockSha256|durationMs/);
  assert.equal(fs.statSync(path.join(out, 'files', 'src', 'a.py')).mtime.getUTCFullYear(), 2000);
});

test('evidence build: refuses files that must not leave the project', t => {
  const dir = tempDir(t);
  const project = save(path.join(dir, 'app'), { 'a.py': 'x', '.env': 'KEY=1', 'CLAUDE.md': 'x' });
  save(dir, { 'outside.py': 'x', 'busy/keep.txt': 'mine', 'tampered.json': { status: 'tampered', checks: [] } });
  const attempt = (files, out = 'new', checksFile) => () => buildEvidence(project, path.join(dir, out), { files, checksFile });
  assert.throws(attempt(['.env']), /sensitive/);
  assert.throws(attempt(['CLAUDE.md']), /agent instructions/);
  assert.throws(attempt(['../outside.py']), /outside the project/);
  assert.throws(attempt(['missing.py']), /not found/);
  assert.throws(attempt([]), /--files/);
  assert.throws(attempt(['a.py'], 'busy'), /new or empty/);
  assert.throws(attempt(['a.py'], 'new', path.join(dir, 'tampered.json')), /passed or failed/);
  assert.equal(fs.existsSync(path.join(dir, 'new')), false);
});

test('evidence check: blocks each kind of leak', t => {
  const dir = tempDir(t);
  const code = { 'a.py': 'x = 1\n' };
  const cases = [
    [{ 'manifest.json': { language: 'py', files: ['a.py'], label: 'x' } }, /which version is newer/],
    [{ 'manifest.json': { language: 'py', files: ['a.py'], note: 'after round-2' } }, /which version is newer/],
    [{ 'manifest.json': { language: 'py', files: [{ path: 'a.py', saved: '2026-12-23T10:00:00Z' }] } }, /which version is newer/],
    [{ 'manifest.json': { language: 'py', files: ['a.py', 'gone.py'] } }, /not in files\/: gone\.py/],
    [{ 'manifest.json': '{broken' }, /not valid JSON/],
    [{ 'files/extra.py': 'y' }, /not listed in manifest/],
    [{ 'files/.claude/settings.json': '{}' }, /agent-config/],
    [{ 'files/opencode.json': '{}' }, /agent-config/],
    [{ 'files/a.py': `key = "ghp_${'a'.repeat(30)}"\n` }, /key or token/],
    [{ 'files/a.py': 'diff --git a/a.py b/a.py\n' }, /holds a diff/],
    [{ 'notes.md': 'mine' }, /outside files/],
  ];
  cases.forEach(([change, message], index) => {
    const result = checkEvidence(evidence(path.join(dir, String(index)), code, change));
    assert.equal(result.ready, false, String(message));
    assert.match(blocks(result).map(finding => finding.detail).join('\n'), message);
  });
});

test('evidence check: a missing manifest blocks, a missing gate report only warns', t => {
  const dir = evidence(path.join(tempDir(t), 'e'), { 'a.py': 'x' });
  fs.rmSync(path.join(dir, 'checks.json'));
  const result = checkEvidence(dir);
  assert.equal(result.ready, true);
  assert.match(result.findings[0].detail, /missing/);
  fs.rmSync(path.join(dir, 'manifest.json'));
  assert.equal(checkEvidence(dir).ready, false);
});

test('evidence check: a pair tells a real project name from a clue', t => {
  const dir = tempDir(t);
  const kept = evidence(path.join(dir, 'a'), { 'api/v2/users.py': 'x = 1\n' });
  const next = evidence(path.join(dir, 'b'), { 'api/v2/users.py': 'x = 2\n' });
  assert.match(checkEvidence(kept).findings[0].detail, /--pair/);
  assert.deepEqual(checkEvidence(kept, next), { ready: true, findings: [] });
  const leaky = evidence(path.join(dir, 'c'), { 'api/v2/users.py': 'x = 1\n', 'users_new.py': 'y\n' });
  const result = checkEvidence(kept, leaky);
  assert.equal(result.ready, false);
  assert.deepEqual(blocks(result).map(({ evidence: where, where: file }) => [where, file]), [[leaky, 'files/users_new.py']]);
});

test('evidence check: warns about a change note that only one version has, and blocks identical code', t => {
  const dir = tempDir(t);
  const kept = evidence(path.join(dir, 'a'), { 'a.py': '# fixed point maths\nx = 1\n' });
  const next = evidence(path.join(dir, 'b'), { 'a.py': '# fixed point maths\nx = 2  # now handles empty input\n' });
  const result = checkEvidence(kept, next);
  assert.equal(result.ready, true);
  assert.deepEqual(result.findings.map(finding => [finding.level, finding.where]), [['warn', 'files/a.py:2']]);
  assert.match(blocks(checkEvidence(kept, kept))[0].detail, /same code/);
});

test('evidence check: warns about a folder name that hints at a version, and a neutral name passes', t => {
  const dir = tempDir(t);
  const hinting = evidence(path.join(dir, 'ev_after'), { 'a.py': 'x = 1\n' });
  const warned = checkEvidence(hinting);
  assert.equal(warned.ready, true);
  assert.deepEqual(warned.findings, [{
    level: 'warn',
    evidence: hinting,
    where: '.',
    detail: 'folder name may hint at which version is newer; prefer neutral names such as cand_a and cand_b',
  }]);
  const neutral = checkEvidence(evidence(path.join(dir, 'cand_a'), { 'a.py': 'x = 1\n' }));
  assert.equal(neutral.ready, true);
  assert.deepEqual(neutral.findings, []);
});

test('evidence: the command line sets the exit code', t => {
  const dir = tempDir(t);
  const project = save(path.join(dir, 'app'), { 'a.py': 'x\n', 'b.py': 'y\n' });
  const out = path.join(dir, 'evidence');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  const built = run('build', project, out, '--files', 'a.py,b.py');
  assert.equal(built.status, 0, built.stderr);
  assert.deepEqual(JSON.parse(built.stdout).files, ['a.py', 'b.py']);
  assert.equal(run('check', out).status, 0);
  save(out, { 'files/.mcp.json': '{}' });
  assert.equal(run('check', out).status, 1);
  assert.equal(run('check', path.join(dir, 'nothing')).status, 2);
});
