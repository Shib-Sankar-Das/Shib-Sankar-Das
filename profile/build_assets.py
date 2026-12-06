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
    # light-mode set (daylight, teal sofa: matches the light palette)
    "sofa-glance":    ("IMG20261121123624-01.jpeg", 0.45, None),
    "sofa-talk":      ("IMG20261121123721-01.jpeg", 0.56, None),
    "sofa-lean":      ("IMG20261121123724-01.jpeg", 0.58, None),
}
PHOTO_SIZE = (360, 600)   # shown at ~180x300 CSS px inside the polaroid card (2x for retina)

# ID card photo: the formal passport photo, the same file in both themes. Its plain white backdrop
# is cut out and replaced by a fixed mint studio backdrop that reads on the dark and the light card.
ID_PHOTO = "id.jpg"
ID_SIZE = (300, 400)                                    # 3:4, shown at 100x133 on the badge
ID_HEADROOM = 15                                        # px of backdrop added above the hair (source px)
ID_BACKDROP = ((226, 238, 236), (150, 184, 180))        # centre, edge of a radial gradient

# Intro: the full 16:9 frame. Its backdrop is keyed out and baked onto GitHub's page colour, with
# only a soft edge feather left in the alpha channel, so it melts into the page instead of
# reading as a box. (A per-pixel keyed alpha band-steps under lossy WebP and is 3-4x bigger.)
INTRO_SIZE = (960, 540)
INTRO_FPS = 12
PAGE_BG = {"dark": (13, 17, 23), "light": (255, 255, 255)}   # GitHub's default page colours

# Backdrop matching. The dark renders sit on pure black and the light ones on ~#F3F3F5;
# lifting / whitening them to the colour they are shown on makes the feathered edge vanish.
CARD_BG_DARK = (11, 15, 20)    # #0B0F14, Circuit Lab card background (stills live inside cards)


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


def _box(a, r):
    """Mean over a (2r+1)x(2r+1) box, edges clamped."""
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), mode="edge")
    c = p.cumsum(0).cumsum(1)
    k = 2 * r + 1
    return (c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]) / (k * k)


def _grow(m, n=1):
    """Grow a boolean mask by n pixels (4-connected)."""
    for _ in range(n):
        g = m.copy()
        g[1:] |= m[:-1]; g[:-1] |= m[1:]; g[:, 1:] |= m[:, :-1]; g[:, :-1] |= m[:, 1:]
        m = g
    return m


def white_matte(C, tol=24 / 255):
    """Alpha for a subject shot on a plain white backdrop.

    The backdrop is the near-white area reachable from the border, so white inside the subject
    (eyes, collar highlights) stays opaque. On the 2-3 px edge, each pixel is unmixed against the
    subject colour found just inside it: alpha = how far the pixel sits from white along that line.
    """
    near = (1 - C).max(-1) <= tol
    bg = np.zeros_like(near)
    bg[0] = bg[-1] = True
    bg[:, 0] = bg[:, -1] = True
    bg &= near
    while True:
        grown = _grow(bg) & near
        if (grown == bg).all():
            break
        bg = grown
    fg = ~bg
    edge = (_grow(bg, 2) & fg) | (_grow(fg) & bg)
    inner = fg & ~edge
    F = _box(C * inner[..., None], 5) / np.maximum(_box(inner.astype(np.float32), 5)[..., None], 1e-6)
    D = 1 - F
    d2 = (D * D).sum(-1)
    a = np.where(d2 < .01, fg, np.clip(((1 - C) * D).sum(-1) / np.maximum(d2, 1e-6), 0, 1))
    return np.where(edge, a, fg.astype(np.float32)), bg


def radial(h, w, inner, outer, cy=.34):
    """Studio-style radial gradient, lightest just above the head."""
    y, x = np.mgrid[0:h, 0:w]
    t = np.clip(np.hypot(((x + .5) / w - .5) * w / h, (y + .5) / h - cy) / .78, 0, 1)
    t = t * t * (3 - 2 * t)
    i, o = np.array(inner, np.float32) / 255, np.array(outer, np.float32) / 255
    return i + (o - i) * t[..., None]


