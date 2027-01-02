"""Render the custom profile cards for README.md, each in a dark and a light version.

    python profile/render.py              # fetch live public data, render every card
    OFFLINE=1 python profile/render.py    # reuse profile/data.json (no network)
    STATIC=1 CARDS_OUT=/tmp/qa python profile/render.py   # final frame only, for QA

Writes profile/cards/<card>-<theme>.svg, profile/cards/links/<platform>-<theme>.svg and AQUARIUM.md, the list of all animals,
where a yes in the Blocked column takes one out of the aquarium.
Data is public: the REST API (a GITHUB_TOKEN, if set, just raises the rate limit), the public
contributions calendar and unauthenticated search. The one exception is the aquarium, which also counts
the languages of my private repositories, as a single total per language (see private_languages).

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
import subprocess
import urllib.error
import urllib.parse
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
ABOUT = (  # printed by the badge reader on the ID card (wrapped to fit; at most 7 lines)
    "I'm a robotics and AI enthusiast who builds things end to end, from the breadboard to the browser. "
    "I wire ESP32 and Arduino boards, sensors and radios into robots and IoT gadgets, and write the software "
    "around them: computer vision, LLM-powered assistants, and web and mobile apps. Coding, hardware and tech "
    "adventures are what I enjoy most, and I share all of it here on GitHub.")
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
     "My ID card and portfolio are right below, then the hardware and the stats. Have a look around!"),
]
PHOTOS = {  # assets/photos/<file>.webp, caption — night shoot in dark mode, day shoot in light mode
    "dark": [("night-street", "city lights"), ("walkway", "leading lines"), ("lift-selfie", "between floors")],
    "light": [("sofa-glance", "off the clock"), ("sofa-talk", "mid-story"), ("sofa-lean", "lean back")],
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
        tt = TTFont(self.file, recalcTimestamp=False)      # keep the font's own date: same input → same bytes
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
                f'role="img" class="{self.name}" aria-labelledby="{self.name}-t {self.name}-d">'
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
    c.add(c.text(40, 176, "cards drawn by profile/render.py · data: GitHub, every 3 hours", JB4, 10.5, t["muted"]))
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


# ── 8. Contribution City: isometric calendar + radar ─────────────────────────────────────
# Geometry ported from github-profile-3d-contrib by yoshi389111 (MIT, see vendor/3d-contrib/LICENSE):
# bar height = log10(count / 20 + 1) * 144 + 3, faces = top colour, left darker(0.5), right darker(1).
def shade(hexc, k):
    f = .7 ** k                                      # d3.color.darker(k)
    return "#" + "".join(f"{round(int(hexc[i:i + 2], 16) * f):02X}" for i in (1, 3, 5))


def city(theme, d):
    t = THEMES[theme]
    days = d.get("days") or []
    c = Card("city", theme, 520, "Contribution City",
             f"An isometric city of my public GitHub contribution calendar: one tower per day, height by contributions. "
             f"{d['contributions']} contributions in the last 12 months, longest streak {d['longest_streak']} days, "
             f"best day {d['best_day'][1]} contributions. Radar of public totals: {d['commits']} commits, {d['prs']} pull "
             f"requests, {d['public_repos']} repos, {d['stars']} stars, {d['followers']} followers.")
    c.frame()
    first = dt.date.fromisoformat(days[0][0])
    sun0 = first - dt.timedelta(days=(first.weekday() + 1) % 7)
    dx = 12.9
    dy = dx * .5                                     # 2:1 "pixel" isometric (26.6°) keeps the card compact
    dxx, dyy, k = dx * .9, dy * .9, dx / 20 * 1.15
    ox, oy = 32 + 6 * dx, 124                        # room for a busy day in the far corner, right below the header
    heat = [("#E4E9EE" if theme == "light" else t["heat"][0])] + t["heat"][1:]     # softer empty tiles on white

    # above the city, as boxes (left, top, right, bottom): the header, the radar and the names of its five axes
    cx, cy, R = 692, 182, 74
    axes = [("Commits", d["commits"]), ("PRs", d["prs"]), ("Repos", d["public_repos"]),
            ("Stars", d["stars"]), ("Followers", d["followers"])]
    ang = [-90 + i * 72 for i in range(5)]
    names, above = [], [(0, -200, W, 51), (cx - R, cy - R, cx + R, cy + R * .81)]
    for (name, v), a in zip(axes, ang):
        x, y = polar(cx, cy, R + 16, a)
        anchor = "middle" if abs(math.cos(math.radians(a))) < .3 else ("start" if math.cos(math.radians(a)) > 0 else "end")
        y += -4 if a == -90 else (10 if math.sin(math.radians(a)) > .5 else 3)
        names.append(c.spans(x, y, [(name + " ", JB4, t["muted"]), (f"{v:,}", JB7, t["text"])], 10.5, anchor))
        wide = JB4.width(name + " ", 10.5) + JB7.width(f"{v:,}", 10.5)
        x -= wide * {"start": 0, "middle": .5, "end": 1}[anchor]
        above.append((x, y - 9, x + wide, y + 3))

    def near(a, b):
        return a[0] < b[2] + 5 and b[0] < a[2] + 5 and a[1] < b[3] + 5 and b[1] < a[3] + 5

    def tower(ds, n):                                # week, left corner of the tile, height
        day = dt.date.fromisoformat(ds)
        week, dow = (day - sun0).days // 7, (day.weekday() + 1) % 7
        return week, ox + (week - dow) * dx, oy + (week + dow) * dy, (math.log10(n / 20 + 1) * 144 * fit + 3) * k

    def flag(boxes):                                 # the best day's label: the shortest pole and the side where it touches nothing
        left, top, right, _ = boxes[best_day]
        x, y, wide = (left + right) / 2, top + dyy, JB4.width(note, 10)
        for pole in range(14, 130, 4):
            if any(near((x - 3, y - pole - 4, x + 3, y), box) for box in above):
                break
            for side in (1, -1):
                a, b = sorted((x - 3 * side, x + (7 + wide) * side))
                spot = (a, y - pole - 6, b, y - pole + 5)
                horizon = oy - dyy + max(0, a - ox - dxx) / 2     # the far edge of the city
                if a > 16 and b < W - 16 and spot[3] < horizon - 2 and not any(
                        near(spot, box) for box in above + [box for ds, box in boxes.items() if ds != best_day]):
                    return x, y, pole, side
        return None

    # The calendar moves one week to the left every week, so each tower passes below the radar and the header one day.
    # If one would touch them, or the label had no free place, the whole city gets as much lower as it takes.
    best_day, note = d["best_day"][0], f"{d['best_day'][1]} on {dt.date.fromisoformat(d['best_day'][0]):%b %d}"
    for fit in (1 - i / 25 for i in range(25)):
        boxes = {ds: (bx, by - h - dyy, bx + 2 * dxx, by + dyy)
                 for ds, n, lvl in days if lvl for _, bx, by, h in (tower(ds, n),)}
        best = flag(boxes) if best_day in boxes else None
        if (best or best_day not in boxes) and not any(near(box, a) for box in boxes.values() for a in above):
            break

    flat, bars = {"t": [], "l": [], "r": []}, []
    for ds, n, lvl in days:
        week, bx, by, h = tower(ds, n)
        top = f"M{bx:.1f} {by - h:.1f}l{dxx:.1f} {-dyy:.1f}l{dxx:.1f} {dyy:.1f}l{-dxx:.1f} {dyy:.1f}z"
        left = f"M{bx:.1f} {by - h:.1f}l{dxx:.1f} {dyy:.1f}v{h:.1f}l{-dxx:.1f} {-dyy:.1f}z"
        right = f"M{bx + dxx:.1f} {by + dyy - h:.1f}l{dxx:.1f} {-dyy:.1f}v{h:.1f}l{-dxx:.1f} {dyy:.1f}z"
        if not lvl:
            flat["t"].append(top), flat["l"].append(left), flat["r"].append(right)
            continue
        bars.append((week, lvl, top, left, right))
    for lvl in range(5):
        c.css(f".t{lvl}{{fill:{heat[lvl]}}}.l{lvl}{{fill:{shade(heat[lvl], .5)}}}.r{lvl}{{fill:{shade(heat[lvl], 1)}}}")
    c.add(*(f'<path class="{f}0" d="{"".join(flat[f])}"/>' for f in "lrt"))
    c.motion("@keyframes rise{from{transform:scaleY(.05)}to{transform:none}}"
             ".bar{transform-box:fill-box;transform-origin:50% 100%;animation:rise 1s cubic-bezier(.2,.7,.2,1) both}")
    for week, lvl, top, left, right in bars:
        c.add(f'<g class="bar" style="animation-delay:{.3 + week * .03:.2f}s"><path class="l{lvl}" d="{left}"/>'
              f'<path class="r{lvl}" d="{right}"/><path class="t{lvl}" d="{top}"/></g>')
    if best:                                         # aircraft-warning light on the tallest tower
        x, y, pole, side = best
        c.add(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{x:.1f}" y2="{y - pole:.1f}" stroke="{t["muted"]}" stroke-width="1.2"/>',
              f'<circle class="beacon" cx="{x:.1f}" cy="{y - pole - 1:.1f}" r="2.6" fill="{t["a3"]}"/>',
              c.text(x + 7 * side, y - pole + 2, note, JB4, 10, t["muted"], None if side > 0 else "end"))
        c.motion("@keyframes beacon{0%,100%{opacity:1}50%{opacity:.15}}.beacon{animation:beacon 1.4s steps(1) infinite 1.8s}")

    # header
    title = "Contribution City"
    c.add(c.text(32, 46, title, SG7, 21, t["text"]),
          c.text(32 + SG7.width(title, 21) + 14, 46, f"one tower per day · 12 months to {d['updated']}", JB4, 11, t["muted"]),
          c.text(W - 32, 46, "radar: public totals, all time, log scale", JB4, 10, t["muted"], "end"))

    # radar (top-right): public all-time totals, log scale 1 → 10K like 3d-contrib
    for ring in range(1, 6):
        pts = " ".join(f"{x:.1f},{y:.1f}" for x, y in (polar(cx, cy, R * ring / 5, a) for a in ang))
        c.add(f'<polygon points="{pts}" fill="none" stroke="{t["border"]}" stroke-width="{1.2 if ring == 5 else .8}"/>')
    for a in ang:
        x, y = polar(cx, cy, R, a)
        c.add(f'<line x1="{cx}" y1="{cy}" x2="{x:.1f}" y2="{y:.1f}" stroke="{t["border"]}" stroke-width=".8"/>')
    for ring, lab in zip(range(1, 6), ("1", "10", "100", "1K", "10K")):
        c.add(c.text(cx + 3, cy - R * ring / 5 + 3.5, lab, JB4, 8, t["muted"]))
    lvl = [0 if v < 1 else min(5, math.log10(v) + 1) for _, v in axes]
    pts = [polar(cx, cy, R * l / 5, a) for l, a in zip(lvl, ang)]
    c.add(f'<g class="radar"><polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="{t["a1"]}" '
          f'fill-opacity=".22" stroke="{t["a1"]}" stroke-width="1.8" stroke-linejoin="round"/>'
          + "".join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.8" fill="{t["a1"]}"/>' for x, y in pts) + "</g>")
    c.motion(f".radar{{transform-origin:{cx}px {cy}px;animation:pop2 .9s .6s cubic-bezier(.2,.7,.2,1) both}}"
             "@keyframes pop2{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:none}}")
    c.add(*names)

    # stat chips (bottom-left, under the Saturday edge of the city)
    chips = [(f"{d['contributions']:,}", "contributions", t["a1"]), (f"{d['longest_streak']} d", "longest streak", t["a2"]),
             (f"{d['streak']} d", "current streak", t["a4"]), (f"{d['best_day'][1]}", "best day", t["a3"])]
    for i, (num, label, col) in enumerate(chips):
        x, y = 32 + (i % 2) * 124, c.h - 128 + (i // 2) * 60
        c.add(f'<g class="chip" style="animation-delay:{1.2 + i * .12:.2f}s">'
              f'<rect x="{x}" y="{y}" width="114" height="50" rx="10" fill="{t["surface"]}" stroke="{t["border"]}"/>'
              f'<rect x="{x + 12}" y="{y}" width="20" height="2.5" rx="1" fill="{col}"/>'
              + c.text(x + 12, y + 27, num, SG7, 19, col) + c.text(x + 12, y + 42, label, JB4, 10, t["muted"]) + "</g>")
    c.motion(POP + ".chip{animation:pop .6s cubic-bezier(.2,.7,.2,1) both}")
    return c


# ── 9. Hardware corner: four builds as live schematics (replaces the mermaid chart) ──────
BUILDS = [  # (title, icon, subtitle, nodes, radio link after node index, radio label, extra branch)
    ("LoRa GPS tracker", "espressif", "GPS fixes sent over LoRa to a base station",
     [("io", "Neo-6M", "GPS"), ("chip", "ESP32", "sender"), ("chip", "ESP32", "receiver"), ("io", "Serial", "monitor")],
     1, "LoRa 433 MHz", None),
    ("Smart irrigation", "espressif", "soil sensing, Firebase sync, web dashboard",
     [("io", "Soil·temp", "rain·hum."), ("chip", "ESP32", "Wi-Fi"), ("io", "Firebase", "realtime"), ("io", "Web", "dashboard")],
     1, "Wi-Fi", (1, "Water pump")),
    ("RC car", "arduino", "two Nanos linked by 2.4 GHz radios",
     [("io", "Twin", "joysticks"), ("chip", "Arduino", "Nano"), ("chip", "Arduino", "Nano"), ("io", "Motors", "+ driver")],
     1, "nRF24L01", None),
    ("Eye-controlled mouse", "opencv", "a hands-free cursor from eye tracking",
     [("io", "Webcam", "frames"), ("chip", "OpenCV +", "MediaPipe"), ("chip", "PyAutoGUI", "events"), ("io", "Cursor &", "clicks")],
     None, None, None),
]


def hardware(theme, d):
    t = THEMES[theme]
    pw, ph, gx, gy, top = 380, 176, 16, 16, 72
    c = Card("hardware", theme, top + 2 * ph + gy + 26, "Hardware corner",
             "Four hardware builds drawn as schematics with signals flowing left to right. " +
             " ".join(f"{b[0]}: {' → '.join(f'{n[1]} {n[2]}'.strip() for n in b[3])}"
                      + (f", linked by {b[5]}." if b[5] else ".") for b in BUILDS) + " The irrigation ESP32 also drives a water pump.")
    c.frame()
    title = "Hardware corner"
    c.add(c.text(32, 46, title, SG7, 21, t["text"]),
          c.text(32 + SG7.width(title, 21) + 14, 46, "4 builds · signals flow left to right", JB4, 11, t["muted"]))
    lx = W - 32
    c.add(f'<line x1="{lx - 196}" y1="42" x2="{lx - 172}" y2="42" stroke="{t["muted"]}" stroke-width="1.6"/>',
          c.text(lx - 166, 46, "wired", JB4, 10.5, t["muted"]),
          f'<line x1="{lx - 116}" y1="42" x2="{lx - 92}" y2="42" stroke="{t["muted"]}" stroke-width="1.6" stroke-dasharray="3 4"/>',
          c.text(lx - 86, 46, "radio link", JB4, 10.5, t["muted"]))
    accents = [t["a1"], t["a4"], t["a2"], t["a3"]]
    c.motion(POP + ".hw{animation:pop .5s cubic-bezier(.2,.7,.2,1) both}"
             "@keyframes air{to{stroke-dashoffset:-14}}.air{animation:air .7s linear infinite}"
             "@keyframes wave{from{opacity:.9;transform:scale(.4)}to{opacity:0;transform:scale(1.25)}}.wave{animation:wave 1.6s ease-out infinite}"
             "@keyframes led{0%,100%{opacity:1}50%{opacity:.25}}.hled{animation:led 1.2s steps(1) infinite}")
    n = 0
    for k, (name, icon, sub, nodes, radio, rlabel, branch) in enumerate(BUILDS):
        x0, y0 = 32 + (k % 2) * (pw + gx), top + (k // 2) * (ph + gy)
        acc = accents[k]
        c.add(f'<rect x="{x0}" y="{y0}" width="{pw}" height="{ph}" rx="12" fill="{t["surface"]}" stroke="{t["border"]}"/>',
              c.icon(icon, x0 + 16, y0 + 15, 18), c.text(x0 + 42, y0 + 30, name, SG7, 15, t["text"]),
              c.text(x0 + 16, y0 + 52, sub, JB4, 10.5, t["muted"]))
        gaps = [44 if radio is not None and i == radio else 20 for i in range(len(nodes) - 1)]
        bw = (pw - 32 - sum(gaps)) / len(nodes)
        bh, by = 46, y0 + 84
        xs = [x0 + 16]
        for g in gaps:
            xs.append(xs[-1] + bw + g)
        # links first (under the blocks)
        for i in range(len(nodes) - 1):
            a, b = xs[i] + bw, xs[i + 1]
            yy = by + bh / 2
            if i == radio:
                c.add(f'<line x1="{a + 2:.1f}" y1="{yy}" x2="{b - 2:.1f}" y2="{yy}" stroke="{t["border"]}" stroke-width="1.6"/>',
                      f'<line class="air" x1="{a + 2:.1f}" y1="{yy}" x2="{b - 2:.1f}" y2="{yy}" stroke="{acc}" stroke-width="1.8" stroke-dasharray="3 4"/>')
                ax = a - bw + 13                               # antenna on the sending chip's far corner
                c.add(f'<line x1="{ax:.1f}" y1="{by}" x2="{ax:.1f}" y2="{by - 13}" stroke="{t["muted"]}" stroke-width="1.4"/>',
                      f'<circle cx="{ax:.1f}" cy="{by - 14}" r="1.8" fill="{t["muted"]}"/>')
                for j in range(2):
                    c.add(f'<path class="wave" d="M{ax + 5:.1f} {by - 20}a8 8 0 0 1 0 12M{ax - 5:.1f} {by - 20}a8 8 0 0 0 0 12" '
                          f'fill="none" stroke="{acc}" stroke-width="1.3" stroke-linecap="round" '
                          f'style="transform-origin:{ax:.1f}px {by - 14}px;animation-delay:{j * .8:.1f}s"/>')
                c.add(c.text((a + b) / 2, by - 8, rlabel, JB7, 9.5, acc, "middle"))
            else:
                c.trace([(a + 3, yy), (b - 3, yy)], delay=.4 + k * .3 + i * .5, dur=2.4, color=acc)
        if branch:
            i, label = branch
            bx = xs[i] + bw / 2
            pwid = JB4.width(label, 10) + 24
            c.trace([(bx, by + bh + 3), (bx, by + bh + 13)], delay=1.1, dur=2.0, color=acc)
            c.add(f'<rect x="{bx - pwid / 2:.1f}" y="{by + bh + 16}" width="{pwid:.1f}" height="20" rx="10" fill="{t["bg"]}" stroke="{acc}" stroke-opacity=".6"/>',
                  c.text(bx, by + bh + 30, label, JB4, 10, t["text"], "middle"))
        for i, ((kind, l1, l2), x) in enumerate(zip(nodes, xs)):
            g = [f'<g class="hw" style="animation-delay:{.2 + n * .06:.2f}s">']
            if kind == "chip":
                for j in range(4):
                    px = x + bw * (j + 1) / 5 - 1.5
                    g.append(f'<rect x="{px:.1f}" y="{by - 4}" width="3" height="4" fill="{t["muted"]}"/>'
                             f'<rect x="{px:.1f}" y="{by + bh}" width="3" height="4" fill="{t["muted"]}"/>')
                g.append(f'<rect x="{x:.1f}" y="{by}" width="{bw:.1f}" height="{bh}" rx="4" fill="{t["bg"]}" stroke="{acc}" stroke-width="1.3"/>'
                         f'<circle cx="{x + 7:.1f}" cy="{by + 7}" r="2" fill="{t["border"]}"/>'
                         f'<circle class="hled" cx="{x + bw - 7:.1f}" cy="{by + 7}" r="2.2" fill="{acc}" style="animation-delay:-{i * .4:.1f}s"/>')
            else:
                g.append(f'<rect x="{x:.1f}" y="{by}" width="{bw:.1f}" height="{bh}" rx="{bh / 2}" fill="{t["bg"]}" stroke="{t["border"]}" stroke-width="1.3"/>')
            for ln, (txt, font, col) in enumerate(((l1, JB7, t["text"]), (l2, JB4, t["muted"]))):
                if JB7.width(txt, 10) > bw - 8:
                    raise ValueError(f"hardware label too wide: {txt!r}")
                g.append(c.text(x + bw / 2, by + 20 + ln * 14, txt, font, 10, col, "middle"))
            c.add(*g, "</g>")
            n += 1
    return c


# ── 10. ID card: swinging lab badge (auto-flips) + a badge reader that scans live public stats ──
PORTFOLIO = "shib-sankar-das-portfolio.netlify.app"
CODE39 = {  # 9 elements, bar/space alternating, 1 = wide (a real, scannable Code 39)
    "0": "000110100", "1": "100100001", "2": "001100001", "3": "101100000", "4": "000110001", "5": "100110000",
    "6": "001110000", "7": "000100101", "8": "100100100", "9": "001100100", "A": "100001001", "B": "001001001",
    "C": "101001000", "D": "000011001", "E": "100011000", "F": "001011000", "G": "000001101", "H": "100001100",
    "I": "001001100", "J": "000011100", "K": "100000011", "L": "001000011", "M": "101000010", "N": "000010011",
    "O": "100010010", "P": "001010010", "Q": "000000111", "R": "100000110", "S": "001000110", "T": "000010110",
    "U": "110000001", "V": "011000001", "W": "111000000", "X": "010010001", "Y": "110010000", "Z": "011010000",
    "-": "010000101", ".": "110000100", " ": "011000100", "*": "010010100",
}


def code39(text, x, y, width, height, fill):
    elems, units = [], 0.0
    for ch in f"*{text}*":
        for i, bit in enumerate(CODE39[ch]):
            w = 2.5 if bit == "1" else 1
            if i % 2 == 0:
                elems.append((units, w))
            units += w
        units += 1                                   # narrow gap between characters
    units -= 1
    k = width / units
    d = "".join(f"M{x + u * k:.2f} {y}h{w * k:.2f}v{height}h{-w * k:.2f}z" for u, w in elems)
    return f'<path d="{d}" fill="{fill}"/>'


def idcard(theme, d):
    t = THEMES[theme]
    badge_id = "SSD-" + d.get("since", "2023")
    c = Card("idcard", theme, 396, f"ID card: {d['name']}",
             f"A lab ID badge on a lanyard for {d['name']}, {ROLES[0]}, badge {badge_id}, that flips to show the back. "
             f"A badge reader beside it scans the badge and prints a short about-me: {ABOUT} "
             f"The card links to the portfolio at {PORTFOLIO}.")
    c.frame()
    bx, by, bw, bh = 70, 72, 220, 300
    cx = bx + bw / 2
    ink = "#05080B" if theme == "dark" else "#1F2328"
    on_a1 = t["bg"]

    # lanyard + badge swing together
    c.add('<g class="swing">',
          f'<path d="M{cx - 34} 0H{cx - 18}L{cx + 2} 52H{cx - 8}Z" fill="{t["a1"]}"/>',
          f'<path d="M{cx + 18} 0H{cx + 34}L{cx + 8} 52H{cx - 2}Z" fill="{shade(t["a1"], .6)}"/>',
          f'<rect x="{cx - 9}" y="48" width="18" height="14" rx="3" fill="{t["muted"]}"/>',
          f'<circle cx="{cx}" cy="{by + 4}" r="7" fill="none" stroke="{t["muted"]}" stroke-width="2.5"/>')
    c.defs.append(f'<clipPath id="idc-{theme}"><rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="14"/></clipPath>'
                  f'<clipPath id="idp-{theme}"><rect x="{bx + 18}" y="{by + 70}" width="100" height="133" rx="8"/></clipPath>'
                  f'<linearGradient id="holo-{theme}" x1="0" y1="0" x2="1" y2="0">'
                  f'<stop offset="0" stop-color="{t["a1"]}" stop-opacity="0"/><stop offset=".35" stop-color="{t["a1"]}" stop-opacity=".35"/>'
                  f'<stop offset=".55" stop-color="{t["a2"]}" stop-opacity=".35"/><stop offset=".75" stop-color="{t["a3"]}" stop-opacity=".3"/>'
                  f'<stop offset="1" stop-color="{t["a3"]}" stop-opacity="0"/></linearGradient>')
    card_rect = f'<rect x="{bx}" y="{by}" width="{bw}" height="{bh}" rx="14" fill="{t["surface"]}" stroke="{t["border"]}" stroke-width="1.5"/>'
    slot = f'<rect x="{cx - 22}" y="{by + 12}" width="44" height="8" rx="4" fill="{t["bg"]}" stroke="{t["border"]}"/>'

    # front
    f = [f'<g class="idf" style="transform-origin:{cx}px 0">', card_rect, slot,
         f'<g clip-path="url(#idc-{theme})"><rect x="{bx}" y="{by + 28}" width="{bw}" height="30" fill="{t["a1"]}"/></g>',
         c.text(bx + 16, by + 48, "CIRCUIT LAB", SG7, 13, on_a1),
         c.text(bx + bw - 30, by + 47, "ACCESS", JB7, 9, on_a1, "end"),
         f'<circle cx="{bx + bw - 18}" cy="{by + 43}" r="6.5" fill="{on_a1}"/>'
         f'<circle class="led" cx="{bx + bw - 18}" cy="{by + 43}" r="3.6" fill="{t["a4"]}"/>',
         f'<image href="{embed(ASSETS / "photos" / "id-photo.webp", (200, 266))}" x="{bx + 18}" y="{by + 70}" width="100" height="133" '
         f'preserveAspectRatio="xMidYMid slice" clip-path="url(#idp-{theme})"/>',
         f'<rect x="{bx + 18}" y="{by + 70}" width="100" height="133" rx="8" fill="none" stroke="{t["border"]}"/>',
         # contact chip
         f'<rect x="{bx + 132}" y="{by + 72}" width="40" height="30" rx="5" fill="#D4AB4C"/>',
         f'<path d="M{bx + 132} {by + 82}h13v10h-13M{bx + 172} {by + 82}h-13v10h13M{bx + 145} {by + 72}v30M{bx + 159} {by + 72}v30" '
         f'fill="none" stroke="#A8822F" stroke-width="1.2"/>']
    for i, (lab, val) in enumerate((("ID NO.", badge_id), ("SINCE", d.get("since", "2023")), ("REPOS", f"{d['public_repos']} public"))):
        yy = by + 124 + i * 28
        f += [c.text(bx + 132, yy, lab, JB4, 8.5, t["muted"]), c.text(bx + 132, yy + 14, val, JB7, 11, t["text"])]
    if SG7.width(d["name"], 18) > bw - 32:
        raise ValueError("name too long for the badge")
    f += [c.text(bx + 18, by + 228, d["name"], SG7, 18, t["text"]),
          c.text(bx + 18, by + 245, ROLES[0], JB4, 10, t["muted"]),
          code39(badge_id, bx + 18, by + 256, bw - 36, 22, t["text"]),
          c.text(cx, by + 291, f"*{badge_id}*", JB4, 8, t["muted"], "middle"),
          f'<g clip-path="url(#idc-{theme})"><rect class="holo" x="{bx - 120}" y="{by - 20}" width="110" height="{bh + 40}" '
          f'fill="url(#holo-{theme})" transform="skewX(-18)"/></g>', "</g>"]
    c.add(*f)

    # back
    b = [f'<g class="idb" style="transform-origin:{cx}px 0">', card_rect, slot,
         f'<g clip-path="url(#idc-{theme})"><rect x="{bx}" y="{by + 30}" width="{bw}" height="34" fill="{ink}"/></g>',
         c.text(bx + 18, by + 90, "if found, please return to", JB4, 10, t["muted"]),
         c.text(bx + 18, by + 106, f"github.com/{d['login']}", JB7, 10.5, t["text"]),
         c.text(bx + 18, by + 134, "portfolio", JB4, 10, t["muted"]),
         c.text(bx + 18, by + 150, "shib-sankar-das-portfolio", JB7, 10.5, t["a1"]),
         c.text(bx + 18, by + 164, ".netlify.app", JB7, 10.5, t["a1"])]
    for j in range(3):                                # NFC mark + hint on one row
        r = 5 + j * 5
        b.append(f'<path d="M{bx + 20 + j * 5} {by + 196 - r}a{r} {r} 0 0 1 0 {2 * r}" fill="none" '
                 f'stroke="{t["a1"]}" stroke-width="1.8" stroke-linecap="round"/>')
    b += [c.text(bx + 56, by + 200, "tap: opens the portfolio", JB4, 9.5, t["muted"]),
          f'<line x1="{bx + 18}" y1="{by + 254}" x2="{bx + bw - 18}" y2="{by + 254}" stroke="{t["border"]}"/>',
          f'<path d="M{bx + 24} {by + 248}c8-18 14-18 12-2s6-14 12-10 2 10 10 2 8-8 14 0 10-6 16-4" fill="none" stroke="{t["a1"]}" '
          f'stroke-width="1.8" stroke-linecap="round"/>',
          c.text(bx + 18, by + 268, "signature", JB4, 8.5, t["muted"]),
          c.text(bx + bw - 18, by + 268, f"updated {d['updated']}", JB4, 8.5, t["muted"], "end"),
          c.text(cx, by + 290, "property of the Circuit Lab", JB4, 8, t["muted"], "middle"), "</g>"]
    c.add(*b)
    # scanner beam (once)
    c.add(f'<g clip-path="url(#idc-{theme})"><rect class="beam" x="{bx}" y="{by - 4}" width="{bw}" height="4" fill="{t["a4"]}" opacity="0"/></g>')
    c.add("</g>")

    # badge reader terminal
    tx, ty, tw, th = 330, 64, W - 32 - 330, 300
    c.add(f'<rect x="{tx}" y="{ty}" width="{tw}" height="{th}" rx="12" fill="{t["surface"]}" stroke="{t["border"]}"/>',
          f'<path d="M{tx} {ty + 12}a12 12 0 0 1 12-12h{tw - 24}a12 12 0 0 1 12 12v18H{tx}Z" fill="{t["border"]}" fill-opacity=".45"/>',
          *(f'<circle cx="{tx + 18 + i * 14}" cy="{ty + 15}" r="4.5" fill="{col}"/>' for i, col in enumerate((t["a3"], t["a2"], t["a4"]))),
          c.text(tx + tw / 2, ty + 19, "badge-reader", JB4, 10.5, t["muted"], "middle"))
    # the scan prints a short about-me paragraph (the numbers already live in the stats cards)
    rows, cur = [], ""
    for word in ABOUT.split():
        if cur and JB4.width(f"{cur} {word}", 12) > tw - 40:
            rows.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}".strip()
    rows.append(cur)
    if len(rows) > 7:
        raise ValueError(f"ABOUT needs {len(rows)} lines in the badge reader; it has room for 7")
    command = [("$ ", JB4, t["muted"]), (f"badge-reader --scan {badge_id} --about", JB4, t["text"])]
    if sum(f_.width(s_, 12) for s_, f_, _ in command) > tw - 40:
        raise ValueError("reader command too long")
    t0, gy = 1.5, ty + 258
    c.add(f'<g class="ln" style="animation-delay:{t0:.2f}s">{c.spans(tx + 20, ty + 62, command, 12)}</g>')
    for i, row in enumerate(rows):
        c.add(f'<g class="ln" style="animation-delay:{t0 + .4 + i * .22:.2f}s">'
              f'{c.text(tx + 20, ty + 94 + i * 21, row, JB4, 12, t["text"])}</g>')
    granted = t0 + .4 + len(rows) * .22 + .2
    c.add(f'<g class="ln" style="animation-delay:{granted:.2f}s">{c.spans(tx + 20, gy, [("ACCESS GRANTED", JB7, t["a4"])], 12)}</g>')
    gx = tx + 20 + JB7.width("ACCESS GRANTED", 12) + 6
    c.add(f'<rect class="cur2" x="{gx:.1f}" y="{gy - 11}" width="7" height="13" fill="{t["a4"]}"/>')
    c.add(c.text(tx + tw - 18, ty + th - 14, "click the card to open the portfolio", JB4, 9.5, t["muted"], "end"))

    c.css(f".idb{{transform:scaleX(0)}}.idcard:hover .idf{{transform:scaleX(0)}}.idcard:hover .idb{{transform:none}}")
    c.motion(f"@keyframes swing{{from{{transform:rotate(-2.2deg)}}to{{transform:rotate(2.2deg)}}}}"
             f".swing{{transform-origin:{cx}px -40px;animation:swing 3.6s ease-in-out infinite alternate}}"
             "@keyframes flipF{0%,42%{transform:scaleX(1)}45%,88%{transform:scaleX(0)}91%,100%{transform:scaleX(1)}}"
             "@keyframes flipB{0%,45%{transform:scaleX(0)}48%,85%{transform:scaleX(1)}88%,100%{transform:scaleX(0)}}"
             ".idf{animation:flipF 16s ease-in-out infinite 2s}.idb{animation:flipB 16s ease-in-out infinite 2s}"
             ".idcard:hover .idf,.idcard:hover .idb{animation:none}"
             "@keyframes holo{from{transform:skewX(-18deg) translateX(0)}to{transform:skewX(-18deg) translateX(560px)}}"
             ".holo{animation:holo 4.2s ease-in-out infinite 1s}"
             f"@keyframes beam{{0%{{opacity:1;transform:translateY(0)}}100%{{opacity:1;transform:translateY({bh}px)}}}}"
             ".beam{animation:beam 1.2s ease-in-out 2 alternate .2s}"
             f"@keyframes ledgo{{0%,99.9%{{fill:{t['a2']}}}100%{{fill:{t['a4']}}}}}.led{{animation:ledgo {granted:.2f}s linear both}}"
             + POP + ".ln{animation:pop .35s ease-out both}"
             "@keyframes blink{50%{opacity:0}}"
             f".cur2{{animation:pop .35s ease-out both {granted:.2f}s,blink 1s steps(1) infinite {granted + .4:.2f}s}}")
    return c


# ── 7. Language aquarium: vendored GitHub-Fish-Tank (MIT) with Circuit Lab water ─────────
AQUA = {  # passed to profile/vendor/fish-tank/cli.js
    "dark": dict(water=["#0E3540", "#0A2730", "#061920"], sand="#7D6A4F", pill="#0B0F14", text="#E6EDF3",
                 bubble="#9FEEE0", bubbleStroke="none", ray="#BFF7EE", rayOpacity=.07, pcbLed="#4ADE80"),
    "light": dict(water=["#F0FFFC", "#C4F4EB", "#8EDFD2"], sand="#E2CB9C", pill="#FFFFFF", text="#1F2328",
                  bubble="#FFFFFF", bubbleStroke="#0F766E", ray="#FFFFFF", rayOpacity=.30, pcbLed="#16A34A"),
}


PRIVATE_LANGS = True      # False: only public repositories count, nothing about private ones is read or published
NOTEBOOK = "Jupyter Notebook"
LOGOS = {name.lower(): slug for name, slug in ICONS["languages"].items()}      # (GitHub has changed the case of names)


def human_bytes(n):
    return f"{n / 1e6:.1f} MB" if n >= 999_500 else f"{n / 1e3:.0f} KB" if n >= 1000 else f"{n} B"


def percent(share):
    return f"{share:.1f}%" if share >= .05 else "<0.1%"


def letters(name):
    """The tile of a language without a logo: PowerShell → PS, Inno Setup → IS, Smarty → Sm."""
    words, capitals = re.findall(r"[A-Za-z0-9][\w#*]*", name), re.findall("[A-Z]", name)
    if len(words) > 1:
        return (words[0][0] + words[1][0]).upper()
    return "".join(capitals[:2]) if len(capitals) > 1 else name[:2]


def language_shares(d):
    """[(language, bytes, percent), …] over all my repositories, biggest first."""
    totals = dict(d.get("languages") or [])
    if PRIVATE_LANGS:
        for name, size in (d.get("private_languages") or {}).items():
            totals[name] = totals.get(name, 0) + size
    total = sum(totals.values())
    return [(n, b, 100 * b / total) for n, b in sorted(totals.items(), key=lambda kv: (-kv[1], kv[0])) if b > 0]


# AQUARIUM.md lists the animal of every language there is. I block one there, and nothing else ever blocks one.
FISH_LIST = REPO / "AQUARIUM.md"
ROOM = 60                                       # each animal costs the page some work, so there is an end to it
KINDS = {name: kind for name, (kind, *_) in json.loads(
    (HERE / "vendor" / "fish-tank" / "lib" / "linguist.json").read_text(encoding="utf-8"))["languages"].items()}


def blocked_languages(text):
    """{name in lower case: name} of the rows of AQUARIUM.md that say yes in the first column."""
    blocked = {}
    for line in text.splitlines():
        mark, *cells = [c.strip() for c in line.strip().strip("|").split("|")]
        name = next((c for c in cells if re.search(r"\w", c) and not c.isdigit()), "")      # (its place may come first)
        if re.fullmatch(r"\W*(y(e\w*)?|x|true|blocked)\W*", mark, re.I) and name not in ("", "Language"):
            blocked[name.lower()] = name
    return blocked


def swimming(d):
    """The languages with an animal in the aquarium, biggest first. Their shares are of all my code, the blocked languages included."""
    blocked = blocked_languages(FISH_LIST.read_text(encoding="utf-8")) if FISH_LIST.exists() else {}
    return [lang for lang in language_shares(d) if lang[0].lower() not in blocked]


def fish_tank(job):
    """The answer of profile/vendor/fish-tank/cli.js to a job."""
    res = subprocess.run(["node", str(HERE / "vendor" / "fish-tank" / "cli.js")], input=json.dumps(job),
                         capture_output=True, text=True, encoding="utf-8", check=True)
    return json.loads(res.stdout)


def markdown_table(head, rows, right=()):
    """The lines of a Markdown table that also lines up in the editor. `right`: the columns to align right."""
    width = [max(3, *(len(r[i]) for r in [head, *rows])) for i in range(len(head))]
    rule = ["-" * (w - 1) + (":" if i in right else "-") for i, w in enumerate(width)]
    return ["| " + " | ".join(c.rjust(w) if i in right else c.ljust(w) for i, (c, w) in enumerate(zip(r, width))) + " |"
            for r in [head, rule, *rows]]


def fish_list(d, old):
    """AQUARIUM.md with today's numbers. What the first column of the old text says stays as it is."""
    blocked, langs, known = blocked_languages(old), language_shares(d), {name.lower(): name for name in KINDS}
    used = {name.lower() for name, *_ in langs}
    animal = fish_tank({"which": [*KINDS, *(name for name, *_ in langs)]})      # language: [its animal, why this one]
    swim = [[name, *animal[name], percent(p), human_bytes(b)] for name, b, p in langs if name.lower() not in blocked]
    swim = [["no", str(i), *row] for i, row in enumerate(swim, 1)]
    out = [["yes", name, animal[name][0], percent(p), human_bytes(b)] for name, b, p in langs if name.lower() in blocked]
    out += [["yes", known[key], animal[known[key]][0], "", "not used yet"] if key in known else ["yes", name, "", "", "unknown name"]
            for key, name in sorted(blocked.items()) if key not in used]
    unused = [["no", name, animal[name][0], kind] for name, kind in KINDS.items() if name.lower() not in used | blocked.keys()]
    numbered, numbers = ["Blocked", "#", "Language", "Animal", "Why this one", "Share", "Code"], (1, 5, 6)
    page = [
        '<!-- profile/render.py writes this page again whenever it draws the aquarium. Only the "Blocked" column is yours: '
        "it is read first and kept. -->", "",
        "# Animals in the language aquarium", "",
        f"**{len(swim[:ROOM])} in the aquarium · {len(out)} blocked · {len(unused)} not used yet** "
        f"({len(swim) + len(out) + len(unused)} languages in all)", "",
        f"**To remove an animal:** [open this page in the editor](https://github.com/{LOGIN}/{LOGIN}/edit/main/{FISH_LIST.name}), "
        "change the `no` in front of its language to `yes`, and commit. A few minutes later it is gone from the profile. "
        "`no` brings it back.", "",
        "- The percentages of the others do not change: a blocked language still counts as part of the code.",
        "- Only a `yes` on this page blocks an animal. When you use a new language, its animal comes into the aquarium by itself.",
        "- Names, numbers and percentages are updated every 3 hours, so change only the first column.", "",
        f"## In the aquarium ({len(swim[:ROOM])})", "", *markdown_table(numbered, swim[:ROOM], numbers), ""]
    if PRIVATE_LANGS and d.get("private_changed"):
        day = dt.date.fromisoformat(d["private_changed"])
        page += [f"The code in your private repositories is included. Its numbers last changed on {day.day} {day:%B %Y}. If that date "
                 "stays old although you have pushed private code, the secret `LANGUAGES_TOKEN` is missing or has expired "
                 "(see [the workflow](.github/workflows/profile-cards.yml)).", ""]
    if swim[ROOM:]:
        page += [f"## Waiting for room ({len(swim[ROOM:])})", "", f"Only the {ROOM} biggest animals fit in. Block one, and the next "
                 "comes in.", "", *markdown_table(numbered, swim[ROOM:], numbers), ""]
    page += [f"## Blocked ({len(out)})", "", *(markdown_table(["Blocked", "Language", "Animal", "Share", "Code"], out, (3, 4)) if out else
                                               ["No animal is blocked."]), "",
             f"## Not used yet ({len(unused)})", "",
             "These animals are ready for the day you use their language. A `yes` blocks one in advance. GitHub does not count the "
             "kinds `data` and `prose` (JSON, YAML, Markdown and so on) unless a repository asks for it.", "",
             "<details>", f"<summary>Show all {len(unused)}</summary>", "", *markdown_table(["Blocked", "Language", "Animal", "Kind"], unused),
             "", "</details>"]
    return "\n".join(page) + "\n"


