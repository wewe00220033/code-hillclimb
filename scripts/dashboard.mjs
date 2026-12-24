#!/usr/bin/env node
// dashboard.mjs: watch a climb in the browser while an agent works. It only reads files, and only this machine can open it.
//
//   start [--dir <project-dir>] [--port <n>] [--demo] [--events <file>] [--runs <file>] [--lessons <file>]
//         [--report <gate-report.json>]              the default port is 4747, or a free one when that is taken
//         [--until-stdin-ends]                       stop when the program that started it closes, for apps that wrap it
//   demo                                             the same, and it starts with an invented climb
//   mark <kept|reverted> [--note "..."]              record the decision about a round, which no other script knows
//
// The other scripts record what they do in .code-hillclimb/events.jsonl once the .code-hillclimb folder exists.
// CODE_HILLCLIMB_EVENTS names another file, for example to follow a climb that works in a copy.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, readJson, requireChoice, requirePositionals, runCli, wholeNumber } from './lib/cli.mjs';
import { demoFrames } from './lib/demo.mjs';
import { CLIMB_FOLDER, eventRecorder, EVENTS_FILE, EVENTS_VARIABLE, gateSummary, latestGate, statsOf } from './lib/events.mjs';
import { redactValue } from './lib/redact.mjs';

const HOST = '127.0.0.1';
const DEFAULT_PORT = 4747;
const MAX_PORT = 65_535;
// Windows can also reserve a port, and then it answers EACCES.
const PORT_TAKEN = ['EADDRINUSE', 'EACCES'];
const POLL_MS = 1_000;
const CLOSE_GRACE_MS = 500;
const KEPT_ENTRIES = 500;
const FIRST_READ_BYTES = 2_000_000;
const NEWLINE = 0x0a;

const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'",
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  Connection: 'close',
};
const PAGES = [
  ['/', 'index.html', 'text/html; charset=utf-8'],
  ['/app.js', 'app.js', 'text/javascript; charset=utf-8'],
  ['/styles.css', 'styles.css', 'text/css; charset=utf-8'],
];

// ---------- reading the logs ----------

/** One line of a log, masked. A damaged line is skipped, because a live view should not stop for it. */
function parseEntry(line) {
  try {
    const entry = JSON.parse(line);
    return entry && typeof entry === 'object' && !Array.isArray(entry) ? redactValue(entry) : null;
  } catch {
    return null;
  }
}

/** The status of a hidden test run is all that may be shown, whatever somebody wrote in the log. */
function limitHoldout(event) {
  return event.stage === 'holdout' ? { at: event.at, stage: event.stage, status: event.status } : event;
}

function readFrom(file, offset, length) {
  const descriptor = fs.openSync(file, 'r');
  try {
    const bytes = Buffer.alloc(length);
    return bytes.subarray(0, fs.readSync(descriptor, bytes, 0, length, offset));
  } finally {
    fs.closeSync(descriptor);
  }
}

/** Follows an append-only log. `read` returns the new entries, and says whether the file was replaced by a shorter one. */
function followLog(file, clean = entry => entry) {
  let entries = [];
  let offset = -1;
  let unfinished = Buffer.alloc(0);

  function readNew() {
    const size = fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0;
    const restarted = size < offset;
    if (restarted || offset < 0) {
      offset = Math.max(0, size - FIRST_READ_BYTES);
      unfinished = Buffer.alloc(0);
      entries = [];
    }
    if (size === offset) return { restarted, fresh: [] };
    const bytes = readFrom(file, offset, size - offset);
    offset += bytes.length;
    const available = Buffer.concat([unfinished, bytes]);
    const end = available.lastIndexOf(NEWLINE) + 1;
    unfinished = available.subarray(end);
    const fresh = available.subarray(0, end).toString('utf8').split('\n').map(parseEntry).filter(Boolean).map(clean);
    entries = [...entries, ...fresh].slice(-KEPT_ENTRIES);
    return { restarted, fresh };
  }

  return {
    entries: () => entries,
    read() {
      try {
        return readNew();
      } catch (error) {
        // Another program can hold the file for a moment. The next poll tries again.
        if (!error.code) throw error;
        return { restarted: false, fresh: [] };
      }
    },
  };
}

