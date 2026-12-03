#!/usr/bin/env python3
"""Build one offline HTML deck from frame markup and the shared runtime."""
from __future__ import annotations

import argparse
from calendar import monthrange
from datetime import date
from base64 import b64encode
from hashlib import sha256
import html
from html.parser import HTMLParser
import json
import math
from mimetypes import guess_type
from pathlib import Path
import re
import sys
import unicodedata
from palettes import bridge_css, contrast_findings, load_registry, palette_css

ASSETS = Path(__file__).resolve().parents[1] / "assets"

# Older decks stored these two stock masks in their shared stylesheet. Match
# the payloads so that a custom logo using the same CSS classes is preserved.
LEGACY_MARKS = {
    '2969f9b3934cc9c0b3893147a07e32e10ad5d4d207dd7da208000a4db93ae197',
    'ea3c502b3a4a7158b90c1195eb76ced7d4a1693296bfae1d2bcddde937428978',
}
LEGACY_MARK_RULE = re.compile(r'\.p-logo-[lb]\s*\{\s*--m:\s*url\(data:image/png;base64,([A-Za-z0-9+/=]+)\);[^}]*\}')


def design_asset_url(directory, filename, media_prefix):
    asset = (directory / filename).resolve()
    if not asset.is_relative_to(directory):
        raise ValueError(f'Design asset must be inside {directory.name}: {filename}')
    media_type = guess_type(asset.name)[0]
    if not media_type or not media_type.startswith(media_prefix):
        raise ValueError(f'Unsupported design asset type for {filename}; expected {media_prefix}')
    payload = b64encode(asset.read_bytes()).decode('ascii')
    return f'url(data:{media_type};base64,{payload})'


def design_font_name(family):
    if not isinstance(family, str) or not re.fullmatch(r'[\w-]+(?: [\w-]+)*', family):
        raise ValueError(f'Invalid design font family: {family!r}')
    return f'"{family}"'


def internal_fonts(designs):
    """Font files licensed for use inside the organisation only (manifest `license: internal`, or no licence)."""
    manifest = json.loads((ASSETS / 'design-artifacts' / 'manifest.json').read_text(encoding='utf-8'))
    return sorted({font['file'].split('/')[-1] for design in designs for font in manifest.get(design, {}).get('fonts', [])
                   if font.get('license', 'internal') != 'open'})


def design_artifact_styles(designs, drop_internal_fonts=False):
    directory = (ASSETS / 'design-artifacts').resolve()
    manifest = json.loads((directory / 'manifest.json').read_text(encoding='utf-8'))
    styles = []
    for design in designs:
        entry = manifest.get(design)
        if entry is None:
            continue
        properties, rules = [], []
        files = entry.get('files', {})
        for name, filename in files.items():
            if not re.fullmatch(r'[a-z][a-z0-9-]*', name):
                raise ValueError(f'Invalid design asset role: {name!r}')
            properties.append(f'--design-{name}:{design_asset_url(directory, filename, "image/")}')
        for font in entry.get('fonts', []):
            if font.get('license', 'internal') not in ('open', 'internal'):
                raise ValueError(f'Font licence must be open or internal: {font["file"]}')
            if drop_internal_fonts and font.get('license', 'internal') != 'open':
                continue  # the family stays in the stack; the browser falls back to the bundled open fonts
            family = design_font_name(font['family'])
            weight, style = font['weight'], font['style']
            if type(weight) is not int or not 1 <= weight <= 1000 or style not in ('normal', 'italic'):
                raise ValueError(f'Invalid font weight or style for {font["file"]}')
            url = design_asset_url(directory, font['file'], 'font/')
            rules.append(f'@font-face{{font-family:{family};src:{url};font-weight:{weight};'
                         f'font-style:{style};font-display:swap}}')
        selector = f'html[data-palette="{design}"]'
        stack = entry.get('fontStack', [])
        if stack:
            family_list = ','.join(map(design_font_name, stack))
            properties.append(f"--disp:{family_list},'Archivo',system-ui,sans-serif")
            rules.append(f'{selector} svg[font-family="Archivo,sans-serif"]{{font-family:var(--disp)}}')
        headings = entry.get('headingFontStack', [])
        if headings:
            family_list = ','.join(map(design_font_name, headings))
            rules.append(f'{selector} :is(h1,h2,h3,h4,h5,h6,.cd-actcard .t)'
                         f'{{font-family:{family_list},var(--disp)}}')
        if 'title-logo' in files:
            rules.append(f'{selector} [data-design-title-mark]{{'
                         'padding:6px;border-radius:8px;'
                         'background:var(--design-title-logo) center/contain no-repeat content-box padding-box '
                         'var(--logo-surface,transparent)}')
        if 'hud-mark' in files:
            properties.extend(('--design-hud-width:22px', '--design-hud-gap:8px'))
        if properties:
            rules.append(f'{selector}{{{";".join(properties)}}}')
        image_slots = {
            'cover': '.frame:is(.a-title,:has(> .in .p-title > .p-gov)):not([data-color-fixed])',
            'act': '.cd-actcard',
        }
        for slot, target in image_slots.items():
            for mode, appearance in [('light', '.light'), ('dark', ':not(.light)')]:
                role = f'{slot}-{mode}'
                if role in files:
                    rules.append(f'{selector}{appearance} {target}{{background-image:var(--design-{role});'
                                 'background-position:center;background-size:cover}')
        label = html.escape(entry.get('titleMark', ''), quote=True)
        styles.append(f'<style data-deck-style="design-artifacts" data-design-artifacts="{design}" '
                      f'data-title-mark="{label}">\n' + '\n'.join(rules) + '\n</style>')
    return styles


def chart_date(value, end=False):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}(-\d{2})?", value):
        raise ValueError("Roadmap dates must use YYYY-MM or YYYY-MM-DD")
    if len(value) == 10:
        return date.fromisoformat(value)
    first = date.fromisoformat(value + "-01")
    return first.replace(day=monthrange(first.year, first.month)[1]) if end else first


