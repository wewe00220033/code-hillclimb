# Changelog

## 2.7.0 - 2026-12-26

### Added

- `gate.mjs schema`: prints the allowed `verify.json` keys and a complete example.
- `gate.mjs prove-fix <config.json> <lock.json> --base <commit>`: runs the locked tests on the base commit in a throwaway copy and on `HEAD`; `proven` means they fail on base and pass now. Git is only read.
- `subagents.mjs pointer <brief-file>`: prints a single-line prompt and `opencode run` command that point an agent at a brief on disk, because `opencode.CMD` on Windows cuts positional arguments at the first newline.
- `evidence.mjs check` warns when the evidence folder name itself hints at a version (for example `ev_after`), and suggests neutral names such as `cand_a` and `cand_b`.
- Tests for `subagents.mjs pointer` (single-line prompt and command, bad input) and the evidence folder-name warning.

### Changed

- Refusal handling in `SKILL.md` and `references/clarity-and-framing.md`: a refusal is treated as a possible misunderstanding. Restate the intent and scope, ask the model what it understood, split the request if needed, and record a fixed refusal as a `false_positive_phrasing` lesson.
- `assets/brief-template.md` and `assets/compare-template.md`: the Evidence section now states that files listed in `manifest.json` live under the `files/` subfolder (`files/<path>`), to prevent `File not found` mistakes.
- Docs: Windows 11 and PowerShell 5.1 notes (single-line brief pointer, `git archive` + `tar`, `git diff --output`, `newline="\n"` for Python edits, `taskkill /T /F`), `gate.mjs schema` / `prove-fix`, `subagents.mjs pointer`, and `ast-grep` / `hurl` adapter examples in `references/workbench-and-burp-map.md` and `SKILL.md`.
- `references/stronger-proof.md`: new subsection on incremental and AST-guided mutation, with a Windows Python 3.12 probe on `context_budget.py`.

## 2.6.0 - 2026-12-24

### Added

- `packaging/`: a Windows desktop app, `CodeHillclimb.exe`, that shows the live dashboard in its own window. It has a build script, an installer that needs no administrator rights, and an uninstaller.
- `dashboard.mjs start --until-stdin-ends`: stops the server when the program that started it closes or crashes.
- Dashboard: the banner names the reviewer who left findings.

### Changed

- Dashboard redesigned through 4-judge blind `/design-hillclimb` (`judge-kimi`, `judge-opus`, `judge-carbon`, `judge-fable`, `noise=1`): Round 3 kept `4/4` unanimous win; Round 4 reverted honestly (`3/4` vote).
- Dashboard numbers say what they count (`Stage runs`, `Time per tool run`), and the color of an edge case shows only its time.
- Dashboard activity: a stage that has finished no longer shows its start as "Running", and commands are described in words.

### Fixed

- Dashboard: SVG pipeline arrowheads were hidden by `.wires path { fill: none; }`; scoped to `.wires > g > path` so arrowheads render with their marker colors.
- Dashboard: a long failure line was cut in the stage details, so the assertion could not be read. It now wraps, and the reason has its own line.
- Dashboard: an empty `Summary` column took a third of the run log. A summary now shows under its target.

## 2.5.0 - 2026-12-23

### Changed

- Redesigned the live dashboard through two winning blind `/design-hillclimb` rounds (`3–0` Round 1, `3–0` Round 2; note: Round 1 still reported high findings and judge noise was not measured cleanly until v2.6.0), followed by 4 targeted Playwright-verified micro-fixes:
  - Unified compact command strip combining the round status banner, 9-segment progress rail, and 5 state-tinted KPI cards (`Passed + Warnings + Failed earlier = Total runs`, clearly separated from `9/9 stages`).
  - Upgraded Bezier SVG workflow pipeline with glow halos, arrowheads, step badges (`01`–`09`), duration pills, climax decision node, active cyan selection ring while inspecting a stage, and a compact vertical timeline showing all 9 stages on `390×844` mobile.
  - Desktop drawer reflow (no longer covering the end of the pipeline), backdrop scrim on narrow screens, 2-column stat tiles, clean non-stale history (`running` start markers filtered out), and unbroken horizontal-scroll failure lines.
  - Gate & failures tab with side-by-side Verdict + Holdout status card, 3-column proportional check duration bars, and resolved earlier failure summary with highlighted `AssertionError` / `FAILED` lines.
  - Workbench with a square-root scaled latency chart (`Min`/`p50`/`Max`/`Fails` chips, inline peak labels, unambiguous `Oldest → Latest` X-axis, failure dots, RTL margin-safe Y-axis ticks), speed-graded edge-case tiles with prior-crash `↺` marker, and search/filters attached directly to the visible Run log card.
  - Balanced `3×2` Agents grid with amber warning chrome on non-zero findings, Arabic pluralization, and localized demo strings leaving real project text verbatim.
  - Bilingual unit localization (`ث` / `م.ث` in Arabic, `s` / `ms` in English) and strict RTL/LTR bidi isolation (`#25` tick clamped on mobile, `Target` column aligned in Run log).

