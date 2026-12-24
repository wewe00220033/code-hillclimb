import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startDashboard } from '../scripts/dashboard.mjs';
import { demoFrames } from '../scripts/lib/demo.mjs';
import { eventRecorder, watched } from '../scripts/lib/events.mjs';

const NODE = process.execPath;
const FAKE_TOKEN = `ghp_${'a'.repeat(30)}`;
const MARKER = 'hidden-marker-7f3a';
const STAGES = ['snapshot', 'lock', 'gate', 'holdout', 'matrix', 'repeater', 'evidence', 'subagents', 'council', 'keep'];
const assets = fileURLToPath(new URL('../assets/dashboard/', import.meta.url));
const scriptFile = name => fileURLToPath(new URL(`../scripts/${name}.mjs`, import.meta.url));

/** A new folder that is removed at the end. Everything that `cleanUp` holds is closed first. */
function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-dashboard-'));
  const cleanUp = [];
  t.after(async () => {
    for (const close of cleanUp) await close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });
  return { dir, cleanUp };
}

function save(dir, name, content) {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
  return file;
}

const readEvents = file => fs.readFileSync(file, 'utf8').trim().split('\n').map(line => JSON.parse(line));
const toLines = entries => entries.map(entry => `${JSON.stringify(entry)}\n`).join('');

/** Runs one script in a folder. Only the given event file is used, whatever this machine has set. */
function runIn(cwd, name, args, env = {}) {
  const out = spawnSync(NODE, [scriptFile(name), ...args], { cwd, encoding: 'utf8', env: { ...process.env, CODE_HILLCLIMB_EVENTS: '', ...env } });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

function open(port, address, headers = {}) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: address, headers, agent: false }, resolve).on('error', reject);
  });
}

async function get(port, address, headers) {
  const response = await open(port, address, headers);
  response.setEncoding('utf8');
  let body = '';
  for await (const chunk of response) body += chunk;
  return { status: response.statusCode, headers: response.headers, body };
}

async function* messagesOf(response) {
  response.setEncoding('utf8');
  let received = '';
  for await (const chunk of response) {
    received += chunk;
    for (let end = received.indexOf('\n\n'); end >= 0; end = received.indexOf('\n\n')) {
      const [name, body] = received.slice(0, end).split('\n');
      received = received.slice(end + 2);
      yield { name: name.replace('event: ', ''), data: JSON.parse(body.replace('data: ', '')) };
    }
  }
}

async function dashboardFor(t, { dir, cleanUp }, options = {}) {
  const dashboard = await startDashboard({ dir, port: 0, events: path.join(dir, '.code-hillclimb', 'events.jsonl'), ...options });
  cleanUp.push(() => dashboard.close());
  return dashboard;
}

// ---------- the event log ----------

test('events: a command adds its start and its end, with secrets masked', async t => {
  const { dir } = tempDir(t);
  const file = save(dir, '.code-hillclimb/events.jsonl', '{"stage":"earlier"}\n');
  const describe = ({ note }) => ({ status: 'passed', note });
  const result = await watched('gate', { projectDir: dir, describe }, () => ({ note: `uses ${FAKE_TOKEN}` }));
  assert.equal(result.note, `uses ${FAKE_TOKEN}`);
  const [earlier, started, ended] = readEvents(file);
  assert.deepEqual(earlier, { stage: 'earlier' });
  assert.deepEqual([started.stage, started.status], ['gate', 'running']);
  assert.deepEqual([ended.status, ended.note], ['passed', 'uses [REDACTED]']);
  assert.ok(Number.isFinite(ended.ms));
});

test('events: an error is recorded as an end, and still reaches the caller', async t => {
  const { dir } = tempDir(t);
  fs.mkdirSync(path.join(dir, '.code-hillclimb'));
  await assert.rejects(watched('lock', { projectDir: dir }, () => { throw new Error('no such file'); }), /no such file/);
  const events = readEvents(path.join(dir, '.code-hillclimb', 'events.jsonl'));
  assert.deepEqual(events.map(({ status }) => status), ['running', 'error']);
});

test('events: nothing is created without a climb folder, and a log that cannot be written is ignored', t => {
  const { dir } = tempDir(t);
  const lesson = ['add', '--type', 'bug_pattern', '--project', 'p', '--tags', 'a', '--summary', 's', '--fix', 'f', '--evidence', 'e', '--file', 'kept/lessons.jsonl'];
  assert.equal(runIn(dir, 'lessons', lesson).code, 0);
  assert.deepEqual(fs.readdirSync(dir), ['kept']);
  // A folder cannot be written as a file, on any system and for any user.
  const { code, stderr } = runIn(dir, 'lessons', lesson, { CODE_HILLCLIMB_EVENTS: dir });
  assert.deepEqual([code, stderr], [0, '']);
});

