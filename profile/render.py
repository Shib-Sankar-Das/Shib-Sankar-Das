"""Render the custom profile cards for README.md, each in a dark and a light version.

    python profile/render.py              # fetch live public data, render every card
    OFFLINE=1 python profile/render.py    # reuse profile/data.json (no network)
    STATIC=1 CARDS_OUT=/tmp/qa python profile/render.py   # final frame only, for QA

Writes profile/cards/<card>-<theme>.svg and profile/cards/links/<platform>-<theme>.svg.
Data comes from GitHub GraphQL when GITHUB_TOKEN is set (the Action), otherwise from the
public REST API plus the public contributions calendar. Only public numbers are shown.

SVG rules followed so GitHub renders them as images: no scripts, no external fetches
(fonts and pictures are inlined as base64), CSS keyframes only, and every animation sits
inside @media (prefers-reduced-motion: no-preference) so the base styles are the final frame.
"""
from __future__ import annotations

import base64
import datetime as dt
import io
import json
import math
import os
import re
import urllib.request
from pathlib import Path
from xml.etree import ElementTree
from xml.sax.saxutils import escape

from fontTools import subset as ftsubset
from fontTools.ttLib import TTFont
from PIL import Image

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
ASSETS = REPO / "assets"
DATA = HERE / "data.json"
LOGIN = os.environ.get("PROFILE_LOGIN", "Shib-Sankar-Das")
STATIC = os.environ.get("STATIC") == "1"
OFFLINE = os.environ.get("OFFLINE") == "1"
OUT = Path(os.environ.get("CARDS_OUT") or HERE / "cards")
W = 840

# ── "Circuit Lab" palette (research doc §3.4) ────────────────────────────────────────────
THEMES = {
    "dark": dict(bg="#0B0F14", surface="#111820", border="#1F2A36", text="#E6EDF3", muted="#8B98A5",
                 a1="#2DD4BF", a2="#FBBF24", a3="#FB7185", a4="#4ADE80",
                 heat=["#1F2A36", "#0E4D47", "#14806F", "#2DD4BF", "#FBBF24"],
                 paper="#F4F1EA", ink="#1F2328", shadow=0.55, tape=0.55),
    "light": dict(bg="#FFFFFF", surface="#F6F8FA", border="#D0D7DE", text="#1F2328", muted="#59636E",
                  a1="#0F766E", a2="#B45309", a3="#BE123C", a4="#15803D",
                  heat=["#D0D7DE", "#99F6E4", "#2DD4BF", "#0F766E", "#B45309"],
                  paper="#FFFFFF", ink="#1F2328", shadow=0.20, tape=0.45),
}

# ── Content (edit freely; keep it true) ──────────────────────────────────────────────────
ROLES = [
    "Robotics & AI Enthusiast",
    "Coding · Hardware · Tech Adventures",
    "Building with Python, C & Arduino",
    "Web · Mobile · Computer Vision",
]
BIO = "I build robots, IoT gadgets and AI-powered apps, from the breadboard to the browser."
CHAT = [
    ("Hey! What do you build?",
     "Robots and IoT gadgets: a LoRa GPS tracker, an ESP32 smart-irrigation system and RC cars "
     "that talk over nRF24L01 radios."),
    ("And on the AI side?",
     "Computer vision and LLM apps: an eye-controlled mouse (OpenCV + MediaPipe), plant-disease "
     "detection and a RAG assistant built on Gemini and Pinecone."),
    ("Favourite toolkit?",
     "Python, C/C++ and Arduino for hardware. React, Next.js and Flutter when it needs an app."),
    ("Where can I see more?",
     "My portfolio and pinned projects are right below. Have a look around!"),
]
PHOTOS = {  # assets/photos/<file>.webp, caption — night shoot in dark mode, day shoot in light mode
    "dark": [("night-street", "city lights"), ("walkway", "leading lines"), ("lift-selfie", "between floors")],
    "light": [("day-tower", "glass & sky"), ("overcast-rail", "grey-day mood"), ("day-tower-pose", "skyline check")],
}
STACK = [  # (group, [(icon key, label), ...])
    ("Languages", [("c", "C"), ("cplusplus", "C++"), ("openjdk", "Java"), ("python", "Python"),
                   ("javascript", "JavaScript"), ("typescript", "TypeScript"), ("kotlin", "Kotlin"), ("dart", "Dart")]),
    ("Web", [("html5", "HTML5"), ("css", "CSS3"), ("react", "React"), ("nextdotjs", "Next.js"),
             ("nodedotjs", "Node.js"), ("express", "Express"), ("tailwindcss", "Tailwind CSS"),
             ("bootstrap", "Bootstrap"), ("mongodb", "MongoDB")]),
    ("Mobile & Game", [("android", "Android"), ("flutter", "Flutter"), ("firebase", "Firebase"), ("unity", "Unity")]),
    ("Hardware & Vision", [("arduino", "Arduino"), ("espressif", "ESP32"), ("opencv", "OpenCV"), ("matlab", "MATLAB")]),
    ("Design & Tools", [("figma", "Figma"), ("photoshop", "Photoshop"), ("git", "Git"), ("linux", "Linux"),
                        ("postman", "Postman")]),
]
CONNECT = [  # tiles drawn inside the connect card (the clickable links live in README.md)
    ("netlify", "Portfolio", "netlify.app"), ("linkedin", "LinkedIn", "shib-sankar-das"),
    ("x", "X / Twitter", "@ShibSankarDas21"), ("stackoverflow", "Stack Overflow", "shib-sankar-das"),
    ("leetcode", "LeetCode", "Shib_Sankar_Das"), ("huggingface", "Hugging Face", "Shib-Sankar-Das"),
]
LINK_TILES = ["netlify", "linkedin", "x", "stackoverflow", "huggingface", "github",
              "leetcode", "codeforces", "codechef", "hackerrank", "hackerearth", "geeksforgeeks", "topcoder"]

