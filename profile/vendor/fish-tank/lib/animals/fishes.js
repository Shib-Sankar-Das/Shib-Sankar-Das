// profile mod (new file): the measures of the fishes. Everything is in lengths of the body (nose to the root of the tail).
'use strict';

const E = require('./engine');
const { lerp, rad } = E;

// ---------- marks on the skin ----------
// `stage`: 'all' of them at once, or in a turn first those of the 'rear', then those of the 'front', which ends at t.cut (see fish.js)
/** Is a mark that begins at s drawn in this stage? */
const mine = (t, stage, s) => stage === 'all' || (stage === 'front') === (s < t.cut);
/** Spots at [s, angle], all of one size. */
const spots = (list, r, color, name = 'spots') => (t, stage) => t.both((id, sgn) => {
  const now = list.filter(([s]) => mine(t, stage, s - r));
  const shows = E.dot(E.normal(t.body, stage === 'rear' ? .65 : .25, sgn * Math.PI / 2), t.cam.toward) > .1;            // not before its side comes round
  if (now.length) t.g.dots(id, now.map(([s, a]) => t.skinOf([[s, sgn * rad(a)]], .93)[0]), r, { on: shows, fill: color(t.c) });
}, name + stage);
/** Bars from back to belly: [s0, s1, colour(c), from angle, to angle]. */
const bars = (list, name = 'bar') => (t, stage) => list.forEach(([s0, s1, color, a0 = 0, a1 = 180, slant = 0], i) => mine(t, stage, Math.min(s0, s1) - Math.abs(slant) / 2) && t.both((id, sgn) => {
  const n = 5, go = k => lerp(a0, a1, k / n), lean = k => slant * (k / n - .5);
  const P = [...Array.from({ length: n + 1 }, (_, k) => [s0 + lean(k), sgn * rad(go(k))]), ...Array.from({ length: n + 1 }, (_, k) => [s1 + lean(n - k), sgn * rad(go(n - k))])];
  t.g.shape(id, t.skinOf(P, .96), { corners: [0, n, n + 1, 2 * n + 1], fill: color(t.c) });
}, `${name}${i}`));
/** A band along the side: from s0 to s1 between two angles (functions of 0..1 along it). It is always drawn in two pieces, so that nothing changes when a turn begins. */
const band = (s0, s1, hi, lo, color, name = 'band', o = {}) => (t, stage) => {
  if (stage === 'all' && t.cut) return ['rear', 'front'].forEach(half => band(s0, s1, hi, lo, color, name, o)(t, half));
  const S = piece(t, stage, s0, s1, 7, o.opacity ? 0 : .006), n = S.length - 1, along = s => (s - s0) / (s1 - s0);
  if (n > 0) t.both((id, sgn) => {
    const P = [...S.map(s => [s, sgn * rad(hi(along(s)))]), ...S.slice().reverse().map(s => [s, sgn * rad(lo(along(s)))])];
    t.g.shape(id, t.skinOf(P, .97), { corners: [0, n, n + 1, 2 * n + 1], fill: color(t.c), ...o });
  }, name + stage);
};
/** Places along something from s0 to s1, in n steps, as far as it is drawn in this stage. `over`: how far the rear reaches under the front. */
const piece = (t, stage, s0, s1, n, over = 0) => {
  const S = Array.from({ length: n + 1 }, (_, i) => lerp(s0, s1, i / n)), near = .3 * (s1 - s0) / n;
  if (stage === 'all' || (stage === 'rear' ? s0 >= t.cut : s1 <= t.cut)) return S;
  if (stage === 'rear' ? s1 <= t.cut : s0 >= t.cut) return [];
  return stage === 'rear' ? [t.cut - over, ...S.filter(s => s > t.cut + near)] : s0 > t.cut - near ? [] : [...S.filter(s => s < t.cut - near), t.cut];
};
const all = (...marks) => (t, stage) => marks.forEach(m => m(t, stage));

// ---------- the fishes ----------
const FISHES = {
  // a yellow cube with black dots when young, and blue when grown up: JavaScript and TypeScript
  boxfish: {
    top: [[0, .01], [.02, .05], [.07, .13], [.15, .25], [.24, .3], [.62, .3], [.8, .25], [.9, .13], [.95, .075], [1, .06]],
    bottom: [[0, .03], [.03, .07], [.1, .17], [.2, .25], [.3, .28], [.68, .28], [.84, .2], [.92, .095], [1, .06]],
    side: [[0, .02], [.03, .05], [.1, .14], [.22, .23], [.6, .24], [.82, .17], [.93, .06], [1, .03]],
    square: 4.2, points: 24, pivot: .45, front: .3,
    wave: { head: .012, tail: .15, length: 2.4, from: .62 },
    tail: [[-.03, -.05], [.1, -.1], [.24, -.15, 1], [.29, 0], [.24, .15, 1], [.1, .1], [-.03, .05]],
    tailRays: [-.1, -.04, .04, .1].map(y => [[.03, y * .5], [.24, y * 1.1]]),
    dorsal: [{ points: [[.68, -.03], [.73, .1], [.83, .13], [.88, .06], [.86, -.03]], flex: 1.2, rays: 3 }],
    anal: [{ points: [[.72, -.03], [.78, .09], [.87, .1], [.9, .04], [.88, -.03]], flex: 1.2, rays: 3 }],
    paired: [{ s: .36, angle: 104, points: [[-.02, -.045], [.1, -.08], [.17, -.03], [.16, .05], [.06, .06], [-.02, .03]], ribs: [[[.02, -.01], [.14, -.03]], [[.02, .01], [.14, .03]]], out: 32, swing: 26, sweep: -6, row: 22, beat: 2, opacity: .9 }],
    eye: { s: .17, angle: 62, r: .062 }, mouth: [[.008, 125], [.035, 118]],
    marks: spots([[.3, 52], [.42, 70], [.55, 54], [.68, 72], [.36, 92], [.5, 96], [.63, 98], [.76, 90], [.43, 122], [.57, 124], [.7, 120], [.27, 112], [.8, 62]], .025, c => c.dot, 'dots'),
    paint: color => ({ dot: E.lightness(color) > .5 ? '#1c1a10' : E.dark(color, .66), fin: E.lightness(color) > .5 ? '#e9b824' : E.light(color, .18) }),
  },
  // thrown through the water like a dart
  swordfish: {
    top: [[0, .004], [.16, .01], [.23, .034], [.32, .075], [.45, .1], [.62, .088], [.82, .045], [.94, .022], [1, .02]],
    bottom: [[0, .004], [.16, .01], [.23, .03], [.32, .062], [.45, .084], [.62, .076], [.82, .04], [.94, .022], [1, .02]],
    side: [[0, .004], [.16, .012], [.25, .04], [.42, .066], [.65, .056], [.85, .028], [.95, .02], [1, .012]],
    points: 26, pivot: .5, front: .44, wave: { head: .008, tail: .085, length: .95, from: .2 },
    tail: [[-.02, -.02], [.05, -.06], [.17, -.2, 1], [.085, -.05], [.07, 0], [.085, .05], [.17, .19, 1], [.05, .06], [-.02, .02]],
    dorsal: [{ points: [[.33, -.02], [.37, .09], [.415, .155, 1], [.43, .06], [.5, .025], [.6, .008, 1], [.55, -.02]], flex: .5 }, { points: [[.87, -.01], [.9, .025, 1], [.92, -.01]], flex: .5 }],
    anal: [{ points: [[.68, -.015], [.72, .07, 1], [.735, .025], [.78, -.012]], flex: .5 }, { points: [[.88, -.01], [.905, .022, 1], [.925, -.01]], flex: .5 }],
    paired: [{ s: .36, angle: 130, points: [[-.01, -.022], [.1, -.02], [.17, .012, 1], [.08, .022], [-.01, .018]], out: 22, swing: 12, sweep: 26, row: 8 }],
    eye: { s: .268, angle: 76, r: .021, pupil: .68 }, mouth: [[.17, 112], [.225, 116], [.25, 122]], gill: [.335, 52, 142, .016],
    marks: band(.25, 1, () => 12, k => lerp(58, 74, k), c => c.back, 'back', { opacity: .5 }),
  },
  // a bird among the fish: wings that carry it out of the water
  flyingfish: {
    top: [[0, .012], [.04, .05], [.12, .085], [.3, .105], [.55, .095], [.8, .055], [.93, .034], [1, .034]],
    bottom: [[0, .016], [.04, .05], [.12, .085], [.3, .11], [.55, .1], [.8, .055], [.93, .034], [1, .034]],
    side: [[0, .02], [.05, .05], [.18, .085], [.45, .085], [.8, .04], [1, .016]],
    points: 22, pivot: .4, wave: { head: .012, tail: .1, length: 1, from: .1 },
    tail: [[-.02, -.032], [.08, -.08], [.22, -.17, 1], [.12, -.04], [.1, 0], [.14, .07], [.3, .25, 1], [.1, .11], [-.02, .032]],
    dorsal: [{ points: [[.68, -.02], [.74, .085], [.8, .05], [.86, .03, 1], [.84, -.02]], flex: .7, rays: 2 }],
    anal: [{ points: [[.72, -.02], [.78, .06], [.86, .025, 1], [.84, -.02]], flex: .7 }],
    paired: [
      { s: .6, angle: 152, points: [[-.01, -.02], [.1, -.03], [.2, .0, 1], [.1, .03], [-.01, .02]], out: 30, swing: 12, sweep: 20, row: 6 },
      { s: .25, angle: 78, points: [[-.02, -.05], [.16, -.14], [.4, -.17], [.62, -.1, 1], [.5, .0], [.34, .05], [.16, .07], [-.02, .05]], ribs: [[[.03, -.03], [.55, -.1]], [[.03, -.01], [.47, -.045]], [[.03, .01], [.36, .005]], [[.03, .025], [.22, .035]]], out: 34, swing: 17, sweep: -24, row: 6, opacity: .93 }],
    eye: { s: .085, angle: 74, r: .036 }, mouth: [[.006, 100], [.035, 112], [.055, 120]], gill: [.2, 46, 140, .022],
    marks: band(.05, 1, () => 14, k => lerp(60, 70, k), c => c.back, 'back', { opacity: .45 }),
    paint: color => ({ paired: E.light(color, .22) }),
  },
  // a whale; Docker's carries its containers on its back (option `cargo`)
  whale: {
    top: [[0, .03], [.03, .09], [.1, .15], [.25, .185], [.45, .175], [.65, .125], [.82, .07], [.95, .04], [1, .034]],
    bottom: [[0, .04], [.03, .1], [.1, .17], [.25, .215], [.45, .2], [.65, .13], [.82, .065], [.95, .036], [1, .03]],
    side: [[0, .04], [.04, .1], [.15, .17], [.35, .185], [.6, .13], [.82, .055], [1, .02]],
    points: 24, pivot: .42, stiff: true, camera: 17, wave: { head: .006, tail: .085, length: 1.5, from: .25, up: true }, bar: 2.2, beats: 1, speed: .8, lean: 14,
    flukes: [[-.03, -.02], [.05, -.08], [.16, -.24], [.22, -.3, 1], [.19, -.14], [.15, 0, 1], [.19, .14], [.22, .3, 1], [.16, .24], [.05, .08], [-.03, .02]],
    dorsal: [{ points: [[.72, -.02], [.75, .035], [.79, .05, 1], [.8, .01], [.8, -.02]], flex: 0 }],
    paired: [{ s: .3, angle: 128, points: [[-.03, -.045], [.1, -.05], [.22, -.01], [.25, .03, 1], [.12, .04], [-.02, .04]], out: 30, swing: 16, sweep: 30, row: 8 }],
    eye: { s: .125, angle: 97, r: .02, pupil: .72 }, mouth: [[.012, 96], [.06, 108], [.12, 113], [.17, 108]],
    paint: (color, c) => ({ belly: E.light(color, .8), skin: [[0, c.back], [.28, color], [.56, E.light(color, .12)], [.62, E.light(color, .7)], [1, E.light(color, .88)]] }),
    marks: (t, stage) => stage !== 'front' && t.fine && t.both((id, sgn) => t.g.lines(id, [124, 140, 156].map(a => t.skinOf([[.1, sgn * rad(a)], [.25, sgn * rad(a + 1)], [.4, sgn * rad(a + 3)]])), { on: t.shows(.25, sgn * rad(140)), stroke: t.c.line, width: .008, opacity: .45 }), 'pleats'),
    load: t => containers(t, [[.2, 0], [.32, 0], [.44, 0], [.56, 0], [.26, 1], [.38, 1]]),
  },
};