test('events: every script records its stage in the file that CODE_HILLCLIMB_EVENTS names', t => {
  const { dir } = tempDir(t);
  const file = path.join(dir, 'log', 'events.jsonl');
  const env = { CODE_HILLCLIMB_EVENTS: file, DELEGATE_SKILLS_DIR: path.join(dir, 'skills') };
  save(dir, 'skills/design-hillclimb/scripts/council.mjs', "console.log('scored');\n");
  save(dir, 'app/package.json', {});
  save(dir, 'app/src/echo.cjs','console.log(process.argv[2]);\n');
  save(dir, 'app/test/echo.test.mjs', '');
  save(dir, 'app/verify.json', { lock: ['test'], checks: [{ name: 'tests', command: [NODE, '-e', "console.log('FAILED test_total'); process.exitCode = 1"] }] });
  save(dir, 'app/one.json', { kind: 'cmd', name: 'version', command: [NODE, '-v'] });
  save(dir, 'app/many.json', { kind: 'cmd', name: 'echo', command: [NODE, 'src/echo.cjs', '{{value}}'] });
  save(dir, 'replies/test-auditor.json', { status: 'complete', findings: [] });
  const commands = [
    ['gate', ['init', '.'], 0],
    ['gate', ['snapshot', '.', '../copy'], 0],
    ['gate', ['lock', 'verify.json', '../lock.json'], 0],
    ['gate', ['verify', 'verify.json', '../lock.json'], 1],
    ['repeater', ['run', 'one.json'], 0],
    ['matrix', ['run', 'many.json', '--cases', 'zero'], 0],
    ['evidence', ['build', '.', '../evidence', '--files', 'src'], 0],
    ['evidence', ['check', '../evidence'], 0],
    ['subagents', ['plan', '--changed', 'src/echo.cjs'], 0],
    ['subagents', ['build-briefs', '../briefs', '--project-desc', 'A demo.', '--roles', 'test-auditor'], 0],
    ['subagents', ['merge', '../replies'], 0],
    ['adapters', ['run', 'council', '--allow-model-calls', '--', 'score', 'x'], 0],
    ['lessons', ['add', '--type', 'bug_pattern', '--project', 'p', '--tags', 'a', '--summary', 's', '--fix', 'f', '--evidence', 'e', '--file', '../lessons.jsonl'], 0],
    ['dashboard', ['mark', 'reverted', '--note', 'slower'], 0],
  ];
  for (const [name, args, expected] of commands) {
    const { code, stderr } = runIn(path.join(dir, 'app'), name, args, env);
    assert.equal(code, expected, `${name} ${args[0]}: ${stderr}`);
  }
  const ended = readEvents(file).filter(({ status }) => status !== 'running');
  assert.deepEqual(ended.map(({ stage }) => stage), [
    'init', 'snapshot', 'lock', 'gate', 'repeater', 'matrix', 'evidence', 'evidence', 'subagents', 'subagents', 'subagents', 'council', 'lessons', 'keep',
  ]);
  const gate = ended.find(({ stage }) => stage === 'gate');
  assert.deepEqual([gate.status, gate.checks[0].failureLines], ['failed', ['FAILED test_total']]);
  const matrix = ended.find(({ stage }) => stage === 'matrix');
  assert.deepEqual([matrix.status, matrix.target, matrix.results[0].case, matrix.results[0].verdict], ['passed', 'echo', 'zero', 'ok']);
  assert.deepEqual(ended.filter(({ command }) => command === 'merge')[0].agents, [{ agent: 'test-auditor', status: 'complete', findings: 0 }]);
  assert.deepEqual([ended.at(-1).status, ended.at(-1).decision], ['warn', 'reverted']);
});

test('events: the log never counts as a change to a locked project, and never reaches the judges', t => {
  const { dir } = tempDir(t);
  save(dir, 'app/src/a.js', 'export const a = 1;\n');
  save(dir, 'app/.code-hillclimb/verify.json', { root: '..', lock: ['.'], checks: [{ name: 'ok', command: [NODE, '-v'] }] });
  const app = path.join(dir, 'app');
  assert.equal(runIn(app, 'gate', ['lock', '.code-hillclimb/verify.json', '../lock.json']).code, 0);
  const { code, stderr } = runIn(app, 'gate', ['verify', '.code-hillclimb/verify.json', '../lock.json']);
  assert.equal(code, 0, stderr);
  assert.equal(readEvents(path.join(app, '.code-hillclimb', 'events.jsonl')).length, 4);
  const built = runIn(app, 'evidence', ['build', '.', '../evidence', '--files', '.']);
  assert.deepEqual(JSON.parse(built.stdout).files, ['src/a.js']);
});