ICONS = json.loads((HERE / "icons.json").read_text(encoding="utf-8"))


# ── Fonts: measured from hmtx, subset per card, embedded as base64 WOFF (SIL OFL 1.1) ────
class Font:
    def __init__(self, file, family, weight):
        self.file, self.family, self.weight = HERE / "fonts" / file, family, weight
        tt = TTFont(self.file)
        self.cmap, self.adv, self.upm = tt.getBestCmap(), tt["hmtx"].metrics, tt["head"].unitsPerEm

    def width(self, text, size):
        total = 0
        for ch in text:
            g = self.cmap.get(ord(ch))
            if g is None:
                raise ValueError(f"{self.family} {self.weight} has no glyph for {ch!r} (in {text!r})")
            total += self.adv[g][0]
        return total * size / self.upm

    def face(self, chars):
        tt = TTFont(self.file)
        opts = ftsubset.Options()
        opts.flavor, opts.hinting, opts.notdef_outline = "woff", False, True
        opts.name_IDs, opts.name_languages = ["*"], ["*"]       # keep copyright + licence strings
        opts.layout_features = ["kern", "liga", "calt"]
        sub = ftsubset.Subsetter(opts)
        sub.populate(text="".join(sorted(set(chars) | {" "})))
        sub.subset(tt)
        buf = io.BytesIO()
        tt.flavor = "woff"
        tt.save(buf)
        b64 = base64.b64encode(buf.getvalue()).decode()
        return (f"@font-face{{font-family:'{self.family}';font-weight:{self.weight};"
                f"src:url(data:font/woff;base64,{b64}) format('woff')}}")


SG5 = Font("space-grotesk-latin-500-normal.woff", "SG", 500)
SG7 = Font("space-grotesk-latin-700-normal.woff", "SG", 700)
JB4 = Font("jetbrains-mono-latin-400-normal.woff", "JB", 400)
JB7 = Font("jetbrains-mono-latin-700-normal.woff", "JB", 700)


def wrap(text, font, size, maxw):
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if cur and font.width(trial, size) > maxw:
            lines.append(cur)
            cur = word
        else:
            cur = trial
    return lines + [cur] if cur else lines


# ── Small helpers ────────────────────────────────────────────────────────────────────────
def lum(hexc):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (int(hexc.lstrip("#")[i:i + 2], 16) for i in (0, 2, 4))
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def contrast(c1, c2):
    a, b = sorted((lum(c1), lum(c2)), reverse=True)
    return (a + 0.05) / (b + 0.05)


def icon_fill(key, theme, minimum=3.0):
    """Brand colour, nudged lighter (dark theme) or darker (light theme) until it reaches 3:1
    against the surface (WCAG non-text contrast). Grey, black and white marks use the text colour."""
    t = THEMES[theme]
    data = ICONS["icons"].get(key) or ICONS["monograms"][key]
    rgb = [int(data["hex"][i:i + 2], 16) for i in (0, 2, 4)]
    if max(rgb) - min(rgb) < 40:
        return t["text"]
    target = 255 if theme == "dark" else 0
    for _ in range(12):
        c = "#" + "".join(f"{round(v):02X}" for v in rgb)
        if contrast(c, t["surface"]) >= minimum:
            return c
        rgb = [v + (target - v) * 0.12 for v in rgb]
    return t["text"]


def embed(path, size=None, quality=80):
    if size is None:
        raw = Path(path).read_bytes()
    else:
        im = Image.open(path)
        im = im.convert("RGBA").resize(size, Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=quality, method=6)
        raw = buf.getvalue()
    return "data:image/webp;base64," + base64.b64encode(raw).decode()


def polar(cx, cy, r, deg):
    a = math.radians(deg)
    return cx + r * math.cos(a), cy + r * math.sin(a)


def poly(points):
    d = "M" + " L".join(f"{x:g} {y:g}" for x, y in points)
    length = sum(math.dist(points[i], points[i + 1]) for i in range(len(points) - 1))
    return d, length


def pct(x, total):
    return f"{100 * x / total:.3f}%"


