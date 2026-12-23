#!/usr/bin/env node
// orchestrate.mjs: pick a mode, find the reused tools, and check blind picks for position bias.
//
//   route --changed <files...> [--risk low|medium|high] [--budget minimal|standard|deep]
//         [--has-tests] [--has-debate] [--has-council]
//   check-swap --ab <A|B|same> --ba <A|B|same>     ab: A was kept, B was new. ba: A was new, B was kept.
//   prepare-swap <council-dir> <round>             set up round <round>s with every judge's order reversed
//   council-path                                   find design-hillclimb's council.mjs
//   status                                         which tools a climb needs, and whether they are ready
//   workbench                                      status, plus every workbench script and adapter
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { listAdapters } from './adapters.mjs';
import { CliError, parseJson, printJson, readJson, requireChoice, requirePositionals, runCli } from './lib/cli.mjs';
import { findCouncil, findDebate, findGraph, findOnPath, findSkillFile, resolveProgram } from './lib/tools.mjs';

export { findCouncil };

const WORKBENCH = ['logger', 'repeater', 'comparer', 'matrix', 'adapters', 'subagents', 'evidence'];
const JUDGES = 3;
const MAX_COUNCIL_ROUNDS = 3;
// A debate has a main pass, a challenge and a final call. A climb scores the baseline twice,
// then scores and compares in every round. Retries and swapped comparisons are extra.
const MODEL_CALLS = {
  'guard-only': 0,
  'gate-only': 0,
  debate: 3,
  'council-review': JUDGES,
  'full-climb': JUDGES * 2 + JUDGES * 2 * MAX_COUNCIL_ROUNDS,
};
const DEBATE_LANES = ['review-main', 'review-debate'];
const GUARDS = { code: 'clean-code-guard', test: 'test-guard', docs: 'docs-guard' };

// ---------- route ----------

