import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/lessons.mjs', import.meta.url));

function log(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-lessons-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return path.join(dir, 'nested', 'lessons.jsonl');
}

function run(file, command, ...args) {
  const out = spawnSync(process.execPath, [script, command, ...args, '--file', file], { encoding: 'utf8' });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

const LESSON = {
  type: 'bug_pattern', project: 'shop', tags: 'python,wiring', summary: 'A caller was not updated',
  fix: 'List every caller first', evidence: 'app/job.py:4 TypeError',
};

const flags = lesson => Object.entries(lesson).flatMap(([name, value]) => [`--${name}`, value]);

function add(file, changes = {}) {
  const out = run(file, 'add', ...flags({ ...LESSON, ...changes }));
  assert.equal(out.code, 0, out.stderr);
}

test('add: only ever appends', t => {
  const file = log(t);
  add(file);
  const first = fs.readFileSync(file, 'utf8');
  add(file, { summary: 'درس بالعربي' });
  const both = fs.readFileSync(file, 'utf8');
  assert.ok(both.startsWith(first));
  assert.equal(both.trim().split('\n').length, 2);
  assert.equal(JSON.parse(run(file, 'list').stdout)[1].summary, 'درس بالعربي');
});

test('add: rejects missing or wrong input and writes nothing', t => {
  const file = log(t);
  const cases = [
    [{ ...LESSON, type: 'opinion' }, /--type must be one of/],
    [{ ...LESSON, evidence: ' ' }, /missing: --evidence/],
    [{ ...LESSON, tags: ',' }, /missing: --tags/],
    [{ type: 'bug_pattern' }, /missing: --project, --summary, --fix, --evidence, --tags/],
    [{ ...LESSON, evidence: `ghp_${'a'.repeat(30)}` }, /key or token/],
    [{ ...LESSON, colour: 'red' }, /colour/],
  ];
  for (const [lesson, message] of cases) {
    const out = run(file, 'add', ...flags(lesson));
    assert.equal(out.code, 2);
    assert.match(out.stderr, message);
  }
  assert.equal(fs.existsSync(file), false);
});

test('list and search: filter by type, project and tag, and match every word', t => {
  const file = log(t);
  add(file);
  add(file, {
    type: 'settled_decision', project: 'bot', tags: 'node',
    summary: 'Keep port 8030', fix: 'Bind to 8030 only', evidence: 'owner note',
  });
  const summaries = (...args) => JSON.parse(run(file, ...args).stdout).map(lesson => lesson.summary);
  assert.deepEqual(summaries('list', '--type', 'settled_decision'), ['Keep port 8030']);
  assert.deepEqual(summaries('list', '--project', 'shop'), ['A caller was not updated']);
  assert.deepEqual(summaries('list', '--tag', 'node'), ['Keep port 8030']);
  assert.deepEqual(summaries('search', 'CALLER', 'typeerror'), ['A caller was not updated']);
  assert.deepEqual(summaries('search', 'caller', '8030'), []);
});

test('list: names the line of a damaged log', t => {
  const file = log(t);
  add(file);
  fs.appendFileSync(file, '{broken\n');
  const out = run(file, 'list');
  assert.equal(out.code, 2);
  assert.match(out.stderr, /line 2 is not valid JSON/);
});

test('export-brief: judges do not see past attempts, builders do', t => {
  const file = log(t);
  add(file);
  add(file, { type: 'reverted_attempt', summary: 'Cached the parser' });
  const judge = run(file, 'export-brief').stdout;
  assert.match(judge, /## Lessons from earlier work/);
  assert.match(judge, /A caller was not updated/);
  assert.doesNotMatch(judge, /Cached the parser/);
  assert.match(run(file, 'export-brief', '--audience', 'builder').stdout, /Cached the parser/);
});

test('export-brief: keeps the newest and neutralises markup', t => {
  const file = log(t);
  add(file, { summary: 'old one' });
  add(file, { summary: 'use ```json\nand <a placeholder>' });
  const brief = run(file, 'export-brief', '--limit', '1').stdout;
  assert.doesNotMatch(brief, /old one|```|<a placeholder>/);
  assert.match(brief, /‹a placeholder›/);
  assert.equal(run(file, 'export-brief', '--limit', '0').code, 2);
  assert.equal(run(file, 'export-brief', '--audience', 'boss').code, 2);
});

test('export-brief: an empty log is still a valid section', t => {
  assert.match(run(log(t), 'export-brief').stdout, /None recorded\./);
});