# ── Card builder ─────────────────────────────────────────────────────────────────────────
class Card:
    def __init__(self, name, theme, h, title, desc):
        self.name, self.theme, self.t, self.h = name, theme, THEMES[theme], h
        self.title, self.desc = title, desc
        self.defs, self.body, self.base_css, self.motion_css = [], [], [], []
        self.used: dict[Font, set] = {}

    def add(self, *s):
        self.body.extend(s)

    def css(self, s):
        self.base_css.append(s)

    def motion(self, s):
        self.motion_css.append(s)

    def _use(self, font, s, size):
        font.width(s, size)                       # raises on a missing glyph
        self.used.setdefault(font, set()).update(s)

    def text(self, x, y, s, font, size, fill, anchor=None, attrs=""):
        self._use(font, s, size)
        a = f' text-anchor="{anchor}"' if anchor else ""
        return (f'<text x="{x:g}" y="{y:g}" font-family="{font.family}" font-weight="{font.weight}" '
                f'font-size="{size:g}" fill="{fill}"{a}{attrs}>{escape(s)}</text>')

    def spans(self, x, y, parts, size, anchor=None, attrs=""):
        out = []
        for s, font, fill in parts:
            self._use(font, s, size)
            out.append(f'<tspan font-family="{font.family}" font-weight="{font.weight}" fill="{fill}">{escape(s)}</tspan>')
        a = f' text-anchor="{anchor}"' if anchor else ""
        return f'<text x="{x:g}" y="{y:g}" font-size="{size:g}" xml:space="preserve"{a}{attrs}>{"".join(out)}</text>'

    def icon(self, key, x, y, size, fill=None):
        fill = fill or icon_fill(key, self.theme)
        if key in ICONS["icons"]:
            s = size / 24
            return f'<path transform="translate({x:g} {y:g}) scale({s:g})" fill="{fill}" d="{ICONS["icons"][key]["path"]}"/>'
        m = ICONS["monograms"][key]
        fs = size * (0.62 if len(m["text"]) == 1 else 0.5)
        return (f'<rect x="{x:g}" y="{y:g}" width="{size:g}" height="{size:g}" rx="{size * .22:g}" fill="#{m["hex"]}"/>'
                + self.text(x + size / 2, y + size / 2 + fs * .36, m["text"], SG7, fs, "#FFFFFF", "middle"))

    def frame(self):
        t = self.t
        self.add(f'<rect x=".5" y=".5" width="{W - 1}" height="{self.h - 1}" rx="16" fill="{t["bg"]}" stroke="{t["border"]}"/>')
        for x, y in ((16, 16), (W - 16, 16), (16, self.h - 16), (W - 16, self.h - 16)):   # PCB mounting holes
            self.add(f'<circle cx="{x}" cy="{y}" r="4" fill="none" stroke="{t["border"]}" stroke-width="1.5"/>')

    def trace(self, points, delay=0.0, dur=3.2, width=1.6, color=None):
        """A PCB trace with vias at both ends and a pulse of current running along it."""
        t = self.t
        d, length = poly(points)
        (x0, y0), (x1, y1) = points[0], points[-1]
        self.add(f'<path d="{d}" fill="none" stroke="{t["border"]}" stroke-width="{width}" stroke-linejoin="round"/>')
        seg = 14
        self.add(f'<path class="pulse" d="{d}" fill="none" stroke="{color or t["a1"]}" stroke-width="{width + .6}" '
                 f'stroke-linecap="round" stroke-dasharray="{seg} {length + seg:.1f}" stroke-dashoffset="{seg}" '
                 f'style="--len:-{length:.1f}px;animation-delay:{delay}s;animation-duration:{dur}s"/>')
        for x, y in ((x0, y0), (x1, y1)):
            self.add(f'<circle cx="{x:g}" cy="{y:g}" r="3.2" fill="{t["bg"]}" stroke="{t["border"]}" stroke-width="1.6"/>')

    def svg(self):
        fonts = "".join(f.face(ch) for f, ch in self.used.items())
        common = ".pulse{opacity:0}"
        motion = ("@keyframes pulse{0%{stroke-dashoffset:14px;opacity:1}60%{stroke-dashoffset:var(--len);opacity:1}"
                  "61%,100%{stroke-dashoffset:var(--len);opacity:0}}"
                  ".pulse{opacity:1;animation:pulse 3.2s linear infinite}") + "".join(self.motion_css)
        style = fonts + "text{font-kerning:normal}" + common + "".join(self.base_css)
        if not STATIC:
            style += "@media (prefers-reduced-motion:no-preference){" + motion + "}"
        defs = f"<defs>{''.join(self.defs)}</defs>" if self.defs else ""
        return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{self.h}" viewBox="0 0 {W} {self.h}" '
                f'role="img" aria-labelledby="{self.name}-t {self.name}-d">'
                f'<title id="{self.name}-t">{escape(self.title)}</title><desc id="{self.name}-d">{escape(self.desc)}</desc>'
                f'<style>{style}</style>{defs}{"".join(self.body)}</svg>')


POP = "@keyframes pop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}"