// ---------- pieces that many of them share ----------
const mirrored = points => points.map(([x, y, c]) => [x, -y, c]);
const fork = (x, y, r = .035, deep = .45) => [[-.02, -r], [x * .4, -r - y * .32], [x, -y, 1], [x * deep, -y * .22], [x * deep * .82, 0], [x * deep, y * .22], [x, y, 1], [x * .4, r + y * .32], [-.02, r]];
const fan = (x, y, r = .07) => [[-.03, -r], [x * .45, -y * .82], [x * .88, -y, 1], [x, -y * .35], [x, y * .35], [x * .88, y, 1], [x * .45, y * .82], [-.03, r]];
const round = (x, y, r = .07) => [[-.03, -r], [x * .4, -y], [x * .82, -y * .8], [x, 0], [x * .82, y * .8], [x * .4, y], [-.03, r]];
const pectoral = (l, w, o = {}) => ({ points: [[-.01, -w * .5], [l * .5, -w], [l, -w * .2], [l * .85, w * .6], [l * .4, w * .75], [-.01, w * .5]], ribs: [[[.01, -w * .2], [l * .85, -w * .3]], [[.01, w * .1], [l * .75, w * .3]]], out: 32, swing: 24, sweep: 8, row: 18, beat: 2, angle: 100, ...o });
const pelvic = (l, w, o = {}) => ({ points: [[-.01, -w * .4], [l * .6, -w * .5], [l, w * .3, 1], [l * .5, w * .6], [-.01, w * .4]], out: 18, swing: 7, sweep: 38, angle: 155, ...o });

/** What stands off the head on both sides: behind the body (`where`: 'back') while its root looks away from us, before it ('front') otherwise. */
const loose = (s, angle, name, draw) => (t, where) => [1, -1].forEach(sgn => {
  const on = (E.dot(E.normal(t.body, s, sgn * rad(angle)), t.cam.toward) > 0) === (where === 'front');
  if (t.turning || on) draw(t, `${name}${where}${sgn > 0 ? 'r' : 'l'}`, sgn, on);
});
const whiskers = list => loose(.04, 100, 'whisker', (t, id, sgn, on) => {
  const q = t.frame(.03), swing = Math.sin(E.TAU * (t.phase - .15));
  t.g.lines(id, list.map(([s, a, x, y, z], i) => { const o = E.skin(t.body.at(s), sgn * rad(a), .9); return [0, .5, 1].map(k => t.flat(E.along(o, [q.f, x * k], [q.u, y * k - .1 * k * k * Math.abs(x) + .03 * swing * k * (i % 2 ? 1 : -1)], [q.r, sgn * z * k]))); }), { on, stroke: t.c.line, width: .012 });
});

// patches as on koi and orcas: [s, angle, length, height in degrees]
const patches = (list, color, name = 'patch') => (t, stage) => { const now = list.map((p, k) => [...p, k]).filter(([s, , l]) => mine(t, stage, s - l * 1.1)); if (now.length) t.both((id, sgn) => t.g.shapes(id, now.map(([s, a, l, h, k]) => ({ points: t.skinOf(Array.from({ length: 8 }, (_, i) => { const b = i / 8 * E.TAU, r = 1 + .16 * Math.sin(b * 3 + k * 2 + s * 9); return [s + Math.cos(b) * l * r, sgn * rad(a + Math.sin(b) * h * r)]; }), .965) })), { fill: color(t.c) }), name + stage); };
const stripes = (list, color, name = 'stripe') => all(...list.map(([a, h], i) => band(.1, 1, k => lerp(a - h * .6, a - h, k), k => lerp(a + h * .6, a + h, k), color, `${name}${i}`)));
const barsOf = (places, w, color, o = {}) => bars(places.map(s => [s - w / 2, s + w / 2, color, o.from || -4, o.to || 172, o.slant || 0]), o.name || 'bar');
/** scales: short arcs in rows, only on big animals */
const scales = (t, stage) => t.fine && t.both((id, sgn) => t.g.lines(id, [.36, .46, .56, .66, .76].flatMap((s, i) => (mine(t, stage, s - .02) ? [48, 74, 100, 126] : []).map(a => [[-.02, -9], [.014, 0], [-.02, 9]].map(([x, d]) => [s + x, sgn * rad(a + d + (i % 2 ? 13 : 0))])).map(l => t.skinOf(l))), { on: t.shows(stage === 'front' ? .36 : .56, sgn * rad(85)), stroke: t.c.line, width: .008, opacity: .4 }), `scales${stage}`);
/** Teeth: [s, width, angle of the gum, angle of the point, how far out]. */
const fangs = (list, look) => t => t.both((id, sgn) => t.g.shapes(id, list.map(([s, w, a, b, out]) => ({ points: t.skinOf([[s - w / 2, sgn * rad(a)], [s, sgn * rad(b), out], [s + w / 2, sgn * rad(a)]], 1), corners: [0, 1, 2] })), { on: t.shows(list[list.length >> 1][0], sgn * rad(95)), ...look }), 'teeth');
/** The coat of a long body: a dark back and a pale belly that follow every bend. */
const coat = (t, stage) => { if (stage === 'all') return ['rear', 'front'].forEach(half => coat(t, half)); const S = piece(t, stage, 0, 1, 12), n = S.length - 1, strip = (a, b) => [...S.map(s => [s, rad(a)]), ...S.slice().reverse().map(s => [s, rad(b)])], corners = [0, n, n + 1, 2 * n + 1]; t.g.shape(`back${stage}`, t.skinOf(strip(-52, 52), .96), { fill: t.c.back, opacity: .55, corners }); t.g.shape(`belly${stage}`, t.skinOf(strip(118, 242), .96), { fill: t.c.belly, opacity: .8, corners }); };
/** A fin that runs along the body from s0 to s1. */
const ribbon = (s0, s1, h, n = 9) => [...Array.from({ length: n }, (_, i) => [lerp(s0, s1, i / (n - 1)), h * Math.min(1, i * .8 + .05) * (i === n - 1 ? .7 : 1)]), ...Array.from({ length: n }, (_, i) => [lerp(s1, s0, i / (n - 1)), -.008])];
const white = () => '#f6f7f5', black = () => '#141a20', back = c => c.back, second = c => c.second, paleOf = c => c.belly;

