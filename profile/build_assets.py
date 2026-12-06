"""Build the optimised media in assets/ from the original renders, videos and photos.

The originals are large (~33 MB) and stay outside the repo; only the exports are committed.
Run from anywhere:

    python profile/build_assets.py                 # originals in ../images (next to the repo)
    python profile/build_assets.py --src D:/images  # or point at them explicitly

Needs Pillow, numpy and ffmpeg on PATH. Re-running overwrites the exports.
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

REPO = Path(__file__).resolve().parent.parent
ASSETS = REPO / "assets"

# Renders are 2752x1536. Windows were measured so the subject fits and the
# generator's corner mark stays outside every crop.
PORTRAIT_BOX = (665, 111, 2090, 1536)   # square, chest-up
FULLBODY_BOX = (930, 0, 1830, 1536)     # 900x1536, whole figure

# Photos: 3:5 portrait windows. cx = horizontal centre (fraction of width) for
# wide-ish photos, ytop = top edge (fraction of height) for the very tall ones.
PHOTOS = {
    # dark-mode set (night shoot)
    "night-street":   ("IMG_20261114_000821_435-01.jpeg", 0.47, None),
    "walkway":        ("IMG_20261114_000140_110-01.jpeg", 0.50, None),
    "lift-selfie":    ("IMG_20261114_000024_130-01.jpeg", 0.55, None),
    # light-mode set (day shoot)
    "day-tower":      ("IMG_20261122_085709-01.jpeg", 0.50, 0.222),
    "overcast-rail":  ("IMG_20261113_235745_786-03.jpeg", 0.55, None),
    "day-tower-pose": ("IMG_20261122_085756-01.jpeg", 0.50, 0.222),
}
PHOTO_SIZE = (360, 600)   # shown at ~180x300 CSS px inside the polaroid card (2x for retina)

# Backdrop matching. The dark renders sit on pure black and the light ones on ~#F3F3F5;
# lifting / whitening them to the colour they are shown on makes the feathered edge vanish.
CARD_BG_DARK = (11, 15, 20)    # #0B0F14, Circuit Lab card background (stills live inside cards)
PAGE_BG_DARK = (13, 17, 23)    # #0D1117, GitHub dark page (the intro sits directly on the page)


def edge_alpha(size, left, right, top, bottom, blur):
    """Alpha mask that is opaque in the middle and fades to 0 over the given edge fractions."""
    w, h = size

    def ramp(n, a, b):
        t = (np.arange(n) + 0.5) / n
        lo = np.clip(t / a, 0, 1) if a else np.ones(n)
        hi = np.clip((1 - t) / b, 0, 1) if b else np.ones(n)
        r = np.minimum(lo, hi)
        return r * r * (3 - 2 * r)          # smoothstep

    a = np.outer(ramp(h, top, bottom), ramp(w, left, right))
    m = Image.fromarray((a * 255).round().astype("uint8"), "L")
    return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m


def match_backdrop(im, theme):
    """Dark: map black to the card colour. Light: map the measured backdrop to pure white."""
    a = np.asarray(im).astype(np.float32)
    rgb = a[..., :3]
    if theme == "dark":
        lo = np.array(CARD_BG_DARK, np.float32)
        rgb = lo + rgb * (255 - lo) / 255
    else:
        border = np.concatenate([rgb[:20].reshape(-1, 3), rgb[-20:].reshape(-1, 3),
                                 rgb[:, :20].reshape(-1, 3), rgb[:, -20:].reshape(-1, 3)])
        wp = np.median(border, 0)
        rgb = rgb * (255 / np.maximum(wp, 1))
    a[..., :3] = np.clip(rgb, 0, 255)
    return Image.fromarray(a.round().astype(np.uint8), im.mode)


def save_webp(im, out, quality):
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, "WEBP", quality=quality, method=6)   # no exif=/xmp= → no metadata written
    print(f"  {out.relative_to(REPO)}  {im.size[0]}x{im.size[1]}  {out.stat().st_size / 1024:.0f} KB")


def portrait(src, out, theme):
    im = Image.open(src).convert("RGBA").crop(PORTRAIT_BOX).resize((600, 600), Image.LANCZOS)
    im = match_backdrop(im, theme)
    w, h = im.size
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).ellipse((w * .06, h * .02, w * .94, h * 1.25), fill=255)  # open at the bottom
    im.putalpha(mask.filter(ImageFilter.GaussianBlur(w * .06)))
    save_webp(im, out, 82)


def fullbody(src, out, theme):
    im = Image.open(src).convert("RGBA").crop(FULLBODY_BOX).resize((470, 800), Image.LANCZOS)
    im = match_backdrop(im, theme)
    im.putalpha(edge_alpha(im.size, .16, .16, .05, .03, 4))
    save_webp(im, out, 82)


def photo(src, out, cx, ytop, ar=3 / 5):
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")   # upright, then drop all metadata
    W, H = im.size
    if W / H > ar:                       # too wide → keep full height
        w, h = round(H * ar), H
        x0, y0 = min(max(0, round(cx * W - w / 2)), W - w), 0
    else:                                # too tall → keep full width
        w, h = W, round(W / ar)
        x0, y0 = 0, min(max(0, round((ytop or 0) * H)), H - h)
    im = im.crop((x0, y0, x0 + w, y0 + h)).resize(PHOTO_SIZE, Image.LANCZOS)
    save_webp(im, out, 80)


def intro(src, out, tmp, theme):
    """10 s 1280x720 clip → 480x480 animated WebP, transparent feathered edges, plays once."""
    mask = tmp / "edge_mask_480.png"
    edge_alpha((480, 480), .16, .16, .05, .04, 6).save(mask)
    out.parent.mkdir(parents=True, exist_ok=True)
    if theme == "dark":   # black backdrop → GitHub dark page colour
        r, g, b = (c / 255 for c in PAGE_BG_DARK)
        levels = f"colorlevels=romin={r:.3f}:gomin={g:.3f}:bomin={b:.3f},"
    else:                 # ~#F2F2F2 backdrop → white
        levels = "colorlevels=rimax=0.949:gimax=0.949:bimax=0.949,"
    chain = ("[0:v]crop=720:720:280:0,fps=12,scale=480:480:flags=lanczos," + levels + "format=rgba[v];"
             "[1:v]format=gray,scale=480:480[m];[v][m]alphamerge,format=yuva420p")
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(src),
         "-loop", "1", "-framerate", "12", "-t", "10.03", "-i", str(mask), "-an",
         "-filter_complex", chain, "-t", "10.03", "-map_metadata", "-1",
         "-c:v", "libwebp", "-quality", "70", "-compression_level", "4", "-loop", "1", str(out)],
        check=True, timeout=300)
    print(f"  {out.relative_to(REPO)}  480x480  {out.stat().st_size / 1024:.0f} KB")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--src", type=Path, default=REPO.parent / "images", help="folder with the originals")
    ap.add_argument("--skip-video", action="store_true", help="don't re-encode the intro WebPs")
    args = ap.parse_args()
    src = args.src
    if not src.is_dir():
        raise SystemExit(f"originals folder not found: {src}")
    if not args.skip_video and not shutil.which("ffmpeg"):
        raise SystemExit("ffmpeg not on PATH (or pass --skip-video)")

    print("avatar/")
    for t in ("dark", "light"):
        portrait(src / f"hero-portrait-{t}.png", ASSETS / "avatar" / f"portrait-{t}.webp", t)
        fullbody(src / f"fullbody-{t}_1.png", ASSETS / "avatar" / f"fullbody-stage-{t}.webp", t)
        fullbody(src / f"fullbody-{t}.png", ASSETS / "avatar" / f"fullbody-{t}.webp", t)
    print("photos/")
    for name, (fn, cx, ytop) in PHOTOS.items():
        photo(src / fn, ASSETS / "photos" / f"{name}.webp", cx, ytop)
    if not args.skip_video:
        print("intro/")
        with tempfile.TemporaryDirectory() as d:
            intro(src / "f1.mp4", ASSETS / "intro" / "intro-dark.webp", Path(d), "dark")
            intro(src / "f1_1.mp4", ASSETS / "intro" / "intro-light.webp", Path(d), "light")


if __name__ == "__main__":
    main()
