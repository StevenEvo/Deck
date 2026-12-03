# Theme: extending and bespoke colors

Read this only when adding or changing design assets, adding a palette, writing bespoke frames with literal colors, or fixing light-mode leftovers. For choosing and switching a design, [THEME.md](THEME.md) is enough.

## Design assets

Build or export with `--design <id>` to package that design’s assets. The public skill ships its original EPAM title marks and shared fonts. The manifest can reference local artwork and brand fonts for internal builds. Compare designs to switch complete asset sets in one viewer. In a standalone deck, C previews other color palettes using the assets already embedded. Export a standalone HTML per design when sharing variants.

Add `--all-design-assets` to `build_deck.py` or `apply_design.py` when the same presentation should switch complete designs offline. This writes `"allDesignAssets": true` in the deck config, which keeps the choice on rebuild.

Use [the design asset manifest](assets/design-artifacts/manifest.json) to register files under the palette id. Store files by brand in `assets/design-artifacts/<brand>/logos/`, `fonts/` or `images/`. EPAM Official and EPAM AI can reference the same brand directory. Paths in the manifest are relative to `design-artifacts/`. Keep story images in the deck source.

| Manifest field or role | How the deck uses it |
|---|---|
| `titleMark`, `files.title-letters`, optional `files.title-brackets` | Accessible name and mask art for the shared title slot |
| `files.title-logo` | Original-color artwork for the title slot. Pair with `titleMark`. An optional `logo-surface` palette token provides a backing color. |
| `files.hud-mark` | Icon next to the default brand name in the on-screen HUD |
| `files.cover-light` / `files.cover-dark` | Backdrop on a title frame in that appearance |
| `files.act-light` / `files.act-dark` | Backdrop on the act card in that appearance |
| `fontStack` | Ordered body families before the built-in fallback. They also apply to headings by default. |
| `headingFontStack` | Optional separate families for headings and act titles. Technical labels and code retain the shared mono font. |
| `fonts` | Embedded faces with `family`, `file`, integer `weight` and `style` of `normal` or `italic`. Register one face per file and use its family in the body or heading stack. Each face carries `license`: `open`, or `internal` for use inside the organisation only (a face without one counts as internal). |

Additional image roles in `files` are available as `var(--design-<role>)` containing an offline URL. Wire each role into the relevant composition once. Files kept in the brand directories become active when listed in the manifest. Use `data-color-fixed` on authored title artwork or a title frame whose existing backdrop should take precedence. An explicit custom HUD logo remains part of the deck.

When changing a design’s fonts, check both appearances and the actual title, dense text and charts for wrapping. Fonts marked `internal` stay inside the organisation: `--audience` leaves them out, so the shared copy and its PDF use the bundled open fonts, unless `--keep-internal-fonts` is given because every recipient is inside the organisation. Comparisons carry every design's fonts and are for preparation only. The builder's three-line title warning uses measured glyph widths from `assets/title-metrics.json`; a design without a row there is estimated with the wide base widths, so add a row when its display font is much narrower.

## Add a corporate palette

Extend `assets/palettes.json`, or put a new definition under `config.palettes.<id>` for a single deck. Start by copying an EPAM entry, give it a new id and label, and replace its `light`/`dark` tokens, source description and `gradient`/`solid` treatment. These are the bundled color treatments; a new kind of color effect also needs scoped CSS in `palettes.css`. `base` is reserved. The builder validates both appearances and required tokens; custom definitions survive a rebuild and are embedded offline. No runtime, camera or archetype fork is needed.