def chart_items(attrs, name):
    items = json.loads(attrs.get("data-items", "[]"))
    if not isinstance(items, list) or not items or not all(
        isinstance(item, dict) and isinstance(item.get("l"), str) and item["l"].strip()
        for item in items
    ):
        raise ValueError(f"{name} data-items must list objects with a label (l)")
    return items


def validate_roadmap(attrs):
    lanes = json.loads(attrs.get("data-lanes", "[]"))
    if not isinstance(lanes, list) or not lanes or not all(isinstance(lane, str) and lane.strip() for lane in lanes):
        raise ValueError("Roadmap data-lanes must list workstream names")
    if len(set(lanes)) != len(lanes):
        raise ValueError("Roadmap workstream names must be unique")
    start = chart_date(attrs.get("data-from"))
    end = chart_date(attrs.get("data-to"), end=True)
    if start > end:
        raise ValueError("Roadmap dates must run forward")
    for item in chart_items(attrs, "Roadmap"):
        if item.get("lane") not in lanes:
            raise ValueError(f"Roadmap item {item['l']!r} must use a named workstream")
        if "t" in item:
            first = last = chart_date(item["t"])
        else:
            first = chart_date(item.get("from"))
            last = chart_date(item.get("to"), end=True)
        if not start <= first <= last <= end:
            raise ValueError(f"Roadmap item {item['l']!r} must fit the date range")


def validate_waterfall(attrs):
    items = chart_items(attrs, "Waterfall")
    if len(items) < 2 or items[0].get("total") is not True or items[-1].get("total") is not True:
        raise ValueError("Waterfall needs opening and closing totals")
    running = 0
    for index, item in enumerate(items):
        total = item.get("total") is True
        value = item.get("v")
        if index and total and value is None:
            continue
        if type(value) not in (int, float) or not math.isfinite(value):
            raise ValueError(f"Waterfall item {item['l']!r} needs a finite number (v)")
        running = value if total else running + value
        if not math.isfinite(running):
            raise ValueError("Waterfall running total must be finite")


class SourceInfo(HTMLParser):
    def __init__(self, source: str):
        super().__init__()
        self.stage = {}
        self.frames = []
        self.ids = []
        self.backup_links = []
        self.matches = {}
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id") == "stage":
            self.stage = attrs
        if tag == "section" and "frame" in attrs.get("class", "").split():
            self.frames.append(attrs)
        if attrs.get("id"):
            self.ids.append(attrs["id"])
        if tag in ("button", "a") and "data-goto" in attrs:
            self.backup_links.append(attrs["data-goto"])
        classes = attrs.get("class", "").split()
        if "data-depth" in attrs:
            _number(_float(attrs["data-depth"], "data-depth"), "data-depth", -1, 1)
        if "data-match" in attrs and self.frames:
            self.matches.setdefault(attrs["data-match"], []).append(len(self.frames) - 1)
        if "mk" in classes and attrs.get("data-mask", "wipe-l") not in MASKS:
            raise ValueError(f"data-mask must be one of {', '.join(MASKS)}")
        if "kin" in classes and attrs.get("data-kin", "chars") not in KINETIC:
            raise ValueError(f"data-kin must be one of {', '.join(KINETIC)}")
        if "data-odo" in attrs:
            _float(attrs["data-odo"], "data-odo")
        if tag == "svg" and "cd-timeline" in classes:
            validate_roadmap(attrs)
        if tag == "svg" and "cd-waterfall" in classes:
            validate_waterfall(attrs)
        if "cd-waffle" in classes:
            parts = json.loads(attrs.get("data-parts", "[]"))
            total = float(attrs.get("data-total", 100))
            values = [float(part["v"]) for part in parts]
            if not math.isfinite(total) or total <= 0 or any(not math.isfinite(v) or v < 0 for v in values) or sum(values) > total + 1e-9:
                raise ValueError("Waffle values must be finite, nonnegative, and sum to at most data-total")


def _float(value, name):
    try:
        return float(value)
    except (TypeError, ValueError):
        raise ValueError(f"{name} must be a number, got {value!r}") from None


VOID_TAGS = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
# Components that add builds at runtime from their JSON data; their frames skip the static build checks.
RUNTIME_STEP_COMPONENTS = re.compile(r'class="[^"]*\bcd-(?:network|gauge|bars|track|pipeline|diagram|line|waffle|timeline|waterfall)\b')


def step_set(spec):
    """Parse a data-hl spec like the runtime: "2", "1,3", "2-4", "2+"; returns (test, max)."""
    tests, top = [], 0
    for part in re.split(r"[\s,]+", str(spec).strip()):
        if m := re.fullmatch(r"(\d+)\+", part):
            a = int(m[1]); tests.append(lambda s, a=a: s >= a); top = max(top, a)
        elif m := re.fullmatch(r"(\d+)-(\d+)", part):
            a, b = int(m[1]), int(m[2]); tests.append(lambda s, a=a, b=b: a <= s <= b); top = max(top, b)
        elif re.fullmatch(r"\d+", part):
            a = int(part); tests.append(lambda s, a=a: s == a); top = max(top, a)
    return (lambda s: any(t(s) for t in tests)), top


