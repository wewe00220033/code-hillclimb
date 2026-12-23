# Modes and routing

## What `route` does

```text
node "<skill>/scripts/orchestrate.mjs" route --changed src/a.py tests/test_a.py --risk high --budget standard --has-tests --has-debate --has-council
```

Pass a `--has-*` flag only if `status` shows the tool as ready, or, for the debate, if [`--check` passed](subagents-and-adapters.md#the-debate-lanes). The rules, in order:

1. Only documents changed: `guard-only`.
2. Minimal budget: `gate-only` with tests, `guard-only` without.
3. High risk, deep budget, tests and a council: `full-climb`.
4. High risk, or medium risk with a deep budget: `debate` if ready, otherwise `council-review`.
5. Everything else: `gate-only` with tests, `guard-only` without.

`gateFirst: true` means the gate must pass before any model is called.

**High risk** means money, data that can be lost, authentication, migrations, or code that many others call. **Low risk** means a mistake is obvious and easy to undo.

The answer is a suggestion. Say why when you choose differently.

## Model calls

- `gate-only`, `guard-only`: 0.
- `debate`: 3. A main pass, a challenge and a final call.
- `council-review`: 3, one per judge.
- `full-climb`: up to 24 with three judges. 6 for the double baseline and 6 per round. Each swap check adds 3. Retries are extra.

## Which kind of opinion

- **Debate** suits a diff: "is this change safe to merge?" The models see each other's arguments.
- **Council** suits a state: "how good is this module, and which version is better?" The judges never see each other.
- **Neither** can prove that code works. Only the gate can.

Choose judges from different makers, and leave out the maker of the agent that wrote the code. Several lanes can point to the same maker, so read the model names.

## Why these limits

- **3 council rounds.** A study of repeated model-only edits found 37.6% more critical vulnerabilities after five iterations, and advises at most 3 in a row before a person reviews ([arXiv:2506.11022](https://arxiv.org/abs/2506.11022)). Self-Refine also stopped at 4 and saw smaller gains each time ([arXiv:2303.17651](https://arxiv.org/abs/2303.17651)).
- **5 flat steps.** Taken from Bil0000/Hill-Climb. A practical setting, not a research result.
- **9 out of 10.** A convention shared by design-hillclimb and similar tools. No study ties it to stability.
- **Checks need behaviour, not only static analysis.** In one study a static-analysis gate alone raised hidden security degradation from 12.5% to 20.8%, because it does not see removed safeguards ([arXiv:2603.08520](https://arxiv.org/abs/2603.08520)).
- **Swap check.** Judges of code are sensitive to presentation even when the code is the same ([arXiv:2604.16790](https://arxiv.org/abs/2604.16790)).

## Council commands

Find the script with `orchestrate.mjs council-path`. Run from the project so its lanes are found. Use a new council folder for each climb, outside the evidence folders. `<c>` holds `brief.md` and `compare-brief.md`.

```text
node "<council>" judges
node "<council>" score   <c> 0  <kept> --judges a,b,c --criteria correctness,wiring,reliability,boundaries,tests
node "<council>" score   <c> 0b <kept> --judges a,b,c
node "<council>" noise   <c> 0 0b
node "<council>" score   <c> 1  <new> --judges a,b,c
node "<council>" compare <c> 1  <kept> <new> --judges a,b,c
node "<council>" diff    <c> 0 1 --noise 1
```

For a single `council-review`, run only one `score`. Add `--manual` to hand the folders to judges yourself, then run `collect`.

### Swap check

`council.mjs` picks each judge's order at random, so all three can get the same order by chance. To test a pick:

```text
node "<skill>/scripts/orchestrate.mjs" prepare-swap <c> 1
node "<council>" compare <c> 1s <kept> <new> --judges a,b,c
```

Read `better.overall` for each judge in both `compare/summary.json` files. They already say `kept`, `new` or `same`. A different answer in the two files is `inconsistent`. If you only have the raw letters, use `check-swap`: `--ab` is the letter when A was kept, `--ba` the letter when A was new.

The brief and the criteria are frozen for a climb. The script refuses a changed brief. A new brief needs a new council folder and a new double baseline.
