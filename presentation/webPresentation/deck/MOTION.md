# Motion

Read this when a frame needs more than the basic fade-and-rise: a tilted or curved camera move, kinetic type, a masked reveal, a different transition, or atmosphere. Everything here is opt-in. A deck that sets nothing behaves exactly as before. See it all working in [the motion gallery](assets/motion-gallery.html) (rebuild with `python3 scripts/build_motion_gallery.py`; its source is `assets/sources/motion-gallery.html`).

Vocabulary: a **motion primitive** acts on one element, a **move** is how the camera travels between shots, a **transition** is how it changes frame, and the **motion style** sets how bold all of it is ([GLOSSARY.md](GLOSSARY.md)).

## Motion style

Set `"motion"` in `deck-config` (or `--config`). Choose it in the interview and record it in the storyboard. Without it the deck keeps its original motion.

| Style | Camera | Atmosphere (before palette cap) | Act changes |
|---|---|---|---|
| `restrained` | as before | none; vignette and grain unchanged | per `transition` |
| `cinematic` (default for new decks) | slow drift while a shot holds; the camera banks into long travels | level 1 | per `transition` |
| `dramatic` | stronger drift and banking | level 3 | cross-zoom |

Explicit attributes always win over the style: a frame's own `data-transition`, move, or `"drift":false`.

## Moves (camera)

Each entry of `data-cams` is one shot. Arrays still work: `[dx, dy, scale]` and `[dx, dy, scale, holdMs, dx2, dy2, scale2]`. A shot may also be a **named move** or an **object**:

```html
data-cams='[[0,0,1], "push", {"move":"orbit-right","x":40}, {"x":-260,"y":110,"s":1.3,"arc":1,"dur":2200,"ease":"soft"}, "settle"]'
```

| Named move | Effect |
|---|---|
| `push` | 20% dolly in, ease out |
| `orbit-left` / `orbit-right` | 9% in, a 2.5° bank and a curved path |
| `dutch-left` / `dutch-right` | tilted 3.5° for tension |
| `drift` / `drift-left` | slow creep while the shot holds |
| `snap` | quick 12% push with a hard ease |
| `settle` | back to the whole frame, slow ease out |

Object keys (all optional): `move` (a named move to start from), `x`, `y` (pixels from the frame centre), `s` scale (0.2–8), `roll` degrees (−15–15), `arc` (−2–2: bow of the path, also banks the camera), `dur` ms (100–10000), `ease`, `drift`, `hold`.

- **Easing:** `linear in out inout soft expo expoio back snap`, or four numbers for a cubic-bezier, e.g. `[.2,.8,.2,1]`. `inout` is the original.
- **Roll** scales the shot automatically so no corner of the frame goes empty (`rollFit`). At 3.5° that crops roughly 8% off each side, so keep key content inside the frame's padding.
- **Drift:** `true`, `false` or `{x,y,s,r,ms}`: a slow creep that starts when the shot settles and stops on the next move.
- **Parallax:** put `data-depth="0.3"` on an element (−1 to 1). Nearer layers (positive) travel faster than the frame, far layers (negative) slower. It only shows while the camera moves, so pair it with a pan shot.

Keep roll shots rare: one signature tilt per act reads as intent, a tilt on every frame reads as a shaky deck.

## Content motion (primitives)

Classes and attributes on elements. All fire when the frame arrives, or at the element's `data-step`. All finish instantly under reduced motion, static capture and print.

| Primitive | Markup | Notes |
|---|---|---|
| Masked reveal | `<div class="mk" data-mask="wipe-l">` | `wipe-l wipe-r wipe-up wipe-down curtain diag iris`; `--d` delays, `--mk-dur` sets duration. Use on HTML elements; wrap an SVG in a `div` |
| Kinetic type | `<h2 class="h kin" data-kin="wave">` | `chars wave drop settle decode`; keep an accessible copy. Use on one headline per frame, not with `.split` |
| Rack focus | `<div class="rack">` children with `data-hl="2"` | the child whose step is current stays sharp, the rest soften; `data-rack="strong"` blurs more |
| Odometer | `<b data-odo="12840" data-sep="," data-pre="€">0</b>` | digits roll to the value; same format options as `data-count` |
| Path trail | `<path class="trail" data-dur="2400" d="…"/>` | the path draws itself with a glowing head; `--trail-c` sets the colour, `data-keep` keeps the head |

Colours come from palette tokens; override with `--trail-c` or the frame's `--lit`, never a hex.

## Transitions

`"transition"` in the config sets the deck default; `data-transition` on the **arriving** frame overrides it. Moves between steps of one frame are not transitions.

| Transition | What the audience sees |
|---|---|
| `glide` (default) | zoom out only between acts |
| `swoop` | zoom out and in on every frame change |
| `whip` | a fast sweep with streaks; the camera banks |
| `zoom` | the camera punches through and lands (cross-zoom) |
| `wipe` | a curtain crosses the screen; the camera cuts behind it |
| `iris` | the stage closes to a point and opens on the next frame |
| match-cut | automatic: see below |

**Match-cut:** put the same `data-match="name"` on one element in two **consecutive** main frames (HTML elements, not SVG). Moving between them lands the second element exactly where the first was on screen, at the same size, then glides to the frame's own shot. A name must appear in exactly two consecutive frames; the builder rejects anything else.

Static capture, print and reduced motion use `glide` or `swoop`.

## Atmosphere

Ambient layers sit above the frames and below the vignette. The level is the **lower** of the motion style and the palette's cap:

| Level | Layers |
|---|---|
| 1 | light leaks; vignette and grain scale with the motion style |
| 2 | + bokeh |
| 3 | + drifting dust and an aurora over title and act cards |

Palette caps: `base` and `epam-official` 3; every solid design (`epam-ai`, `epam-github`, `ah-one-ai`, `ah`) 1. A palette may set its own `"ambient": 0–3`. Layers pause while the camera flies, rebuild when the palette switches, and are absent in overview, the finale, print, static capture, reduced motion and presenter previews.

## Rules of thumb

- Match motion to the story beat: calm for explanation, a move or transition for a turn in the story, a signature effect for the climax. Three bold moves in a row trips a lint hint.
- Effects animate `transform`, `opacity`, `filter` and `clip-path` (the iris overlay animates a mask); never layout properties.
- Always check the self-check screenshots in light and dark: roll and masks crop content.

## Checking motion

1. `python3 scripts/lint_deck.py deck.html` hints on pacing (runs of bold moves, kinetic-type overuse); the builder itself rejects unknown presets, out-of-range numbers and unmatched match-cuts.
2. `node scripts/shoot.js deck.html shots --film 4:2` films the move that arrives at frame 4 step 2 as one strip (8 samples; `--film-frames`, `--film-ms`) plus `film-dark-4-2.json` with the exact camera path. Read the strip, not a video.
3. `node scripts/test_motion.js` runs the numeric motion tests (maintainers).