class FrameScan(HTMLParser):
    """What one frame reveals at each build, as far as the authored markup says."""
    def __init__(self, markup: str):
        super().__init__()
        self.reveals, self.hides, self.focus, self.hls, self.beats = set(), set(), set(), [], []
        self.headline = self.takeaway = None
        self._stack, self._capture, self._aside, self._beat = [], None, None, 0
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get("class") or "").split()
        depth = len(self._stack)
        if self._aside is not None and depth == self._aside + 1 and "transition" not in classes:
            beat = a.get("data-beat")
            step = int(beat) if beat is not None and beat.strip().isdigit() else self._beat
            self.beats.append(step); self._beat = step + 1
        if tag == "aside" and "notes" in classes:
            self._aside = depth
        if self._aside is None:
            if (s := a.get("data-step")) is not None and s.strip().isdigit():
                self.reveals.add(int(s))
                if (u := a.get("data-until")) is not None and u.strip().isdigit():
                    self.hides.add(int(u) + 1)
            if "data-hl" in a:
                self.hls.append(step_set(a["data-hl"]))
            if tag == "pre" and "code" in classes and "data-lines" in a:
                try:
                    lines = json.loads(a["data-lines"])
                except ValueError:
                    lines = {}
                for key in lines if isinstance(lines, dict) else []:
                    if str(key).isdigit():
                        self.hls.append(step_set(key))
            if "data-focus" in a:
                owner = next((st for _, st in reversed(self._stack) if st is not None), 0)
                self.focus.add(owner)
            if self._capture is None:
                if self.headline is None and (tag in ("h1", "h2") or {"h", "mega", "bigquote"} & set(classes)):
                    self._capture = ["headline", depth, []]
                elif self.takeaway is None and "take" in classes:
                    self._capture = ["takeaway", depth, []]
        if tag not in VOID_TAGS:
            step = a.get("data-step")
            self._stack.append((tag, int(step) if step is not None and step.strip().isdigit() else None))

    def handle_endtag(self, tag):
        for i in range(len(self._stack) - 1, -1, -1):
            if self._stack[i][0] == tag:
                del self._stack[i:]
                break
        depth = len(self._stack)
        if self._aside is not None and depth <= self._aside:
            self._aside = None
        if self._capture and depth <= self._capture[1]:
            text = " ".join("".join(self._capture[2]).split())
            setattr(self, self._capture[0], text)
            self._capture = None

    def handle_data(self, data):
        if self._capture:
            self._capture[2].append(data)


def words(text: str) -> int:
    return len(re.findall(r"[\w’'%€$£.,-]*\w[\w’'%€$£.,-]*", text))


class TitleScan(HTMLParser):
    """Text and font-size override of a frame's big tracking-in title (.p-gov or .pt-horizon .mega)."""
    def __init__(self, markup: str):
        super().__init__()
        self.text, self.size, self._depth, self._stack = None, None, None, []
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self._depth is not None:
            if tag == "br":
                self._parts.append("\n")
        elif self.text is None and {"p-gov", "mega"} & set((a.get("class") or "").split()):
            self._depth, self._parts = len(self._stack), []
            fs = re.search(r"--fs\s*:\s*([\d.]+)px", a.get("style") or "")
            self.size = float(fs.group(1)) if fs else None
        if tag not in VOID_TAGS:
            self._stack.append(tag)

    def handle_endtag(self, tag):
        if tag in VOID_TAGS:
            return
        for i in range(len(self._stack) - 1, -1, -1):
            if self._stack[i] == tag:
                del self._stack[i:]
                break
        if self._depth is not None and len(self._stack) <= self._depth:
            self.text, self._depth = "".join(self._parts), None

    def handle_data(self, data):
        if self._depth is not None:
            self._parts.append(data)


TITLE_BOX, TITLE_SIZE, TITLE_MIN = 1598, 148, 0.35  # title row width and size in frame px; the runtime's TRACK_MIN


def title_lines(text: str, size: float, design: str) -> int:
    """Lines the runtime would wrap a frame title into at `size` px, from measured glyph widths (assets/title-metrics.json)."""
    metrics = json.loads((ASSETS / "title-metrics.json").read_text(encoding="utf-8"))
    table = metrics["designs"].get(design) or metrics["designs"]["base"]
    widths = dict(zip(metrics["chars"], table))
    fallback = sum(table[:26]) / 26

    def width(s):
        em = 0
        for ch in s.upper():
            if ch not in widths:
                ch = unicodedata.normalize("NFKD", ch)[:1] or ch
            em += widths.get(ch, fallback)
        return em / 1000 * size

    lines = 0
    for segment in text.split("\n"):  # authored <br> breaks
        words_ = segment.split()
        if not words_:
            continue
        line, lines = words_[0], lines + 1
        for word in words_[1:]:
            if width(f"{line} {word}") > TITLE_BOX:
                line, lines = word, lines + 1
            else:
                line = f"{line} {word}"
    return max(lines, 1)


def frame_facts(attrs: dict, frame: str) -> dict:
    """Builds of one frame as the runtime counts them, from its authored markup."""
    scan = FrameScan(frame)
    try:
        raw = json.loads(attrs["data-cams"]) if "data-cams" in attrs else None
    except ValueError:
        raw = None
    cams = dict(enumerate(raw)) if isinstance(raw, list) else (
        {int(k): v for k, v in raw.items() if str(k).isdigit()} if isinstance(raw, dict) else {})
    cams = {k: v for k, v in cams.items() if v is not None}
    moved = {k for k, v in cams.items() if not (isinstance(v, list) and v[:3] == [0, 0, 1])}
    authored = max([0, *scan.reveals, *(top for _, top in scan.hls), *moved])
    declared = attrs.get("data-steps")
    declared = int(declared) if declared is not None and declared.strip().isdigit() else None
    return {"scan": scan, "raw": raw, "cams": cams, "authored": authored, "declared": declared,
            "steps": authored if declared is None else declared,
            "dynamic": bool(RUNTIME_STEP_COMPONENTS.search(frame))}