def id_photo(src, out):
    """Passport photo → badge photo: white backdrop swapped for the mint one, framed 3:4."""
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")      # upright, then drop all metadata
    W = im.width
    C = np.asarray(im, np.float32) / 255
    C = np.concatenate([np.ones((ID_HEADROOM, W, 3), np.float32), C])  # headroom: plain white, cut out below
    alpha, bg = white_matte(C)
    B = radial(C.shape[0], W, *ID_BACKDROP)
    # linear unmix: pixel = a*subject + (1-a)*white  →  a*subject + (1-a)*backdrop = pixel + (1-a)*(backdrop - white)
    rgb = np.where((bg & (alpha == 0))[..., None], B, C + (1 - alpha[..., None]) * (B - 1))
    rgb = rgb[:round(W * 4 / 3)]                                        # 3:4: trim the shirt at the bottom
    im = Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)).resize(ID_SIZE, Image.LANCZOS)
    save_webp(im, out, 85)


def _smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def _key(frame, theme, feather):
    """Key the studio backdrop to transparency, then bake the result onto the page colour.

    dark : the backdrop is black, so a pixel's brightest channel is its alpha (colour-to-alpha
           from black); faint haze is greyed so film grain does not become colour noise.
    light: the same from white, after the light-grey backdrop and its vignette are pushed to white.
    """
    I = frame.astype(np.float32) / 255
    if theme == "dark":
        I = I * _smooth(I.max(-1, keepdims=True), .015, .06)      # noise floor → exact black
        a = I.max(-1)
        C = I / np.maximum(a[..., None], 1e-4)
        g = C.mean(-1, keepdims=True)
        C = g + (C - g) * _smooth(a, .04, .30)[..., None]
    else:
        D = 1 - I
        D = D * _smooth(D.max(-1, keepdims=True), .13, .24)      # #F0-#F6 backdrop + vignette → white
        a = D.max(-1)
        C = 1 - D / np.maximum(a[..., None], 1e-4)
    bg = np.array(PAGE_BG[theme], np.float32) / 255
    rgb = np.clip(C, 0, 1) * a[..., None] + bg * (1 - a[..., None])
    return (np.dstack([rgb, feather]) * 255 + .5).astype(np.uint8)


def intro(src, out, theme):
    """10 s 1280x720 clip → 960x540 animated WebP that blends into the page, plays once."""
    W, H = INTRO_SIZE
    x, y = (np.arange(W) + .5) / W, (np.arange(H) + .5) / H
    feather = np.outer(np.minimum(_smooth(y, 0, .08), _smooth(1 - y, 0, .10)),
                       np.minimum(_smooth(x, 0, .10), _smooth(1 - x, 0, .10)))
    denoise = "hqdn3d=3:2:6:5" if theme == "dark" else "hqdn3d=2:1.5:4:3"
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(src), "-an", "-vf",
                            f"fps={INTRO_FPS},scale={W}:{H}:flags=lanczos,{denoise}",
                            "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    frames = []
    while len(buf := dec.stdout.read(W * H * 3)) == W * H * 3:
        frames.append(Image.fromarray(_key(np.frombuffer(buf, np.uint8).reshape(H, W, 3), theme, feather), "RGBA"))
    if dec.wait() or not frames:
        raise SystemExit(f"ffmpeg could not decode {src}")
    out.parent.mkdir(parents=True, exist_ok=True)
    # alpha_quality=100: the feather is static and smooth, so lossless alpha costs almost nothing.
    # loop=1 → plays once and holds the last frame. No exif/xmp → no metadata written.
    frames[0].save(out, "WEBP", save_all=True, append_images=frames[1:], duration=round(1000 / INTRO_FPS),
                   loop=1, quality=66, alpha_quality=100, method=4)
    print(f"  {out.relative_to(REPO)}  {W}x{H}  {len(frames)} frames  {out.stat().st_size / 1024:.0f} KB")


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
    id_photo(src / ID_PHOTO, ASSETS / "photos" / "id-photo.webp")
    if not args.skip_video:
        print("intro/")
        intro(src / "f1.mp4", ASSETS / "intro" / "intro-dark.webp", "dark")
        intro(src / "f1_1.mp4", ASSETS / "intro" / "intro-light.webp", "light")


if __name__ == "__main__":
    main()