# ── 1. Hero: avatar ring + weekly-contribution halo, typewriter roles, live counters ─────
def hero(theme, d):
    t = THEMES[theme]
    c = Card("hero", theme, 300, f"{d['name']}: {ROLES[0]}",
             f"3D avatar inside a ring whose halo shows weekly GitHub contributions for the last 12 months. "
             f"Rotating roles: {'; '.join(ROLES)}. {d['public_repos']} public repos, {d['stars']} stars earned, "
             f"{d['followers']} followers, {d['contributions']} contributions in the last 12 months.")
    c.frame()
    cx, cy = 160, 150

    # traces (behind everything else on the right)
    c.trace([(560, 26), (786, 26), (812, 52), (812, 70)], delay=.4)
    c.trace([(600, 36), (778, 36), (800, 58), (800, 70)], delay=1.9)
    c.trace([(330, 284), (742, 284), (756, 270)], delay=1.1, dur=4.0, color=t["a2"])

    # halo: one bar per week, log-scaled, heat-coloured
    weeks = d["weeks"][-53:] or [0]
    mx = max(weeks) or 1
    c.css(".hb{stroke-dasharray:1}")
    c.motion("@keyframes grow{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}"
             ".hb{animation:grow .7s cubic-bezier(.2,.7,.2,1) both}")
    for i, v in enumerate(weeks):
        q = math.log1p(v) / math.log1p(mx) if v else 0
        lvl = 0 if v == 0 else 1 + min(3, int(q * 4))
        ang = -90 + i * 360 / len(weeks)
        (x1, y1), (x2, y2) = polar(cx, cy, 104, ang), polar(cx, cy, 104 + 3 + 25 * q, ang)
        c.add(f'<line class="hb" x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" pathLength="1" '
              f'stroke="{t["heat"][lvl]}" stroke-width="4" stroke-linecap="round" style="animation-delay:{.2 + i * .025:.3f}s"/>')

    # ring, orbiting solder dot, portrait
    c.defs.append(f'<clipPath id="hero-clip"><circle cx="{cx}" cy="{cy}" r="82"/></clipPath>')
    c.add(f'<circle cx="{cx}" cy="{cy}" r="86" fill="none" stroke="{t["border"]}" stroke-width="1"/>',
          f'<circle class="ring" cx="{cx}" cy="{cy}" r="93" fill="none" stroke="{t["a1"]}" stroke-width="2.5" stroke-dasharray="22 9"/>',
          f'<g class="orb"><circle cx="{cx + 93}" cy="{cy}" r="4.5" fill="{t["a2"]}"/></g>',
          f'<circle cx="{cx}" cy="{cy}" r="82" fill="{t["bg"]}"/>',
          f'<image href="{embed(ASSETS / "avatar" / f"portrait-{theme}.webp", (400, 400))}" x="{cx - 98}" y="{cy - 92}" '
          f'width="196" height="196" clip-path="url(#hero-clip)"/>')
    ox, oy = polar(cx, cy, 82, 45)
    c.add(f'<circle class="ping" cx="{ox:.1f}" cy="{oy:.1f}" r="9" fill="none" stroke="{t["a4"]}" stroke-width="2"/>',
          f'<circle cx="{ox:.1f}" cy="{oy:.1f}" r="8" fill="{t["a4"]}" stroke="{t["bg"]}" stroke-width="3"/>')
    c.motion(f"@keyframes spin{{to{{transform:rotate(360deg)}}}}"
             f".ring{{transform-origin:{cx}px {cy}px;animation:spin 40s linear infinite}}"
             f".orb{{transform-origin:{cx}px {cy}px;animation:spin 12s linear infinite reverse}}"
             f"@keyframes ping{{from{{transform:scale(1);opacity:.7}}to{{transform:scale(2.1);opacity:0}}}}"
             f".ping{{transform-origin:{ox:.1f}px {oy:.1f}px;animation:ping 2.4s ease-out infinite}}")
    c.css(".ping{opacity:0}")

    # right panel
    x0, panel = 330, 470
    c.add(c.spans(x0, 60, [("shib@lab", JB4, t["a4"]), (":", JB4, t["muted"]), ("~", JB4, t["a1"]),
                           ("$ ", JB4, t["muted"]), ("whoami", JB4, t["text"])], 14))

    # typewriter roles (monospace, so each step reveals exactly one character)
    size, base = 21, 104
    adv = JB7.width("M", size)
    for r in ROLES:
        if x0 + len(r) * adv + 14 > x0 + panel:
            raise ValueError(f"role too long for the hero: {r!r}")
    c.defs.append(f'<clipPath id="role-clip"><rect x="{x0 - 4}" y="{base - 24}" width="{panel + 12}" height="34"/></clipPath>')
    T, segs, s0 = 0.0, [], 0.5
    for r in ROLES:
        n = len(r)
        typ, hold, dele = n * .065, 1.9, n * .028
        segs.append((s0, s0 + typ, s0 + typ + hold, s0 + typ + hold + dele))
        s0 += typ + hold + dele + .35
    T = s0
    c.add('<g clip-path="url(#role-clip)">')
    for i, (r, (a, b, h, e)) in enumerate(zip(ROLES, segs)):
        n, wpx = len(r), len(r) * adv
        c.add(f'<g class="rv rv{i}">', c.text(x0, base, r, JB7, size, t["text"]),
              f'<g class="cv cv{i}"><rect x="{x0 - 2}" y="{base - 22}" width="{wpx + 30:.1f}" height="31" fill="{t["bg"]}"/>'
              f'<rect class="cur" x="{x0 + 1}" y="{base - 17}" width="{adv * .72:.1f}" height="21" rx="1.5" fill="{t["a2"]}"/></g></g>')
        c.css(f".rv{i}{{opacity:{1 if i == 0 else 0}}}" + (f".cv0{{transform:translateX({wpx:.1f}px)}}" if i == 0 else ""))
        c.motion(f"@keyframes rv{i}{{0%,{pct(a, T)}{{opacity:0}}{pct(a + .01, T)},{pct(e, T)}{{opacity:1}}"
                 f"{pct(e + .01, T)},100%{{opacity:0}}}}"
                 f"@keyframes cv{i}{{0%,{pct(a, T)}{{transform:translateX(0);animation-timing-function:steps({n},end)}}"
                 f"{pct(b, T)},{pct(h, T)}{{transform:translateX({wpx:.1f}px);animation-timing-function:steps({n},end)}}"
                 f"{pct(e, T)},100%{{transform:translateX(0)}}}}"
                 f".rv{i}{{animation:rv{i} {T:.2f}s linear infinite}}.cv{i}{{animation:cv{i} {T:.2f}s linear infinite}}")
    c.add("</g>")
    c.motion("@keyframes blink{50%{opacity:0}}.cur{animation:blink 1s steps(1) infinite}")

    for j, line in enumerate(wrap(BIO, SG5, 15, panel)[:2]):
        c.add(c.text(x0, 140 + j * 22, line, SG5, 15, t["muted"]))

    stats = [(d["public_repos"], "public repos", t["a1"]), (d["stars"], "stars earned", t["a2"]),
             (d["followers"], "followers", t["a3"]), (d["contributions"], "contributions", t["a4"])]
    cw = (panel - 3 * 10) / 4
    c.motion(POP + ".chip{animation:pop .6s cubic-bezier(.2,.7,.2,1) both}")
    for i, (num, label, col) in enumerate(stats):
        x = x0 + i * (cw + 10)
        c.add(f'<g class="chip" style="animation-delay:{.5 + i * .12:.2f}s">'
              f'<rect x="{x:.1f}" y="184" width="{cw:.1f}" height="56" rx="10" fill="{t["surface"]}" stroke="{t["border"]}"/>'
              f'<rect x="{x + 12:.1f}" y="184" width="22" height="2.5" rx="1" fill="{col}"/>'
              + c.text(x + 12, 213, f"{num:,}", SG7, 22, col) + c.text(x + 12, 230, label, JB4, 10.5, t["muted"]) + "</g>")
    c.add(c.text(x0, 266, f"halo = weekly contributions, last 12 months · as of {d['updated']}", JB4, 10.5, t["muted"]))
    return c


