// profile mod (new file): a fish for every language GitHub can detect.
//
// GitHub recognises 869 languages (lib/linguist.json, refreshed by profile/fetch_languages.py). fish-shapes.js
// has hand-drawn fish for 38 of them; this file designs all the others. A language gets
//   · a body plan, one of 30 sea creatures. Where there is a reason it is chosen for it (FAMILIES: build tools
//     are hammerheads, style sheets are bettas, query languages are dolphins, command shells live in shells),
//     otherwise it is picked from the language's name;
//   · its own proportions, tail, fins, pattern and second colour, all derived from the name, so a language
//     always looks the same and no two look alike;
//   · its official GitHub colour.
// A language newer than the table is designed in the same way from its name alone.
//
// Drawing units are those of fish-shapes.js: nose to the right, about 45 units long, y down. Every design
// also returns its bounding box, the body's height at the middle of it (the renderer needs both to turn the
// fish round like a solid) and its painted area (so that its size can follow the language's share exactly).
// The hand-drawn shapes have all three measured in shape-boxes.js.
'use strict';

const { LANGUAGE_SHAPES, LANGUAGE_COLORS, getFishShape } = require('./fish-shapes');
const { BOXES, JOINTS, AREAS } = require('./shape-boxes');
const LINGUIST = require('./linguist.json').languages;      // name → [type, colour, group]

// ---------- which creature for which language ----------

// [body plan, pattern (null = from the name), languages]
const FAMILIES = [
  // build tools: they hammer things together
  ['hammer', null, 'CMake|Makefile|Meson|Ninja|Just|Gradle|QMake|Ant Build System|BitBake|BuildStream|Soong|GN|Starlark|Xmake|M4|Earthly|Module Management System|Linker Script|Dune|Linux Kernel Module|Maven POM|Microsoft Visual Studio Solution|Microsoft Developer Studio Project|SWIG'],
  // style sheets: the best-dressed fish there is
  ['betta', null, 'SCSS|Sass|Less|Stylus|PostCSS|SugarSS|CartoCSS|QML|Slint|GtkRC|Mermaid|LookML'],
  // <angle> brackets: angelfish
  ['angel', null, 'EJS|Twig|Jinja|Nunjucks|Liquid|Blade|Latte|Pug|Haml|Slim|Go Template|Velocity Template Language|FreeMarker|Mako|Genshi|StringTemplate|Closure Templates|XML|XSLT|XQuery|XProc|SVG|XPages|Marko|Riot|Vento|Antlers|MTML|templ|mdsvex|ColdFusion|ASP.NET|Classic ASP|Myghty|AngelScript'],
  // carries a light bulb, like Smarty's logo, or works in the dark close to the machine
  ['angler', null, 'Smarty|LLVM|LLVM TableGen|MLIR|IL Assembly|Jasmin|Smali|GDB|ObjDump|C-ObjDump|Cpp-ObjDump|D-ObjDump|Brainfuck|Befunge|HolyC|Redcode|DTrace|Yul|Untyped Plutus Core'],
  // whiskers and moustaches
  ['cat', null, 'Mustache|Handlebars|LOLCODE|Cooklang|Fancy|Tcl'],
  // flat sheets of paper
  ['manta', null, 'Markdown|RMarkdown|MDX|reStructuredText|AsciiDoc|Org|Textile|Creole|Wikitext|RDoc|Pod|Pod 6|Text|Texinfo|Muse|Gemini|Sweave|Rich Text Format|Raku|PostScript|Roff|RUNOFF|Typst'],
  // command shells live in a shell
  ['hermit', null, 'PowerShell|Nushell|ShellSession|Elvish|Xonsh|crontab|Procfile'],
  ['nautilus', null, 'Batchfile|DIGITAL Command Language|JCL|CLLE|Wolfram Language|Maple|Macaulay2|GAP|Sage|METAFONT|MetaPost|Asymptote|mupad'],
  // shaders: every colour of light
  ['lion', 'rainbow', 'GLSL|HLSL|WGSL|WESL|GDShader|ShaderLab|Metal|Slang|RenderScript|POV-Ray SDL'],
  ['lion', null, 'Nim|Groovy|Squirrel|Ballerina'],
  // query languages: the clever ones that find things
  ['dolphin', null, 'SQL|TSQL|PLSQL|SQLPL|HiveQL|SurrealQL|EdgeQL|Cypher|GraphQL|SPARQL|Kusto|DAX|Power Query|CodeQL|CQL|Prisma|jq|JSONiq|OverpassQL|FLUX|ABAP CDS|CAP CDS|Smalltalk'],
  ['elephant', null, 'PLpgSQL'],
  // parentheses everywhere: arms everywhere
  ['squid', null, 'Common Lisp|Emacs Lisp|Scheme|Racket|NewLisp|PicoLisp|Fennel|Janet|Hy|LFE|hoon|wisp|Shen|Arc|CLIPS|PDDL|edn|Lark'],
  ['octo', null, 'Prolog|Logtalk|Mercury|Answer Set Programming|MiniZinc|Oz|Curry|Alloy|Puppet|Salt|Nextflow|Common Workflow Language|WDL'],
  // proof assistants (and turtle graphics): slow, sure and always right
  ['turtle', null, 'Agda|Rocq Prover|Lean|Isabelle|Idris|F*|Dafny|TLA|SMT|Boogie|Lambdapi|EasyCrypt|KFramework|NetLogo|Turtle|Whiley|Promela'],
  // Python's relatives, and languages made of one long line
  ['eel', null, 'Cython|Mojo|Vyper|Boo|GAML|J|APL|BQN|Uiua|q|sed|Awk|Regular Expression|Snakemake|NumPy|Python console|Python traceback'],
  // big, old and still working, or with a camel's hump
  ['whale', null, 'COBOL|OCaml|PL/I|RPGLE|ABAP|ALGOL|HLASM|SAS|OpenEdge ABL|M|CameLIGO|Cap\'n Proto'],
  // sharp and to the point: C's relatives
  ['sword', null, 'Objective-C|Objective-C++|Objective-J|D|V|Vala|C3|Carbon|Beef|eC|Odin|AutoHotkey|F#'],
  // built for speed
  ['shark', null, 'Cuda|HIP|ISPC|Chapel|Futhark|X10|Ada|MQL4|MQL5|Hare|Jai|ArkTS'],
  // wings and rockets
  ['flying', null, 'Astro|ActionScript|KerboScript|Haxe|Pascal|Component Pascal|Oxygene|Logos|Monkey C|Gno'],
  // a pike is a pike; long thin nozzles and needles
  ['needle', null, 'Pike|G-code|Gnuplot|Stan|YARA|Zeek|Nasal'],
  // music: curved like a treble clef
  ['seahorse', null, 'LilyPond|SuperCollider|ChucK|Csound|Csound Document|Csound Score|Faust|Max|Pure Data|Praat|Glyph'],
  // small, quick helpers
  ['shrimp', null, 'AutoIt|AppleScript|VBScript|VBA|Talon|KakouneScript|Vim Snippet|YASnippet|RobotFramework|Gherkin|Skript|mIRC Script'],
  // games: round, spiky and fun
  ['puffer', null, 'GDScript|Game Maker Language|UnrealScript|NWScript|Papyrus|Quake|QuakeC|SourcePawn|Pawn|LSL|SQF|DM|mcfunction|Ren\'Py|Ink|ZenScript|MiniScript|Godot Resource|CoffeeScript'],
  // statistics: spread out over the whole chart
  ['mola', null, 'Stata|HyPhy|IGOR Pro|NCL|Scilab|CSV|TSV|GAMS|AMPL|Linear Programming|IDL|Ox'],
  // facets
  ['disc', null, 'Crystal|Processing|Opal|Elm|Mint|Pkl|Dhall|CUE|Jsonnet|Nickel'],
  // the JVM's pond
  ['koi', null, 'Ceylon|Xtend|Gosu|Golo|AspectJ|Mirah|Fantom|Koka|KCL|KRL|Apex'],
  // functional and transparent
  ['jelly', null, 'Gleam|PureScript|Reason|ReScript|Roc|Clean|Frege|Standard ML|Flix'],
  // `fish` is, of course, a fish; the small JavaScript relatives school with it
  ['reef', null, 'fish|LiveScript|EmberScript|Imba|PogoScript|Dogescript|TypeSpec|MoonScript|Luau'],
  // a box for what is packed, shipped or built out of blocks
  ['box', null, 'Inno Setup|NSIS|Debian Package Control File|RPM Spec|JAR Manifest|Cabal Config|Protocol Buffer|Thrift|FlatBuffers|Avro IDL|HCL|Singularity|WebAssembly|OpenSCAD|JSON|YAML|TOML|STL|STEP|Wavefront Object|COLLADA|Bicep'],
  ['box', 'circuit', 'VHDL|Verilog|SystemVerilog|TL-Verilog|Veryl|Bluespec|FIRRTL|Altium Designer|KiCad Layout|KiCad Schematic|KiCad Legacy Layout|Gerber Image|Eagle|LTspice Symbol|Quartus Simulation IP|Propeller Spin'],
];
const FAMILY_OF = new Map(FAMILIES.flatMap(([plan, pattern, names]) => names.split('|').map(n => [n, { plan, pattern }])));

