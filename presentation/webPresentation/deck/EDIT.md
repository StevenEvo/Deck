# Editing a deck

For changes to an existing deck: adding, removing or moving frames, reordering steps, rewording, restyling.

For a design-only change, prefer `scripts/apply_design.py source.html output.html --design <id>` (modes and checks in THEME.md). It verifies compatible motion functions, preserves frame markup, and keeps the current light/dark appearance unless `--mode` is supplied. A distinct output leaves the source untouched; in-place use creates a timestamped backup automatically. This path also retains the title sweep and blueprint color roles without a project-specific override. If the helper detects a custom/legacy engine or extra scripts, edit colors manually while retaining that engine and those scripts; do not silently rebuild them away.

1. **Back up before replacing an input.** Copy the file to `<name> - backup <yyyy-mm-dd-hhmm>.html` beside it. A new output copy leaves the original as the reference; the design helper backs up an in-place input itself.

2. **Locate.** Frame numbers the user says ("slide 9") are the HUD counter: the frame's position in `#world`, counting from 1, with Q&A backups numbered B1, B2… after them. Run `python3 <skill-dir>/scripts/build_deck.py <source.html> --outline` to list number, act, archetype, headline, builds and minutes, and confirm the frame's headline back to the user when the number could be off.

3. **Check the engine generation.** A deck whose HTML contains `<svg class="thread"` or `data-bounds` was made before the engine laid out its own furniture. For those, either:
   - **edit by hand**: also update the thread path, auras, act labels, minimap rects and viewBox, HUD act widths, `data-bounds`, frame `data-x`/`data-y` and ghost numbers whenever frames move; or
   - **migrate**: run `scripts/build_deck.py` against the original HTML with an explicit config for the acts, brand and finale. The builder retains frame markup, fixed positions, cameras and source-specific CSS, then regenerates furniture. Compare the result with the source before further edits. An explicit request to modernize or migrate the deck supplies authorization; otherwise ask before changing the engine generation.

4. **Edit.** Follow the frame contract in ENGINE.md:
   - New, moved or removed frames: move the `<section>` in the DOM. On the current engine, positions, numbering, thread, minimap and HUD follow by themselves.
   - Step changes: renumber `data-step`s from 0, keep `data-steps` equal to the highest step, and keep `data-cams` at `data-steps + 1` entries.
   - New act: add it to `deck-config.acts` (or legacy `data-acts`) and renumber `data-act` on every later frame.
   - Wording: change only what the user asked; the rest of the copy stays as written.
   - A change that brings in an internal fact (a name, a number, a quote from internal notes) needs its row answered first ([FILTER.md](FILTER.md)).

5. **Self-check** (SKILL.md step 6) on the edited frames, their neighbours, and the finale, and review them against [REVIEW.md](REVIEW.md). Run `scripts/lint_deck.py` first. While iterating, shoot only those builds in one theme, which takes seconds instead of minutes:
   ```
   node <skill-dir>/scripts/shoot.js <deck.html> shots/<slug>-edit --theme dark --static --sheet --only 8:0,9:0,9:1,9:2,10:0,13:2
   ```
   `--only` takes `frame:build` pairs; `build_deck.py --outline` gives each frame's build count. Run the full check once before handing over. Clear any new builder `warning:` lines. If an audience copy exists, rebuild it with `--audience` too. Then report what changed and the backup's path.

## Live review

When the user reviews the deck with others ("let's go through it live", "review session"), every message is a **remark** to apply unless it is plainly a question or one of the words below. Answer each in one line; the room is talking, not reading.

**Start.** Make `reviews/<yyyy-mm-dd-hhmm>.md` beside the source with the heading `# Review <date> <time>` and an empty `## Remarks` list, and a `.review/<yyyy-mm-dd-hhmm>/` folder for revisions. Ask the presenter to open the built deck and share it; a browser reload (⌘R or F5) after each change returns to the same frame and build, even after frames are inserted, because slide links follow the frame's id.

**Each remark:**

1. **Locate** it: a number the user says ("9.2" is frame 9, build 2) through `--outline`; "this slide" means the frame the presenter's URL shows, so ask for its number when unsure. Two frames fit: ask in one line, naming both.
2. **Classify** it:
   - **Tweak** (wording, a number, a label, a note): apply at once.
   - **Structural** (a frame added, removed or moved, an act changed, a build added): say what renumbers ("adds a frame after 9: 10 onwards shift by one") and wait for a yes.
   - **Not possible** in the archetypes or engine: say so at once with the options that exist, and log it as a follow-up. Keep the call moving.
   - **Touches an internal fact**: the remark answers its filter row; log the row with it.
3. **Keep a revision**: copy the source to `.review/<session>/rev-<nn>.html` before editing, so "undo" always works.
4. **Edit** the smallest change that does what was asked, update the frame's notes to match, then rebuild (and the audience copy, if one exists).
5. **Check** only the touched builds: `shoot.js … --theme dark --only <frame:build,…>` with neighbours for a moved frame. Fails: fix it or restore the revision and say which, so the shared screen never shows a broken frame.
6. **Log** it:

   ```
   - [x] 9.2 Two locks: shorter headline. Applied (rev-03).
   - [ ] 11.3 Gate: a fifth check. Follow-up: no slot for a fifth check in this archetype; options: merge two, or a scorecard frame.
   ```

   Outcomes: Applied, Confirmed and applied (structural), Refused, Follow-up, Undone. After a structural change, add one line with the renumbering.

| Said | Do |
|---|---|
| "hold" | Keep applying remarks to the source, with revisions and log lines, but do not rebuild until "build" |
| "build" | Rebuild once and check every build changed since the hold |
| "undo" | Restore the newest revision, rename it `rev-<nn>.undone.html`, rebuild, check, mark that remark Undone |
| "end the review" | The end, below |

**End.** Run the full self-check once (SKILL.md step 6) and fix what it finds. Close the log with a `## Summary`: remarks applied, refused and open follow-ups, each a line the next session can act on, plus the check result. Tell the presenter where the log is. When a later session opens on a deck that has a `reviews/` log, read the newest one first and say how many follow-ups are open.
