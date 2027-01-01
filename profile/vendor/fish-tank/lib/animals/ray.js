// profile mod (new file): rays. Their wings are the body: a wave lifts and lowers them like a bird's, the tips a little later
// than the rest. In a turn the whole animal leans over and shows its back.
'use strict';

const E = require('./engine');
const { lerp, along, axes, place } = E;

/** @param {{front:number[][], back:number[][], flap:number, tail:number, horns:boolean, spots:boolean, camera:number}} spec
 *  tint: three colours from the raised to the lowered wing tip, for a wing that shimmers
 *  front, back: edge of a wing as [distance from the middle 0..1, forward] from the head to the tip and from the tip to the tail */
function ray(spec, color, { tint = null } = {}) {
  const cam = E.camera(spec.camera || 30), line = E.dark(color, .62), back = E.dark(color, .18), pale = E.light(color, .78), edge = list => E.table([...list].sort((p, q) => p[0] - q[0])), front = edge(spec.front), rear = edge(spec.back);
  return function pose(g, { phase, yaw, roll = 0, turning = false, spin = 0 }) {
    const A = axes(yaw(0), .04 * Math.sin(E.TAU * (phase + .1)), roll), lift = -.05 * Math.sin(E.TAU * phase), near = Math.cos(yaw(0)) > 0 ? 1 : -1;
    // height of the wing at z (0..1 from the middle): the tip follows later
    const flap = z => spec.flap * z ** 1.45 * Math.sin(E.TAU * (phase - .17 * z)) + .05 * z;
    const fold = z => z - .2 * Math.abs(flap(z)) * z;                                      // a raised wing reaches less far
    const hump = (x, z) => .085 * Math.exp(-((z / .16) ** 2)) * Math.max(0, 1 - ((x - .02) / .5) ** 2);
    const at = (x, z, sgn, top = true) => place([0, lift, 0], A, [x - .1 * Math.abs(flap(z)) * z, flap(z) + (top ? 1 : -.6) * hump(x, z), sgn * fold(z) * .78]);
    const flat = (x, z, sgn, top) => cam.flat(at(x, z, sgn, top));

    // tail: a whip that swings after the body
    const T = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return cam.flat(place([0, lift, 0], A, [-.4 - spec.tail * t, -.03 * t + .07 * t * Math.sin(E.TAU * (phase - .35 * t - .1)), lerp(.1, -.1, E.smooth(spin)) * t * Math.sin(E.TAU * (phase - .4 * t))])); });
    g.shape('tail', E.tube(T, t => lerp(.022, .005, t)).points, { fill: tint ? E.dark(tint[0], .15) : back, stroke: line, width: .01 });
    if (spec.fin) g.shape('fin', [[-.36, 0], [-.42, .09], [-.47, .07], [-.46, 0]].map(([x, y]) => cam.flat(place([0, lift + .05, 0], A, [x, y, 0]))), { corners: [0, 2, 3], fill: back, stroke: line, width: .01 });

    // each wing, with the thick beam in it that remains to be seen when it is looked at from its edge
    const wing = sgn => {
      const P = [...spec.front, ...spec.back.slice(1)].map(([z, x]) => flat(x, z, sgn)), tip = spec.front.length - 1, name = sgn > 0 ? 'r' : 'l';
      const fill = g.shade('wing', [0, -.4, 0, .4], tint ? [[.05, tint[0]], [.5, tint[1]], [.95, tint[2]]] : [[0, back], [.3, color], [.62, E.light(color, .16)], [1, back]]);
      g.shape(`beam${name}`, E.tube([.1, .32, .54, .76, .95].map(z => flat((front(z) + rear(z)) / 2, z, sgn)), t => lerp(.045, .009, t)).points, { fill, stroke: line, width: .012 });
      g.shape(`wing${name}`, P, { corners: [0, tip, P.length - 1], stroke: line, width: .014, join: 'round', fill });
      const ribs = [.3, .52, .74].map(z => [.72, .2, -.5].map(t => flat(lerp((front(z) + rear(z)) / 2, t > 0 ? front(z) : rear(z), Math.abs(t)), z, sgn)));
      if (g.fine) g.lines(`folds${name}`, ribs, { stroke: E.dark(color, .4), width: .01, opacity: .5 });
      if (spec.spots) g.dots(`spots${name}`, [[.12, .24], [-.06, .3], [-.2, .2], [.02, .46], [-.14, .5], [-.1, .68], [.08, .14], [-.3, .1]].map(([x, z]) => flat(x, z, sgn)), .018, { fill: pale });
    };
    // the thick middle with the head; horns or a snout in front; eyes on its sides
    const M = Array.from({ length: 9 }, (_, i) => lerp(spec.nose, -.44, i / 8)), W = x => .17 * Math.sqrt(Math.max(.02, 1 - ((x - .04) / (.5)) ** 2));
    const mesh = M.map(x => Array.from({ length: 12 }, (_, j) => { const a = j / 12 * E.TAU, w = W(x); return place([0, lift, 0], A, [x, Math.cos(a) * (.03 + .55 * w), Math.sin(a) * w]); }));
    const round = E.outline(cam, [mesh], g.fine ? 16 : 12);
    g.shape('edge', round, { fill: line, stroke: line, width: .026 });                     // (its outline, where the wings do not cover it)
    wing(-near); wing(near);
    const skin = g.shade('wing', [0, -.4, 0, .4], tint ? [[.05, tint[0]], [.5, tint[1]], [.95, tint[2]]] : [[0, back], [.3, color], [.62, E.light(color, .16)], [1, back]]);
    g.shape('middle', round, { fill: skin });
    // light on the ridge of its back, and the pale shoulders of a manta
    const top = (x, z) => cam.flat(place([0, lift, 0], A, [x, .034 + .5 * W(x) * Math.sqrt(Math.max(0, 1 - (z / W(x)) ** 2)), z]));
    g.shape('ridge', [...[.24, .1, -.08, -.28].map(x => top(x, .045)), top(-.38, 0), ...[-.28, -.08, .1, .24].map(x => top(x, -.045)), top(.29, 0)], { fill: '#ffffff', opacity: .2 });
    if (spec.shoulders) for (const sgn of [1, -1]) { const up = E.dot(E.cross(E.sub(at(0, .5, sgn), at(.1, .2, sgn)), E.sub(at(-.15, .2, sgn), at(.1, .2, sgn))), cam.toward) * sgn < 0; g.shape(`shoulder${sgn > 0 ? 'r' : 'l'}`, [[.17, .22], [.15, .36], [.08, .52], [.03, .4], [-.03, .28], [.06, .2]].map(([x, z]) => flat(x, z, sgn)), { corners: [2], on: up, fill: pale, opacity: .75 }); }
    if (spec.horns) for (const sgn of [1, -1]) g.shape(`horn${sgn > 0 ? 'r' : 'l'}`, E.tube([0, .5, 1].map(t => cam.flat(place([0, lift, 0], A, [spec.nose - .04 + .15 * t, -.01 - .05 * t, sgn * (.13 - .02 * t)]))), t => lerp(.03, .014, t)).points, { fill: tint ? E.dark(tint[1], .12) : E.dark(color, .08), stroke: line, width: .01 });
    for (const sgn of [1, -1]) {
      const p = place([0, lift, 0], A, [spec.nose - .08, .045, sgn * .125]), f = E.dot(E.unit(along([0, 0, 0], [A.r, sgn], [A.u, .5], [A.f, .3])), cam.toward);
      if (turning || f > .1) g.stamp(`eye${sgn > 0 ? 'r' : 'l'}`, cam.flat(p), [sgn * Math.min(1, Math.max(0, f) * 1.4), 1], [[0, 0, .03, line], [0, 0, .023, '#F8FAFC'], [.003, 0, .015, '#0B0F14'], [-.004, -.006, .006, '#ffffff']], { on: f > .1 });
    }
  };
}

const RAYS = {
  manta: { shoulders: true, nose: .32, flap: .42, tail: .55, horns: true, front: [[0, .34], [.18, .33], [.4, .2], [.7, .02], [1, -.2]], back: [[1, -.2], [.68, -.16], [.4, -.25], [.2, -.38], [0, -.44]] },
  eagleray: { nose: .46, flap: .44, tail: 1.05, spots: true, fin: true, front: [[0, .46], [.12, .36], [.3, .27], [.64, .1], [1, -.16]], back: [[1, -.16], [.66, -.13], [.4, -.2], [.2, -.33], [0, -.42]] },
  stingray: { nose: .44, flap: .13, tail: .95, front: [[0, .46], [.3, .38], [.62, .2], [.9, .03], [.97, -.08]], back: [[.97, -.08], [.85, -.24], [.55, -.38], [.25, -.44], [0, -.43]] },
};

module.exports = { ray, RAYS };