// the rest are picked from the name, within what suits the kind of language
const PLANS_BY_TYPE = {
  programming: ['reef', 'disc', 'torpedo', 'needle', 'puffer', 'box', 'koi', 'cat', 'whale', 'dolphin', 'shark', 'sword', 'flying', 'betta',
    'mola', 'angler', 'eel', 'manta', 'jelly', 'squid', 'octo', 'turtle', 'nautilus', 'seahorse', 'shrimp', 'lion', 'angel'],
  markup: ['angel', 'disc', 'reef', 'koi', 'flying'],
  prose: ['manta', 'flying'],
  data: ['box', 'puffer', 'mola', 'turtle', 'nautilus', 'disc', 'jelly', 'torpedo'],
};

// ---------- numbers ----------

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const n1 = v => { const r = Math.round(v * 10) / 10; return r === 0 ? 0 : r; };

function hash(text) {                                          // FNV-1a
  let h = 2166136261;
  for (const b of Buffer.from(text)) h = Math.imul(h ^ b, 16777619);
  return h >>> 0;
}
function randomFrom(seed) {                                    // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- colours ----------

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const [x, y] = [rgb(a), rgb(b)]; return hex(x.map((v, i) => lerp(v, y[i], t))); };
const lightness = h => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
function fromHsl(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return hex([f(0), f(8), f(4)]);
}
function toHsl(color) {
  const [r, g, b] = rgb(color).map(v => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  if (!d) return [0, 0, l];
  const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
const turn = (color, degrees, l) => { const [h, s, l0] = toHsl(color); return fromHsl((h + degrees + 360) % 360, Math.max(s, .35), l === undefined ? l0 : l); };

/** A language's colour on GitHub; one derived from its name where GitHub has none. */
function speciesColor(language) {
  const known = LINGUIST[language];
  if (known && known[1]) return known[1].toLowerCase();
  if (LANGUAGE_COLORS[language]) return LANGUAGE_COLORS[language];
  const rnd = randomFrom(hash(language) ^ 0x5bd1e995);
  return fromHsl(rnd() * 360, .42 + rnd() * .3, .46 + rnd() * .14);
}

// ---------- curves ----------

/** Smooth outline through points (Catmull-Rom → cubic Béziers). A point [x, y, 1] is a sharp corner. */
function curve(pts, closed = true) {
  const n = pts.length, at = i => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]), segs = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const pull = (corner, from, to) => (corner ? [0, 0] : [(to[0] - from[0]) / 6, (to[1] - from[1]) / 6]);
    const [ax, ay] = pull(p1[2], p0, p2), [bx, by] = pull(p2[2], p1, p3);
    segs.push([p1, [p1[0] + ax, p1[1] + ay], [p2[0] - bx, p2[1] - by], p2]);
  }
  return segs;
}
function flatten(segs, steps = 8) {
  const out = [segs[0][0]];
  for (const [a, b, c, d] of segs) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      out.push([0, 1].map(k => w[0] * a[k] + w[1] * b[k] + w[2] * c[k] + w[3] * d[k]));
    }
  }
  return out;
}
const pathOf = segs => `M${n1(segs[0][0][0])} ${n1(segs[0][0][1])}` +
  segs.map(([, b, c, d]) => `C${[b, c, d].map(q => `${n1(q[0])} ${n1(q[1])}`).join(' ')}`).join('');

/** Top and bottom of an outline at any x (beyond its ends: the value at the end). */
function edgesOf(segs) {
  const q = flatten(segs, 10), xs = q.map(p => p[0]), x0 = Math.min(...xs) + .05, x1 = Math.max(...xs) - .05;
  const edge = x => {
    x = clamp(x, x0, x1);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < q.length; i++) {
      const a = q[i], b = q[(i + 1) % q.length];
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
      const y = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
      lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    return [lo, hi];
  };
  return Object.assign(edge, { x0, x1 });
}

/** Area covered by a set of polygons, overlaps counted once (scan lines one unit apart). */
function coveredArea(polygons, [, y0, , y1]) {
  let total = 0;
  for (let y = y0 + .5; y < y1; y++) {
    const spans = [];
    for (const q of polygons) {
      const cuts = [];
      for (let i = 0; i < q.length; i++) {
        const a = q[i], b = q[(i + 1) % q.length];
        if ((a[1] <= y) !== (b[1] <= y)) cuts.push(lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1])));
      }
      cuts.sort((m, n) => m - n);
      for (let i = 0; i + 1 < cuts.length; i += 2) spans.push([cuts[i], cuts[i + 1]]);
    }
    spans.sort((m, n) => m[0] - n[0]);
    let end = -Infinity;
    for (const [a, b] of spans) if (b > end) { total += b - Math.max(a, end); end = b; }
  }
  return total;
}

/** Collects SVG elements, every point they cover (for the bounding box) and the filled outlines (for the area). */
function pen() {
  const out = [], pts = [], filled = [];
  const seen = (list, r = 0) => list.forEach(([x, y]) => pts.push([x - r, y - r], [x + r, y + r]));
  const op = o => (o === undefined || o === 1 ? '' : ` opacity="${o}"`);
  const list = points => points.map(q => `${n1(q[0])} ${n1(q[1])}`).join('L');
  const self = {
    out, pts, filled,
    fill(points, color, o) { const s = curve(points), f = flatten(s); seen(f); filled.push(f); out.push(`<path d="${pathOf(s)}Z" fill="${color}"${op(o)}/>`); },
    poly(points, color, o) { seen(points); filled.push(points); out.push(`<path d="M${list(points)}Z" fill="${color}"${op(o)}/>`); },
    line(points, color, width, o, smooth = true) {
      const s = smooth ? curve(points, false) : null;
      seen(smooth ? flatten(s) : points, width / 2);
      out.push(`<path d="${smooth ? pathOf(s) : `M${list(points)}`}" fill="none" stroke="${color}" stroke-width="${n1(width)}" stroke-linecap="round" stroke-linejoin="round"${op(o)}/>`);
    },
    circle(x, y, r, color, o) {
      seen([[x, y]], r); filled.push(Array.from({ length: 12 }, (_, i) => [x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6)]));
      out.push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${color}"${op(o)}/>`);
    },
    /** A limb: a smooth line through points with its own half-width at each of them. */
    tube(points, widths, color, o) {
      const mid = flatten(curve(points, false), 3), left = [], right = [];
      mid.forEach((m, i) => {
        const a = mid[Math.max(0, i - 1)], b = mid[Math.min(mid.length - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const u = i / 3, j = Math.min(widths.length - 2, Math.floor(u)), w = lerp(widths[j], widths[j + 1], u - j);
        const nx = -(b[1] - a[1]) / len * w, ny = (b[0] - a[0]) / len * w;
        left.push([m[0] + nx, m[1] + ny]); right.unshift([m[0] - nx, m[1] - ny]);
      });
      self.fill([...left, ...right], color, o);
      return edgesOf(curve([...left, ...right]));
    },
  };
  return self;
}

// ---------- fins ----------

const petal = (x, y, len, w, deg) => {                          // a leaf-shaped lobe growing out of (x, y)
  const a = deg * Math.PI / 180, [cx, sy] = [Math.cos(a), Math.sin(a)], P = (l, k) => [x + cx * l - sy * k, y + sy * l + cx * k];
  return [[x, y, 1], P(len * .55, -w), P(len, 0), P(len * .55, w)];
};

// tails: root at (x, 0), half-height h there, scale s
const TAILS = {
  fork: (x, h, s) => [[[x + 3, -h], [x - 10 * s, -10 * s, 1], [x - 5.5 * s, 0], [x - 10 * s, 10 * s, 1], [x + 3, h]]],
  moon: (x, h, s) => [[[x + 3, -h], [x - 1.5 * s, -3.4 * s], [x - 9 * s, -11.5 * s, 1], [x - 4.6 * s, -3 * s], [x - 4 * s, 0], [x - 4.6 * s, 3 * s], [x - 9 * s, 11.5 * s, 1], [x - 1.5 * s, 3.4 * s], [x + 3, h]]],
  fan: (x, h, s) => [[[x + 3, -h], [x - 6.5 * s, -8.6 * s], [x - 10.5 * s, -5 * s], [x - 10 * s, 0], [x - 10.5 * s, 5 * s], [x - 6.5 * s, 8.6 * s], [x + 3, h]]],
  lyre: (x, h, s) => [[[x + 3, -h], [x - 5 * s, -7.5 * s], [x - 16 * s, -11 * s, 1], [x - 7.5 * s, -4 * s], [x - 5 * s, 0], [x - 7.5 * s, 4 * s], [x - 16 * s, 11 * s, 1], [x - 5 * s, 7.5 * s], [x + 3, h]]],
  spade: (x, h, s) => [[[x + 3, -h], [x - 5 * s, -7 * s], [x - 13 * s, 0, 1], [x - 5 * s, 7 * s], [x + 3, h]]],
  twin: (x, h, s) => [[[x + 3, -h], [x - 8 * s, -10 * s], [x - 13 * s, -6 * s], [x - 8 * s, -1 * s], [x + 2, h * .4]], [[x + 3, h], [x - 8 * s, 10 * s], [x - 13 * s, 6 * s], [x - 8 * s, 1 * s], [x + 2, -h * .4]]],
  flag: (x, h, s) => [[[x + 3, -h, 1], [x - 8 * s, -7.5 * s, 1], [x - 6.6 * s, 0], [x - 8 * s, 7.5 * s, 1], [x + 3, h, 1]]],
  brush: (x, h, s) => [-48, -24, 0, 24, 48].map(a => petal(x + 2.5, 0, 14 * s, 1.9 * s, 180 + a)),
};

// back fins (dir -1) and belly fins (dir +1): y(x) is the body's edge, a → b front to back, h the height
const FINS = {
  sail: (y, a, b, h, dir) => [[[a, y(a), 1], [a - 1.5, y(a) + dir * h * .8], [lerp(a, b, .45), y(lerp(a, b, .45)) + dir * h], [b - 1, y(b) + dir * h * .6, 1], [b, y(b), 1]]],
  tri: (y, a, b, h, dir) => [[[a, y(a), 1], [lerp(a, b, .72), y(lerp(a, b, .6)) + dir * h * 1.15, 1], [lerp(a, b, .8), y(b) + dir * h * .3], [b, y(b), 1]]],
  swept: (y, a, b, h, dir) => [[[a, y(a), 1], [lerp(a, b, .5), y(lerp(a, b, .5)) + dir * h * .8], [b - 3, y(b) + dir * h * 1.2, 1], [lerp(a, b, .88), y(b) + dir * h * .35], [b + 1, y(b), 1]]],
  spiky: (y, a, b, h, dir) => {
    const q = [[a, y(a), 1]], n = 5;
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, x = lerp(a, b, u), next = lerp(a, b, (i + 1) / n);
      q.push([x - 1.4, y(x) + dir * h * (1.12 - .45 * u), 1], [next, y(next) + dir * h * (i < n - 1 ? .35 : 0), 1]);
    }
    return [q];
  },
  low: (y, a, b, h, dir) => [[[a, y(a), 1], [a - 2.5, y(a - 2.5) + dir * h * .5], [lerp(a, b, .5), y(lerp(a, b, .5)) + dir * h * .56], [b + .5, y(b) + dir * h * .62], [b, y(b), 1]]],
  twin: (y, a, b, h, dir) => [[a, lerp(a, b, .45), 1], [lerp(a, b, .55), b, .7]].map(([p, q, k]) => [[p, y(p), 1], [q - 1.2, y(q) + dir * h * k, 1], [q, y(q), 1]]),
  thread: (y, a, b, h, dir) => [[[a, y(a), 1], [lerp(a, b, .4), y(lerp(a, b, .4)) + dir * h * .85], [b - 6, y(b) + dir * h * 2, 1], [lerp(a, b, .85), y(b) + dir * h * .5], [b, y(b), 1]]],
  mohawk: (y, a, b, h, dir) => [0, .25, .5, .75, 1].map(u => petal(lerp(a, b, u), y(lerp(a, b, u)), h * (1.15 - .4 * u), 1.4, dir * (92 + 34 * u))),
};

