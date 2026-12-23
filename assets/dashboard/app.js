// The live view of a climb. Everything that comes from the project is shown as plain text, never as HTML.

const SVG = 'http://www.w3.org/2000/svg';
const KEPT_ENTRIES = 500;
const SHOWN_ACTIVITY = 8;
const SHOWN_HISTORY = 6;
const SHOWN_LOG_ROWS = 100;
const SHOWN_BARS = 40;
const SHOWN_SPECS = 6;
const WIDE_PIPELINE = 860;

// ---------- words ----------

const TEXT = {
  ar: {
    language: 'EN',
    language_label: 'Switch to English',
    close: 'إغلاق',
    kpis: 'أرقام سريعة',
    kpi_total: 'الإجمالي',
    kpi_passed: 'الناجح',
    kpi_failed: 'الفاشل',
    kpi_speed: 'متوسط السرعة',
    kpi_last: 'آخر تحديث',
    tabs: 'الأقسام',
    tab_flow: 'المسار الحي',
    tab_gate: 'الاختبارات والبوابة',
    tab_workbench: 'ورشة الفحص',
    tab_agents: 'الوكلاء والدروس',
    connection_connecting: 'جاري الاتصال',
    connection_live: 'مباشر LIVE',
    connection_offline: 'الاتصال مقطوع',
    connection_demo: 'عرض تجريبي DEMO',
    demo_start: 'تشغيل عرض تجريبي',
    demo_stop: 'رجوع للبث المباشر',
    flow_title: 'رحلة التعديل خطوة بخطوة',
    flow_hint: 'اضغط على أي مرحلة عشان تشوف تفاصيلها',
    activity_title: 'آخر اللي حصل',
    activity_empty: 'لسه مفيش حاجة اتسجلت. أول ما الوكيل يشغّل أي أمر هيظهر هنا.',
    stage_snapshot: 'نسخة منفصلة',
    stage_lock: 'القفل',
    stage_gate: 'البوابة',
    stage_holdout: 'الاختبارات المخفية',
    stage_workbench: 'الحالات والإعادة',
    stage_evidence: 'الأدلة',
    stage_subagents: 'الوكلاء',
    stage_council: 'الحكام',
    stage_keep: 'القرار',
    stage_matrix: 'حالات الحافة',
    stage_repeater: 'إعادة طلب',
    stage_lessons: 'درس جديد',
    stage_init: 'اقتراح إعدادات',
    about_snapshot: 'نسخة من المشروع يشتغل عليها الوكيل، فالأصل مايتغيرش.',
    about_lock: 'بصمة لملفات الاختبارات، عشان لو حد عدّلها النتيجة تترفض.',
    about_gate: 'تشغيل الفحوصات الحقيقية. دي اللي بتحكم قبل أي رأي.',
    about_holdout: 'اختبارات اللي بيكتب الكود مابيشوفهاش. هنا بتظهر النتيجة بس، من غير أي تفاصيل.',
    about_workbench: 'تجربة الكود بمدخلات غريبة، أو إعادة نفس الطلب بتغيير بسيط.',
    about_evidence: 'فولدر الحكام، متفحوص عشان مايكشفش أنهي نسخة الأجدد.',
    about_subagents: 'مراجعين بيقروا بس، كل واحد له زاوية واحدة.',
    about_council: 'رأي موديلات تانية. «نجح» هنا معناها إنهم خلصوا، مش إنهم وافقوا.',
    about_keep: 'التعديل اتقبل، ولا رجعنا للنسخة اللي قبله.',
    status_idle: 'لسه',
    status_running: 'شغال دلوقتي',
    status_passed: 'نجح',
    status_failed: 'فشل',
    status_warn: 'محتاج نظرة',
    status_tampered: 'ملف مقفول اتغيّر',
    status_error: 'وقف بخطأ',
    status_stopped: 'اتوقف',
    status_timeout: 'الوقت خلص',
    decision_kept: 'اتقبل',
    decision_reverted: 'رجعنا عنه',
    field_at: 'الوقت',
    field_ms: 'المدة',
    field_target: 'الهدف',
    field_command: 'الأمر',
    field_failures: 'عدد الفشل',
    field_findings: 'الملاحظات',
    field_checks: 'عدد الفحوصات',
    field_copied: 'ملفات اتنسخت',
    field_excluded: 'ملفات اتسابت',
    field_code: 'الكود الراجع',
    field_roles: 'الأدوار',
    field_type: 'النوع',
    field_note: 'ملاحظة',
    why_title: 'سبب الفشل',
    history_title: 'المرات اللي فاتت',
    gate_empty: 'البوابة لسه ماشتغلتش. النتيجة هتظهر هنا بعد أول gate.mjs verify.',
    gate_checks: 'الفحوصات',
    gate_failures: 'فشل',
    gate_changes: 'ملفات مقفولة اتغيّرت',
    gate_warnings: 'تنبيهات',
    gate_hidden: 'ده تقرير اختبارات مخفية، فبتظهر النتيجة بس.',
    holdout_title: 'الاختبارات المخفية',
    holdout_note: 'النتيجة بس. الأسماء والمخرجات مابتظهرش هنا عن قصد، عشان الوكيل مايفصّلش الكود عليها.',
    filter_status: 'فلتر الحالة',
    filter_type: 'فلتر النوع',
    all: 'الكل',
    outcome_ok: 'سليم',
    outcome_warn: 'تنبيه',
    outcome_fail: 'فشل',
    search: 'دوّر في السجل',
    latency_title: 'زمن كل تشغيل',
    latency_hint: 'آخر 40 تشغيل، والأحدث في الآخر',
    latency_label: 'رسم أعمدة لزمن آخر التشغيلات. نفس الأرقام في جدول السجل.',
    latency_empty: 'مفيش أزمنة تطابق الفلتر.',
    matrix_title: 'شبكة حالات الحافة',
    matrix_hint: 'آخر نتيجة لكل حالة',
    matrix_case: 'الحالة',
    matrix_empty: 'مفيش نتايج matrix تطابق الفلتر.',
    log_title: 'السجل',
    log_empty: 'مفيش تشغيلات تطابق الفلتر.',
    column_time: 'الوقت',
    column_tool: 'الأداة',
    column_target: 'الهدف',
    column_status: 'الحالة',
    column_ms: 'المدة',
    column_summary: 'الملخص',
    agent_idle: 'لسه',
    agent_planned: 'في الخطة',
    agent_briefed: 'التكليف جاهز',
    agent_skipped: 'مش مطلوب',
    agent_complete: 'خلص',
    agent_incomplete: 'ناقص',
    agent_refused: 'رفض',
    agent_missing: 'مابعتش رد',
    agent_unreadable: 'رد مش مفهوم',
    agent_findings: 'ملاحظات',
    lens_wiring: 'الأجزاء لسه راكبة على بعضها؟',
    lens_boundary: 'بيحصل إيه مع المدخلات الغريبة والأعطال؟',
    lens_security: 'الكود بيحمي البيانات والصلاحيات؟',
    lens_test: 'الاختبارات هتفشل لو السلوك اتكسر؟',
    lens_clean: 'التعديل الجاي هيبقى آمن؟',
    lens_docs: 'التوثيق بيقول الحقيقة عن الكود؟',
    lessons_title: 'دروس محفوظة',
    lessons_empty: 'مفيش دروس متسجلة من النوع ده.',
    lesson_settled_decision: 'قرار محسوم',
    lesson_bug_pattern: 'نمط خطأ',
    lesson_false_positive_phrasing: 'صياغة اتفهمت غلط',
    lesson_reverted_attempt: 'محاولة اترجعت',
    lesson_skill_combo: 'تركيبة نجحت',
  },
  en: {
    language: 'ع',
    language_label: 'التبديل إلى العربية',
    close: 'Close',
    kpis: 'Key numbers',
    kpi_total: 'Total',
    kpi_passed: 'Passed',
    kpi_failed: 'Failed',
    kpi_speed: 'Average time',
    kpi_last: 'Last update',
    tabs: 'Sections',
    tab_flow: 'Live workflow',
    tab_gate: 'Gate and failures',
    tab_workbench: 'Workbench',
    tab_agents: 'Agents and lessons',
    connection_connecting: 'Connecting',
    connection_live: 'LIVE',
    connection_offline: 'Disconnected',
    connection_demo: 'DEMO',
    demo_start: 'Replay demo',
    demo_stop: 'Back to live',
    flow_title: 'The change, step by step',
    flow_hint: 'Select a stage to see its details',
    activity_title: 'Latest activity',
    activity_empty: 'Nothing is recorded yet. It shows up here as soon as an agent runs a command.',
    stage_snapshot: 'Snapshot',
    stage_lock: 'Lock',
    stage_gate: 'Gate',
    stage_holdout: 'Holdout',
    stage_workbench: 'Matrix / Repeater',
    stage_evidence: 'Evidence',
    stage_subagents: 'Sub-agents',
    stage_council: 'Council',
    stage_keep: 'Keep / Revert',
    stage_matrix: 'Matrix',
    stage_repeater: 'Repeater',
    stage_lessons: 'New lesson',
    stage_init: 'Config suggestion',
    about_snapshot: 'A copy of the project for the agent to work in, so the original does not change.',
    about_lock: 'A fingerprint of the test files. If anyone edits them, the result is refused.',
    about_gate: 'The real checks. They decide before any opinion does.',
    about_holdout: 'Tests that the author of the code never sees. Only the result shows here, with no details.',
    about_workbench: 'Trying the code with odd input, or repeating a request with a small change.',
    about_evidence: 'The folder for the judges, checked so that it does not show which version is newer.',
    about_subagents: 'Read-only reviewers, each with one question.',
    about_council: 'The opinion of other models. "Passed" means they finished, not that they agreed.',
    about_keep: 'Whether the change was kept, or the last version came back.',
    status_idle: 'Not yet',
    status_running: 'Running',
    status_passed: 'Passed',
    status_failed: 'Failed',
    status_warn: 'Needs a look',
    status_tampered: 'Locked file changed',
    status_error: 'Stopped by an error',
    status_stopped: 'Interrupted',
    status_timeout: 'Timed out',
    decision_kept: 'Kept',
    decision_reverted: 'Reverted',
    field_at: 'Time',
    field_ms: 'Duration',
    field_target: 'Target',
    field_command: 'Command',
    field_failures: 'Failures',
    field_findings: 'Findings',
    field_checks: 'Checks',
    field_copied: 'Files copied',
    field_excluded: 'Files left out',
    field_code: 'Exit or status code',
    field_roles: 'Roles',
    field_type: 'Type',
    field_note: 'Note',
    why_title: 'Why it failed',
    history_title: 'Earlier runs',
    gate_empty: 'The gate has not run yet. Its result shows here after the first gate.mjs verify.',
    gate_checks: 'Checks',
    gate_failures: 'failures',
    gate_changes: 'Locked files that changed',
    gate_warnings: 'Warnings',
    gate_hidden: 'This report is about hidden tests, so only the result shows.',
    holdout_title: 'Hidden tests',
    holdout_note: 'The result only. Names and output are left out on purpose, so that an agent cannot fit its code to them.',
    filter_status: 'Filter by status',
    filter_type: 'Filter by type',
    all: 'All',
    outcome_ok: 'OK',
    outcome_warn: 'Warning',
    outcome_fail: 'Failed',
    search: 'Search the log',
    latency_title: 'Time per run',
    latency_hint: 'The last 40 runs, newest last',
    latency_label: 'Bar chart of how long the latest runs took. The log table has the same numbers.',
    latency_empty: 'No timed runs match the filter.',
    matrix_title: 'Edge cases',
    matrix_hint: 'The latest result of each case',
    matrix_case: 'Case',
    matrix_empty: 'No matrix results match the filter.',
    log_title: 'Log',
    log_empty: 'No runs match the filter.',
    column_time: 'Time',
    column_tool: 'Tool',
    column_target: 'Target',
    column_status: 'Status',
    column_ms: 'Duration',
    column_summary: 'Summary',
    agent_idle: 'Not yet',
    agent_planned: 'Planned',
    agent_briefed: 'Brief ready',
    agent_skipped: 'Not needed',
    agent_complete: 'Complete',
    agent_incomplete: 'Incomplete',
    agent_refused: 'Refused',
    agent_missing: 'No reply',
    agent_unreadable: 'Unreadable reply',
    agent_findings: 'findings',
    lens_wiring: 'Do the parts still fit together?',
    lens_boundary: 'What happens with odd input and failures?',
    lens_security: 'Does the code protect its data and rights?',
    lens_test: 'Would the tests fail if the behaviour broke?',
    lens_clean: 'Will the next change be safe to make?',
    lens_docs: 'Do the documents tell the truth about the code?',
    lessons_title: 'Saved lessons',
    lessons_empty: 'No lessons of this type.',
    lesson_settled_decision: 'Settled decision',
    lesson_bug_pattern: 'Bug pattern',
    lesson_false_positive_phrasing: 'Misread wording',
    lesson_reverted_attempt: 'Reverted attempt',
    lesson_skill_combo: 'Combination that worked',
  },
};

