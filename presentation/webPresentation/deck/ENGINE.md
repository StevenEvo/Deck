# Engine

How a deck works: the file anatomy, the frame contract, steps, shots and motion. The engine is the `<script>` and `<style>` in `assets/starter.html`; each deck carries its own copy, and you may change it when the story needs something new (see [ENGINE-ADVANCED.md](ENGINE-ADVANCED.md)).

## Anatomy

What the source carries:

```
<script type="application/json" id="deck-config">  ← id, title, brand, acts, transition, finale, talk, palette, mode
#viewport > #stage
  #world                    ← frames, in story order
    <section class="frame …"> × N
      .in                   ← the frame's content
      aside.notes           ← speaker notes (left out of --audience builds)
```

What the engine adds at load, all with `cd-` class names: in `#world` the dots, auras, thread, act labels and ghost numbers; on `#stage` the vignette, grain, finale and HUD with its minimap; on the page the nav buttons, help, blank screen and goto counter. Acts and transition may also sit on `#stage` as `data-acts` and `data-transition`, as in the starter source; `deck-config` or `--config` wins when both are set.

The engine derives all world furniture from the frames: positions (when a frame has no `data-x`/`data-y`), the dotted thread, auras, act labels, minimap, HUD act segments, ghost numbers and the finale shot. Leave those out of the source; frame order in the DOM is the story order. Existing `.ghost` labels are retained and numbered.

## Shared sources and build

`assets/runtime.js` contains the shared engine, derived from cinematic-deck 1.2. `assets/heritage.css` preserves the original palette, motion primitives and all thirteen archetypes, including literal SVG light-theme remapping. `assets/components.css` adds the newer components; `assets/compatibility.css` resolves their overlap. Source-specific CSS is included before the heritage rules. `assets/palettes.json`, `palettes.css` and `palette-runtime.js` add independent corporate color selection; `scripts/palettes.py` validates the registry and bridges recognized legacy CSS literals with base-preserving fallbacks.

`scripts/build_deck.py source.html output.html [--config config.json] [--design <id>] [--audience] [--strict]` embeds these assets and the source's frames into one offline HTML file. `--palette` remains an alias. `build_deck.py source.html --outline` prints the frame list (number, act, archetype, headline, builds, minutes) without building. For design-only edits to a complete deck, `scripts/apply_design.py` checks compatible source motion functions and frame markup before using the builder; it also supports an in-place backup. It deliberately leaves custom engines/extra scripts to manual editing. Edit sources and shared assets, then rebuild; avoid making generated copies the only source of a fix. Ready-to-open starter and example builds remain in `assets/`.

Before changing any of the motion functions that `apply_design.py` checks (`MOTION_FUNCTIONS`: `go`, `fly`, `shot`, `counters`, `setOverview` and others), add the current version's signature to `LEGACY_MOTION` and a fixture in `scripts/fixtures/` (`python3 scripts/apply_design.py <deck> --motion-signature` on a deck built with it); otherwise existing decks stop restyling. After changing the runtime, the shared CSS or a script, run the regressions: `python3 scripts/test_build.py` for the builder, palettes and lint, `node <skill-dir>/scripts/test_motion.js` for camera moves and motion, and `node <skill-dir>/scripts/test_check.js` from a directory with `playwright-core` for the checker and PDF export (fixture decks with planted problems; about a minute). Before and after a change that affects rendering cost (compositing hints, world decoration, filters on large elements), run `node <skill-dir>/scripts/measure_moves.js <deck.html>` on the display you present from: it opens a visible browser at the screen's full size and traces five camera moves against a smoothness bar (at most 5 frames over 25 ms and 20 frames with missing tiles per move). After changing SKILL.md or the story, filter or review docs, run the eval in [evals/new-deck/CHECKLIST.md](evals/new-deck/CHECKLIST.md): a brief whose sources hide internal facts, graded by `grade.js` and a transcript checklist.

`<script type="application/json" id="deck-config">` configures `id`, `title`, `brand`, `acts`, `transition`, `finale`, optional `layout`, `talk`, `palette`, `mode` and `palettes`. The builder's `--config` merges these top-level keys over inline config; `--palette <id>` overrides the selection. Legacy `#stage[data-acts]` and `data-transition` remain supported; config takes precedence. Use a unique `id` for unrelated decks so presenter messages and saved appearance/palette choices remain separate. `acts[].s` and `acts[].short` both supply short HUD labels. See THEME.md before selecting or adding a corporate palette.

```json
{"id":"my-talk","title":"My talk","palette":"base","mode":"dark","transition":"glide",
 "brand":{"name":"EPAM","label":"My talk"},
 "acts":[{"k":"Prologue","t":"The promise"},{"k":"Act I","t":"The tension"},{"k":"Epilogue","t":"Lights out"}],
 "finale":{"text":"The closing line.","credits":"Presenter"}}
```

Each `data-acts` entry may carry `"s"`, a short HUD label (default: "II · Sprawl" from "Act II" + "The sprawl").

## The frame contract

```html
<section class="frame a-gate" data-steps="5" data-act="4"
  data-cams='[[0,0,1],[0,0,1],[0,0,1],[0,0,1],[0,110,1.38,900,0,0,1],[0,0,1]]'
  style="--lit:#38E5CE">
  <div class="ghost"><b></b><span>The gate</span></div>   ← label shown before the frame is visited
  <div class="in"> … </div>                               ← the content, 1600×900, padding 120 96 96
</section>
```

