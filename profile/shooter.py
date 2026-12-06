"""Render the contribution space shooter (it replaces the snake) from profile/data.json.

    python profile/shooter.py          # → profile/cards/shooter-dark.webp and shooter-light.webp

The game is gh-space-shooter by Zane Chen (MIT), vendored in profile/vendor/space_shooter with the
changes listed in its NOTICE.md, so nothing here depends on a third-party service or Action.
Every enemy is one day of the public contributions calendar and its hit points are GitHub's 0-4
contribution level for that day. Needs Pillow only. Run render.py first so data.json is current.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = Path(os.environ.get("CARDS_OUT") or HERE / "cards")
sys.path.insert(0, str(HERE / "vendor"))

from space_shooter.constants import NUM_WEEKS  # noqa: E402
from space_shooter.game import Animator, RandomStrategy  # noqa: E402
from space_shooter.game.render_context import RenderContext  # noqa: E402

FPS = 40   # upstream default: 50 ms frames (the game clock runs at 1.5x)


def weeks_from(days):
    """The last 52 Sunday-to-Saturday weeks, as the game's ContributionData weeks."""
    by_date = {d: (n, lvl) for d, n, lvl in days}
    last = dt.date.fromisoformat(max(by_date))
    end = last + dt.timedelta(days=6 - (last.weekday() + 1) % 7)       # Saturday of the current week
    start = end - dt.timedelta(days=7 * NUM_WEEKS - 1)                  # a Sunday
    weeks = []
    for w in range(NUM_WEEKS):
        week = []
        for i in range(7):
            day = (start + dt.timedelta(days=7 * w + i)).isoformat()
            n, lvl = by_date.get(day, (0, 0))
            week.append({"date": day, "count": n, "level": lvl})
        weeks.append({"days": week})
    return weeks


def render(theme, data, weeks):
    random.seed(f"{theme}:{json.dumps(weeks)}")      # same calendar → same game → no needless commit
    ctx = RenderContext.circuit(theme)
    active = sum(1 for w in weeks for d in w["days"] if d["level"])
    hp = sum(d["level"] for w in weeks for d in w["days"])
    ctx.title = "Contribution invaders"
    ctx.note = f"{active} active days = enemies · {hp} hit points · last 52 weeks"
    ctx.title_font = str(HERE / "fonts" / "space-grotesk-latin-700-normal.woff")
    ctx.mono_font = str(HERE / "fonts" / "jetbrains-mono-latin-400-normal.woff")
    game = {"username": data["login"], "total_contributions": data["contributions"], "weeks": weeks}
    anim = Animator(game, RandomStrategy(), FPS, render_context=ctx)
    frames = list(anim.generate_frames())
    out = OUT / f"shooter-{theme}.webp"
    out.parent.mkdir(parents=True, exist_ok=True)
    # lossless: flat colours and 1-px stars stay crisp, and unchanged pixels between frames cost nothing
    frames[0].save(out, "WEBP", save_all=True, append_images=frames[1:], duration=anim.frame_duration,
                   loop=0, lossless=True, quality=100, method=4)
    print(f"  wrote {out.name}  {frames[0].size[0]}x{frames[0].size[1]}  {len(frames)} frames  "
          f"{len(frames) * anim.frame_duration / 1000:.1f} s  {out.stat().st_size / 1024:.0f} KB")


def main():
    data = json.loads((HERE / "data.json").read_text(encoding="utf-8"))
    if "days" not in data:
        raise SystemExit("data.json has no per-day calendar yet: run profile/render.py first")
    weeks = weeks_from(data["days"])
    for theme in ("dark", "light"):
        render(theme, data, weeks)


if __name__ == "__main__":
    main()