export function kindOf(file) {
  const normal = file.replaceAll('\\', '/').toLowerCase();
  if (/(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.[a-z]+$|(^|\/)test_[^/]+$/.test(normal)) return 'test';
  // These end in .txt, but a change to them changes what gets installed or built.
  if (/(^|\/)(requirements|constraints|cmakelists)[^/]*\.txt$/.test(normal)) return 'code';
  return /\.(md|mdx|rst|adoc|txt)$/.test(normal) ? 'docs' : 'code';
}

function localMode(hasTests) {
  return hasTests
    ? { mode: 'gate-only', reason: 'Tests exist, so a locked gate gives proof at no model cost.' }
    : { mode: 'guard-only', reason: 'There are no tests to lock, so start with the guard rules and write a failing test.' };
}

function chooseMode({ kinds, risk, budget, hasTests, hasDebate, hasCouncil }) {
  if (kinds.every(kind => kind === 'docs')) return { mode: 'guard-only', reason: 'Only documentation changed.' };
  if (budget === 'minimal') return localMode(hasTests);
  if (risk === 'high' && budget === 'deep' && hasTests && hasCouncil) {
    return { mode: 'full-climb', reason: 'High risk, a deep budget, tests to lock and a council: worth the whole loop.' };
  }
  const wantsOpinion = risk === 'high' || (risk === 'medium' && budget === 'deep');
  if (wantsOpinion && hasDebate) return { mode: 'debate', reason: 'The risk justifies two models arguing over the diff.' };
  if (wantsOpinion && hasCouncil) return { mode: 'council-review', reason: 'The risk justifies one blind score, and no debate lanes are ready.' };
  return localMode(hasTests);
}

/** What the chosen mode cannot do, so that a lighter mode is never a silent surprise. */
function routeWarnings({ kinds, risk, budget, hasTests, hasCouncil }) {
  if (risk !== 'high') return [];
  if (!hasTests) return ['High risk without tests: no mode can prove this change works.'];
  const missesClimb = budget === 'deep' && !hasCouncil && kinds.some(kind => kind !== 'docs');
  return missesClimb
    ? ['This risk and budget fit full-climb, which needs a council. Run "council.mjs judges" (council-path finds it), and if judges are ready, route again with --has-council.']
    : [];
}

export function route({ changed, risk = 'medium', budget = 'standard', hasTests = false, hasDebate = false, hasCouncil = false }) {
  if (!changed?.length) throw new CliError('--changed needs at least one file');
  requireChoice(risk, ['low', 'medium', 'high'], '--risk');
  requireChoice(budget, ['minimal', 'standard', 'deep'], '--budget');
  const kinds = [...new Set(changed.map(kindOf))];
  const { mode, reason } = chooseMode({ kinds, risk, budget, hasTests, hasDebate, hasCouncil });
  const skills = kinds.map(kind => GUARDS[kind]);
  if (mode === 'debate') skills.push('debate-review');
  if (['council-review', 'full-climb'].includes(mode)) skills.push('design-hillclimb');
  const warnings = routeWarnings({ kinds, risk, budget, hasTests, hasCouncil });
  return { mode, skills, reason, gateFirst: hasTests && mode !== 'guard-only', estimatedModelCalls: MODEL_CALLS[mode], warnings };
}

// ---------- position bias ----------

export function checkSwap(ab, ba) {
  requireChoice(ab, ['A', 'B', 'same'], '--ab');
  requireChoice(ba, ['A', 'B', 'same'], '--ba');
  const consistent = { 'A,B': 'kept', 'B,A': 'new', 'same,same': 'same' };
  const verdict = consistent[`${ab},${ba}`] ?? 'inconsistent';
  return { verdict, countsAsWin: verdict === 'new', favouredPosition: ab === ba && ab !== 'same' ? ab : null };
}

/** council.mjs reuses a saved mapping when the round's inputs match, so a reversed copy forces the swap. */
export function prepareSwap(councilDir, round) {
  if (!/^[\w-][\w.-]*$/.test(round)) throw new CliError('invalid round name');
  const from = path.join(councilDir, `round-${round}`, 'compare');
  const to = path.join(councilDir, `round-${round}s`, 'compare');
  const mapping = readJson(path.join(from, 'mapping.json'), 'blind mapping');
  const inputs = readJson(path.join(from, 'inputs.json'), 'round inputs');
  if (fs.existsSync(to)) throw new CliError(`the swapped round already exists: ${to}`);
  const swapped = Object.fromEntries(Object.entries(mapping).map(([judge, { A, B }]) => [judge, { A: B, B: A }]));
  fs.mkdirSync(to, { recursive: true });
  fs.writeFileSync(path.join(to, 'inputs.json'), `${JSON.stringify(inputs, null, 2)}\n`);
  fs.writeFileSync(path.join(to, 'mapping.json'), `${JSON.stringify(swapped, null, 2)}\n`);
  return { round: `${round}s`, judges: Object.keys(swapped) };
}

// ---------- local tools ----------

function probe(file, versionArg) {
  if (!file) return { ready: false, detail: 'not found' };
  let program;
  try {
    program = resolveProgram(file);
  } catch (error) {
    if (error instanceof CliError) return { ready: false, detail: error.message, path: file };
    throw error;
  }
  const result = spawnSync(program.file, [...program.prefix, versionArg], { encoding: 'utf8', timeout: 20_000, windowsHide: true });
  const firstLine = `${result.stdout ?? ''}${result.stderr ?? ''}`.trim().split(/\r?\n/)[0];
  return { ready: result.status === 0, detail: result.error?.message ?? (firstLine || `no output, exit code ${result.status}`), path: file };
}

/** The configured lanes, or null when another skill printed something else. One bad tool must not break the whole status. */
function readLanes(output) {
  try {
    return parseJson(output, 'lanes')?.lanes ?? {};
  } catch (error) {
    if (error instanceof CliError) return null;
    throw error;
  }
}

const reviewer = ({ implementer, model }) => (model ? `${implementer}/${model}` : implementer);

/** The two usual lanes are ready to use. Otherwise name the user's own read-only lanes, and leave the choice to the user. */
function laneStatus(lanes) {
  const missing = DEBATE_LANES.filter(lane => !Object.hasOwn(lanes, lane));
  if (!missing.length) return { ready: true, detail: `lanes configured: ${DEBATE_LANES.map(lane => reviewer(lanes[lane])).join(' and ')}` };
  const readOnly = Object.entries(lanes).filter(([, lane]) => lane.readOnly);
  const detail = `installed, but missing lanes: ${missing.join(', ')}`;
  if (new Set(readOnly.map(([, lane]) => reviewer(lane))).size < 2) return { ready: false, detail };
  return {
    ready: false,
    detail: `${detail}. Or choose two of your read-only lanes with --main-lane and --debate-lane, and prove them with --check`,
    lanes: Object.fromEntries(readOnly.map(([name, lane]) => [name, reviewer(lane)])),
  };
}

function debateStatus() {
  const script = findDebate();
  const config = findSkillFile('delegate-setup', 'scripts', 'config.mjs');
  if (!script || !config) return { ready: false, detail: `${script ? 'delegate-setup' : 'debate-review'} is not installed` };
  const result = spawnSync(process.execPath, [config, 'load', '--cwd', process.cwd()], { encoding: 'utf8', timeout: 20_000, windowsHide: true });
  if (result.status !== 0) return { ready: false, detail: `could not read the lanes: ${result.error?.message ?? result.stderr.trim()}` };
  const lanes = readLanes(result.stdout);
  if (!lanes) return { ready: false, detail: 'could not read the lanes: delegate-setup did not answer with JSON' };
  return { ...laneStatus(lanes), path: script };
}

function guardStatus() {
  const guards = Object.values(GUARDS);
  const missing = guards.filter(guard => !findSkillFile(guard, 'SKILL.md'));
  return { ready: !missing.length, detail: missing.length ? `missing: ${missing.join(', ')}` : guards.join(', ') };
}

function councilStatus() {
  const council = findCouncil();
  return council ? { ready: true, detail: 'found', path: council } : { ready: false, detail: 'design-hillclimb is not installed' };
}

export function status() {
  return {
    node: { ready: Number(process.versions.node.split('.')[0]) >= 18, detail: process.version },
    git: probe(findOnPath('git'), '--version'),
    'code-review-graph': probe(findGraph(), '--version'),
    gitleaks: probe(findOnPath('gitleaks'), 'version'),
    'council.mjs': councilStatus(),
    'debate-review': debateStatus(),
    'guard-skills': guardStatus(),
  };
}

/** Everything in one view: the climb tools, the workbench scripts and the adapters. */
export function workbench() {
  const scripts = WORKBENCH.map(name => [name, fileURLToPath(new URL(`${name}.mjs`, import.meta.url))]);
  return {
    tools: status(),
    modules: Object.fromEntries(scripts.map(([name, file]) => [name, { ready: fs.existsSync(file), path: file }])),
    adapters: listAdapters(),
  };
}

const coreExitCode = tools => (tools.node.ready && tools.git.ready ? 0 : 1);

// ---------- commands ----------

const text = { type: 'string' };
const flag = { type: 'boolean' };

await runCli(import.meta.url, 'orchestrate.mjs', {
  route(args) {
    const options = { changed: { type: 'string', multiple: true }, risk: text, budget: text, 'has-tests': flag, 'has-debate': flag, 'has-council': flag };
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
    printJson(route({
      changed: [...(values.changed ?? []), ...positionals],
      risk: values.risk,
      budget: values.budget,
      hasTests: values['has-tests'],
      hasDebate: values['has-debate'],
      hasCouncil: values['has-council'],
    }));
  },
  'check-swap'(args) {
    const { values } = parseArgs({ args, options: { ab: text, ba: text } });
    printJson(checkSwap(values.ab, values.ba));
  },
  'prepare-swap'(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    printJson(prepareSwap(...requirePositionals(positionals, ['council-dir', 'round'])));
  },
  'council-path'() {
    const council = findCouncil();
    printJson({ found: Boolean(council), path: council, command: council && `node "${council}" judges` });
    return council ? 0 : 1;
  },
  status() {
    const tools = status();
    printJson(tools);
    return coreExitCode(tools);
  },
  workbench() {
    const overview = workbench();
    printJson(overview);
    return coreExitCode(overview.tools);
  },
});