// ---------- what the page knows ----------

const PIPELINE = [
  { id: 'snapshot', stages: ['snapshot'], icon: 'M8 8h12v12H8z M5 16V4h12' },
  { id: 'lock', stages: ['lock'], icon: 'M6 11h12v9H6z M9 11V8a3 3 0 0 1 6 0v3' },
  { id: 'gate', stages: ['gate'], icon: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9 12l2 2 4-4' },
  { id: 'holdout', stages: ['holdout'], icon: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z M5 20L19 4' },
  { id: 'workbench', stages: ['matrix', 'repeater'], icon: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z' },
  { id: 'evidence', stages: ['evidence'], icon: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 13h6 M9 17h4' },
  { id: 'subagents', stages: ['subagents'], icon: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 5.5a3 3 0 0 1 0 5 M18 14.5c2 .8 3 2.8 3 5.5' },
  { id: 'council', stages: ['council'], icon: 'M12 4v16 M7 20h10 M5 7h14 M5 7l-3 7h6z M19 7l-3 7h6z' },
  { id: 'keep', stages: ['keep'], icon: 'M6 3v18 M6 4h12l-3 4 3 4H6' },
];
// Every state has a sign too, so that nothing depends on color alone.
const LOOKS = {
  idle: ['idle', '·'], running: ['run', '▸'], passed: ['ok', '✓'], failed: ['bad', '✕'], warn: ['warn', '!'],
  tampered: ['bad', '≠'], error: ['bad', '✕'], stopped: ['warn', '■'], timeout: ['bad', '✕'],
};
const OUTCOMES = { ok: ['ok', '✓'], warn: ['warn', '!'], fail: ['bad', '✕'] };
const OUTCOME_OF_STATUS = { passed: 'ok', warn: 'warn', failed: 'fail', error: 'fail', stopped: 'warn' };
const OUTCOME_OF_VERDICT = { ok: 'ok', check: 'warn', crash: 'fail' };
const FACTS = ['target', 'command', 'failures', 'findings', 'checks', 'copied', 'excluded', 'code', 'roles', 'type', 'note'];
const AGENTS = [
  ['wiring-auditor', 'lens_wiring'], ['boundary-auditor', 'lens_boundary'], ['security-auditor', 'lens_security'],
  ['test-auditor', 'lens_test'], ['clean-code-auditor', 'lens_clean'], ['docs-auditor', 'lens_docs'],
];
const AGENT_LOOKS = {
  idle: ['idle', '·'], skipped: ['idle', '–'], planned: ['run', '▸'], briefed: ['run', '▸'], complete: ['ok', '✓'],
  incomplete: ['warn', '!'], refused: ['warn', '!'], missing: ['bad', '✕'], unreadable: ['bad', '✕'],
};
const LESSON_TYPES = ['settled_decision', 'bug_pattern', 'false_positive_phrasing', 'reverted_attempt', 'skill_combo'];
const TABS = ['flow', 'gate', 'workbench', 'agents'];

const NO_STATS = { total: 0, passed: 0, failed: 0, averageMs: null, lastAt: null };
const emptyData = () => ({ events: [], runs: [], lessons: [], stats: NO_STATS, gateReport: null, project: '' });

let data = emptyData();
let language = 'ar';
let connection = 'connecting';
let tab = 'flow';
let openStage = null;
let logFilter = 'all';
let logQuery = '';
let lessonType = 'all';
let newestBar = '';

// ---------- small helpers ----------

const byId = id => document.getElementById(id);
const t = key => TEXT[language][key] ?? key;
const listOf = value => (Array.isArray(value) ? value : []);
const isRtl = () => language === 'ar';
const locale = () => (isRtl() ? 'ar-EG-u-nu-latn' : 'en-GB');

/** Words for a value from the data. A value nobody planned for is shown as it is. */
const word = (group, value) => TEXT[language][`${group}_${value}`] ?? String(value);
const lookOf = (looks, value) => (Object.hasOwn(looks, String(value)) ? looks[value] : ['idle', '?']);

function fillIn(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) node.setAttribute(name, value);
  }
  // Text is added as a text node, so markup inside it stays plain text.
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
}

const el = (name, attributes = {}, ...children) => fillIn(document.createElement(name), attributes, children);
const svg = (name, attributes = {}, ...children) => fillIn(document.createElementNS(SVG, name), attributes, children);

function button(label, attributes, onClick) {
  const node = el('button', { type: 'button', ...attributes }, label);
  node.addEventListener('click', onClick);
  return node;
}

function pill([tone, sign], label) {
  return el('span', { class: 'pill', 'data-tone': tone }, el('i', { 'aria-hidden': 'true' }, sign), label);
}

const empty = key => el('p', { class: 'empty' }, t(key));
const statusPill = event => pill(lookOf(LOOKS, event.status), statusWords(event));
const outcomePill = outcome => pill(lookOf(OUTCOMES, outcome), word('outcome', outcome));

function statusWords({ status, decision }) {
  return decision === undefined ? word('status', status) : word('decision', decision);
}

function duration(ms) {
  if (!Number.isFinite(ms)) return '—';
  const [second, millisecond] = isRtl() ? ['ث', 'م.ث'] : ['s', 'ms'];
  return ms < 1000 ? `${Math.round(ms)} ${millisecond}` : `${(ms / 1000).toFixed(1)} ${second}`;
}

function clock(at) {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString(locale(), { hour12: false });
}

function ago(at) {
  const seconds = Math.round((new Date(at ?? NaN).getTime() - Date.now()) / 1000);
  if (!Number.isFinite(seconds)) return '—';
  const [size, unit] = [[86_400, 'day'], [3_600, 'hour'], [60, 'minute']].find(([limit]) => -seconds >= limit) ?? [1, 'second'];
  return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto', style: 'short' }).format(Math.min(0, Math.round(seconds / size)), unit);
}

/** Restarts a short animation on a node whose value just changed. */
function flash(node) {
  node.classList.remove('changed');
  void node.offsetWidth;
  node.classList.add('changed');
}

// ---------- tooltip ----------

function showTooltip(pointer, value, ...lines) {
  const tooltip = byId('tooltip');
  tooltip.replaceChildren(el('strong', { dir: 'auto' }, value), ...lines.filter(Boolean).map(line => el('span', { dir: 'auto' }, line)));
  tooltip.hidden = false;
  const { width, height } = tooltip.getBoundingClientRect();
  tooltip.style.left = `${Math.max(8, Math.min(pointer.clientX + 14, innerWidth - width - 8))}px`;
  tooltip.style.top = `${Math.max(8, Math.min(pointer.clientY + 14, innerHeight - height - 8))}px`;
}

const hideTooltip = () => { byId('tooltip').hidden = true; };

function withTooltip(node, ...content) {
  node.addEventListener('pointermove', pointer => showTooltip(pointer, ...content));
  node.addEventListener('pointerleave', hideTooltip);
  return node;
}

// ---------- header ----------

function setNumber(id, value) {
  const node = byId(id);
  if (node.textContent === value) return;
  node.textContent = value;
  if (id !== 'kpi-last') flash(node);
}

function renderHeader() {
  const { total, passed, failed, averageMs, lastAt } = data.stats;
  setNumber('kpi-total', String(total));
  setNumber('kpi-passed', String(passed));
  setNumber('kpi-failed', String(failed));
  setNumber('kpi-speed', duration(averageMs));
  setNumber('kpi-last', ago(lastAt));
  byId('project').textContent = data.project;
  const badge = byId('connection');
  badge.dataset.tone = { live: 'ok', demo: 'warn', connecting: 'run', offline: 'bad' }[connection];
  badge.toggleAttribute('data-live', ['live', 'demo'].includes(connection));
  const label = t(`connection_${connection}`);
  const words = badge.querySelector('b');
  if (words.textContent !== label) words.textContent = label;
  byId('demo').textContent = connection === 'demo' ? t('demo_stop') : t('demo_start');
}

// ---------- pipeline ----------

const eventsOf = ({ stages }) => data.events.filter(event => stages.includes(event.stage));
const latestOf = stage => eventsOf(stage).at(-1) ?? { status: 'idle' };

function buildPipeline() {
  const wires = PIPELINE.slice(1).map(({ id }) => svg('g', { id: `wire-${id}`, 'data-wire': 'idle' },
    svg('path', { class: 'wire-base' }), svg('path', { class: 'wire-light', pathLength: 100 })));
  const nodes = PIPELINE.map(({ id, icon }) => {
    const node = button('', { class: 'node', id: `node-${id}`, 'aria-expanded': 'false', 'aria-controls': 'drawer' }, () => openDrawer(id));
    node.append(svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: icon })), el('b'), el('span'));
    return node;
  });
  byId('pipeline').append(svg('svg', { class: 'wires', 'aria-hidden': 'true' }, ...wires), ...nodes);
}

