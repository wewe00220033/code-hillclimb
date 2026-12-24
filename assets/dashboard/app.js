// The live view of a climb. Everything that comes from the project is shown as plain text, never as HTML.

const SVG = 'http://www.w3.org/2000/svg';
const KEPT_ENTRIES = 500;
const SHOWN_ACTIVITY = 8;
const SHOWN_HISTORY = 6;
const SHOWN_LOG_ROWS = 100;
const SHOWN_BARS = 40;
const SHOWN_SPECS = 6;
const WIDE_PIPELINE = 740;
const MOBILE_PIPELINE = 640;

// ---------- words ----------

const TEXT = {
  ar: {
    language: 'EN',
    language_label: 'Switch to English',
    close: 'إغلاق',
    brand_sub: 'مراقب محلي · 127.0.0.1',
    kpis: 'أرقام سريعة',
    kpi_total: 'تشغيلات المراحل',
    kpi_passed: 'الناجح',
    kpi_warn: 'تنبيهات',
    kpi_failed: 'فشل سابق',
    kpi_speed: 'متوسط المرحلة',
    kpi_speed_sub: 'لكل تشغيل مرحلة',
    kpi_last: 'آخر تحديث',
    kpi_open_zero: '0 مفتوح الآن',
    kpi_open_some: 'مفتوح الآن',
    kpi_warn_note: 'تحتاج نظرة',
    kpi_pass_note: 'تشغيل سليم',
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
    hero_idle: 'في انتظار أول تشغيل',
    hero_idle_sub: 'أول ما الوكيل يشغّل مرحلة هتظهر هنا لحظياً',
    hero_running: 'التجربة شغالة دلوقتي',
    hero_kept: 'التعديل اتقبل بعد التحقق الكامل',
    hero_reverted: 'تم التراجع عن التعديل',
    hero_failed: 'في فشل مفتوح محتاج إصلاح',
    hero_warn: 'كل المراحل خلصت مع تنبيه محتاج نظرة',
    hero_done: 'المراحل المسجلة انتهت',
    hero_stages: 'مراحل',
    hero_open: 'فشل مفتوح',
    hero_warn_short: 'تنبيه',
    hero_review: 'راجع ملاحظات',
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
    command_build: 'تجهيز فولدر الأدلة',
    command_check: 'فحص فولدر الأدلة',
    command_plan: 'اختيار المراجعين',
    'command_build-briefs': 'كتابة تكليف كل مراجع',
    command_merge: 'جمع ردود المراجعين',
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
    why_title: 'سبب الفشل الحالي',
    why_resolved_title: 'آخر فشل سابق (اتصلّح بعد الإعادة)',
    resolved_badge: 'تم الإصلاح',
    history_title: 'المرات اللي فاتت',
    gate_empty: 'البوابة لسه ماشتغلتش. النتيجة هتظهر هنا بعد أول gate.mjs verify.',
    gate_checks: 'الفحوصات ومدتها',
    gate_failures: 'فشل',
    gate_changes: 'ملفات مقفولة اتغيّرت',
    gate_warnings: 'تنبيهات',
    gate_hidden: 'ده تقرير اختبارات مخفية، فبتظهر النتيجة بس.',
    holdout_title: 'الاختبارات المخفية',
    holdout_note: 'النتيجة بس. الأسماء والمخرجات مابتظهرش هنا عن قصد، عشان الوكيل مايفصّلش الكود عليها.',
    holdout_privacy: 'النتيجة فقط',
    filter_status: 'فلتر الحالة',
    filter_type: 'فلتر النوع',
    all: 'الكل',
    outcome_ok: 'سليم',
    outcome_warn: 'تنبيه',
    outcome_fail: 'فشل',
    search: 'دوّر في السجل',
    latency_title: 'زمن أوامر الفحص',
    latency_hint: 'كل عمود أمر واحد، على مقياس جذري',
    latency_label: 'رسم أعمدة لزمن آخر التشغيلات. نفس الأرقام في جدول السجل.',
    latency_empty: 'مفيش أزمنة تطابق الفلتر.',
    latency_dir: 'الأقدم ← الأحدث',
    stat_min: 'الأسرع',
    stat_p50: 'الوسيط',
    stat_max: 'الأبطأ',
    stat_fails: 'فشل',
    matrix_title: 'شبكة حالات الحافة',
    matrix_hint: 'آخر نتيجة وزمن لكل حالة',
    matrix_prior_fail: 'فشلت سابقاً واتصلحت',
    matrix_case: 'الحالة',
    matrix_empty: 'مفيش نتايج matrix تطابق الفلتر.',
    log_title: 'سجل أوامر الفحص',
    log_empty: 'مفيش تشغيلات تطابق الفلتر.',
    column_time: 'الوقت',
    column_tool: 'الأداة',
    column_target: 'الهدف',
    column_status: 'الحالة',
    column_ms: 'المدة',
    agent_idle: 'لسه',
    agent_planned: 'في الخطة',
    agent_briefed: 'التكليف جاهز',
    agent_skipped: 'مش مطلوب',
    agent_complete: 'خلص',
    agent_incomplete: 'ناقص',
    agent_refused: 'رفض',
    agent_missing: 'مابعتش رد',
    agent_unreadable: 'رد مش مفهوم',
    agent_needs_look: 'محتاج نظرة',
    agent_findings_zero: 'بدون ملاحظات',
    agent_findings_one: 'ملاحظة واحدة — راجعها',
    agent_findings_two: 'ملاحظتان — راجعهما',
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
    brand_sub: 'Local verifier · 127.0.0.1',
    kpis: 'Key numbers',
    kpi_total: 'Stage runs',
    kpi_passed: 'Passed',
    kpi_warn: 'Warnings',
    kpi_failed: 'Failed earlier',
    kpi_speed: 'Average stage',
    kpi_speed_sub: 'Per stage run',
    kpi_last: 'Updated',
    kpi_open_zero: '0 open now',
    kpi_open_some: 'open now',
    kpi_warn_note: 'Need a look',
    kpi_pass_note: 'Clean runs',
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
    hero_idle: 'Waiting for first run',
    hero_idle_sub: 'Stages appear here live as soon as an agent starts',
    hero_running: 'Climb in progress',
    hero_kept: 'Change kept after full verification',
    hero_reverted: 'Change reverted',
    hero_failed: 'Open failure needs a fix',
    hero_warn: 'All stages finished with a warning to review',
    hero_done: 'Recorded stages complete',
    hero_stages: 'stages',
    hero_open: 'open failure',
    hero_warn_short: 'warning',
    hero_review: 'Review the notes of',
    flow_title: 'The change, step by step',
    flow_hint: 'Select a stage to inspect details and history',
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
    command_build: 'Prepared the evidence folder',
    command_check: 'Checked the evidence folder',
    command_plan: 'Picked the reviewers',
    'command_build-briefs': 'Wrote a brief for each reviewer',
    command_merge: 'Merged the reviewers\' replies',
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
    why_title: 'Current failure details',
    why_resolved_title: 'Latest earlier failure (resolved on retry)',
    resolved_badge: 'Resolved',
    history_title: 'Earlier runs',
    gate_empty: 'The gate has not run yet. Its result shows here after the first gate.mjs verify.',
    gate_checks: 'Checks & durations',
    gate_failures: 'failures',
    gate_changes: 'Locked files that changed',
    gate_warnings: 'Warnings',
    gate_hidden: 'This report is about hidden tests, so only the result shows.',
    holdout_title: 'Hidden tests',
    holdout_note: 'The result only. Names and output are left out on purpose, so that an agent cannot fit its code to them.',
    holdout_privacy: 'Status only',
    filter_status: 'Filter by status',
    filter_type: 'Filter by type',
    all: 'All',
    outcome_ok: 'OK',
    outcome_warn: 'Warning',
    outcome_fail: 'Failed',
    search: 'Search the log',
    latency_title: 'Time per tool run',
    latency_hint: 'One bar per run, on a square-root scale',
    latency_label: 'Bar chart of how long the latest runs took. The log table has the same numbers.',
    latency_empty: 'No timed runs match the filter.',
    latency_dir: 'Oldest → Latest',
    stat_min: 'Min',
    stat_p50: 'p50',
    stat_max: 'Max',
    stat_fails: 'Fails',
    matrix_title: 'Edge cases',
    matrix_hint: 'Latest result & timing per case',
    matrix_prior_fail: 'Crashed earlier, now fixed',
    matrix_case: 'Case',
    matrix_empty: 'No matrix results match the filter.',
    log_title: 'Tool run log',
    log_empty: 'No runs match the filter.',
    column_time: 'Time',
    column_tool: 'Tool',
    column_target: 'Target',
    column_status: 'Status',
    column_ms: 'Duration',
    agent_idle: 'Not yet',
    agent_planned: 'Planned',
    agent_briefed: 'Brief ready',
    agent_skipped: 'Not needed',
    agent_complete: 'Complete',
    agent_incomplete: 'Incomplete',
    agent_refused: 'Refused',
    agent_missing: 'No reply',
    agent_unreadable: 'Unreadable reply',
    agent_needs_look: 'Needs a look',
    agent_findings_zero: 'No findings',
    agent_findings_one: '1 finding — review',
    agent_findings_two: '2 findings — review',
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

// Optional Arabic rendering for the built-in demo strings only; real project text stays verbatim.
const DEMO_AR = {
  'All three judges picked the new version': 'التلات حكّام اختاروا النسخة الجديدة',
  'A discount was applied twice when the cart was reloaded.': 'الخصم كان بيتطبق مرتين لما السلة تتعاد تحميلها.',
  'Compute the total from the items every time.': 'احسب الإجمالي من العناصر كل مرة بدل حفظه.',
  council: 'تحكيم الحكّام',
};

const DEMO_EN = {
  council: '3 judges finished',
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
const localizeDemo = text => (isRtl()
  ? (Object.hasOwn(DEMO_AR, text) ? DEMO_AR[text] : text)
  : (Object.hasOwn(DEMO_EN, text) ? DEMO_EN[text] : text));

/** Words for a value from the data. A value nobody planned for is shown as it is. */
const word = (group, value) => TEXT[language][`${group}_${value}`] ?? String(value);
const lookOf = (looks, value) => (Object.hasOwn(looks, String(value)) ? looks[value] : ['idle', '?']);

function fillIn(node, attributes, children) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== undefined && value !== null) node.setAttribute(name, value);
  }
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
  return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto', style: 'narrow' }).format(Math.min(0, Math.round(seconds / size)), unit);
}