def aquarium(theme, d):
    t = THEMES[theme]
    langs = swimming(d)
    shown = langs[:ROOM]
    private = PRIVATE_LANGS and bool(d.get("private_languages"))
    animal = fish_tank({"which": [n for n, *_ in shown]})
    c = Card("aquarium", theme, 484, "Language aquarium",
             "An aquarium where each animal is a programming language from my "
             + ("public and private" if private else "public") + " repositories, sized by its share of the code: "
             + (", ".join(f"{n} {percent(p)} ({animal[n][0]})" for n, _, p in shown) or "no animals at the moment")
             + ". Of Jupyter notebooks, only the code cells count.")
    fish = []
    for name, size, share in shown:
        short, details = name.removesuffix(" Notebook"), f"{percent(share)} · {human_bytes(size)}"
        label = f"{short} {percent(share)}" if share >= .5 else short      # below, lib/renderer.js shrinks the label, too
        slug = LOGOS.get(name.lower())
        icon = {"path": ICONS["icons"][slug]["path"], "fill": icon_fill(slug, theme)} if slug else {"letters": letters(name)}
        for font, s, fs in ((JB7, label, 11), (JB7, icon.get("letters", ""), 7), (JB7, name, 11.5), (JB4, details, 11.5)):
            c._use(font, s, fs)
        fish.append(dict(language=name, percentage=share, label=label, labelWidth=JB7.width(label, 11),
                         tip=f"{name} · {details}", tipLines=[name, details],
                         tipWidth=max(JB7.width(name, 11.5), JB4.width(details, 11.5)), icon=icon))
    c._use(JB7, "ESP32", 7.5)
    job = {"fish": fish, "theme": {**AQUA[theme], "font": "JB"}, "idPrefix": f"aq-{theme}"}
    out = fish_tank(job)
    c.h += out["height"] - 400        # the tank is as high as it has to be: animals that walk have a strip of sand of their own
    c.frame()

    title = "Language aquarium"
    c.add(c.text(32, 46, title, SG7, 21, t["text"]),
          c.text(32 + SG7.width(title, 21) + 14, 46, "size = share of code", JB4, 11, t["muted"]))
    # share bar (the animals' colours), right-aligned in the header
    bx, bw, x = W - 32 - 260, 260, W - 32 - 260
    c.add(f'<rect x="{bx}" y="30" width="{bw}" height="8" rx="4" fill="{t["border"]}"/>')
    c.defs.append(f'<clipPath id="aq-bar-{theme}"><rect x="{bx}" y="30" width="{bw}" height="8" rx="4"/></clipPath>')
    c.add(f'<g clip-path="url(#aq-bar-{theme})">')
    for name, _, share in shown:
        w = bw * share / 100
        c.add(f'<rect x="{x:.1f}" y="30" width="{w + .6:.1f}" height="8" fill="{out["colors"][name]}"/>')
        x += w
    count = f"{len(shown)} of {len(langs)}" if len(shown) < len(langs) else len(langs)
    code = human_bytes(sum(b for _, b, _ in language_shares(d)))        # all of it, as the shares are of all of it
    c.add("</g>", c.text(W - 32, 52, f"{count} language{'s' * (len(langs) != 1)} · {code} of code in "
                                     + ("public + private repos" if private else "public repos"), JB4, 10, t["muted"], "end"))
    c.add(out["svg"].replace("<svg ", '<svg x="20" y="64" ', 1))
    return c