/** A wave from side to side on a wide screen, and a zigzag from top to bottom on a narrow one. */
function placeStages(width) {
  if (width >= WIDE_PIPELINE) {
    const slot = width / PIPELINE.length;
    const points = PIPELINE.map((_, index) => ({ x: slot * (index + 0.5), y: index % 2 ? 202 : 78 }));
    return { points, height: 280, nodeWidth: Math.min(128, slot - 14), bend: { x: 0.5, y: 0 } };
  }
  const shift = Math.min(84, width / 2 - 76);
  const points = PIPELINE.map((_, index) => ({ x: width / 2 + (index % 2 ? shift : -shift), y: 60 + index * 132 }));
  return { points, height: 120 + (PIPELINE.length - 1) * 132, nodeWidth: 140, bend: { x: 0, y: 0.5 } };
}

function curve(from, to, bend) {
  const [dx, dy] = [(to.x - from.x) * bend.x, (to.y - from.y) * bend.y];
  return `M ${from.x} ${from.y} C ${from.x + dx} ${from.y + dy}, ${to.x - dx} ${to.y - dy}, ${to.x} ${to.y}`;
}

function layoutPipeline() {
  const box = byId('pipeline');
  const width = box.clientWidth;
  if (!width) return;
  const { points, height, nodeWidth, bend } = placeStages(width);
  // The work flows in reading direction.
  const placed = points.map(({ x, y }) => ({ x: isRtl() ? width - x : x, y }));
  box.style.height = `${height}px`;
  box.style.setProperty('--node-width', `${nodeWidth}px`);
  PIPELINE.forEach(({ id }, index) => {
    const node = byId(`node-${id}`);
    node.style.left = `${placed[index].x}px`;
    node.style.top = `${placed[index].y}px`;
    if (!index) return;
    byId(`wire-${id}`).querySelectorAll('path').forEach(path => path.setAttribute('d', curve(placed[index - 1], placed[index], bend)));
  });
}

