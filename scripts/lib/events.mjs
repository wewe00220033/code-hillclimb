// A quiet record of what each command did, so that the dashboard can show it.
// It writes only when the project has a .code-hillclimb folder, or when CODE_HILLCLIMB_EVENTS names a file.
import fs from 'node:fs';
import path from 'node:path';
import { appendJsonLine } from './jsonl.mjs';
import { redactValue } from './redact.mjs';

export const CLIMB_FOLDER = '.code-hillclimb';
export const EVENTS_FILE = path.join(CLIMB_FOLDER, 'events.jsonl');
export const EVENTS_VARIABLE = 'CODE_HILLCLIMB_EVENTS';
const FAILED = new Set(['failed', 'tampered', 'error']);

function findEventsFile(projectDir) {
  const named = process.env[EVENTS_VARIABLE]?.trim();
  if (named) return path.resolve(named);
  const home = [projectDir, '.'].find(dir => fs.existsSync(path.join(dir, CLIMB_FOLDER)));
  return home === undefined ? null : path.resolve(home, EVENTS_FILE);
}

/** Returns a function that adds one event and says whether it was written. The file is chosen once, up front. */
export function eventRecorder(projectDir = '.') {
  const file = findEventsFile(projectDir);
  return describe => {
    if (!file) return false;
    try {
      appendJsonLine(file, redactValue({ at: new Date().toISOString(), ...describe() }));
      return true;
    } catch {
      // Watching a command must never change its result, so a full disk or a read-only folder is ignored here.
      return false;
    }
  };
}

/**
 * Runs one command and records its start and its end. An error or an interrupt is an end too.
 * Without `describe`, the event holds the status and nothing else. Hidden tests rely on that.
 */
export async function watched(stage, { projectDir, describe }, run) {
  const record = eventRecorder(projectDir);
  const started = Date.now();
  let ended = false;
  const end = details => {
    if (!ended) record(() => ({ stage, ...details() }));
    ended = true;
  };
  const stopped = () => end(() => ({ status: 'stopped' }));
  process.once('exit', stopped);
  record(() => ({ stage, status: 'running' }));
  try {
    const result = await run();
    end(() => (describe ? { ms: Date.now() - started, ...describe(result) } : { status: result.status }));
    return result;
  } catch (error) {
    end(() => ({ status: 'error' }));
    throw error;
  } finally {
    process.off('exit', stopped);
  }
}

/** What a gate report may show on screen. The report of a hidden test run shows its status alone. */
export function gateSummary({ status, failures = 0, checks = [], changes, warnings, hidden }) {
  if (hidden) return { status, hidden };
  const shown = checks.map(check => ({
    name: check.name, status: check.status, failures: check.failures, durationMs: check.durationMs, failureLines: check.failureLines,
  }));
  return { status, failures, checks: shown, changes, warnings };
}

/** The latest result of the gate: its last event, or a report file when that is newer. */
export function latestGate(events, report = null) {
  const event = events.filter(({ stage, status }) => stage === 'gate' && status !== 'running').at(-1) ?? null;
  if (!event || !report) return event ?? report;
  return report.at > event.at ? report : event;
}

export function statsOf(events) {
  const finished = events.filter(event => event.status !== 'running');
  const times = finished.map(event => event.ms).filter(Number.isFinite);
  return {
    total: finished.length,
    passed: finished.filter(event => event.status === 'passed').length,
    failed: finished.filter(event => FAILED.has(event.status)).length,
    averageMs: times.length ? Math.round(times.reduce((sum, ms) => sum + ms, 0) / times.length) : null,
    lastAt: events.at(-1)?.at ?? null,
  };
}
