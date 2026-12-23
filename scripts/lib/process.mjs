// Start a program, collect its output, and stop its whole tree when it runs too long.
import { spawn, spawnSync } from 'node:child_process';

export const WINDOWS = process.platform === 'win32';
/** Node timers cannot count higher. A larger number would fire at once instead of late. */
export const MAX_TIMEOUT_MS = 2_147_483_647;
const DEFAULT_TIMEOUT_MS = 120_000;
const STOP_GRACE_MS = 2_000;
const INTERRUPTS = ['SIGINT', 'SIGTERM'];
const DEFAULT_MAX_OUTPUT = 8_000;
// "TypeError: ..." is a crash. A plain "Error: name is required" may be a clean rejection, so it does not match.
const UNHANDLED = /Traceback \(most recent call last\)|\b[A-Z]\w*(?:Error|Exception)\b\s*:|\b[Uu]nhandled (?:exception|promise|rejection)|\bUncaught\b|\bpanicked at\b/;

const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;

/** Output without its color codes. */
export const stripAnsi = text => text.replace(ANSI, '');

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
  if (WINDOWS) {
    const result = spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true });
    if (result.status !== 0) child.kill();
    return;
  }
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch (error) {
    // The whole group may have ended just before this call.
    if (error.code !== 'ESRCH') throw error;
  }
}

/** Without this, Ctrl+C would end this script and leave the program running. Returns a function that undoes it. */
function stopOnInterrupt(child) {
  const stop = signal => {
    stopTree(child);
    process.exit(signal === 'SIGINT' ? 130 : 143);
  };
  INTERRUPTS.forEach(signal => process.once(signal, stop));
  return () => INTERRUPTS.forEach(signal => process.off(signal, stop));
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
    const cannotStart = error => ({ error: `could not start: ${error.message}` });
    let child;
    try {
      child = start(command, cwd, input !== undefined);
    } catch (error) {
      resolve({ ...run, ...cannotStart(error) });
      return;
    }
    const forgetInterrupt = stopOnInterrupt(child);
    let timer;
    const finish = result => {
      clearTimeout(timer);
      forgetInterrupt();
      resolve({ ...run, ...result });
    };
    /** A background process can keep the output open after the program is gone, and then "close" never comes. */
    const giveUp = () => {
      [child.stdout, child.stderr].forEach(stream => stream.destroy());
      child.unref();
      finish({ exitCode: child.exitCode });
    };
    timer = setTimeout(() => {
      run.timedOut = true;
      stopTree(child);
      timer = setTimeout(giveUp, STOP_GRACE_MS);
    }, Math.min(timeoutMs, MAX_TIMEOUT_MS));
    for (const stream of ['stdout', 'stderr']) {
      child[stream].setEncoding('utf8').on('data', text => { run[stream] = (run[stream] + text).slice(-maxOutput); });
    }
    if (onStdout) child.stdout.on('data', onStdout);
    if (input !== undefined) sendInput(child, input);
    child.on('error', error => finish(cannotStart(error)));
    child.on('close', exitCode => finish({ exitCode }));
  });
}
