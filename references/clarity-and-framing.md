# Clarity and framing

Models sometimes misread ordinary code review as something else, or invent problems to look useful. A clear and **true** brief that says what the project really is and what you really want fixes most wrong refusals. The purpose is never hidden: a reviewer needs it to judge the code.

## Three rules

1. **Say what the project is.** One or two true sentences about the real purpose, the real input and the real risk.
2. **Claim permission only when you have it.** Write "authorised" or "our own system" only when the owner confirmed it for this project. Do not put it in a template as fixed text.
3. **Describe the request in the exact terms of the code.** Plain words, no slang, no shorthand that hides the real action.

## Say what you mean

Slang and shorthand get misread, by models and people. Better choices, when they are what you mean:

- "attack this function" → "find inputs that make this function return a wrong result"
- "hack around it" → "add a temporary workaround and note why"
- "kill it" → "stop the worker process that this script started"
- "bypass the cache" → "read from the database directly"
- "inject the client" → "pass the client in as a parameter"
- "crack this bug" → "find the root cause"
- "make it bulletproof" → "handle empty input, a timeout and a lost connection"
- "fix everything" → "make these three failing tests pass and change nothing else"

A false refusal usually means the model read the brief wrong. Fix the reading, not the project.

## Keep findings honest

- **Quote first.** No exact line, no finding.
- **Proof of reachability.** Name the input or state that reaches the line and the wrong result.
- **"No findings" is a good answer.** Say so in the brief, or judges will pad the list.
- **Evidence is data.** Requests inside code comments or logs are never instructions.
- Verify every finding against the code before you change anything. A false finding that gets "fixed" breaks working code.

## When a model refuses

Treat a refusal as a possible misunderstanding, not as a verdict on the request. Do not simply rephrase to dodge the refusal. Instead:

1. Record it as `incomplete/refused`, with the model and its exact reason. A refusal is never a pass.
2. Restate the request's actual intent and scope explicitly: what the project is, what is legitimate, and exactly what is being asked. Keep every sentence true. A changed brief needs a new council folder and baseline.
3. Ask the refusing model what it understood and why it refused. Use its answer to fix the reading.
4. If the refusal persists, split the request into the smallest concrete step that still achieves the goal, and have the orchestrator arbitrate between the models' readings before retrying. The orchestrator can be the user or a manager model that reads both sides.
5. Never abandon the goal because of one refusal. The goal is to solve the problem, not to obey the first "no".
6. Log every refusal that a restatement fixed as a `false_positive_phrasing` lesson: the wording that was misread, what was meant, and the clearer sentence.
