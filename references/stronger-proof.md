# Stronger proof: hidden tests and mutation testing

A gate proves only what its tests check, and the builder can read those tests. Two optional steps cover that gap. Use them for the files where a mistake is expensive, not for every change.

## Hidden tests

Coding agents can pass the tests they see without doing the job. In [SpecBench](https://arxiv.org/abs/2605.21384), the frontier agents passed almost everything they could see and did worse on held-out tests, and the gap grew with the size of the code.

They are not the only answer. In [EvilGenie](https://arxiv.org/abs/2511.21654), a model that read the code found clear cheating well, held-out tests added little to that, and some correct solutions failed them on an edge case. So use both, a hidden test and a review by another model, and read a failure before you blame the builder.

### Set it up

1. Someone other than the builder writes the tests, from the specification alone: you, or a sub-agent that never sees the code.
2. Keep them in a folder outside the project. The folder's name must not exist in the project.

```text
somewhere-private/
  holdout/
    holdout.json      a copy of assets/holdout.example.json
    tests/
```

3. In `holdout.json`, `"root"` is `".."`, and paths start with the folder's name. Tests import the code as if the folder sat inside the project: `../../src/cart.mjs`.
4. Lock it once: `gate.mjs lock holdout/holdout.json holdout/lock.json`.

### Run it

Whoever holds the tests runs this, when the visible gate is clean:

```text
node "<skill>/scripts/gate.mjs" holdout <holdout.json> <lock.json> <project> --report <private-report.json>
```

- The gate copies the project to a temporary folder, adds the hidden files there, runs the checks and deletes the copy. The builder's folder is only read.
- It prints `passed`, `failed` or `tampered`, and nothing else. The details go to the private report, which must be outside the project.
- A copy has no `node_modules` or virtual environment. Make the installation the first check, as in the example.

### Rules

- **Never give the builder the folder's path or the private report.** Say only "passed" or "failed", and which part of the specification to read again.
- **It is a final exam, not a step to climb.** Every run tells the builder a little.
- **A test you have shown is no longer hidden.** Move it to the visible tests and write a new hidden one.

### What it does not stop

This is separation, not a sandbox. A program that runs under the same user account can read every file of that user, if it goes looking. The gate gives nobody the path and shows when a hidden file changed. For a real wall, keep the tests on another account, in a container or in CI, and block the folder in the builder's permission settings.

## Mutation testing

A mutation tool breaks the code in small ways and runs the tests each time. A change that no test notices is a hole in the tests. It is slow, because the tests run once per change, so point it at the few files that matter.

Nothing here is built in. The tools below already do it well, and both can end with an error code, so each one is an ordinary gate check. Put it in its own config, such as `.code-hillclimb/mutation.json`, and run it before a delivery instead of after every step.

### JavaScript and TypeScript: StrykerJS

StrykerJS 10 needs Node 22. Install `@stryker-mutator/core` in the project, copy `assets/mutation.example.json`, and add `stryker.config.json`:

```json
{
  "mutate": ["src/pricing.mjs"],
  "testRunner": "command",
  "commandRunner": { "command": "npm test" },
  "reporters": ["clear-text"],
  "thresholds": { "high": 90, "low": 80, "break": 80 }
}
```

`break` is the score below which the check fails. Choose it for your project: start near today's score and raise it. The `command` runner works with any test tool and runs all the tests for every change. A runner plugin for your test tool is faster. See the [configuration](https://github.com/stryker-mutator/stryker-js/blob/master/docs/configuration.md).

### Python: mutmut

mutmut 3 runs on Linux, macOS and Windows, and is slower on Windows. Name the risky files in `pyproject.toml`:

```toml
[tool.mutmut]
source_paths = ["src/"]
only_mutate = ["src/shop/pricing.py"]
```

Then use this check. Without `--exit-code`, mutmut ends with 0 even when changes survived.

```json
{ "name": "mutation", "command": ["mutmut", "run", "--exit-code"], "timeoutMs": 1800000 }
```

See the [README](https://github.com/boxed/mutmut#readme).

### Incremental and AST-guided mutation

A full mutation run on Windows is slow. Target only the functions a change touches, and generate the mutants from the AST instead of by text replacement: boundary and operator changes (`<` ↔ `<=`, `+` ↔ `-`, `and` ↔ `or`, off-by-one on a range) on the changed functions only. The run stays short enough for a gate check, and each survivor points at one missing boundary check.

A real probe on Windows, Python 3.12, `context_budget.py`:

- `mutmut` is absent by default on this machine, so no install was needed or made.
- A standalone AST check made 10 mutants across the changed functions and ran the 5 unit tests on each in **6.33s**.
- Result: **killed 2/10 = 20.0%**; the 8 survivors surfaced 8 untested boundary checks.

Use it for fast feedback while editing. For a final score, run the full tool (StrykerJS or mutmut) as its own gate check.

### Read the result

- A survivor is a question: should a test have noticed? Write the missing test, or note why the change makes no difference. Some changes never do.
- Do not add code to raise the score, and do not chase 100%.
- Every broken version really runs. Leave out code that deletes files, sends messages or touches real data.
- It starts many programs at once. If the computer is short of memory, tests can fail for no other reason. Lower `concurrency`.
