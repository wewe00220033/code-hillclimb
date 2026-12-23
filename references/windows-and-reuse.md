# Windows and reuse

## Windows 11 and PowerShell 5.1

- PowerShell 5.1 has no `&&`. Run one command per line, or use `; if ($?) { ... }`.
- Quote every path. Folder names often hold spaces or non-English letters.
- In `verify.json`, write a command as a list when it starts a real program (`["python", "-m", "pytest"]`). Write it as text when it needs a shell. `npm`, `npx` and other `.cmd` files need text: `"npm test"`.
- A text command runs in `cmd.exe`, not in PowerShell.
- A timed-out check is stopped with `taskkill` on the process the gate started, and its children. If that process already ended but left a server running, the gate reports a timeout and moves on. Stop that server yourself.
- Set `core.autocrlf false` in the snapshot. Otherwise Git can change line endings, and the gate will report a locked file as changed.
- A snapshot has no `node_modules` or virtual environment. Install them in the copy.
- `.env` files are left out. If a check needs settings, use test values in the copy, never the real keys.

## What is reused, and how

Nothing is copied or edited. The tools are called where they are installed.

- **design-hillclimb** (`council.mjs`): blind scoring, noise, comparison. It accepts any folder of files, so it works on code unchanged. Only the briefs are new.
- **delegate-skills**: reaches the judges in read-only mode. `council.mjs` calls it.
- **review-skills** (`debate-review --local`): the debate mode. Needs two lanes, `review-main` and `review-debate`, made with `delegate-setup`.
- **guard-skills**: `clean-code-guard`, `test-guard`, `docs-guard`.
- **code-review-graph**: finds the callers a change affects. The script looks in the `CODE_REVIEW_GRAPH` environment variable (a full path), then `PATH`.
- **gitleaks**: looks for secrets before code is sent out.

`orchestrate.mjs status` shows what is ready.

## Why not Bil0000/Hill-Climb as it is

It is the closest existing tool (MIT), and its ideas shaped this gate: locked checks, keeping only proven steps, and stopping after five flat steps. No code was copied. Two reasons not to run it here directly:

1. `climb.py` imports `fcntl` and uses `os.killpg`. Neither exists on Windows. Its own tests run on Ubuntu and macOS only.
2. It undoes a step with `git reset --hard` and `git clean -fdq` in the working folder. That deletes files Git does not track.

It still does more than this skill in some areas: several repositories at once, paired timing runs, and hidden holdout checks. On macOS, Linux or WSL it may be the better choice for speed goals.

## What the lock can and cannot do

It detects any change to the locked files and the gate config, before and after the checks run. It does not stop an agent with full access from making a new lock. So keep the lock outside the project, compare `lockSha256` in the reports with the one printed when you locked, and read the `reason` of any relock.