def outline(source: str, override: dict | None = None) -> str:
    """One row per frame: number, act, archetype, headline, builds and minutes, as the presenter numbers them."""
    info = SourceInfo(source)
    config = read_config(source, info, override)
    acts = config.get("acts") or []
    rows, main, backups = [], 0, 0
    for attrs, frame in zip(info.frames, re.findall(r"<section\b.*?</section>", source, re.S)):
        facts = frame_facts(attrs, frame)
        if "data-backup" in attrs:
            backups += 1; number = f"B{backups}"
        else:
            main += 1; number = f"{main:02d}"
        act = int(attrs.get("data-act", 0) or 0)
        entry = acts[act] if 0 <= act < len(acts) and isinstance(acts[act], dict) else {}
        act_name = " · ".join(x for x in (entry.get("k"), entry.get("t")) if x) or str(act)
        kind = " ".join(c for c in attrs.get("class", "").split() if c not in ("frame", "deck-modern")) or "-"
        # data-finale adds the world shot as one more build; a "world" camera makes an existing build the finale
        total = facts["steps"] + (1 if "data-finale" in attrs else 0)
        builds = str(total) + ("+?" if facts["dynamic"] and facts["declared"] is None else "")
        if "data-finale" in attrs or "world" in facts["cams"].values():
            builds += " (finale)"
        headline = attrs.get("data-title") or facts["scan"].headline or ""
        rows.append((number, act_name, kind, headline[:60], builds, attrs.get("data-minutes", "")))
    head = ("#", "Act", "Archetype", "Headline", "Builds", "Min")
    widths = [max(len(str(r[i])) for r in [head, *rows]) for i in range(len(head))]
    line = lambda r: "  ".join(str(v).ljust(w) for v, w in zip(r, widths)).rstrip()
    total = sum(float(r[5]) for r in rows if re.fullmatch(r"\d+(\.\d+)?", r[5] or "") and not r[0].startswith("B"))
    positions = sum(int(re.match(r"\d+", r[4])[0]) for r in rows) + len(rows)
    foot = f"{main} main frame{'s' if main != 1 else ''}" + (f", {backups} Q&A backup{'s' if backups != 1 else ''}" if backups else "") + \
        f", {positions} positions (frame × build)" + (f", {total:g} min planned" if total else "")
    return "\n".join([line(head), line(tuple("-" * w for w in widths)), *map(line, rows), "", foot])


def lint(source: str, override: dict | None = None) -> list[str]:
    """Warnings about the frame and build contract: authored builds, cameras, notes, timing and copy length."""
    info = SourceInfo(source)
    config = read_config(source, info, override)
    markup = re.findall(r"<section\b.*?</section>", source, re.S)
    warnings, main = [], []
    backups = 0
    design = config.get("palette") or "base"
    for attrs, frame in zip(info.frames, markup):
        backup = "data-backup" in attrs
        backups += backup
        number = f"B{backups}" if backup else f"{len(main) + 1:02d}"
        facts = frame_facts(attrs, frame)
        scan, raw, cams, authored, declared, steps, dynamic = (facts[k] for k in
            ("scan", "raw", "cams", "authored", "declared", "steps", "dynamic"))
        title = attrs.get("data-title") or scan.headline or ""
        label = f"Frame {number}" + (f" ({title[:40]})" if title else "")
        if declared is not None and authored > declared:
            warnings.append(f"{label}: builds up to {authored} are authored but data-steps is {declared}, "
                            f"so build {declared + 1}{'–' + str(authored) if authored > declared + 1 else ''} never shows")
        if not dynamic:
            def cam(k):
                return json.dumps(cams.get(k, [0, 0, 1]))
            dead = [k for k in range(1, steps + 1)
                    if k not in scan.reveals and k not in scan.hides and k not in scan.focus
                    and not any(test(k) != test(k - 1) for test, _ in scan.hls) and cam(k) == cam(k - 1)]
            if dead:
                warnings.append(f"{label}: build {', '.join(map(str, dead))} changes nothing on screen "
                                f"(no data-step, data-hl, focus or camera change)")
        if isinstance(raw, list) and len(raw) > steps + 1:
            warnings.append(f"{label}: data-cams has {len(raw)} entries but the frame has {steps + 1} positions (0–{steps})")
        elif cams and max(cams) > steps:
            warnings.append(f"{label}: data-cams sets build {max(cams)} but the last build is {steps}")
        late = sorted({b for b in scan.beats if b > steps})
        if late:
            warnings.append(f"{label}: notes for build {', '.join(map(str, late))} but the last build is {steps}")
        classes = attrs.get("class", "").split()
        cover = backup or not main or {"a-title"} & set(classes) or any(c.startswith("pt-") for c in classes) or "data-finale" in attrs
        if scan.headline and not cover and not 4 <= words(scan.headline) <= 10:
            warnings.append(f"{label}: headline has {words(scan.headline)} words; aim for 4–10 (STORY.md)")
        if {"a-title"} & set(classes) or "pt-horizon" in classes:
            big = TitleScan(frame)
            fs = re.search(r"--fs\s*:\s*([\d.]+)px", attrs.get("style") or "")
            size = big.size or (float(fs.group(1)) if fs else TITLE_SIZE)
            if big.text and big.text.strip() and title_lines(big.text, size * TITLE_MIN, design) > 2:
                shown = " ".join(big.text.split())
                warnings.append(f"{label}: title “{shown[:60]}{'…' if len(shown) > 60 else ''}” needs three lines even at "
                                f"its smallest size in the {design} design and runs into the subtitle; shorten it")
        if scan.takeaway and not 8 <= words(scan.takeaway) <= 16:
            warnings.append(f"{label}: takeaway has {words(scan.takeaway)} words; aim for 8–16 (STORY.md)")
        if not backup:
            main.append((label, attrs, " ".join(c for c in classes if c not in ("frame", "deck-modern"))))
    for (_, _, before), (label, _, kind) in zip(main, main[1:]):
        if kind and kind == before:
            warnings.append(f"{label}: same archetype as the frame before ({kind}); vary neighbouring frames")
    acts = [a for a in config.get("acts") or [] if not (isinstance(a, dict) and
            str(a.get("k", "")).strip().lower() in ("prologue", "epilogue"))]
    if config.get("acts") and not 2 <= len(acts) <= 5:
        warnings.append(f"The story has {len(acts)} act{'s' if len(acts) != 1 else ''} between Prologue and Epilogue; "
                        "aim for 2–5 (STORY.md)")
    timed = [attrs for _, attrs, _ in main if "data-minutes" in attrs]
    if timed and len(timed) < len(main):
        missing = [label.split(" (")[0].replace("Frame ", "") for label, attrs, _ in main if "data-minutes" not in attrs]
        warnings.append(f"data-minutes is set on {len(timed)} of {len(main)} main frames; missing on {', '.join(missing)}")
    talk = config.get("talk") if isinstance(config.get("talk"), dict) else {}
    planned = talk.get("minutes")
    if timed and len(timed) == len(main) and isinstance(planned, (int, float)) and planned > 0:
        total = sum(float(attrs["data-minutes"]) for attrs in timed if re.fullmatch(r"\d+(\.\d+)?", attrs["data-minutes"].strip()))
        if abs(total - planned) > planned * 0.1:
            warnings.append(f"Frame minutes add up to {total:g} but talk.minutes is {planned:g}")
    # Text contrast of the selected design and any deck-specific palettes (bundled ones are checked in tests).
    try:
        registry = load_registry(ASSETS / "palettes.json", config.get("palettes"))
        ids = {config.get("palette", "base"), *(config.get("palettes") or {})} & set(registry)
        if ids:
            warnings += [f"Contrast: {line}" for line in contrast_findings(registry, sorted(ids))]
    except (ValueError, TypeError):
        pass  # an invalid registry is reported by build()
    return warnings