// ---------- patterns ----------

/** Part of the body between x = xa..xb and the fractions fa..fb of its height (0 back, 1 belly). */
function band(k, E, xa, xb, fa, fb, color, o, { slant = 0, n = 6 } = {}) {
  const val = (f, u) => (typeof f === 'function' ? f(u) : f);
  const side = f => Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = val(f, u), x = clamp(lerp(xa, xb, u) + slant * (.5 - v), E.x0, E.x1), [t, b] = E(x);
    return [x, lerp(t, b, v)];
  });
  k.p.poly([...side(fa), ...side(fb).reverse()], color, o);
}

/** A stripe along the body, h of its height either side of f, running out to a point behind the eye. */
const ribbon = (k, E, end, f, h, color) => {
  const half = u => h * Math.min(1, .45 + u * 1.4) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .7) / .3) ** 2));
  band(k, E, E.x0, end, u => f - half(u), u => f + half(u), color, .95, { n: 10 });
};

const PATTERNS = {
  belly: (k, E) => band(k, E, E.x0, E.x1, .64, .97, k.c.light, .8, { n: 8 }),
  back: (k, E) => band(k, E, E.x0, E.x1, .03, .4, k.c.accent, .85, { n: 8 }),
  bars(k, E) {
    const want = 2 + Math.floor(k.rnd() * 3), w = lerp(4.6, 2.7, (want - 2) / 2), a = E.x0 + 4, b = E.x1 - 12;
    const n = Math.max(2, Math.min(want, Math.floor((b - a) / (w * 1.7)) + 1));      // short bodies get fewer
    for (let i = 0; i < n; i++) { const x = lerp(a, b, i / (n - 1)); band(k, E, x, x + w, .02, .98, k.c.accent, .92, { n: 2 }); }
  },
  slashes(k, E) {
    const s = k.rnd() < .5 ? 7 : -7;
    for (let i = 0; i < 4; i++) { const x = lerp(E.x0 + 6, E.x1 - 13, i / 3); band(k, E, x, x + 2.3, .03, .97, k.c.accent, .9, { slant: s, n: 2 }); }
  },
  stripe: (k, E) => ribbon(k, E, E.x1 - 7, .5, .07, k.c.accent),
  neon(k, E) {
    ribbon(k, E, E.x1 - 6, .38, .09, k.c.accent);
    ribbon(k, E, E.x1 - 11, .66, .11, k.c.second);
  },
  spots(k, E) {
    const n = 7 + Math.floor(k.rnd() * 5);
    for (let i = 0; i < n; i++) {
      const x = lerp(E.x0 + 4, E.x1 - 10, (i + .2 + k.rnd() * .6) / n), [t, b] = E(x), r = Math.min(.8 + k.rnd() * 1.2, (b - t) * .16);
      k.p.circle(x, lerp(t + r + .6, b - r - .6, (i * .618 + .15) % 1), r, k.c.accent, .9);
    }
  },
  saddles(k, E) {
    const n = 2 + Math.floor(k.rnd() * 2), span = (E.x1 - 9 - E.x0) / n;
    for (let i = 0; i < n; i++) {
      const x = E.x0 + 2 + i * span, w = span * (.55 + k.rnd() * .25), deep = .3 + k.rnd() * .35;
      band(k, E, x, x + w, .02, u => .04 + deep * Math.sin(Math.PI * clamp(u, .02, .98)) ** .6, i % 2 ? k.c.second : k.c.accent, .95, { n: 7 });
    }
  },
  scales(k, E) {
    let d = '';
    for (let row = 0; row < 4; row++) {
      for (let x = E.x0 + 5 + (row % 2) * 2; x < E.x1 - 9; x += 4) {
        const [t, b] = E(x), y = lerp(t, b, .2 + row * .2), r = Math.min(1.7, (b - t) * .1);
        d += `M${n1(x)} ${n1(y - r)}a${n1(r)} ${n1(r)} 0 0 0 0 ${n1(2 * r)}`;
      }
    }
    k.p.out.push(`<path d="${d}" fill="none" stroke="${k.c.line}" stroke-width="0.7" opacity="0.5"/>`);
  },
  chevrons(k, E) {
    for (let i = 0; i < 3; i++) {
      const x = lerp(E.x0 + 6, E.x1 - 15, i / 2), [t, b] = E(x), m = (t + b) / 2, h = (b - t) * .36;
      k.p.poly([[x, m - h], [x + 4, m], [x, m + h], [x - 2.4, m + h], [x + 1.4, m], [x - 2.4, m - h]], k.c.accent, .95);
    }
  },
  mask(k, E) {
    band(k, E, E.x1 - 10, E.x1 - 5.5, .02, .98, k.c.dark, .85, { n: 2 });
    const x = E.x0 + 5, [t, b] = E(x);
    k.p.circle(x + 1, (t + b) / 2, Math.min(2.4, (b - t) * .3), k.c.dark, .85);
  },
  pixels(k, E) {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++) {
        if ((i + j) % 2) continue;
        const x = E.x0 + 5 + i * 3.2, [e, f] = [E(x), E(x + 3.2)], t = Math.max(e[0], f[0]), b = Math.min(e[1], f[1]), h = (b - t) * .2, y = t + (b - t) * .1 + j * h;
        k.p.poly([[x, y], [x + 3.2, y], [x + 3.2, y + h], [x, y + h]], k.c.accent, .85);
      }
    }
  },
  collar(k, E) {
    band(k, E, E.x1 - 14.5, E.x1 - 11, .02, .98, k.c.accent, .95, { n: 2 });
    band(k, E, E.x0, E.x0 + 6, .03, .97, k.c.accent, .95, { n: 2 });
  },
  rainbow(k, E) {
    for (let i = 0; i < 5; i++) band(k, E, E.x0, E.x1 - 8, .1 + i * .16, .27 + i * .16, fromHsl([350, 28, 52, 145, 205][i], .85, .6), .95, { n: 7 });
  },
  circuit(k, E) {
    const [t, b] = E((E.x0 + E.x1) / 2 - 2), m = (t + b) / 2, h = (b - t) / 2, x = E.x0 + 3;
    for (const q of [[[x, m - h * .55], [x + 7, m - h * .55], [x + 11, m - h * .2], [x + 16, m - h * .2]], [[x, m + h * .12], [x + 12, m + h * .12]], [[x + 1, m + h * .62], [x + 6, m + h * .62], [x + 9, m + h * .38], [x + 17, m + h * .38]]]) {
      k.p.line(q, k.c.accent, 1, .95, false);
      k.p.circle(...q[q.length - 1], 1.5, k.c.accent);
    }
  },
};
const COMMON = ['belly', 'back', 'bars', 'slashes', 'stripe', 'neon', 'spots', 'saddles', 'scales', 'chevrons', 'mask', 'pixels', 'collar'];

