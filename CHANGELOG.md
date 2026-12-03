# Changelog

History of the deck skill, kept outside the skill folder so agents do not load it.

## Authoring workflow update

- `SKILL.md` gains a tool check (step 0) and a done-condition per step. The interview runs in two rounds: Round A from the brief, Round B after a numbered fact list, with options drawn from the facts and an assumption fallback when nobody can answer.
- The storyboard cites facts (`F3`) and records spine, mode, assumptions and a tension line; `talk.facts` carries the fact numbers into the presenter's Facts tab.
- `FILTER.md`: an audience filter for sources that hold internal material.
- `EDIT.md`: rules for live review sessions (remark log, revisions, hold/build/undo).
- `evals/new-deck/`: a brief with sources that hide internal facts, graded by `grade.js` and a transcript checklist.

## Presenting, sharing and checking update (2.6.0)

Builds on the 2.5.0 cinematic motion engine; decks built with 2.4.0 or 2.5.0 still restyle with `apply_design.py` (signature allow-list plus fixture tests).

**Presenting**
- The opening plays without the title stutter: the stage waits for fonts (capped at 0.8 s), each frame owns its `--arrive` so entrances no longer jump when the camera lands, and the grain no longer re-renders on landing.
- Tracking-in titles keep their resting line breaks while the letter-spacing tightens. A frame title too long for one line shrinks to fit one (down to 0.6×), else two (down to 0.35×), instead of growing over the subtitle.
- Smoother camera: a glide or swoop past a neighbouring frame zooms out until both ends are in view; a key pressed mid-flight keeps the camera's speed (roll included) instead of braking; zoomed-out moves, the overview and the finale render lighter on large and Retina screens.
- T and C crossfade; the overview works by keyboard (arrows, Home/End, Tab, Enter); slide links carry the frame id and follow their frame when frames are inserted.
- Fixed: dead arrow and clicker keys after clicking a control, hard cuts under reduced motion, diagram packets that never paused, one broken component blanking the deck, held keys racing through builds, presenter-view link loss and cross-talk, pinch and long-press misfires, keys reaching the deck behind the help dialog, and the Venn's overlap labels never appearing.
- Opt-in `data-fit` text that shrinks to fit its box; embedded decks refit with their frame.

**Sharing**
- `build_deck.py --audience` builds a copy without speaker notes, cues, talk data or the presenter view, refuses to write if any note text would remain, leaves out fonts licensed for internal use (manifest `license`; `--keep-internal-fonts` keeps them), and shows a first-frame hint.
- `scripts/export_pdf.js` exports a searchable PDF, one page per frame or per build.
- `--all-design-assets` (builder and `apply_design.py`) packages every design's fonts and artwork so `C` switches complete designs offline.
- Manifest: optional `headingFontStack`, `files.title-logo` and per-font `license`.

**Building and checking**
- The builder warns about the build contract (unreachable or empty builds, extra cameras, notes past the last build, partial timing, repeated archetypes, copy length, opening titles that need three lines, text contrast), `--strict` makes them errors, and `--outline` lists the frames.
- `shoot.js` writes contact sheets by default (`--sheet` still pages them), fails on any network request, checks layout in frame units (margin, cut, crop, small, fit), walks every build back with ←, flags dead builds and look-alike frames, and settles each build faster. `--film` is unchanged.
- `palettes.py` checks text contrast (WCAG 2); `measure_moves.js` measures camera smoothness on a real display; `test_check.js` tests the checker and PDF export on fixture decks; `apply_design.py --motion-signature` prints a runtime's signature for `LEGACY_MOTION`.
- `REVIEW.md`: what to judge on the contact sheets that `report.json` cannot measure.
- Prebuilt `assets/*.html` regenerated from their sources.

## Cinematic motion update (2.5.0)

- **Camera moves:** `data-cams` shots may be objects (`x y s roll arc ease dur drift hold`) or named moves (`push`, `orbit-*`, `dutch-*`, `drift`, `snap`, `settle`); per-shot easing (named or cubic-bezier), roll with automatic scale fit, curved arcs with banking, drift while a shot holds, `data-depth` parallax.
- **Content motion:** masked reveals (`.mk`), kinetic type (`.kin`), rack-focus spotlight (`.rack`), odometer rolls (`data-odo`) and path trails (`path.trail`).
- **Transitions:** `whip`, `zoom`, `wipe`, `iris` (deck default or per-frame `data-transition`) and an automatic match-cut from `data-match`.
- **Atmosphere:** light leaks, bokeh, dust, aurora, vignette and grain; level is the lower of the motion style and the palette's `ambient` cap (solid designs cap at 1).
- **Motion style** (`restrained`, `cinematic`, `dramatic`) in the config; unset keeps previous behaviour exactly (all 60 camera positions of the example deck are unchanged). New decks default to `cinematic` via the starter.
- `apply_design.py` accepts decks built with the 2.4.0 engine (signature allow-list plus fixture test). The builder validates the new syntax; `lint_deck.py` adds pacing hints.
- `shoot.js --film F:S` filmstrips one move; `scripts/test_motion.js` runs numeric motion tests on a fake clock; `MOTION.md` and the motion gallery document and show every effect.
- Prebuilt `assets/*.html` regenerated from their sources.

## Token-efficiency update

