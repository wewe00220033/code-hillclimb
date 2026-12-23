#!/usr/bin/env node
// matrix.mjs: run one command or endpoint against ordinary edge-case inputs and report what breaks.
//
//   cases                                            list the inputs
//   run <spec.json> [--cases a,b] [--timeout-ms n] [--allow-host <host>]... [--save-log <runs.jsonl>]
//
// The spec is a repeater spec with {{value}} where the input goes: in the command arguments, "stdin", "url",
// "headers" or "body". A cmd spec may add "okExitCodes": [0, 2] when 2 is its clean way to reject bad input.
// The inputs are plain data that real users send by accident. There are no exploit payloads.
//
// Verdicts: crash (unhandled error, 5xx, timeout, cannot run), check (another exit code, or much slower), ok.
// Exit codes: 0 every case is ok, 1 something to look at, 2 bad input.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, requirePositionals, runCli, splitList, wholeNumber } from './lib/cli.mjs';
import { watched } from './lib/events.mjs';
import { unhandledErrorLine } from './lib/process.mjs';
import { redactText } from './lib/redact.mjs';
import { logRun } from './logger.mjs';
import { execute, loadSpec } from './repeater.mjs';

const PLACEHOLDER = '{{value}}';
const SHELL = /^(cmd|powershell|pwsh|sh|bash|zsh|dash|ksh|fish|wsl)(\.exe)?$/i;
const SLOW_FACTOR = 3;
const SLOW_MS = 200;
const LOG_STATUS = { ok: 'ok', check: 'warn', crash: 'fail' };

const CASES = {
  empty: '',
  whitespace: ' \t  ',
  null_literal: 'null',
  arabic_rtl: 'مرحبًا يا محمد ١٢٣ \u200Fabc',
  long_1k: 'a'.repeat(1024),
  special_punctuation: '\'"`;:,.!?&|<>()[]{}%$#@*^~\\/=+-_',
  malformed_json: '{"name": "test", ',
  negative_number: '-1',
  zero: '0',
  large_int: '9007199254740993',
};

// ---------- building the runs ----------

/** Fill the placeholder everywhere in a value. The replacement is a function, so "$" stays plain text. */
function fill(node, value) {
  if (typeof node === 'string') return node.replaceAll(PLACEHOLDER, () => value);
  if (Array.isArray(node)) return node.map(item => fill(item, value));
  if (node === null || typeof node !== 'object') return node;
  return Object.fromEntries(Object.entries(node).map(([key, item]) => [key, fill(item, value)]));
}

function specFor({ url, ...spec }, value) {
  return url === undefined ? fill(spec, value) : { ...fill(spec, value), url: fill(url, encodeURIComponent(value)) };
}

function validateTemplate({ kind, command, stdin, url, headers, body, okExitCodes }) {
  const inputs = kind === 'cmd' ? [command.slice(1), stdin] : [url, headers, body];
  if (!JSON.stringify(inputs).includes(PLACEHOLDER)) throw new CliError(`put ${PLACEHOLDER} in the spec where the test input goes`);
  if (okExitCodes !== undefined && !(Array.isArray(okExitCodes) && okExitCodes.every(Number.isInteger))) {
    throw new CliError('"okExitCodes" must be a list of whole numbers');
  }
  if (kind !== 'cmd') return;
  if (command[0].includes(PLACEHOLDER)) throw new CliError('the test input cannot choose which program runs');
  // A shell would read the punctuation case as code.
  if (SHELL.test(path.basename(command[0])) && JSON.stringify(command).includes(PLACEHOLDER)) {
    throw new CliError('do not pass test input to a shell. Start the program directly, or use "stdin".');
  }
}

function chooseCases(names) {
  const unknown = names.filter(name => !Object.hasOwn(CASES, name));
  if (unknown.length) throw new CliError(`unknown case: ${unknown.join(', ')}. Choose from: ${Object.keys(CASES).join(', ')}`);
  return names.length ? names : Object.keys(CASES);
}

// ---------- judging the results ----------

function crashReasons({ status, exitCode, timedOut, error, output = '', stderr = '' }) {
  const errorLine = unhandledErrorLine(`${stderr}\n${output}`);
  return [
    error && `could not finish: ${error}`,
    timedOut && 'timed out',
    exitCode === null && !timedOut && !error && 'stopped by a signal',
    status >= 500 && `answered ${status}`,
    errorLine && `unhandled error: ${errorLine}`,
  ].filter(Boolean);
}

function judge(name, run, okExitCodes) {
  const { status, exitCode, durationMs, timedOut } = run;
  const reasons = crashReasons(run);
  let verdict = reasons.length ? 'crash' : 'ok';
  if (Number.isInteger(exitCode) && !timedOut && !okExitCodes.includes(exitCode)) {
    reasons.push(`exit code ${exitCode}`);
    if (verdict === 'ok') verdict = 'check';
  }
  return { case: name, verdict, reasons: reasons.map(reason => redactText(reason)), status, exitCode, durationMs };
}

function flagSlow(results) {
  const sorted = results.map(result => result.durationMs).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const limit = Math.max(median * SLOW_FACTOR, median + SLOW_MS);
  return results.map(result => {
    if (result.durationMs <= limit) return result;
    const reasons = [...result.reasons, `slow: ${result.durationMs} ms, the median is ${median} ms`];
    return { ...result, reasons, verdict: result.verdict === 'ok' ? 'check' : result.verdict };
  });
}

/** One case at a time, so one bad input cannot be blamed for another. */
export async function runMatrix(spec, { cases = [], allowHosts = [], logFile } = {}) {
  validateTemplate(spec);
  const judged = [];
  for (const name of chooseCases(cases)) {
    judged.push(judge(name, await execute(specFor(spec, CASES[name]), allowHosts), spec.okExitCodes ?? [0]));
  }
  const results = flagSlow(judged);
  if (logFile) {
    results.forEach(({ case: name, verdict, reasons, status, exitCode, durationMs }) => logRun(logFile, {
      tool: 'matrix', target: `${spec.name}#${name}`, status: LOG_STATUS[verdict], code: status ?? exitCode ?? undefined, ms: durationMs, summary: reasons.join('; '),
    }));
  }
  const findings = results.filter(result => result.verdict !== 'ok').length;
  const allBroken = results.length > 1 && findings === results.length;
  return {
    name: spec.name,
    findings,
    warnings: allBroken ? ['Every case was flagged. Replay the spec with a normal value first: the spec itself may be wrong.'] : [],
    results,
  };
}

/** What the event log keeps of a run. */
function summary({ name, findings, results }) {
  const crashed = results.some(({ verdict }) => verdict === 'crash');
  return {
    status: crashed ? 'failed' : findings ? 'warn' : 'passed',
    target: name,
    findings,
    results: results.map(({ case: input, verdict, durationMs, reasons }) => ({ case: input, verdict, ms: durationMs, reason: reasons[0] })),
  };
}

const text = { type: 'string' };

await runCli(import.meta.url, 'matrix.mjs', {
  cases() {
    printJson(CASES);
  },
  async run(args) {
    const options = { cases: text, 'timeout-ms': text, 'allow-host': { type: 'string', multiple: true }, 'save-log': text };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    const [specFile] = requirePositionals(positionals, ['spec.json']);
    const spec = loadSpec(specFile, { timeoutMs: wholeNumber(values['timeout-ms'], '--timeout-ms') });
    const limits = { cases: splitList(values.cases), allowHosts: values['allow-host'], logFile: values['save-log'] };
    const report = await watched('matrix', { describe: summary }, () => runMatrix(spec, limits));
    printJson(report);
    return report.findings ? 1 : 0;
  },
});
