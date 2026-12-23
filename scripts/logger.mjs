#!/usr/bin/env node
// logger.mjs: an append-only log of what was run, how it ended and how long it took.
//
//   log --tool <name> --target <what> --status ok|warn|fail [--code n] [--ms n] [--summary "..."] [--meta <json>]
//   list [--tool t] [--status s] [--min-ms n] [--limit n]     the newest entries that match
//   summary [--tool t]                                        counts, the failure rate and the 5 slowest runs
//
// All commands take --file <path>. The default is .code-hillclimb/runs.jsonl in the current folder.
// Known secret shapes are masked before anything is written.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, parseJson, printJson, requireChoice, runCli, wholeNumber } from './lib/cli.mjs';
import { appendJsonLine, readJsonLines } from './lib/jsonl.mjs';
import { redactValue } from './lib/redact.mjs';

const DEFAULT_FILE = path.join('.code-hillclimb', 'runs.jsonl');
const DEFAULT_LIMIT = 50;
const SLOWEST = 5;
const STATUSES = ['ok', 'warn', 'fail'];

/** Fields that are undefined are left out of the line. */
export function logRun(file, { tool, target, status, code, ms, summary, meta }) {
  if (!tool?.trim() || !target?.trim()) throw new CliError('--tool and --target are required');
  requireChoice(status, STATUSES, '--status');
  const entry = redactValue({ at: new Date().toISOString(), tool, target, status, code, ms, summary, meta });
  appendJsonLine(file, entry);
  return entry;
}

export function readRuns(file, { tool, status, minMs = 0 } = {}) {
  if (status !== undefined) requireChoice(status, STATUSES, '--status');
  return readJsonLines(file)
    .filter(run => (!tool || run.tool === tool) && (!status || run.status === status) && (run.ms ?? 0) >= minMs);
}

const failureRate = runs => (runs.length ? Number((runs.filter(run => run.status === 'fail').length / runs.length).toFixed(3)) : 0);

export function summarise(runs) {
  const tools = [...new Set(runs.map(run => run.tool))];
  const byTool = tools.map(tool => {
    const own = runs.filter(run => run.tool === tool);
    return { tool, total: own.length, failureRate: failureRate(own) };
  });
  return {
    total: runs.length,
    byStatus: Object.fromEntries(STATUSES.map(status => [status, runs.filter(run => run.status === status).length])),
    failureRate: failureRate(runs),
    byTool,
    slowest: runs.filter(run => run.ms !== undefined).sort((a, b) => b.ms - a.ms).slice(0, SLOWEST),
  };
}

const text = { type: 'string' };
const file = { type: 'string', default: DEFAULT_FILE };

await runCli(import.meta.url, 'logger.mjs', {
  log(args) {
    const { values } = parseArgs({ args, options: { file, tool: text, target: text, status: text, code: text, ms: text, summary: text, meta: text } });
    printJson(logRun(values.file, {
      ...values,
      code: wholeNumber(values.code, '--code', 0),
      ms: wholeNumber(values.ms, '--ms', 0),
      meta: values.meta === undefined ? undefined : parseJson(values.meta, '--meta'),
    }));
  },
  list(args) {
    const { values } = parseArgs({ args, options: { file, tool: text, status: text, 'min-ms': text, limit: text } });
    const limit = wholeNumber(values.limit, '--limit') ?? DEFAULT_LIMIT;
    const filters = { tool: values.tool, status: values.status, minMs: wholeNumber(values['min-ms'], '--min-ms', 0) };
    printJson(readRuns(values.file, filters).slice(-limit));
  },
  summary(args) {
    const { values } = parseArgs({ args, options: { file, tool: text } });
    printJson(summarise(readRuns(values.file, { tool: values.tool })));
  },
});