def read_config(source: str, info: SourceInfo, override: dict | None = None) -> dict:
    match = re.search(r'<script\b[^>]*\bid=[\'\"]deck-config[\'\"][^>]*>(.*?)</script>', source, re.S)
    config = json.loads(match[1]) if match else {}
    if override:
        config.update(override)
    title = re.search(r"<title[^>]*>(.*?)</title>", source, re.S)
    config.setdefault("title", html.unescape(title[1]) if title else "Presentation")
    config.setdefault("id", re.sub(r"[^a-z0-9]+", "-", config["title"].lower()).strip("-") or "deck")
    config.setdefault("acts", json.loads(info.stage.get("data-acts", "[]")))
    config.setdefault("transition", info.stage.get("data-transition", "glide"))
    config.setdefault("brand", {"name": "EPAM", "label": config["title"]})
    config.setdefault("finale", {"text": "The closing line.", "credits": ""})
    config.setdefault("palette", "base")
    return config


def validate_backups(info: SourceInfo, config: dict) -> None:
    targets = set()
    for index, frame in enumerate(info.frames):
        if "data-backup" not in frame:
            if targets:
                raise ValueError("Put all Q&A backup frames after the main story")
            continue
        if index == 0:
            raise ValueError("Q&A backups need at least one main frame before them")
        target = frame.get("id") or ""
        if not target or re.search(r"\s", target) or info.ids.count(target) != 1:
            raise ValueError("Each Q&A backup frame needs a unique, nonempty id without spaces")
        cams = json.loads(frame["data-cams"]) if "data-cams" in frame else []
        shots = cams.values() if isinstance(cams, dict) else cams if isinstance(cams, list) else [cams]
        if "data-finale" in frame or "world" in shots:
            raise ValueError(f"Q&A backup {target!r} cannot contain the finale")
        targets.add(target)
    talk = config.get("talk")
    qa = talk.get("qa") if isinstance(talk, dict) else None
    requested = info.backup_links + [
        item["goto"] for item in (qa if isinstance(qa, list) else [])
        if isinstance(item, dict) and "goto" in item
    ]
    for target in requested:
        if not isinstance(target, str) or target not in targets:
            raise ValueError(f"Q&A target {target!r} does not match a backup frame id")


def validate_world(config: dict, frame_count: int) -> None:
    def finite(value):
        return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)

    for act in config["acts"]:
        if "width" in act and (not finite(act["width"]) or act["width"] <= 0):
            raise ValueError("Act width must be a finite positive number")
    world = config.get("world", {})
    if not isinstance(world, dict):
        raise ValueError("world must be an object")
    if "finale" in world:
        camera = world["finale"]
        if not isinstance(camera, dict) or not all(finite(camera.get(k)) for k in ["x", "y", "s"]) or camera["s"] <= 0:
            raise ValueError("world.finale needs finite x/y and a positive scale s")
    if "thread" in world and not isinstance(world["thread"], str):
        raise ValueError("world.thread must be an SVG path string")
    if "showActsOnZoom" in world and not isinstance(world["showActsOnZoom"], bool):
        raise ValueError("world.showActsOnZoom must be boolean")
    height = world.get("labelLineHeight", "normal")
    if height != "normal" and (not finite(height) or height <= 0):
        raise ValueError("world.labelLineHeight must be normal or a positive number")
    minimap = world.get("minimap", {})
    if not isinstance(minimap, dict):
        raise ValueError("world.minimap must be an object")
    if "viewBox" in minimap:
        box = minimap["viewBox"]
        if not isinstance(box, list) or len(box) != 4 or not all(finite(v) for v in box) or min(box[2:]) <= 0:
            raise ValueError("Minimap viewBox needs four finite numbers and a positive width/height")
    for key in ["frameStroke", "viewStroke", "pathStroke", "radius"]:
        if key in minimap and (not finite(minimap[key]) or minimap[key] < 0 or (key != "radius" and minimap[key] == 0)):
            raise ValueError(f"Invalid minimap {key}")
    if "preserveAspectRatio" in minimap and not re.fullmatch(r"none|x(Min|Mid|Max)Y(Min|Mid|Max)( (meet|slice))?", str(minimap["preserveAspectRatio"])):
        raise ValueError("Invalid minimap preserveAspectRatio")
    auras = world.get("auras", [])
    if not isinstance(auras, list) or len(auras) > frame_count:
        raise ValueError("world.auras must have at most one entry per frame")
    for aura in auras:
        if not isinstance(aura, dict) or not finite(aura.get("size")) or aura["size"] <= 0 or not finite(aura.get("alpha")) or not 0 <= aura["alpha"] <= 1 or not isinstance(aura.get("color"), str) or not aura["color"].strip():
            raise ValueError("Each aura needs a color, positive size, and alpha between 0 and 1")