function wireState(before, after) {
  if (after.status === 'running') return 'active';
  return before.status !== 'idle' && after.status !== 'idle' ? 'done' : 'idle';
}

function renderPipeline() {
  const latest = PIPELINE.map(latestOf);
  PIPELINE.forEach(({ id }, index) => {
    const event = latest[index];
    const node = byId(`node-${id}`);
    const [label, state] = [node.querySelector('b'), node.querySelector('span')];
    label.textContent = t(`stage_${id}`);
    state.textContent = `${lookOf(LOOKS, event.status)[1]} ${statusWords(event)}`;
    node.setAttribute('aria-expanded', String(openStage === id));
    if (node.dataset.status !== event.status) flash(node);
    node.dataset.status = event.status;
    [node.dataset.tone] = lookOf(LOOKS, event.status);
    if (index) byId(`wire-${id}`).dataset.wire = wireState(latest[index - 1], event);
  });
}

function renderActivity() {
  const rows = data.events.slice(-SHOWN_ACTIVITY).reverse().map(event => el('li', {},
    el('b', {}, word('stage', event.stage)), statusPill(event),
    el('span', { class: 'soft', dir: 'auto' }, String(event.note ?? event.target ?? event.command ?? '')),
    el('time', { datetime: String(event.at) }, clock(event.at))));
  byId('activity').replaceChildren(...(rows.length ? rows : [el('li', {}, empty('activity_empty'))]));
}