# ── 11. Waves: own header banner and footer (replace capsule-render, so nothing external) ──
WAVES = {
    "dark": dict(stops=["#0B0F14", "#0E4D47", "#14806F"], name="#E6EDF3", tag="#99F6E4"),
    "light": dict(stops=["#F6F8FA", "#CCFBF1", "#99F6E4"], name="#0F766E", tag="#1F2328"),
}


def wave_d(y0, amp, period, x0, x1, close_y):
    """A sine-like wave from x0 to x1 (whole periods, so a shift by one period loops seamlessly)."""
    d, x = f"M{x0} {close_y}V{y0}", x0
    while x < x1:
        h = period / 2
        d += f"q{h / 2:g} {-amp:g} {h:g} 0t{h:g} 0"
        x += period
    return d + f"V{close_y}Z"


def banner(theme, d):
    w = WAVES[theme]
    c = Card("banner", theme, 190, f"{d['name']}: Coding · Hardware · Tech Adventures",
             "Header banner with gently moving waves.")
    c.defs.append(f'<linearGradient id="bn-{theme}" x1="0" y1="0" x2="1" y2="0">'
                  + "".join(f'<stop offset="{o}" stop-color="{col}"/>' for o, col in zip((0, .55, 1), w["stops"])) + "</linearGradient>"
                  f'<clipPath id="bnc-{theme}"><rect width="{W}" height="190"/></clipPath>')
    per = 420
    c.add(f'<g clip-path="url(#bnc-{theme})">',
          f'<g class="wv wv2"><path d="{wave_d(158, 13, per, -per, W + per, 0)}" fill="url(#bn-{theme})" opacity=".45"/></g>',
          f'<g class="wv wv1"><path d="{wave_d(146, 11, per, -per, W + per, 0)}" fill="url(#bn-{theme})"/></g>', "</g>")
    c.add(f'<g class="bt">{c.text(W / 2, 84, d["name"], SG7, 50, w["name"], "middle")}</g>',
          f'<g class="bt" style="animation-delay:.3s">{c.text(W / 2, 116, "Coding · Hardware · Tech Adventures", SG5, 17, w["tag"], "middle")}</g>')
    c.motion(f"@keyframes wv{{from{{transform:translateX(0)}}to{{transform:translateX({per}px)}}}}"
             ".wv1{animation:wv 14s linear infinite}.wv2{animation:wv 22s linear infinite reverse}"
             "@keyframes bt{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.bt{animation:bt 1s ease-out both}")
    return c