ICON_REF = re.compile(r'(\bhref=")icon:([a-z0-9-]+)(")')


def expand_icons(source: str) -> str:
    """Replace href="icon:<name>" with the data URI of assets/icons/<name>.svg.

    Archetypes reference icons by name so agents read a few bytes instead of a
    base64 payload; the offline output still embeds every icon it uses.
    """
    icons = (ASSETS / 'icons').resolve()

    def data_uri(match):
        file = (icons / f'{match[2]}.svg').resolve()
        if not file.is_relative_to(icons) or not file.is_file():
            known = ', '.join(sorted(p.stem for p in icons.glob('*.svg')))
            raise ValueError(f'Unknown icon "icon:{match[2]}"; available: {known}')
        return f'{match[1]}data:image/svg+xml;base64,{b64encode(file.read_bytes()).decode("ascii")}{match[3]}'

    return ICON_REF.sub(data_uri, source)


TRANSITIONS = ("glide", "swoop", "whip", "zoom", "wipe", "iris")
MOTION_STYLES = ("restrained", "cinematic", "dramatic")
EASE_NAMES = ("linear", "in", "out", "inout", "soft", "expo", "expoio", "back", "snap")
MOVE_PRESETS = ("push", "settle", "orbit-left", "orbit-right", "dutch-left", "dutch-right",
                "drift", "drift-left", "snap")
MASKS = ("wipe-l", "wipe-r", "wipe-up", "wipe-down", "curtain", "diag", "iris")
KINETIC = ("chars", "wave", "drop", "settle", "decode")
SHOT_KEYS = {"move", "x", "y", "dx", "dy", "s", "roll", "ease", "dur", "arc", "drift", "hold"}
SHOT_RANGES = {"s": (0.2, 8), "roll": (-15, 15), "arc": (-2, 2), "dur": (100, 10000)}


def _number(value, where, low=None, high=None):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"{where} must be a finite number")
    if low is not None and not low <= value <= high:
        raise ValueError(f"{where} must be between {low} and {high}")


def validate_shot(shot, where: str) -> None:
    """Validate one data-cams entry in its object or preset-name form (arrays and "world" are legacy)."""
    if isinstance(shot, str):
        if shot != "world" and shot not in MOVE_PRESETS:
            raise ValueError(f"{where}: unknown move {shot!r}; choose {', '.join(MOVE_PRESETS)}")
        return
    if not isinstance(shot, dict):
        return
    unknown = sorted(set(shot) - SHOT_KEYS)
    if unknown:
        raise ValueError(f"{where}: unknown shot key(s) {', '.join(unknown)}; allowed: {', '.join(sorted(SHOT_KEYS))}")
    if "move" in shot and shot["move"] not in MOVE_PRESETS:
        raise ValueError(f"{where}: unknown move {shot['move']!r}; choose {', '.join(MOVE_PRESETS)}")
    for key in ("x", "y", "dx", "dy"):
        if key in shot:
            _number(shot[key], f"{where}: {key}")
    for key, (low, high) in SHOT_RANGES.items():
        if key in shot:
            _number(shot[key], f"{where}: {key}", low, high)
    ease = shot.get("ease")
    if ease is not None and ease not in EASE_NAMES:
        if not (isinstance(ease, list) and len(ease) == 4):
            raise ValueError(f"{where}: ease must be one of {', '.join(EASE_NAMES)} or four cubic-bezier numbers")
        for n in ease:
            _number(n, f"{where}: ease")
        if not (0 <= ease[0] <= 1 and 0 <= ease[2] <= 1):
            raise ValueError(f"{where}: cubic-bezier x values must be between 0 and 1")
    drift = shot.get("drift")
    if isinstance(drift, dict):
        for key, value in drift.items():
            if key not in ("x", "y", "s", "r", "ms"):
                raise ValueError(f"{where}: unknown drift key {key!r}")
            _number(value, f"{where}: drift {key}")
    elif drift is not None and not isinstance(drift, bool):
        raise ValueError(f"{where}: drift must be true, false or an object")
    hold = shot.get("hold")
    if hold is not None:
        if not isinstance(hold, dict) or set(hold) - {"ms", "x", "y", "s", "roll"}:
            raise ValueError(f"{where}: hold takes ms, x, y, s and roll")
        for key, value in hold.items():
            _number(value, f"{where}: hold {key}")


def validate_cameras(frame: dict, number: int) -> None:
    """Reject a frame whose data-cams cannot match its data-steps (ENGINE.md, frame contract)."""
    if "data-cams" in frame:
        shots = json.loads(frame["data-cams"])
        for shot in (shots.values() if isinstance(shots, dict) else shots if isinstance(shots, list) else [shots]):
            validate_shot(shot, f"Frame {number}")
    if frame.get("data-transition", "glide") not in TRANSITIONS:
        raise ValueError(f"Frame {number}: data-transition must be one of {', '.join(TRANSITIONS)}")
    if "data-steps" not in frame or "data-cams" not in frame:
        return
    try:
        steps = int(frame["data-steps"])
    except ValueError:
        raise ValueError(f"Frame {number}: data-steps must be an integer, got {frame['data-steps']!r}")
    cams = json.loads(frame["data-cams"])
    # data-finale legitimately adds one trailing world shot.
    allowed = {steps + 1, steps + 2} if "data-finale" in frame else {steps + 1}
    if isinstance(cams, list) and len(cams) not in allowed:
        raise ValueError(
            f"Frame {number}: data-steps={steps} needs {steps + 1} data-cams shots, found {len(cams)}")
    if isinstance(cams, dict):
        bad = [key for key in cams if not key.isdigit() or int(key) > max(allowed) - 1]
        if bad:
            raise ValueError(f"Frame {number}: data-cams keys {bad} are outside steps 0-{steps}")