A palette may also set `"ambient": 0-3`, the highest atmosphere level its design allows (default 3 for `heritage` and `gradient` treatments, 1 for `solid`); see [MOTION.md](MOTION.md#atmosphere).

Use role variables in new content: `--primary`, `--secondary`, `--tertiary`, `--quaternary`, `--txt`, `--txt2`, `--panel`, `--panel2`, `--line`, and the existing status tokens. For example, `style="--lit:var(--primary)"` and `fill="var(--secondary)"`. EPAM graphic tokens keep their exact source hexes in both light/dark modes. Optional `--blue-ink`, `--primary-ink`, etc. are contrast variants for text only. Do not use ink variants for graphic fills, lines or gradients. CSS text colors and recognized SVG text are adapted separately; graphics stay on the source colors. A custom palette may omit ink variants, in which case text falls back to its normal color. Keep `--red` for blocked, `--amber` for caution, `--green` for pass, with a visible label or symbol. Vendor artwork uses its original colors: put `data-color-fixed` on an inline SVG or its wrapper to opt out of literal conversion; image URLs and the logo masks are preserved automatically.

Check text contrast after every token change: `python3 <skill-dir>/scripts/palettes.py` checks the bundled registry (add `--palette <id>` for one design). It applies WCAG 2 ratios in both modes: `txt` at least 7:1 on `void` and 4.5:1 on panels and paper; `txt2`, `txt3`, `ink` and `ink2` at least 4.5:1 on the surfaces they sit on; every role's text colour (its `*-ink` token, or the role itself without one) at least 4.5:1 on `void`, `panel` and `panel2`; and each `on-*` token 4.5:1 on its fill. When a source hex fails as text, add a `<role>-ink` shade and leave the graphic token at the source value. A build reports the same problems for the selected design and any `config.palettes` entries as `Contrast:` warnings.

The builder bridges recognized heritage CSS hex/RGB values through conditional fallbacks. The runtime adapts recognized inline styles and SVG fill/stroke/stop colors for corporate palettes and restores their original values for `base`. Unknown bespoke colors remain literal: convert them explicitly into role tokens. Rebuild starter/example outputs after shared changes.

Design application keeps the existing title sweep's animation and timing; only its moving highlight colors change. Blueprint compositions are recognized by `svg.hld` as well as the archetype class, including legacy workshop frames. Decorative warm auras follow the corporate role colors without changing their size/alpha or the source world config; `data-status-accent` retains intentional status auras. Returning to base restores their source colors.

## Base palette compatibility

Existing archetypes may keep these literal hexes in `--lit`, `--c`, and SVG `fill`/`stroke`. New content should use the role variables above. The base light stylesheet remaps these recognized literals; unknown colors need explicit tokens or appearance rules.

| Role | Dark literal | Light |
|---|---|---|
| teal (primary accent) | `#38E5CE` (deep `#13A393`) | `#08907F` |
| ember | `#FF7A45` | `#DC5019` |
| red (blocked) | `#FF4868` | `#D01E3E` |
| amber | `#FFB547` | `#B06900` |
| violet | `#A98DFF` | `#6747D6` |
| blue | `#62A0FF` | `#1C5BD3` |
| green (pass) | `#40E391` | `#0E8C4C` |
| extra series | `#FF5FA2` `#D08CFF` `#B6E35A` `#8C8CFF` `#4FD1E8` | darker twins |
| headline text | `#fff`, `#E9EDF3` | `#0D1322` |
| secondary text | `#8A93A6`, muted `#5B6477` | greys |
| panel fills | `#060A12`, `#0C1220`, `#141A24` | white / `#F2F4F8` |
| hairlines | `rgba(255,255,255,A)` with A ∈ .022 .03 .035 .1 .12 .13 .18 .2 .22 .55 .7 .75 | navy at matching strength |
| teal tints | `rgba(56,229,206,A)` with A ∈ .05 .08 .1 .4 | |

In HTML/CSS, prefer the variables: `--txt`, `--txt2`, `--txt3`, `--panel`, `--panel2`, `--line`, `--line2`, `--teal`, `--ember`, `--red`, `--amber`, `--violet`, `--blue`, `--green`, `--lit`. They switch themes on their own.

For `base`, use one accent per act; a frame's `--lit` is its act's accent unless it concerns a specific stakeholder. Apply the selected corporate palette's distribution rules when adapting a deck.

## Light mode

The light stylesheet (`html.light …`, near the end of `assets/heritage.css`) remaps the literals above, flattens glows (text-shadow and inline `drop-shadow` filters are dropped), and switches blend modes to multiply. The runtime also converts recognized inline `--lit` and `--c` literals into semantic tokens so CSSOM formatting cannot break their theme mapping. When a bespoke frame introduces a colour or effect outside the palette, add its `html.light` rule in the source deck, or beside the shared rules when extending the library. Light-mode leftovers (a dark box on white, white text on white) are the most common self-check failure.

## Icons

Architecture frames show official vendor icons where a box names a vendor service:
- Azure: `https://arch-center.azureedge.net/icons/Azure_Public_Service_Icons_V24.zip`
- AWS: the Architecture Icons asset package from `https://aws.amazon.com/architecture/icons/`
- GitHub: the Octicons `mark-github` path, drawn inline with `fill="currentColor"`.

Download archives into a fresh empty directory. Save each icon you use as `assets/icons/<name>.svg` and reference it as `<image href="icon:<name>" width="18" height="18"/>` inside an inline SVG. Only `href="icon:<name>"` references are expanded (names use lowercase letters, digits and hyphens). The builder embeds each referenced icon as a base64 data URI, so the deck stays offline and light mode leaves the icon's colours alone, while the source stays small. A reference to a missing icon fails the build and lists the available names. Place an icon left of its box title and shift the title right to keep the pair centred.

Bundled icons: `azure-api-management`, `azure-ai-content-safety`, `azure-aks`, `azure-ai-foundry`, `azure-databricks`, `azure-entra`, `azure-container-apps`, `azure-observability`.