Object.assign(FISHES, {
  angelfish: {
    top: [[0, .01], [.07, .09], [.2, .24], [.4, .36], [.6, .34], [.8, .2], [.93, .085], [1, .07]], bottom: [[0, .02], [.09, .12], [.25, .27], [.45, .36], [.65, .32], [.82, .18], [.94, .08], [1, .07]], side: [[0, .02], [.1, .06], [.35, .11], [.7, .08], [.95, .03], [1, .02]],
    speed: .7, wave: { head: .008, tail: .08, length: 1.3, from: .3 }, tail: fan(.3, .2), tailRays: [-.1, 0, .1].map(y => [[.02, y * .5], [.26, y * 1.3]]),
    dorsal: [{ points: [[.28, -.04], [.42, .14], [.62, .36], [.88, .6, 1], [.84, .28], [.9, .05], [.9, -.03]], rays: 5, flex: .35 }], anal: [{ points: [[.34, -.04], [.46, .16], [.66, .4], [.92, .68, 1], [.86, .3], [.9, .05], [.9, -.03]], rays: 5, flex: .35 }],
    paired: [{ s: .32, ...pectoral(.19, .07) }, { s: .36, angle: 165, points: [[0, -.014], [.2, -.012], [.46, .02, 1], [.2, .016], [0, .014]], out: 10, swing: 8, sweep: 58 }],
    eye: { s: .145, angle: 76, r: .046 }, mouth: [[.006, 100], [.03, 116]], marks: barsOf([.17, .45, .76], .07, back),
  },
  butterflyfish: {
    top: [[0, .016], [.1, .045], [.2, .17], [.38, .33], [.6, .37], [.8, .27], [.93, .1], [1, .07]], bottom: [[0, .018], [.1, .05], [.22, .16], [.42, .31], [.62, .34], [.82, .24], [.94, .09], [1, .07]], side: [[0, .012], [.12, .045], [.35, .1], [.7, .08], [.95, .03], [1, .02]],
    speed: .8, wave: { head: .008, tail: .09, length: 1.3, from: .35 }, tail: fan(.24, .15),
    dorsal: [{ points: [[.26, -.03], [.36, .07], [.55, .1], [.76, .14], [.93, .17], [.98, .06], [.94, -.03]], rays: 5, flex: .3 }], anal: [{ points: [[.52, -.03], [.62, .08], [.8, .14], [.94, .16], [.98, .05], [.94, -.03]], rays: 4, flex: .3 }],
    paired: [{ s: .34, ...pectoral(.17, .065) }, { s: .36, ...pelvic(.17, .06) }], eye: { s: .17, angle: 70, r: .04 }, mouth: [[.004, 95], [.02, 105]],
    marks: all(barsOf([.17], .055, black, { name: 'mask' }), (t, stage) => stage !== 'front' && t.both((id, sgn) => { const a = sgn * rad(58), f = Math.max(0, E.dot(E.normal(t.body, .8, a), t.cam.toward)); t.g.stamp(id, t.skinOf([[.8, a]])[0], [Math.min(1, f * 1.3), 1], [[0, 0, .062, '#f6f7f5'], [0, 0, .045, '#141a20']], { on: f > .1 }); }, 'falseeye'), barsOf([.42, .6], .035, second, { name: 'thin', slant: -.1 })),
  },
  barracuda: {
    top: [[0, .008], [.1, .034], [.22, .06], [.45, .078], [.7, .07], [.9, .04], [1, .034]], bottom: [[0, .022], [.1, .046], [.22, .068], [.45, .082], [.7, .07], [.9, .04], [1, .034]], side: [[0, .012], [.2, .048], [.5, .06], [.85, .032], [1, .014]],
    speed: 1.15, pivot: .45, wave: { head: .01, tail: .09, length: .95, from: .1 }, tail: fork(.22, .18), dorsal: [{ points: [[.42, -.01], [.445, .09, 1], [.49, .03], [.52, -.01]] }, { points: [[.74, -.01], [.77, .1, 1], [.8, .04], [.86, -.01]] }], anal: [{ points: [[.76, -.01], [.79, .1, 1], [.82, .04], [.87, -.01]] }],
    paired: [{ s: .27, ...pectoral(.11, .035, { beat: 1, angle: 112 }) }], eye: { s: .165, angle: 68, r: .025 }, mouth: [[0, 104], [.08, 112], [.155, 118]], gill: [.255, 50, 140, .014], marks: barsOf([.34, .42, .5, .58, .66, .74, .82], .022, back, { to: 88, slant: .03 }),
  },
  betta: {
    top: [[0, .02], [.06, .07], [.2, .12], [.5, .13], [.8, .1], [1, .075]], bottom: [[0, .03], [.08, .09], [.25, .14], [.55, .14], [.85, .1], [1, .075]], side: [[0, .03], [.15, .075], [.5, .085], [1, .03]],
    speed: .7, pivot: .5, wave: { head: .016, tail: .15, length: 1.25, from: .05 }, tail: [[-.04, -.07], [.1, -.25], [.32, -.44], [.54, -.38], [.65, -.18], [.66, .04], [.62, .24], [.48, .38], [.28, .38], [.1, .2], [-.04, .07]], tailRays: [-.34, -.2, -.05, .1, .24].map(y => [[.02, y * .2], [.3, y * .7], [.56, y]]),
    dorsal: [{ points: [[.42, -.02], [.46, .16], [.6, .29], [.8, .34], [.98, .24], [.92, .07], [.84, -.02]], rays: 4, flex: .8 }], anal: [{ points: [[.3, -.02], [.4, .19], [.62, .34], [.88, .42], [1.05, .3], [1, .1], [.97, -.01]], rays: 6, flex: .8 }],
    paired: [{ s: .28, ...pectoral(.16, .07) }, { s: .26, angle: 168, points: [[0, -.02], [.16, -.03], [.36, .02, 1], [.16, .025], [0, .02]], out: 12, swing: 10, sweep: 50 }], eye: { s: .1, angle: 74, r: .034 }, mouth: [[.006, 80], [.03, 92]], gill: [.2, 50, 145, .02], marks: scales, paint: (color, c) => ({ fin: c.own || E.shift(color, 24), tail: c.own || E.shift(color, 24) }),
  },
  clownfish: {
    top: [[0, .02], [.07, .1], [.2, .185], [.42, .22], [.7, .165], [.9, .09], [1, .08]], bottom: [[0, .03], [.08, .11], [.22, .185], [.45, .215], [.7, .165], [.9, .09], [1, .08]], side: [[0, .03], [.1, .08], [.35, .12], [.7, .08], [1, .025]],
    speed: .85, wave: { head: .02, tail: .13, length: 1.15, from: .05 }, tail: round(.27, .13, .08), dorsal: [{ points: [[.24, -.02], [.3, .085], [.45, .1], [.57, .065], [.68, .12], [.8, .12], [.88, .03], [.86, -.02]], rays: 5 }], anal: [{ points: [[.6, -.02], [.66, .1], [.8, .11], [.87, .03], [.86, -.02]], rays: 2 }],
    paired: [{ s: .33, ...pectoral(.18, .085, { angle: 98 }) }, { s: .36, ...pelvic(.15, .07) }], eye: { s: .125, angle: 72, r: .038 }, mouth: [[.008, 105], [.04, 118]],
    marks: all(...[[.28, .075], [.56, .08], [.93, .05]].map(([s, w], i) => all(barsOf([s], w + .035, black, { name: `edge${i}`, slant: i === 1 ? -.05 : 0 }), barsOf([s], w, white, { name: `bar${i}`, slant: i === 1 ? -.05 : 0 })))),
  },
  catfish: {
    top: [[0, .03], [.05, .07], [.18, .12], [.38, .14], [.7, .1], [.9, .06], [1, .055]], bottom: [[0, .035], [.08, .08], [.3, .125], [.6, .1], [.9, .055], [1, .05]], side: [[0, .07], [.1, .12], [.3, .13], [.6, .08], [1, .02]],
    speed: .75, wave: { head: .02, tail: .13, length: 1, from: 0 }, tail: fork(.24, .17, .05, .6), dorsal: [{ points: [[.32, -.02], [.35, .16, 1], [.42, .09], [.5, -.02]], rays: 2 }, { points: [[.76, -.01], [.8, .05], [.86, .04], [.86, -.01]] }], anal: [{ points: [[.62, -.02], [.68, .08], [.82, .07], [.86, -.01]], rays: 3 }],
    paired: [{ s: .25, ...pectoral(.17, .05, { angle: 125, beat: 1, sweep: 20 }) }, { s: .52, ...pelvic(.11, .045) }], eye: { s: .13, angle: 62, r: .022 }, mouth: [[.006, 112], [.05, 118]], loose: whiskers([[.03, 78, .1, .14, .14], [.035, 100, -.1, .02, .26], [.05, 140, .05, -.13, .06], [.05, 155, -.03, -.13, .05]]), marks: all(spots([[.34, 60], [.45, 86], [.55, 56], [.63, 92], [.72, 66], [.82, 84], [.4, 112]], .014, back)),
  },
  coelacanth: {
    top: [[0, .03], [.06, .1], [.2, .165], [.45, .18], [.7, .15], [.9, .11], [1, .1]], bottom: [[0, .04], [.07, .11], [.22, .165], [.48, .175], [.72, .145], [.9, .11], [1, .1]], side: [[0, .03], [.1, .09], [.35, .11], [.7, .08], [1, .03]],
    speed: .6, bar: 1.9, pivot: .45, wave: { head: .008, tail: .07, length: 1.5, from: .3 }, tail: [[-.04, -.1], [.1, -.18], [.24, -.16, 1], [.27, -.05], [.39, -.035], [.42, 0], [.39, .035], [.27, .05], [.24, .16, 1], [.1, .18], [-.04, .1]], tailRays: [-.11, -.05, .05, .11].map(y => [[.02, y * .6], [.22, y]]),
    dorsal: [{ points: [[.3, -.02], [.34, .13, 1], [.4, .11], [.44, .05], [.46, -.02]], rays: 3 }, { points: [[.64, -.02], [.66, .05], [.64, .12], [.71, .19], [.78, .15], [.75, .06], [.74, -.02]] }], anal: [{ points: [[.68, -.02], [.7, .05], [.68, .12], [.75, .19], [.82, .14], [.79, .05], [.78, -.02]] }],
    paired: [{ s: .26, angle: 118, points: [[-.01, -.03], [.09, -.035], [.18, -.075], [.27, -.03], [.26, .05], [.17, .08], [.09, .035], [-.01, .03]], out: 30, swing: 24, sweep: 30, row: 20 }, { s: .54, late: .6, angle: 150, points: [[-.01, -.025], [.08, -.03], [.16, -.06], [.23, 0], [.16, .06], [.08, .03], [-.01, .025]], out: 24, swing: 20, sweep: 42, row: 16 }],
    eye: { s: .1, angle: 70, r: .032 }, mouth: [[.006, 100], [.06, 112], [.1, 124]], gill: [.24, 46, 145, .03], marks: all(patches([[.38, 64, .026, 9], [.47, 98, .03, 10], [.56, 60, .024, 9], [.64, 100, .03, 9], [.75, 76, .026, 9], [.86, 96, .022, 9], [.33, 116, .024, 8], [.52, 128, .022, 8]], paleOf), scales),
  },
  dolphin: {
    top: [[0, .012], [.08, .022], [.115, .055], [.2, .11], [.35, .135], [.55, .125], [.78, .07], [.92, .035], [1, .028]], bottom: [[0, .014], [.1, .034], [.2, .08], [.38, .11], [.58, .1], [.8, .055], [1, .026]], side: [[0, .012], [.09, .028], [.14, .065], [.22, .09], [.4, .11], [.65, .075], [.9, .025], [1, .016]],
    bar: 1.7, speed: 1.15, camera: 14, lean: 16, pivot: .45, stiff: true, wave: { head: .012, tail: .1, length: 1.25, from: .1, up: true }, flukes: [[-.02, -.015], [.04, -.06], [.13, -.17], [.17, -.21, 1], [.14, -.08], [.11, 0, 1], [.14, .08], [.17, .21, 1], [.13, .17], [.04, .06], [-.02, .015]],
    dorsal: [{ points: [[.45, -.02], [.51, .08], [.6, .13, 1], [.6, .05], [.62, -.02]], flex: 0 }], paired: [{ s: .3, angle: 125, points: [[-.02, -.035], [.1, -.03], [.19, .025, 1], [.08, .035], [-.02, .03]], out: 26, swing: 10, sweep: 36, row: 8 }],
    eye: { s: .17, angle: 92, r: .016, pupil: .75 }, mouth: [[.01, 90], [.07, 96], [.13, 100]], marks: band(.06, .96, k => 62 + 10 * k, k => 86 - 4 * k, back, 'flash', { opacity: .35 }), paint: (color, c) => ({ belly: E.light(color, .8), fin: E.dark(color, .25) }),
  },
  orca: {
    top: [[0, .03], [.05, .075], [.15, .125], [.32, .16], [.52, .15], [.75, .085], [.92, .04], [1, .032]], bottom: [[0, .035], [.06, .085], [.18, .135], [.36, .16], [.56, .135], [.8, .06], [1, .03]], side: [[0, .03], [.06, .075], [.2, .125], [.4, .14], [.65, .09], [.9, .03], [1, .018]],
    bar: 1.9, lean: 16, camera: 14, pivot: .45, stiff: true, wave: { head: .01, tail: .1, length: 1.35, from: .15, up: true }, flukes: [[-.02, -.018], [.05, -.08], [.15, -.2], [.19, -.25, 1], [.16, -.1], [.13, 0, 1], [.16, .1], [.19, .25, 1], [.15, .2], [.05, .08], [-.02, .018]],
    dorsal: [{ points: [[.42, -.02], [.47, .14], [.53, .25, 1], [.55, .1], [.57, -.02]], flex: 0 }], paired: [{ s: .3, angle: 125, points: [[-.03, -.05], [.1, -.06], [.19, 0], [.14, .06], [-.01, .05]], out: 30, swing: 12, sweep: 34, row: 8 }],
    eye: { s: .135, angle: 84, r: .014, pupil: .8 }, mouth: [[.01, 104], [.08, 112], [.13, 112]], marks: all(patches([[.185, 66, .05, 11], [.66, 92, .11, 15]], white), band(.08, .9, () => 128, () => 179, white, 'belly')),
    paint: color => { const d = E.mix('#10161d', color, .22); return { back: E.dark(d, .3), skin: [[0, E.light(d, .12)], [.5, d], [1, d]], fin: d, paired: d, line: '#05090d', edge: '#05090d', belly: '#f6f7f5' }; },
  },
  narwhal: {
    top: [[0, .05], [.05, .09], [.15, .125], [.35, .145], [.6, .12], [.85, .055], [1, .032]], bottom: [[0, .045], [.06, .085], [.2, .13], [.4, .14], [.62, .11], [.85, .045], [1, .03]], side: [[0, .05], [.06, .085], [.2, .12], [.45, .125], [.7, .075], [1, .018]],
    bar: 2.1, speed: .85, lean: 14, pivot: .38, stiff: true, wave: { head: .008, tail: .09, length: 1.4, from: .2, up: true }, flukes: [[-.02, -.018], [.05, -.1], [.12, -.2], [.18, -.2], [.18, -.08], [.13, 0, 1], [.18, .08], [.18, .2], [.12, .2], [.05, .1], [-.02, .018]], dorsal: [{ points: [[.5, -.01], [.58, .015], [.68, -.01]], flex: 0 }],
    paired: [{ s: .28, angle: 128, points: [[-.02, -.04], [.08, -.045], [.15, .01], [.1, .05], [-.01, .04]], out: 28, swing: 12, sweep: 32, row: 8 }], eye: { s: .12, angle: 88, r: .015, pupil: .75 }, mouth: [[.01, 108], [.05, 114], [.08, 110]],
    marks: all((t, stage) => { if (stage === 'front') return; const q = t.frame(0), o = t.at(.02), tusk = [0, .5, 1].map(k => t.flat(E.along(o, [q.f, .52 * k], [q.u, .02 + .05 * k]))); t.g.lines('tuskline', [tusk], { stroke: '#6d6249', width: .036 }); t.g.lines('tusk', [tusk], { stroke: '#f3ead2', width: .024 }); }, spots([[.3, 40], [.4, 60], [.5, 36], [.58, 66], [.68, 46], [.78, 70], [.36, 84], [.48, 90], [.24, 62]], .012, back)),
  },
  humpback: {
    top: [[0, .02], [.05, .06], [.14, .1], [.3, .135], [.48, .145], [.6, .15], [.68, .12], [.85, .06], [1, .034]], bottom: [[0, .035], [.05, .1], [.15, .17], [.3, .2], [.48, .175], [.66, .115], [.85, .05], [1, .03]], side: [[0, .03], [.06, .09], [.2, .145], [.4, .15], [.65, .09], [.88, .035], [1, .018]],
    bar: 2.4, beats: 1, speed: .8, lean: 16, camera: 16, pivot: .42, stiff: true, wave: { head: .008, tail: .085, length: 1.5, from: .2, up: true }, flukes: [[-.03, -.02], [.05, -.1], [.14, -.26], [.2, -.32, 1], [.19, -.14], [.14, 0, 1], [.19, .14], [.2, .32, 1], [.14, .26], [.05, .1], [-.03, .02]], dorsal: [{ points: [[.57, -.01], [.63, .035], [.67, .03, 1], [.69, -.01]], flex: 0 }],
    paired: [{ s: .3, angle: 126, points: [[-.02, -.04], [.14, -.05], [.3, -.02], [.4, .03, 1], [.26, .045], [.1, .05], [-.01, .04]], out: 34, swing: 20, sweep: 34, row: 10 }], eye: { s: .15, angle: 96, r: .014, pupil: .8 }, mouth: [[.01, 86], [.07, 98], [.14, 104]],
    marks: (t, stage) => stage !== 'front' && t.both((id, sgn) => t.g.lines(id, [118, 130, 142, 154, 166].map(a => t.skinOf([[.05, sgn * rad(a)], [.2, sgn * rad(a + 1)], [.4, sgn * rad(a + 4)]])), { on: t.shows(.2, sgn * rad(142)), stroke: t.c.line, width: .009, opacity: .5 }), 'pleats'), paint: (color, c) => ({ belly: E.light(color, .8), skin: [[0, c.back], [.32, color], [.6, E.light(color, .2)], [.72, E.light(color, .7)], [1, E.light(color, .85)]] }),
  },
  discus: {
    top: [[0, .02], [.06, .12], [.2, .3], [.42, .41], [.65, .38], [.85, .22], [.95, .1], [1, .08]], bottom: [[0, .03], [.07, .13], [.22, .3], [.45, .41], [.68, .37], [.86, .22], [.95, .1], [1, .08]], side: [[0, .02], [.1, .06], [.4, .11], [.75, .075], [1, .02]],
    speed: .6, wave: { head: .006, tail: .07, length: 1.5, from: .4 }, tail: fan(.24, .15, .08), dorsal: [{ points: [[.24, -.04], [.35, .06], [.55, .085], [.78, .11], [.93, .11], [.97, .03], [.95, -.03]], rays: 6, flex: .3 }], anal: [{ points: [[.3, -.04], [.42, .06], [.6, .085], [.8, .11], [.93, .11], [.97, .03], [.95, -.03]], rays: 5, flex: .3 }],
    paired: [{ s: .34, ...pectoral(.18, .07) }, { s: .34, ...pelvic(.22, .05) }], eye: { s: .14, angle: 76, r: .042, iris: '#ff6a4d' }, mouth: [[.006, 98], [.025, 112]], marks: all(barsOf([.17, .34, .5, .66, .82], .026, back), stripes([[36, 3], [56, 3], [124, 3], [144, 3]], second)),
  },
  goldfish: {
    top: [[0, .03], [.06, .1], [.2, .19], [.42, .23], [.65, .17], [.88, .08], [1, .065]], bottom: [[0, .035], [.07, .12], [.22, .22], [.45, .26], [.68, .19], [.88, .08], [1, .065]], side: [[0, .04], [.12, .13], [.4, .2], [.7, .13], [1, .03]],
    speed: .65, pivot: .45, wave: { head: .025, tail: .15, length: 1.1, from: 0 }, tail: [[-.03, -.06], [.1, -.17], [.3, -.34], [.44, -.38, 1], [.38, -.16], [.3, 0, 1], [.38, .14], [.42, .32, 1], [.26, .28], [.1, .16], [-.03, .06]], tailRays: [-.3, -.18, .15, .26].map(y => [[.02, y * .25], [.2, y * .75], [.36, y]]),
    dorsal: [{ points: [[.28, -.03], [.33, .18, 1], [.46, .19], [.64, .11], [.72, -.02]], rays: 4 }], anal: [{ points: [[.7, -.02], [.76, .13], [.86, .14], [.88, -.01]], rays: 2 }], paired: [{ s: .3, ...pectoral(.15, .06, { angle: 118 }) }, { s: .44, ...pelvic(.15, .06) }], eye: { s: .12, angle: 74, r: .038 }, mouth: [[.006, 104], [.03, 116]], gill: [.22, 48, 145, .03], marks: scales,
  },
  koi: {
    top: [[0, .03], [.07, .085], [.2, .13], [.42, .15], [.7, .11], [.92, .06], [1, .05]], bottom: [[0, .035], [.08, .1], [.22, .145], [.45, .16], [.7, .115], [.92, .06], [1, .05]], side: [[0, .035], [.1, .09], [.35, .13], [.7, .085], [1, .02]],
    speed: .85, pivot: .42, camera: 24, wave: { head: .02, tail: .13, length: 1, from: 0 }, tail: fork(.27, .19, .05, .62), tailRays: [-.1, 0, .1].map(y => [[.02, y * .5], [.18, y * 1.2]]), dorsal: [{ points: [[.34, -.02], [.38, .11], [.5, .1], [.64, .05], [.68, -.02]], rays: 4 }], anal: [{ points: [[.7, -.02], [.76, .1], [.84, .08], [.84, -.01]], rays: 2 }],
    paired: [{ s: .25, ...pectoral(.19, .07, { angle: 120, sweep: 14, beat: 1 }) }, { s: .5, ...pelvic(.13, .06) }], eye: { s: .1, angle: 72, r: .026 }, mouth: [[.006, 106], [.035, 116]], gill: [.2, 46, 145, .025], loose: whiskers([[.03, 112, .0, -.07, .03]]), marks: all(patches([[.13, 24, .07, 30], [.37, 36, .1, 34], [.6, 30, .09, 36], [.84, 50, .07, 34]], second), scales),
    paint: (color, c) => ({ second: color, skin: [[0, '#e9e4da'], [.4, '#fbf9f4'], [1, '#ffffff']], fin: E.mix('#f6f1e8', color, .22), edge: E.dark(color, .45), line: E.dark(color, .5), ray: E.dark(color, .25) }),
  },
  grouper: {
    top: [[0, .03], [.06, .1], [.2, .19], [.4, .225], [.65, .175], [.88, .1], [1, .085]], bottom: [[0, .05], [.07, .13], [.22, .2], [.45, .22], [.68, .165], [.88, .1], [1, .085]], side: [[0, .05], [.1, .12], [.35, .15], [.7, .09], [1, .03]],
    speed: .7, bar: 1.6, wave: { head: .012, tail: .1, length: 1.2, from: .15 }, tail: round(.24, .16, .085), tailRays: [-.09, 0, .09].map(y => [[.02, y * .5], [.2, y]]), dorsal: [{ points: [[.28, -.02], [.31, .07, 1], [.36, .05], [.4, .075, 1], [.46, .05], [.5, .07, 1], [.56, .05], [.66, .11], [.78, .11], [.84, -.02]], rays: 3 }], anal: [{ points: [[.64, -.02], [.7, .1], [.8, .1], [.84, -.02]], rays: 2 }],
    paired: [{ s: .31, ...pectoral(.17, .08) }, { s: .34, ...pelvic(.15, .06) }], eye: { s: .135, angle: 56, r: .03 }, mouth: [[.004, 96], [.07, 110], [.13, 122]], gill: [.27, 44, 145, .03], marks: patches([[.34, 48, .035, 11], [.45, 82, .04, 12], [.57, 50, .036, 11], [.68, 88, .034, 11], [.79, 58, .03, 11], [.38, 116, .034, 10], [.9, 84, .026, 12], [.55, 120, .03, 10]], back),
  },
  goby: {
    top: [[0, .03], [.05, .08], [.14, .115], [.3, .11], [.6, .09], [.9, .06], [1, .055]], bottom: [[0, .035], [.06, .085], [.18, .105], [.4, .1], [.7, .08], [1, .05]], side: [[0, .05], [.08, .1], [.2, .11], [.5, .08], [1, .025]],
    speed: .8, wave: { head: .018, tail: .12, length: 1, from: 0 }, tail: round(.25, .13, .055), tailRays: [-.07, 0, .07].map(y => [[.02, y * .5], [.2, y]]), dorsal: [{ points: [[.28, -.02], [.32, .15, 1], [.38, .12], [.44, .05], [.47, -.02]], rays: 3 }, { points: [[.52, -.02], [.56, .1], [.72, .09], [.88, .1, 1], [.88, -.01]], rays: 4 }], anal: [{ points: [[.56, -.02], [.6, .08], [.74, .07], [.88, .08, 1], [.88, -.01]], rays: 3 }],
    paired: [{ s: .24, ...pectoral(.16, .075, { angle: 104 }) }, { s: .26, ...pelvic(.12, .06, { angle: 170, sweep: 30 }) }], eye: { s: .085, angle: 40, r: .038 }, mouth: [[.004, 98], [.05, 108], [.09, 110]], gill: [.2, 50, 145, .02], marks: spots([[.34, 70], [.43, 92], [.52, 66], [.61, 90], [.7, 68], [.8, 88], [.9, 72]], .018, second),
  },
  shark: {
    top: [[0, .012], [.05, .045], [.15, .085], [.32, .125], [.5, .115], [.75, .06], [.92, .032], [1, .034]], bottom: [[0, .008], [.05, .03], [.15, .07], [.32, .105], [.5, .095], [.75, .05], [.92, .028], [1, .03]], side: [[0, .012], [.06, .055], [.18, .1], [.36, .12], [.6, .085], [.9, .025], [1, .014]],
    bar: 1.5, speed: 1.1, pivot: .42, lean: 8, wave: { head: .014, tail: .1, length: 1, from: .08 }, tail: [[-.02, -.03], [.06, -.06], [.13, -.15, 1], [.1, -.03], [.14, .07], [.26, .25, 1], [.1, .15], [-.02, .034]], dorsal: [{ points: [[.36, -.02], [.42, .11], [.48, .18, 1], [.48, .06], [.52, -.02]], flex: .2 }, { points: [[.78, -.01], [.81, .035, 1], [.83, -.01]] }], anal: [{ points: [[.76, -.01], [.8, .035, 1], [.82, -.01]] }],
    paired: [{ s: .3, angle: 128, points: [[-.02, -.05], [.1, -.06], [.25, .03, 1], [.12, .05], [-.01, .05]], out: 34, swing: 7, sweep: 32, row: 4 }, { s: .64, angle: 150, points: [[0, -.025], [.07, -.02], [.1, .02, 1], [0, .025]], out: 20, swing: 4, sweep: 40 }],
    eye: { s: .1, angle: 72, r: .017, pupil: .8 }, mouth: [[.065, 138], [.09, 122], [.13, 116]], marks: (t, stage) => stage !== 'rear' && t.both((id, sgn) => t.g.lines(id, [.2, .222, .244, .266].map(s => t.skinOf([[s, sgn * rad(78)], [s + .008, sgn * rad(98)], [s, sgn * rad(116)]])), { on: t.shows(.23, sgn * rad(98)), stroke: t.c.line, width: .01, opacity: .8 }), 'gills'), paint: (color, c) => ({ belly: E.light(color, .82), fin: E.dark(color, .22), skin: [[0, c.back], [.42, color], [.62, E.light(color, .25)], [.72, E.light(color, .75)], [1, E.light(color, .88)]] }),
  },
  lionfish: {
    top: [[0, .02], [.07, .08], [.2, .145], [.4, .16], [.7, .12], [.92, .065], [1, .06]], bottom: [[0, .03], [.08, .1], [.22, .15], [.45, .155], [.7, .115], [.92, .065], [1, .06]], side: [[0, .03], [.12, .09], [.35, .11], [.7, .07], [1, .025]],
    paint: (color, c) => ({ second: c.own || E.light(color, .84) }),
    speed: .55, bar: 1.9, wave: { head: .01, tail: .09, length: 1.2, from: .15 }, tail: round(.3, .16, .06), tailRays: [-.1, -.03, .04, .11].map(y => [[.02, y * .5], [.24, y]]), dorsal: [{ points: [[.66, -.02], [.72, .13], [.84, .15], [.9, -.01]], rays: 3 }], anal: [{ points: [[.66, -.02], [.72, .13], [.84, .14], [.9, -.01]], rays: 3 }],
    paired: [{ s: .28, angle: 104, points: [[-.02, -.06], [.16, -.2], [.4, -.34, 1], [.34, -.16], [.5, -.16, 1], [.38, -.04], [.53, .04, 1], [.37, .08], [.46, .22, 1], [.3, .18], [.3, .32, 1], [.14, .18], [-.02, .06]], ribs: [[[.02, -.03], [.38, -.31]], [[.03, -.01], [.47, -.14]], [[.03, .01], [.5, .04]], [[.02, .03], [.43, .2]], [[.01, .04], [.28, .29]]], out: 46, swing: 11, sweep: 4, row: 8, opacity: .88 }, { s: .32, ...pelvic(.24, .07, { out: 24 }) }],
    eye: { s: .11, angle: 66, r: .03 }, mouth: [[.006, 104], [.05, 116], [.08, 122]], marks: all(barsOf([.06, .17, .27, .37, .47, .57, .67, .77, .88], .04, second), (t, stage) => stage !== 'front' && t.g.lines('spines', [.2, .26, .32, .38, .44, .5, .56, .61].map((s, i) => { const q = t.frame(s), o = E.along(t.at(s), [q.u, t.top(s) * .9]), l = [.2, .27, .31, .32, .31, .29, .25, .2][i], w = .04 * Math.sin(E.TAU * (t.wave - s)); return [0, .55, 1].map(k => t.flat(E.along(o, [q.u, l * k], [q.f, -.11 * k * k], [q.r, w * k]))); }), { stroke: t.c.second, width: .016 })), loose: whiskers([[.03, 60, .03, .07, .05], [.03, 130, .02, -.06, .05]]),
  },
  mola: {
    top: [[0, .04], [.06, .15], [.2, .3], [.45, .395], [.72, .385], [.92, .33], [1, .28]], bottom: [[0, .05], [.06, .16], [.2, .31], [.45, .4], [.72, .385], [.92, .33], [1, .28]], side: [[0, .03], [.1, .09], [.4, .13], [.8, .08], [1, .03]],
    speed: .5, bar: 2.2, beats: 1, pivot: .5, stiff: true, wave: { head: .0, tail: .03, length: 2, from: .5 }, tail: [[-.06, -.29], [.02, -.25], [.055, -.13], [.03, -.06], [.07, 0], [.03, .06], [.055, .13], [.02, .25], [-.06, .29]], dorsal: [{ points: [[.64, -.05], [.74, .2], [.9, .44], [.99, .5, 1], [.97, .22], [.95, -.07]], flex: 4.2 }], anal: [{ points: [[.66, -.05], [.76, .2], [.92, .44], [1.01, .5, 1], [.98, .22], [.95, -.07]], flex: -4.2 }],
    paired: [{ s: .36, ...pectoral(.13, .06, { beat: 2 }) }], eye: { s: .15, angle: 74, r: .032 }, mouth: [[.006, 92], [.02, 100]], marks: patches([[.4, 52, .05, 8], [.56, 80, .04, 7], [.68, 48, .045, 8], [.5, 116, .04, 7], [.76, 104, .035, 7]], paleOf),
  },
  moorishidol: {
    top: [[0, .014], [.1, .04], [.2, .17], [.38, .35], [.6, .37], [.8, .25], [.93, .09], [1, .07]], bottom: [[0, .016], [.1, .05], [.22, .18], [.42, .34], [.62, .34], [.82, .22], [.94, .09], [1, .07]], side: [[0, .012], [.12, .045], [.35, .1], [.7, .075], [1, .02]],
    speed: .75, wave: { head: .006, tail: .08, length: 1.3, from: .35 }, tail: fan(.2, .14), dorsal: [{ points: [[.3, -.04], [.36, .2], [.44, .5], [.7, .85], [1.15, 1.0, 1], [.8, .72], [.62, .42], [.72, .2], [.9, .12], [.93, -.03]], flex: .3 }], anal: [{ points: [[.5, -.04], [.58, .1], [.76, .22], [.92, .2, 1], [.94, .05], [.94, -.03]], flex: .3 }],
    paired: [{ s: .34, ...pectoral(.16, .06) }, { s: .36, ...pelvic(.15, .05) }], eye: { s: .165, angle: 70, r: .036 }, mouth: [[.004, 95], [.02, 105]], marks: all(barsOf([.25], .16, black, { name: 'dark', slant: .05 }), barsOf([.72], .12, black, { name: 'dark2', slant: .03 }), barsOf([.56], .12, second, { name: 'glow' })), paint: color => ({ second: color, skin: [[0, '#dfe3dc'], [.5, '#fbfbf5'], [1, '#ffffff']], fin: '#f4f4ec', tail: '#141a20' }),
  },
  needlefish: {
    top: [[0, .003], [.15, .007], [.22, .022], [.3, .038], [.5, .044], [.8, .036], [.94, .02], [1, .018]], bottom: [[0, .004], [.15, .009], [.22, .026], [.3, .04], [.5, .046], [.8, .036], [.94, .02], [1, .018]], side: [[0, .003], [.16, .009], [.25, .028], [.5, .036], [.85, .022], [1, .01]],
    speed: 1.1, pivot: .5, front: .36, camera: 20, wave: { head: .01, tail: .1, length: .75, from: .15 }, tail: fork(.12, .1, .018), dorsal: [{ points: [[.76, -.006], [.79, .06, 1], [.84, .02], [.9, -.005]] }], anal: [{ points: [[.74, -.006], [.77, .06, 1], [.83, .02], [.9, -.005]] }], paired: [{ s: .33, ...pectoral(.07, .025, { beat: 1 }) }], eye: { s: .245, angle: 74, r: .018 }, mouth: [[.03, 92], [.14, 96], [.22, 108]], marks: band(.25, 1, () => 66, () => 84, second, 'line'),
  },
  pufferfish: {
    top: [[0, .05], [.05, .13], [.16, .24], [.36, .3], [.6, .26], [.82, .12], [.93, .065], [1, .055]], bottom: [[0, .06], [.06, .17], [.18, .31], [.38, .38], [.6, .33], [.8, .15], [.93, .065], [1, .055]], side: [[0, .06], [.07, .16], [.22, .26], [.45, .3], [.7, .19], [.92, .05], [1, .025]],
    speed: .55, beats: 2, wave: { head: .01, tail: .14, length: 2, from: .6 }, tail: round(.2, .1, .055), dorsal: [{ points: [[.72, -.02], [.76, .09], [.84, .1], [.87, -.01]], flex: 1.4 }], anal: [{ points: [[.74, -.02], [.78, .08], [.85, .08], [.87, -.01]], flex: 1.4 }], paired: [{ s: .37, ...pectoral(.14, .09, { angle: 96 }) }],
    eye: { s: .15, angle: 58, r: .058 }, mouth: [[.004, 88], [.02, 98]], marks: all(spots([[.27, 34], [.38, 22], [.5, 36], [.62, 24], [.33, 56], [.46, 58], [.6, 58], [.72, 46], [.7, 74]], .022, back), (t, stage) => t.both((id, sgn) => t.g.lines(id, [[.2, 100], [.3, 118], [.42, 108], [.54, 120], [.64, 100], [.26, 138], [.38, 142], [.52, 146], [.64, 134]].filter(([s]) => mine(t, stage, s)).map(([s, a]) => t.skinOf([[s, sgn * rad(a), .98], [s + .035, sgn * rad(a), 1.07]])), { on: t.shows(stage === 'rear' ? .55 : .3, sgn * rad(118)), stroke: t.c.line, width: .012 }), `spines${stage}`)), paint: (color, c) => ({ belly: '#fbf8ee', skin: [[0, c.back], [.3, color], [.5, E.light(color, .3)], [.62, '#f4efe0'], [1, '#fffdf6']] }),
  },
  parrotfish: {
    top: [[0, .05], [.05, .1], [.18, .17], [.4, .2], [.68, .16], [.9, .09], [1, .08]], bottom: [[0, .04], [.06, .1], [.2, .165], [.44, .19], [.7, .15], [.9, .09], [1, .08]], side: [[0, .035], [.1, .09], [.36, .12], [.7, .08], [1, .025]],
    wave: { head: .01, tail: .1, length: 1.2, from: .2 }, tail: fan(.26, .19, .08), tailRays: [-.1, 0, .1].map(y => [[.02, y * .5], [.22, y * 1.1]]), dorsal: [{ points: [[.24, -.02], [.3, .06], [.55, .065], [.78, .08], [.86, .03], [.86, -.02]], fill: 'second' }], anal: [{ points: [[.56, -.02], [.62, .06], [.78, .07], [.86, .03], [.86, -.02]], fill: 'second' }],
    paired: [{ s: .3, ...pectoral(.2, .07, { swing: 34 }) }, { s: .34, ...pelvic(.13, .05) }], eye: { s: .135, angle: 62, r: .03 }, mouth: [[.002, 92], [.03, 100], [.05, 96]], gill: [.24, 48, 145, .03], marks: all(scales, band(.02, .24, () => 84, () => 96, second, 'cheek'), patches([[.5, 84, .1, 10]], second)),
  },
  piranha: {
    top: [[0, .05], [.06, .14], [.2, .25], [.4, .3], [.65, .24], [.88, .1], [1, .075]], bottom: [[0, .06], [.05, .15], [.18, .25], [.4, .31], [.65, .24], [.88, .1], [1, .075]], side: [[0, .03], [.1, .09], [.35, .12], [.7, .08], [1, .025]],
    speed: 1.05, wave: { head: .012, tail: .12, length: 1.15, from: .15 }, tail: fork(.24, .18, .07, .65), dorsal: [{ points: [[.42, -.03], [.47, .13], [.56, .12], [.64, .03], [.65, -.03]], rays: 3 }, { points: [[.8, -.02], [.83, .05], [.87, -.01]] }], anal: [{ points: [[.58, -.03], [.64, .13], [.76, .09], [.88, .05], [.88, -.01]], rays: 4 }], paired: [{ s: .3, ...pectoral(.14, .06, { angle: 124 }) }, { s: .46, ...pelvic(.1, .05) }],
    eye: { s: .15, angle: 68, r: .036, iris: '#ffb24d' }, mouth: [[.0, 84], [.04, 104], [.09, 116], [.13, 110]], gill: [.27, 44, 140, .03], marks: all(band(.06, .8, () => 126, () => 179, second, 'red', { opacity: .9 }), (t, stage) => stage !== 'rear' && fangs([.012, .035, .058, .08].map(s => [s, .018, 97 + s * 130, 88 + s * 130, 1]), { fill: '#ffffff' })(t)),
  },
  tang: {
    top: [[0, .02], [.06, .12], [.2, .25], [.42, .3], [.7, .24], [.9, .09], [1, .055]], bottom: [[0, .03], [.07, .13], [.22, .25], [.45, .29], [.7, .23], [.9, .09], [1, .055]], side: [[0, .02], [.1, .06], [.38, .1], [.7, .07], [1, .018]],
    speed: .95, wave: { head: .008, tail: .09, length: 1.25, from: .3 }, tail: fork(.26, .2, .055, .6), dorsal: [{ points: [[.2, -.03], [.28, .06], [.5, .075], [.76, .09], [.88, .07], [.89, -.02]], rays: 5, flex: .3 }], anal: [{ points: [[.42, -.03], [.5, .06], [.72, .08], [.87, .065], [.89, -.02]], rays: 4, flex: .3 }], paired: [{ s: .3, ...pectoral(.17, .065, { swing: 34 }) }, { s: .34, ...pelvic(.12, .04) }],
    eye: { s: .13, angle: 62, r: .032 }, mouth: [[.004, 98], [.02, 110]], marks: all(band(.16, .96, k => 24 + 16 * k, k => 56 - 2 * k, back, 'sweep'), patches([[.9, 90, .045, 16]], second)), paint: (color, c) => ({ second: c.own || E.shift(color, 180, .6), tail: c.own || E.shift(color, 180, .6) }),
  },
  tuna: {
    top: [[0, .01], [.06, .06], [.18, .125], [.38, .155], [.62, .12], [.84, .05], [.95, .018], [1, .018]], bottom: [[0, .016], [.06, .065], [.2, .13], [.4, .155], [.62, .12], [.84, .05], [.95, .018], [1, .018]], side: [[0, .012], [.1, .065], [.38, .11], [.65, .08], [.9, .025], [1, .02]],
    speed: 1.35, bar: 1.1, pivot: .45, wave: { head: .006, tail: .08, length: 1.1, from: .35 }, tail: [[-.02, -.018], [.04, -.06], [.17, -.24, 1], [.08, -.06], [.065, 0], [.08, .06], [.17, .24, 1], [.04, .06], [-.02, .018]], dorsal: [{ points: [[.34, -.02], [.37, .09, 1], [.44, .04], [.5, -.01]] }, { points: [[.54, -.01], [.6, .13, 1], [.6, .03], [.63, -.01]] }], anal: [{ points: [[.58, -.01], [.64, .13, 1], [.64, .03], [.67, -.01]] }],
    paired: [{ s: .3, angle: 96, points: [[-.01, -.02], [.1, -.03], [.24, .015, 1], [.1, .025], [-.01, .02]], out: 16, swing: 8, sweep: 14 }], eye: { s: .1, angle: 74, r: .024 }, mouth: [[.006, 98], [.05, 110], [.075, 114]], gill: [.24, 44, 145, .03], marks: all((t, stage) => stage !== 'front' && t.g.shapes('finlets', [.7, .75, .8, .85].flatMap(s => [1, -1].map(k => { const q = t.frame(s), e = k > 0 ? t.top(s) : -t.bottom(s), P = [[0, 0], [-.02, .028], [-.028, 0]].map(([x, h]) => t.flat(E.along(t.at(s), [q.f, x], [q.u, e + k * h]))); return { points: P, corners: [0, 1, 2] }; })), { fill: '#f2c230' }), stripes([[108, 4], [122, 4]], paleOf)),
  },
  viperfish: {
    top: [[0, .03], [.04, .07], [.12, .095], [.25, .09], [.5, .07], [.8, .045], [1, .025]], bottom: [[0, .05], [.05, .1], [.13, .105], [.25, .09], [.5, .065], [.8, .04], [1, .025]], side: [[0, .03], [.08, .06], [.2, .065], [.5, .05], [1, .014]],
    speed: .8, pivot: .42, camera: 22, wave: { head: .02, tail: .13, length: .8, from: 0 }, tail: fork(.16, .12, .025), dorsal: [{ points: [[.28, -.01], [.3, .05], [.33, -.01]] }, { points: [[.82, -.01], [.86, .05], [.9, -.005]] }], anal: [{ points: [[.78, -.01], [.83, .06], [.9, -.005]] }], paired: [{ s: .24, ...pectoral(.12, .035, { angle: 128 }) }, { s: .42, ...pelvic(.14, .03) }],
    eye: { s: .075, angle: 60, r: .036, iris: '#d9f7ff' }, mouth: [[.0, 84], [.06, 104], [.13, 118]], marks: all((t, stage) => stage !== 'rear' && fangs([[.012, .015, 92, 138, 1.1], [.04, .015, 99, 60, 1.1], [.07, .015, 106, 146, 1.1], [.1, .015, 112, 80, 1.1]], { fill: '#ffffff', stroke: '#22303a', width: .005 })(t), spots([[.2, 138], [.28, 138], [.36, 138], [.44, 138], [.52, 138], [.6, 138], [.68, 138], [.76, 138], [.84, 138]], .012, () => '#9ff3ff', 'lights'), (t, stage) => { if (stage === 'front') return; const q = t.frame(.28), o = E.along(t.at(.28), [q.u, .09]), L = [0, .4, .75, 1].map(k => t.flat(E.along(o, [q.u, .3 * Math.sin(k * 2.2)], [q.f, .34 * k], [q.r, .03 * Math.sin(E.TAU * (t.wave - k * .3))]))); t.g.lines('rod', [L], { stroke: t.c.line, width: .012 }); t.g.stamp('lamp', L[3], [1, 1], [[0, 0, .045, '#9ff3ff55'], [0, 0, .022, '#dffcff']]); }),
  },
  anglerfish: {
    top: [[0, .1], [.05, .18], [.18, .26], [.38, .285], [.62, .22], [.85, .1], [1, .07]], bottom: [[0, .12], [.05, .22], [.18, .31], [.4, .32], [.64, .23], [.85, .1], [1, .07]], side: [[0, .09], [.07, .2], [.25, .26], [.5, .22], [.8, .09], [1, .03]],
    speed: .5, bar: 1.8, wave: { head: .012, tail: .13, length: 1.5, from: .35 }, tail: fan(.22, .16), tailRays: [-.09, 0, .09].map(y => [[.02, y * .5], [.18, y * 1.1]]), dorsal: [{ points: [[.64, -.03], [.7, .09], [.8, .1], [.85, -.01]], rays: 2 }], anal: [{ points: [[.66, -.03], [.72, .08], [.81, .09], [.85, -.01]], rays: 2 }], paired: [{ s: .46, ...pectoral(.13, .07) }],
    eye: { s: .17, angle: 44, r: .034 }, mouth: [[.0, 78], [.07, 92], [.18, 106], [.28, 102]], marks: all((t, stage) => stage !== 'rear' && fangs([[.02, .022, 80, 112, 1.02], [.055, .022, 89, 62, 1.02], [.09, .022, 95, 124, 1.02], [.125, .022, 99, 74, 1.02], [.16, .022, 103, 132, 1.02], [.2, .022, 105, 82, 1.02]], { fill: '#f4f7ea', stroke: t.c.line, width: .005 })(t), (t, stage) => { if (stage === 'rear') return; const q = t.frame(.16), o = E.along(t.at(.16), [q.u, .24]), L = [0, .3, .6, .85, 1].map(k => t.flat(E.along(o, [q.u, .3 * Math.sin(k * 2.5)], [q.f, .42 * k], [q.r, .03 * Math.sin(E.TAU * (t.wave - k * .3))]))), on = .5 + .5 * Math.sin(E.TAU * t.phase); t.g.lines('rod', [L], { stroke: t.c.line, width: .018 }); t.g.stamp('lamp', L[4], [1, 1], [[0, 0, .13, '#fff3a022'], [0, 0, .08, '#fff3a055'], [0, 0, .042, '#fffbe0']]); }, patches([[.44, 64, .03, 7], [.58, 90, .026, 7], [.5, 120, .028, 7], [.7, 70, .022, 7]], back)),
  },
  tetra: {
    top: [[0, .02], [.07, .09], [.22, .17], [.42, .2], [.7, .14], [.92, .065], [1, .055]], bottom: [[0, .03], [.08, .11], [.24, .2], [.45, .225], [.7, .15], [.92, .065], [1, .055]], side: [[0, .02], [.1, .06], [.38, .085], [.7, .055], [1, .018]],
    wave: { head: .014, tail: .11, length: 1.15, from: .1 }, tail: fork(.24, .17, .05, .6), dorsal: [{ points: [[.4, -.02], [.44, .16, 1], [.52, .1], [.56, -.02]], rays: 2 }], anal: [{ points: [[.56, -.02], [.6, .14, 1], [.72, .07], [.86, .03], [.87, -.01]], rays: 3 }], paired: [{ s: .28, ...pectoral(.13, .045, { angle: 112 }) }, { s: .44, ...pelvic(.1, .04) }], eye: { s: .115, angle: 74, r: .044 }, mouth: [[.004, 98], [.03, 108]],
    // the glass fish: its bones show through
    marks: (t, stage) => { t.g.lines(`spine${stage}`, [piece(t, stage, .16, 1, 6).map(s => t.flat(t.at(s)))], { stroke: t.c.second, width: .018 }); t.g.lines(`bones${stage}`, [.28, .36, .44, .52, .6, .68, .76, .84].filter(s => mine(t, stage, s)).flatMap(s => [1, -1].map(k => { const q = t.frame(s), h = (k > 0 ? t.top(s) : -t.bottom(s)) * .78, q2 = t.at(s + .035); return [t.flat(t.at(s)), t.flat(E.along(q2, [q.u, h]))]; })), { stroke: t.c.second, width: .01 }); },
    paint: (color, c) => ({ second: E.light(color, .75), skin: [[0, E.mix(color, '#dff3f2', .35)], [.5, E.mix(color, '#dff3f2', .6)], [1, E.mix(color, '#eefaf8', .8)]], fin: E.mix(color, '#e8f5f3', .35) }),
  },
  zebrafish: {
    top: [[0, .018], [.07, .07], [.22, .12], [.42, .135], [.7, .105], [.92, .06], [1, .05]], bottom: [[0, .024], [.08, .08], [.25, .13], [.46, .14], [.7, .1], [.92, .056], [1, .05]], side: [[0, .02], [.1, .06], [.38, .08], [.7, .055], [1, .018]],
    speed: 1.1, bar: 1.1, wave: { head: .014, tail: .11, length: 1.05, from: .1 }, tail: fork(.26, .16, .05, .6), dorsal: [{ points: [[.48, -.02], [.53, .12, 1], [.62, .09], [.66, -.02]], rays: 2 }], anal: [{ points: [[.56, -.02], [.62, .12], [.76, .1], [.82, -.01]], rays: 3 }], paired: [{ s: .26, ...pectoral(.14, .045, { angle: 112 }) }, { s: .44, ...pelvic(.1, .04) }], eye: { s: .1, angle: 74, r: .032 }, mouth: [[.004, 92], [.03, 104]],
    marks: stripes([[38, 7], [64, 7], [90, 7], [116, 7]], c => c.stripe), paint: (color, c) => ({ stripe: E.dark(color, .5), skin: [[0, E.light(color, .15)], [.5, E.light(color, .55)], [1, E.light(color, .8)]], fin: E.light(color, .35) }),
  },
  reef: {
    top: [[0, .02], [.07, .1], [.2, .19], [.42, .23], [.7, .165], [.9, .08], [1, .07]], bottom: [[0, .03], [.08, .11], [.22, .19], [.45, .225], [.7, .165], [.9, .08], [1, .07]], side: [[0, .025], [.1, .07], [.36, .11], [.7, .075], [1, .022]],
    wave: { head: .014, tail: .12, length: 1.15, from: .1 }, tail: fork(.26, .19, .07, .62), tailRays: [-.1, 0, .1].map(y => [[.02, y * .5], [.16, y * 1.2]]), dorsal: [{ points: [[.24, -.02], [.3, .1], [.46, .1], [.62, .085], [.76, .11], [.84, .04], [.84, -.02]], rays: 5 }], anal: [{ points: [[.56, -.02], [.62, .1], [.76, .1], [.84, .03], [.84, -.02]], rays: 3 }], paired: [{ s: .31, ...pectoral(.17, .07) }, { s: .35, ...pelvic(.14, .055) }], eye: { s: .125, angle: 70, r: .042 }, mouth: [[.006, 102], [.035, 116]], gill: [.24, 46, 145, .03],
    marks: stripes([[40, 4], [60, 4], [80, 4], [100, 4], [120, 4]], paleOf),
  },
});
// the cowfish: a boxfish with two horns
FISHES.cowfish = { ...FISHES.boxfish, loose: loose(.13, 60, 'horn', (t, id, sgn, on) => { const q = t.frame(.1), o = t.at(.13), up = t.top(.13) * .8, P = [[-.02, 0, -.02], [.06, .05, 0], [.17, .1, 0], [.06, .02, .03]].map(([x, y, z]) => t.flat(E.along(o, [q.f, x], [q.u, up + y], [q.r, sgn * (.09 + z)]))); t.g.shape(id, P, { on, corners: [0, 2], fill: '#f3ead2', stroke: t.c.line, width: .011, join: 'round' }); }) };
// a shark with its eyes at the ends of a hammer
FISHES.hammerhead = { ...FISHES.shark, top: [[0, .018], [.06, .03], [.1, .05], [.18, .09], [.34, .125], [.5, .115], [.75, .06], [.92, .032], [1, .034]], bottom: [[0, .016], [.06, .03], [.1, .045], [.18, .075], [.34, .105], [.5, .095], [.75, .05], [.92, .028], [1, .03]], side: [[0, .15], [.03, .185], [.06, .175], [.085, .08], [.12, .07], [.2, .1], [.36, .12], [.6, .085], [.9, .025], [1, .014]], camera: 20,
  dorsal: [{ points: [[.34, -.02], [.4, .14], [.45, .23, 1], [.46, .07], [.5, -.02]], flex: .2 }, { points: [[.78, -.01], [.81, .035, 1], [.83, -.01]] }], eye: { s: .035, angle: 86, r: .018, pupil: .75 }, mouth: [[.075, 150], [.1, 134], [.13, 124]], front: .5 };
