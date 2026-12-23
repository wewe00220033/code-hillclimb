// Start a program, collect its output, and stop its whole tree when it runs too long.
import { spawn, spawnSync } from 'node:child_process';

export const WINDOWS = process.platform === 'win32';
const DEFAULT_TIMEOUT_MS = 120_000;
const DEFAULT_MAX_OUTPUT = 8_000;
// "TypeError: ..." is a crash. A plain "Error: name is required" may be a clean rejection, so it does not match.
const UNHANDLED = /Traceback \(most recent call last\)|\b[A-Z]\w*(?:Error|Exception)\b\s*:|\b[Uu]nhandled (?:exception|promise|rejection)|\bUncaught\b|\bpanicked at\b/;

/** The first output line that looks like an error nobody handled, or null. */
export function unhandledErrorLine(text) {
  return text.split(/\r?\n/).find(line => UNHANDLED.test(line))?.trim().slice(0, 200) ?? null;
}

/** A list runs a program directly. Text runs in a shell, which only the gate allows, for the owner's own checks. */
function start(command, cwd, hasInput) {
  const options = { cwd, windowsHide: true, detached: !WINDOWS, stdio: [hasInput ? 'pipe' : 'ignore', 'pipe', 'pipe'] };
  if (Array.isArray(command)) return spawn(command[0], command.slice(1), options);
  return spawn(command, { ...options, shell: true });
}

/** Stop a process and everything it started. Only ever called with a process this module spawned. */
function stopTree(child) {
  if (!WINDOWS) {
    process.kill(-child.pid, 'SIGKILL');
    return;
  }
  const result = spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
  if (result.status !== 0) child.kill();
}

function sendInput(child, input) {
  // A program may exit without reading its input. Its exit code already tells what happened.
  child.stdin.on('error', () => {});
  child.stdin.end(input);
}

/**
 * Run a command and describe what happened. A command that cannot start is a result, not a crash.
 * Only the last `maxOutput` characters of each stream are kept. `onStdout` sees all of the output.
 */
export function runProcess(command, { cwd, timeoutMs = DEFAULT_TIMEOUT_MS, input, maxOutput = DEFAULT_MAX_OUTPUT, onStdout } = {}) {
  return new Promise(resolve => {
    const run = { exitCode: null, timedOut: false, stdout: '', stderr: '' };
    const cannotStart = error => resolve({ ...run, error: `could not start: ${error.message}` });
    let child;
    try {
      child = start(command, cwd, input !== undefined);
    } catch (error) {
      cannotStart(error);
      return;
    }
    const timer = setTimeout(() => {
      run.timedOut = true;
      stopTree(child);
    }, timeoutMs);
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', text => { run[stream] = (run[stream] + text).slice(-maxOutput); });
    }
    if (onStdout) child.stdout.on('data', onStdout);
    if (input !== undefined) sendInput(child, input);
    child.on('error', error => {
      clearTimeout(timer);
      cannotStart(error);
    });
    child.on('close', exitCode => {
      clearTimeout(timer);
      resolve({ ...run, exitCode });
    });
  });
}