function renderFlow() {
  renderPipeline();
  renderActivity();
}

// ---------- why a check failed ----------

function failureBox(checks) {
  const failed = listOf(checks).filter(check => listOf(check?.failureLines).length);
  if (!failed.length) return null;
  const parts = failed.flatMap(check => [
    el('h3', { dir: 'auto' }, String(check.name)),
    ...check.failureLines.map(line => el('pre', { dir: 'ltr' }, String(line))),
  ]);
  return el('div', { class: 'why' }, el('h2', {}, t('why_title')), ...parts);
}

// ---------- drawer ----------

/** Lists of plain words are shown. Lists of objects are only counted. */
function factText(value) {
  if (!Array.isArray(value)) return String(value);
  return value.every(item => typeof item === 'string') ? value.join(', ') : String(value.length);
}

function facts(event) {
  const rows = FACTS.filter(name => event[name] !== undefined && event[name] !== null).map(name => [name, factText(event[name])]);
  const all = [['at', clock(event.at)], ...(Number.isFinite(event.ms) ? [['ms', duration(event.ms)]] : []), ...rows];
  return el('dl', { class: 'facts' }, ...all.flatMap(([name, value]) => [el('dt', {}, t(`field_${name}`)), el('dd', { dir: 'auto' }, value)]));
}

function history(events) {
  if (events.length < 2) return null;
  const rows = events.slice(-SHOWN_HISTORY - 1, -1).reverse()
    .map(event => el('li', {}, statusPill(event), el('time', { datetime: String(event.at) }, clock(event.at))));
  return el('div', {}, el('h3', {}, t('history_title')), el('ol', { class: 'activity' }, ...rows));
}