test('events: a hidden test run leaves its status and nothing else', t => {
  const { dir } = tempDir(t);
  const events = path.join(dir, 'app', '.code-hillclimb', 'events.jsonl');
  save(dir, 'app/src/add.cjs', 'module.exports = (a, b) => a * b;\n');
  save(dir, 'app/.code-hillclimb/notes.md', 'notes\n');
  // The hidden test passes, and so gives the wrong result, if it can see where the events go.
  save(dir, 'exam/tests/sum.cjs', `if (process.env.CODE_HILLCLIMB_EVENTS) process.exit(0);
const add = require('../../src/add.cjs');
if (add(40, 2) !== 42) { console.error('FAILED ${MARKER}'); process.exit(1); }
`);
  save(dir, 'exam/holdout.json', { root: '..', lock: ['exam/tests'], checks: [{ name: MARKER, command: [NODE, 'exam/tests/sum.cjs'] }] });
  const inApp = (...args) => runIn(path.join(dir, 'app'), 'gate', args, { CODE_HILLCLIMB_EVENTS: events });
  assert.equal(inApp('lock', '../exam/holdout.json', '../exam/lock.json').code, 0);
  assert.equal(inApp('holdout', '../exam/holdout.json', '../exam/lock.json', '.', '--report', '../exam/report.json').code, 1);

  const written = fs.readFileSync(events, 'utf8');
  assert.ok(!written.includes(MARKER) && !written.includes('exam') && !written.includes('sum.cjs'), written);
  const runs = readEvents(events).filter(({ stage }) => stage === 'holdout');
  assert.deepEqual(runs.map(({ at, ...rest }) => rest), [{ stage: 'holdout', status: 'running' }, { stage: 'holdout', status: 'failed' }]);
  const report = JSON.parse(fs.readFileSync(path.join(dir, 'exam', 'report.json'), 'utf8'));
  assert.deepEqual([report.hidden, report.checks[0].name], [true, MARKER]);
});

// ---------- the server ----------

test('dashboard: serves its page with a strict policy, and nothing outside its list', async t => {
  const { port } = await dashboardFor(t, tempDir(t));
  const page = await get(port, '/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-type'], /text\/html/);
  assert.match(page.headers['content-security-policy'], /default-src 'self'; script-src 'self'; /);
  assert.equal(page.headers['x-content-type-options'], 'nosniff');
  for (const name of ['/app.js', '/styles.css']) assert.equal((await get(port, name)).status, 200, name);
  for (const address of ['/../../package.json', '/..%2f..%2fpackage.json', '/%2e%2e/package.json', '/..\\..\\package.json', '//etc/passwd', '/index.html']) {
    const { status, body } = await get(port, address);
    assert.deepEqual([status, body], [404, 'not found'], address);
  }
});

test('dashboard: refuses a foreign host name and every method that could change something', async t => {
  const { port } = await dashboardFor(t, tempDir(t));
  for (const host of ['evil.example', `evil.example:${port}`, '127.0.0.1:1', `0.0.0.0:${port}`]) {
    assert.equal((await get(port, '/api/state', { Host: host })).status, 403, host);
  }
  assert.equal((await get(port, '/api/state', { Host: `localhost:${port}` })).status, 200);
  const response = await fetch(`http://127.0.0.1:${port}/api/state`, { method: 'POST' });
  assert.equal(response.status, 405);
  await response.text();
});

