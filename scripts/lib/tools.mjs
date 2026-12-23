// Find installed tools and skills, and start programs without a shell.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CliError } from './cli.mjs';
import { runProcess, WINDOWS } from './process.mjs';

const firstExisting = files => files.find(file => file && fs.existsSync(file)) ?? null;

// ---------- skills ----------

function skillRoots() {
  const home = os.homedir();
  return [
    process.env.DELEGATE_SKILLS_DIR,
    ...['.agents', '.claude', '.codex'].map(dir => path.join(home, dir, 'skills')),
    path.join(home, '.gemini', 'config', 'skills'),
  ].filter(Boolean);
}

export function findSkillFile(skill, ...parts) {
  return firstExisting(skillRoots().map(root => path.join(root, skill, ...parts)));
}

export const findCouncil = () => findSkillFile('design-hillclimb', 'scripts', 'council.mjs');
export const findDebate = () => findSkillFile('debate-review', 'scripts', 'review-pr.mjs');

// ---------- programs ----------

function withExtensions(file) {
  if (!WINDOWS || /\.(exe|cmd|bat)$/i.test(file)) return [file];
  return ['.exe', '.cmd', '.bat'].map(extension => file + extension);
}

export function findOnPath(tool) {
  const folders = (process.env.PATH ?? '').split(path.delimiter).filter(Boolean);
  return firstExisting(folders.flatMap(dir => withExtensions(path.join(dir, tool))));
}

/** CODE_REVIEW_GRAPH, then PATH. */
export const findGraph = () => firstExisting([process.env.CODE_REVIEW_GRAPH, findOnPath('code-review-graph')]);

/** The short name `sg` counts only on Windows. On Linux, `sg` is a system command that switches groups. */
export const findAstGrep = () => findOnPath('ast-grep') ?? (WINDOWS ? findOnPath('sg') : null);

/** MITMDUMP, then PATH, then the per-user bin folder. */
export function findMitmdump() {
  return firstExisting([process.env.MITMDUMP, findOnPath('mitmdump'), ...withExtensions(path.join(os.homedir(), '.local', 'bin', 'mitmdump'))]);
}

// ---------- starting without a shell ----------

const SHIM_NOISE = /^\s*(?:@?echo off|@?setlocal|@?rem\b.*|::.*|@?exit \/b.*)?\s*$/i;
const SHIM_START = /^\s*@?(?:call\s+)?(?:"([^"]+\.exe)"|([^\s"]+\.exe))([^"%]*)%\*\s*$/i;

/**
 * Windows runs .cmd files only through cmd.exe, where an argument can turn into a command.
 * A simple shim only forwards to one .exe, so start that .exe instead. Refuse anything more complicated.
 */
function unwrapShim(shim) {
  const lines = fs.readFileSync(shim, 'utf8').split(/\r?\n/).filter(line => !SHIM_NOISE.test(line));
  const start = lines.length === 1 ? SHIM_START.exec(lines[0]) : null;
  const file = (start?.[1] ?? start?.[2] ?? '').replace(/%~dp0\\?/i, () => path.dirname(shim) + path.sep);
  if (!path.isAbsolute(file) || file.includes('%') || !fs.existsSync(file)) {
    throw new CliError(`${shim} is not a simple forwarder to an .exe, and running it needs a shell. Use the full path of the real program.`);
  }
  return { file, prefix: start[3].split(/\s+/).filter(Boolean) };
}

/** The file to start and the arguments its shim adds. An unknown bare name is left to the system to resolve. */
export function resolveProgram(program, cwd = process.cwd()) {
  const isPath = /[\\/]/.test(program);
  const found = isPath ? firstExisting([path.resolve(cwd, program), ...withExtensions(path.resolve(cwd, program))]) : findOnPath(program);
  if (!found && isPath) throw new CliError(`program not found: ${program}`);
  const file = found ?? program;
  return WINDOWS && /\.(cmd|bat)$/i.test(file) ? unwrapShim(file) : { file, prefix: [] };
}

/** Run a program with a list of arguments, never through a shell. */
export function runProgram([program, ...args], options = {}) {
  const { file, prefix } = resolveProgram(program, options.cwd);
  return runProcess([file, ...prefix, ...args], options);
}