## 2.4.0 - 2026-12-23

### Added

- `dashboard.mjs start`: a live, read-only page that shows a climb step by step, in Arabic and English. It opens only on this machine.
- `dashboard.mjs demo`: the same page with an invented climb.
- `dashboard.mjs mark kept|reverted`: records the decision about a round, so that the last stage can show it.
- An event log in `.code-hillclimb/events.jsonl`. The scripts write it only when that folder exists, or when `CODE_HILLCLIMB_EVENTS` names a file. Known secret shapes are masked, and a hidden test run leaves its status alone.

### Changed

- `evidence.mjs` leaves out the `.code-hillclimb` folder, because its notes and logs say which version is newer.
- A `holdout --report` file says `"hidden": true`, so that the dashboard shows only its status.

## 2.3.0 - 2026-12-23

### Added

- `failureLines` in the gate report: up to 10 lines that say why a check failed, even when hundreds of warnings bury them.
- `gate.mjs init`: suggests a `verify.json` from the Node or Python tests a project already has. It never replaces a file.
- `assets/verify.windows.example.json`: a gate config for Python on Windows.
- Tests for two fixes of 2.1 that had none: the exit code of an adapter that timed out, and a bad answer from `delegate-setup`.

## 2.2.0 - 2026-12-23

### Added

- `gate.mjs holdout`: runs tests that the builder never sees, in a throwaway copy, and prints only `passed`, `failed` or `tampered`.
- `gate.mjs verify --expect`: warns when a change went past the files or the number of lines in the request.
- Mutation testing as an optional gate check, with an example for StrykerJS and instructions for mutmut.
- "Keep changes small" in the skill: no fix without a failing test, no guard for a case that cannot happen, one review per change.
- A search step before a change of architecture.
- `orchestrate.mjs status` lists the read-only lanes that can take part in a debate, and the `debate` adapter accepts `--check` to prove them.
- A written [trial](references/trial-v22.md) on a small project with known defects.
- `--help` / `-h` on every script (prints the script's own header comment so docs stay in one place).
- External `verify.json` support in `gate.mjs` (a config can live outside `root` for read-only audits; tampering is still caught by `configSha256`).

### Fixed

- The `debate` adapter reported success without any review when the skills folder is a link.
- `failuresPattern` missed a summary that came before a long output, and counted 1 failure.
- `gate.mjs` now rejects unknown keys in `verify.json` and check entries instead of ignoring typos silently (for example `project`, `locked`, `cmd`, `timoutMs`).
- `evidence.mjs build` now strips ANSI color codes from `checks.json` so judges read clean text.

## 2.1.0 - 2026-12-23

### Added

- `evidence.mjs`: builds the folder that blind judges see, and blocks clues about which version is newer.
- `subagents.mjs merge --expect`: a planned reply that never came counts as a gap.
- Masking for GitLab, npm, Hugging Face, Stripe and Google keys, and for JSON web tokens.

### Fixed

- The gate could pass a check that timed out, when its program exited with 0 but left something running.
- A timed-out program could keep the scripts waiting forever, or crash them on Linux.
- Stopping a script on Linux or macOS left its running program behind.
- `subagents.mjs plan` missed the security and boundary roles for files such as `repeater.mjs`.
- `orchestrate.mjs route` did not say that a missing council is what blocks `full-climb`.
- `merge` accepted a quote found anywhere in the file. It must now be near the line it names.
- `requirements.txt`, `constraints.txt` and `CMakeLists.txt` count as code, not documentation.
- `adapters.mjs run` returns 1 when a tool times out, whatever its exit code.
- A very large timeout fired at once.
- A snapshot could wait forever on a named pipe. It now also leaves out `.gemini`, `.envrc`, `.git-credentials` and `.htpasswd`.
- `orchestrate.mjs status` no longer starts tools through a shell, and survives a bad answer from `delegate-setup`.

## 2.0.0 - 2026-12-23

First public release.

### Added

- Workbench: `repeater`, `comparer`, `matrix` and `logger`, for replaying and comparing local commands and endpoints.
- `subagents`: six read-only review roles, isolated briefs, and a merge that checks every quote.
- `adapters`: 11 installed tools started without a shell, including optional `ast-grep` and `hurl`.
- `orchestrate.mjs workbench`: one view of tools, modules and adapters.
- Masking of common secret shapes in logs and output.
- Tests on Linux and Windows with GitHub Actions.

### Changed

- `code-review-graph` is found through `CODE_REVIEW_GRAPH`, then `PATH`.

## 1.0.0 - not published

- The locked gate, isolated snapshots, the lessons log, mode routing and the blind council with a swap check.