// ---------- shared parts ----------

function eye(k, x, y, r) {
  if (k.c.ring) k.p.circle(x, y, r * 1.35, '#ffffff', .92);
  k.p.circle(x, y, r, '#000000');
  k.p.circle(x + r * .25, y - r * .25, r * .4, '#ffffff');
}
const smile = (k, pts) => k.p.line(pts, k.c.line, .8, .75);
const pectoral = (k, x, y, s) => k.p.fill([[x, y, 1], [x - 6.5 * s, y + .4 * s], [x - 8 * s, y + 4.4 * s], [x - 3 * s, y + 4 * s]], k.c.fin);

/** Fish that are built like fish: tail, back fin and belly fin behind the body, pattern and face on it. */
function swimmer(k, o) {
  const { p, c, vary, pick } = k, sy = vary(.92, 1.08);
  const outline = o.body.map(([x, y, corner]) => [x, y * sy, corner]), E = edgesOf(curve(outline));
  const top = x => E(x)[0] + 1.3, low = x => E(x)[1] - 1.3;
  if (o.behind) o.behind(E, sy);
  if (o.tail) { const [x, h, s] = o.tail; for (const lobe of TAILS[pick(o.tails || Object.keys(TAILS))](x, h * sy, s * vary(.9, 1.12))) p.fill(lobe, c.fin); }
  const fins = pick(o.fins || Object.keys(FINS)), grow = vary(.85, 1.2);
  if (o.dorsal) for (const f of FINS[fins](top, o.dorsal[0], o.dorsal[1], o.dorsal[2] * grow, -1)) p.fill(f, c.fin);
  if (o.anal) for (const f of FINS[o.analFin || (fins === 'mohawk' || fins === 'thread' ? 'tri' : fins)](low, o.anal[0], o.anal[1], o.anal[2] * grow, 1)) p.fill(f, c.fin);
  p.fill(outline, c.body);
  PATTERNS[k.pattern || pick(o.patterns || COMMON)](k, E);
  if (o.over) o.over(E, sy);
  if (o.pec) pectoral(k, o.pec[0], o.pec[1] * sy, o.pec[2]);
  if (o.mouth) smile(k, o.mouth.map(([x, y]) => [x, y * sy]));
  eye(k, o.eye[0], o.eye[1] * sy, o.eye[2]);
  return E;
}

// ---------- the 30 body plans ----------
// each draws with k.p and returns the edges of its main body

const FLUKE = [[-15, -2.4], [-20.5, -4.6], [-18.6, -12.5, 1], [-24.5, -9.6], [-31.5, -8.6, 1], [-26, -2.6], [-20, 1], [-15, 1.4]];

