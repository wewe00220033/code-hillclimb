import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

/** Python 3.10 or newer, or undefined. Windows can have a "python" that only opens the store, so each one is asked. */
function findPython() {
  const isRecent = 'import sys; sys.exit(sys.version_info < (3, 10))';
  return ['python3', 'python', 'py'].find(name => spawnSync(name, ['-c', isRecent]).status === 0);
}

test('app: the server, the project switch and the icon work', { timeout: 180_000 }, t => {
  const python = findPython();
  if (!python) return t.skip('needs Python 3.10 or newer');
  const env = { ...process.env, TEST_NODE: process.execPath, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' };
  const { status, stderr } = spawnSync(python, [path.join(root, 'test', 'desktop_test.py')], { encoding: 'utf8', env });
  assert.equal(status, 0, stderr);
});

test('app: the window, the build and the installer use the same names', () => {
  const [app, spec, build, install] = ['desktop.py', 'CodeHillclimb.spec', 'build.ps1', 'install.ps1'].map(name => read(`packaging/${name}`));
  const [, id] = /^APP_ID = "(.+)"$/m.exec(app);
  const [, title] = /^TITLE = "(.+)"$/m.exec(app);
  const [, program] = /^NAME = "(.+)"$/m.exec(spec);
  assert.ok(install.includes(`$appId = '${id}'`));
  assert.ok(install.includes(`$name = '${title}'`));
  assert.ok(install.includes(`'${program}.exe'`) && build.includes(`'${program}.exe'`) && build.includes(`${program}.spec`));
  assert.ok(app.includes(`/ "${program}"`) && install.includes(`$env:LOCALAPPDATA '${program}'`), 'the uninstaller removes the folder that the app writes to');
});

test('app: what the build creates stays out of Git, and what it needs is in the package', () => {
  const ignored = read('.gitignore').split(/\r?\n/);
  for (const folder of ['build/', 'dist/', '.hillclimb/', 'judge-reports/', '__pycache__/']) assert.ok(ignored.includes(folder), folder);
  assert.ok(JSON.parse(read('package.json')).files.includes('packaging/'));
});

test('app: Windows PowerShell 5.1 can read the scripts', t => {
  const scripts = ['build.ps1', 'install.ps1'].map(name => path.join(root, 'packaging', name));
  // Without a byte order mark, 5.1 reads anything outside ASCII as other letters.
  for (const file of [...scripts, path.join(root, 'packaging', 'install.cmd')]) assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /[^\x00-\x7f]/, file);
  if (process.platform !== 'win32') return t.skip('the syntax check needs Windows');
  const check = '$errors = $null; [void][Management.Automation.Language.Parser]::ParseFile($env:SCRIPT, [ref]$null, [ref]$errors); $errors | Out-String; exit $errors.Count';
  for (const file of scripts) {
    const { status, stdout } = spawnSync('powershell', ['-NoProfile', '-Command', check], { encoding: 'utf8', env: { ...process.env, SCRIPT: file } });
    assert.equal(status, 0, stdout);
  }
});
