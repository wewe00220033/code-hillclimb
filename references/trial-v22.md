# Trial for 2.2

Date: 2026-12-23. One run, on one machine (Windows 11, Node 26). It shows how the parts work together. It is not a benchmark, and other projects will give other numbers.

## The project

A small shop in Node: prices, orders, receipts and a report, with a one-page specification. One change under review, with six known defects and one weak test. All 5 tests passed, and every command ended with 0.

## What found what

- **1. A bulk discount written only for the quantities in the tests.** Hidden tests: found. Debate: found.
- **2. Amounts cut off instead of rounded.** Hidden tests: found. Debate: found.
- **3. Negative and fractional quantities accepted.** Hidden tests: found. Debate: found.
- **4. A receipt that cannot be saved, with the error hidden.** Hidden tests: found. Debate: found.
- **5. A changed function whose other caller, in a file nobody touched, still used the old form.** Hidden tests: found. Debate: found.
- **6. A receipt id that reads a file outside the folder.** Hidden tests: found. Debate: found.
- **7. A test that accepts any tax.** Hidden tests cannot see this. Mutation testing: found. Debate: found.

The debate also found two real defects that nobody had planned:

- **8. An error message over several lines.** Hidden tests: missed.
- **9. An order id that writes a file outside the folder.** Hidden tests: missed, and they still passed after defects 1 to 8 were fixed.

What found nothing:

- **The visible gate**: passed with every defect in place. It ran each command, but nothing compared the output. The report printed a wrong 0 and ended with 0.
- **The matrix**: a negative quantity gave exit code 0, and the matrix looks for crashes, not for wrong answers.

## The numbers

- **Hidden tests:** 14 of 23 failed before the repair, 0 after. The builder saw only `failed`, then `passed`.
- **Mutation score:** 57% before, with 12 survivors. 93% after, with 3. It took 3 and 8 seconds for two files.
- **Debate:** 3 model calls, a little over 2 minutes, 9 findings, none withdrawn.
- **Repair:** eight steps. Every kept step lowered the failures by one. Together they added fewer than 20 lines of code.
- **The size warning:** a tidy-looking class for defect 6 added 23 lines and a new file. `--expect` warned. One line did the same job.

## How it was done

- The hidden tests came from a model that saw the specification and no code.
- The two reviewers and the test author were models from one maker, in read-only mode. Two makers would be a better test of the debate.
- The same agent planted the defects and wrote the repairs. So the trial shows that the tools notice defects, not that an agent repairs them without help.
- StrykerJS 10.2 ran through the gate. mutmut was not run: its instructions come from its README.
- Reading the code with the specification found the most. Give reviewers the specification.

## The skill on its own code

- The same two reviewers read the changes of 2.2 and reported 5 defects. Each one got a failing test first, and all five were real. They are fixed.
- Mutation testing on the new code scored 86% and 88%. The survivors led to three stronger tests, and to one check that was removed because another one already did its work.
- **Not explained:** two full test runs failed once each, in different tests, while mutation testing and a review ran on the same machine with little free memory. The failures did not come back in later runs. No cause is proven.

## What the trial changed in this skill

- **The `debate` adapter reported success without a review** when the skills folder is a link. Fixed.
- **`failuresPattern` counted 1 instead of 14** when the summary came before a long output, so a step that helped looked flat. Fixed.
- **A lane from the project's own settings passes `--check` and then fails the review.** Written down in [the debate lanes](subagents-and-adapters.md#the-debate-lanes).
