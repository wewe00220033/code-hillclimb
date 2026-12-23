import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildEvidence } from '../scripts/evidence.mjs';
import { createLock, loadConfig, snapshot, verify } from '../scripts/gate.mjs';

const scripts = fileURLToPath(new URL('../scripts/', import.meta.url));
const run = (script, ...args) => spawnSync(process.execPath, [path.join(scripts, script), ...args], { encoding: 'utf8' });

function temp(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-dogfood-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('cli --help: every main script prints its header and exits 0', () => {
  for (const script of ['gate.mjs', 'evidence.mjs', 'matrix.mjs', 'orchestrate.mjs', 'subagents.mjs', 'adapters.mjs', 'lessons.mjs', 'dashboard.mjs']) {
    const out = run(script, '--help');
    assert.equal(out.status, 0, `${script}: ${out.stderr}`);
    assert.match(out.stdout, new RegExp(script.replace('.', '\\.')));
    const short = run(script, '-h');
    assert.equal(short.status, 0, `${script} -h: ${short.stderr}`);
  }
});

test('gate loadConfig: rejects unknown keys in config and checks', t => {
  const dir = temp(t);
  const badTop = path.join(dir, 'bad-top.json');
  fs.writeFileSync(badTop, JSON.stringify({ project: dir, locked: ['tests'], checks: [{ name: 'a', command: ['node', '-v'] }] }));
  assert.throws(() => loadConfig(badTop), /unknown key\(s\): project, locked/);

  const badCheck = path.join(dir, 'bad-check.json');
  fs.writeFileSync(badCheck, JSON.stringify({ lock: ['tests'], checks: [{ name: 'a', command: ['node', '-v'], timoutMs: 1000 }] }));
  assert.throws(() => loadConfig(badCheck), /unknown key\(s\): timoutMs/);
});

test('gate: supports an external verify.json outside root and still detects tampering', async t => {
  const dir = temp(t);
  const project = path.join(dir, 'project');
  const outside = path.join(dir, 'audit');
  fs.mkdirSync(path.join(project, 'tests'), { recursive: true });
  fs.mkdirSync(outside, { recursive: true });
  fs.writeFileSync(path.join(project, 'tests', 'ok.js'), 'console.log("ok");\n');
  const config = path.join(outside, 'verify.json');
  const lock = path.join(outside, 'gate.lock.json');
  fs.writeFileSync(config, JSON.stringify({
    root: project,
    lock: ['tests'],
    checks: [{ name: 'ok', command: [process.execPath, 'tests/ok.js'] }],
  }));
  createLock(config, lock);
  const pass = await verify(config, lock);
  assert.equal(pass.status, 'passed');

  fs.writeFileSync(config, JSON.stringify({
    root: project,
    lock: ['tests'],
    checks: [{ name: 'ok', command: [process.execPath, '-e', 'process.exit(0)'] }],
  }));
  const tampered = await verify(config, lock);
  assert.equal(tampered.status, 'tampered');
});

test('evidence build: strips ANSI color codes from checks.json', t => {
  const dir = temp(t);
  const project = path.join(dir, 'app');
  const out = path.join(dir, 'ev');
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project, 'app.js'), 'export const answer = 42;\n');
  const report = path.join(dir, 'report.json');
  fs.writeFileSync(report, JSON.stringify({
    status: 'passed',
    failures: 0,
    checks: [{ name: 'scan', status: 'passed', failures: 0, stdout: '\u001b[32mOK\u001b[0m', stderr: '\u001b[90mno leaks found\u001b[0m' }],
  }));
  const built = buildEvidence(project, out, { files: ['app.js'], checksFile: report });
  assert.equal(built.ready, true);
  const checks = JSON.parse(fs.readFileSync(path.join(out, 'checks.json'), 'utf8'));
  assert.equal(checks.checks[0].stdout, 'OK');
  assert.equal(checks.checks[0].stderr, 'no leaks found');
});

test('snapshot: rejects missing source folder cleanly', t => {
  const dir = temp(t);
  assert.throws(() => snapshot(path.join(dir, 'does-not-exist'), path.join(dir, 'out')), /source folder not found/);
});
