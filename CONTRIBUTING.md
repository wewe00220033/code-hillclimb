# Contributing

Small, proven changes are welcome. For a new feature, open an issue first.

1. Write a test that fails without your change.
2. Run `npm test`. All tests must pass on Linux and Windows. GitHub Actions checks both.
3. Add a line to `CHANGELOG.md`.

## Rules

- **No dependencies.** Node 18 or newer and its built-in modules only.
- **No network and no model calls in tests.** Start a server on `127.0.0.1` with port `0` if you need one.
- **Works everywhere.** Do not assume a tool is installed, a path separator or a home folder. Skip a test, with a reason, when it needs one system.
- **No secrets and no personal paths.** Not in code, tests, examples or screenshots. Run `gitleaks dir . --redact` before you push. Test tokens must be obviously fake and built in code, such as `` `ghp_${'a'.repeat(30)}` ``.
- **Reuse first.** Call an installed tool through an adapter instead of copying it.
- **No fix without proof.** A review comment needs a failing test before it changes code.
- **Safe by default.** Anything that reaches another host, edits files or calls a model needs an explicit flag.

## Style

Follow [clean-code-guard](https://github.com/amElnagdy/guard-skills): short functions, true names, no dead code, no hidden errors. Throw `CliError` for a mistake the user can fix, and let real bugs keep their stack trace. Comments say why, not what.