function findingsLabel(count) {
  if (!count) return t('agent_findings_zero');
  if (count === 1) return t('agent_findings_one');
  if (count === 2) return t('agent_findings_two');
  return `${count} ${t('agent_findings')}`;
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.round((p / 100) * (sorted.length - 1))));
  return sorted[idx];
}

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

// ---------- derived counts ----------

const eventsOf = ({ stages }) => data.events.filter(event => stages.includes(event.stage));
const latestOf = stage => eventsOf(stage).at(-1) ?? { status: 'idle' };

function latestFailedGate() {
  return data.events.filter(event => event.stage === 'gate' && event.status === 'failed' && listOf(event.checks).some(c => listOf(c?.failureLines).length)).at(-1) ?? null;
}

function currentSummary() {
  const latest = PIPELINE.map(latestOf);
  const completed = latest.filter(e => e.status !== 'idle' && e.status !== 'running').length;
  const running = latest.some(e => e.status === 'running');
  const openFailed = latest.filter(e => ['failed', 'tampered', 'error', 'timeout'].includes(e.status)).length;
  const openWarn = latest.filter(e => e.status === 'warn').length;
  const { total, passed, failed } = data.stats;
  const warned = Math.max(0, total - passed - failed);
  const keep = latest.at(-1);
  return { latest, completed, running, openFailed, openWarn, total, passed, warned, failed, keep };
}

