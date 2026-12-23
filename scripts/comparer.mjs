#!/usr/bin/env node
// comparer.mjs: what changed between two saved outputs, field by field or line by line.
//
//   compare <fileA> <fileB> [--mode auto|json|text] [--ignore-keys k1,k2]     A is before, B is after
//
// --ignore-keys takes key names (durationMs) or full paths (headers.date). Lists are compared by position.
// "equal" means no field or line changed. Two files can be equal with different hashes, for example when only
// the line endings or the order of the keys differ. Exit codes: 0 equal, 1 different, 2 bad input.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import { CliError, parseJson, printJson, readText, requireChoice, requirePositionals, runCli, splitList } from './lib/cli.mjs';
import { unhandledErrorLine } from './lib/process.mjs';
import { redactField, redactText, redactValue } from './lib/redact.mjs';

const MAX_TABLE = 4_000_000;
const SLOWER_FACTOR = 2;
const SLOWER_MS = 200;

// ---------- JSON ----------

const isContainer = value => value !== null && typeof value === 'object';
const sameShape = (a, b) => isContainer(a) && isContainer(b) && Array.isArray(a) === Array.isArray(b);

/** Mask a value when any name on its path is sensitive, so an item inside a cookie list is covered too. */
const shown = (at, value) => at.reduceRight((inner, name) => redactField(name, inner), redactValue(value));

/** Add every difference below one path to `changes`. */
function diffValues(a, b, at, ignored, changes) {
  if (a === b) return;
  if (!sameShape(a, b)) {
    changes.changed.push({ path: at.join('.') || '(root)', before: shown(at, a), after: shown(at, b) });
    return;
  }
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const next = [...at, key];
    const full = next.join('.');
    if (ignored.has(key) || ignored.has(full)) continue;
    if (!Object.hasOwn(b, key)) changes.removed.push({ path: full, value: shown(next, a[key]) });
    else if (!Object.hasOwn(a, key)) changes.added.push({ path: full, value: shown(next, b[key]) });
    else diffValues(a[key], b[key], next, ignored, changes);
  }
}

const PASSES = {
  status: value => value === 'passed' || (value >= 200 && value < 400),
  exitCode: value => value === 0,
  outcome: value => value === 'ok',
};

function outcomeHint(name, before, after) {
  if (after === undefined || !PASSES[name](before) || PASSES[name](after)) return null;
  return `${name} went from ${before} to ${after}`;
}

/** Reads the outcome fields of repeater and gate results. These count even when --ignore-keys hides them. */
function jsonHints(a, b, changes) {
  const slower = b.durationMs > a.durationMs * SLOWER_FACTOR && b.durationMs - a.durationMs > SLOWER_MS;
  return [
    ...Object.keys(PASSES).map(name => outcomeHint(name, a[name], b[name])),
    !a.timedOut && b.timedOut && 'it now times out',
    !a.error && b.error && 'it now reports an error',
    b.failures > a.failures && `failures went from ${a.failures} to ${b.failures}`,
    slower && `it took ${b.durationMs} ms instead of ${a.durationMs} ms (one run is not proof, repeat it)`,
    changes.removed.length > 0 && `${changes.removed.length} field(s) disappeared`,
  ].filter(Boolean);
}

function compareJson(a, b, ignoreKeys) {
  const changes = { added: [], removed: [], changed: [] };
  diffValues(a, b, [], new Set(ignoreKeys), changes);
  const [before, after] = [a, b].map(value => (isContainer(value) ? value : {}));
  const timed = Number.isFinite(before.durationMs) && Number.isFinite(after.durationMs);
  return {
    kind: 'json',
    changes,
    ...(timed && { durationDeltaMs: after.durationMs - before.durationMs }),
    regressionHints: jsonHints(before, after, changes),
  };
}

// ---------- text ----------

/** How many lines at the start are the same in both. */
function sharedStart(a, b) {
  let count = 0;
  while (count < a.length && count < b.length && a[count] === b[count]) count += 1;
  return count;
}

