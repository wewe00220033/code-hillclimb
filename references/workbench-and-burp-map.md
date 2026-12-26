# Workbench, and how it maps to Burp Suite

Burp Suite is a tool for testing web security. Its good idea for any project is a set of small tools that share one habit: capture a real interaction, repeat it with one change, and compare. The workbench applies that habit to your own code, commands and local endpoints. It is not a replacement for Burp and has no exploit payloads.

## The map

- **Logger** → `logger.mjs`. An append-only list of runs: tool, target, result and time.
- **Repeater** → `repeater.mjs`. Replays one saved request or command with small changes.
- **Comparer** → `comparer.mjs`. Shows what changed between two outputs.
- **Intruder** → `matrix.mjs`. Only the safe part: ten ordinary edge cases, one at a time, on your own machine.
- **Proxy** → the `mitmdump` adapter. Reads a saved capture. You start the capture yourself.
- **Scanner** → `subagents.mjs`. Six narrow read-only reviewers, with their quotes checked.
- **Extensions** → `adapters.mjs`. One safe way to run the tools you already have.
- **Decoder, Sequencer, Collaborator** → nothing here. This skill does not need them.

## A useful loop

1. Save the failing call as a spec, for example `.code-hillclimb/specs/create-user.json`:

```json
{ "kind": "http", "name": "create user", "method": "POST", "url": "http://127.0.0.1:3000/users", "body": { "name": "Mona" } }
```

2. Replay it before the change and keep the result. Make one change. Replay it again.
3. Compare. Time always differs, so ignore it for equality. The report still warns when a run became much slower.
4. Run the matrix on the same spec, with `{{value}}` where the input goes.
5. Turn every real break into a failing test, lock it, and go back to the gate. The workbench finds problems. Only the gate proves they are fixed.

```text
node "<skill>/scripts/repeater.mjs" run create-user.json --repeat 3 --save-log .code-hillclimb/runs.jsonl > before.json
node "<skill>/scripts/comparer.mjs" compare before.json after.json --ignore-keys durationMs,durationsMs,date
node "<skill>/scripts/matrix.mjs" run create-user-matrix.json --save-log .code-hillclimb/runs.jsonl
node "<skill>/scripts/logger.mjs" summary
```

## Gate helpers

```text
node "<skill>/scripts/gate.mjs" schema
node "<skill>/scripts/gate.mjs" prove-fix verify.json lock.json --base <commit>
node "<skill>/scripts/subagents.mjs" pointer <brief-file>
```

- `gate.mjs schema` prints the allowed `verify.json` keys and a complete example, so a config can be checked before locking.
- `gate.mjs prove-fix <config.json> <lock.json> --base <commit>` runs the locked tests on `<commit>` in a throwaway copy and on `HEAD`: `proven` means they fail on base and pass now.
- `subagents.mjs pointer <brief-file>` prints one single-line prompt and the `opencode run` command that points an agent at a brief saved on disk (needed on Windows, where `opencode.CMD` cuts arguments at the first newline).

## Adapter examples

```text
node "<skill>/scripts/adapters.mjs" run ast-grep -- run --pattern "load_config($A)" --lang python src
node "<skill>/scripts/adapters.mjs" run hurl -- --test api.hurl
```

- `ast-grep` searches by code structure, so a call is found however it is formatted. Editing options are refused; a rewrite is shown as a diff only.
- `hurl` replays HTTP requests and their checks from a plain-text `.hurl` file. Requests must name this machine or a host given with `--allow-host`.

## Things to know