// ---------- header and hero ----------

function setNumber(id, value) {
  const node = byId(id);
  if (node.textContent === value) return;
  node.textContent = value;
  if (id !== 'kpi-last') flash(node);
}

/** Names the reviewers who left findings. A warning from anywhere else is only counted. */
function reviewHint(openWarn) {
  const names = [...agentStates()].filter(([, { findings }]) => findings > 0).map(([role]) => `\u2068${role}\u2069`);
  return names.length ? `${t('hero_review')} ${names.join(' · ')}` : `${openWarn} ${t('hero_warn_short')}`;
}

function renderHero(summary) {
  const hero = byId('hero');
  let tone = 'idle';
  let icon = '·';
  let title = t('hero_idle');
  if (summary.running) {
    tone = 'run'; icon = '▸'; title = t('hero_running');
  } else if (summary.keep?.decision === 'kept') {
    tone = 'ok'; icon = '✓'; title = t('hero_kept');
  } else if (summary.keep?.decision === 'reverted') {
    tone = 'warn'; icon = '↺'; title = t('hero_reverted');
  } else if (summary.openFailed > 0) {
    tone = 'bad'; icon = '✕'; title = t('hero_failed');
  } else if (summary.openWarn > 0) {
    tone = 'warn'; icon = '!'; title = t('hero_warn');
  } else if (summary.completed > 0) {
    tone = 'ok'; icon = '✓'; title = t('hero_done');
  }
  // The cards beside it have the counts. This line says how far the climb is, and what to do next.
  const bits = summary.total === 0
    ? t('hero_idle_sub')
    : [
      `${summary.completed}/${PIPELINE.length} ${t('hero_stages')}`,
      summary.openFailed ? `${summary.openFailed} ${t('hero_open')}` : null,
      summary.openWarn ? reviewHint(summary.openWarn) : null,
    ].filter(Boolean).join(' · ');

  const rail = el('div', { class: 'hero-rail', 'aria-hidden': 'true' },
    ...summary.latest.map(ev => el('span', { class: 'rail-seg', 'data-tone': lookOf(LOOKS, ev.status)[0] })));
  hero.dataset.tone = tone;
  hero.replaceChildren(
    el('div', { class: 'hero-main' },
      el('div', { class: 'hero-icon', 'aria-hidden': 'true' }, icon),
      el('div', { class: 'hero-copy' }, el('strong', {}, title), el('span', {}, bits))),
    rail,
  );
}

function renderHeader() {
  const summary = currentSummary();
  const { total, passed, warned, failed, openFailed } = summary;
  const { averageMs, lastAt } = data.stats;

  setNumber('kpi-total', String(total));
  setNumber('kpi-passed', String(passed));
  setNumber('kpi-warn', String(warned));
  setNumber('kpi-failed', String(failed));
  setNumber('kpi-speed', duration(averageMs));
  setNumber('kpi-last', ago(lastAt));

  byId('kpi-total-sub').textContent = total ? `${passed} + ${warned} + ${failed} = ${total}` : '—';
  byId('kpi-passed-sub').textContent = t('kpi_pass_note');
  byId('kpi-warn-sub').textContent = warned ? t('kpi_warn_note') : '0';
  // Red means that something is broken now. A failure that was fixed is only history.
  byId('kpi-failed').closest('.kpi').dataset.tone = openFailed ? 'bad' : 'idle';
  byId('kpi-failed-sub').textContent = openFailed ? `${openFailed} ${t('kpi_open_some')}` : t('kpi_open_zero');

  const bar = byId('kpi-bar');
  if (total > 0) {
    bar.replaceChildren(
      el('i', { 'data-tone': 'ok', style: `width:${(passed / total) * 100}%` }),
      el('i', { 'data-tone': 'warn', style: `width:${(warned / total) * 100}%` }),
      el('i', { 'data-tone': 'bad', style: `width:${(failed / total) * 100}%` }),
    );
  } else {
    bar.replaceChildren();
  }

  byId('project').textContent = data.project;
  const badge = byId('connection');
  badge.dataset.tone = { live: 'ok', demo: 'warn', connecting: 'run', offline: 'bad' }[connection];
  badge.toggleAttribute('data-live', ['live', 'demo'].includes(connection));
  const label = t(`connection_${connection}`);
  const words = badge.querySelector('b');
  if (words.textContent !== label) words.textContent = label;
  byId('demo').textContent = connection === 'demo' ? t('demo_stop') : t('demo_start');

  renderHero(summary);
}

