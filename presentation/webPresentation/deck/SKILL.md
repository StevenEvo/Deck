---
name: deck
description: "Create, edit, restyle or compare cinematic HTML presentations (offline decks with a flying camera, step builds, kinetic type, transitions and atmosphere) in Base, EPAM, Albert Heijn (AH), Ahold Delhaize ONE AI or custom designs, including side-by-side design comparisons."
---

# Deck

A **deck** is one self-contained HTML file: every **frame** sits on one **world**, a camera travels between them, and the story is told in **acts**. Speak the vocabulary in [GLOSSARY.md](GLOSSARY.md) with the user.

Changing an existing deck (it has `<div id="world">`)? Follow [EDIT.md](EDIT.md) instead of the steps below.

## Read only what the task needs

| Task | Read |
|---|---|
| Any new deck | this file, [STORY.md](STORY.md), [ARCHETYPES.md](ARCHETYPES.md) (open only the archetype snippets you pick), [ENGINE.md](ENGINE.md) |
| Choose, switch or compare a design | [THEME.md](THEME.md), plus `references/<design>.md` for the design in use; [COMPARE.md](COMPARE.md) for comparisons |
| Notes, presenter, Q&A backups, charts, print | [PRESENTING.md](PRESENTING.md) |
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

1. **Brief and interview.** Collect topic, audience, the one belief they should leave with, length in minutes, presenters (names and titles) and the motion style (`restrained`, `cinematic` or `dramatic`; default `cinematic`, see [MOTION.md](MOTION.md)) from the user's message or a markdown file they point at, in any shape. Then ask everything the brief leaves open in one round, using the host's question tool or concise chat questions: draw from [STORY.md](STORY.md) and settle the transition style (glide or swoop, see [ENGINE.md](ENGINE.md)). Reuse what the user already supplied. Done when each is known or the user has said to skip it.

2. **Storyboard.** Write it in the format in [STORY.md](STORY.md), pick an archetype per frame from [ARCHETYPES.md](ARCHETYPES.md), give each frame a `motion:` line (move, reveal, transition) following [MOTION.md](MOTION.md), and mark every specific you invented (numbers, product names, examples, quotes) with ⚑. For a new story, agree on the storyboard before building. An approved existing deck already supplies its story; preserve it unless the user requests changes.

3. **Build.** Copy `assets/sources/starter.html` into the project as the editable source. Open only the archetype snippets you chose. Adapt the archetypes and motion primitives in [ENGINE.md](ENGINE.md). Apply the selected design and its color rules from THEME.md. Design assets adapt the shared compositions and camera. Keep the existing story and motion when applying a brand. Supply `deck-config` or a JSON config (including `"motion"`), then run `python3 <skill-dir>/scripts/build_deck.py <source.html> <slug.html> --config <config.json> [--design <id>]` (`--palette` is an alias). The generated output is a single offline HTML file with every registered palette embedded. Run `python3 <skill-dir>/scripts/lint_deck.py <source.html>` before each build: it checks steps against cameras, builds past the last step, leftover placeholders, headline full stops and open ⚑ markers without a browser. The builder itself rejects a `data-cams` list that does not have `data-steps + 1` shots. For notes, presenter mode, facts, charts and print, read [PRESENTING.md](PRESENTING.md).

4. **Self-check.** Look at as few images as the check allows: automated checks first, contact sheets second, single frames only to inspect a flag.
   - Requires `playwright-core` and Chrome/Edge/Chromium. Use an existing installation, or `mkdir /tmp/deck-check && cd /tmp/deck-check && npm i playwright-core` and run the script from there. Follow the current host's browser policy; report unavailable checks honestly.
   - **Pass 1, whole deck, both themes:**
     ```
     node <skill-dir>/scripts/shoot.js <deck.html> shots/<slug> --static --sheet
     ```
     It prints console errors, layout warnings and the contact sheets (`sheet-<theme>-NN.png`: six steps each, labelled `frame:step`, flagged steps outlined red). Fix errors and warnings first. Then read the sheets, not the individual step PNGs: review every dark sheet; for light, read the sheets with red tiles plus the title and one dense frame, because the colors are token-driven. Open a single `<theme>-<frame>-<step>.png` only to inspect a flagged tile at full size.
   - **Pass 2, live motion, only where it matters:** static capture holds the camera still. For each frame with a push-in, tilt, arc or a non-default transition, film the move: `--film 9:2` writes one filmstrip image (eight samples of the move that arrives at frame 9 step 2) and `film-dark-9-2.json` with the exact camera path. Re-shoot the finale with `--only`.
   - **Pass 3, once at the end:** `--modes` checks overview, keyboard theme toggle, presenter and print. Confirm keyboard controls and that `C` (palette) and `T` (appearance) switching preserves the current frame, build and camera.
   - **Palette or shared color changes:** `--palette all --static --modes --sheet`, and review the palette matrix by sheet. Verify source hex values on opaque graphic fills and strokes as well as registry tokens. Keep contrast variants in text-only `*-ink` tokens; do not lighten or darken the corporate graphic palette when changing light/dark mode.
   - The runner accepts both `window.deck` and `window.__deck`.

5. **Hand over.** Report the file path, frame and step counts, and every ⚑ still unconfirmed. Then offer the bespoke frames worth saving as archetypes; for each one the user accepts, follow "Adding an archetype" in [ARCHETYPES.md](ARCHETYPES.md).
