// One place that knows what a secret looks like. The lessons log rejects secrets. Everything else masks them.
// This is a safety net for known shapes, not a scanner. Use gitleaks before any code leaves the machine.

const MASK = '[REDACTED]';
const TOKEN = /-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA[0-9A-Z]{16}|xox[abprs]-[\w-]{10,}|glpat-[\w-]{20,}|npm_[A-Za-z0-9]{36}|hf_[A-Za-z0-9]{30,}|[sr]k_live_\w{16,}|AIza[\w-]{35}|eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,})/;
const ALL_TOKENS = new RegExp(TOKEN.source, 'g');
const KEY_BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g;
const CREDENTIAL = /\b(Bearer|Basic)\s+[\w.~+/-]{16,}=*/gi;
const URL_LOGIN = /(:\/\/)[^\s/@]+@/g;
const SENSITIVE_NAME = /(?:authorization|cookies?|password|passwd|secret|api[_-]?key|token)$/i;

// A name, a separator, then a quoted value (possibly inside an escaped JSON string) or a bare one.
const SEPARATOR = String.raw`\\?["']?\s*[:=]\s*`;
const QUOTED = String.raw`\\"[^"]*?\\"|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'`;
const HEADER_NAMES = '(?:proxy-)?authorization|(?:set-)?cookie|x-api-key';
const FIELD_NAMES = String.raw`[\w-]{0,40}(?:password|passwd|secret(?:[_-]?key)?|api[_-]?key|(?:access|refresh|auth)[_-]?token)`;
// A header value runs to the end of its line. A field value stops at the next space or separator.
const HEADER_LINE = new RegExp(String.raw`\b((?:${HEADER_NAMES})${SEPARATOR})(${QUOTED}|[^\r\n]+)`, 'gi');
const FIELD = new RegExp(String.raw`\b(${FIELD_NAMES}${SEPARATOR})(${QUOTED}|["']?[^\s&,;"'}]+)`, 'gi');

/** Mask a value but keep its quotes, so masked JSON is still JSON. */
function maskValue(match, name, value) {
  const quote = /^(\\?["'])[\s\S]*\1$/.exec(value)?.[1] ?? '';
  return `${name}${quote}${MASK}${quote}`;
}

export function containsSecret(text) {
  return TOKEN.test(text);
}

export function redactText(text) {
  return text
    .replace(KEY_BLOCK, MASK)
    .replace(ALL_TOKENS, MASK)
    .replace(HEADER_LINE, maskValue)
    .replace(FIELD, maskValue)
    .replace(CREDENTIAL, `$1 ${MASK}`)
    .replace(URL_LOGIN, `$1${MASK}@`);
}

/** Mask one named value. Yes/no and empty values say nothing secret, so they stay. */
export function redactField(name, value) {
  const revealing = value !== null && typeof value !== 'boolean';
  return SENSITIVE_NAME.test(name) && revealing ? MASK : redactValue(value);
}

export function redactValue(value) {
  if (typeof value === 'string') return redactText(value);
  if (Array.isArray(value)) return value.map(item => redactValue(item));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, redactField(name, item)]));
}