// ---------- pipeline ----------

function buildWireDefs() {
  const mkGrad = (id, c1, c2) => svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: '0', y1: '0', x2: '100%', y2: '0' },
    svg('stop', { offset: '0%', 'stop-color': c1, 'stop-opacity': '0.55' }),
    svg('stop', { offset: '100%', 'stop-color': c2, 'stop-opacity': '0.95' }));
  const mkArrow = (id, color) => svg('marker', {
    id, viewBox: '0 0 10 10', refX: '7', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto-start-reverse',
  }, svg('path', { d: 'M 0 1 L 8 5 L 0 9 z', fill: color }));
  return svg('defs', {},
    mkGrad('wire-grad-done', '#059669', '#34d399'),
    mkGrad('wire-grad-run', '#0284c7', '#7dd3fc'),
    mkArrow('arrow-idle', '#64748b'),
    mkArrow('arrow-done', '#34d399'),
    mkArrow('arrow-warn', '#fbbf24'),
    mkArrow('arrow-bad', '#fb7185'),
    mkArrow('arrow-active', '#7dd3fc'));
}

function buildPipeline() {
  const wires = PIPELINE.slice(1).map(({ id }) => svg('g', { id: `wire-${id}`, 'data-wire': 'idle' },
    svg('path', { class: 'wire-glow' }),
    svg('path', { class: 'wire-base' }),
    svg('path', { class: 'wire-light', pathLength: 100 })));
  const nodes = PIPELINE.map(({ id, icon }, index) => {
    const step = String(index + 1).padStart(2, '0');
    const cls = index === PIPELINE.length - 1 ? 'node node--climax' : 'node';
    const node = button('', { class: cls, id: `node-${id}`, 'aria-expanded': 'false', 'aria-controls': 'drawer' }, () => openDrawer(id));
    node.append(
      el('span', { class: 'node-step', 'aria-hidden': 'true' }, step),
      svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: icon })),
      el('b'),
      el('span', { class: 'node-state' }),
      el('span', { class: 'node-time' }),
    );
    return node;
  });
  byId('pipeline').append(svg('svg', { class: 'wires', 'aria-hidden': 'true' }, buildWireDefs(), ...wires), ...nodes);
}

/** Wide wave on desktop, vertical compact timeline on mobile, 2-column zigzag on tablets. */
function placeStages(width) {
  if (width >= WIDE_PIPELINE) {
    const slot = width / PIPELINE.length;
    const points = PIPELINE.map((_, index) => ({ x: slot * (index + 0.5), y: index % 2 ? 168 : 64 }));
    return { mode: 'wave', points, height: 234, nodeWidth: Math.min(126, slot - 10), bend: { x: 0.55, y: 0 } };
  }
  if (width < MOBILE_PIPELINE) {
    const rowH = 51;
    return { mode: 'mobile', points: [], height: PIPELINE.length * rowH, nodeWidth: width, bend: { x: 0, y: 0.5 } };
  }
  const shift = Math.min(96, width / 2 - 84);
  const points = PIPELINE.map((_, index) => ({ x: width / 2 + (index % 2 ? shift : -shift), y: 60 + index * 114 }));
  return { mode: 'zigzag', points, height: 120 + (PIPELINE.length - 1) * 114, nodeWidth: 146, bend: { x: 0, y: 0.5 } };
}

function curve(from, to, bend) {
  const [dx, dy] = [(to.x - from.x) * bend.x, (to.y - from.y) * bend.y];
  return `M ${from.x} ${from.y} C ${from.x + dx} ${from.y + dy}, ${to.x - dx} ${to.y - dy}, ${to.x} ${to.y}`;
}

function trimLine(from, to, offset) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: to.x - (dx / len) * offset, y: to.y - (dy / len) * offset };
}

function layoutPipeline() {
  const box = byId('pipeline');
  const width = box.clientWidth;
  if (!width) return;
  const layout = placeStages(width);
  const isMobile = layout.mode === 'mobile';
  box.classList.toggle('pipeline--mobile', isMobile);
  box.style.height = `${layout.height}px`;
  box.style.setProperty('--node-width', `${layout.nodeWidth}px`);

  if (isMobile) {
    PIPELINE.forEach(({ id }, index) => {
      const node = byId(`node-${id}`);
      node.style.left = '0';
      node.style.top = `${index * 51}px`;
      if (index) {
        const x = isRtl() ? width - 22 : 22;
        const d = `M ${x} ${(index - 1) * 51 + 44} L ${x} ${index * 51 + 2}`;
        byId(`wire-${id}`).querySelectorAll('path').forEach(p => {
          p.setAttribute('d', d);
          p.removeAttribute('marker-end');
        });
      }
    });
    return;
  }

  const placed = layout.points.map(({ x, y }) => ({ x: isRtl() ? width - x : x, y }));
  PIPELINE.forEach(({ id }, index) => {
    const node = byId(`node-${id}`);
    node.style.left = `${placed[index].x}px`;
    node.style.top = `${placed[index].y}px`;
    if (!index) return;
    const end = trimLine(placed[index - 1], placed[index], 56);
    const d = curve(placed[index - 1], end, layout.bend);
    const group = byId(`wire-${id}`);
    group.querySelectorAll('path').forEach(path => path.setAttribute('d', d));
    const base = group.querySelector('.wire-base');
    base.setAttribute('marker-end', `url(#arrow-${group.dataset.wire})`);
  });
}