def validate_matches(info) -> None:
    """Every data-match name must appear in exactly two consecutive main frames."""
    for name, frames in info.matches.items():
        if len(frames) != 2 or frames[1] - frames[0] != 1:
            where = ", ".join(str(n + 1) for n in frames)
            raise ValueError(f"data-match {name!r} must appear in exactly two consecutive frames (found in frame {where})")
        if any("data-backup" in info.frames[n] for n in frames):
            raise ValueError(f"data-match {name!r} cannot be used in a Q&A backup frame")



NOTES_BLOCK = re.compile(r"<aside\b[^>]*\bclass=(['\"])[^'\"]*\bnotes\b[^'\"]*\1[^>]*>.*?</aside>", re.S | re.I)
COMMENT = re.compile(r"<!--.*?-->", re.S)
CUE_ATTR = re.compile(r"\sdata-cue=(?:\"[^\"]*\"|'[^']*'|[^\s>]+)", re.I)


def plain(markup: str) -> str:
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", markup)).split())


def audience_secrets(frames: list[str], config: dict) -> list[str]:
    """Presenter-only text that must not survive in a shareable file: notes and the talk records."""
    found = []
    for frame in frames:
        for block in NOTES_BLOCK.finditer(frame):
            inner = re.sub(r"^<aside\b[^>]*>|</aside>$", "", block[0], flags=re.I)
            found += [plain(part) for part in re.split(r"(?i)</?(?:p|div|li)\b[^>]*>", inner)]
    talk = config.get("talk") if isinstance(config.get("talk"), dict) else {}

    def strings(value):
        if isinstance(value, str):
            yield value
        elif isinstance(value, dict):
            for item in value.values():
                yield from strings(item)
        elif isinstance(value, list):
            for item in value:
                yield from strings(item)
    for item in talk.get("qa") or []:
        if isinstance(item, dict):
            found += [str(item.get(k, "")) for k in ("question", "q", "answer", "a")]
    for item in talk.get("facts") or []:
        if isinstance(item, dict):
            found += [str(item.get(k, "")) for k in ("quote", "source")]
    found += list(strings(talk.get("prep"))) + list(strings(talk.get("sources")))
    # Short strings (a number, a name) appear legitimately on slides; check sentences only.
    return sorted({" ".join(text.split()) for text in found if len(" ".join(text.split())) >= 24})


def strip_private(frame: str) -> str:
    return CUE_ATTR.sub("", COMMENT.sub("", NOTES_BLOCK.sub("", frame)))


def audience_guard(document: str, secrets: list[str]) -> None:
    """Refuse to write an audience file that still carries presenter material in a hidden place."""
    body = document.split("<body>", 1)[1].split('<script type="application/json" id="deck-config">', 1)[0]
    config_text = re.search(r'<script type="application/json" id="deck-config">(.*?)</script>', document, re.S)[1]
    problems = []
    if NOTES_BLOCK.search(body):
        problems.append("speaker notes (aside.notes)")
    if CUE_ATTR.search(body):
        problems.append("data-cue attributes")
    if COMMENT.search(body):
        problems.append("HTML comments in the frames")
    config = json.loads(config_text)
    if "talk" in config:
        problems.append("talk data in deck-config")
    hidden = " ".join([json.dumps(config, ensure_ascii=False),
                       *(html.unescape(v) for v in re.findall(r"\s[\w:.-]+=\"([^\"]*)\"", body)),
                       *(html.unescape(v) for v in re.findall(r"\s[\w:.-]+='([^']*)'", body))])
    hidden = " ".join(hidden.split())
    problems += [f"presenter text in an attribute or the config: {text[:60]!r}" for text in secrets if text in hidden]
    if problems:
        raise ValueError("Audience build stopped; it would still contain " + "; ".join(problems))


