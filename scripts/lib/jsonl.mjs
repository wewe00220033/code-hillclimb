// Append-only logs with one JSON object per line.
import fs from 'node:fs';
import path from 'node:path';
import { parseJson } from './cli.mjs';

export function appendJsonLine(file, value) {
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(value)}\n`);
}

/** A log that does not exist yet is empty. A damaged line is an error that names the line. */
export function readJsonLines(file) {
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split(/\r?\n/)
    .flatMap((line, index) => (line.trim() ? [parseJson(line, `${file} line ${index + 1}`)] : []));
}