const PLANS = {
  reef: k => swimmer(k, {
    body: [[20, .4], [16, -5], [6, -9.4], [-5, -7.8], [-14, -2.4], [-14, 2.4], [-5, 7.4], [6, 8.8], [16, 5.2]],
    eye: [13, -2.6, 2.1], tail: [-13, 2.4, .95], dorsal: [9, -10, 5.5], anal: [0, -10, 4.6], pec: [5.5, 2, .9], mouth: [[19.4, 1.8], [17.4, 2.8], [15.8, 2.4]],
  }),
  disc: k => swimmer(k, {
    body: [[17, .6], [12.5, -7.4], [4, -13], [-5, -12], [-11.6, -5], [-13, 0], [-11.6, 5], [-5, 12], [4, 13], [12.5, 8]],
    eye: [11.4, -2.8, 2.1], tail: [-12, 2.6, .8], dorsal: [6, -10, 4.4], anal: [6, -10, 4.4], fins: ['sail', 'low', 'spiky', 'swept', 'thread'],
    pec: [4, 1.6, .85], mouth: [[16.2, 2.2], [14.4, 3], [13, 2.6]],
  }),
  angel: k => swimmer(k, {
    body: [[18, .6], [11, -6.2], [2, -10.6], [-7, -7.2], [-12.6, -2], [-12.6, 2], [-7, 7.2], [2, 10.6], [11, 7]],
    behind: (E, sy) => {
      const h = k.vary(.85, 1.2);
      k.p.fill([[7, -7.5 * sy, 1], [2, -14 * h], [-9, -24 * h, 1], [-6.5, -13 * h], [-9, -5 * sy, 1]], k.c.fin);
      k.p.fill([[7, 7.5 * sy, 1], [2, 13 * h], [-10, 21 * h, 1], [-6.5, 12 * h], [-9, 5 * sy, 1]], k.c.fin);
      k.p.line([[8, 7.6 * sy], [5, 14 * h], [-1, 20 * h]], k.c.fin, 1.1);
    },
    eye: [12, -2.2, 2], tail: [-12, 2, .85], tails: ['fan', 'fork', 'lyre', 'flag', 'spade'], pec: [4.5, 2, .85],
    patterns: ['bars', 'slashes', 'chevrons', 'stripe', 'mask', 'spots', 'scales', 'collar', 'pixels'], mouth: [[17, 2.2], [15.4, 3], [14, 2.6]],
  }),
  torpedo: k => swimmer(k, {
    body: [[23, .3], [16, -4.2], [5, -6.9], [-7, -5.2], [-17, -1.3], [-17, 1.3], [-7, 4.8], [5, 6.3], [16, 4]],
    behind: E => {                                              // finlets along the tail stem
      for (let x = -8; x > -16; x -= 2.8) for (const s of [0, 1]) { const y = q => E(q)[s] + (s ? -.6 : .6); k.p.poly([[x, y(x)], [x - 2.6, y(x) + (s ? 2.3 : -2.3)], [x - 1.8, y(x - 1.8)]], k.c.fin); }
    },
    eye: [16.4, -1.4, 1.8], tail: [-16, 1.3, 1], tails: ['moon', 'fork', 'lyre'], dorsal: [7, -4, 6], anal: [1, -6, 5], fins: ['swept', 'tri', 'twin'],
    pec: [8, 1.4, .95], patterns: ['belly', 'back', 'slashes', 'stripe', 'neon', 'spots', 'chevrons', 'scales'], mouth: [[22.4, 1.4], [20, 2.2], [18.2, 1.8]],
  }),
  needle: k => swimmer(k, {
    body: [[31, -.6], [21, -1.8], [14, -4], [1, -5], [-13, -3.4], [-20.5, -1.1], [-20.5, 1.1], [-13, 3.2], [1, 4.4], [14, 3.2], [21, .7]],
    eye: [14, -1.3, 1.7], tail: [-19.5, 1.2, .75], tails: ['fan', 'spade', 'fork', 'flag'], dorsal: [-5, -15, 5], anal: [-5, -15, 4.6], fins: ['tri', 'swept', 'sail'],
    pec: [7, 1, .75], patterns: ['belly', 'bars', 'slashes', 'stripe', 'spots', 'neon', 'chevrons', 'scales'], mouth: [[30, -.4], [22, .2], [17, .9]],
  }),
  puffer(k) {
    const { p, c, vary } = k, r = 11.6, n = 17 + Math.floor(k.rnd() * 6), len = vary(2.6, 4.4);
    for (const lobe of TAILS[k.pick(['fan', 'flag', 'fork'])](-10, 2.2, .62)) p.fill(lobe, c.fin);
    for (let i = 0; i < n; i++) {
      const a = (25 + 310 * i / (n - 1)) * Math.PI / 180, P = (d, da) => [1 + Math.cos(a + da) * d, Math.sin(a + da) * d];
      if (Math.abs(a - Math.PI) > .3) p.poly([P(r - .8, -.09), P(r + len, 0), P(r - .8, .09)], c.fin);
    }
    const ring = Array.from({ length: 10 }, (_, i) => [1 + Math.cos(i * Math.PI / 5) * r * (i ? 1 : 1.06), Math.sin(i * Math.PI / 5) * r]);
    const E = edgesOf(curve(ring));
    p.fill(ring, c.body);
    PATTERNS[k.pattern || k.pick(['belly', 'spots', 'saddles', 'back', 'bars', 'pixels'])](k, E);
    pectoral(k, 2, 1.6, .85);
    p.fill([[12, 1], [15, 1.4], [15, 3.4], [12, 4.2]], c.fin);
    eye(k, 8, -3.6, 2.7);
    return E;
  },
  box: k => swimmer(k, {
    body: [[15.4, 1.6], [14.6, -4.6], [11.4, -9.2], [6, -10.2], [-6, -10.2], [-10.6, -8.6], [-12.2, -4], [-12.2, 4], [-10.6, 8.6], [-6, 10.2], [7, 10.2], [12.6, 8.4]],
    eye: [9.6, -3.4, 2.3], tail: [-11.4, 2.4, .72], tails: ['fan', 'flag', 'fork', 'spade'], dorsal: [-2, -9, 4.6], anal: [-2, -9, 4.4], fins: ['tri', 'sail', 'low', 'swept'],
    pec: [3, 2.4, .85], patterns: ['spots', 'pixels', 'bars', 'saddles', 'belly', 'collar', 'chevrons', 'slashes'], mouth: [[15.2, 3.4], [13, 4.4], [11.4, 4]],
  }),
  koi: k => swimmer(k, {
    body: [[21, 1.4], [17, -3.6], [7, -7.6], [-5, -6.6], [-16, -2], [-16, 2], [-5, 5.8], [7, 7.2], [17, 5]],
    eye: [15.4, -1, 1.7], tail: [-15, 2, 1], tails: ['twin', 'fork', 'lyre', 'fan'], dorsal: [7, -8, 5.4], anal: [-5, -12, 4], fins: ['low', 'sail', 'swept'],
    pec: [9, 2.6, 1.05], patterns: ['saddles', 'scales', 'spots', 'neon', 'back'], mouth: [[20.8, 2.6], [18.8, 3.4], [17.6, 3]],
    over: () => { k.p.line([[19.6, 3.2], [21.4, 5.2], [20.8, 7.4]], k.c.whisker, .8); k.p.line([[18.2, 3.8], [19, 6], [17.8, 8]], k.c.whisker, .8); },
  }),
  cat: k => swimmer(k, {
    body: [[20, 1.6], [18, -2.8], [10, -5.8], [-3, -6.2], [-16, -1.8], [-16, 1.8], [-3, 5.6], [10, 6.8], [18, 5.2]],
    eye: [13.6, -1.6, 1.8], tail: [-15, 1.8, .9], dorsal: [6, -1, 6.5], anal: [-3, -13, 4], analFin: 'low', fins: ['tri', 'sail', 'swept'], pec: [8, 3.4, .95],
    patterns: ['belly', 'spots', 'stripe', 'saddles', 'bars', 'mask'], mouth: [[19.8, 2.8], [17.4, 3.8], [14.6, 3.6]],
    over: () => {
      for (const q of [[[18.4, .2], [24, -4], [30, -5.6], [33, -3.6]], [[19.2, 1.6], [25.5, .6], [31.5, 2.2]], [[17.6, 4.8], [21, 8.6], [20, 13]], [[15.4, 5.6], [17, 10], [14.6, 14.4]]]) k.p.line(q, k.c.whisker, 1.1);
    },
  }),
  whale: k => swimmer(k, {
    body: [[21.4, .6], [19.8, -6], [12.4, -10.6], [1, -10.8], [-9, -5.8], [-18, -2.2], [-19, .2], [-9, 4], [2, 7.6], [13, 8.6], [19.6, 6.2]],
    behind: () => k.p.fill(FLUKE, k.c.body), eye: [14, -.4, 1.6], pec: [8, 4, 1.15], patterns: ['belly'], mouth: [[21, 2.4], [17, 3.4], [11.6, 2.6]],
    over: E => {
      for (const f of [.74, .82, .9]) k.p.line([2, 7, 12, 16].map(x => [x, lerp(...E(x), f)]), k.c.line, .6, .5);
      if (k.rnd() < .6) for (let i = 0; i < 4; i++) k.p.circle(-7 + i * 3.6, lerp(...E(-7 + i * 3.6), .22 + (i % 2) * .16), .9, k.c.light, .75);
    },
  }),
  dolphin: k => swimmer(k, {
    body: [[25.5, 1.8], [19.6, -.6], [15.6, -5.4], [5, -8.4], [-7, -5.6], [-18, -2], [-19, .4], [-7, 4.2], [4, 6.2], [14, 5.2], [19.8, 3.8]],
    behind: () => k.p.fill(FLUKE, k.c.body), dorsal: [4, -6, k.vary(6.4, 8.4)], fins: ['swept', 'tri'], eye: [14.4, -1.6, 1.6], pec: [8, 3, 1.2],
    patterns: ['belly', 'neon', 'belly', 'stripe'], mouth: [[25, 2.4], [20, 2], [15.4, 2.2]],
  }),
  shark: k => swimmer(k, {
    body: [[25, -1.4], [17, -5.2], [5, -7.6], [-7, -5], [-18, -1.6], [-18, 1], [-7, 3.8], [5, 5.6], [15, 4.6], [21, 2.2]],
    behind: () => { k.p.fill([[-15, -2], [-20, -5.4], [-27, -13.5, 1], [-23, -3.4], [-22, .2], [-25, 7, 1], [-19, 2.6], [-15, 1.4]], k.c.fin); k.p.poly([[-9, -4], [-14, -7.4], [-13.4, -2.6]], k.c.fin); },
    dorsal: [7, -4, k.vary(8.5, 10.5)], fins: ['swept', 'tri'], eye: [17.6, -1.8, 1.6], patterns: ['belly', 'slashes', 'spots', 'belly', 'back'], mouth: [[21.6, 1.4], [18.6, 1.6], [16.4, 2.8]],
    over: () => { for (const x of [11.6, 9.6, 7.6]) k.p.line([[x, -2], [x - .9, .2], [x, 2.4]], k.c.line, .7, .65); k.p.fill([[8, 3, 1], [1, 8], [-4, 13, 1], [-2, 7], [1, 3, 1]], k.c.fin); },
  }),
  hammer: k => swimmer(k, {
    body: [[21, -.6], [15, -4.4], [5, -7], [-7, -4.8], [-18, -1.6], [-18, 1], [-7, 3.8], [5, 5.6], [15, 4.4]],
    behind: () => { k.p.fill([[-15, -2], [-20, -5.4], [-27, -13, 1], [-23, -3.4], [-22, .2], [-25, 6.6, 1], [-19, 2.6], [-15, 1.4]], k.c.fin); k.p.poly([[-9, -3.8], [-14, -7], [-13.4, -2.4]], k.c.fin); },
    dorsal: [6, -5, k.vary(8, 10.5)], fins: ['swept', 'tri'], eye: [23.2, -6.6, 1.6], patterns: ['belly', 'bars', 'slashes', 'chevrons', 'collar', 'spots', 'stripe'],
    over: () => {
      for (const x of [11, 9, 7]) k.p.line([[x, -2], [x - .9, .2], [x, 2.4]], k.c.line, .7, .65);
      k.p.fill([[8, 3, 1], [1, 8], [-4, 12.6, 1], [-2, 7], [1, 3, 1]], k.c.fin);
      k.p.fill([[18.6, -2.6], [19.8, -7.6], [21.6, -10.2], [25, -9.4], [25.6, -4], [25.2, 0], [25.6, 4], [25, 9.4], [21.6, 10.2], [19.8, 7.6], [18.6, 2.6]], k.c.body);
      k.p.line([[25, -4.5], [24.4, 0], [25, 4.5]], k.c.line, .7, .4); eye(k, 23.2, 6.8, 1.3);
    },
  }),
  sword: k => swimmer(k, {
    body: [[21, .4], [15, -4], [4, -6.4], [-8, -4.6], [-17, -1.3], [-17, 1.3], [-8, 4.2], [4, 5.8], [15, 3.6]],
    behind: () => k.p.fill([[17, -1.6, 1], [27, -1.2], [38, -.4, 1], [27, .6], [17, 1.8, 1]], k.c.fin), eye: [15.4, -.8, 1.7], tail: [-16, 1.3, 1], tails: ['moon', 'lyre', 'fork'],
    dorsal: [9, -9, k.vary(8, 11)], anal: [-2, -9, 4.4], analFin: 'swept', fins: ['sail', 'swept', 'spiky', 'mohawk'], pec: [8, 1.6, 1],
    patterns: ['belly', 'back', 'slashes', 'stripe', 'spots', 'neon'], mouth: [[19.6, 1.8], [17.4, 2.2], [15.8, 1.8]],
  }),
  flying(k) {
    const h = k.vary(.92, 1.1);
    return swimmer(k, {
      body: [[21, .2], [15, -3.8], [4, -5.8], [-8, -4.4], [-17, -1.2], [-17, 1.2], [-8, 4], [4, 5.2], [15, 3.4]],
      behind: () => { k.p.fill([[9, -2, 1], [8, -11 * h], [3, -19 * h, 1], [-1, -11 * h], [1, -2, 1]], k.c.dark); k.p.fill([[-7, 2, 1], [-10, 7], [-15, 10.5, 1], [-13, 5], [-12, 1.6, 1]], k.c.fin); },
      eye: [15.4, -.8, 1.8], tail: [-16, 1.2, .95], tails: ['fork', 'moon', 'lyre', 'flag'], patterns: ['belly', 'stripe', 'neon', 'back', 'spots', 'chevrons'], mouth: [[20.4, 1.4], [18.4, 2.2], [16.8, 1.8]],
      over: () => {
        k.p.fill([[8, -.4, 1], [2, -12 * h], [-7, -20 * h, 1], [-11, -16 * h, 1], [-10, -12 * h, 1], [-13, -10 * h, 1], [-7, -4 * h], [-1, .8, 1]], k.c.fin);
        for (const [x, y] of [[-6, -17], [-9, -13], [-8, -8]]) k.p.line([[4, -1.4], [lerp(4, x, .55), lerp(-1.4, y * h, .5)], [x, y * h]], k.c.line, .6, .4);
      },
    });
  },
  betta(k) {
    const { p, c, vary } = k, s = vary(.9, 1.1), wave = vary(-1.5, 1.5);
    const veil = (pts, ribs, from) => { p.fill(pts, c.fin); for (const q of ribs) p.line([from, [lerp(from[0], q[0], .5), lerp(from[1], q[1], .5) + wave * .6], q], c.line, .6, .35); };
    veil([[-5, -2.4], [-13, -10 * s], [-24 * s, -13 * s], [-21, -6], [-27 * s, -2 + wave], [-22, 3], [-25 * s, 9 * s], [-17, 11 * s], [-10, 7], [-5, 2.4]], [[-21, -11 * s], [-25 * s, -2 + wave], [-22, 8 * s]], [-7, 0]);
    veil([[6, -4, 1], [4, -12 * s], [-3, -18 * s], [-12, -17 * s, 1], [-9, -10], [-8, -2, 1]], [[0, -15 * s], [-8, -15 * s]], [1, -4]);
    veil([[7, 4, 1], [3, 12 * s], [-6, 18 * s], [-15, 16 * s, 1], [-11, 9], [-8, 2, 1]], [[-1, 14 * s], [-10, 14 * s]], [0, 4]);
    return swimmer(k, {
      body: [[18, .4], [13, -4.6], [4, -6.4], [-4, -5], [-10, -2], [-10, 2], [-4, 5], [4, 6.2], [13, 4.8]],
      eye: [12.6, -1.6, 1.9], pec: [6, 1.6, .85], patterns: ['scales', 'back', 'stripe', 'spots', 'neon', 'collar'], mouth: [[17.4, 1.8], [15.6, 2.6], [14.2, 2.2]],
    });
  },
  mola: k => swimmer(k, {
    body: [[17.4, .6], [13.6, -6.4], [5, -11], [-5, -11.4], [-11.6, -7.4], [-12.8, 0], [-11.6, 7.4], [-5, 11.4], [5, 11], [13.6, 7]],
    behind: () => {
      const h = k.vary(.88, 1.12);
      k.p.fill([[-1, -9.6, 1], [-5, -19 * h], [-10, -25 * h, 1], [-11, -16 * h], [-10.6, -7, 1]], k.c.fin); k.p.fill([[-1, 9.6, 1], [-5, 18 * h], [-10, 23 * h, 1], [-11, 15 * h], [-10.6, 7, 1]], k.c.fin);
      k.p.fill([[-9, -8.4], [-14.6, -7], [-14, -3.6], [-17, 0], [-14, 3.6], [-14.6, 7], [-9, 8.4]], k.c.fin);
    },
    eye: [10.4, -2.4, 2.1], pec: [3, 0, .85], patterns: ['spots', 'belly', 'scales', 'saddles', 'slashes', 'back', 'mask'], mouth: [[16.6, 2], [15, 2.8], [13.8, 2.4]],
  }),
  angler(k) {
    const { p, c, vary } = k;
    p.fill([[9, -6], [16.4, -3.4, 1], [10, .8, 1], [17.6, 5, 1], [10, 8]], '#3a1420');
    for (const lobe of TAILS[k.pick(['fan', 'spade', 'flag'])](-13, 2.4, .78)) p.fill(lobe, c.fin);
    for (const f of FINS[k.pick(['spiky', 'low', 'tri'])](() => -6.4, -2, -12, 5, -1)) p.fill(f, c.fin);
    const lure = vary(-1.5, 2);
    p.line([[5, -10], [7.4, -17], [14, -19.6 + lure * .4], [19, -14.4 + lure]], c.fin, 1.2);
    p.circle(19.4, -12.6 + lure, 4.6, '#FFE66D', .28); p.circle(19.4, -12.6 + lure, 2.2, '#FFE66D');
    p.fill([[16.6, -4.4, 1], [12.4, -8.4], [4, -11.2], [-6, -8.4], [-14, -2.4], [-14, 2.4], [-6, 8.4], [4, 11.4], [13, 10], [18, 5.4, 1], [13, 4.8], [7, 1.2, 1], [12, -2]], c.body);
    const E = edgesOf(curve([[14, -5], [12.4, -8.4], [4, -11.2], [-6, -8.4], [-14, -2.4], [-14, 2.4], [-6, 8.4], [4, 11.4], [13, 10], [14, 6]]));
    PATTERNS[k.pattern || k.pick(['spots', 'back', 'saddles', 'slashes'])](k, E);
    for (const [x, y] of [[15, -3.6], [12.6, -2.2], [10.3, -.9]]) p.poly([[x + 1, y - .7], [x - .1, y + 2.9], [x - 1.2, y + .6]], '#ffffff');
    for (const [x, y] of [[15.8, 5.1], [13.2, 4.7], [10.6, 3.5]]) p.poly([[x + 1.1, y + .2], [x, y - 2.8], [x - 1.1, y - .3]], '#ffffff');
    pectoral(k, 1, 2.4, .9);
    eye(k, 7.6, -5.2, 2);
    return E;
  },
  eel(k) {
    const { p, c, vary } = k, amp = vary(2.4, 3.6), waves = vary(1, 1.35), y = x => amp * Math.sin((x - 25) / 52 * 2 * Math.PI * waves), w = x => 3.7 * (1 - .82 * clamp((14 - x) / 42, 0, 1) ** 1.5);
    const xs = [22, 16, 10, 4, -2, -8, -14, -20, -25];
    p.fill([[15, y(15) - 2, 1], ...[10, 4, -2, -8, -14, -20].map(x => [x, y(x) - w(x) - 2.6]), [-29.5, y(-28), 1], ...[-20, -14, -8, -2].map(x => [x, y(x) + w(x) + 1.8]), [3, y(3) + 1, 1]], c.fin);
    const outline = [[26, y(25) + .4], ...xs.map(x => [x, y(x) - w(x)]), [-28.5, y(-28)], ...xs.slice().reverse().map(x => [x, y(x) + w(x)])];
    p.fill(outline, c.body);
    const E = edgesOf(curve(outline));
    PATTERNS[k.pattern || k.pick(['bars', 'spots', 'stripe', 'belly', 'slashes', 'neon', 'chevrons'])](k, E);
    pectoral(k, 14, y(14) + .6, .6);
    smile(k, [[25.4, y(25) + 1.4], [22.4, y(22) + 1.6], [19.8, y(20) + 1.2]]);
    eye(k, 20.6, y(21) - 1, 1.5);
    return E;
  },
  manta(k) {
    const { p, c, vary } = k, h = vary(.88, 1.1);
    p.line([[-12, .2], [-21, -1], [-32, -5 * h]], c.fin, 1.5);
    p.fill([[8, 1, 1], [3, 8 * h], [-5, 14.5 * h, 1], [-7, 6 * h], [-10, 1, 1]], c.dark);
    p.fill([[15, 1.4, 1], [21.6, 2.6], [24, 6.4, 1], [19.6, 5.8], [14, 4, 1]], c.fin);
    const body = [[19, .4], [14, -3.4], [3, -5], [-8, -2.8], [-14.4, -.6], [-14.4, 1], [-8, 3.2], [3, 4.8], [14, 4]];
    p.fill(body, c.body);
    const E = edgesOf(curve(body));
    band(k, E, E.x0, E.x1, .62, .97, c.light, .8, { n: 8 });
    p.fill([[11, -2, 1], [4, -11 * h], [-5, -19 * h, 1], [-8, -9 * h], [-12.6, -.2, 1], [0, .4]], c.body);
    const marks = k.pick(['dots', 'stripes', 'edge', 'dots']);
    if (marks === 'dots') for (const [x, y] of [[2, -5], [-2, -9], [-4, -13], [-6, -6], [-1.4, -3]]) p.circle(x, y * h, vary(.8, 1.5), c.accent, .9);
    if (marks === 'stripes') for (const t of [.3, .55, .8]) p.line([[lerp(9, -5, t), lerp(-3, -17 * h, t)], [lerp(-1, -7, t), lerp(-2, -12 * h, t)]], c.accent, 1.3, .9);
    if (marks === 'edge') p.line([[9.4, -3.2], [3.4, -11 * h], [-4.6, -18 * h]], c.accent, 1.5, .9);
    smile(k, [[18.4, 1.8], [16, 2.6], [14, 2.2]]);
    eye(k, 14, -.8, 1.7);
    return E;
  },
  jelly(k) {
    const { p, c, vary } = k, n = 5 + Math.floor(k.rnd() * 3), len = vary(14, 20), sway = vary(1.6, 3);
    for (let i = 0; i < n; i++) {
      const x = lerp(-10.5, 10.5, i / (n - 1)), l = len * (.75 + .35 * Math.sin(Math.PI * (i + .6) / n)), s = i % 2 ? sway : -sway;
      p.line([[x, -1.5], [x + s, l * .33], [x - s, l * .66], [x + s * .5, l]], c.fin, i % 2 ? 1.3 : 1.9, .9);
    }
    for (const x of [-3.6, 3.6]) p.tube([[x, -1], [x + sway * .8, 4], [x - sway * .6, 8.5], [x + 1, 12.5]], [1.9, 2.2, 1.5, .5], c.accent, .9);
    const bell = [[-13.4, -1], [-12.6, -9], [-6, -15.6], [0, -16.6], [6, -15.6], [12.6, -9], [13.4, -1], [9.4, .9], [6.4, -.6], [2.4, 1], [-2.4, 1], [-6.4, -.6], [-9.4, .9]];
    p.fill(bell, c.body);
    p.fill([[-9.4, -7.6], [-6, -12.6], [-.4, -14.4], [-2.6, -11.6], [-6.4, -9]], c.light, .55);
    const E = edgesOf(curve(bell)), marks = k.pick(['rim', 'dots', 'rays']);
    if (marks === 'rim') band(k, E, -12.4, 12.4, .76, .9, c.accent, .9, { n: 8 });
    if (marks === 'dots') for (const [x, y, r] of [[3.4, -12.4, 1.2], [7.6, -9.6, 1], [-9.6, -3.4, 1], [9.8, -3.6, 1.1], [0, -1.6, .9]]) p.circle(x, y, r, c.accent, .9);
    if (marks === 'rays') for (const x of [-8, 0, 8]) p.line([[x * .35, -15], [x * .9, -8], [x, -1.6]], c.accent, 1, .7);
    eye(k, -3.6, -5.6, 1.7); eye(k, 3.6, -5.6, 1.7);
    p.line([[-1.4, -3], [0, -2.2], [1.4, -3]], '#000000', .8, .8);
    return E;
  },
  squid(k) {
    const { p, c, vary } = k, w = vary(1.4, 2.6);
    for (const [y0, y1, l] of [[-2.8, -7.5, 24], [-1.4, -3, 27.5], [0, 1, 25.5], [1.4, 4, 27], [2.8, 8, 23.5]]) p.tube([[-10, y0], [-15, lerp(y0, y1, .5) + w * .5], [-20, y1 - w * .6], [-l, y1 + w * .5]], [1.5, 1.2, .9, .4], c.fin);
    for (const s of [-1, 1]) { p.line([[-10, s * 1.2], [-20, s * 5.5 + w], [-32, s * 5]], c.dark, .9); p.fill(petal(-30, s * 5.1, 6.4, 1.4, 180 - s * 8), c.dark); }
    const f = vary(8.5, 11.5);
    for (const s of [-1, 1]) p.fill([[23.4, s * 1, 1], [18, s * f, 1], [8.6, s * 4.6, 1]], c.fin);
    p.fill([[-3, -3.8], [-9, -4.6], [-12.6, -2.6], [-12.6, 2.6], [-9, 4.6], [-3, 3.8]], c.skin);
    const mantle = [[25.4, 0, 1], [15, -5.4], [4, -6.4], [-5.6, -4.4], [-5.6, 4.4], [4, 6.4], [15, 5.4]];
    p.fill(mantle, c.body);
    const E = edgesOf(curve(mantle));
    PATTERNS[k.pattern || k.pick(['spots', 'bars', 'belly', 'chevrons', 'stripe', 'slashes'])](k, E);
    eye(k, -8.4, -.8, 2.1);
    return E;
  },
  octo(k) {
    const { p, c, vary } = k, curl = vary(-2, 2);
    const arms = [[[9, 1], [13.4, 7], [10, 13], [5.4, 11.6 + curl]], [[5.4, 2], [8, 9], [3, 15.4], [-1.6, 13 - curl]], [[1.6, 2.6], [2, 10], [-5, 16], [-9.4, 12 + curl]], [[-1.6, 1.6], [-4.4, 9], [-12, 13], [-15, 7.8 - curl]], [[-4, -.6], [-10, 5], [-17.4, 6.6], [-19.6, 1.4 + curl]], [[-5, -3.6], [-12, -.4], [-19, -1.6], [-19, -7 - curl]]];
    arms.forEach((q, i) => p.tube(q, [2.9, 2.3, 1.6, .7], i % 2 ? c.fin : c.skin));
    const head = [[15, -5.4], [11.4, -13], [3, -16], [-5, -12.8], [-7.4, -5.6], [-4.6, 1], [4, 4.2], [12, 1.8]];
    p.fill(head, c.body);
    const E = edgesOf(curve(head)), marks = k.pick(['dots', 'rings', 'cap']);
    if (marks === 'cap') band(k, E, -6.6, 13.6, .02, .3, c.accent, .85, { n: 8 });
    else for (const [x, y, r] of [[1, -12.4, 1.5], [-3.4, -8.4, 1.2], [4.6, -9.6, 1], [-3, -3.4, 1.1], [1.4, -6, .9]]) { p.circle(x, y, r * (marks === 'rings' ? 1.3 : 1), c.accent, .9); if (marks === 'rings') p.circle(x, y, r * .6, c.body); }
    p.line([[12.6, -.8], [10.6, .4], [8.4, -.2]], '#000000', .8, .7);
    eye(k, 9.6, -5.4, 2.3);
    return E;
  },
  turtle(k) {
    const { p, c, vary } = k, h = vary(.92, 1.1);
    p.fill([[12.4, .6, 1], [15, 7], [12, 13, 1], [9.4, 7], [8, 1, 1]], c.dark);
    p.fill([[-15, -.6, 1], [-20.4, 1.4, 1], [-14, 1.8, 1]], c.skin);
    p.fill([[9.6, -1.6], [16, -5.6], [21.6, -5.4], [24, -2.4], [22, .4], [16, 1.6], [9.6, 1.6]], c.skin);
    const shell = [[13.6, .4], [9.6, -7.4 * h], [0, -11.4 * h], [-9.6, -8 * h], [-15.6, -.6], [-13, 1.8], [0, 2.8], [11, 2.2]];
    p.fill(shell, c.body);
    const E = edgesOf(curve(shell)), style = k.pick(['plates', 'spots', 'rings', 'plates']);
    if (style === 'plates') for (const [xa, xb] of [[-11.6, -5.4], [-4, 2.6], [4, 9.8]]) band(k, E, xa, xb, .2, .7, c.accent, .8, { n: 3, slant: 1.5 });
    if (style === 'spots') PATTERNS.spots(k, E);
    if (style === 'rings') for (const f of [.24, .46]) band(k, E, -13, 11, f, f + .1, c.accent, .85, { n: 8 });
    band(k, E, -14.6, 12.6, .8, .97, c.dark, .55, { n: 8 });
    p.fill([[9, 1, 1], [5, 9.4], [-3, 15.6, 1], [-.6, 7.4], [2.4, 1.4, 1]], c.skin);
    p.fill([[-8.6, 1, 1], [-13, 6.4], [-19.6, 9.2, 1], [-16, 3.4], [-13, .6, 1]], c.skin);
    smile(k, [[23.4, -1], [21.4, -.2], [19.6, -.6]]);
    eye(k, 20.2, -3.2, 1.5);
    return E;
  },
  nautilus(k) {
    const { p, c, vary } = k, n = 5 + Math.floor(k.rnd() * 3);
    [[21.4, -2.6], [24, .8], [23.6, 4.4], [21.4, 7.6], [17.6, 10.4], [13.4, 11.6]].forEach(([x, y], i) => p.tube([[8, 2.4], [lerp(8, x, .55), lerp(2.4, y, .4) + (i % 2 ? 1.2 : -1.2)], [x, y]], [1.9, 1.3, .5], i % 2 ? c.skin : c.fin));
    const shell = Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return [-3 + Math.cos(a) * 12.8, -1.8 + Math.sin(a) * 12.4]; });
    p.fill(shell, c.body);
    for (let i = 0; i < n; i++) {                               // flame stripes from the back of the shell to its centre
      const a = (150 + i * 150 / (n - 1)) * Math.PI / 180, P = (r, d) => [-3 + Math.cos(a + d) * r, -1.8 + Math.sin(a + d) * r * .97];
      p.fill([P(12.3, -.13), P(12.3, .13), P(8, .12), P(4.4, 0), P(8, -.06)], c.accent, .92);
    }
    p.line([[9, -6], [5.4, 1.4], [-1.6, 3], [-5.2, -1], [-3, -4.4], [.2, -2.6], [-1.4, -.6]], c.line, 1, n1(vary(.5, .7)));
    p.fill([[7.6, -8.2], [12.4, -4.6], [14, .4], [11.6, 4.4], [6.4, 5.4], [4.6, 0]], c.skin);
    eye(k, 9.8, -.8, 2.2);
    return edgesOf(curve(shell));
  },
  seahorse(k) {
    const { p, c, vary } = k, s = vary(.94, 1.06);
    p.fill([[-2, -5, 1], [-9.4, -7.4], [-11.4, -1.6], [-9, 3.6], [-1, 3, 1]], c.fin);
    for (const y of [-4.4, -1.6, 1.2]) p.line([[-2, y * .6], [-9.6, y]], c.line, .6, .4);
    for (const [x, y, a] of [[-1.6, -18.4, 235], [1.4, -20, 262], [4.4, -19.6, 292]]) p.fill(petal(x, y + 1.6, 5.4, 1.3, a), c.accent);
    p.tube([[6, -14.2], [11, -13], [17.4, -11.4]], [2.6, 1.7, 1.9], c.body);
    const E = p.tube([[1.4, -15], [-1.6, -9.6], [2.4 * s, -2], [2.6 * s, 5], [-2.6, 11], [-8, 13.4], [-11.4, 10.4], [-8.6, 7.8]], [4.4, 4.2, 6.2, 5.2, 3.2, 2.1, 1.4, .6], c.body);
    p.circle(3, -14.8, 4.6, c.body);
    for (const [x, y, r] of [[6.6, -5.4, 4], [8, -1.4, 5], [7.8, 3, 4.6], [4.8, 7.4, 3.6]]) p.line([[x - r, y + .8], [x - r * .4, y + 1.2], [x, y]], c.accent, 1.2, .9);
    eye(k, 4.4, -15.4, 1.8);
    return E;
  },
  shrimp(k) {
    const { p, c, vary } = k, up = vary(-2, 2);
    p.line([[17, -4], [25, -12 + up], [34, -10 + up]], c.fin, .9); p.line([[17, -2.6], [27, -5.4], [35, 1 - up]], c.fin, .9);
    for (const [x, y] of [[11, 2.6], [7.6, 1.6], [4, .8], [.4, .6], [-3, 1.4]]) p.line([[x, y - 2], [x + 1.6, y + 2.6], [x - .6, y + 6.4]], c.fin, 1.1);
    for (const a of [62, 88, 114]) p.fill(petal(-12.4, 8, 9, 2.1, a), c.fin);
    p.fill([[14, -6.4, 1], [24.6, -6.6, 1], [15, -3, 1]], c.skin);
    const E = p.tube([[17.4, -2.4], [11, -3.6], [3, -6.4], [-5, -5.8], [-11, -1.6], [-13, 4.4], [-12.4, 9.6]], [2.6, 4.6, 5.4, 5, 4, 2.9, 1.7], c.body);
    for (const [x, y, a] of [[4.6, -5.6, 100], [-.6, -6.4, 88], [-5.6, -5.6, 68], [-9.6, -2.8, 40], [-12.2, 1.4, 14]]) {
      const t = a * Math.PI / 180, l = 4.2; p.line([[x - Math.cos(t) * l, y - Math.sin(t) * l], [x + 1, y + .6], [x + Math.cos(t) * l, y + Math.sin(t) * l]], c.accent, 1.1, .85);
    }
    eye(k, 14, -5, 1.8);
    return E;
  },
  hermit(k) {
    const { p, c, vary } = k, tilt = vary(-1, 1);
    for (const q of [[[8, 7], [5.6, 11], [3, 13.6]], [[11.4, 7.6], [10.8, 11.6], [9.4, 14.4]], [[15, 7.4], [16.6, 11.4], [16.4, 14.4]]]) p.line(q, c.skin, 1.9);
    p.line([[13, 0], [13.4, -3.6], [14.4, -6.4]], c.skin, 1.5); p.line([[15.6, 1], [17.4, -2.4], [19.4, -4.6]], c.skin, 1.5);
    p.fill([[5, 8.4], [5.4, 1], [12, -1.4], [17.4, 2], [16.6, 7.8]], c.skin);
    p.fill([[15.4, 4.6], [20.6, .8], [26, 1.4, 1], [23, 4, 1], [26.4, 6.6, 1], [20.4, 8.4], [15, 7.4]], c.skin);
    const shell = [[9.6, 6], [11, -4], [5, -14.4], [-5.6, -17.4], [-16, -11], [-17.4, 1], [-10.4, 8.2], [2, 8.8]];
    p.fill(shell, c.body);
    const E = edgesOf(curve(shell)), ink = c.pale ? '#0b0f14' : '#ffffff';
    band(k, E, -16, 9.6, .84, .97, c.accent, .8, { n: 7 });
    p.line([[-9.6, -10 + tilt], [-3.4, -5 + tilt], [-9.6, 0 + tilt]], ink, 2, .95, false); p.line([[-1.4, .4 + tilt], [5, .4 + tilt]], ink, 2, .95, false);
    eye(k, 14.6, -6.8, 1.6); eye(k, 19.8, -5, 1.6);
    return E;
  },
  lion(k) {
    const { p, c, vary } = k, h = vary(.9, 1.1), spines = [];
    for (let i = 0; i < 8; i++) { const u = i / 7, x = lerp(9, -9, u); spines.push([[x, -5], [x - 4 - 3 * u, -5 - h * (15 - 5 * u)]]); }
    p.poly([[10, -5], ...spines.flatMap(([a, b], i) => [[b[0] + 1.5, lerp(a[1], b[1], .62)], [lerp(a[0], b[0], .5) - 1.4, lerp(a[1], b[1], .46 - .02 * i)]]), [-10, -4]], c.fin, .75);
    for (const [a, b] of spines) p.line([a, b], c.dark, 1.1);
    for (const a of [128, 146, 164, 182, 200]) { const t = a * Math.PI / 180, l = h * 13.6; p.line([[-8, 1.5], [-8 + Math.cos(t) * l, 1.5 + Math.sin(t) * l]], c.fin, 1.3); }
    for (const lobe of TAILS.fan(-12, 2.2, .85)) p.fill(lobe, c.fin);
    const E = swimmer(k, {
      body: [[20, .8], [15.4, -4.6], [6, -8], [-5, -6.6], [-13.4, -2.2], [-13.4, 2.2], [-5, 6.4], [6, 7.8], [15.4, 5.4]],
      eye: [13.4, -2, 2], patterns: ['bars', 'slashes', 'bars', 'saddles'], mouth: [[19.4, 2.2], [17, 3.4], [15, 3]],
    });
    for (const a of [62, 82, 102, 122, 142]) { const t = a * Math.PI / 180, l = h * 14; p.line([[5, 2], [5 + Math.cos(t) * l, 2 + Math.sin(t) * l]], c.dark, 1.1); p.circle(5 + Math.cos(t) * l, 2 + Math.sin(t) * l, 1, c.accent); }
    p.fill([[6, 1.4, 1], [8.8, 9.6 * h], [2.6, 10.6 * h], [-3.6, 8.6 * h], [2, 2, 1]], c.fin, .8);
    return E;
  },
  elephant: k => swimmer(k, {                                   // an elephantnose fish, for PostgreSQL's elephant
    body: [[16, -.8], [12, -5.4], [3, -7.4], [-8, -5.2], [-17, -1.5], [-17, 1.5], [-8, 4.6], [3, 6.4], [11, 5.6], [15, 3.4]],
    behind: () => k.p.tube([[12, 1.4], [18.4, 2.2], [22.4, 6], [22.6, 11.6], [25.4, 13.6]], [4, 3, 2.1, 1.7, 1.2], k.c.body),
    eye: [11, -2, 1.8], tail: [-16, 1.5, .9], tails: ['fork'], dorsal: [-2, -12, 6], anal: [-1, -12, 5.6], fins: ['sail', 'swept'], patterns: ['belly', 'stripe', 'bars'],
    over: () => {
      k.p.fill([[7.6, -4.4, 1], [2, -6], [-2.4, -1.4], [-1, 4], [4.6, 4.6], [7.4, 1.6, 1]], k.c.fin);
      for (const [x, y] of [[19.4, 3.4], [21, 5.6], [22, 8.4]]) k.p.line([[x - 1.2, y + 1.4], [x + 1, y - .4]], k.c.line, .6, .45);
    },
  }),
};