def wave_footer(theme, d):
    w = WAVES[theme]
    c = Card("wavefoot", theme, 110, "Footer wave", "Decorative wave at the bottom of the profile.")
    stops = list(reversed(w["stops"]))
    c.defs.append(f'<linearGradient id="wf-{theme}" x1="0" y1="0" x2="1" y2="0">'
                  + "".join(f'<stop offset="{o}" stop-color="{col}"/>' for o, col in zip((0, .45, 1), stops)) + "</linearGradient>"
                  f'<clipPath id="wfc-{theme}"><rect width="{W}" height="110"/></clipPath>')
    per = 420
    c.add(f'<g clip-path="url(#wfc-{theme})">',
          f'<g class="wv wv2"><path d="{wave_d(34, 12, per, -per, W + per, 110)}" fill="url(#wf-{theme})" opacity=".45"/></g>',
          f'<g class="wv wv1"><path d="{wave_d(46, 10, per, -per, W + per, 110)}" fill="url(#wf-{theme})"/></g>', "</g>")
    c.motion(f"@keyframes wv{{from{{transform:translateX(0)}}to{{transform:translateX({per}px)}}}}"
             ".wv1{animation:wv 16s linear infinite reverse}.wv2{animation:wv 24s linear infinite}")
    return c


def coffee(theme):
    """Own 'Buy me a coffee' button (was an image from the vendor's CDN)."""
    t = THEMES[theme]
    label, fs = "Buy me a coffee", 15
    wtxt = SG7.width(label, fs)
    w, h = round(16 + 24 + 10 + wtxt + 18), 44
    icon = ICONS["icons"]["buymeacoffee"]["path"]
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">'
            f'<title>{label}</title><style>{SG7.face(label)}</style>'
            f'<rect x=".5" y=".5" width="{w - 1}" height="{h - 1}" rx="12" fill="#FFDD00" stroke="{t["border"]}"/>'
            f'<path transform="translate(16 10)" fill="#1F2328" d="{icon}"/>'
            f'<text x="50" y="27.5" font-family="SG" font-weight="700" font-size="{fs}" fill="#1F2328">{label}</text></svg>')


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


