"""Refresh profile/icons.json from the Simple Icons CDN (CC0 path data + brand colour).

render.py only reads icons.json, so the daily Action never needs the network for icons.
Run this by hand when you add a technology or platform:

    python profile/fetch_icons.py

Brands that Simple Icons no longer ships (MATLAB, Photoshop, LinkedIn) are listed in
MONOGRAMS and drawn by render.py as a lettered tile in the brand colour.
"""
from __future__ import annotations

import json
import re
import urllib.request
from pathlib import Path

OUT = Path(__file__).resolve().parent / "icons.json"

SLUGS = [
    # stack
    "c", "cplusplus", "openjdk", "python", "javascript", "typescript", "kotlin", "dart",
    "html5", "css", "react", "nextdotjs", "nodedotjs", "express", "tailwindcss", "bootstrap", "mongodb",
    "android", "flutter", "firebase", "unity",
    "arduino", "espressif", "opencv",
    "figma", "git", "linux", "postman",
    # platforms
    "github", "x", "stackoverflow", "discord", "codechef", "hackerrank", "codeforces", "leetcode",
    "hackerearth", "geeksforgeeks", "topcoder", "buymeacoffee", "netlify", "huggingface",
]
MONOGRAMS = {
    "matlab": {"text": "M", "hex": "E16737"},
    "photoshop": {"text": "Ps", "hex": "31A8FF"},
    "linkedin": {"text": "in", "hex": "0A66C2"},
}


def fetch(slug: str) -> dict:
    req = urllib.request.Request(f"https://cdn.simpleicons.org/{slug}", headers={"User-Agent": "profile-icons"})
    svg = urllib.request.urlopen(req, timeout=20).read().decode()
    path = re.search(r'<path[^>]*\sd="([^"]+)"', svg).group(1)
    hexm = re.search(r'fill="#([0-9A-Fa-f]{6})"', svg)
    title = re.search(r"<title>([^<]+)</title>", svg)
    return {"title": title.group(1) if title else slug, "hex": hexm.group(1).upper() if hexm else "888888", "path": path}


def main():
    icons = {}
    for slug in SLUGS:
        icons[slug] = fetch(slug)
        print(f"{slug:14s} #{icons[slug]['hex']}  {icons[slug]['title']}")
    data = {"source": "https://simpleicons.org (CC0-1.0); brand marks belong to their owners",
            "icons": icons, "monograms": MONOGRAMS}
    OUT.write_text(json.dumps(data, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT.name}: {len(icons)} icons + {len(MONOGRAMS)} monograms")


if __name__ == "__main__":
    main()