// ---------- a language's design ----------

const SHAPES = new Map(Object.entries(LANGUAGE_SHAPES).map(([name, shape]) => [name.toLowerCase(), shape]));   // GitHub now writes "Vim script"
const groupOf = language => (LINGUIST[language] || [])[2];

/** Body plan and pattern of a language; members of a group (Bluespec BH, Elvish Transcript ...) follow their parent. */
function planOf(language) {
  const [type = 'programming', , group] = LINGUIST[language] || [];
  const family = FAMILY_OF.get(language) || FAMILY_OF.get(group);
  if (family) return family;
  const list = PLANS_BY_TYPE[type] || PLANS_BY_TYPE.programming;
  return { plan: list[hash(group || language) % list.length], pattern: null };
}

/** The hand-drawn shape of a language or of its group, if there is one. */
function handDrawn(language) {
  const own = SHAPES.get(language.toLowerCase()), group = groupOf(language);
  const shape = own || (group && !FAMILY_OF.has(language) ? SHAPES.get(group.toLowerCase()) : null);
  return shape && shape !== 'python' ? shape : null;
}

const isSnake = language => language === 'Python';              // drawn by lib/snake.js

/**
 * The fish of a language in the given body colour.
 * @returns {{markup: string, box: number[], joint: number[], area: number, plan: string}}
 *   box = [minX, minY, maxX, maxY]; joint = [top, bottom] of the body at the middle of the box; area = painted area
 */