- `shoot.js --sheet` writes contact sheets (six steps per image, flagged steps outlined red) and prints errors and layout warnings, replacing one image per step.
- `lint_deck.py` is a browser-free preflight; the builder rejects `data-cams` that do not match `data-steps`.
- `THEME.md` and `ENGINE.md` keep the everyday material; asset, palette, light-mode, testing-hook and engine-change material moved to `THEME-EXTEND.md` and `ENGINE-ADVANCED.md`.
- `SKILL.md` gained a read-only-what-you-need table, merged brief and interview into one round, and a staged self-check.

# Heritage update for upstream review

The user requested an additive update that retains the original deck's palette,
typography, frame designs and transitions while adding presenter tools from the
colleague's later HTML exports.

## Inputs

- Original skill: `human06/HrashidSkills`, commit `d4357b9b2d681d9946169e5c4f8cebbcc147a6d8`.
- Original visual reference: GenAI Governance,
  credited to Hassan Rashid. Its 11-scene content is used for the separate
  Governance v2 deliverable, rather than substituted into the skill's 13-scene example.
- Runtime/component reference: cinematic-deck 1.2.

The runtime reference names `scripts/build_deck.py`, but no original builder or full
source package was supplied. The builder in this contribution is a new
implementation. Original authorship and existing example credits are retained.

## Contribution

- One maintained runtime, embedded by the builder into standalone HTML outputs.
- Complete original stylesheet, including fonts, archetypes and light-mode
  remapping, retained as `heritage.css`.
- REA component library plus narrowly scoped compatibility rules. The legacy
  `.b7 > .field` coordinate system is preserved separately from modern grids.
- Original `data-acts`, short act labels, camera arrays and `glide`/`swoop`
  transitions; both public API names resolve to the same object.
- Presenter, per-build notes, timing, Facts, overview, print and reduced motion.
- Fifteen archetypes: the original thirteen plus clearly illustrative trend
  and share examples.
- Theme-aware legacy accent variables after CSSOM layout updates; theme
  propagation into presenter previews; native keyboard behavior on controls.
- Portable Python 3.9+ builder, stable rebuilds, UTF-8 I/O and waffle validation.
- Optional reference-world camera, thread, minimap, aura and act-width settings
  preserve imported workshop compositions instead of approximating them.
- Fidelity fixes scope the logo-title variation, keep legacy wraps and padding,
  preserve HUD styling and avoid toolbar/minimap overlap. Returning from overview
  restores the finale's appearance as well as its camera.
- Screenshot CLI supporting both API generations, static/live capture and
  machine-readable errors and layout warnings.

## Review and verification

Run `python3 scripts/test_build.py`. It checks stable rebuilds, preservation of
legacy frame contracts, JSON embedding, rejection of inconsistent waffle totals,
compilation of all fifteen archetypes, and reference-world metadata validation.
Run `node --check assets/runtime.js`
and `node --check scripts/check_deck.js` for syntax.

Browser checks should cover every build in both themes, original camera paths,
the whole-world finale, overview selection, keyboard activation, presenter theme
synchronization, print and reduced motion. Static captures intentionally do not
validate the pacing of live transitions.

Facts preserve source traceability; they do not assert independent verification.
Existing example counters and runs are illustrative. No external metrics or
technical claims were refreshed during this runtime migration.


## Corporate palette extension (2.1.0)

The default `base` palette retains the heritage look. Color selection is an
independent axis from light/dark appearance. The bundled `epam-official` and
`epam-ai` definitions adapt the user's `templates/EPAM/EPAM_PresalesTemplate.potx`
and `Agentic_Platform_EPAM.pptx`; these source files are not redistributed in the
skill. See `references/EPAM.md` for literal source colors, derived contrast shades,
gradient distribution and the first phase's logo/font limitations. This does not
assert certification against an EPAM brand manual.

New shared assets are `palettes.json`, `palettes.css` and `palette-runtime.js`.
The portable `scripts/palettes.py` validates registry definitions and bridges
recognized legacy CSS literals with original-value fallbacks. The runtime adapts
inline SVG/styles for corporate selection and restores base values. URL, config,
keyboard/button/API, saved selection and presenter messages carry palette ids;
custom per-deck registry entries survive an offline rebuild. Camera paths,
compositions, fonts and transition timing remain shared.

The builder tests now include custom-palette round trips, invalid selection,
registry validation and preservation of artwork/attribute selectors through the
color bridge. `shoot.js --palette all --static --modes` captures every build in
every registered palette and both appearances.

### Exact graphic colors (2.1.1)

The five EPAM graphic hue tokens now equal the supplied source hexes in both
appearances: blue `#418DFF`, teal `#107E8D`, violet `#8353D2`, indigo `#3055DA`,
cyan `#009CBE`. The earlier contrast substitutions in those tokens were a design
error. Optional `*-ink` tokens now carry text contrast shades separately. CSS
text colors, recognized SVG text and scoped `--lit`/`--c` text helpers use those
variants; graphic fills/strokes/gradients retain their source colors. Custom
palettes can omit ink variants and fall back to their normal color tokens.

## Packaged design selection (2.2.0)

The shared skill now includes the complete design-only adaptation path used for
the real Governance deck: `apply_design.py`, a `--design` builder alias, explicit
Base / EPAM Official / EPAM AI selection instructions, and independent appearance
selection. Ready-made compatible decks retain their frame markup, world config
and checked motion functions. In-place application creates an exact backup;
custom engines/extra scripts are left to manual editing rather than discarded.

The title's moving highlight is now part of shared palette CSS, retaining the
original sweep/track timing. Legacy blueprint `svg.hld` and decorative auras are
adapted by the shared assets rather than Governance frame-number overrides.
Palette switching restores original aura colors in Base. No Governance story or
reference PowerPoint binaries are required in the portable skill package.