function renderDrawer() {
  const stage = PIPELINE.find(({ id }) => id === openStage);
  if (!stage) return;
  const events = eventsOf(stage);
  const latest = latestOf(stage);
  byId('drawer-title').textContent = t(`stage_${stage.id}`);
  const parts = [
    el('div', {}, statusPill(latest)), el('p', { class: 'soft' }, t(`about_${stage.id}`)),
    failureBox(latest.checks), events.length ? facts(latest) : null, history(events),
  ];
  byId('drawer-body').replaceChildren(...parts.filter(Boolean));
}

function openDrawer(id) {
  openStage = id;
  renderDrawer();
  renderPipeline();
  const drawer = byId('drawer');
  drawer.inert = false;
  drawer.classList.add('open');
  byId('drawer-close').focus();
}

function closeDrawer() {
  if (!openStage) return;
  const opener = byId(`node-${openStage}`);
  openStage = null;
  byId('drawer').classList.remove('open');
  opener.focus();
  byId('drawer').inert = true;
  renderPipeline();
}

// ---------- gate ----------

function checkRow({ name, status, failures, durationMs }) {
  return el('li', {}, el('b', { dir: 'auto' }, String(name)), statusPill({ status }),
    failures ? el('span', {}, `${failures} ${t('gate_failures')}`) : null, el('span', { class: 'soft' }, duration(durationMs)));
}

function linesCard(title, lines) {
  if (!lines.length) return null;
  return el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, title)),
    el('ul', {}, ...lines.map(line => el('li', { dir: 'auto' }, String(line)))));
}

function gateCards(report) {
  const verdict = el('div', { class: 'card verdict' }, el('strong', {}, t('stage_gate')), statusPill(report),
    el('span', { class: 'soft' }, clock(report.at)), report.hidden ? el('span', {}, t('gate_hidden')) : null);
  const checks = listOf(report.checks);
  const list = checks.length
    ? el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, t('gate_checks'))), el('ul', { class: 'checks' }, ...checks.map(checkRow)))
    : null;
  const changed = Object.values(report.changes ?? {}).flatMap(listOf);
  return [failureBox(checks), verdict, linesCard(t('gate_changes'), changed), linesCard(t('gate_warnings'), listOf(report.warnings)), list];
}

function renderGate() {
  const hidden = latestOf(PIPELINE.find(({ id }) => id === 'holdout'));
  const holdout = el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, t('holdout_title')), statusPill(hidden)),
    el('p', { class: 'soft' }, t('holdout_note')));
  const cards = data.gateReport ? gateCards(data.gateReport) : [el('div', { class: 'card' }, empty('gate_empty'))];
  byId('gate').replaceChildren(...cards.filter(Boolean), holdout);
}

// ---------- workbench ----------

function matrixRows({ at, target, results }) {
  return listOf(results).map(result => ({
    at, tool: 'matrix', target: `${target}#${result.case}`, status: OUTCOME_OF_VERDICT[result.verdict] ?? 'warn', ms: result.ms, summary: result.reason,
  }));
}

function repeaterRow({ at, target, status, ms, code, note }) {
  return { at, tool: 'repeater', target, status: OUTCOME_OF_STATUS[status] ?? 'warn', ms, code, summary: note };
}

/** The run log and the events together. With --save-log, both hold the same run, and it is shown once. */
function workbenchRows() {
  const keyOf = ({ tool, target, ms }) => JSON.stringify([tool, target, ms]);
  const logged = new Set(data.runs.map(keyOf));
  const finished = data.events.filter(({ status, target }) => status !== 'running' && target !== undefined);
  const fromEvents = [
    ...finished.filter(({ stage }) => stage === 'matrix').flatMap(matrixRows),
    ...finished.filter(({ stage }) => stage === 'repeater').map(repeaterRow),
  ].filter(row => !logged.has(keyOf(row)));
  return [...data.runs, ...fromEvents].sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

function matchesFilters(row) {
  const words = [row.tool, row.target, row.status, row.summary, row.code].join(' ').toLowerCase();
  return (logFilter === 'all' || row.status === logFilter) && words.includes(logQuery.trim().toLowerCase());
}

function roundUp(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].find(step => step * power >= value) * power;
}

/** A column with a rounded top and a square foot. */
function columnPath(x, y, width, height) {
  const radius = Math.min(4, width / 2, height);
  return `M ${x} ${y + height} V ${y + radius} Q ${x} ${y} ${x + radius} ${y} H ${x + width - radius} Q ${x + width} ${y} ${x + width} ${y + radius} V ${y + height} Z`;
}