function drawSpecies(language, color) {
  const shape = handDrawn(language);
  if (shape) return { markup: getFishShape(shape, color), box: BOXES[shape], joint: JOINTS[shape], area: AREAS[shape], plan: shape };

  const rnd = randomFrom(hash(language)), { plan, pattern } = planOf(language);
  const pick = list => list[Math.floor(rnd() * list.length)], vary = (a, b) => lerp(a, b, rnd());
  const l = lightness(color), pale = l > .58, light = mix(color, '#ffffff', .68), dark = mix(color, '#000000', .45);
  const cousin = turn(color, pick([-150, -60, -35, 35, 60, 120, 180]), clamp(pale ? l - .22 : l + .24, .3, .78));
  const accent = pick([pale ? dark : light, cousin, cousin, pale ? mix(color, '#000000', .6) : '#ffffff']);
  const ink = l < .3 ? '#ffffff' : '#000000';                   // details that must show on the body
  const k = {
    p: pen(), rnd, pick, vary, pattern,
    c: {
      body: color, fin: mix(color, ink, .2), light, dark, accent, second: accent === cousin ? (pale ? dark : light) : cousin,
      skin: turn(color, pick([-40, 30, 150, 180, 25]), clamp(l + .16, .45, .74)), line: ink, whisker: mix(color, ink, .35), ring: l < .3, pale,
    },
  };
  const E = PLANS[plan](k), xs = k.p.pts.map(q => q[0]), ys = k.p.pts.map(q => q[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(n1);
  return { markup: `<g>${k.p.out.join('')}</g>`, box, joint: E((box[0] + box[2]) / 2).map(n1), area: Math.round(coveredArea(k.p.filled, box)), plan };
}

module.exports = { drawSpecies, speciesColor, isSnake, planOf, handDrawn, FAMILIES, PLANS, PATTERNS, LINGUIST };
