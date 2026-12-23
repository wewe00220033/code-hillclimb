# Sub-agents and adapters

## Sub-agents

`subagents.mjs` prepares and merges the work. It never starts a model. The agent you are talking to does that, with its own tools.

1. **Plan.** `plan --changed <files...>` picks the roles. Documentation alone needs one role. API and back-end files, and names that suggest network calls, started programs, outside input or secrets, always get wiring, boundary, security and test reviewers. The choice looks at names only, so add a role yourself when a harmless name hides risky code.
2. **Agree on the cost.** Each role is one agent run. Ask before you send code to an outside model, and run `gitleaks` first.
3. **Write the briefs.**

```text
node "<skill>/scripts/subagents.mjs" build-briefs <new-folder> --project-desc "A small shop API used by our own site." --scope "src/api and its callers" --roles wiring-auditor,test-auditor --lessons .code-hillclimb/lessons.jsonl
```

4. **Run them in parallel.** Give each agent its own brief and nothing from the others. They only read, so they cannot get in each other's way.
5. **Save the replies.** One JSON reply per file, named after the role: `verdicts/wiring-auditor.json`. Save a refusal or an empty reply too.
6. **Merge.** `merge verdicts --project <the folder they read> --expect <the roles you planned>`. Without `--expect`, a reply that never came goes unnoticed.

### Where to run them

- **Claude Code:** one sub-agent per brief, started in the same message so they run together. `Explore` is a read-only agent type.
- **OpenCode:** one sub-agent per brief. Use an agent whose edit permission is denied.
- **Antigravity:** one agent or conversation per brief. If it has no read-only setting, give it a `gate.mjs snapshot` copy.
- **Another maker's model:** `delegate-skills` in its read-only mode, with the brief as the task.

Agent features change between versions. If you are not sure that an agent is read-only, give it a snapshot.

### Reading the merge

- `consensus`: two or more agents pointed at the same line. Read their titles, because they may mean different defects. Agents that use the same model can share the same mistake.
- `single-agent`: one agent found it. It can still be right. Narrow roles are meant to find different things.
- `quote-found`: `--project` was given and the quote is in that file, within a few lines of the place it names. This proves the line exists, not that it is a defect.
- `quoted`: there is a quote, but nobody checked it.
- `unverified`: no file and line, no quote, or a quote that is not there or is far from its line. Check it by hand or drop it. Never "fix" it directly.
- `complete: false`: a reply was refused, incomplete, unreadable or missing. The review has a gap, so say so in the report.

Open the code for every finding before you change anything. Then turn it into a failing test for the gate.

## Adapters

```text
node "<skill>/scripts/adapters.mjs" list
node "<skill>/scripts/adapters.mjs" describe gitleaks
node "<skill>/scripts/adapters.mjs" run gitleaks -- dir ./evidence
```

What an adapter adds to the plain tool:

- It finds the tool on `PATH`. For `code-review-graph` and `mitmdump`, the `CODE_REVIEW_GRAPH` and `MITMDUMP` environment variables can hold a full path instead.
- It starts the tool without a shell, so an argument cannot become a command.
- It masks known secret shapes in the output.
- It refuses options that break the tool's purpose here: `gitleaks` without redaction, `rg --pre`, `ast-grep` options that edit files, a `mitmdump` server, `code-review-graph` commands other than build and detect-changes, and a debate on a real pull request.
- It starts the real file behind a linked skills folder. `debate-review` started through a link does nothing and still ends with 0 ([issue 16](https://github.com/amElnagdy/review-skills/issues/16)).
- `council score`, `council compare` and `debate` need `--allow-model-calls`, because they send code out. Add it only after the user agrees.
- `hurl` checks the address of every request in the file first. Write the host and port in plain text. Another host needs `--allow-host <host>` before the `--`.

`ast-grep` and `hurl` are optional and show `ready: false` when they are missing. On Linux, only the full name `ast-grep` is used, because `sg` is a system command there.

**Windows `.cmd` files.** Windows runs them only through `cmd.exe`, where an argument can turn into a command. A `.cmd` that only forwards to one `.exe` is replaced by that `.exe`. Anything else shows `ready: false`, which is common for tools installed with npm. Install a build that has an `.exe`, or set the variable above for the two tools that have one. In a repeater spec, use the real program instead of `npm` or `npx`.

## The debate lanes

A lane is a name for one model and its settings, kept by `delegate-setup`. The debate has two seats, and the usual lanes are `review-main` and `review-debate`. You do not have to create them:

1. `orchestrate.mjs status` shows `ready: true` when both exist. Otherwise it lists your own read-only lanes.
2. Let the user choose two, from different makers if possible. Both must be global lanes. The review works in a copy of the project, where a lane from the project's own `.delegate` folder does not exist. `--check` does not notice that.
3. Prove them once on each machine. This sends one line to each model and no code:

```text
node "<skill>/scripts/adapters.mjs" run debate --allow-model-calls -- --check --main-lane <a> --debate-lane <b>
```

4. If both say `ok`, run the review and pass `--has-debate` to `route`:

```text
node "<skill>/scripts/adapters.mjs" run debate --allow-model-calls -- --local --base main --spec SPEC.md --main-lane <a> --debate-lane <b>
```

`status` reads names only, so a lane it lists can still fail `--check`. On 2026-12-23, lanes that use OpenCode 2 failed, because `debate-review` passes an option that OpenCode 2 removed ([issue 22](https://github.com/amElnagdy/review-skills/issues/22)). Until that is fixed, use lanes of another program.

Give the debate the specification with `--spec`. Without it, `--local` reviews the code only against itself.
