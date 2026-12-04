# How Kiro was used

Haunted Ledger was built spec-first, using Kiro CLI.

1. **Spec**: `.kiro/specs/haunted-ledger/requirements.md` (functional and non-functional requirements), `design.md` (architecture and the soul/ledger data model) and `tasks.md` (67 checklist items). All 67 tasks are checked off in the file.
2. **Steering**: `.kiro/steering/design.md` holds the design rules (atmosphere over efficiency, function through theme, accessibility, reduced motion). The code and copy follow it.
3. **Build**: Kiro CLI ran headless (`kiro-cli chat --no-interactive`) against the spec and steering to produce `index.html`, `style.css` and `app.js`.
4. **Hook**: `.kiro/hooks/e2e-on-change.kiro.hook` asks the Kiro agent to run the browser E2E test whenever the app files change.
5. **Verify**: `tests/e2e.py` drives the live app in a real browser (add, overdue sort and flag, persistence, banish, audio toggle, keyboard). `tests/record_demo.py` records the demo video from the same live app.

What the spec did for the result: the overdue sort order, the banishment-then-remove behaviour and the accessibility requirements in the spec are the things `tests/e2e.py` checks, so the spec and the test stay in step.

Not claimed: the design is a single-page app with no backend and no sync. Tasks live in the browser's localStorage only.

## v2: The Coven
Written spec-first in `.kiro/specs/the-coven/` (requirements, design, tasks). Kiro CLI ran headless against that spec in two passes: tasks 1-6 (ledger API, agents, task bus, agent card), then tasks 7-10 (signing, send and receive dialogs, accessibility). The E2E test `tests/e2e_coven.py` caught two real bugs (haunted-by tag was stored but not shown; summon enabled on an empty ledger), which were fixed by hand. The hook in `.kiro/hooks/` reruns E2E on change.

## v3: Blood Pacts
Spec first in `.kiro/specs/blood-pacts/` (requirements R1-R12, design, tasks). Kiro CLI implemented tasks 1-7 in two headless passes. I wrote `tests/e2e_pacts.py` (owner, witness with a shifted clock, and a stranger) and fixed one gap it found: the Banshee did not log broken pacts in the Seance log.

## v4: Stakes
Spec in `.kiro/specs/stakes/` (R1-R9). Kiro CLI built it in four headless passes. `tests/e2e_stakes.py` found two bugs I fixed by hand: the shame post quoted the forfeit instead of the task, and rows re-rendered without the haunt level.

## Run Pact
Spec in `.kiro/specs/run-pact/` (R1-R9), written before the code. `tests/e2e_run.py` covers seal, guard, caught, escape, witness line, the simulate hook and the missed-deadline penalties.