// long ones are seen a little from above, so that the wave along their body shows
const EEL = { long: true, camera: 38, pivot: .45, speed: .8, beats: 1, bar: 1.5, wave: { head: .035, tail: .11, length: .62, from: 0 }, paired: [{ s: .17, ...pectoral(.05, .022) }] };
FISHES.eel = { ...EEL, top: [[0, .012], [.03, .032], [.09, .045], [.3, .045], [.7, .036], [.95, .016], [1, .01]], bottom: [[0, .016], [.03, .036], [.09, .046], [.3, .045], [.7, .034], [.95, .014], [1, .008]], side: [[0, .014], [.04, .034], [.1, .042], [.4, .036], [.8, .024], [1, .006]], tail: [[-.04, -.012], [.03, -.018], [.07, 0, 1], [.03, .018], [-.04, .012]], dorsal: [{ points: ribbon(.2, 1.03, .03), flex: .2 }], eye: { s: .05, angle: 62, r: .015 }, mouth: [[.002, 92], [.04, 102], [.07, 106]], marks: all(coat, barsOf([.14, .2, .26, .32, .38, .44, .5, .56, .62, .68, .74, .8, .86, .92], .02, second, { to: 140, slant: .03 })) };
FISHES.moray = { ...EEL, speed: .7, top: [[0, .014], [.03, .036], [.08, .058], [.14, .064], [.35, .058], [.7, .045], [.95, .02], [1, .012]], bottom: [[0, .02], [.03, .04], [.09, .052], [.3, .052], [.7, .04], [.95, .016], [1, .01]], side: [[0, .016], [.04, .036], [.1, .046], [.4, .042], [.8, .028], [1, .006]], tail: [[-.04, -.014], [.03, -.02], [.07, 0, 1], [.03, .02], [-.04, .014]], dorsal: [{ points: ribbon(.1, 1.03, .034), flex: .2 }], paired: [], eye: { s: .045, angle: 52, r: .014, iris: '#fff2c4' }, mouth: [[.0, 88], [.05, 104], [.095, 108]], marks: all(coat, patches([[.16, 40, .018, 20], [.24, 80, .018, 18], [.32, 36, .018, 20], [.4, 78, .018, 18], [.48, 38, .018, 20], [.56, 80, .016, 18], [.64, 40, .016, 20], [.72, 80, .014, 18], [.8, 42, .014, 20], [.88, 76, .012, 18]], second)) };

