# Engine: advanced

Read this only for testing hooks and URL parameters, migrated decks that need a preserved world composition, or engine changes. Everyday frame authoring needs only [ENGINE.md](ENGINE.md).

## Testing hook

`window.deck` and its compatibility alias `window.__deck` expose `go(frameIndex, step)`, `next()`, `prev()`, `toggleTheme()`, `setPalette(id)`, `palette()`, `palettes`, `cyclePalette()`, `get()`, `steps`, `cam()`, `overview(on)`, `presenter()`, `frames`, `notes()` and `config`. Frame indexes are zero-based. Both API names refer to the same object. `scripts/shoot.js` drives either API; add `--palette all` for the full palette/appearance matrix.

`deck.motion` exposes the motion engine for tests: `style()`, `ambient()` (effective atmosphere level), `cap()` (the palette's cap), `eases`, `moves`, `transitions`, `ease(name, t)`, `rollFit(deg)` and `parseShot(entry)`. `scripts/test_motion.js` drives it with a fake clock; `shoot.js --film F:S` films one move.

`jump(backupId)` opens an appendix frame and `back()` restores the saved position. `frames[].backup` identifies appendix frames, and `mainCount` gives the story length. `count`, `steps`, `go` and the slide hash still use the complete frame list.

Generated modern components may infer steps from `data-step` and `data-hl`; an explicit `data-steps` still wins. `data-cams` accepts the original array or a sparse object keyed by step. A legacy `"world"` shot is retained. `data-finale` adds one final world shot, so use one convention per frame.

URLs support `#slide=N&step=S` (slide numbers are one-based), `?theme=light`, `?palette=epam-ai`, `?motion=0`, `?presenter`, `?print`, `?print=steps` and `?embed&static=1`. `C` cycles color palettes, `T` toggles appearance, `O` opens overview, `P` opens the presenter and `?` shows shortcuts. Reduced motion replaces camera travel with an immediate shot and disables delayed heritage effects. Buttons and links keep their normal Enter/Space behavior.

A slide link may also carry `&id=K`, the frame's `id` or a slug of its title, so a saved link follows its frame when frames are inserted or removed; links without `id` use the number. In the overview, arrows and Enter pick a frame as well as a click.

## Preserve a reference world's composition

For a migrated deck with deliberate world geometry, optional `world` settings
preserve the reference instead of recalculating every part. Coordinates refer to
the normalized world after layout (the included workshop starts at 0,0):

```json
{"world":{"finale":{"x":4200,"y":2676,"s":0.138},
 "thread":"M800,450 L8480,450 L8480,1950 L800,1950 L800,3450 L6300,3450",
 "showActsOnZoom":true,"labelLineHeight":"normal",
 "minimap":{"viewBox":[-200,-300,8900,4400],"preserveAspectRatio":"xMidYMid meet",
 "radius":60,"frameStroke":14,"viewStroke":22,"pathStroke":12},
 "auras":[{"size":1500,"alpha":0.07,"color":"#38E5CE"}]}}
```

`finale` overrides only the closing world shot; overview keeps its automatic
camera. `thread` is shared by the world and minimap. Aura entries correspond to
frame order and use that frame's center; omitted trailing entries use defaults.
An act may specify `width` in CSS pixels to preserve its HUD segment. Leave these
settings out for automatic layout. The builder rejects invalid camera scales,
minimap bounds, segment widths and aura values.

Legacy frames retain their original title wrapping and spacing. Mark a frame
`class="frame deck-modern"` when adopting the newer REA typography and spacing;
the included trend/share fragments already opt in. The original `.a-title`
archetype keeps its smaller logo-title line without changing workshop `.f1`.

## Changing the engine

Change it when a story needs a camera move, layout or behaviour the engine lacks. Keep these working: the frame contract, `window.__deck`, the light-mode stylesheet, and keyboard controls (→/space next, ← back, T theme, B blank, F fullscreen, Home/End). Re-run the self-check on the whole deck after an engine change.
