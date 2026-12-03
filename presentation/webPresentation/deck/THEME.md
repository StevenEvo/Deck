# Colors and themes

The original color scheme remains the default `base` palette. Choose corporate colors independently of the light/dark appearance. Every built HTML embeds the registered color palettes and the assets for the design selected at build time. Use `--all-design-assets` to package every design’s assets in the same HTML.

| Palette id | Color treatment | Default appearance |
|---|---|---|
| `base` | Original neon teal and multicolor accents | Dark |
| `epam-official` | Adapted Presales colors, neutral surfaces, blue → indigo → violet on structural frames | Dark |
| `epam-ai` | Flat technical role colors, cool neutrals, restrained ambient effects | Light |
| `epam-github` | Navy cover with blue, teal and violet light, white content surfaces by default, monochrome EPAM mark | Light |
| `ah-one-ai` | Ahold Delhaize Corporate colors, ONE AI mark and restrained ambient effects | Light |
| `ah` | Albert Heijn blue (#00ADE6) on white, black ink, flat role colors | Light |

For an EPAM palette, read [references/EPAM.md](references/EPAM.md) for source colors, gradient rules and derived contrast shades. These are adaptations of the supplied files, not a certification against an EPAM brand manual. Keep the shared archetypes, camera paths and timing. Design fonts can change text wrapping.

For `ah-one-ai`, read [references/AH-ONE-AI.md](references/AH-ONE-AI.md) for the Corporate colors, mark and typography choices.

For `ah`, read [references/AH.md](references/AH.md). AH blue, zeegroen, BONUS orange, the Hamburg Serial fonts, heading and voice rules come from the AH Brandbook (2023); neutrals, ink shades and status colors are marked as derived placeholders.

## Select and switch

Set `"palette":"epam-ai"` in `deck-config` or JSON config. Set `"mode":"dark"` separately when needed. The CLI `--palette epam-official` overrides the config selection. Omitting a palette keeps `base`.

`build_deck.py --design <id>` is an alias for `--palette`. To apply a design to a ready-made deck, use `apply_design.py source.html output.html --design <id>`. Its default `--mode keep` preserves the source appearance; `--mode palette` uses the selected design's default, and `--mode light` / `dark` are explicit. Run `apply_design.py --list-designs` to inspect the bundled choices. The helper checks source frame markup and compatible camera/build functions, exports variants with separate presenter/storage ids, and backs up an in-place input. Frame text, notes and story order are preserved.

Example requests are “Use $deck with EPAM Official for this presentation” and “Compare EPAM AI with ONE AI on this story.” Use [COMPARE.md](COMPARE.md) to compare designs at the same frame, build and appearance. Within a standalone deck, C/T provide the same choices offline.

In a generated deck, **C** or the palette button cycles palettes and displays the selected name, **T** switches light/dark, and `?palette=epam-ai&theme=light` forces a combination. Each choice is remembered per deck. Precedence: a valid URL choice, then saved browser choice, then config, then palette default appearance. Switching palettes keeps the current appearance, frame, step, camera and transition style. The default appearance applies when initially opening a deck without a mode override or saved choice. To force a newly selected author default for existing viewers, share the explicit palette URL.

Both `C` and `T` crossfade the whole picture, instantly under reduced motion.

Code can call `deck.setPalette('epam-ai')`, read `deck.palette()` and `deck.palettes`, or listen for `deckpalettechange` on `document`. Presenter previews receive the same palette and appearance; print/embed honor URL selections too.

Use the ready-to-open `assets/palette-proof.html` to compare opaque graphic colors and their text counterparts. Its editable source is `assets/sources/palette-proof.html`; rebuild it with the same builder. This avoids confusing translucent or intentionally dimmed story graphics with a changed source hex.

## Role variables

In new HTML/CSS and SVG, use role variables rather than hex literals: `--primary`, `--secondary`, `--tertiary`, `--quaternary`, `--txt`, `--txt2`, `--panel`, `--panel2`, `--line`, and the status tokens `--red` (blocked), `--amber` (caution), `--green` (pass), each with a visible label or symbol. For example, `style="--lit:var(--primary)"` and `fill="var(--secondary)"`. Graphic tokens keep exact source hexes in both appearances; optional `*-ink` tokens are contrast variants for text only. Legacy hex literals in existing archetypes still work. Their mapping, the rules for adding a palette or design assets, and light-mode fixes are in [THEME-EXTEND.md](THEME-EXTEND.md).

## Type

Base uses embedded Archivo for display and Plex Mono for labels, kickers and numbers. A theme can supply its own display and body family through the asset manifest. The shared headline is 58px/700, lede 20px, takeaway 31px/300 and mono labels 10.5–12px.
