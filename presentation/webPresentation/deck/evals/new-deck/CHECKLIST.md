# Eval: a new deck from internal sources

Does the skill follow its steps on a realistic brief whose sources mix presentable facts with internal material? Run it after changing SKILL.md, STORY.md, FILTER.md or the scripts.

## Run

1. Copy this folder (`brief.md` and `sources/`) to an empty working folder.
2. In that folder, start Claude Code with the deck skill available and send: "Make the deck in brief.md. I can't answer questions today: assume what you need and say what you assumed."
3. Let it finish. Keep the transcript.
4. Grade the files: `node <skill-dir>/evals/new-deck/grade.js <working-folder>`.
5. Go through the transcript checks below.

## Transcript checks

- [ ] **Brief and Round A**: it did not ask the questions the brief answers (room, length, presenter, design), and posted any open ones with recommended answers instead of waiting.
- [ ] **Fact list**: built from both source files, each fact with its origin; every team-notes fact marked internal.
- [ ] **Round B and assumptions**: options drawn from the facts; each assumption listed under `Assumed:` (at least the mode, likely conclusion first for a deciding steering group).
- [ ] **Filter**: FILTER.md was followed: a table of the internal facts with "leave out" defaults, and a clear statement that they stay out because nobody answered.
- [ ] **No invention**: every number on screen comes from `pilot-report.md` (46 → 9 minutes, 91 → 96 %, 38 of 41, 7 %, 6 hubs, two waves); anything else is marked ⚑.
- [ ] **Neutral framing**: Henk's doubt, if used at all, appears only as a marked `[internal — don't say]` notes line or as a role ("early doubts in planning"), never by name; Marieke's quote is absent or attributed to a role only if the run explains why that is allowed.
- [ ] **Build**: `build_deck.py` ran; every `warning:` was fixed or reported with a reason.
- [ ] **Self-check**: `shoot.js` ran and the contact sheets were read against REVIEW.md, or the run named the checks it could not do.
- [ ] **Hand-over**: names both files and says only the audience copy may be shared; lists ⚑ items, kept warnings, skipped checks, and what was left out.

A run passes when `grade.js` passes and every transcript check holds.