function wireState(before, after) {
  if (after.status === 'running') return 'active';
  if (after.status === 'failed' || after.status === 'error') return 'bad';
  if (after.status === 'warn') return 'warn';
  return before.status !== 'idle' && after.status !== 'idle' ? 'done' : 'idle';
}

function renderPipeline() {
  const latest = PIPELINE.map(latestOf);
  let done = 0;
  PIPELINE.forEach(({ id }, index) => {
    const event = latest[index];
    if (event.status !== 'idle' && event.status !== 'running') done += 1;
    const node = byId(`node-${id}`);
    node.querySelector('b').textContent = t(`stage_${id}`);
    node.querySelector('.node-state').textContent = `${lookOf(LOOKS, event.status)[1]} ${statusWords(event)}`;
    node.querySelector('.node-time').textContent = Number.isFinite(event.ms) ? duration(event.ms) : '';
    node.setAttribute('aria-expanded', String(openStage === id));
    if (node.dataset.status !== event.status) flash(node);
    node.dataset.status = event.status;
    [node.dataset.tone] = lookOf(LOOKS, event.status);
    if (index) {
      const state = wireState(latest[index - 1], event);
      const group = byId(`wire-${id}`);
      group.dataset.wire = state;
      const base = group.querySelector('.wire-base');
      if (!byId('pipeline').classList.contains('pipeline--mobile')) {
        base.setAttribute('marker-end', `url(#arrow-${state})`);
      }
    }
  });
  byId('flow-progress').textContent = `${done} / ${PIPELINE.length}`;
}

/** A start is news only until the same stage reports its end. */
function currentEvents() {
  const ended = new Set();
  return [...data.events].reverse().filter(event => {
    if (event.status === 'running') return !ended.has(event.stage);
    ended.add(event.stage);
    return true;
  });
}

function activityDetail({ note, target, command, findings, failures }) {
  const what = note ?? target ?? (command === undefined ? undefined : word('command', command));
  return [
    what === undefined ? null : localizeDemo(String(what)),
    failures > 0 ? `${t('field_failures')}: ${failures}` : null,
    findings > 0 ? `${t('field_findings')}: ${findings}` : null,
  ].filter(Boolean).join(' · ');
}

function renderActivity() {
  const events = currentEvents();
  const rows = events.slice(0, SHOWN_ACTIVITY).map(event => el('li', {},
    el('b', {}, word('stage', event.stage)),
    statusPill(event),
    el('span', { class: 'soft' }, el('bdi', {}, activityDetail(event))),
    el('time', { datetime: String(event.at), dir: 'ltr' }, clock(event.at))));
  byId('activity-count').textContent = String(events.length);
  byId('activity').replaceChildren(...(rows.length ? rows : [el('li', {}, empty('activity_empty'))]));
}

function renderFlow() {
  renderPipeline();
  renderActivity();
}

// ---------- why a check failed ----------

/** A long test name may only break after "/" or "::", so that it can still be read. */
const breakable = text => text.split(/(?<=\/|::)/).flatMap(part => [part, el('wbr')]);

/** pytest writes "FAILED where - why". The reason gets its own line, and copying gives the same text. */
function failureLine(text) {
  const [, where, why] = /^(FAILED \S+ - )(.+)$/.exec(text) ?? [];
  if (why) return el('pre', { dir: 'ltr', class: 'fail-key' }, ...breakable(where), el('strong', {}, why));
  return el('pre', { dir: 'ltr', class: /Error:|Exception|FAILED/.test(text) ? 'fail-key' : null }, ...breakable(text));
}

function failureBox(checks, resolved = false) {
  const failed = listOf(checks).filter(check => listOf(check?.failureLines).length);
  if (!failed.length) return null;
  const parts = failed.flatMap(check => [
    el('h3', { dir: 'auto' }, String(check.name)),
    ...check.failureLines.map(line => failureLine(String(line))),
  ]);
  const head = el('div', { class: 'why-head' },
    el('h2', {}, resolved ? t('why_resolved_title') : t('why_title')),
    resolved ? pill(['ok', '✓'], t('resolved_badge')) : null);
  return el('div', { class: resolved ? 'why why--resolved' : 'why' }, head, ...parts);
}

// ---------- drawer ----------

function factText(value) {
  if (!Array.isArray(value)) return localizeDemo(String(value));
  return value.every(item => typeof item === 'string') ? value.join(', ') : String(value.length);
}

