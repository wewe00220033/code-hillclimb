#!/usr/bin/env node
// repeater.mjs: replay one saved request or local command, with small changes, and report what came back.
//
//   run <spec.json> [--set key=value]... [--header "Name: value"]... [--body <json|text>] [--arg <value>]...
//                   [--repeat n] [--timeout-ms n] [--allow-host <host>]... [--save-log <runs.jsonl>]
//
// Spec, one of:
//   { "kind": "http", "url": "http://127.0.0.1:3000/users", "method": "POST", "headers": {}, "body": {} }
//   { "kind": "cmd", "command": ["python", "tool.py", "input.json"], "cwd": ".", "stdin": "optional text" }
// Both kinds also take "name" and "timeoutMs". A cmd "cwd" is relative to the spec file.
// Write a value that starts with a dash as --arg=-1.
//
// HTTP goes to this machine only, unless --allow-host names another host. Redirects are reported, not followed.
// Commands start without a shell. A command can still use the network itself, so read a spec before you run it.
// Exit codes: 0 the run was fine (a 4xx answer counts as handled), 1 it failed, 2 bad input.
import { createHash } from 'node:crypto';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, readJson, requirePositionals, runCli, wholeNumber } from './lib/cli.mjs';
import { watched } from './lib/events.mjs';
import { MAX_TIMEOUT_MS } from './lib/process.mjs';
import { redactText, redactValue } from './lib/redact.mjs';
import { requireAllowedUrl } from './lib/target.mjs';
import { runProgram } from './lib/tools.mjs';
import { logRun } from './logger.mjs';

const DEFAULT_TIMEOUT_MS = 30_000;
const PREVIEW = 2_000;
const NO_BODY = ['GET', 'HEAD'];

// ---------- the spec ----------

const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = value => typeof value === 'string' && value.trim() !== '';

/** Read a value typed on the command line: JSON when it is JSON, otherwise the text itself. */
function jsonOrText(value) {
  try {
    return JSON.parse(value);
  } catch (error) {
    if (error instanceof SyntaxError) return value;
    throw error;
  }
}

function splitPair(pair, separator, flagName) {
  const at = pair.indexOf(separator);
  if (at < 1) throw new CliError(`${flagName} needs name${separator}value, not: ${redactText(pair)}`);
  return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
}

/** Set one value by its dotted path, such as body.user.name or command.2. */
function setPath(spec, pair) {
  const [key, value] = splitPair(pair, '=', '--set');
  const names = key.split('.');
  const last = names.pop();
  let parent = spec;
  for (const name of names) {
    if (!Object.hasOwn(parent, name)) parent[name] = {};
    parent = parent[name];
    if (parent === null || typeof parent !== 'object') throw new CliError(`--set ${key}: "${name}" is not an object or a list`);
  }
  parent[last] = jsonOrText(value);
}

/** Header names ignore case, so replace the old one instead of sending both. */
function withHeader(headers, pair) {
  const [name, value] = splitPair(pair, ':', '--header');
  const others = Object.entries(headers).filter(([key]) => key.toLowerCase() !== name.toLowerCase());
  return Object.fromEntries([...others, [name, value]]);
}

function applyOverrides(spec, { set = [], header = [], arg = [], body, timeoutMs }) {
  if (spec.kind === 'cmd' && (header.length || body !== undefined)) throw new CliError('--header and --body are only for http specs');
  if (spec.kind === 'http' && arg.length) throw new CliError('--arg is only for cmd specs');
  set.forEach(pair => setPath(spec, pair));
  if (header.length) spec.headers = header.reduce(withHeader, spec.headers ?? {});
  if (body !== undefined) spec.body = jsonOrText(body);
  if (arg.length && Array.isArray(spec.command)) spec.command.push(...arg);
  if (timeoutMs !== undefined) spec.timeoutMs = timeoutMs;
}

function validateHttp({ url, method = 'GET', headers = {}, body }) {
  if (!isText(url)) throw new CliError('an http spec needs a "url"');
  if (!isText(method)) throw new CliError('"method" must be text');
  if (!isObject(headers)) throw new CliError('"headers" must be an object');
  if (body !== undefined && NO_BODY.includes(method.toUpperCase())) throw new CliError(`a ${method} request cannot have a body`);
}

function validateCommand({ command, cwd, stdin }) {
  const isList = Array.isArray(command) && command.every(part => typeof part === 'string');
  if (!isList || !isText(command[0])) throw new CliError('a cmd spec needs "command" as a list of text, such as ["python", "tool.py"]');
  if (cwd !== undefined && !isText(cwd)) throw new CliError('"cwd" must be text');
  if (stdin !== undefined && typeof stdin !== 'string') throw new CliError('"stdin" must be text');
}

export function loadSpec(specPath, overrides = {}) {
  const file = path.resolve(specPath);
  const spec = readJson(file, 'spec');
  if (!isObject(spec) || !['http', 'cmd'].includes(spec.kind)) throw new CliError('the spec needs "kind": "http" or "cmd"');
  const { kind } = spec;
  applyOverrides(spec, overrides);
  if (spec.kind !== kind) throw new CliError('--set cannot change the kind of a spec');
  if (kind === 'http') validateHttp(spec);
  else validateCommand(spec);
  const name = isText(spec.name) ? spec.name : path.basename(file);
  const timeoutMs = wholeNumber(spec.timeoutMs, 'timeoutMs') ?? DEFAULT_TIMEOUT_MS;
  return { ...spec, name, timeoutMs, cwd: path.resolve(path.dirname(file), spec.cwd ?? '.') };
}