# ── 2. About: chat app with typing indicators ────────────────────────────────────────────
def about(theme, d):
    t = THEMES[theme]
    size, lh, padx, pady, maxw = 14.5, 21, 14, 10, 540
    c = Card("about", theme, 100, "About Shib Sankar Das, as a chat",
             " ".join(f"Q: {q} A: {a}" for q, a in CHAT))

    # layout pass
    y, items = 88, []
    for q, a in CHAT:
        ql, al = wrap(q, SG5, size, maxw), wrap(a, SG5, size, maxw)
        qw = max(SG5.width(s, size) for s in ql) + 2 * padx
        qh = len(ql) * lh + 2 * pady - 4
        items.append(("q", W - 32 - qw, y, qw, qh, ql))
        y += qh + 8
        aw = max(SG5.width(s, size) for s in al) + 2 * padx
        ah = len(al) * lh + 2 * pady - 4
        items.append(("a", 76, y, aw, ah, al))
        y += ah + 18
    c.h = int(y + 6)
    c.frame()

    # header
    c.defs.append('<clipPath id="about-av"><circle cx="44" cy="36" r="20"/></clipPath>'
                  '<clipPath id="about-av2"><circle cx="0" cy="0" r="13"/></clipPath>')
    av = embed(ASSETS / "avatar" / f"portrait-{theme}.webp", (128, 128))
    c.add(f'<path d="M.5 16.5a16 16 0 0 1 16-16h807a16 16 0 0 1 16 16V68H.5z" fill="{t["surface"]}"/>',
          f'<line x1=".5" y1="68" x2="{W - .5}" y2="68" stroke="{t["border"]}"/>',
          f'<image href="{av}" x="22" y="14" width="46" height="46" clip-path="url(#about-av)"/>',
          f'<circle cx="44" cy="36" r="20" fill="none" stroke="{t["a1"]}" stroke-width="1.5"/>',
          c.text(76, 32, d["name"], SG7, 15.5, t["text"]),
          f'<circle cx="80" cy="47" r="3.5" fill="{t["a4"]}"/>',
          f'<g class="st-on">{c.text(89, 51, "online", JB4, 11, t["muted"])}</g>',
          f'<g class="st-ty">{c.text(89, 51, "typing…", JB4, 11, t["a1"])}</g>',
          c.text(W - 32, 42, "about.chat", JB4, 11, t["muted"], "end"))

    # messages + typing indicators, with a play-once timeline
    tq, windows = .5, []
    c.css(".typ,.st-ty{opacity:0}")
    c.motion(POP + ".msg{animation:pop .45s cubic-bezier(.2,.7,.2,1) both}"
             "@keyframes typ{0%{opacity:0}10%,90%{opacity:1}100%{opacity:0}}.typ{animation:typ 1s linear both}"
             "@keyframes bounce{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-4px)}}"
             ".dot{animation:bounce 1s ease-in-out infinite}")
    for k in range(0, len(items), 2):
        qi, ai = items[k], items[k + 1]
        t_typ = tq + .55
        dur = 0.9 + 0.006 * sum(len(s) for s in ai[5])
        t_ans = t_typ + dur
        windows.append((t_typ, t_ans))
        for kind, x, y0, w, h, lines in (qi, ai):
            delay = tq if kind == "q" else t_ans
            fill = t["a1"] if kind == "q" else t["surface"]
            op = ' fill-opacity=".14" stroke-opacity=".45"' if kind == "q" else ""
            stroke = t["a1"] if kind == "q" else t["border"]
            g = [f'<g class="msg" style="animation-delay:{delay:.2f}s">',
                 f'<rect x="{x:.1f}" y="{y0}" width="{w:.1f}" height="{h}" rx="14" fill="{fill}" stroke="{stroke}"{op}/>']
            if kind == "a":
                g.append(f'<g transform="translate(52 {y0 + 15})"><image href="{av}" x="-13" y="-13" width="26" height="26" '
                         f'clip-path="url(#about-av2)"/></g>')
            for j, line in enumerate(lines):
                g.append(c.text(x + padx, y0 + pady + 12 + j * lh, line, SG5, size, t["text"]))
            c.add(*g, "</g>")
        # typing indicator where the answer will appear
        _, x, y0, *_ = ai
        dots = "".join(f'<circle class="dot" cx="{x + 18 + i * 12}" cy="{y0 + 17}" r="3.5" fill="{t["muted"]}" '
                       f'style="animation-delay:{i * .15:.2f}s"/>' for i in range(3))
        c.add(f'<g class="typ" style="animation-delay:{t_typ:.2f}s;animation-duration:{dur:.2f}s">'
              f'<rect x="{x}" y="{y0}" width="60" height="34" rx="14" fill="{t["surface"]}" stroke="{t["border"]}"/>{dots}</g>')
        tq = t_ans + .9

    total = windows[-1][1] + .2
    kf_ty, kf_on = ["0%{opacity:0}"], ["0%{opacity:1}"]
    for a, b in windows:
        kf_ty += [f"{pct(a, total)}{{opacity:0}}", f"{pct(a + .05, total)},{pct(b - .05, total)}{{opacity:1}}", f"{pct(b, total)}{{opacity:0}}"]
        kf_on += [f"{pct(a, total)}{{opacity:1}}", f"{pct(a + .05, total)},{pct(b - .05, total)}{{opacity:0}}", f"{pct(b, total)}{{opacity:1}}"]
    c.motion(f"@keyframes st-ty{{{''.join(kf_ty)}100%{{opacity:0}}}}@keyframes st-on{{{''.join(kf_on)}100%{{opacity:1}}}}"
             f".st-ty{{animation:st-ty {total:.2f}s linear both}}.st-on{{animation:st-on {total:.2f}s linear both}}")
    return c