# ── Data (what any signed-out visitor can see; private_languages is the one exception) ──
def http(url, token=None, accept="application/vnd.github+json"):
    headers = {"User-Agent": "profile-render", "Accept": accept}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
        return r.read().decode(errors="replace")       # (a notebook may hold anything)


def scrape_calendar():
    """{date: [count, level]} from the public contributions calendar (what any visitor sees)."""
    html = http(f"https://github.com/users/{LOGIN}/contributions", accept="text/html")
    cells = {}
    for tag in re.findall(r"<td\b[^>]*ContributionCalendar-day[^>]*>", html):
        a = dict(re.findall(r'([\w-]+)="([^"]*)"', tag))
        if "data-date" in a and "id" in a:
            cells[a["id"]] = (a["data-date"], int(a.get("data-level") or 0))
    days = {}
    for cid, tip in re.findall(r'for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)</tool-tip>', html):
        m = re.match(r"(\d[\d,]*) contributions?", tip)
        if cid in cells:
            date, level = cells[cid]
            days[date] = [int(m.group(1).replace(",", "")) if m else 0, level]
    if len(days) < 300:
        raise RuntimeError("contribution calendar format changed")
    return dict(sorted(days.items()))


def weekly(days):
    weeks = {}
    for ds, (n, _) in days.items():
        day = dt.date.fromisoformat(ds)
        start = day - dt.timedelta(days=(day.weekday() + 1) % 7)       # weeks start on Sunday, like GitHub
        weeks[start] = weeks.get(start, 0) + n
    return [weeks[k] for k in sorted(weeks)][-53:]