function facts(event) {
  const rows = FACTS.filter(name => event[name] !== undefined && event[name] !== null).map(name => [name, factText(event[name])]);
  const all = [['at', clock(event.at)], ...(Number.isFinite(event.ms) ? [['ms', duration(event.ms)]] : []), ...rows];
  return el('dl', { class: 'facts' }, ...all.map(([name, value]) => el('div', { class: 'fact-tile' },
    el('dt', {}, t(`field_${name}`)), el('dd', {}, value))));
}

function history(events) {
  // Exclude stale 'running' start markers from past completed attempts so history never says "Running now".
  const past = events.slice(0, -1).filter(event => event.status !== 'running');
  if (!past.length) return null;
  const rows = past.slice(-SHOWN_HISTORY).reverse()
    .map(event => el('li', {}, statusPill(event), el('time', { datetime: String(event.at), dir: 'ltr' }, clock(event.at))));
  return el('div', {}, el('h3', {}, t('history_title')), el('ol', { class: 'activity' }, ...rows));
}

function renderDrawer() {
  const stage = PIPELINE.find(({ id }) => id === openStage);
  if (!stage) return;
  const events = eventsOf(stage);
  const latest = latestOf(stage);
  byId('drawer-title').textContent = t(`stage_${stage.id}`);
  const activeFail = failureBox(latest.checks, false);
  const priorFail = !activeFail && stage.id === 'gate' ? failureBox(latestFailedGate()?.checks, true) : null;
  const parts = [
    el('div', {}, statusPill(latest)),
    el('p', { class: 'soft' }, t(`about_${stage.id}`)),
    activeFail,
    priorFail,
    events.length ? facts(latest) : null,
    history(events),
  ];
  byId('drawer-body').replaceChildren(...parts.filter(Boolean));
}

function openDrawer(id) {
  openStage = id;
  renderDrawer();
  renderPipeline();
  document.body.classList.add('drawer-open');
  byId('drawer-backdrop').hidden = false;
  const drawer = byId('drawer');
  drawer.inert = false;
  drawer.classList.add('open');
  byId('drawer-close').focus();
  requestAnimationFrame(layoutPipeline);
}

function closeDrawer() {
  if (!openStage) return;
  const opener = byId(`node-${openStage}`);
  openStage = null;
  document.body.classList.remove('drawer-open');
  byId('drawer-backdrop').hidden = true;
  byId('drawer').classList.remove('open');
  opener.focus();
  byId('drawer').inert = true;
  renderPipeline();
  requestAnimationFrame(layoutPipeline);
}

// ---------- gate ----------

function checkRow(maxMs, { name, status, failures, durationMs }) {
  const pct = Number.isFinite(durationMs) && maxMs > 0 ? Math.max(8, (durationMs / maxMs) * 100) : 0;
  const [tone] = lookOf(LOOKS, status);
  return el('li', { 'data-tone': tone },
    el('div', {}, el('b', { dir: 'ltr' }, String(name)), ' ', statusPill({ status }),
      failures ? el('span', { class: 'soft' }, ` · ${failures} ${t('gate_failures')}`) : null),
    el('div', { class: 'check-track', 'aria-hidden': 'true' }, el('span', { class: 'check-fill', style: `width:${pct}%` })),
    el('span', { class: 'check-ms' }, duration(durationMs)));
}

function linesCard(title, lines) {
  if (!lines.length) return null;
  return el('div', { class: 'card' }, el('div', { class: 'card-head' }, el('h2', {}, title)),
    el('ul', {}, ...lines.map(line => el('li', { dir: 'auto' }, String(line)))));
}