# ── 3. Off-screen: three swaying polaroids (night photos on dark, day photos on light) ──
def offscreen(theme, d):
    t = THEMES[theme]
    shots = PHOTOS[theme]
    c = Card("offscreen", theme, 474, "Off-screen: three real photos of Shib Sankar Das",
             "Polaroid-style photos: " + ", ".join(cap for _, cap in shots) + ".")
    c.frame()
    title = "Off-screen"
    c.add(c.text(32, 46, title, SG7, 21, t["text"]),
          c.text(32 + SG7.width(title, 21) + 14, 46, "night shoot · 3 frames" if theme == "dark" else "day shoot · 3 frames",
                 JB4, 11, t["muted"]),
          c.text(W - 32, 46, "real photos, not renders", JB4, 11, t["muted"], "end"))
    c.defs.append(f'<filter id="ps" x="-25%" y="-20%" width="150%" height="145%"><feDropShadow dx="0" dy="8" '
                  f'stdDeviation="9" flood-color="#000" flood-opacity="{t["shadow"]}"/></filter>')
    pw, ph, pad, cap = 180, 300, 12, 50
    fw, fh = pw + 2 * pad, ph + pad + cap
    c.motion("@keyframes sway{from{transform:rotate(-1.3deg)}to{transform:rotate(1.3deg)}}"
             "@keyframes drop{from{opacity:0;transform:translateY(-26px)}to{opacity:1;transform:none}}"
             ".sw{animation:sway 6s ease-in-out infinite alternate}.dp{animation:drop .9s cubic-bezier(.2,.8,.2,1) both}")
    for i, ((file, caption), cx, rot, dur) in enumerate(zip(shots, (190, 420, 650), (-4.5, 2.5, -2.2), (6.4, 7.6, 5.6))):
        x, y = cx - fw / 2, 84
        c.add(f'<g transform="rotate({rot} {cx} {y})">',
              f'<g class="sw" style="transform-origin:{cx}px {y}px;animation-duration:{dur}s;animation-delay:-{i * 1.7:.1f}s">',
              f'<g class="dp" style="animation-delay:{.2 + i * .25:.2f}s">',
              f'<rect x="{x}" y="{y}" width="{fw}" height="{fh}" rx="3" fill="{t["paper"]}" filter="url(#ps)"/>',
              f'<image href="{embed(ASSETS / "photos" / f"{file}.webp")}" x="{x + pad}" y="{y + pad}" width="{pw}" height="{ph}" '
              f'preserveAspectRatio="xMidYMid slice"/>',
              f'<rect x="{x + pad}" y="{y + pad}" width="{pw}" height="{ph}" fill="none" stroke="#000" stroke-opacity=".08"/>',
              c.text(cx, y + pad + ph + 32, caption, SG5, 16, t["ink"], "middle"),
              f'<rect x="{cx - 34}" y="{y - 11}" width="68" height="22" rx="2" fill="{t["a2"]}" fill-opacity="{t["tape"]}" '
              f'transform="rotate({-rot * .6 + (3 if i % 2 else -3)} {cx} {y})"/>',
              "</g></g></g>")
    return c


# ── 4. Tech stack: grouped chips with brand icons ────────────────────────────────────────
def stack(theme, d):
    t = THEMES[theme]
    total = sum(len(items) for _, items in STACK)
    c = Card("stack", theme, 100, "Tech stack",
             "; ".join(f"{g}: {', '.join(lbl for _, lbl in items)}" for g, items in STACK) + ".")
    x_chips, x_end, ch, gap, fs = 214, W - 32, 34, 8, 13
    rows, y = [], 78
    for gname, items in STACK:
        x, ry, chips = x_chips, y, []
        for key, label in items:
            w = 11 + 16 + 8 + SG5.width(label, fs) + 13
            if x + w > x_end:
                x, ry = x_chips, ry + ch + gap
            chips.append((key, label, x, ry, w))
            x += w + gap
        rows.append((gname, y, chips))
        y = ry + ch + 22
    c.h = int(y + 8)
    c.frame()
    c.add(c.text(32, 48, "Tech stack", SG7, 21, t["text"]),
          c.text(W - 32, 48, f"{total} tools · {len(STACK)} groups", JB4, 11, t["muted"], "end"))
    c.motion(POP + ".tc{animation:pop .5s cubic-bezier(.2,.7,.2,1) both}"
             "@keyframes led{0%,100%{opacity:1}50%{opacity:.35}}.led{animation:led 2.6s ease-in-out infinite}")
    leds = [t["a1"], t["a2"], t["a3"], t["a4"], t["a1"]]
    n = 0
    for gi, (gname, gy, chips) in enumerate(rows):
        if gi:
            c.add(f'<line x1="32" y1="{gy - 11}" x2="{W - 32}" y2="{gy - 11}" stroke="{t["border"]}" stroke-dasharray="2 5"/>')
        c.add(f'<circle class="led" cx="38" cy="{gy + 13}" r="4" fill="{leds[gi]}" style="animation-delay:-{gi * .5}s"/>',
              c.text(50, gy + 18, gname, SG7, 14, t["text"]),
              c.text(50, gy + 34, f"{len(chips)} tools", JB4, 10.5, t["muted"]))
        for key, label, x, ry, w in chips:
            c.add(f'<g class="tc" style="animation-delay:{.15 + n * .045:.3f}s">'
                  f'<rect x="{x:.1f}" y="{ry}" width="{w:.1f}" height="{ch}" rx="9" fill="{t["surface"]}" stroke="{t["border"]}"/>'
                  + c.icon(key, x + 11, ry + 9, 16) + c.text(x + 35, ry + 22, label, SG5, fs, t["text"]) + "</g>")
            n += 1
    return c