- **PowerShell 5.1 drops double quotes inside arguments.** `--body '{"a":1}'` arrives as `{a:1}` and is sent as text. Use `--set body.a=1`, or put the body in the spec.
- **Only this machine by default.** `--allow-host <host>` is for a system you own or have permission to test. Redirects are reported and not followed.
- **A command can do anything its program can do**, including using the network. Read a spec from someone else before you run it, and run the matrix on a copy or a test database when the target saves data.
- **Numbers in a JSON body.** `{"age": "{{value}}"}` sends text. To send a raw value, write the body as one string, `"{\"age\": {{value}}}"`, and set the `content-type` header yourself.
- **HTTP headers cannot carry Arabic text.** `fetch` refuses it, so do not put `{{value}}` in a header for that case.
- **Negative numbers in `matrix.mjs` (`-1`).** Strict Node `parseArgs` CLIs treat `-1` as an unknown flag unless preceded by `--`. Put `"--"` before `"{{value}}"` in the command list when testing positional CLI arguments.
- **Masking covers known secret shapes only.** Logs and previews can still hold personal data. Keep `.code-hillclimb/` out of Git.
- **A saved flow is not masked.** It holds real cookies and tokens. Delete it after use.

## Other projects worth knowing

Stars, licences and last push dates come from the GitHub API on 2026-12-23. They will change, so check again before you depend on one.

**With an adapter here:**

- [ast-grep](https://github.com/ast-grep/ast-grep) (17,179 stars, MIT, pushed 2026-12-23): searches code by structure. It finds a call however it is formatted, so an agent reads fewer false matches than with plain text search.
- [Hurl](https://github.com/Orange-OpenSource/hurl) (19,474 stars, Apache-2.0, pushed 2026-12-23): HTTP requests and their checks in plain text files.
- [mitmproxy](https://github.com/mitmproxy/mitmproxy) (47,911 stars, MIT, pushed 2026-12-18): the project behind `mitmdump`.
- [gitleaks](https://github.com/gitleaks/gitleaks) (32,049 stars, MIT, pushed 2026-12-09): finds secrets in files and Git history.

**Not called by this skill:**

- [Schemathesis](https://github.com/schemathesis/schemathesis) (3,927 stars, MIT, pushed 2026-12-23): makes API tests from an OpenAPI or GraphQL schema. The natural next step after `matrix.mjs` when a project has a schema.
- [Hypothesis](https://github.com/HypothesisWorks/hypothesis) (9,446 stars, pushed 2026-12-22, see the repository for its licence): property-based testing for Python. It generates many inputs and reduces a failure to its smallest form.
- [fast-check](https://github.com/dubzzz/fast-check) (5,477 stars, MIT, pushed 2026-12-23): the same idea for JavaScript and TypeScript.
- [StrykerJS](https://github.com/stryker-mutator/stryker-js) (3,535 stars, Apache-2.0, pushed 2026-12-21): changes JavaScript or TypeScript code on purpose to see whether the tests notice.
- [mutmut](https://github.com/boxed/mutmut) (1,660 stars, BSD-3-Clause, pushed 2026-12-22): the same idea for Python.
- [Semgrep](https://github.com/semgrep/semgrep) (18,438 stars, LGPL-2.1, pushed 2026-12-23): static analysis with rules that match code structure.
- [promptfoo](https://github.com/promptfoo/promptfoo) (28,767 stars, MIT, pushed 2026-12-23): tests prompts and agents for regressions. OpenAI acquired it, and the project is still open source.
- [HTTPie](https://github.com/httpie/cli) (38,766 stars, BSD-3-Clause, last pushed 2024-12-17): a readable HTTP client for the terminal. It has had no push for two years.

## Research to read

These papers were found through [Hugging Face Papers](https://huggingface.co/papers). They point to related ideas. This skill does not implement them or repeat their results, so read a paper before you quote it.

- **LLM-as-a-Judge for Code**: how the wording of a prompt biases a judge, and whether its scores can be reproduced.
- **MergeReady-Bench**: review loops with a read-only sub-agent, to get changes closer to ready for merge.
- **Adversarial Review (AR)**: structured disagreement in small teams of sub-agents.
- **Multi-Agent Evolve (MAE)**: a proposer, a solver and a judge that work together.
- **ProjDevBench**: combines an online judge with code review by a model.