def streaks(days):
    """Longest run of active days, and the run that is still going (today may still be empty)."""
    counts = [n for n, _ in days.values()]
    longest = run = 0
    for n in counts:
        run = run + 1 if n else 0
        longest = max(longest, run)
    current, tail = 0, counts[:-1] if counts and counts[-1] == 0 else counts
    for n in reversed(tail):
        if not n:
            break
        current += 1
    return current, longest


def search_count(kind, q):
    """Public search totals. Deliberately unauthenticated + is:public: a token could count private work."""
    url = f"https://api.github.com/search/{kind}?" + urllib.parse.urlencode({"q": f"{q} is:public", "per_page": 1})
    return json.loads(http(url))["total_count"]


def own_repos(url, private, token):
    """My own repositories from a paged list, without forks: only the public or only the private ones."""
    repos, page = [], 1
    while True:
        batch = json.loads(http(f"{url}&per_page=100&page={page}", token))
        repos += [r for r in batch if r["private"] == private and not r["fork"] and r["owner"]["login"].lower() == LOGIN.lower()]
        if len(batch) < 100:
            return repos
        page += 1


def code_bytes(notebook):
    """Bytes in the code cells of a Jupyter notebook: no notes, outputs or pictures."""
    try:
        nb = json.loads(notebook)
        cells = nb.get("cells") or [c for sheet in nb.get("worksheets", []) for c in sheet.get("cells", [])]   # (old format)
        return sum(len("".join(c.get("source") or c.get("input") or "").encode()) for c in cells if c.get("cell_type") == "code")
    except (ValueError, AttributeError, TypeError):         # not a notebook inside
        return 0


