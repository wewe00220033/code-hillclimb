#!/usr/bin/env node
// lessons.mjs: an append-only log of what earlier climbs taught us.
//
//   add --type <type> --project <name> --tags a,b --summary "..." --fix "..." --evidence "..."
//   list [--type t] [--project p] [--tag t]
//   search <words...> [same filters]       every word must appear somewhere in the lesson
//   export-brief [--audience judge|builder] [--limit n] [same filters]
//
// All commands take --file <path>. The default is .code-hillclimb/lessons.jsonl in the current folder.
import path from 'node:path';
import { parseArgs } from 'node:util';
import { CliError, printJson, runCli, splitList } from './lib/cli.mjs';
import { watched } from './lib/events.mjs';
import { appendJsonLine, readJsonLines } from './lib/jsonl.mjs';
import { containsSecret } from './lib/redact.mjs';

const DEFAULT_FILE = path.join('.code-hillclimb', 'lessons.jsonl');
const DEFAULT_LIMIT = 20;
const TEXT_FIELDS = ['project', 'summary', 'fix', 'evidence'];
const HEADINGS = {
  settled_decision: 'Settled decisions (do not reopen)',
  bug_pattern: 'Bug patterns seen before (check for them, report only with evidence)',
  false_positive_phrasing: 'Wording that was misread before',
  reverted_attempt: 'Attempts that lost and were reverted',
  skill_combo: 'Skill combinations that worked',
};
// Past attempts would tell a blind judge what changed, so judges do not get them.
const AUDIENCES = {
  judge: ['settled_decision', 'bug_pattern', 'false_positive_phrasing'],
  builder: Object.keys(HEADINGS),
};

function validateLesson(lesson) {
  if (!Object.hasOwn(HEADINGS, lesson.type ?? '')) throw new CliError(`--type must be one of: ${Object.keys(HEADINGS).join(', ')}`);
  const missing = TEXT_FIELDS.filter(field => !lesson[field]?.trim());
  if (!lesson.tags.length) missing.push('tags');
  if (missing.length) throw new CliError(`missing: ${missing.map(field => `--${field}`).join(', ')}`);
  if (containsSecret(JSON.stringify(lesson))) throw new CliError('this looks like it holds a key or token. Remove it: the log is permanent.');
}

export function addLesson(file, { tags, ...input }) {
  const lesson = { at: new Date().toISOString(), ...input, tags: splitList(tags) };
  validateLesson(lesson);
  appendJsonLine(file, lesson);
  return lesson;
}

export function readLessons(file, { type, project, tag } = {}) {
  return readJsonLines(file)
    .filter(lesson => (!type || lesson.type === type) && (!project || lesson.project === project) && (!tag || lesson.tags.includes(tag)));
}

export function searchLessons(lessons, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) throw new CliError('search needs at least one word');
  return lessons.filter(lesson => {
    const content = [lesson.type, ...lesson.tags, ...TEXT_FIELDS.map(field => lesson[field])].join(' ').toLowerCase();
    return words.every(word => content.includes(word));
  });
}

/** One line of plain text: no fences, and no angle brackets, which council.mjs reads as unfilled placeholders. */
const inline = value => value.replace(/\s+/g, ' ').replaceAll('```', "'''").replaceAll('<', '‹').replaceAll('>', '›').trim();

const asBullet = lesson =>
  `- **${inline(lesson.summary)}** ${inline(lesson.fix)} (seen in ${inline(lesson.project)}: ${inline(lesson.evidence)})`;

export function exportBrief(lessons, audience = 'judge', limit = DEFAULT_LIMIT) {
  if (!Object.hasOwn(AUDIENCES, audience)) throw new CliError('--audience must be judge or builder');
  if (!Number.isInteger(limit) || limit < 1) throw new CliError('--limit must be a positive whole number');
  const newest = lessons.filter(lesson => AUDIENCES[audience].includes(lesson.type)).slice(-limit);
  const sections = AUDIENCES[audience].flatMap(type => {
    const bullets = newest.filter(lesson => lesson.type === type).map(asBullet);
    return bullets.length ? [`### ${HEADINGS[type]}`, '', ...bullets, ''] : [];
  });
  return ['## Lessons from earlier work', '', ...(sections.length ? sections : ['None recorded.', ''])].join('\n');
}

const text = { type: 'string' };
const file = { type: 'string', default: DEFAULT_FILE };
const FILTERS = { file, type: text, project: text, tag: text };

await runCli(import.meta.url, 'lessons.mjs', {
  async add(args) {
    const { values } = parseArgs({ args, options: { file, type: text, tags: text, project: text, summary: text, fix: text, evidence: text } });
    const { file: target, ...lesson } = values;
    const describe = ({ type }) => ({ status: 'passed', type });
    printJson(await watched('lessons', { describe }, () => addLesson(target, lesson)));
  },
  list(args) {
    const { values } = parseArgs({ args, options: FILTERS });
    printJson(readLessons(values.file, values));
  },
  search(args) {
    const { values, positionals } = parseArgs({ args, options: FILTERS, allowPositionals: true });
    printJson(searchLessons(readLessons(values.file, values), positionals.join(' ')));
  },
  'export-brief'(args) {
    const { values } = parseArgs({ args, options: { ...FILTERS, audience: text, limit: text } });
    const limit = values.limit === undefined ? undefined : Number(values.limit);
    console.log(exportBrief(readLessons(values.file, values), values.audience, limit));
  },
});
