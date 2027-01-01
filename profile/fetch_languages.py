"""Refresh the table of every language GitHub can detect, from GitHub's own Linguist project (MIT).

    python profile/fetch_languages.py            # latest Linguist release
    python profile/fetch_languages.py v9.8.2     # a given release

Writes profile/vendor/fish-tank/lib/linguist.json (each language's type, official colour and group) and
Linguist's licence next to the tank's. lib/animals/which.js picks an animal for every language in the table.
The cards never need the network for this, and a language newer than the table still gets an animal of
its own, so running this by hand once in a while is enough.
"""
from __future__ import annotations

import json
import re
import sys
import urllib.request
from pathlib import Path

TANK = Path(__file__).resolve().parent / "vendor" / "fish-tank"
REPO = "github-linguist/linguist"


def get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "profile-languages"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode()


def parse(text: str) -> dict:
    """languages.yml is regular: a name at column 0, then one `key: value` per line, indented by two."""
    langs, cur = {}, None
    for line in text.splitlines():
        if m := re.match(r"""(["']?)([^#\s-].*?)\1:\s*$""", line):
            cur = langs[m[2]] = {}
        elif cur is not None and (m := re.match(r"  (type|color|group):\s*(.+?)\s*$", line)):
            cur[m[1]] = m[2].strip("\"'")
    return langs


def main():
    tag = sys.argv[1] if len(sys.argv) > 1 else json.loads(get(f"https://api.github.com/repos/{REPO}/releases/latest"))["tag_name"]
    raw = f"https://raw.githubusercontent.com/{REPO}/{tag}"
    langs = parse(get(f"{raw}/lib/linguist/languages.yml"))
    if len(langs) < 700 or langs.get("Python", {}).get("type") != "programming":
        raise SystemExit("languages.yml no longer looks as expected; nothing written")
    rows = []
    for name in sorted(langs, key=str.lower):
        v = langs[name]
        row = [v["type"], v.get("color"), v.get("group")]
        while row[-1] is None:
            row.pop()
        rows.append(f"  {json.dumps(name)}: {json.dumps(row)}")
    head = {"source": f"https://github.com/{REPO} (MIT, see LICENSE-linguist)", "version": tag,
            "columns": ["type", "colour", "group"]}
    out = TANK / "lib" / "linguist.json"
    out.write_text(json.dumps(head)[:-1] + ',\n "languages": {\n' + ",\n".join(rows) + "\n }}\n", encoding="utf-8", newline="\n")
    (TANK / "LICENSE-linguist").write_text(get(f"{raw}/LICENSE"), encoding="utf-8", newline="\n")
    print(f"wrote {out.name}: {len(langs)} languages from Linguist {tag}")


if __name__ == "__main__":
    main()