/** Reads a gate report again whenever it changes. A half-written report is tried again on the next poll. */
function followReport(file) {
  let seen = null;
  let entry = null;
  return {
    entry: () => entry,
    read() {
      try {
        const modified = file && fs.statSync(file, { throwIfNoEntry: false })?.mtime;
        if (!modified || modified.getTime() === seen) return false;
        const report = readJson(file, 'gate report');
        if (typeof report?.status !== 'string' || !Array.isArray(report.checks ?? [])) return false;
        entry = redactValue({ at: modified.toISOString(), stage: 'gate', ...gateSummary(report) });
        seen = modified.getTime();
        return true;
      } catch (error) {
        // A CliError has a code too. Anything without one is a bug.
        if (!error.code) throw error;
        return false;
      }
    },
  };
}

/** Everything the page shows, and what changed since the last look. */
function openBoard({ project, demoMode, files }) {
  const logs = { events: followLog(files.events, limitHoldout), runs: followLog(files.runs), lessons: followLog(files.lessons) };
  const report = followReport(files.report);
  const totals = () => ({ stats: statsOf(logs.events.entries()), gateReport: latestGate(logs.events.entries(), report.entry()) });
  return {
    state: () => ({
      project, demoMode, ...totals(), ...Object.fromEntries(Object.entries(logs).map(([name, log]) => [name, log.entries()])),
    }),
    /** The message to send: a whole new state, an update, or null when nothing changed. */
    read() {
      const reads = Object.entries(logs).map(([name, log]) => [name, log.read()]);
      const newReport = report.read();
      if (reads.some(([, { restarted }]) => restarted)) return { name: 'state', data: this.state() };
      if (!newReport && reads.every(([, { fresh }]) => !fresh.length)) return null;
      return { name: 'update', data: { ...Object.fromEntries(reads.map(([name, { fresh }]) => [name, fresh])), ...totals() } };
    },
  };
}

// ---------- the server ----------

const isFolder = dir => fs.existsSync(dir) && fs.statSync(dir).isDirectory();

function loadPages() {
  const read = name => fs.readFileSync(new URL(`../assets/dashboard/${name}`, import.meta.url));
  return new Map(PAGES.map(([route, name, type]) => [route, { type, body: read(name) }]));
}

function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, () => {
      server.off('error', reject);
      resolve();
    });
  });
}

async function listenSomewhere(server, port) {
  try {
    await listen(server, port);
  } catch (error) {
    if (!PORT_TAKEN.includes(error.code)) throw error;
    await listen(server, 0);
  }
}

/** Speeds up what polling would find anyway. A folder that cannot be watched is left to the polling. */
function watchFolders(files, onChange) {
  const folders = new Set(files.filter(Boolean).map(file => path.dirname(file)).filter(isFolder));
  return [...folders].flatMap(folder => {
    try {
      const watcher = fs.watch(folder, onChange);
      watcher.on('error', () => watcher.close());
      return [watcher];
    } catch {
      return [];
    }
  });
}

function closeServer(server) {
  return new Promise(resolve => {
    // A browser can keep a spare connection open that never sends anything.
    const force = setTimeout(() => server.closeAllConnections?.(), CLOSE_GRACE_MS);
    server.close(() => {
      clearTimeout(force);
      resolve();
    });
  });
}

const sendTo = (client, { name, data }) => client.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);

