// An invented climb for the dashboard's demo: a failing gate, a fix, and every later stage. Nothing here really ran.
import { latestGate, statsOf } from './events.mjs';

const PAUSE_MS = 900;
const CASE_TIMES = {
  empty: 41, whitespace: 44, null_literal: 39, arabic_rtl: 52, long_1k: 61,
  special_punctuation: 47, malformed_json: 58, negative_number: 43, zero: 40, large_int: 45,
};

const event = (stage, status, details, afterMs = PAUSE_MS) => ({ source: 'events', afterMs, entry: { stage, status, ...details } });
const run = (tool, target, status, ms, details) => ({ source: 'runs', afterMs: 350, entry: { tool, target, status, ms, ...details } });
const running = stage => event(stage, 'running', {});

const FAILURE_LINES = ['FAILED tests/test_cart.py::test_total_with_discount - AssertionError: assert 90 == 80', '1 failed, 41 passed in 3.12s'];
const testsCheck = (status, failures, durationMs, failureLines) => ({ name: 'python tests', status, failures, durationMs, failureLines });
const SECRETS_CHECK = { name: 'secrets', status: 'passed', failures: 0, durationMs: 640 };

function matrixRun(brokenCase) {
  const results = Object.entries(CASE_TIMES).map(([name, ms]) => (name === brokenCase
    ? { case: name, verdict: 'crash', ms, reason: 'unhandled error: ValueError: total must not be negative' }
    : { case: name, verdict: 'ok', ms }));
  return { ms: 610, target: 'cart total', findings: brokenCase ? 1 : 0, results };
}

const STEPS = [
  running('snapshot'),
  event('snapshot', 'passed', { ms: 420, copied: 86, excluded: 4 }),
  running('lock'),
  event('lock', 'passed', { ms: 65 }),
  running('gate'),
  event('gate', 'failed', { ms: 3900, failures: 1, checks: [testsCheck('failed', 1, 3260, FAILURE_LINES), SECRETS_CHECK] }, 1800),
  running('repeater'),
  event('repeater', 'failed', { ms: 212, target: 'POST /cart/total', code: 500 }),
  run('pytest', 'tests/test_cart.py', 'fail', 1480, { summary: '1 failed' }),
  running('matrix'),
  event('matrix', 'failed', matrixRun('negative_number'), 1400),
  run('rg', 'apply_discount', 'ok', 38),
  run('pytest', 'tests/test_cart.py', 'ok', 1390),
  running('repeater'),
  event('repeater', 'passed', { ms: 96, target: 'POST /cart/total', code: 200 }),
  running('matrix'),
  event('matrix', 'passed', matrixRun(), 1400),
  running('gate'),
  event('gate', 'passed', { ms: 3710, failures: 0, checks: [testsCheck('passed', 0, 3070), SECRETS_CHECK] }, 1800),
  running('holdout'),
  event('holdout', 'passed', {}, 1500),
  running('evidence'),
  event('evidence', 'passed', { ms: 130, command: 'build', findings: 0 }),
  event('subagents', 'passed', {
    ms: 12, command: 'plan', roles: ['wiring-auditor', 'boundary-auditor', 'security-auditor', 'test-auditor', 'clean-code-auditor'], skipped: ['docs-auditor'],
  }),
  running('subagents'),
  event('subagents', 'warn', {
    ms: 48, command: 'merge', findings: 1,
    agents: [
      { agent: 'wiring-auditor', status: 'complete', findings: 0 },
      { agent: 'boundary-auditor', status: 'complete', findings: 1 },
      { agent: 'security-auditor', status: 'complete', findings: 0 },
      { agent: 'test-auditor', status: 'complete', findings: 0 },
      { agent: 'clean-code-auditor', status: 'complete', findings: 0 },
    ],
  }, 1700),
  running('council'),
  event('council', 'passed', { ms: 9200, target: 'council' }, 2400),
  event('keep', 'passed', { decision: 'kept', note: 'All three judges picked the new version' }),
  {
    source: 'lessons',
    afterMs: 500,
    entry: {
      type: 'bug_pattern', project: 'demo-shop', tags: ['cart', 'validation'],
      summary: 'A discount was applied twice when the cart was reloaded.', fix: 'Compute the total from the items every time.',
      evidence: 'tests/test_cart.py::test_total_with_discount',
    },
  },
];

/** The messages a live climb would send, each with the pause before it. */
export function demoFrames(startedAt = Date.now()) {
  const events = [];
  let clock = startedAt;
  return STEPS.map(({ source, afterMs, entry }) => {
    clock += afterMs;
    const dated = { at: new Date(clock).toISOString(), ...entry };
    if (source === 'events') events.push(dated);
    return { afterMs, events: [], runs: [], lessons: [], [source]: [dated], stats: statsOf(events), gateReport: latestGate(events) };
  });
}