# ── 5. Connect: stage-lit full-body render + channel tiles ───────────────────────────────
def connect(theme, d):
    t = THEMES[theme]
    c = Card("connect", theme, 344, "Let's connect with Shib Sankar Das",
             "3D avatar standing under a stage light, next to tiles for: "
             + ", ".join(f"{name} ({handle})" for _, name, handle in CONNECT) + ". Clickable links follow below the card.")
    c.frame()
    c.add(f'<ellipse cx="134" cy="326" rx="78" ry="9" fill="{t["a1"]}" fill-opacity=".12"/>',
          f'<image class="fig" href="{embed(ASSETS / "avatar" / f"fullbody-stage-{theme}.webp")}" x="40" y="12" width="188" height="320"/>')
    x0 = 276
    c.add(c.spans(x0, 54, [("> ", JB4, t["muted"]), ("ping shib", JB4, t["a1"])], 12.5),
          c.text(x0, 92, "Let’s connect", SG7, 30, t["text"]))
    for j, line in enumerate(wrap("Got an idea for a robot, an IoT build or an AI app? I’m always up for a chat, "
                                  "and the clickable links are right below.", SG5, 15, W - 32 - x0)):
        c.add(c.text(x0, 122 + j * 21, line, SG5, 15, t["muted"]))
    tw, th, g = 172, 56, 12
    tx0, ty0 = W - 32 - 3 * tw - 2 * g, 176
    # signal bus from the figure to the tiles
    c.trace([(232, 148), (250, 148), (258, 156), (258, ty0 + th / 2 + th + g), (tx0 - 2, ty0 + th / 2 + th + g)], delay=.6)
    c.trace([(258, ty0 + th / 2), (tx0 - 2, ty0 + th / 2)], delay=1.4)
    c.motion(POP + ".tile{animation:pop .55s cubic-bezier(.2,.7,.2,1) both}"
             "@keyframes fig{from{opacity:0}to{opacity:1}}.fig{animation:fig 1.2s ease-out both}"
             "@keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}.bob{animation:bob 1.6s ease-in-out infinite}")
    for i, (key, name, handle) in enumerate(CONNECT):
        x, y = tx0 + (i % 3) * (tw + g), ty0 + (i // 3) * (th + g)
        if JB4.width(handle, 11) > tw - 60:
            raise ValueError(f"handle too long for its tile: {handle!r}")
        c.add(f'<g class="tile" style="animation-delay:{.4 + i * .1:.2f}s">'
              f'<rect x="{x}" y="{y}" width="{tw}" height="{th}" rx="11" fill="{t["surface"]}" stroke="{t["border"]}"/>'
              + c.icon(key, x + 14, y + 17, 22) + c.text(x + 48, y + 25, name, SG7, 13.5, t["text"])
              + c.text(x + 48, y + 42, handle, JB4, 11, t["muted"]) + "</g>")
    c.add(f'<g class="bob">{c.spans(tx0, 326, [("↓ ", JB7, t["a2"]), ("clickable links just below this card", JB4, t["muted"])], 11.5)}</g>')
    return c


# ── 6. Footer: sign-off with the small full-body render ──────────────────────────────────
def footer(theme, d):
    t = THEMES[theme]
    c = Card("footer", theme, 196, "Thanks for stopping by!",
             "Sign-off card: thanks for stopping by, have a great day and happy hacking. A small 3D avatar says see you.")
    c.frame()
    c.add(c.spans(40, 54, [("shib@lab", JB4, t["a4"]), (":", JB4, t["muted"]), ("~", JB4, t["a1"]),
                           ("$ ", JB4, t["muted"]), ("exit", JB4, t["text"])], 13),
          f'<g class="fu">{c.text(40, 98, "Thanks for stopping by!", SG7, 30, t["text"])}</g>',
          f'<g class="fu" style="animation-delay:.25s">{c.text(40, 126, "Have a great day, and happy hacking.", SG5, 15, t["muted"])}</g>')
    c.trace([(40, 156), (520, 156), (536, 140), (600, 140)], delay=.8, color=t["a2"])
    c.add(c.text(40, 176, "cards drawn by profile/render.py · refreshed by GitHub Actions", JB4, 10.5, t["muted"]))
    c.add(f'<ellipse cx="752" cy="182" rx="46" ry="6" fill="{t["a1"]}" fill-opacity=".14"/>',
          f'<image href="{embed(ASSETS / "avatar" / f"fullbody-{theme}.webp", (235, 400))}" x="694" y="10" width="106" height="180"/>')
    bx, by, bw, bh = 604, 46, 84, 32
    r = 12
    bubble = (f"M{bx + r} {by}H{bx + bw - r}A{r} {r} 0 0 1 {bx + bw} {by + r}V{by + bh - 12}L{bx + bw + 14} {by + bh + 6}"
              f"L{bx + bw - 12} {by + bh}H{bx + r}A{r} {r} 0 0 1 {bx} {by + bh - r}V{by + r}A{r} {r} 0 0 1 {bx + r} {by}Z")
    c.add(f'<g class="bub"><path d="{bubble}" fill="{t["surface"]}" stroke="{t["a1"]}" stroke-linejoin="round"/>'
          + c.text(bx + bw / 2, by + 21, "see you!", SG7, 13, t["a1"], "middle") + "</g>")
    c.motion(POP + ".fu{animation:pop .6s cubic-bezier(.2,.7,.2,1) both}"
             "@keyframes bub{0%{opacity:0;transform:scale(.6)}60%{opacity:1;transform:scale(1.06)}100%{opacity:1;transform:scale(1)}}"
             f".bub{{transform-origin:{bx + bw}px {by + bh}px;animation:bub .7s 1s cubic-bezier(.2,.7,.2,1) both}}")
    return c


# ── Small clickable link tiles (one SVG per platform and theme, no fonts needed) ─────────
def link_tile(key, theme):
    t = THEMES[theme]
    if key in ICONS["icons"]:
        title = ICONS["icons"][key]["title"]
        s = 24 / 24
        mark = f'<path transform="translate(12 12) scale({s:g})" fill="{icon_fill(key, theme)}" d="{ICONS["icons"][key]["path"]}"/>'
    else:
        m = ICONS["monograms"][key]
        title = key.capitalize() if key != "linkedin" else "LinkedIn"
        mark = (f'<rect x="12" y="12" width="24" height="24" rx="5" fill="#{m["hex"]}"/>'
                f'<text x="24" y="29" text-anchor="middle" font-family="Segoe UI,Helvetica,Arial,sans-serif" '
                f'font-weight="700" font-size="13" fill="#fff">{escape(m["text"])}</text>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48" role="img" '
            f'aria-label="{escape(title)}"><title>{escape(title)}</title>'
            f'<rect x=".5" y=".5" width="47" height="47" rx="12" fill="{t["surface"]}" stroke="{t["border"]}"/>{mark}</svg>')


# ── Data ─────────────────────────────────────────────────────────────────────────────────
def http(url, token=None, payload=None, accept="application/vnd.github+json"):
    headers = {"User-Agent": "profile-render", "Accept": accept}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(payload).encode() if payload is not None else None
    with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=headers), timeout=30) as r:
        return r.read().decode()


