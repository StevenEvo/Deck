#!/usr/bin/env python3
"""Fast, browser-free preflight for a deck source or built deck.

Catches the mistakes that otherwise cost a screenshot round: step/camera
mismatches, builds past the last step, leftover starter placeholders, headlines
without a full stop and unconfirmed (flag) specifics.

    python3 lint_deck.py deck.html [--max-steps 6]

Prints one line per finding and exits 1 on errors (warnings do not fail).
"""
from __future__ import annotations

import argparse
import html
from pathlib import Path
import re
import sys

import json

from build_deck import SourceInfo, validate_cameras

BOLD_TRANSITIONS = {"whip", "zoom", "wipe", "iris"}
BOLD_MOVES = {"dutch-left", "dutch-right", "orbit-left", "orbit-right", "snap"}


def is_bold(attrs: dict) -> bool:
    """A frame that arrives with a loud transition or a tilted/banked move."""
    if attrs.get("data-transition") in BOLD_TRANSITIONS:
        return True
    try:
        cams = json.loads(attrs.get("data-cams", "[]"))
    except ValueError:
        return False
    for shot in cams.values() if isinstance(cams, dict) else cams if isinstance(cams, list) else [cams]:
        if isinstance(shot, str) and shot in BOLD_MOVES:
            return True
        if isinstance(shot, dict) and (shot.get("move") in BOLD_MOVES or abs(shot.get("roll", 0)) >= 3 or abs(shot.get("arc", 0)) >= 1):
            return True
    return False

FLAG = "⚑"  # the storyboard's unconfirmed-specific marker
PLACEHOLDERS = (
    "Deck title", "Presenter Name", "The small line above", "One-line promise",
    "The closing line", "Step 1 reveals", "A headline with one", "One sentence of context",
    "The takeaway the frame lands on", "Replace the", "Placeholder",
)
HEADLINE = re.compile(r'<(h[12])\b[^>]*class="[^"]*\b(?:h|p-gov)\b[^"]*"[^>]*>(.*?)</\1>', re.S)


def text_of(fragment: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>|&nbsp;", " ", fragment)).strip()


def lint(source: str, max_steps: int = 6) -> tuple[list[str], list[str]]:
    errors, warnings = [], []
    info = SourceInfo(source)
    sections = re.findall(r"<section\b.*?</section>", source, re.S)
    if not sections:
        return ["no <section class=\"frame\"> found"], []
    flagged = 0
    streak = 0
    for number, (attrs, block) in enumerate(zip(info.frames, sections), 1):
        if "data-backup" in attrs:
            continue
        where = f"frame {number}"
        try:
            validate_cameras(attrs, number)
        except ValueError as exc:
            errors.append(str(exc))
        declared = attrs.get("data-steps")
        built = [int(n) for n in re.findall(r'\bdata-step="(\d+)"', block)]
        if declared is not None and built and max(built) > int(declared):
            errors.append(f"{where}: data-step={max(built)} is beyond data-steps={declared}")
        if declared is not None and int(declared) > max_steps:
            warnings.append(f"{where}: {declared} steps (aim for at most {max_steps})")
        for _, headline in HEADLINE.findall(block):
            line = text_of(headline)
            if len(line.split()) > 1 and not line.endswith((".", "”", '"')):
                warnings.append(f'{where}: headline should end with a full stop: "{line[:60]}"')
        body = text_of(re.sub(r"<(script|style)\b.*?</\1>", "", block, flags=re.S))
        left = [marker for marker in PLACEHOLDERS if marker in body]
        if left:
            warnings.append(f"{where}: placeholder text left in: " + ", ".join(f'"{m}"' for m in left))
        kinetic = len(re.findall(r'class="[^"]*\bkin\b', block))
        if kinetic > 2:
            warnings.append(f"{where}: {kinetic} kinetic-type elements; use it for one headline so it stays special")
        streak = streak + 1 if is_bold(attrs) else 0
        if streak == 3:
            warnings.append(f"{where}: third frame in a row with a bold move or transition; let a calm frame breathe between them")
        flagged += block.count(FLAG)
    if flagged:
        warnings.append(f"{flagged} unconfirmed {FLAG} marker(s) remain; resolve or report them at hand-over")
    return errors, warnings


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("deck", type=Path)
    parser.add_argument("--max-steps", type=int, default=6)
    args = parser.parse_args()
    errors, warnings = lint(args.deck.read_text(encoding="utf-8"), args.max_steps)
    for line in errors:
        print(f"error: {line}")
    for line in warnings:
        print(f"warn:  {line}")
    print(f"{len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