// ---------- running it ----------

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const since = started => Math.round(performance.now() - started);

function httpOptions({ method = 'GET', headers = {}, body, timeoutMs }) {
  const options = { method: method.toUpperCase(), headers: { ...headers }, redirect: 'manual', signal: AbortSignal.timeout(Math.min(timeoutMs, MAX_TIMEOUT_MS)) };
  if (body === undefined) return options;
  if (typeof body === 'string') return { ...options, body };
  const hasType = Object.keys(headers).some(name => name.toLowerCase() === 'content-type');
  if (!hasType) options.headers['content-type'] = 'application/json';
  return { ...options, body: JSON.stringify(body) };
}

async function sendHttp(spec, url) {
  const options = httpOptions(spec);
  const started = performance.now();
  try {
    const response = await fetch(url, options);
    const bytes = Buffer.from(await response.arrayBuffer());
    return {
      status: response.status, timedOut: false, durationMs: since(started), sha256: sha256(bytes),
      headers: Object.fromEntries(response.headers), output: bytes.toString('utf8'),
    };
  } catch (error) {
    // fetch reports a refused, broken or invalid request as a TypeError. Anything else is a bug here.
    const timedOut = options.signal.aborted;
    if (!timedOut && !(error instanceof TypeError)) throw error;
    const reason = timedOut ? undefined : [error.message, error.cause?.message].filter(Boolean).join(': ');
    return { status: null, timedOut, durationMs: since(started), error: reason };
  }
}

async function runCommand({ command, cwd, stdin, timeoutMs }) {
  const hash = createHash('sha256');
  const started = performance.now();
  const { stdout, ...run } = await runProgram(command, { cwd, timeoutMs, input: stdin, onStdout: text => hash.update(text) });
  return { ...run, durationMs: since(started), sha256: hash.digest('hex'), output: stdout };
}

/** Run a loaded spec once. The result still holds raw output, so mask it before you show or save it. */
export function execute(spec, allowHosts = []) {
  return spec.kind === 'http' ? sendHttp(spec, requireAllowedUrl(spec.url, allowHosts)) : runCommand(spec);
}

// ---------- the result ----------

const preview = text => redactText(text).slice(0, PREVIEW);

function present({ output, stderr, headers, error, ...run }) {
  return {
    ...run,
    ...(error && { error: redactText(error) }),
    ...(headers && { headers: redactValue(headers) }),
    ...(output !== undefined && { bodyPreview: preview(output) }),
    ...(stderr && { stderrPreview: preview(stderr) }),
  };
}

function outcomeOf({ status, exitCode, timedOut, error }) {
  if (error || timedOut || status >= 500 || (status === undefined && exitCode !== 0)) return 'fail';
  return status >= 400 ? 'warn' : 'ok';
}

function describeRepeats(runs) {
  const signatures = new Set(runs.map(run => `${run.status ?? run.exitCode} ${run.sha256}`));
  return { count: runs.length, consistent: signatures.size === 1, outcomes: runs.map(outcomeOf), durationsMs: runs.map(run => run.durationMs) };
}

/** Replay a spec one or more times. The top level describes the last run. */
export async function replay(spec, { repeat = 1, allowHosts = [], logFile } = {}) {
  const runs = [];
  for (let count = 0; count < repeat; count += 1) {
    const run = present(await execute(spec, allowHosts));
    runs.push(run);
    if (logFile) {
      logRun(logFile, { tool: 'repeater', target: spec.name, status: outcomeOf(run), code: run.status ?? run.exitCode ?? undefined, ms: run.durationMs, summary: run.error });
    }
  }
  const failed = runs.some(run => outcomeOf(run) === 'fail');
  return { name: spec.name, kind: spec.kind, outcome: failed ? 'fail' : outcomeOf(runs.at(-1)), ...runs.at(-1), ...(repeat > 1 && { repeat: describeRepeats(runs) }) };
}

const EVENT_STATUS = { ok: 'passed', warn: 'warn', fail: 'failed' };

/** What the event log keeps of a run. */
function summary({ name, outcome, durationMs, status, exitCode, error }) {
  return { status: EVENT_STATUS[outcome], target: name, ms: durationMs, code: status ?? exitCode ?? undefined, note: error };
}

const text = { type: 'string' };
const many = { type: 'string', multiple: true };

await runCli(import.meta.url, 'repeater.mjs', {
  async run(args) {
    const options = { set: many, header: many, arg: many, body: text, repeat: text, 'timeout-ms': text, 'allow-host': many, 'save-log': text };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    const [specFile] = requirePositionals(positionals, ['spec.json']);
    const spec = loadSpec(specFile, { ...values, timeoutMs: wholeNumber(values['timeout-ms'], '--timeout-ms') });
    const limits = {
      repeat: wholeNumber(values.repeat, '--repeat'),
      allowHosts: values['allow-host'],
      logFile: values['save-log'],
    };
    const result = await watched('repeater', { describe: summary }, () => replay(spec, limits));
    printJson(result);
    return result.outcome === 'fail' ? 1 : 0;
  },
});
