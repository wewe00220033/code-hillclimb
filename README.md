# code-hillclimb

[![Tests](https://github.com/wewe00220033/code-hillclimb/actions/workflows/tests.yml/badge.svg)](https://github.com/wewe00220033/code-hillclimb/actions/workflows/tests.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node 18+](https://img.shields.io/badge/Node-%3E%3D18-339933.svg)](package.json)

A skill for coding agents that improves code in small, proven steps. Locked checks decide first. Reviews by other models come second, and only when they are worth the cost.

It is for the project that "works in front of me but is full of problems": broken wiring, half-finished edits, wrong paths and callers nobody updated.

[اقرأ الشرح بالعربي](#بالعربي)

## Install

```text
npx skills add wewe00220033/code-hillclimb
```

Or clone it into your agent's skills folder. For Claude Code:

```text
git clone https://github.com/wewe00220033/code-hillclimb.git ~/.claude/skills/code-hillclimb
```

It needs Node 18 or newer and Git. There are no npm packages to install. To see which optional tools are ready, run this in the skill's folder:

```text
node scripts/orchestrate.mjs workbench
```

Then ask your agent:

```text
Use code-hillclimb on this project. Gate only, no model calls.
```

## Modes

- `adaptive`: picks the lightest mode that fits. This is the default.
- `gate-only`: locked checks and a caller check. No model calls.
- `guard-only`: code, test and documentation rules.
- `debate`: two models argue over the diff. 3 calls. `status` lists the lanes that can take part.
- `council-review`: one blind score from three judges. 3 calls.
- `full-climb`: the gate, then up to three blind rounds. Up to 24 calls, plus retries and swap checks.

The gate runs your real tests. If a locked test, fixture or config changed, it refuses the result.

```text
node scripts/gate.mjs lock .code-hillclimb/verify.json ../gate.lock.json
node scripts/gate.mjs verify .code-hillclimb/verify.json ../gate.lock.json
```

No config yet? `node scripts/gate.mjs init . --out .code-hillclimb/verify.json` suggests one from your Node or Python tests, and `assets/verify.windows.example.json` is a ready example for Python on Windows. Read it before you lock it.

`verify` exits with 0 for passed, 1 for failed, 2 for bad input and 3 when a locked file changed. A failed check lists the lines that say why in `failureLines`.

Add `--expect src/cart.mjs --expect-lines 20` to get a warning when a change went past the request. It compares with the last Git commit, and never changes the result.

## Stronger proof for risky files

- **Hidden tests.** An agent can fit its code to the tests it can read. `holdout` runs tests kept outside the project, in a throwaway copy, and prints only `passed`, `failed` or `tampered`. It is separation, not a sandbox.
- **Mutation testing.** StrykerJS or mutmut breaks the code on purpose and shows which breaks your tests miss. Ready examples, nothing built in.

```text
node scripts/gate.mjs lock ../private/holdout/holdout.json ../private/holdout/lock.json
node scripts/gate.mjs holdout ../private/holdout/holdout.json ../private/holdout/lock.json . --report ../private/report.json
```

How to set them up, and what they do not stop: [stronger proof](references/stronger-proof.md). What they found in one small project: [trial](references/trial-v22.md).

## Workbench

Small tools that borrow a good habit from Burp Suite: capture a real interaction, repeat it with one change, compare. They are for your own code and local endpoints, and have no exploit payloads.

- **Repeater** (`repeater.mjs`): replay a saved HTTP request or command with small changes.
- **Comparer** (`comparer.mjs`): see what changed between two outputs, with hints about regressions.
- **Matrix** (`matrix.mjs`): try ten ordinary edge cases, such as empty, Arabic, very long and malformed input.
- **Logger** (`logger.mjs`): what ran, what failed and what was slow.

```text
node scripts/repeater.mjs run create-user.json --set body.name=Mona --repeat 3
node scripts/comparer.mjs compare before.json after.json --ignore-keys durationMs,date
node scripts/matrix.mjs run create-user-matrix.json --cases empty,arabic_rtl
```

HTTP stays on your machine unless you name another host with `--allow-host`. More in the [workbench guide](references/workbench-and-burp-map.md).

## Live dashboard

Watch a climb while an agent works: every stage lights up as it runs, and a failed check shows why it failed. Arabic and English, no packages, nothing loaded from the internet.

```text
node scripts/dashboard.mjs demo
node scripts/dashboard.mjs start --dir ../my-project
```

The first command plays an invented climb. The second follows a real one. It opens on `http://127.0.0.1:4747/`, or on a free port when that one is busy.

- **Recording starts with a folder.** The scripts write to `.code-hillclimb/events.jsonl` only when the project has a `.code-hillclimb` folder. To follow a climb in a copy, set `CODE_HILLCLIMB_EVENTS` to one file for both.
- **It only watches.** No button in the page runs a command or changes a file. Any program on your machine can open the address while it runs.
- **Hidden tests stay hidden.** The page shows whether they passed, and nothing else about them.
- **Two stages need a hint.** The council shows up when it runs through `adapters.mjs`, and the last stage when you run `dashboard.mjs mark kept` or `mark reverted`.

### Windows app

The same page in its own window, with a menu to choose the project. The server starts and stops with the window.

```text
powershell -ExecutionPolicy Bypass -File packaging\build.ps1
dist\CodeHillclimb\install.cmd
```

The build needs Python 3.12 or newer, and downloads pywebview and PyInstaller into `build\venv`. The installer needs no administrator rights. It adds shortcuts to the Start menu and the desktop. Remove the app from **Installed apps** in Windows Settings. The app itself needs Node 18 or newer. The first run shows the demo, and later runs open the last project.

## Blind evidence

A blind comparison is worth little if the folder says which version is newer. `evidence.mjs` builds the folder and checks it before any judge sees it. It blocks version labels, dates, diffs, agent settings, known secret shapes and files missing from the manifest. With `--pair`, it also finds clues that only one version has, such as a file called `users_new.py` or a comment that says "now handles empty input".

```text
node scripts/evidence.mjs build ./app ../evidence-a --files src --checks ../report.json
node scripts/evidence.mjs check ../evidence-a --pair ../evidence-b
```

It finds common clues. It cannot prove that a folder is blind.

## Sub-agents

Six narrow read-only roles: wiring, boundaries, security, tests, clean code and documentation. The script picks the roles, writes a separate brief for each, and merges the replies. With `--project`, it also checks that every quoted line really exists, and marks an invented one `unverified`. Your own agent runs the sub-agents.

```text
node scripts/subagents.mjs plan --changed src/api/users.py
node scripts/subagents.mjs merge ./verdicts --project .
```

## Adapters

One safe way to run tools you already have: `rg`, `ast-grep`, `jq`, `gitleaks`, `mitmdump`, `hurl`, `code-review-graph`, `pytest`, `node --test`, the council and the debate. Apart from `node --test`, all are optional. A missing tool shows `ready: false`.

```text
node scripts/adapters.mjs list
node scripts/adapters.mjs run gitleaks -- dir .
```

More in [sub-agents and adapters](references/subagents-and-adapters.md).

The council, debate and guard modes use other skills: [design-hillclimb](https://github.com/amElnagdy/design-hillclimb), [review-skills](https://github.com/amElnagdy/review-skills), [guard-skills](https://github.com/amElnagdy/guard-skills) and [delegate-skills](https://github.com/amElnagdy/delegate-skills). The gate, the workbench and the sub-agent scripts work without them.

## Windows and Linux

- GitHub Actions runs the tests on both, with Node 22. macOS is not tested.
- **PowerShell 5.1** drops double quotes inside arguments. Use `--set body.name=Mona` instead of `--body '{"name":"Mona"}'`.
- **Windows `.cmd` files** are not run through a shell by the workbench. A simple one is replaced by the `.exe` it points to. For anything else, use the real program.
- **`sg` on Linux** is a system command that switches groups, so only the full name `ast-grep` is used there.
- **`code-review-graph` outside `PATH`:** put its full path in the `CODE_REVIEW_GRAPH` environment variable.

## Privacy and limits

- Council and debate modes send code to the model services you choose. The gate, the logs and the workbench stay on your machine, unless you pass `--allow-host` or run a check or command that uses the network itself.
- A 9 out of 10 from judges is an opinion. "Stable" means the checks in your gate passed, not that the project has no defects.
- Masking of secrets covers common shapes only. See [SECURITY.md](SECURITY.md).

## بالعربي

مهارة بتخلي الوكيل يثبت إن الكود شغال، بدل ما يقول «خلصت» وبس. معمولة للمشروع اللي «شغال قدامي بس كله مشاكل»: ربط مكسور، وتعديل ناقص، ومسارات غلط.

**التثبيت:** الأمر اللي فوق في [Install](#install).

**الأوضاع:**

- `adaptive`: يختار أخف وضع مناسب، وده الافتراضي.
- `gate-only`: اختباراتك مقفولة، ولو الوكيل عدّلها النتيجة بتترفض. من غير موديلات.
- `guard-only`: قواعد للكود والاختبارات والتوثيق.
- `debate`: موديل يراجع التعديل، وموديل تاني يحاول يثبت إن كلامه غلط.
- `council-review`: درجة من 3 حكام مايعرفوش رأي بعض.
- `full-climb`: البوابة الأول، وبعدها لحد 3 جولات تحكيم.

**اختبارات مخفية:** اختبارات بره المشروع الوكيل اللي بيكتب الكود مابيشوفهاش، وبيوصله «نجح» أو «فشل» وبس. ده فصل مش حماية كاملة.

**قوة الاختبارات:** StrykerJS أو mutmut بيكسروا الكود عن قصد في الملفات الحساسة، عشان تعرف اختباراتك بتاخد بالها ولا لأ.

**تعديل على قد المطلوب:** مفيش إصلاح من غير اختبار فاشل يثبته، وتحذير لوحده لو التعديل عدّى الملفات أو السطور المتفق عليها.

**ورشة الفحص:** تعيد أي طلب أو أمر بتغيير بسيط، وتقارن قبل وبعد، وتجرّب 10 حالات حافة. طلبات HTTP بتفضل على جهازك إلا لو سمحت بغير كده.

**لوحة حية:** `node scripts/dashboard.mjs start --dir <المشروع>` بتوريك كل خطوة الوكيل بيعملها وهي بتحصل، بالعربي والإنجليزي. بتتفرج بس ومابتغيّرش حاجة، ولازم يكون في المشروع فولدر `.code-hillclimb`. عشان تجرّبها: `node scripts/dashboard.mjs demo`.

**برنامج ويندوز:** نفس اللوحة في نافذة لوحدها، والمشروع بتختاره من القايمة. ابنيه بـ `packaging\build.ps1` وثبّته بـ `dist\CodeHillclimb\install.cmd`. محتاج Node 18 أو أحدث على الجهاز.

**أدلة عمياء:** قبل ما الحكام يشوفوا الكود، `evidence.mjs` بيفحص الفولدر ويمنع أي حاجة تكشف أنهي نسخة الأجدد.

**الوكلاء المساعدين:** 6 أدوار بتقرا بس. السكريبت يقدر يتأكد إن السطر اللي الوكيل اقتبسه موجود فعلاً في الملف.

**الأدوات:** بيشغّل الأدوات المتثبتة عندك من غير shell، واللي مش موجود بيظهر `ready: false`.

**نسخة منفصلة:** في وضع `full-climb` التجارب بتتعمل على نسخة، ومشروعك الأصلي مابيتغيرش غير بموافقتك.

قول للوكيل:

```text
استخدم code-hillclimb على المشروع ده، بوابة بس من غير موديلات
راجع المشروع لحد ما يستقر، والميزانية عادية
```

الدرجة من 10 رأي مش إثبات. كلمة «مستقر» معناها إن الفحوصات اللي في البوابة نجحت، مش إن المشروع مفيهوش أي عيب.

## Tests

```text
npm test
```

No outside network and no model calls. Two tests use the installed `council.mjs` in manual mode, and are skipped if it is missing. The tests need Node 18.17 or newer. On Windows with Node 18 or 20, run `node --test` instead, because those versions do not expand `*` there.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## Credits

Called where they are installed:

- [amElnagdy/design-hillclimb](https://github.com/amElnagdy/design-hillclimb) (MIT): the blind council script. The briefs, score anchors and keep rules here are adapted from it.
- [amElnagdy/review-skills](https://github.com/amElnagdy/review-skills) (MIT): the debate.
- [amElnagdy/guard-skills](https://github.com/amElnagdy/guard-skills) (MIT): the code, test and documentation rules.
- [amElnagdy/delegate-skills](https://github.com/amElnagdy/delegate-skills) (MIT): the way to reach other models.

Ideas only, no code copied:

- [Bil0000/Hill-Climb](https://github.com/Bil0000/Hill-Climb) (MIT): locked checks, and stopping after five steps without a gain.
- [autolab-ai/hills](https://github.com/autolab-ai/hills): the agent that writes the code must not edit what measures it.
- [karpathy/autoresearch](https://github.com/karpathy/autoresearch): the loop of change, measure, then keep or revert.
- [arXiv:2506.11022](https://arxiv.org/abs/2506.11022): why model-only rounds are limited to three.
- Burp Suite, by PortSwigger: the idea of a workbench of small tools. This project is not connected to PortSwigger.

## License

[MIT](LICENSE)