- `data-steps`: the highest step number (a frame with steps 0–5 has `data-steps="5"`).
- `data-act`: index into `data-acts`. Frames of one act are consecutive.
- `data-cams`: one shot per step, so length is `data-steps + 1`.
- `--lit`: the frame's accent, normally its act's accent. Prefer `var(--primary)` or another role token from [THEME.md](THEME.md#role-variables); recognized legacy hexes remain supported.
- `class`: `frame` plus the archetype class (`a-…`) whose styles it uses; bespoke frames add their own `a-<name>` class.
- Optional `data-x`/`data-y`: pin a frame in the world (multiples of 2200 / 1500 keep the grid). Without them, frames snake 4 per row.
- `data-backup`: place an appendix frame after the story and give it a unique `id`. Its position is assigned separately from the main layout. See [PRESENTING.md](PRESENTING.md#qa-backup-slides) for Q&A controls.

## Steps

The engine sets `data-at="<step>"` on the active frame and toggles `.on` on every `[data-step]` element: `.on` while `step >= data-step`, and while `step <= data-until` when that is set. Use `data-until` for things that must disappear again (Run 01 vanishes when Run 02 starts).

## Motion primitives

Everything that moves is one of these. `--d` (a CSS duration on the element) staggers entrances; all of them wait for `--arrive`, the engine's signal that the camera has landed. Each frame carries its own `--arrive`: it is set when the frame activates and cleared on its next build, so delays already running are never re-timed. When writing a custom `@keyframes` entrance, start it from `calc(var(--arrive) + …)` like the built-in ones.

| Class | Behaviour | Fires |
|---|---|---|
| `.split` | Headline: each word pulls focus from blur. | frame arrives |
| `.fx` | Fade and rise. | frame arrives (`--d`) |
| `.rv` + `data-step` | Fade and rise. | its step |
| `.op` + `data-step` | Fade only. | its step |
| `.pw` | Power-on flicker (things coming online). | inside an `.on` parent, or with its own `.on` |
| `.draw` (SVG, `pathLength="1"`) | Line draws itself. | inside an `.on` parent |
| `.draw.en` | Line draws itself. | frame arrives |
| `.svs` (SVG group) | Fade and rise. | inside an `.on` parent |
| `.band` with `.ah` / `.al` | Arrow heads and labels of a connector appear. | its step |
| `.ck` | Checklist row slides in. | inside an `.on` parent |
| `[data-count]` | Number counts up when visible. Options: `data-pre`, `data-suf`, `data-dec`, `data-pad`, `data-dur`, `data-delay`, `data-ease="linear"`, `data-scramble`. | frame arrives / its step |
| `[data-fit]` | Text shrinks until it fits its own box (give the element a width and a height or max-height), down to `data-fit` × its size (`0.6` by default). Text that still does not fit gets `data-overflow`, which the self-check reports as `fit`. Refits after a design switch and before print. | load |
| Frame titles (`.p-gov`, `.p-gen`, horizon `.mega`/`.pre`) | Automatic, no attribute. Line breaks are fixed at rest before the tracking-in reveal, so the title never re-wraps mid-animation. A title that needs more than one line shrinks to fit one (down to 0.6× its size), else to fit two (down to 0.35×); only past that does it take a third line, which `build_deck.py` warns about (estimated from `assets/title-metrics.json` for the selected design), so keep opening titles short. `data-fit` on the element takes over sizing. | load |

More motion primitives (masked reveals, kinetic type, rack focus, odometer, path trails) and the motion style are in [MOTION.md](MOTION.md).

Text styles: `.kick` (mono kicker), `.h` (headline), `.lit` (accent phrase), `.lede` (+`<strong>`), `.take` (takeaway line, + `<b>`). Position a takeaway with `style="position:absolute;left:96px;bottom:92px"` when the frame's visual fills the space.

## Shots

A shot is `[dx, dy, scale]` relative to the frame centre (a shot may also be a named move or an object with roll, arc, easing and drift: [MOTION.md](MOTION.md)):

- `[0,0,1]` frames the whole frame.
- `[-237,100,1.42]` pushes in on a detail: dx/dy move the camera centre in frame pixels, scale ≥ 1.3 reads as a push. The HUD hides while pushed in.
- `[dx,dy,s, holdMs, dx2,dy2,s2]` pushes in, holds, then glides to the second shot (the gate's Run 02 punch-in).
- `"world"` on the last step of the last frame triggers the **finale**: the camera pulls back over the whole world and `.finale` appears.

Build-ups on dense diagrams (the blueprint archetype) push in on each new part, then return to `[0,0,1]` for the takeaway.

## Transitions

`transition` in the deck config (or `data-transition` on `#stage`), settled in the interview, sets the default; `data-transition` on a frame overrides it for that arrival:
- `glide`: entering a new act zooms out with the act card; moving within an act glides.
- `swoop`: every frame change zooms out and back in, and new acts also show the act card.
- `whip`, `zoom`, `wipe`, `iris`, and the automatic match-cut: see [MOTION.md](MOTION.md).

With `glide` or `swoop`, a jump past a neighbouring frame (a slide number, Home/End, a slide link) dives: the camera zooms out until both ends are in view, taking longer the further it goes (1.4–3.2 s). Picks from the overview start zoomed out and fly straight in.

Testing hook, URL parameters, preserved world layouts and engine changes: [ENGINE-ADVANCED.md](ENGINE-ADVANCED.md).
