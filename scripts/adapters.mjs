#!/usr/bin/env node
// adapters.mjs: one safe way to find and run the tools that are already installed.
//
//   list                                             every adapter, and whether it can run here
//   describe <name>                                  what it is for, its rules and an example
//   run <name> [--timeout-ms n] [--allow-model-calls] [--allow-host <host>]... -- <args...>
//
// Tools start without a shell. Output is masked for known secret shapes. `run` exits with the tool's own exit code,
// 1 if the tool could not finish, or 2 for bad input.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, readText, requirePositionals, runCli, wholeNumber } from './lib/cli.mjs';
import { watched } from './lib/events.mjs';
import { redactText } from './lib/redact.mjs';
import { requireAllowedUrl } from './lib/target.mjs';
import { findAstGrep, findCouncil, findDebate, findGraph, findMitmdump, findOnPath, resolveProgram, runProgram } from './lib/tools.mjs';

const MAX_OUTPUT = 200_000;
const MODEL_TIMEOUT_MS = 30 * 60_000;
const GRAPH_COMMANDS = ['build', 'detect-changes', '--version', '--help'];
const COUNCIL_MODEL_COMMANDS = ['score', 'compare'];
// A request line in a Hurl file is "GET http://...". Body lines such as "SELECT * FROM items" are not requests.
const HURL_REQUEST = /^[ \t]*(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|TRACE|CONNECT)[ \t]+(\S+)/gm;
const HURL_DETOUR = /^[ \t]*(?:location(?:-trusted)?[ \t]*:[ \t]*(?:true|\{\{)|(?:proxy|connect-to|resolve)[ \t]*:)/m;
const HURL_UNSAFE_OPTION = /^[ \t]*(?:output|unix-socket|netrc(?:-file|-optional)?)[ \t]*:/im;
const HURL_FILE_BODY = /(?:^|[:\s])file,[ \t]*[^;\r\n]+;/im;

// ---------- argument rules ----------

function rgArgs(args) {
  if (args.some(arg => /^--(pre|hostname-bin)(=|$)/.test(arg))) throw new CliError('rg --pre and --hostname-bin start other programs, so they are not allowed here');
  return args;
}

/** A rewrite is shown as a diff. Applying it, creating files or starting a language server is left to the user. */
function astGrepArgs(args) {
  if (['new', 'lsp'].includes(args[0]) || args.some(arg => /^(?:-[A-Za-z]*[iU]|--(?:interactive|update-all|fix)(?:=|$))/.test(arg))) {
    throw new CliError('ast-grep only searches and shows diffs here, so options that edit files are refused');
  }
  return args;
}

function jqArgs(args) {
  if (args.some(arg => /^--(slurpfile|argfile|rawfile)(=|$)/.test(arg))) {
    throw new CliError('jq --slurpfile, --argfile and --rawfile read extra local files, so they are refused here');
  }
  return args;
}

/** Every request must name an allowed host in plain text, because a variable or an option could point elsewhere. */
function requireLocalRequests(file, allowHosts) {
  const content = readText(file, 'Hurl file');
  const addresses = [...content.matchAll(HURL_REQUEST)].map(match => match[1]);
  if (!addresses.length) throw new CliError(`no request found in ${file}`);
  if (HURL_DETOUR.test(content)) throw new CliError('Hurl options that follow redirects or change the route are refused here');
  if (HURL_UNSAFE_OPTION.test(content)) {
    throw new CliError('Hurl options that write files, use unix sockets or read netrc credentials are refused here');
  }
  if (HURL_FILE_BODY.test(content)) throw new CliError('Hurl file,...; bodies read local files and are refused here');
  for (const address of addresses) {
    const [authority] = address.replace(/^https?:\/\//i, '').split(/[/?#]/);
    if (/[{\\]/.test(authority)) throw new CliError(`write the host and port in plain text, not as a variable: ${address}`);
    requireAllowedUrl(address, allowHosts);
  }
}

function hurlArgs(args, { allowHosts }) {
  const options = { test: { type: 'boolean' }, json: { type: 'boolean' }, variable: { type: 'string', multiple: true } };
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true });
  if (!positionals.length) throw new CliError('hurl needs at least one .hurl file');
  positionals.forEach(file => requireLocalRequests(file, allowHosts));
  return [
    ...['test', 'json'].filter(name => values[name]).map(name => `--${name}`),
    ...(values.variable ?? []).flatMap(pair => ['--variable', pair]),
    ...positionals.map(file => path.resolve(file)),
  ];
}

/** Redaction cannot be turned off, and a bare "--" could hide the flag that this adapter adds. */
function gitleaksArgs(args) {
  if (args.some(arg => arg === '--' || /^--redact=(?!100$)/.test(arg))) throw new CliError('gitleaks always runs with full --redact here');
  return [...args.filter(arg => !arg.startsWith('--redact')), '--redact', '--no-banner'];
}

/** Reading a saved flow is all that runs here. A capture is a listening server, so the user starts it in their own window. */
function mitmdumpArgs(args) {
  if (args.length !== 1 || !fs.existsSync(args[0])) {
    throw new CliError('mitmdump only reads one saved flow file here: run mitmdump -- <file.flow>. See "describe mitmdump" for a capture.');
  }
  return ['--no-server', '-r', path.resolve(args[0])];
}

function graphArgs(args) {
  if (!GRAPH_COMMANDS.includes(args[0])) throw new CliError(`code-review-graph allows only: ${GRAPH_COMMANDS.join(', ')}`);
  return args;
}

function requireModelConsent(allowModelCalls) {
  if (!allowModelCalls) throw new CliError('this sends code to outside models. Add --allow-model-calls after the user agrees.');
}

const councilCallsModels = args => COUNCIL_MODEL_COMMANDS.includes(args[0]) && !args.includes('--manual');

function councilArgs(args, { allowModelCalls }) {
  if (councilCallsModels(args)) requireModelConsent(allowModelCalls);
  return args;
}

function debateArgs(args, { allowModelCalls }) {
  if (!args.includes('--local') && !args.includes('--check')) {
    throw new CliError('debate runs only with --local or --check here, so that it never works on a pull request');
  }
  requireModelConsent(allowModelCalls);
  return args;
}

// ---------- the adapters ----------

/** The real file, because a script reached through a linked skills folder may not see that it was started, and then does nothing. */
const nodeScript = script => script && [process.execPath, fs.realpathSync(script)];
const program = file => file && [file];

/** `find` returns the start of the command, or null when the tool is missing. `prepare` checks and completes the arguments. */
const ADAPTERS = {
  rg: {
    purpose: 'Search code and text quickly.',
    find: () => program(findOnPath('rg')),
    prepare: rgArgs,
    rules: 'Options that start other programs are refused.',
    example: 'run rg -- -n "create_user" src',
  },
  'ast-grep': {
    purpose: 'Search code by its structure instead of its text.',
    find: () => program(findAstGrep()),
    prepare: astGrepArgs,
    rules: 'Searches, scans and shows a rewrite as a diff. Options that edit files are refused.',
    example: 'run ast-grep -- run --pattern "load_config($A)" --lang python src',
  },
  jq: {
    purpose: 'Read and filter saved JSON.',
    find: () => program(findOnPath('jq')),
    prepare: jqArgs,
    rules: 'Give it a file. There is no standard input.',
    example: 'run jq -- .checks report.json',
  },
  gitleaks: {
    purpose: 'Look for secrets before code leaves the machine.',
    find: () => program(findOnPath('gitleaks')),
    prepare: gitleaksArgs,
    rules: '--redact is always on. Exit code 1 means it found something.',
    example: 'run gitleaks -- dir ./evidence',
  },
  mitmdump: {
    purpose: 'Read saved HTTP traffic of your own app.',
    find: () => program(findMitmdump()),
    prepare: mitmdumpArgs,
    rules: 'Only reads a saved flow. Start a capture yourself in a visible window and stop it with Ctrl+C. A flow file holds real cookies and tokens: keep it out of Git and delete it after use.',
    example: 'run mitmdump -- capture.flow',
    capture: 'mitmdump --listen-host 127.0.0.1 -p 8081 -w capture.flow',
  },
  hurl: {
    purpose: 'Replay HTTP requests and their checks from a plain text file.',
    find: () => program(findOnPath('hurl')),
    prepare: hurlArgs,
    rules: 'Takes files, --test, --json and --variable. Every request must name this machine, or a host given with --allow-host.',
    example: 'run hurl -- --test api.hurl',
  },
  'code-review-graph': {
    purpose: 'Find the callers a change affects, including files nobody touched.',
    find: () => program(findGraph()),
    prepare: graphArgs,
    rules: `Allowed commands: ${GRAPH_COMMANDS.join(', ')}. Build before detect-changes.`,
    example: 'run code-review-graph -- detect-changes --base HEAD --repo .',
  },
  pytest: {
    purpose: "Run a Python project's tests.",
    find: () => program(findOnPath('pytest')),
    rules: "Runs the project's own code.",
    example: 'run pytest -- -q tests',
  },
  'node-test': {
    purpose: "Run a Node project's tests.",
    find: () => [process.execPath, '--test'],
    rules: "Runs the project's own code.",
    example: 'run node-test -- test/app.test.mjs',
  },
  council: {
    purpose: 'Blind scoring and comparison by several models.',
    find: () => nodeScript(findCouncil()),
    prepare: councilArgs,
    timeoutMs: MODEL_TIMEOUT_MS,
    rules: 'score and compare send code to models unless you add --manual.',
    example: 'run council -- judges',
  },
  debate: {
    purpose: 'One model reviews the local diff and another tries to refute it.',
    find: () => nodeScript(findDebate()),
    prepare: debateArgs,
    timeoutMs: MODEL_TIMEOUT_MS,
    rules: 'Local diff only. Needs two read-only lanes: "orchestrate.mjs status" lists them. Prove them once with --check instead of --local.',
    example: 'run debate --allow-model-calls -- --local --base main --main-lane <lane> --debate-lane <lane>',
  },
};

function requireAdapter(name) {
  if (!Object.hasOwn(ADAPTERS, name)) throw new CliError(`unknown adapter: ${name}. Choose from: ${Object.keys(ADAPTERS).join(', ')}`);
  return ADAPTERS[name];
}

/** Whether the tool is here and can start without a shell. This does not run it. */
function locate({ find }) {
  const command = find();
  if (!command) return { ready: false, detail: 'not found' };
  try {
    const { file } = resolveProgram(command[0]);
    const script = command.slice(1).find(part => path.isAbsolute(part));
    return { ready: true, detail: 'found', path: script ?? file };
  } catch (error) {
    if (error instanceof CliError) return { ready: false, detail: error.message };
    throw error;
  }
}

export function listAdapters() {
  return Object.fromEntries(Object.entries(ADAPTERS).map(([name, adapter]) => [name, { ...locate(adapter), purpose: adapter.purpose }]));
}

export function describeAdapter(name) {
  const adapter = requireAdapter(name);
  const { purpose, rules, example, capture } = adapter;
  return { name, purpose, rules, example: `node adapters.mjs ${example}`, capture, ...locate(adapter) };
}

export async function runAdapter(name, args, { allowModelCalls = false, allowHosts = [], timeoutMs } = {}) {
  const { find, prepare, timeoutMs: usualTimeout } = requireAdapter(name);
  const prepared = prepare ? prepare(args, { allowModelCalls, allowHosts }) : args;
  const command = find();
  if (!command) throw new CliError(`${name} was not found on this machine`);
  const { stdout, stderr, ...run } = await runProgram([...command, ...prepared], { timeoutMs: timeoutMs ?? usualTimeout, maxOutput: MAX_OUTPUT });
  const truncated = stdout.length >= MAX_OUTPUT;
  return { name, ...run, truncated, stdout: redactText(stdout), stderr: redactText(stderr) };
}

const exitCodeOf = ({ timedOut, error, exitCode }) => (timedOut || error ? 1 : exitCode ?? 1);

/** Whether models are asked for an opinion, which the event log keeps. A list of judges is not a review. */
const isReview = (name, args) => name === 'debate' || (name === 'council' && councilCallsModels(args));

await runCli(import.meta.url, 'adapters.mjs', {
  list() {
    printJson(listAdapters());
  },
  describe(args) {
    const { positionals } = parseArgs({ args, allowPositionals: true });
    printJson(describeAdapter(...requirePositionals(positionals, ['name'])));
  },
  async run(args) {
    const split = args.indexOf('--');
    const [own, toolArgs] = split < 0 ? [args, []] : [args.slice(0, split), args.slice(split + 1)];
    const options = {
      'timeout-ms': { type: 'string' }, 'allow-model-calls': { type: 'boolean' }, 'allow-host': { type: 'string', multiple: true },
    };
    const { values, positionals } = parseArgs({ args: own, options, allowPositionals: true });
    const [name] = requirePositionals(positionals, ['name']);
    const limits = {
      allowModelCalls: values['allow-model-calls'],
      allowHosts: values['allow-host'],
      timeoutMs: wholeNumber(values['timeout-ms'], '--timeout-ms'),
    };
    const call = () => runAdapter(name, toolArgs, limits);
    const describe = result => ({ status: exitCodeOf(result) ? 'failed' : 'passed', target: name });
    const result = await (isReview(name, toolArgs) ? watched('council', { describe }, call) : call());
    printJson(result);
    return exitCodeOf(result);
  },
});
