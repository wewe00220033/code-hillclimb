# Security

## Report a problem

Use **Security → Report a vulnerability** on the [GitHub repository](https://github.com/wewe00220033/code-hillclimb/security). That report is private. If the button is missing, open an issue that only asks for a private contact. Issues are public, so leave the details out.

Only the latest version gets fixes.

## Intended use

This is a tool for finding and fixing defects in your own code. Use it on systems you own or have permission to test. It has no exploit payloads: the matrix sends ordinary edge cases such as empty text, Arabic text and large numbers.

## What protects you

- **This machine only.** `repeater`, `matrix` and the `hurl` adapter refuse any host except `localhost`, `127.0.0.1` and `::1`, unless you name it with `--allow-host`. The repeater and the matrix do not follow redirects.
- **No shell.** The workbench starts programs from a list of arguments. The gate is the one exception: a check written as text runs in a shell, because you wrote it.
- **Consent before models.** The `council` and `debate` adapters need `--allow-model-calls` to send code out.
- **A dashboard that only watches.** It listens on `127.0.0.1`, refuses other host names, answers only `GET`, and has no address that runs a command or changes a file. It has no password, so any program on your machine can read it while it runs.
- **A Windows app with the same limits.** It shows that same page, and gives it no access to your files or to Windows. It keeps the path of the last project in `%LOCALAPPDATA%\CodeHillclimb`, and uninstalling removes that folder. The build is not signed, so Windows can warn about it.
- **Your files.** Snapshots are written only to a new or empty folder, and leave out `.env` files, keys and agent settings.

## What does not protect you

- **A command can do anything its program can do**, including using the network. Read a spec, a `verify.json` or a Hurl file from someone else before you run it.
- **Masking is a safety net, not a scanner.** It knows a few common shapes: authorization and cookie headers, private keys, and some token formats. It misses others, and it does not look for personal data. Run [gitleaks](https://github.com/gitleaks/gitleaks) before you share or publish anything.
- **Captured traffic is not masked.** A `.flow` file holds real cookies and tokens.
- **Hidden tests are apart, not locked away.** `gate.mjs holdout` never tells the project or the tested program where they are. A program under the same user account can still find and read them if it searches the disk.
- **The lock shows changes, it does not prevent them.** An agent with full access can write a new lock. Keep the lock file outside the project.