function renderLatency(rows) {
  const box = byId('latency');
  const timed = rows.filter(row => Number.isFinite(row.ms) && row.ms >= 0).slice(-SHOWN_BARS);
  if (!timed.length) {
    box.replaceChildren(empty('latency_empty'));
    return;
  }
  const [width, height, axis, foot] = [Math.max(260, box.clientWidth), 210, 64, 8];
  const top = 12;
  const limit = roundUp(Math.max(1, ...timed.map(row => row.ms)));
  const yOf = ms => height - foot - (ms / limit) * (height - foot - top);
  const band = Math.min(28, (width - axis) / timed.length);
  const mirror = (x, size) => (isRtl() ? width - x - size : x);
  // "end" is the left side of a text in Arabic, so the labels mirror together with the axis.
  const grid = [0, limit / 2, limit].flatMap(value => [
    svg('line', { x1: mirror(axis, 0), x2: mirror(width, 0), y1: yOf(value), y2: yOf(value) }),
    svg('text', { x: mirror(axis - 8, 0), y: yOf(value) + 4, 'text-anchor': 'end' }, duration(value)),
  ]);
  const bars = timed.map((row, index) => {
    const x = mirror(axis + index * band, band);
    const y = Math.min(yOf(row.ms), height - foot - 2);
    const fresh = String(row.at) > newestBar ? ' fresh' : '';
    const group = svg('g', { 'data-tone': lookOf(OUTCOMES, row.status)[0] },
      svg('path', { class: `bar${fresh}`, d: columnPath(x + 1, y, Math.max(1, band - 2), height - foot - y) }),
      svg('rect', { class: 'hit', x, y: 0, width: band, height }));
    return withTooltip(group, duration(row.ms), `${row.tool}: ${row.target}`, `${word('outcome', row.status)}, ${clock(row.at)}`);
  });
  newestBar = String(timed.at(-1).at);
  const legend = Object.entries(OUTCOMES).map(([name, [tone]]) => el('span', { 'data-tone': tone }, el('i', { 'aria-hidden': 'true' }), t(`outcome_${name}`)));
  const chart = svg('svg', { class: 'chart', viewBox: `0 0 ${width} ${height}`, height, role: 'img', 'aria-label': t('latency_label') }, ...grid, ...bars);
  box.replaceChildren(chart, el('div', { class: 'legend' }, ...legend));
}

function renderMatrix(rows) {
  const latest = new Map();
  for (const row of rows.filter(({ tool, target }) => tool === 'matrix' && String(target).includes('#'))) {
    const at = row.target.lastIndexOf('#');
    const spec = row.target.slice(0, at);
    const cases = latest.get(spec) ?? new Map();
    // Deleting first moves the spec to the end, so the most recent specs are the ones that stay.
    latest.delete(spec);
    latest.set(spec, cases.set(row.target.slice(at + 1), row));
  }
  if (!latest.size) {
    byId('matrix').replaceChildren(empty('matrix_empty'));
    return;
  }
  const specs = [...latest].slice(-SHOWN_SPECS);
  const names = [...new Set(specs.flatMap(([, cases]) => [...cases.keys()]))];
  const cell = row => {
    if (!row) return el('td', {}, '—');
    const [tone, sign] = lookOf(OUTCOMES, row.status);
    return withTooltip(el('td', { 'data-tone': tone }, `${sign} ${duration(row.ms)}`), duration(row.ms), word('outcome', row.status), row.summary);
  };
  const head = el('tr', {}, el('th', { scope: 'col' }, t('matrix_case')), ...specs.map(([spec]) => el('th', { scope: 'col', dir: 'auto' }, spec)));
  const body = names.map(name => el('tr', {}, el('th', { scope: 'row', class: 'code', dir: 'ltr' }, name), ...specs.map(([, cases]) => cell(cases.get(name)))));
  byId('matrix').replaceChildren(el('table', { class: 'heat' }, el('thead', {}, head), el('tbody', {}, ...body)));
}

function renderLog(rows) {
  if (!rows.length) {
    byId('log').replaceChildren(empty('log_empty'));
    return;
  }
  const columns = ['time', 'tool', 'target', 'status', 'ms', 'summary'];
  const body = rows.slice(-SHOWN_LOG_ROWS).reverse().map(row => el('tr', {},
    el('td', { class: 'number' }, clock(row.at)), el('td', {}, String(row.tool)), el('td', { class: 'wide', dir: 'auto' }, String(row.target)),
    el('td', {}, outcomePill(row.status)), el('td', { class: 'number' }, duration(row.ms)),
    el('td', { class: 'wide', dir: 'auto' }, String(row.summary ?? ''))));
  const head = el('tr', {}, ...columns.map(name => el('th', { scope: 'col' }, t(`column_${name}`))));
  byId('log').replaceChildren(el('table', {}, el('thead', {}, head), el('tbody', {}, ...body)));
}

function renderWorkbench() {
  hideTooltip();
  const rows = workbenchRows().filter(matchesFilters);
  renderLatency(rows);
  renderMatrix(rows);
  renderLog(rows);
}

// ---------- agents and lessons ----------

/** What is known about each role after every plan, brief and merge so far. */
function agentStates() {
  const states = new Map(AGENTS.map(([role]) => [role, { status: 'idle' }]));
  const set = (role, state) => states.has(role) && states.set(role, state);
  for (const event of data.events.filter(({ stage }) => stage === 'subagents')) {
    listOf(event.skipped).forEach(role => set(role, { status: 'skipped' }));
    listOf(event.roles).forEach(role => set(role, { status: event.command === 'plan' ? 'planned' : 'briefed' }));
    listOf(event.agents).forEach(agent => set(agent?.agent, agent));
  }
  return states;
}

function renderAgents() {
  const states = agentStates();
  byId('agents').replaceChildren(...AGENTS.map(([role, lens]) => {
    const { status, findings } = states.get(role);
    const look = lookOf(AGENT_LOOKS, status);
    return el('article', { class: 'card agent', 'data-tone': look[0] },
      el('div', { class: 'agent-top' }, el('h3', { dir: 'ltr' }, role), pill(look, word('agent', status))),
      el('p', { class: 'soft' }, t(lens)),
      Number.isFinite(findings) ? el('p', {}, `${findings} ${t('agent_findings')}`) : null);
  }));
}

