# Self-learning

The skill does not train a model. It keeps a log on disk that the next session reads. The log is `.code-hillclimb/lessons.jsonl`, one JSON object per line, and it only grows. Use `--file` for a log shared by several projects.

## What to record

- `bug_pattern`: a real, proven defect that could happen again.
- `reverted_attempt`: a change that lost, and why. It stops the next session from trying it again.
- `false_positive_phrasing`: wording that was misread, and the clearer true sentence.
- `settled_decision`: a choice the user made. Judges must not reopen it.
- `skill_combo`: a set of modes or skills that worked for a kind of task.

Record only what you verified. One lesson per fact, and evidence someone can check. Do not record guesses, scores alone, private data or keys. The script refuses common key formats, but it cannot catch every secret.

```text
node "<skill>/scripts/lessons.mjs" add --type bug_pattern --project shop --tags python,wiring --summary "A caller was missed when load_config changed" --fix "Run detect-changes and open every caller" --evidence "app/job.py:4 TypeError: missing argument env"
```

A wrong lesson stays in the log. Add a newer one that corrects it and names the old one.

## The cycle

1. **Before work:** `export-brief --audience builder`, and `search <words>` for the area you will change.
2. **When a defect is proven:** write a test that fails because of it. Fix the code. The test passes. Then relock with the reason, so the bug cannot return unseen:

   ```text
   node "<skill>/scripts/gate.mjs" lock <verify.json> <lock.json> --relock "regression test for the missed caller"
   ```

3. **When a round is decided:** record a lost attempt.
4. **Before the next council:** put `export-brief` into the new `brief.md`.

## Two limits

- **The judge's brief is frozen during a climb.** New lessons go to the builder between rounds, and to judges at the start of the next climb.
- **Judges do not get `reverted_attempt` or `skill_combo`.** Those would show a blind judge what changed. `export-brief` leaves them out unless you pass `--audience builder`.
