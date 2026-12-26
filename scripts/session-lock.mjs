#!/usr/bin/env node
// session-lock.mjs: one-session-at-a-time folder lock in .code-hillclimb/session.lock.
//
//   node session-lock.mjs [--dir <folder>] [--session <id>] [--ttl-minutes <n>]
//   node session-lock.mjs --release [--dir <folder>]
//
// Exits 0 when acquired, replaced after TTL (default 30 min), or released.
// Exits 1 when another active session holds the lock and prints who holds it.
// Exits 2 on bad arguments.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { CliError, printJson, wholeNumber } from './lib/cli.mjs';

export const DEFAULT_TTL_MINUTES = 30;
const LOCK_REL = path.join('.code-hillclimb', 'session.lock');

export function lockFilePath(dir = process.cwd()) {
  return path.resolve(dir, LOCK_REL);
}

function readExistingLock(file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  let parsed = null;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    parsed = null;
  }
  const timestamp = parsed && typeof parsed.at === 'string' ? Date.parse(parsed.at) : NaN;
  const acquiredAtMs = Number.isFinite(timestamp) ? timestamp : stat.mtimeMs;
  return {
    session: parsed && typeof parsed.session === 'string' && parsed.session.trim() ? parsed.session : 'unknown',
    at: Number.isFinite(timestamp) ? parsed.at : new Date(stat.mtimeMs).toISOString(),
    pid: parsed && Number.isInteger(parsed.pid) ? parsed.pid : null,
    acquiredAtMs,
  };
}

function writeExclusive(file, payload) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(payload, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
}

export function acquireLock(dir = process.cwd(), { session, ttlMs = DEFAULT_TTL_MINUTES * 60_000, now = Date.now(), pid = process.pid } = {}) {
  const file = lockFilePath(dir);
  const holderId = (session ?? process.env.CODE_HILLCLIMB_SESSION ?? `pid-${pid}`).trim();
  if (!holderId) throw new CliError('--session cannot be empty');
  const payload = { session: holderId, at: new Date(now).toISOString(), pid };

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      writeExclusive(file, payload);
      return { code: 0, result: { status: 'acquired', path: file, ...payload } };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }

    const existing = readExistingLock(file);
    if (!existing) continue;

    const ageMs = now - existing.acquiredAtMs;
    if (ageMs < ttlMs) {
      const ageMinutes = Number((Math.max(0, ageMs) / 60_000).toFixed(2));
      return {
        code: 1,
        result: {
          status: 'held',
          path: file,
          holder: existing.session,
          at: existing.at,
          pid: existing.pid,
          ageMinutes,
          message: `folder locked by ${existing.session} since ${existing.at}`,
        },
      };
    }

    try {
      fs.unlinkSync(file);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    try {
      writeExclusive(file, payload);
      return {
        code: 0,
        result: {
          status: 'replaced',
          path: file,
          ...payload,
          replaced: { session: existing.session, at: existing.at, pid: existing.pid },
        },
      };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
  }

  const current = readExistingLock(file);
  return {
    code: 1,
    result: {
      status: 'held',
      path: file,
      holder: current?.session ?? 'unknown',
      at: current?.at ?? null,
      pid: current?.pid ?? null,
      message: `folder locked by ${current?.session ?? 'unknown'}`,
    },
  };
}

export function releaseLock(dir = process.cwd()) {
  const file = lockFilePath(dir);
  const existing = readExistingLock(file);
  if (!existing) return { code: 0, result: { status: 'not_locked', path: file } };
  fs.rmSync(file, { force: true });
  return {
    code: 0,
    result: {
      status: 'released',
      path: file,
      previous: { session: existing.session, at: existing.at, pid: existing.pid },
    },
  };
}

function headerHelp(moduleUrl) {
  const lines = fs.readFileSync(fileURLToPath(moduleUrl), 'utf8').split(/\r?\n/);
  const block = [];
  for (const line of lines) {
    if (line.startsWith('#!')) continue;
    if (!line.startsWith('//')) break;
    block.push(line.replace(/^\/\/ ?/, ''));
  }
  return block.join('\n');
}

function runMain(moduleUrl) {
  const entry = process.argv[1];
  if (!entry || !fs.existsSync(entry) || pathToFileURL(fs.realpathSync(entry)).href !== moduleUrl) return;
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(headerHelp(moduleUrl));
    process.exitCode = 0;
    return;
  }
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        dir: { type: 'string' },
        session: { type: 'string' },
        'ttl-minutes': { type: 'string' },
        release: { type: 'boolean', default: false },
      },
    });
    if (positionals.length > 1) throw new CliError('expected at most one <folder>');
    if (values.dir && positionals.length) throw new CliError('pass either --dir or <folder>, not both');
    const dir = values.dir ?? positionals[0] ?? process.cwd();
    const ttlMinutes = wholeNumber(values['ttl-minutes'], '--ttl-minutes') ?? DEFAULT_TTL_MINUTES;
    const outcome = values.release
      ? releaseLock(dir)
      : acquireLock(dir, { session: values.session, ttlMs: ttlMinutes * 60_000 });
    printJson(outcome.result);
    process.exitCode = outcome.code;
  } catch (error) {
    const badFlag = String(error.code).startsWith('ERR_PARSE_ARGS');
    if (!(error instanceof CliError) && !badFlag) throw error;
    console.error(`session-lock.mjs: ${error.message}`);
    process.exitCode = badFlag ? 2 : error.code;
  }
}

runMain(import.meta.url);
