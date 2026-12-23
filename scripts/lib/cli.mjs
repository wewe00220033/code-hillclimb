// Shared command-line helpers for every script.
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** An expected failure with a message for the user. Any other error is a bug and keeps its stack trace. */
export class CliError extends Error {
  constructor(message, code = 2) {
    super(message);
    this.code = code;
  }
}

export function printJson(value) {
  console.log(JSON.stringify(value, null, 2));
}

/** PowerShell 5.1 may save redirected output as UTF-16 or with a byte order mark. Both are read here. */
export function readText(file, label) {
  if (!fs.existsSync(file)) throw new CliError(`${label} not found: ${file}`);
  if (!fs.statSync(file).isFile()) throw new CliError(`${label} is not a file: ${file}`);
  const bytes = fs.readFileSync(file);
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8';
  return new TextDecoder(encoding).decode(bytes);
}

export function parseJson(text, label) {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) throw new CliError(`${label} is not valid JSON: ${error.message}`);
    throw error;
  }
}

export function readJson(file, label) {
  return parseJson(readText(file, label), `${label} (${file})`);
}

export function requirePositionals(values, names) {
  if (values.length !== names.length) throw new CliError(`expected ${names.map(name => `<${name}>`).join(' ')}`);
  return values;
}

export function requireChoice(value, choices, flagName) {
  if (!choices.includes(value)) throw new CliError(`${flagName} must be one of: ${choices.join(', ')}`);
}

/** Read an optional number flag. A flag that was not given stays undefined, so defaults still apply. */
export function wholeNumber(value, flagName, min = 1) {
  if (value === undefined) return undefined;
  const number = String(value).trim() === '' ? NaN : Number(value);
  if (!Number.isSafeInteger(number) || number < min) throw new CliError(`${flagName} must be a whole number, ${min} or more`);
  return number;
}

/** Split "a, b" into its non-empty parts. */
export const splitList = (text = '') => text.split(',').map(item => item.trim()).filter(Boolean);

/** Print the leading comment header of a script when asked for --help or -h, so docs stay in one place. */
function headerHelp(moduleUrl, fallback) {
  const lines = fs.readFileSync(fileURLToPath(moduleUrl), 'utf8').split(/\r?\n/);
  const block = [];
  for (const line of lines) {
    if (line.startsWith('#!')) continue;
    if (!line.startsWith('//')) break;
    block.push(line.replace(/^\/\/ ?/, ''));
  }
  return block.length ? block.join('\n') : fallback;
}

/** Run a command table when the module is the entry point. Importing the module runs nothing. */
export async function runCli(moduleUrl, name, commands) {
  const entry = process.argv[1];
  if (!entry || !fs.existsSync(entry) || pathToFileURL(fs.realpathSync(entry)).href !== moduleUrl) return;
  const [command, ...args] = process.argv.slice(2);
  const usage = `usage: ${name} ${Object.keys(commands).join(' | ')}`;
  if (command === '--help' || command === '-h') {
    console.log(headerHelp(moduleUrl, usage));
    process.exitCode = 0;
    return;
  }
  try {
    if (!Object.hasOwn(commands, command ?? '')) throw new CliError(usage);
    process.exitCode = (await commands[command](args)) ?? 0;
  } catch (error) {
    const badFlag = String(error.code).startsWith('ERR_PARSE_ARGS');
    if (!(error instanceof CliError) && !badFlag) throw error;
    console.error(`${name}: ${error.message}`);
    process.exitCode = badFlag ? 2 : error.code;
  }
}
