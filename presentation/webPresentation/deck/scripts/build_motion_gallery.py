#!/usr/bin/env python3
"""Build the offline motion gallery: one frame per camera move, content primitive, transition and atmosphere layer."""
import argparse
from pathlib import Path

from build_deck import ASSETS, build

ACTS = [
    {"k": "Prologue", "t": "Motion gallery"},
    {"k": "Act I", "t": "Camera moves", "s": "I · Moves"},
    {"k": "Act II", "t": "Content motion", "s": "II · Content"},
    {"k": "Act III", "t": "Transitions", "s": "III · Cuts"},
    {"k": "Act IV", "t": "Atmosphere", "s": "IV · Mood"},
    {"k": "Epilogue", "t": "Roll credits"},
]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", nargs="?", type=Path, default=ASSETS / "motion-gallery.html")
    parser.add_argument("--design", default="base", help="Bundled design ID (palette caps its atmosphere)")
    parser.add_argument("--motion", default="dramatic", help="Motion style: restrained, cinematic or dramatic")
    args = parser.parse_args()
    source = (ASSETS / "sources/motion-gallery.html").read_text(encoding="utf-8")
    html = build(source, {
        "id": "deck-motion-gallery",
        "title": "Motion gallery",
        "acts": ACTS,
        "brand": {"name": "Deck", "label": "Motion gallery"},
        "transition": "glide",
        "motion": args.motion,
        "palette": args.design,
        "finale": {"text": "Moves, primitives, transitions and atmosphere. <b>One attribute each.</b>", "credits": "See MOTION.md"},
    })
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(html, encoding="utf-8")
    print(f"Built {args.output} ({args.motion} motion, {args.design} design)")


if __name__ == "__main__":
    main()