def build(source: str, override: dict | None = None, *, comparison_designs=None, audience: bool = False,
          keep_internal_fonts: bool = False) -> str:
    source = expand_icons(source)
    info = SourceInfo(source)
    frames = re.findall(r"<section\b.*?</section>", source, re.S)
    if not frames or len(frames) != len(info.frames):
        raise ValueError("Expected non-nested <section class=\"frame\"> elements")
    if any("frame" not in frame.get("class", "").split() for frame in info.frames):
        raise ValueError("Every top-level section must be a frame")
    config = read_config(source, info, override)
    if audience:
        secrets = audience_secrets(frames, config)
        frames = [strip_private(frame) for frame in frames]
        config.pop("talk", None)
        config["audience"] = True
    palettes = load_registry(ASSETS / 'palettes.json', config.get('palettes'))
    if not isinstance(config['palette'], str) or config['palette'] not in palettes:
        raise ValueError('Unknown palette; choose ' + ', '.join(palettes))
    if 'mode' in config and config['mode'] not in ('dark', 'light'):
        raise ValueError('mode must be dark or light')
    if type(config.get('allDesignAssets', False)) is not bool:
        raise ValueError('allDesignAssets must be boolean')
    if config["transition"] not in TRANSITIONS:
        raise ValueError("transition must be one of " + ", ".join(TRANSITIONS))
    if "motion" in config and config["motion"] not in MOTION_STYLES:
        raise ValueError("motion must be one of " + ", ".join(MOTION_STYLES))
    if not config["acts"]:
        raise ValueError("Define acts in deck-config or #stage[data-acts]")
    validate_backups(info, config)
    validate_matches(info)
    validate_world(config, len(info.frames))
    for number, frame in enumerate(info.frames, 1):
        act = int(frame.get("data-act", 0))
        if not 0 <= act < len(config["acts"]):
            raise ValueError(f"Frame act {act} is not defined")
        validate_cameras(frame, number)
    # Keep source-specific CSS, but use the bundled fonts consistently.
    source_css = "\n".join(text for attrs, text in re.findall(r"<style\b([^>]*)>(.*?)</style>", source, re.S)
                           if "data-deck-style" not in attrs or re.search(r'data-deck-style=[\'\"]source[\'\"]', attrs))
    source_css = LEGACY_MARK_RULE.sub(
        lambda rule: '' if sha256(rule[1].encode('ascii')).hexdigest() in LEGACY_MARKS else rule[0],
        source_css,
    )
    source_css = re.sub(r"@font-face\s*\{[^}]*\}\s*", "", source_css).strip()
    styles = [
        ("components", (ASSETS / "components.css").read_text(encoding="utf-8")),
        ("source", source_css),
        ("heritage", (ASSETS / "heritage.css").read_text(encoding="utf-8")),
        ("compatibility", (ASSETS / "compatibility.css").read_text(encoding="utf-8")),
        ("motion", (ASSETS / "motion.css").read_text(encoding="utf-8")),
        ("palettes", (ASSETS / "palettes.css").read_text(encoding="utf-8")),
    ]
    if any(not text.strip() for name, text in styles if name != "source"):
        raise ValueError("Shared style assets must not be empty")
    title = html.escape(config["title"])
    # JSON is embedded as raw text, so escape HTML delimiters as JSON escapes.
    config_text = json.dumps(config, ensure_ascii=False, indent=2).replace("<", "\\u003c").replace(">", "\\u003e").replace("&", "\\u0026")
    css = "\n".join(f'<style data-deck-style="{name}">\n{bridge_css(text) if name != "palettes" else text}\n</style>' for name, text in styles if text.strip())
    css += '\n<style data-deck-style="palette-tokens">\n' + palette_css(palettes) + '\n</style>'
    artifact_designs = comparison_designs
    if artifact_designs is None:
        artifact_designs = palettes if config.get('allDesignAssets') else [config['palette']]
    css = '\n'.join([css, *design_artifact_styles(artifact_designs, audience and not keep_internal_fonts)])
    from palettes import HEX_ROLE, RGB_ROLE
    palette_data = json.dumps({'palettes': palettes, 'hexRoles': HEX_ROLE, 'rgbRoles': RGB_ROLE,
                               'artifactScope': 'design'}, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    selected = palettes[config['palette']]
    palette_attrs = f'data-palette="{config["palette"]}" data-palette-treatment="{selected["treatment"]}"'
    mode_class = ' class="light"' if config.get('mode', selected['defaultMode']) == 'light' else ''
    transition = html.escape(config["transition"], quote=True)
    runtime = (ASSETS / "palette-runtime.js").read_text(encoding="utf-8") + '\n' + (ASSETS / "runtime.js").read_text(encoding="utf-8")
    frames_html = "\n".join(frames)
    document = f'''<!doctype html>
<html lang="en" {palette_attrs}{mode_class}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="generator" content="deck-heritage 2.6.0 (cinematic-deck 1.2 + HrashidSkills)">
{css}
</head><body><div id="viewport"><div id="stage" data-transition="{transition}"><div id="world">
{frames_html}
</div></div></div>
<script type="application/json" id="deck-config">{config_text}</script>
<script type="application/json" id="deck-palettes">{palette_data}</script>
<script data-deck-preview="1">{runtime}</script>
</body></html>
'''
    if audience:
        audience_guard(document, secrets)
    return document


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path, nargs="?", help="Built deck (not needed with --outline)")
    parser.add_argument("--config", type=Path, help="JSON configuration merged over source metadata")
    parser.add_argument("--palette", "--design", dest="palette", help="Design id (see apply_design.py --list-designs for bundled choices)")
    parser.add_argument("--all-design-assets", action="store_true",
                        help="Embed artwork and fonts for every design so C switches full designs")
    parser.add_argument("--audience", action="store_true",
                        help="Shareable file: drop speaker notes, cues and talk data (facts, Q&A, prep, sources) "
                             "and the presenter view; stop if any of it would remain")
    parser.add_argument("--keep-internal-fonts", action="store_true",
                        help="With --audience: keep fonts licensed for internal use (every recipient is inside the organisation)")
    parser.add_argument("--strict", action="store_true", help="Treat build-contract warnings as errors")
    parser.add_argument("--outline", action="store_true",
                        help="Print one row per frame (number, act, archetype, headline, builds, minutes) and exit")
    args = parser.parse_args()
    if not args.outline and args.output is None:
        parser.error("output is required unless --outline is given")
    try:
        config = json.loads(args.config.read_text(encoding="utf-8")) if args.config else {}
        if args.palette:
            config['palette'] = args.palette
        if args.all_design_assets:
            config['allDesignAssets'] = True
        source = args.source.read_text(encoding="utf-8")
        if args.outline:
            print(outline(source, config))
            return
        result = build(source, config, audience=args.audience, keep_internal_fonts=args.keep_internal_fonts)
        warnings = lint(source, config)
    except (ValueError, OSError) as exc:
        parser.exit(1, f"build_deck: {exc}\n")
    for warning in warnings:
        print(f"warning: {warning}", file=sys.stderr)
    if warnings and args.strict:
        parser.exit(1, f"build_deck: {len(warnings)} warning(s) with --strict; nothing written\n")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(result, encoding="utf-8")
    if args.audience:
        info = SourceInfo(source)
        merged = read_config(source, info, config)
        designs = list(load_registry(ASSETS / "palettes.json", merged.get("palettes"))) if merged.get("allDesignAssets") else [merged["palette"]]
        dropped = internal_fonts(designs)
        if dropped and not args.keep_internal_fonts:
            print(f"note: left out {len(dropped)} font file(s) licensed for internal use; text uses the bundled open fonts. "
                  "Add --keep-internal-fonts only when every recipient is inside the organisation.", file=sys.stderr)
    kind = "audience file" if args.audience else "presenter file"
    print(f"Built {args.output} ({kind}, {len(result.encode()):,} bytes)")


if __name__ == "__main__":
    main()