def scrape_calendar():
    """Daily counts from the public contributions calendar (what any visitor sees)."""
    html = http(f"https://github.com/users/{LOGIN}/contributions", accept="text/html")
    ids = {cid: date for date, cid in re.findall(r'data-date="(\d{4}-\d\d-\d\d)" id="(contribution-day-component-[\d-]+)"', html)}
    days = {}
    for cid, tip in re.findall(r'for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)</tool-tip>', html):
        m = re.match(r"(\d[\d,]*) contributions?", tip)
        if cid in ids:
            days[ids[cid]] = int(m.group(1).replace(",", "")) if m else 0
    if len(days) < 300:
        raise RuntimeError("contribution calendar format changed")
    return days


def weekly(days):
    weeks = {}
    for ds, n in days.items():
        day = dt.date.fromisoformat(ds)
        start = day - dt.timedelta(days=(day.weekday() + 1) % 7)       # weeks start on Sunday, like GitHub
        weeks[start] = weeks.get(start, 0) + n
    return [weeks[k] for k in sorted(weeks)][-53:]


def fetch():
    token = os.environ.get("GITHUB_TOKEN")
    user = json.loads(http(f"https://api.github.com/users/{LOGIN}", token))
    d = {"login": user["login"], "name": (user.get("name") or user["login"]).strip(),
         "public_repos": user["public_repos"], "followers": user["followers"]}
    if token:
        try:
            return {**d, **fetch_graphql(token)}
        except Exception as e:                  # e.g. a token without GraphQL access → public path
            print(f"GraphQL failed ({e}); using the public REST API + calendar")
    repos, page = [], 1
    while True:
        batch = json.loads(http(f"https://api.github.com/users/{LOGIN}/repos?per_page=100&type=owner&page={page}", token))
        repos += batch
        if len(batch) < 100:
            break
        page += 1
    d["stars"] = sum(r["stargazers_count"] for r in repos if not r["fork"])
    days = scrape_calendar()
    d["contributions"] = sum(days.values())
    d["weeks"] = weekly(days)
    return d


def fetch_graphql(token):
    q = """query($login:String!){user(login:$login){
      repositories(ownerAffiliations:OWNER,privacy:PUBLIC,isFork:false,first:100){nodes{stargazerCount}}
      contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}"""
    u = json.loads(http("https://api.github.com/graphql", token, {"query": q, "variables": {"login": LOGIN}}))["data"]["user"]
    cal = u["contributionsCollection"]["contributionCalendar"]
    days = {x["date"]: x["contributionCount"] for w in cal["weeks"] for x in w["contributionDays"]}
    return {"stars": sum(n["stargazerCount"] for n in u["repositories"]["nodes"]),
            "contributions": cal["totalContributions"], "weeks": weekly(days)}


def load_data():
    old = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else None
    if OFFLINE and old:
        return old
    try:
        d = fetch()
    except Exception as e:                      # network hiccup: keep the last good snapshot
        if old:
            print(f"fetch failed ({e}); using {DATA.name}")
            return old
        raise
    if old and {k: v for k, v in old.items() if k != "updated"} == d:
        return old                              # unchanged → keep the date, so no needless commit
    d["updated"] = dt.datetime.now(dt.timezone.utc).date().isoformat()
    if not STATIC:
        DATA.write_text(json.dumps(d, indent=1) + "\n", encoding="utf-8")
    return d


def write(path, svg):
    ElementTree.fromstring(svg)                 # must be well-formed XML
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_text(encoding="utf-8") != svg:
        path.write_text(svg, encoding="utf-8")
        print(f"  wrote {path.name:28s} {len(svg.encode()) / 1024:6.1f} KB")


def main():
    d = load_data()
    print(f"data: {d['public_repos']} repos, {d['stars']} stars, {d['followers']} followers, "
          f"{d['contributions']} contributions, as of {d['updated']}")
    for theme in THEMES:
        for build in (hero, about, offscreen, stack, connect, footer):
            card = build(theme, d)
            write(OUT / f"{card.name}-{theme}.svg", card.svg())
        for key in LINK_TILES:
            write(OUT / "links" / f"{key}-{theme}.svg", link_tile(key, theme))


if __name__ == "__main__":
    main()