/** Boxes on the back: [s, level]. Three sides of each can be seen: the top, one long side and one end. */
function containers(t, list) {
  const w = .052, h = .088, d = .095, tones = ['#4fb7e8', '#f2a541', '#8fd16a', '#e8665c', '#b49be8', '#f4d35e'];
  const ahead = t.yaw(.4), side = Math.cos(ahead) >= 0 ? 1 : -1;
  list.forEach(([s, level], i) => {
    const q = t.frame(s), base = Math.max(...[-.05, 0, .05].map(e => t.top(s + e))) - .02 + level * (h + .006), p = E.along(t.at(s), [q.u, base]);
    const corner = (x, y, z) => t.flat(E.along(p, [q.f, x * w], [q.u, y * h], [q.r, z * d])), box = (id, P, fill) => t.g.shape(`${id}${i}`, P, { corners: [0, 1, 2, 3], fill, stroke: '#12303f', width: .009, join: 'round' });
    const tone = tones[i % tones.length];
    if (!t.fine) {                                 // on a small whale only the outline of the box, in one piece
      const P = [-1, 1].flatMap(x => [0, 1].flatMap(y => [-1, 1].map(z => corner(x, y, z)))), m = [0, 1].map(k => P.reduce((n, q) => n + q[k], 0) / 8);
      const far = a => P.reduce((best, q) => ((q[0] - m[0]) * Math.cos(a) + (q[1] - m[1]) * Math.sin(a) > (best[0] - m[0]) * Math.cos(a) + (best[1] - m[1]) * Math.sin(a) ? q : best));
      box('box', [-135, -45, 45, 135].map(a => far(E.rad(a))), tone);
      return;
    }
    box('end', [corner(1, 0, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, 0, 1)], E.dark(tone, .3));
    box('wall', [corner(-1, 0, side), corner(-1, 1, side), corner(1, 1, side), corner(1, 0, side)], tone);
    box('lid', [corner(-1, 1, -1), corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, -1)], E.light(tone, .35));
    if (t.fine) t.g.lines(`ribs${i}`, [-.5, 0, .5].map(x => [corner(x, .12, side), corner(x, .88, side)]), { stroke: E.dark(tone, .35), width: .007 });
  });
}

module.exports = { FISHES };
