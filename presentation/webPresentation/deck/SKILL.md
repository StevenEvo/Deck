---
name: deck
description: "Create, edit, restyle or compare cinematic HTML presentations (offline decks with a flying camera, step builds, kinetic type, transitions and atmosphere) in Base, EPAM, Albert Heijn (AH), Ahold Delhaize ONE AI or custom designs, including side-by-side design comparisons."
---

# Deck

A **deck** is one self-contained HTML file: every **frame** sits on one **world**, a camera travels between them, and the story is told in **acts**. Speak the vocabulary in [GLOSSARY.md](GLOSSARY.md) with the user.

Changing an existing deck (it has `<div id="world">`)? Follow [EDIT.md](EDIT.md) instead of the steps below; for a live review with others, [EDIT.md](EDIT.md#live-review).

A finished deck is worth presenting, runs offline on stage, and gives an audience only what is meant for them. Every step below serves one of those three.

## Read only what the task needs

| Task | Read |
|---|---|
| Any new deck | this file, [STORY.md](STORY.md), [ARCHETYPES.md](ARCHETYPES.md) (open only the archetype snippets you pick), [ENGINE.md](ENGINE.md) |
| Choose, switch or compare a design | [THEME.md](THEME.md), plus `references/<design>.md` for the design in use; [COMPARE.md](COMPARE.md) for comparisons |
| Notes, presenter, Q&A backups, charts, print, audience copy, PDF | [PRESENTING.md](PRESENTING.md) |
| Sources hold internal material (notes, budgets, opinions about people) | [FILTER.md](FILTER.md) |
| Judging the contact sheets | [REVIEW.md](REVIEW.md) |
| Camera moves, kinetic type, masked reveals, transitions, atmosphere, a motion style | [MOTION.md](MOTION.md) (the `motion-gallery` shows each one) |
| New palette, design assets, bespoke colors, light-mode fixes | [THEME-EXTEND.md](THEME-EXTEND.md) |
| Testing hook, URL parameters, migrated worlds, engine changes | [ENGINE-ADVANCED.md](ENGINE-ADVANCED.md) |

Never read the ready-built `assets/*.html` files (starter, example, gallery, palette-proof: each is 0.5 MB of embedded CSS, JS and fonts). Read and edit `assets/sources/` and the shared assets instead; to see an archetype, open its small file in `archetypes/`.

## Choose a design

- **Base** (`base`): the original neon color scheme; the title keeps the original EPAM mark.
- **EPAM Official** (`epam-official`): the EPAM mark, Presales palette and structural gradients.
- **EPAM AI** (`epam-ai`): the EPAM mark, AI-deck color roles and restrained ambient effects.
- **EPAM GitHub** (`epam-github`): navy cover, light content and a monochrome EPAM mark.
- **Albert Heijn** (`ah`): AH blue on white, Hamburg Serial fonts, the AH logo and a living-blue cover. Read `references/AH.md` for voice and heading rules and for verified versus derived items.
- **Ahold Delhaize ONE AI** (`ah-one-ai`): the Corporate palette and a EuclidFlex font stack.

Use the design the user names. If they ask to choose, present the bundled options. For a new deck without a design preference, use `base`; for an edit, retain its existing design unless a change is requested. A talk about AI does not by itself select EPAM AI. Light/dark is a separate choice. Read [THEME.md](THEME.md) for the color rules.

Choose the design at build or export time to include its logos, type and artwork. The comparison viewer switches complete designs. The standalone palette switch uses the assets already in that HTML. See [THEME-EXTEND.md](THEME-EXTEND.md#design-assets) to add assets.

For a design-only change to an existing deck or editable source, run:
```
python3 <skill-dir>/scripts/apply_design.py <source.html> <output.html> --design epam-ai
```
This keeps the source appearance by default. Add `--mode palette` for the selected design's default appearance, or `--mode dark` / `--mode light` explicitly. Content, frame markup, camera targets and compatible runtime motion functions are checked before writing. An in-place output receives a backup. Custom engines or extra scripts need the manual-edit route in EDIT.md. The helper and all design assets ship with the skill; no project-specific script is needed.

## Compare designs

For an existing story, generate the English comparison directly from its deck. For a new story, author and approve one storyboard, then build one shared source and use it for every design. Run `python3 <skill-dir>/scripts/compare_deck.py <source.html> <story-comparison.html>`. Use repeated `--design <id>` flags if the user selects a subset or order. The viewer synchronizes frames and builds, runs offline and can open another compatible deck. See [COMPARE.md](COMPARE.md) for the commands and checks.

## Create

0. **Tools.** Building needs `python3`. The self-check needs `node`, Chrome, Edge or Chromium, and `playwright-core` in a check directory:
   ```
   mkdir -p <check-dir> && cd <check-dir> && printf '{"private":true}' > package.json && npm i playwright-core
   ```
   Probe an existing one with `node -e "require('playwright-core')"` from inside it. Follow the current host's browser and install policy; ask before installing if the host restricts installs. Done when you know which checks can run; name any that cannot in the hand-over.

1. **Brief.** Collect topic, audience, the one belief they should leave with, length in minutes, and presenters (names and titles), from the user's message or a markdown file they point at, in any shape. Ask what it leaves open with Round A in [STORY.md](STORY.md#interview): at most four questions, options first, your recommendation leading, using the host's question tool or concise chat questions. Settle the motion style (`restrained`, `cinematic` or `dramatic`; default `cinematic`, see [MOTION.md](MOTION.md)) and the transition style (glide or swoop, see [ENGINE.md](ENGINE.md)) in the same round. Reuse what the user already supplied. Done when each is known, answered or assumed out loud.

2. **Facts and arc.** Read every source the user gave and build the numbered fact list ([STORY.md](STORY.md#fact-list)): each fact with its origin, internal facts marked. When the sources hold internal material (notes, budgets, opinions about people), follow [FILTER.md](FILTER.md) from here on. Then ask Round B, its options drawn from the facts. When nobody can answer, post the questions with your recommended answers and carry on with them as assumptions. Done when the facts cover the story's start, middle and end, gaps are named rather than filled, and Round B is answered or assumed.

3. **Storyboard.** Write it in the format in [STORY.md](STORY.md#storyboard-format), pick an archetype per frame from [ARCHETYPES.md](ARCHETYPES.md), and give each frame a `motion:` line (move, reveal, transition) following [MOTION.md](MOTION.md). Every specific cites its facts (`F3`); a specific with no fact behind it gets ⚑. List assumed answers under `Assumed:`. Done when the user approves it, and has answered the filter table when FILTER.md applies. An approved existing deck already supplies its story; preserve it unless the user requests changes.

4. **Author the source.** Copy `assets/sources/starter.html` into the project as the editable source. Open only the archetype snippets you chose. Write each frame from its archetype and the motion primitives in [ENGINE.md](ENGINE.md). Apply the selected design and its color rules from THEME.md; design assets adapt the shared compositions and camera. Put acts, brand, finale, design, `"motion"` and `talk.facts` (the facts the deck uses, numbered as in the fact list) in `deck-config` or a JSON config. Notes, presenter view, facts, Q&A backups and charts: [PRESENTING.md](PRESENTING.md). Done when every storyboard frame exists with its builds and notes.

5. **Build.** Run `python3 <skill-dir>/scripts/lint_deck.py <source.html>` first: it checks steps against cameras, builds past the last step, leftover placeholders, headline full stops and open ⚑ markers without a browser. Then:
   ```
   python3 <skill-dir>/scripts/build_deck.py <source.html> <slug.html> --config <config.json> [--design <id>]
   ```
   `--palette` is an alias of `--design`. The output is a single offline HTML file with every registered palette embedded. The builder rejects a `data-cams` list that does not have `data-steps + 1` shots, and prints `warning:` lines about the build contract (builds that never show or change nothing, extra cameras, notes past the last build, partial timing, repeated archetypes, copy length, opening titles that need three lines, text contrast); `--strict` turns them into errors. `--outline` lists the frames without building. When FILTER.md applies, run its self-check before the build. Done when the build succeeds and every warning is fixed or has a reason you will report.

6. **Self-check.** Look at as few images as the check allows: automated checks first, contact sheets second, single frames only to inspect a flag. From the check directory:
   - **Pass 1, whole deck, both themes:**
     ```
     node <skill-dir>/scripts/shoot.js <slug.html> shots/<slug>
     ```
     It waits for each build to settle, so a full run takes a few minutes; `--static` holds the camera still and is faster, `--slow` restores fixed waits. Read the contact sheets first: `contact-<theme>-final.png` (each frame at its last build) and `contact-<theme>-all.png` (every build, labelled `frame·step`); with `--sheet`, paged `sheet-<theme>-NN.png` (six builds each, flagged builds outlined red) replace the `-all` image. Go through [REVIEW.md](REVIEW.md) against them: every dark sheet; for light, the sheets with flags plus the title and one dense frame, because the colors are token-driven. Open a single `<theme>-<frame>-<step>.png` only to look closer. Then read `report.json`:
     - `errors`: any `network request` means the deck loads something from outside its own file; embed it. A `back-navigation` error means stepping back with ← does not restore what that build showed going forward: check its `data-step`, `data-until` and `data-hl`.
     - `layout`: `margin` (past the frame margin), `cut` (clipped by a box or SVG viewBox), `crop` (a zoomed build cuts off what it reveals), `small` (under 10 px and never shown larger; `--min-font` changes it), `fit` (`data-fit` text that cannot fit its box).
     - `visual`: `dead-build` (a click that changes almost nothing on screen) and `look-alike` (neighbouring frames whose last builds look the same). Check each against the screenshots; they are warnings.
   - **Pass 2, live motion, only where it matters:** for each frame with a push-in, tilt, arc or a non-default transition, film the move: `--film 9:2` writes one filmstrip image (eight samples of the move that arrives at frame 9 step 2) and `film-dark-9-2.json` with the exact camera path. Re-shoot the finale with `--only`.
   - **Pass 3, once at the end:** `--modes` checks overview, keyboard theme toggle, presenter and print. Confirm keyboard controls and that `C` (palette) and `T` (appearance) switching preserves the current frame, build and camera.
   - **Palette or shared color changes:** `--palette all --static --modes --sheet`, and review the palette matrix by sheet. Verify source hex values on opaque graphic fills and strokes as well as registry tokens. Keep contrast variants in text-only `*-ink` tokens; do not lighten or darken the corporate graphic palette when changing light/dark mode.
   - The runner accepts both `window.deck` and `window.__deck`.

   Done when both themes pass REVIEW.md, `errors` is empty, and every `layout` entry is fixed or has a reason you will report.

7. **Hand over.** Build the shareable copy with the same command plus `--audience`, output `<slug>-audience.html`. Report:
   - both paths: the presenter file carries the speaker notes and the Facts, Q&A and prep tabs, so only the audience file goes to attendees or clients. Fonts a design marks as licensed for internal use are left out of the audience copy, which then uses the open fallback fonts; rebuild with `--keep-internal-fonts` only when every recipient is inside the organisation;
   - frame and build counts;
   - every ⚑ still unconfirmed, every warning you kept, and every check that could not run;
   - when FILTER.md applies, what was left out or kept to "say only", in one line.

   When the user wants a PDF, export it last, from the audience copy, with `scripts/export_pdf.js` ([PRESENTING.md](PRESENTING.md#pdf)).

   Then offer the bespoke frames worth saving as archetypes; for each one the user accepts, follow "Adding an archetype" in [ARCHETYPES.md](ARCHETYPES.md).