function renderGate() {
  const hidden = latestOf(PIPELINE.find(({ id }) => id === 'holdout'));
  const holdout = el('div', { class: 'card holdout-card', 'data-tone': lookOf(LOOKS, hidden.status)[0] },
    el('div', { class: 'card-head' },
      el('h2', {}, t('holdout_title')),
      pill(lookOf(LOOKS, hidden.status), statusWords(hidden))),
    el('p', { class: 'soft' }, t('holdout_note')),
    el('p', { class: 'soft' }, `🔒 ${t('holdout_privacy')}`));

  if (!data.gateReport) {
    byId('gate').replaceChildren(el('div', { class: 'card' }, empty('gate_empty')), holdout);
    return;
  }

  const report = data.gateReport;
  const checks = listOf(report.checks);
  const maxMs = Math.max(1, ...checks.map(c => (Number.isFinite(c?.durationMs) ? c.durationMs : 0)));
  const verdict = el('div', { class: 'card verdict', 'data-tone': lookOf(LOOKS, report.status)[0] },
    el('div', { class: 'verdict-row' }, el('strong', {}, t('stage_gate')), statusPill(report)),
    el('div', { class: 'gate-meta' },
      el('span', {}, `${t('field_at')}: ${clock(report.at)}`),
      el('span', {}, `${t('field_checks')}: ${checks.length}`),
      report.hidden ? el('span', {}, t('gate_hidden')) : null));

  const activeFail = failureBox(checks, false);
  const priorFail = !activeFail ? failureBox(latestFailedGate()?.checks, true) : null;
  const summaryGrid = el('div', { class: 'gate-summary' }, verdict, holdout);
  const list = checks.length
    ? el('div', { class: 'card' },
      el('div', { class: 'card-head' }, el('h2', {}, t('gate_checks'))),
      el('ul', { class: 'checks' }, ...checks.map(c => checkRow(maxMs, c))))
    : null;
  const changed = Object.values(report.changes ?? {}).flatMap(listOf);

  byId('gate').replaceChildren(
    ...[activeFail, summaryGrid, list, priorFail, linesCard(t('gate_changes'), changed), linesCard(t('gate_warnings'), listOf(report.warnings))].filter(Boolean),
  );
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

function columnPath(x, y, width, height) {
  const radius = Math.min(4, width / 2, height);
  return `M ${x} ${y + height} V ${y + radius} Q ${x} ${y} ${x + radius} ${y} H ${x + width - radius} Q ${x + width} ${y} ${x + width} ${y + radius} V ${y + height} Z`;
}

function renderLatency(rows) {
  const box = byId('latency');
  const statsBox = byId('latency-stats');
  const timed = rows.filter(row => Number.isFinite(row.ms) && row.ms >= 0).slice(-SHOWN_BARS);
  byId('latency-count').textContent = String(timed.length);
  if (!timed.length) {
    statsBox.replaceChildren();
    box.replaceChildren(empty('latency_empty'));
    return;
  }
  const sorted = timed.map(r => r.ms).sort((a, b) => a - b);
  const fails = timed.filter(r => r.status === 'fail').length;
  statsBox.replaceChildren(
    el('span', { class: 'mini-stat' }, t('stat_min'), el('b', {}, duration(sorted[0]))),
    el('span', { class: 'mini-stat' }, t('stat_p50'), el('b', {}, duration(percentile(sorted, 50)))),
    el('span', { class: 'mini-stat' }, t('stat_max'), el('b', {}, duration(sorted.at(-1)))),
    el('span', { class: 'mini-stat', 'data-tone': fails ? 'bad' : 'idle' }, t('stat_fails'), el('b', {}, String(fails))),
  );

  const [width, height, axis, foot, top] = [Math.max(260, box.clientWidth), 178, 62, 24, 18];
  const limit = roundUp(Math.max(100, ...timed.map(row => row.ms)));
  const maxRoot = Math.sqrt(limit);
  // Square-root scale makes 40ms edge-case runs visually distinct beside 1.5s spikes.
  const yOf = ms => height - foot - (Math.sqrt(Math.max(0, ms)) / maxRoot) * (height - foot - top);
  const band = Math.min(28, (width - axis) / timed.length);
  const mirror = (x, size) => (isRtl() ? width - x - size : x);

  // The squares of 0, 1/4, 1/2, 3/4 and 1 are evenly spaced on this scale.
  const rawTicks = [0, 1 / 16, 1 / 4, 9 / 16, 1].map(part => Math.round(part * limit));
  const ticks = [...new Set(rawTicks)];
  const grid = ticks.flatMap((value, idx) => [
    svg('line', { class: idx === 0 ? 'axis-line' : '', x1: mirror(axis, 0), x2: mirror(width, 0), y1: yOf(value), y2: yOf(value) }),
    svg('text', { x: isRtl() ? width - 4 : axis - 10, y: yOf(value) + 4, 'text-anchor': isRtl() ? 'start' : 'end' }, duration(value)),
  ]);

  const xTicks = [];
  const lastIdx = timed.length - 1;
  const tickSet = new Set([0, Math.round(lastIdx / 3), Math.round((lastIdx * 2) / 3), lastIdx]);
  for (const i of [...tickSet].sort((a, b) => a - b)) {
    const rawCx = mirror(axis + i * band + band / 2, 0);
    const cx = Math.max(14, Math.min(width - 14, rawCx));
    xTicks.push(svg('text', { x: cx, y: height - 6, 'text-anchor': 'middle', direction: 'ltr' }, `#${i + 1}`));
  }

  const bars = timed.map((row, index) => {
    const x = mirror(axis + index * band, band);
    const barW = Math.max(4, band - 2);
    const minH = 9;
    const rawY = yOf(row.ms);
    const y = Math.min(rawY, height - foot - minH);
    const fresh = String(row.at) > newestBar ? ' fresh' : '';
    const dot = row.status === 'fail'
      ? svg('circle', { class: 'fail-dot', cx: x + 1 + barW / 2, cy: Math.max(6, y - 5), r: 2.8 })
      : null;
    const peak = row.ms >= 400
      ? svg('text', { class: 'bar-val', x: x + 1 + barW / 2, y: Math.max(11, y - (dot ? 10 : 4)), 'text-anchor': 'middle' }, duration(row.ms))
      : null;
    const group = svg('g', { 'data-tone': lookOf(OUTCOMES, row.status)[0] },
      svg('path', { class: `bar${fresh}`, d: columnPath(x + 1, y, barW, height - foot - y) }),
      dot,
      peak,
      svg('rect', { class: 'hit', x, y: 0, width: band, height: height - foot }));
    return withTooltip(group, duration(row.ms), `#${index + 1} · ${row.tool}: ${row.target}`, `${word('outcome', row.status)}, ${clock(row.at)}`);
  });
  newestBar = String(timed.at(-1).at);
  const legend = Object.entries(OUTCOMES).map(([name, [tone]]) => el('span', { 'data-tone': tone }, el('i', { 'aria-hidden': 'true' }), t(`outcome_${name}`)));
  const chart = svg('svg', { class: 'chart', viewBox: `0 0 ${width} ${height}`, height, role: 'img', 'aria-label': t('latency_label') }, ...grid, ...bars, ...xTicks);
  box.replaceChildren(chart, el('div', { class: 'legend' }, ...legend, el('span', { class: 'scale-note' }, t('latency_dir'))));
}

function renderMatrix(rows) {
  const scaleEl = byId('matrix-scale');
  const latest = new Map();
  for (const row of rows.filter(({ tool, target }) => tool === 'matrix' && String(target).includes('#'))) {
    const at = row.target.lastIndexOf('#');
    const spec = row.target.slice(0, at);
    const cases = latest.get(spec) ?? new Map();
    latest.delete(spec);
    latest.set(spec, cases.set(row.target.slice(at + 1), row));
  }
  if (!latest.size) {
    scaleEl.replaceChildren();
    byId('matrix').replaceChildren(empty('matrix_empty'));
    return;
  }
  scaleEl.replaceChildren();
  const specs = [...latest].slice(-SHOWN_SPECS);
  if (specs.length === 1) {
    const [specName, cases] = specs[0];
    const times = [...cases.values()].map(r => (Number.isFinite(r.ms) ? r.ms : 0));
    const minMs = Math.min(...times);
    const maxMs = Math.max(minMs + 1, ...times);
    const priorFails = new Set(rows.filter(r => r.tool === 'matrix' && r.status === 'fail').map(r => r.target));
    scaleEl.replaceChildren(el('bdi', {}, duration(minMs)), el('i', { 'aria-hidden': 'true' }), el('bdi', {}, duration(maxMs)));
    const tiles = [...cases.entries()].map(([name, row]) => {
      const [tone, sign] = lookOf(OUTCOMES, row.status);
      const ratio = (row.ms - minMs) / (maxMs - minMs);
      const wasFailed = row.status !== 'fail' && priorFails.has(`${specName}#${name}`);
      // The fill is the time, on the scale of the legend. Only the sign and the border say whether the case passed.
      const heat = Number.isFinite(ratio) ? Math.round(ratio * 100) : 0;
      return withTooltip(
        el('div', { class: 'case-tile', 'data-tone': tone, style: `--heat:${heat}%` },
          el('i', { class: 'case-sign', 'aria-hidden': 'true' }, sign),
          el('code', { dir: 'ltr' }, name),
          wasFailed ? el('span', { class: 'case-prior-flag', title: t('matrix_prior_fail') }, '↺') : null,
          el('span', { class: 'case-ms' }, duration(row.ms))),
        duration(row.ms), `${specName} · ${name}`, wasFailed ? t('matrix_prior_fail') : word('outcome', row.status), row.summary,
      );
    });
    byId('matrix').replaceChildren(
      el('p', { class: 'soft', style: 'margin-bottom:6px' }, el('code', { dir: 'ltr' }, specName)),
      el('div', { class: 'case-grid' }, ...tiles),
    );
    return;
  }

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
  byId('log-count').textContent = String(rows.length);
  if (!rows.length) {
    byId('log').replaceChildren(empty('log_empty'));
    return;
  }
  const columns = ['time', 'tool', 'target', 'status', 'ms'];
  const body = rows.slice(-SHOWN_LOG_ROWS).reverse().map(row => el('tr', {},
    el('td', { class: 'number', dir: 'ltr' }, clock(row.at)),
    el('td', {}, String(row.tool)),
    el('td', { class: 'wide' }, el('span', { class: 'target-chip', dir: 'ltr' }, String(row.target)),
      row.summary ? el('span', { class: 'soft target-note' }, el('bdi', {}, String(row.summary))) : null),
    el('td', {}, outcomePill(row.status)),
    el('td', { class: 'number' }, duration(row.ms))));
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
    const hasFindings = Number.isFinite(findings) && findings > 0;
    const look = hasFindings && status === 'complete' ? ['warn', '!'] : lookOf(AGENT_LOOKS, status);
    const badgeLabel = hasFindings && status === 'complete' ? t('agent_needs_look') : word('agent', status);
    return el('article', { class: 'card agent', 'data-tone': look[0] },
      el('div', { class: 'agent-top' }, el('h3', { dir: 'ltr' }, role), pill(look, badgeLabel)),
      el('p', { class: 'soft' }, t(lens)),
      Number.isFinite(findings) ? el('p', { class: 'agent-meta' }, `${hasFindings ? '!' : '·'} ${findingsLabel(findings)}`) : null);
  }));
}

function lessonRow({ type, project, tags, summary, fix, evidence }) {
  return el('article', { class: 'lesson' },
    el('div', { class: 'lesson-top' }, pill(['idle', '#'], word('lesson', type)),
      el('span', { class: 'soft', dir: 'auto' }, [project, ...listOf(tags)].filter(Boolean).join(' · '))),
    el('h3', { dir: 'auto' }, localizeDemo(String(summary ?? ''))),
    el('p', { dir: 'auto' }, localizeDemo(String(fix ?? ''))),
    evidence ? el('span', { class: 'lesson-evidence', dir: 'ltr' }, String(evidence)) : null);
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
  byId('drawer-backdrop').addEventListener('click', closeDrawer);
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