def sum_languages(repos, token, seen=None):
    """({language: bytes}, {blob sha: code bytes of a notebook}) of these repositories, as GitHub counts them.

    GitHub counts the outputs and pictures in a notebook as well, some 50 times as much as its code, which would swamp
    every other language. So notebooks are read here and only their code cells count. `seen` holds the last results by
    blob sha, so each version of a notebook is downloaded once. Without `seen`, notebooks are left out."""
    totals, notebooks = {}, {}
    for r in repos:
        try:
            sizes = json.loads(http(r["languages_url"], token))
        except urllib.error.HTTPError as e:
            if e.code in (404, 451):            # deleted or blocked since it was listed
                continue
            raise
        if sizes.pop(NOTEBOOK, 0) and seen is not None:
            branch = urllib.parse.quote(r["default_branch"], safe="")
            files = json.loads(http(f"{r['url']}/git/trees/{branch}?recursive=1", token))["tree"]
            blobs = {f["sha"]: f["url"] for f in files if f["type"] == "blob" and f["path"].endswith(".ipynb")
                     and ".ipynb_checkpoints/" not in f["path"]}
            code = {sha: seen[sha] if sha in seen else code_bytes(http(url, token, "application/vnd.github.raw+json"))
                    for sha, url in blobs.items()}
            notebooks |= code
            sizes[NOTEBOOK] = sum(code.values())
        for name, size in sizes.items():
            totals[name] = totals.get(name, 0) + size
    return totals, notebooks