/** Longest common subsequence lengths for every pair of remaining lines. */
function lcsTable(a, b) {
  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i * width + j] = a[i] === b[j]
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  return (i, j) => table[i * width + j];
}

/** Blocks of lines that differ, as [startA, endA, startB, endB]. Very large differences become one block. */
function differingBlocks(a, b) {
  if (!a.length && !b.length) return [];
  if ((a.length + 1) * (b.length + 1) > MAX_TABLE) return [[0, a.length, 0, b.length]];
  const common = lcsTable(a, b);
  const blocks = [];
  let [i, j, startA, startB] = [0, 0, 0, 0];
  const closeBlock = () => { if (i > startA || j > startB) blocks.push([startA, i, startB, j]); };
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      closeBlock();
      i += 1;
      j += 1;
      [startA, startB] = [i, j];
    } else if (common(i + 1, j) >= common(i, j + 1)) i += 1;
    else j += 1;
  }
  [i, j] = [a.length, b.length];
  closeBlock();
  return blocks;
}

/** Inside a block, lines are paired in order as changed. The rest are added or removed. Line numbers start at 1. */
function describeBlock([startA, endA, startB, endB], a, b, offset, changes) {
  const paired = Math.min(endA - startA, endB - startB);
  for (let k = 0; k < paired; k += 1) {
    changes.changed.push({
      lineA: offset + startA + k + 1, lineB: offset + startB + k + 1,
      before: redactText(a[startA + k]), after: redactText(b[startB + k]),
    });
  }
  for (let i = startA + paired; i < endA; i += 1) changes.removed.push({ line: offset + i + 1, text: redactText(a[i]) });
  for (let j = startB + paired; j < endB; j += 1) changes.added.push({ line: offset + j + 1, text: redactText(b[j]) });
}

function compareText(textA, textB) {
  const [linesA, linesB] = [textA, textB].map(text => text.split(/\r?\n/));
  const start = sharedStart(linesA, linesB);
  const [restA, restB] = [linesA.slice(start), linesB.slice(start)];
  const end = sharedStart([...restA].reverse(), [...restB].reverse());
  const [middleA, middleB] = [restA, restB].map(lines => lines.slice(0, lines.length - end));
  const changes = { added: [], removed: [], changed: [] };
  differingBlocks(middleA, middleB).forEach(block => describeBlock(block, middleA, middleB, start, changes));
  const newError = !unhandledErrorLine(textA) && unhandledErrorLine(textB);
  return { kind: 'text', changes, regressionHints: newError ? [`a new unhandled error: ${redactText(newError)}`] : [] };
}

// ---------- compare ----------

function isJson(text) {
  try {
    JSON.parse(text);
    return true;
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    throw error;
  }
}

const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export function compare(fileA, fileB, { mode = 'auto', ignoreKeys = [] } = {}) {
  requireChoice(mode, ['auto', 'json', 'text'], '--mode');
  const [textA, textB] = [fileA, fileB].map(file => readText(file, 'input'));
  const useJson = mode === 'json' || (mode === 'auto' && isJson(textA) && isJson(textB));
  if (!useJson && ignoreKeys.length) throw new CliError('--ignore-keys needs two JSON files');
  const result = useJson
    ? compareJson(parseJson(textA, fileA), parseJson(textB, fileB), ignoreKeys)
    : compareText(textA, textB);
  const [a, b] = [sha256(fileA), sha256(fileB)];
  return { equal: Object.values(result.changes).every(list => !list.length), ...result, sha256: { a, b, identical: a === b } };
}

await runCli(import.meta.url, 'comparer.mjs', {
  compare(args) {
    const options = { mode: { type: 'string' }, 'ignore-keys': { type: 'string' } };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    const [fileA, fileB] = requirePositionals(positionals, ['fileA', 'fileB']);
    const result = compare(fileA, fileB, { mode: values.mode, ignoreKeys: splitList(values['ignore-keys']) });
    printJson(result);
    return result.equal ? 0 : 1;
  },
});
