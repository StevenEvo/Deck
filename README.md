# HrashidSkills

Claude Code skills by Hassan Rashid.

## presentation/webPresentation/deck

Cinematic, story-driven HTML presentations: one world, one camera, acts, and click-by-click build-ups, in switchable designs (Base, EPAM, Albert Heijn, ONE AI) with dark and light modes. The skill interviews you for the story, gets a storyboard approved, builds a single offline HTML deck, and screenshot-checks every step in both themes.

**Install**

```bash
git clone https://github.com/human06/HrashidSkills.git
mkdir -p ~/.claude/skills
cp -R HrashidSkills/presentation/webPresentation/deck ~/.claude/skills/
```

Restart Claude Code, then ask for a presentation (or type `/deck`). For screenshot checks, use Node.js, `playwright-core` and Edge, Chrome or Chromium.

Start with `presentation/webPresentation/deck/SKILL.md`.


## Build or compare designs

The skill builds self-contained offline HTML from one shared runtime. It supports
Base, EPAM Official, EPAM AI, EPAM GitHub, Albert Heijn and Ahold Delhaize ONE AI designs.

```bash
cd presentation/webPresentation/deck
python3 scripts/apply_design.py --list-designs
python3 scripts/apply_design.py assets/example.html example-epam.html --design epam-official
python3 scripts/compare_deck.py assets/example.html example-comparison.html
python3 scripts/lint_deck.py assets/sources/example.html   # browser-free preflight
python3 scripts/test_build.py
```

Cinematic motion (camera moves, kinetic type, masked reveals, transitions, atmosphere) is opt-in per deck via `"motion": "cinematic"` in the config. Open `presentation/webPresentation/deck/assets/motion-gallery.html` to see every effect, and read `MOTION.md` for the syntax:

```bash
python3 scripts/build_motion_gallery.py          # rebuild the gallery
node scripts/shoot.js deck.html shots --film 4:2  # filmstrip of one move or transition
node scripts/test_motion.js                       # numeric motion tests (needs playwright-core)
```

Screenshot checks use contact sheets to keep review cheap:
`node scripts/shoot.js deck.html shots/deck --static --sheet`
(needs `playwright-core`; see SKILL.md step 4).

Share and export:

```bash
python3 scripts/build_deck.py deck-source.html deck-audience.html --config deck.json --audience  # no notes, no talk data
node scripts/export_pdf.js deck-audience.html deck.pdf                                         # searchable PDF
python3 scripts/build_deck.py deck-source.html --outline                                        # frame list
node scripts/test_check.js                                                                      # checker regressions
```

The public edition contains the original EPAM title masks and shared fonts.
See [design assets](presentation/webPresentation/deck/THEME-EXTEND.md#design-assets)
for configuring local brand resources. The same `deck` folder can be installed
as a Codex skill.
