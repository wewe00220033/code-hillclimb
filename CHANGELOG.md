# Changelog

## 2.2.0 - not released yet

### Added

- `gate.mjs holdout`: runs tests that the builder never sees, in a throwaway copy, and prints only `passed`, `failed` or `tampered`.
- `gate.mjs verify --expect`: warns when a change went past the files or the number of lines in the request.
- Mutation testing as an optional gate check, with an example for StrykerJS and instructions for mutmut.
- "Keep changes small" in the skill: no fix without a failing test, no guard for a case that cannot happen, one review per change.
- A search step before a change of architecture.
- `orchestrate.mjs status` lists the read-only lanes that can take part in a debate, and the `debate` adapter accepts `--check` to prove them.
- A written [trial](references/trial-v22.md) on a small project with known defects.

### Fixed

- The `debate` adapter reported success without any review when the skills folder is a link.
- `failuresPattern` missed a summary that came before a long output, and counted 1 failure.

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