function lessonRow({ type, project, tags, summary, fix, evidence }) {
  return el('article', { class: 'lesson' },
    el('div', { class: 'lesson-top' }, pill(['idle', '#'], word('lesson', type)),
      el('span', { class: 'soft', dir: 'auto' }, [project, ...listOf(tags)].filter(Boolean).join(' · '))),
    el('h3', { dir: 'auto' }, String(summary ?? '')), el('p', { dir: 'auto' }, String(fix ?? '')), el('p', { class: 'soft code', dir: 'auto' }, String(evidence ?? '')));
}

function renderLessons() {
  const shown = data.lessons.filter(({ type }) => lessonType === 'all' || type === lessonType).reverse();
  byId('lessons').replaceChildren(...(shown.length ? shown.map(lessonRow) : [empty('lessons_empty')]));
}

// ---------- the whole page ----------

const PANELS = {
  flow: renderFlow,
  gate: renderGate,
  workbench: renderWorkbench,
  agents() {
    renderAgents();
    renderLessons();
  },
};

function render() {
  renderHeader();
  renderDrawer();
  PANELS[tab]();
}

function selectTab(name) {
  tab = name;
  for (const other of TABS) {
    byId(`panel-${other}`).hidden = other !== name;
    const control = byId(`tab-${other}`);
    control.setAttribute('aria-selected', String(other === name));
    control.tabIndex = other === name ? 0 : -1;
  }
  hideTooltip();
  render();
}

/** Filter buttons where exactly one is pressed. */
function buildChips(id, options, current, choose) {
  const chips = options.map(([value, label]) => button(label, { 'aria-pressed': String(value === current) }, pressed => {
    choose(value);
    chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip === pressed.currentTarget)));
    render();
  }));
  byId(id).replaceChildren(...chips);
}

function setLanguage(name) {
  language = name;
  document.documentElement.lang = name;
  document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-t]').forEach(node => { node.textContent = t(node.dataset.t); });
  document.querySelectorAll('[data-t-label]').forEach(node => node.setAttribute('aria-label', t(node.dataset.tLabel)));
  document.querySelectorAll('[data-t-placeholder]').forEach(node => node.setAttribute('placeholder', t(node.dataset.tPlaceholder)));
  const toggle = byId('language');
  toggle.textContent = t('language');
  toggle.setAttribute('aria-label', t('language_label'));
  buildChips('log-filters', [['all', t('all')], ...Object.keys(OUTCOMES).map(outcome => [outcome, t(`outcome_${outcome}`)])], logFilter, value => { logFilter = value; });
  buildChips('lesson-filters', [['all', t('all')], ...LESSON_TYPES.map(type => [type, t(`lesson_${type}`)])], lessonType, value => { lessonType = value; });
  layoutPipeline();
  render();
}

// ---------- live data and the demo ----------

let stream = null;
let demoRun = 0;
let demoWasShown = false;

const lastOf = (before, added) => [...before, ...listOf(added)].slice(-KEPT_ENTRIES);

function receive({ events, runs, lessons, stats, gateReport }) {
  data = {
    ...data, stats, gateReport, events: lastOf(data.events, events), runs: lastOf(data.runs, runs), lessons: lastOf(data.lessons, lessons),
  };
  render();
}

function connect() {
  demoRun += 1;
  connection = 'connecting';
  stream?.close();
  stream = new EventSource('/api/stream');
  stream.addEventListener('state', message => {
    const { demoMode, ...state } = JSON.parse(message.data);
    data = state;
    if (demoMode && !demoWasShown) {
      playDemo();
      return;
    }
    connection = 'live';
    render();
  });
  stream.addEventListener('update', message => receive(JSON.parse(message.data)));
  // The browser connects again by itself, and then the server sends the whole state.
  stream.addEventListener('error', () => {
    connection = 'offline';
    render();
  });
  render();
}

const wait = ms => new Promise(resolve => { setTimeout(resolve, ms); });

async function playDemo() {
  stream?.close();
  demoRun += 1;
  const thisRun = demoRun;
  demoWasShown = true;
  connection = 'demo';
  newestBar = '';
  data = { ...emptyData(), project: data.project };
  render();
  try {
    const frames = await (await fetch('/api/demo')).json();
    for (const frame of frames) {
      await wait(frame.afterMs);
      if (thisRun !== demoRun) return;
      receive(frame);
    }
  } catch (error) {
    // The server is gone. The live connection shows that, and keeps trying.
    console.error(error);
    if (thisRun === demoRun) connect();
  }
}

function moveBetweenTabs(event) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  const next = TABS.at((TABS.indexOf(tab) + (isRtl() ? -step : step)) % TABS.length);
  selectTab(next);
  byId(`tab-${next}`).focus();
}

function start() {
  buildPipeline();
  TABS.forEach(name => byId(`tab-${name}`).addEventListener('click', () => selectTab(name)));
  document.querySelector('.tabs').addEventListener('keydown', moveBetweenTabs);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
  byId('drawer-close').addEventListener('click', closeDrawer);
  byId('language').addEventListener('click', () => setLanguage(isRtl() ? 'en' : 'ar'));
  byId('demo').addEventListener('click', () => (connection === 'demo' ? connect() : playDemo()));
  byId('log-search').addEventListener('input', event => {
    logQuery = event.target.value;
    renderWorkbench();
  });
  new ResizeObserver(() => requestAnimationFrame(layoutPipeline)).observe(byId('pipeline'));
  addEventListener('resize', () => { if (tab === 'workbench') renderWorkbench(); });
  setInterval(renderHeader, 10_000);
  setLanguage(language);
  selectTab(tab);
  connect();
}

start();
