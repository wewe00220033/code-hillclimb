// How big a change is, in a Git copy. A fix that grows past its request gets noticed here. Git only reads.
import fs from 'node:fs';
import path from 'node:path';
import { CliError } from './cli.mjs';
import { runProcess } from './process.mjs';

const MAX_OUTPUT = 50_000_000;
const READ_ONLY = ['--no-optional-locks', '-c', 'core.fsmonitor=false'];
// The climb's own notes and reports are not part of the change.
const HERE = ['--', '.', ':(exclude).code-hillclimb'];

async function git(root, args) {
  const { exitCode, error, stdout, stderr } = await runProcess(['git', ...READ_ONLY, ...args], { cwd: root, maxOutput: MAX_OUTPUT });
  if (exitCode !== 0) throw new CliError(`--expect compares with a Git commit, and Git said: ${error ?? stderr.trim()}`);
  return stdout.split('\0').filter(Boolean);
}

function countLines(file) {
  if (!fs.lstatSync(file).isFile()) return 0;
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  return lines.at(-1) === '' ? lines.length - 1 : lines.length;
}

/** Changed and new files below `root` since a commit. Git shows a dash instead of a number for a binary file. */
export async function measureChange(root, base) {
  const tracked = await git(root, ['diff', '--numstat', '-z', '--relative', '--no-renames', '--no-ext-diff', '--no-textconv', base, ...HERE]);
  const untracked = await git(root, ['ls-files', '--others', '--exclude-standard', '-z', ...HERE]);
  const files = tracked.map(record => {
    const [added, removed, ...name] = record.split('\t');
    return { file: name.join('\t'), added: Number(added) || 0, removed: Number(removed) || 0 };
  });
  files.push(...untracked.map(file => ({ file, added: countLines(path.join(root, file)), removed: 0 })));
  const sum = key => files.reduce((total, item) => total + item[key], 0);
  return { base, added: sum('added'), removed: sum('removed'), files: files.map(({ file }) => file).sort() };
}

const asPath = name => path.posix.normalize(name.replaceAll('\\', '/')).replace(/\/$/, '');

/** What went past the request. The request names its files or folders, and may name a number of lines. */
export function changeWarnings({ files, added }, { expect, expectLines }) {
  const expected = expect.map(asPath);
  const outside = files.filter(file => !expected.some(name => name === '.' || file === name || file.startsWith(`${name}/`)));
  const warnings = [];
  if (outside.length) warnings.push(`changed but not named in the request: ${outside.join(', ')}`);
  if (expectLines !== undefined && added > expectLines) warnings.push(`${added} lines added, ${expectLines} expected`);
  return warnings;
}
