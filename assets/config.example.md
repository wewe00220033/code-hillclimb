# code-hillclimb config

Copy to `.code-hillclimb/config.md` in the project. The agent reads it before asking questions. No keys or tokens here.

## Project

- What it is: a Python service that sends order emails for a small shop.
- Runs on: Windows 11, Python 3.12.
- Start command: `python -m src.main`

## Preferences

- Default mode: adaptive
- Default budget: standard
- Report language: Egyptian Arabic, code and names in English
- Ask before: any model call that sends code to an outside service

## Council

- Judges: three lanes from three different makers, none from the maker of the agent that writes the code
- Swap check: on for full climbs
- Council rounds: 3 at most

## Settled decisions

- Port 8080 stays fixed. Another service depends on it.

## Files that must never change

- `docs/decisions.md`
