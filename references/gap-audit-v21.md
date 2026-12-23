# Gap audit for 2.1

Date: 2026-12-23.

Later: hidden tests were added in 2.2, with a live search. See [stronger proof](stronger-proof.md) and the [trial](trial-v22.md).

**This audit had no live search.** Web search, the browser and command-line requests were all closed in the session that wrote it. It rests on a line-by-line read of this skill's own scripts, and on sources opened earlier, during the research for 1.0 and 2.0. Nothing here says that a source has no better idea. It says what was checked.

## Sources

- **GitHub:** not searched for this audit. The project numbers in the [workbench guide](workbench-and-burp-map.md#other-projects-worth-knowing) come from the GitHub API on the same date.
- **Hacker News:** one thread, opened during the earlier research. A common complaint there is that agent review is complicated and burns tokens ([thread](https://news.ycombinator.com/item?id=48090276)).
- **Hugging Face:** two papers about coding agents that game their tests, found earlier through its API: [SpecBench](https://huggingface.co/papers/2605.21384) and [EvilGenie](https://huggingface.co/papers/2511.21654).
- **arXiv:** judges of code react to surface features such as names and comments ([2505.16222](https://arxiv.org/abs/2505.16222), [2604.16790](https://arxiv.org/abs/2604.16790)).
- **Reddit:** refused access earlier (403). Not checked.
- **X, Telegram, Discord:** need a login. Not checked.
- **GitLab:** not checked.

## The gap we closed

The blind council depends on a folder that someone fills by hand. One label, date or "now handles empty input" comment tells every judge which version is newer, and the vote means little. The arXiv papers above are why comments matter. `evidence.mjs` builds that folder and blocks the common clues.

## Compared with design-hillclimb

- **We rely on it.** The council script is theirs. For interfaces and screenshots, use design-hillclimb.
- **What we add for code:** a locked gate that runs before any opinion, a check for position bias, a check that the evidence is blind, local debugging tools, and reviewers whose quotes are checked.
- **What is not proven:** no benchmark shows that this skill gives better results. The claim is about what it checks, not about scores.

## What we chose not to add

- **Hidden tests that the builder never sees.** This is the best next candidate, because an agent can fit its code to the tests it can read. It needs its own design: where the tests live, and who runs them. Not rushed into this version.
- **Property-based and mutation testing.** Schemathesis, Hypothesis, fast-check, StrykerJS and mutmut already do this well. Put one in `verify.json` as a normal check.
- **Semgrep and promptfoo adapters.** Nothing in this skill needs them. A gate check can run either one.
- **A dashboard, a server or a database.** The logs are plain text files. More parts mean more to break.
- **Starting sub-agents from a script.** Each host does this in its own way and changes often. The scripts prepare and merge, and the host runs.
- **Automatic fixes from findings.** A finding is a lead. A false one that gets "fixed" breaks working code.