def private_languages(last):
    """{language: bytes} of all my private repositories together, rounded.

    data.json, the aquarium and the log of the Action are public, so nothing else about private repositories may leave
    this function: not a name, not how many there are, not an error message with an address in it.
    LANGUAGES_TOKEN is a fine-grained token for all my repositories with the "Metadata: read-only" permission, which
    lists repositories and their languages but cannot read code. Without it, or if it stops working, `last` stays."""
    token = os.environ.get("LANGUAGES_TOKEN")
    if not token:
        return last
    try:
        repos = own_repos("https://api.github.com/user/repos?affiliation=owner&visibility=private", True, token)
        totals, _ = sum_languages(repos, token)
    except Exception as e:
        print(f"LANGUAGES_TOKEN: failed ({getattr(e, 'code', type(e).__name__)}), the last private totals stay")
        return last
    if not totals:
        print("LANGUAGES_TOKEN: sees no private code, the last private totals stay")
        return last
    return {name: int(float(f"{size:.3g}")) for name, size in sorted(totals.items())}


def fetch(old):
    token = os.environ.get("GITHUB_TOKEN")      # only raises the REST rate limit; what it is used for is public data
    user = json.loads(http(f"https://api.github.com/users/{LOGIN}", token))
    d = {"login": user["login"], "name": (user.get("name") or user["login"]).strip(),
         "public_repos": user["public_repos"], "followers": user["followers"]}
    own = own_repos(f"https://api.github.com/users/{LOGIN}/repos?type=owner", False, token)
    d["stars"] = sum(r["stargazers_count"] for r in own)

    try:
        langs, d["notebooks"] = sum_languages(own, token, old.get("notebooks") or {})
        d["languages"] = sorted(([k, v] for k, v in langs.items()), key=lambda kv: (-kv[1], kv[0]))
    except Exception as e:                      # without some repositories the shares would be wrong: keep the last ones
        if "languages" not in old:
            raise
        print(f"languages not read ({e}), the last ones stay")
        d |= {k: old[k] for k in ("notebooks", "languages") if k in old}
    if PRIVATE_LANGS:
        last = old.get("private_languages") or {}
        d["private_languages"] = private_languages(last)
        same = d["private_languages"] == last and "private_changed" in old
        d["private_changed"] = old["private_changed"] if same else dt.datetime.now(dt.timezone.utc).date().isoformat()

    days = scrape_calendar()
    d["contributions"] = sum(n for n, _ in days.values())
    d["weeks"] = weekly(days)
    d["days"] = [[k, n, lvl] for k, (n, lvl) in days.items()]
    d["streak"], d["longest_streak"] = streaks(days)
    best = max(days.items(), key=lambda kv: kv[1][0])
    d["best_day"] = [best[0], best[1][0]]
    d["commits"] = search_count("commits", f"author:{LOGIN}")
    d["prs"] = search_count("issues", f"type:pr author:{LOGIN}")
    d["issues"] = search_count("issues", f"type:issue author:{LOGIN}")
    d["since"] = user["created_at"][:4]
    return d


def load_data():
    old = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else None
    if OFFLINE and old:
        return old
    try:
        d = fetch(old or {})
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


def write_fish_list(d):
    old = FISH_LIST.read_text(encoding="utf-8") if FISH_LIST.exists() else ""
    new = fish_list(d, old)
    if new != old:
        FISH_LIST.write_text(new, encoding="utf-8", newline="\n")
        print(f"  wrote {FISH_LIST.name}")


def main():
    d = load_data()
    if not STATIC:
        write_fish_list(d)
    print(f"data: {d['public_repos']} repos, {d['stars']} stars, {d['followers']} followers, "
          f"{d['contributions']} contributions, as of {d['updated']}")
    for theme in THEMES:
        for build in (banner, hero, about, idcard, offscreen, stack, hardware, city, aquarium, connect, footer, wave_footer):
            card = build(theme, d)
            write(OUT / f"{card.name}-{theme}.svg", card.svg())
        for key in LINK_TILES:
            write(OUT / "links" / f"{key}-{theme}.svg", link_tile(key, theme))
        write(OUT / "links" / f"coffee-{theme}.svg", coffee(theme))


if __name__ == "__main__":
    main()
