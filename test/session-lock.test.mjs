import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/session-lock.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

test('session-lock: acquires, blocks active holder, replaces after 30 min, and releases', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'code-hillclimb-session-lock-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lockFile = path.join(dir, '.code-hillclimb', 'session.lock');

  const first = run('--dir', dir, '--session', 'ses-alpha');
  assert.equal(first.status, 0, first.stderr);
  const firstJson = JSON.parse(first.stdout);
  assert.equal(firstJson.status, 'acquired');
  assert.equal(firstJson.session, 'ses-alpha');
  assert.ok(fs.existsSync(lockFile));
  const saved = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  assert.equal(saved.session, 'ses-alpha');
  assert.ok(Number.isFinite(Date.parse(saved.at)));

  const blocked = run('--dir', dir, '--session', 'ses-beta');
  assert.equal(blocked.status, 1, blocked.stderr);
  const blockedJson = JSON.parse(blocked.stdout);
  assert.equal(blockedJson.status, 'held');
  assert.equal(blockedJson.holder, 'ses-alpha');
  assert.match(blockedJson.message, /ses-alpha/);
  assert.equal(JSON.parse(fs.readFileSync(lockFile, 'utf8')).session, 'ses-alpha');

  const staleAt = new Date(Date.now() - 31 * 60_000).toISOString();
  fs.writeFileSync(lockFile, `${JSON.stringify({ session: 'ses-alpha', at: staleAt, pid: 1 }, null, 2)}\n`, 'utf8');
  const replaced = run('--dir', dir, '--session', 'ses-beta');
  assert.equal(replaced.status, 0, replaced.stderr);
  const replacedJson = JSON.parse(replaced.stdout);
  assert.equal(replacedJson.status, 'replaced');
  assert.equal(replacedJson.session, 'ses-beta');
  assert.equal(replacedJson.replaced.session, 'ses-alpha');
  assert.equal(JSON.parse(fs.readFileSync(lockFile, 'utf8')).session, 'ses-beta');

  const released = run('--dir', dir, '--release');
  assert.equal(released.status, 0, released.stderr);
  assert.equal(JSON.parse(released.stdout).status, 'released');
  assert.equal(fs.existsSync(lockFile), false);

  const help = run('--help');
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /session-lock\.mjs/);
});