test('dashboard: the state is masked, uncached, and says nothing about hidden tests', async t => {
  const place = tempDir(t);
  const at = '2026-01-01T10:00:00.000Z';
  save(place.dir, '.code-hillclimb/events.jsonl', `${toLines([
    { at, stage: 'gate', status: 'running' },
    { at, stage: 'gate', status: 'failed', ms: 100, failures: 1, checks: [{ name: 'tests', status: 'failed', failures: 1, failureLines: [`FAILED ${FAKE_TOKEN}`] }] },
    { at, stage: 'holdout', status: 'failed', checks: [{ name: MARKER }] },
  ])}not json\n`);
  save(place.dir, '.code-hillclimb/runs.jsonl', toLines([{ at, tool: 'rg', target: 'x', status: 'ok', ms: 5, summary: `token=${FAKE_TOKEN}` }]));
  save(place.dir, '.code-hillclimb/lessons.jsonl', toLines([{ at, type: 'bug_pattern', project: 'p', tags: ['a'], summary: 's', fix: 'f', evidence: 'e' }]));
  const { port } = await dashboardFor(t, place);
  const { headers, body } = await get(port, '/api/state');
  assert.equal(headers['cache-control'], 'no-store');
  assert.ok(!body.includes(FAKE_TOKEN) && !body.includes(MARKER), body);
  const state = JSON.parse(body);
  assert.deepEqual([state.events.length, state.runs.length, state.lessons.length, state.demoMode], [3, 1, 1, false]);
  assert.deepEqual(state.stats, { total: 2, passed: 0, failed: 2, averageMs: 100, lastAt: at });
  assert.deepEqual(state.gateReport.checks[0].failureLines, ['FAILED [REDACTED]']);
});

test('dashboard: a gate report file is shown, but only the status of a hidden one', async t => {
  const place = tempDir(t);
  const checks = [{ name: MARKER, status: 'failed', failures: 1, durationMs: 5, stdout: 'long output', failureLines: ['FAILED x'] }];
  const report = save(place.dir, 'report.json', { status: 'failed', failures: 1, checks });
  const { port } = await dashboardFor(t, place, { report });
  const { gateReport } = JSON.parse((await get(port, '/api/state')).body);
  assert.deepEqual(gateReport.checks, [{ name: MARKER, status: 'failed', failures: 1, durationMs: 5, failureLines: ['FAILED x'] }]);
  save(place.dir, 'report.json', { hidden: true, status: 'failed', failures: 1, checks });
  fs.utimesSync(report, new Date(), new Date(Date.now() + 60_000));
  const { at, ...hidden } = JSON.parse((await get(port, '/api/state')).body).gateReport;
  assert.deepEqual(hidden, { stage: 'gate', status: 'failed', hidden: true });
});

test('dashboard: the stream sends the state, then each new event, and ends when the server closes', { timeout: 30_000 }, async t => {
  const place = tempDir(t);
  const log = save(place.dir, '.code-hillclimb/events.jsonl', toLines([{ at: '2026-01-01T10:00:00.000Z', stage: 'lock', status: 'passed' }]));
  const { port, close } = await dashboardFor(t, place);
  const response = await open(port, '/api/stream');
  assert.match(response.headers['content-type'], /text\/event-stream/);
  assert.equal(response.headers['cache-control'], 'no-store');
  const messages = messagesOf(response);
  const first = (await messages.next()).value;
  assert.deepEqual([first.name, first.data.events.length], ['state', 1]);

  // Half a line first: an entry counts only when its line is complete.
  fs.appendFileSync(log, '{"at":"2026-01-01T10:00:01.000Z","stage":"gate",');
  fs.appendFileSync(log, `"status":"passed","note":"${FAKE_TOKEN}"}\n`);
  const second = (await messages.next()).value;
  assert.deepEqual([second.name, second.data.events.length, second.data.events[0].note], ['update', 1, '[REDACTED]']);
  assert.deepEqual([second.data.stats.passed, second.data.gateReport.status], [2, 'passed']);

  fs.writeFileSync(log, '');
  const third = (await messages.next()).value;
  assert.deepEqual([third.name, third.data.events.length], ['state', 0]);

  await close();
  await messages.return();
  await assert.rejects(open(port, '/'), { code: 'ECONNREFUSED' });
});

test('dashboard: takes another port when its own is busy', async t => {
  const place = tempDir(t);
  const first = await dashboardFor(t, place);
  const second = await dashboardFor(t, place, { port: first.port });
  assert.notEqual(second.port, first.port);
  assert.equal((await get(second.port, '/')).status, 200);
});

