// profile mod (new file): the seahorse. It stands upright in the water, driven by the small fin on its back, which ripples many
// times a second, and steers with the two behind its cheeks. Its body is a chain of bony rings that ends in a curled tail.
'use strict';

const E = require('./engine');
const { rad, along, axes, place, outline, loft, tube } = E;

// middle line of trunk and tail from the neck down: [forward, up, half depth, half width]
const LINE = [[-.045, .36, .062, .05], [-.075, .27, .082, .068], [-.06, .17, .108, .085], [-.02, .07, .122, .092], [.0, -.03, .112, .084], [-.03, -.13, .082, .064], [-.065, -.23, .058, .048], [-.075, -.33, .045, .038], [-.045, -.42, .036, .031], [.025, -.475, .029, .025], [.1, -.46, .023, .02], [.13, -.395, .018, .016], [.09, -.35, .013, .012], [.05, -.38, .008, .008]];

function seahorse(color, { leafy = false, leaf = E.shift(color, -45) } = {}) {
  const cam = E.camera(12), line = E.dark(color, .58), deep = E.dark(color, .32), pale = E.light(color, .5);
  return function pose(g, { phase, wave = phase, yaw, turning = false }) {
    const y = yaw(0), A = axes(y), near = Math.cos(y) > 0 ? 1 : -1, sway = Math.sin(E.TAU * phase), fine = g.fine;
    const nod = .05 * Math.sin(E.TAU * (phase - .15)), at = ([a, b, c]) => place([0, .012 * sway, 0], A, [a, b, c]);
    // the tail curls and uncurls a little, and swings after the body in a turn
    const P = LINE.map(([x, h, d, w], i) => { const t = Math.max(0, (i - 4) / 9), a = .22 * t * Math.sin(E.TAU * (phase - .3 * t)); const dx = x + .03, dy = h + .13; return { v: i > 4 ? [-.03 + dx * Math.cos(a) - dy * Math.sin(a), -.13 + dx * Math.sin(a) + dy * Math.cos(a), 0] : [x, h, 0], d, w, s: i / 13 }; });
    const C = [0, 1, 2, 3].map(j => P.map(q => [q.v[0], q.v[1], q.d, q.w][j])), dense = E.spline(P.map((q, i) => [C[0][i], C[1][i], C[2][i], C[3][i], q.s]), fine ? 3 : 2);
    const trunk = dense.map((q, i) => {
      const B = axes(yaw(q[4] * 1.1)), a = dense[Math.max(0, i - 1)], b = dense[Math.min(dense.length - 1, i + 1)], t = E.unit([b[0] - a[0], b[1] - a[1]]), knob = 1 + (i % 2 ? .05 : -.05);
      return { p: along(place([0, .012 * sway, 0], B, [q[0], q[1], 0])), u: along([0, 0, 0], [B.f, t[1]], [B.u, -t[0]]), r: B.r, h: q[2] * knob, w: q[3] * knob, B };
    });
    const H = axes(y, -.1 + nod), neck = at([-.03, .42, 0]), hp = v => along(neck, [H.f, v[0]], [H.u, v[1]], [H.r, v[2]]);

    // the fin on its back: a ripple runs along its edge, from side to side (`wave`) and a little up and down
    const root = [.27, .2, .12, .03, -.05].map(h => { const i = trunk.reduce((m, q, j) => (Math.abs(dense[j][1] - h) < Math.abs(dense[m][1] - h) ? j : m), 0), q = trunk[i]; return [q, h]; });
    const rim = root.map(([q, h], i) => { const l = [.03, .12, .15, .13, .03][i], w = t => .05 * Math.sin(E.TAU * (3 * t - .28 * i)); return cam.flat(along(q.p, [q.u, q.h + l], [q.r, w(wave)], [q.B.u, .35 * w(phase)])); });
    const inner = root.map(([q]) => cam.flat(along(q.p, [q.u, q.h * .7])));
    g.shape('fin', [...inner, ...rim.slice().reverse()], { corners: [0, 4, 5, 9], fill: pale, stroke: line, width: .009, opacity: .88, join: 'round' });
    if (fine) g.lines('finrays', [1, 2, 3].map(i => [inner[i], rim[i]]), { stroke: line, width: .007, opacity: .6 });
    if (leafy) {
      const leafs = [[1, .2, 1], [4, .17, -1], [7, .2, 1], [10, .2, -1], [14, .2, 1], [18, .17, -1], [22, .15, 1]].filter(([i]) => i < trunk.length).map(([i, l, sd], k) => { const q = trunk[i], w = rad(26 * Math.sin(E.TAU * (phase - .1 * k))), d = along([0, 0, 0], [q.u, sd * Math.cos(w)], [A.u, Math.sin(w) + .25]), n = E.unit(E.cross(d, A.r)), o = along(q.p, [q.u, sd * q.h * .8]); return { points: [[0, 0], [.4, .2], [.75, .34], [1, .1], [.85, -.06], [1.1, -.3], [.6, -.24], [.3, -.1]].map(([x, v]) => cam.flat(along(o, [d, x * l], [n, v * l]))), corners: [0, 3, 5] }; });
      g.shapes('leaves', leafs, { fill: leaf, stroke: line, width: .009, join: 'round' });
    }
    // trunk and tail, with their rings
    g.shape('body', E.sweep(cam, trunk, { tip: true }).points, { corners: [0], fill: g.shade('body', [0, -.4, 0, .5], [[0, E.light(color, .18)], [.5, color], [1, deep]]), stroke: line, width: .012, join: 'round' });
    const belly = trunk.slice(1, fine ? 20 : 12), edge = k => belly.map(q => cam.flat(along(q.p, [q.u, -q.h * k])));
    g.shape('belly', [...edge(.92), ...edge(.35).reverse()], { corners: [0, belly.length - 1, belly.length, 2 * belly.length - 1], fill: pale, opacity: .45 });
    g.lines('rings', trunk.filter((_, i) => i > 1 && i < trunk.length - 3 && i % 2 === 0).map(q => { const k = .2 * (1 - Math.abs(Math.cos(y))); return [-.88, 0, .88].map(t => cam.flat(along(q.p, [q.u, q.h * t], [q.r, near * q.w * Math.sqrt(1 - t * t) * .9], [q.B.u, -.012 + k * 0]))); }), { stroke: deep, width: .013, opacity: .75 });
    // head: cheeks, a long tube of a snout, a little crown
    const crown = [[-.06, .09], [-.075, .165], [-.035, .135], [-.01, .18], [.012, .13], [.05, .14], [.035, .085]].map(([x, h]) => cam.flat(hp([x, h, 0])));
    g.shape('crown', crown, { corners: [0, 1, 2, 3, 4, 5, 6], fill: E.light(color, .1), stroke: line, width: .01, join: 'round' });
    const snout = [[.05, .015], [.14, -.015], [.225, -.045], [.255, -.056]].map(([x, h], i) => ({ p: hp([x, h, 0]), u: H.u, r: H.r, h: [.05, .027, .027, .036][i], w: [.05, .026, .026, .034][i] }));
    g.shape('snout', E.sweep(cam, snout, { tip: false }).points, { corners: [3, 4], fill: E.light(color, .08), stroke: line, width: .011, join: 'round' });
    const skull = loft(s => ({ p: hp([.095 - .2 * s, .02, 0]), ...H, top: table3(s, [[0, .03], [.3, .078], [.65, .085], [1, .05]]), bottom: table3(s, [[0, .03], [.4, .072], [1, .075]]), side: table3(s, [[0, .03], [.45, .07], [1, .05]]) }), 10, 14);
    const flick = rad(28 * Math.sin(E.TAU * 3 * phase)), a = rad(70), faces = sgn => E.dot(E.normal(skull, .42, sgn * a), cam.toward);
    const cheek = (sgn, where, on) => g.shape(`cheek${where}${sgn > 0 ? 'r' : 'l'}`, [[0, .03], [-.05, .05], [-.085, .01], [-.07, -.045], [0, -.03]].map(([x, h]) => cam.flat(hp([-.085 + x * Math.cos(flick), h, sgn * (.05 - x * Math.sin(flick + .5))]))), { on, corners: [0, 4], fill: pale, stroke: line, width: .008, opacity: .9 });
    for (const sgn of [1, -1]) if (turning || sgn !== near) cheek(sgn, 'back', faces(sgn) <= 0);       // behind the head while it looks away from us
    g.shape('head', outline(cam, [skull.mesh], 14), { fill: g.shade('head', [0, -.54, 0, -.34], [[0, E.light(color, .28)], [1, color]]), stroke: line, width: .011 });
    for (const sgn of [1, -1]) {
      if (!turning && sgn !== near) continue;
      const f = faces(sgn), p = cam.flat(E.skin(skull.at(.42), sgn * a));
      g.stamp(`eye${sgn > 0 ? 'r' : 'l'}`, p, [sgn * Math.min(1, Math.max(0, f) * 1.3), 1], [[0, 0, .036, line], [0, 0, .029, '#fff3c9'], [0, 0, .018, '#0B0F14'], [-.007, -.009, .007, '#ffffff']], { on: f > .1 });
      cheek(sgn, 'front', f > 0);
    }
  };
}
const tables = new Map();
const table3 = (s, rows) => { const key = rows.join(); if (!tables.has(key)) tables.set(key, E.table(rows)); return tables.get(key)(s); };

module.exports = { seahorse };
