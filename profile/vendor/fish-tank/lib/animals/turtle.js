// profile mod (new file): the sea turtle. It flies under water: its long front flippers beat like wings, down with force and
// slowly up again, twisting on the way, while the hind ones steer. In a turn it leans into the curve like a bird.
'use strict';

const E = require('./engine');
const { lerp, rad, table, along, axes, place, onSkin, outline, loft } = E;

const TOP = table([[0, .02], [.06, .09], [.2, .165], [.45, .205], [.7, .165], [.88, .085], [1, .012]]);
const LOW = table([[0, .015], [.1, .045], [.5, .07], [.9, .035], [1, .008]]);
const SIDE = table([[0, .06], [.05, .18], [.18, .31], [.38, .375], [.6, .33], [.82, .2], [.95, .08], [1, .02]]);
const WING = [[-.02, -.07], [.16, -.105], [.36, -.085], [.55, 0], [.66, .12, 1], [.47, .085], [.26, .075], [.1, .09], [-.02, .07]];
const PADDLE = [[0, -.05], [.12, -.085], [.24, -.06], [.27, .01], [.2, .07], [.08, .07], [0, .05]];

function turtle(color) {
  const cam = E.camera(24), c = {
    dark: E.dark(color, .5), line: E.dark(color, .66), skin: E.mix(E.light(color, .3), '#8fa37a', .35), skinDark: E.mix(E.dark(color, .35), '#54654a', .3), pale: E.mix(E.light(color, .7), '#f3e7bd', .6),
  };
  return function pose(g, { phase, yaw, roll = 0, turning = false }) {
    const fine = g.fine, y = yaw(0), down = Math.sin(E.TAU * phase), nod = .035 * Math.sin(E.TAU * (phase - .2));
    const A = axes(y, nod, roll), lift = .022 * Math.sin(E.TAU * (phase - .32)), at = v => place([0, lift, 0], A, v);
    const near = Math.cos(y) > 0 ? 1 : -1, flat = v => cam.flat(at(v));

    const flipper = (sgn, where) => {
      // the stroke: quick down, slow up; the front edge dips on the way down and rises on the way up
      const t = phase + .1 * Math.sin(E.TAU * phase), turnSide = turning ? 1 + sgn * near * .0 : 1;
      const limb = (root, shape, flap, sweep, twist, bend) => {
        const span = [-Math.sin(sweep) * Math.cos(flap), Math.sin(flap), sgn * Math.cos(sweep) * Math.cos(flap)], ahead = [Math.cos(sweep), 0, sgn * Math.sin(sweep)], n = E.unit(E.cross(ahead, span)).map(v => v * sgn);
        const edge = ahead.map((v, i) => v * Math.cos(twist) + n[i] * Math.sin(twist));
        return shape.map(([x, w]) => flat(along(root, [span, x], [edge, -w], [n, bend * x * x])));
      };
      const s = Math.sin(E.TAU * t) * turnSide;
      const front = limb([.3, -.01, sgn * .24], WING, rad(6 - 40 * s), rad(24 + 14 * Math.cos(E.TAU * (t + .05))), rad(-22 * Math.cos(E.TAU * (t - .02))), .32 * Math.cos(E.TAU * (t - .02)));
      const hind = limb([-.4, -.02, sgn * .13], PADDLE, rad(-8 - 9 * Math.sin(E.TAU * (phase - .25))), rad(62 + 8 * Math.sin(E.TAU * (phase + .1))), 0, 0);
      const fill = E.tone(sgn, y, c.skin, c.skinDark), side = sgn > 0 ? 'r' : 'l';
      // in a turn they pass from one side of the shell to the other: both places are drawn, one is shown. When it looks at us,
      // the long ones are before the shell and the hind ones behind it
      const facing = Math.abs(Math.cos(y)), style = { fill, stroke: c.line, width: .012, join: 'round' }, before = { hind: sgn === near && facing > .6, front: sgn === near || facing < .5 };
      if (turning || before.hind === (where === 'near')) g.shape(`hind${where}${side}`, hind, { ...style, on: before.hind === (where === 'near') });
      if (turning || before.front === (where === 'near')) g.shape(`wing${where}${side}`, front, { ...style, corners: [4], on: before.front === (where === 'near') });
    };
    const limbs = where => [-near, near].forEach(sgn => flipper(sgn, where));

    limbs('far');
    // shell
    const shell = loft(s => ({ p: at([.48 - .96 * s, 0, 0]), ...A, top: TOP(s), bottom: LOW(s), side: SIDE(s) }), 18, 20);
    const ring = a => shell.S.filter((_, i) => i % 2 === 0).map(s => [s, a]);
    const rim = [...ring(rad(93)), ...ring(rad(-93)).reverse()];
    g.shape('shell', outline(cam, [shell.mesh], fine ? 24 : 16), { fill: c.pale, stroke: c.line, width: .016 });
    g.shape('dome', outline(cam, [shell.sections.map(q => Array.from({ length: 13 }, (_, j) => E.skin(q, rad(-90 + 15 * j))))], fine ? 24 : 16, null, false),
      { fill: g.shade('dome', [0, -.3, 0, .2], [[0, E.light(color, .28)], [.45, color], [1, c.dark]]), stroke: c.line, width: .012 });
    // scutes: a row of six-sided plates along the back, and the plates beside it
    const S = [.1, .26, .42, .58, .74, .9], mid = S.map((s, i) => [s, i % 2 ? 40 : 24]), lines = [];
    for (const sgn of [1, -1]) {
      const zig = mid.map(([s, a]) => [s, sgn * rad(a)]);
      lines.push(zig, ...mid.filter((_, i) => i % 2).map(([s, a]) => [[s, sgn * rad(a)], [s + .03, sgn * rad(78)]]));
    }
    mid.filter((_, i) => i % 2 === 0).forEach(([s, a]) => lines.push([[s, -rad(a)], [s, rad(a)]]));
    g.lines('scutes', lines.map(l => onSkin(shell, cam, l)), { stroke: c.dark, width: .016, opacity: .85 });
    if (fine) g.lines('rim', [onSkin(shell, cam, ring(near * rad(74)))], { stroke: c.dark, width: .012, opacity: .7 });
    limbs('near');

    // head: it looks where it swims, and rises a little with every stroke
    const look = { f: E.unit(along([0, 0, 0], [A.f, 1], [A.u, .12 + .05 * down])), r: A.r }, H = { f: look.f, u: E.cross(A.r, look.f), r: A.r };
    const neck = [0, .33, .67, 1].map(t => ({ p: along(at([.4, .015, 0]), [H.f, .2 * t], [H.u, .012 * t]), u: H.u, r: H.r, h: lerp(.06, .05, t), w: lerp(.075, .055, t) }));
    g.shape('neck', E.sweep(cam, neck, { tip: false }).points, { fill: c.skin, stroke: c.line, width: .012 });
    const h0 = along(at([.56, .03, 0]), [H.u, .005]), head = loft(s => ({ p: along(h0, [H.f, .2 - .22 * s]), ...H, top: table([[0, .012], [.15, .05], [.45, .075], [.8, .066], [1, .035]])(s), bottom: table([[0, .025], [.15, .042], [.5, .05], [1, .03]])(s), side: table([[0, .014], [.2, .045], [.6, .066], [1, .035]])(s) }), 10, 14);
    g.shape('head', outline(cam, [head.mesh], fine ? 14 : 10), { fill: g.shade('head', [0, -.14, 0, .06], [[0, E.dark(c.skin, .25)], [.6, c.skin], [1, c.pale]]), stroke: c.line, width: .012 });
    [1, -1].forEach(sgn => {
      if (!turning && sgn !== near) return;
      const a = sgn * rad(72), f = E.clamp(E.dot(E.normal(head, .42, a), cam.toward));
      g.stamp(`eye${sgn > 0 ? 'r' : 'l'}`, cam.flat(E.skin(head.at(.42), a)), [sgn * Math.min(1, f * 1.3), 1], [[0, 0, .024, c.line], [0, 0, .018, '#14110c'], [-.006, -.007, .007, '#ffffff']], { on: f > .1 });
      if (fine) g.lines(`beak${sgn > 0 ? 'r' : 'l'}`, [onSkin(head, cam, [[.03, sgn * rad(112)], [.2, sgn * rad(104)], [.4, sgn * rad(108)]])], { on: E.dot(E.normal(head, .2, sgn * rad(106)), cam.toward) > 0, stroke: c.line, width: .012 });
    });
  };
}

module.exports = { turtle };