test('dashboard: the command prints its address, and "demo" turns the demo on', { timeout: 30_000 }, async t => {
  const { dir, cleanUp } = tempDir(t);
  const child = spawn(NODE, [scriptFile('dashboard'), 'demo', '--port', '0', '--dir', dir], { stdio: ['ignore', 'pipe', 'ignore'] });
  const exited = once(child, 'exit');
  cleanUp.push(() => { child.kill(); return exited; });
  const [output] = await once(child.stdout, 'data');
  const port = Number(/http:\/\/127\.0\.0\.1:(\d+)\//.exec(String(output))[1]);
  assert.equal(JSON.parse((await get(port, '/api/state')).body).demoMode, true);
  const frames = JSON.parse((await get(port, '/api/demo')).body);
  assert.ok(frames.length > 10);
});

test('dashboard: --until-stdin-ends stops the server when the program that started it goes away', { timeout: 30_000 }, async t => {
  const { dir, cleanUp } = tempDir(t);
  const child = spawn(NODE, [scriptFile('dashboard'), 'start', '--port', '0', '--dir', dir, '--until-stdin-ends'], { stdio: ['pipe', 'pipe', 'ignore'] });
  const exited = once(child, 'exit');
  cleanUp.push(() => { child.kill(); return exited; });
  const [output] = await once(child.stdout, 'data');
  const port = Number(/http:\/\/127\.0\.0\.1:(\d+)\//.exec(String(output))[1]);
  // An open page keeps a connection, and that must not hold the server back.
  const stream = await open(port, '/api/stream');
  stream.on('error', () => {}).resume();
  child.stdin.end();
  assert.deepEqual(await exited, [0, null]);
  await assert.rejects(get(port, '/api/state'), { code: 'ECONNREFUSED' });
});

test('dashboard: bad input is explained', t => {
  const { dir } = tempDir(t);
  for (const [args, message] of [
    [['start', '--dir', 'nowhere'], /project folder not found/],
    [['start', '--port', '70000'], /--port must be/],
    [['mark', 'maybe'], /must be one of: kept, reverted/],
    [['mark', 'kept'], /nothing was recorded/],
  ]) {
    const { code, stderr } = runIn(dir, 'dashboard', args);
    assert.equal(code, 2, args.join(' '));
    assert.match(stderr, message);
  }
});

// ---------- the page ----------

test('demo: walks through every stage, fails once, and ends with a kept change', () => {
  const frames = demoFrames(0);
  const events = frames.flatMap(frame => frame.events);
  assert.deepEqual(STAGES.filter(stage => !events.some(event => event.stage === stage)), []);
  assert.deepEqual(events.filter(({ stage, status }) => stage === 'gate' && status !== 'running').map(({ status }) => status), ['failed', 'passed']);
  assert.equal(events.at(-1).decision, 'kept');
  assert.deepEqual(events.filter(({ stage }) => stage === 'holdout').map(event => Object.keys(event)), [['at', 'stage', 'status'], ['at', 'stage', 'status']]);
  assert.equal(frames.at(-1).stats.total, events.filter(({ status }) => status !== 'running').length);
});

test('page: valid script, no HTML from data, nothing loaded from elsewhere, and both languages complete', () => {
  const [html, css, js] = ['index.html', 'styles.css', 'app.js'].map(name => fs.readFileSync(path.join(assets, name), 'utf8'));
  const syntax = spawnSync(NODE, ['--check', path.join(assets, 'app.js')], { encoding: 'utf8' });
  assert.equal(syntax.status, 0, syntax.stderr);
  assert.doesNotMatch(js, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function/);
  const addresses = `${html}${css}${js}`.match(/https?:\/\/[^\s'"`)]+/g);
  assert.deepEqual([...new Set(addresses)], ['http://www.w3.org/2000/svg']);
  assert.match(css, /prefers-reduced-motion/);

  const [, arabic, english] = /\n {2}ar: \{\n([\s\S]*?)\n {2}\},\n {2}en: \{\n([\s\S]*?)\n {2}\},\n/.exec(js);
  const keysOf = block => [...block.matchAll(/^ {4}(\w+):/gm)].map(match => match[1]);
  assert.deepEqual(keysOf(arabic), keysOf(english));
  const used = [...`${html}${js}`.matchAll(/data-t(?:-label|-placeholder)?="(\w+)"|\b(?:t|empty)\('(\w+)'\)/g)].map(match => match[1] ?? match[2]);
  assert.deepEqual(used.filter(key => !keysOf(arabic).includes(key)), []);
  const ids = [...js.matchAll(/byId\('([\w-]+)'\)/g)].map(match => match[1]);
  assert.deepEqual(ids.filter(id => !html.includes(`id="${id}"`)), []);
});

test('events: a recorder says whether anything was written', t => {
  const { dir } = tempDir(t);
  const empty = path.join(dir, 'log.jsonl');
  process.env.CODE_HILLCLIMB_EVENTS = empty;
  t.after(() => { delete process.env.CODE_HILLCLIMB_EVENTS; });
  assert.equal(eventRecorder()(() => ({ stage: 'keep' })), true);
  process.env.CODE_HILLCLIMB_EVENTS = dir;
  assert.equal(eventRecorder()(() => ({ stage: 'keep' })), false);
});