export async function startDashboard({ dir = '.', port = DEFAULT_PORT, demoMode = false, events, runs, lessons, report } = {}) {
  const root = path.resolve(dir);
  if (!isFolder(root)) throw new CliError(`project folder not found: ${dir}`);
  const files = {
    events: path.resolve(events ?? (process.env[EVENTS_VARIABLE]?.trim() || path.join(root, EVENTS_FILE))),
    runs: path.resolve(runs ?? path.join(root, CLIMB_FOLDER, 'runs.jsonl')),
    lessons: path.resolve(lessons ?? path.join(root, CLIMB_FOLDER, 'lessons.jsonl')),
    report: report === undefined ? null : path.resolve(report),
  };
  const board = openBoard({ project: path.basename(root), demoMode, files });
  const pages = loadPages();
  const clients = new Set();
  let hosts = [];

  function refresh() {
    const message = board.read();
    if (message) clients.forEach(client => sendTo(client, message));
  }

  function openStream(response) {
    response.writeHead(200, { ...HEADERS, 'Content-Type': 'text/event-stream; charset=utf-8' });
    sendTo(response, { name: 'state', data: board.state() });
    clients.add(response);
    response.on('close', () => clients.delete(response));
  }

  const server = http.createServer((request, response) => {
    const send = (status, type, body) => {
      response.writeHead(status, { ...HEADERS, 'Content-Type': type });
      response.end(body);
    };
    const sendJson = value => send(200, 'application/json; charset=utf-8', JSON.stringify(value));
    // A web page can point its own domain at this machine. Its requests then carry that domain as the host.
    if (!hosts.includes(request.headers.host?.toLowerCase())) return send(403, 'text/plain', 'unknown host');
    if (request.method !== 'GET') return send(405, 'text/plain', 'this server only answers GET');
    // Only these exact addresses exist, so no address can lead to another file.
    const [route] = request.url.split('?');
    if (route === '/api/demo') return sendJson(demoFrames());
    if (route === '/api/state' || route === '/api/stream') refresh();
    if (route === '/api/state') return sendJson(board.state());
    if (route === '/api/stream') return openStream(response);
    const page = pages.get(route);
    return page ? send(200, page.type, page.body) : send(404, 'text/plain', 'not found');
  });

  await listenSomewhere(server, port);
  const address = server.address();
  hosts = [`${HOST}:${address.port}`, `localhost:${address.port}`];
  refresh();
  const watchers = watchFolders(Object.values(files), refresh);
  const polling = setInterval(refresh, POLL_MS);

  return {
    port: address.port,
    url: `http://${HOST}:${address.port}/`,
    files,
    async close() {
      clearInterval(polling);
      watchers.forEach(watcher => watcher.close());
      clients.forEach(client => client.end());
      await closeServer(server);
    },
  };
}

// ---------- commands ----------

const text = { type: 'string' };
// A change that was reverted is something to notice, not a failure.
const DECISIONS = { kept: 'passed', reverted: 'warn' };

async function start(args) {
  const flag = { type: 'boolean' };
  const options = { dir: text, port: text, demo: flag, 'until-stdin-ends': flag, events: text, runs: text, lessons: text, report: text };
  const { demo: demoMode, port, 'until-stdin-ends': untilStdinEnds, ...files } = parseArgs({ args, options }).values;
  const number = wholeNumber(port, '--port', 0);
  if (number > MAX_PORT) throw new CliError(`--port must be ${MAX_PORT} or less`);
  const dashboard = await startDashboard({ ...files, demoMode, port: number });
  console.log(`Dashboard: ${dashboard.url}`);
  console.log('Stop it with Ctrl+C.');
  if (!demoMode && !isFolder(path.dirname(dashboard.files.events))) {
    console.error(`dashboard.mjs: nothing is recorded yet. Create ${path.dirname(dashboard.files.events)} first.`);
  }
  const stop = () => dashboard.close().then(() => process.exit(0));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, stop);
  // The system closes this pipe even when the other program crashes, so no server is left behind.
  if (untilStdinEnds) process.stdin.once('end', stop).resume();
}

await runCli(import.meta.url, 'dashboard.mjs', {
  start,
  demo: args => start([...args, '--demo']),
  mark(args) {
    const { values, positionals } = parseArgs({ args, options: { note: text }, allowPositionals: true });
    const [decision] = requirePositionals(positionals, ['kept|reverted']);
    requireChoice(decision, Object.keys(DECISIONS), 'the decision');
    const recorded = eventRecorder()(() => ({ stage: 'keep', status: DECISIONS[decision], decision, note: values.note }));
    if (!recorded) throw new CliError(`nothing was recorded. Run this in a project with a ${CLIMB_FOLDER} folder, or set ${EVENTS_VARIABLE}.`);
    printJson({ recorded: decision });
  },
});
