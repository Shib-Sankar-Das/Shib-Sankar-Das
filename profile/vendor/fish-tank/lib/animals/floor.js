// profile mod (new file): the slow ones on the floor: starfish, sea urchin, scallop.
'use strict';

const E = require('./engine');
const { lerp, rad } = E;
const oval = (x, y, rx, ry) => Array.from({ length: 12 }, (_, i) => [x + rx * Math.cos(E.TAU * i / 12), y + ry * Math.sin(E.TAU * i / 12)]);

/** A starfish creeps on hundreds of small feet: one arm feels ahead with its tip raised, the others follow, each in its turn. */
function starfish(color, { arms = 5 } = {}) {
  const line = E.dark(color, .5), pale = E.light(color, .5), deep = E.dark(color, .28), flat = .56, thick = .075, N = 8;
  return function pose(g, { phase }) {
    // the middle line of each arm on the picture, with the way it points and its half width: an arm that lies across is seen flatter
    const rays = Array.from({ length: arms }, (_, i) => {
      const a0 = rad(-90 + 360 / arms * i), wave = E.TAU * (phase + i / arms), bend = .26 * Math.sin(wave), up = .065 * Math.max(0, Math.sin(wave + .6));
      const P = Array.from({ length: N }, (_, k) => { const s = k / (N - 1), a = a0 + bend * s * s, r = .04 + .44 * s; return { s, x: Math.cos(a) * r, y: Math.sin(a) * r * flat - up * s ** 3 - thick * .5, w: lerp(.13, .034, s ** .75) * lerp(flat + .08, 1, Math.abs(Math.sin(a))) }; });
      return P.map((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(N - 1, k + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { ...p, d: [(b.x - a.x) / l, (b.y - a.y) / l] }; });
    });
    const beside = (p, k) => [p.x - p.d[1] * p.w * k, p.y + p.d[0] * p.w * k];
    const pit = i => { const a = beside(rays[i][2], 1), b = beside(rays[(i + 1) % arms][2], -1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };     // where two arms meet
    const rim = rays.flatMap((P, i) => { const t = P[N - 1], tip = k => [t.x + t.d[0] * t.w * .8 - t.d[1] * t.w * k, t.y + t.d[1] * t.w * .8 + t.d[0] * t.w * k]; return [...P.slice(3).map(p => beside(p, -1)), tip(-.55), tip(.55), ...P.slice(3).map(p => beside(p, 1)).reverse(), pit(i)]; });
    g.shadow(rim.map(([x, y]) => [x * 1.05 + .025, y * 1.05 + thick + .035]));
    g.shape('shadow', rim.map(([x, y]) => [x, y + thick]), { fill: deep, stroke: line, width: .012 });           // its thickness
    g.shape('star', rim, { fill: g.shade('star', [0, -.34, 0, .3], [[0, E.light(color, .3)], [.5, color], [1, E.dark(color, .1)]]), stroke: line, width: .01 });
    g.lines('ridges', rays.map(P => P.map(p => [p.x, p.y - .012])), { stroke: pale, width: .018, opacity: .75 });
    g.dots('knobs', rays.flatMap(P => [-1, 1].flatMap(k => [2, 3, 4, 5].map(j => { const [x, y] = beside(P[j], k * .55); return [x, y - .008]; }))), .013, { fill: pale, opacity: .9 });
  };
}

/** An urchin walks on its spines: they sway round it like the needles of a compass. */
function urchin(color) {
  const line = E.dark(color, .55), deep = E.dark(color, .35);
  return function pose(g, { phase }) {
    const spines = Array.from({ length: 19 }, (_, i) => { const a = rad(-196 + 212 / 18 * i), w = .1 * Math.sin(E.TAU * (phase + i * .29)), l = i % 2 ? .5 : .42; return [[Math.cos(a) * .16, -.2 + Math.sin(a) * .15], [Math.cos(a + w) * l, Math.min(.0, -.2 + Math.sin(a + w) * l * .92)]]; });
    g.shadow(oval(0, .01, .36, .1));
    g.lines('spinesback', spines.filter((_, i) => i % 2 === 0), { stroke: deep, width: .03 });
    g.ovals('body', [[0, -.19, .25, .2]], { fill: g.shade('body', [0, -.4, 0, 0], [[0, E.light(color, .25)], [.6, color], [1, deep]]), stroke: line, width: .012 });
    g.lines('spinesfront', [...spines.filter((_, i) => i % 2), ...[[-.1, -.2], [.02, -.28], [.11, -.17], [0, -.12], [-.06, -.33], [.1, -.3]].map(([x, y], i) => [[x, y], [x * 2.1 + .03 * Math.sin(E.TAU * (phase + i * .21)), (y + .2) * 2 - .26]])], { stroke: E.light(color, .2), width: .024 });
  };
}

/** The hop of a scallop: [how far it has come (0 … 1), how high it is]. It claps, is thrown up and ahead, and sinks down again. */
const CLAP = .2, LAND = .74;
const hop = t => { const u = E.clamp((t - CLAP) / (LAND - CLAP)); return [u * (2 - u) * .55 + u * .45, .34 * Math.sin(Math.PI * u ** .72)]; };
/**
 * A scallop stands on its hinge and looks over the rim of its shell with two rows of blue eyes. It opens, claps shut, and the water it
 * presses out throws it ahead. m: {phase: 0..1 of a hop, step: how far a hop takes it} or {idle: 0..1 of a pause}
 */
function scallop(color, { pearl = false } = {}) {
  const line = E.dark(color, .52), pale = E.light(color, .55), cam = E.camera(26), N = 8;
  return function pose(g, { phase = 0, step = 0, idle = null }) {
    // how wide it is open (degrees): in a pause it breathes; before a hop it opens wide and snaps shut, and once more in the air
    const wide = idle !== null ? 40 + 8 * Math.sin(E.TAU * idle) : phase < .14 ? lerp(40, 66, E.smooth(phase / .14)) : phase < CLAP ? lerp(66, 7, E.smooth((phase - .14) / (CLAP - .14)))
      : phase < .36 ? lerp(7, 46, E.smooth((phase - CLAP) / (.36 - CLAP))) : phase < .44 ? lerp(46, 7, E.smooth((phase - .36) / .08)) : lerp(7, 40, E.smooth((phase - .44) / .5));
    const [far, high] = idle !== null ? [0, 0] : hop(phase), dx = idle !== null ? 0 : (far - phase) * step, lean = idle !== null ? 0 : .5 * high, time = idle === null ? phase * 2 : idle;
    // a point of a half: a 0..π round its rim, k 0 hinge … 1 rim. The front half leans to the viewer, the other one away
    const at = (a, k, front) => {
      const t = rad(front ? 8 + wide * .5 : 6 - wide * .5), x = Math.cos(a) * .5 * k * (1 - .1 * Math.sin(a)), r = (.13 * Math.min(1, k * 3) + Math.sin(a) ** .8 * .78 * k), dome = .13 * Math.sin(Math.PI * Math.min(1, k) ** .7) * Math.sin(a) ** .7 * (front ? 1 : -1);
      return cam.flat([x + lean * (r - .3) + dx, high + r * Math.cos(t) - dome * Math.sin(t) + .02 - lean * x, r * Math.sin(t) + dome * Math.cos(t)]);
    };
    const rim = (front, k = 1) => Array.from({ length: 2 * N + 1 }, (_, i) => at(Math.PI * (.03 + .94 * i / (2 * N)), k * (i % 2 ? 1 : .955), front));
    const shell = front => { const [x, y] = at(Math.PI / 2, 0, front), b = [[-.2, -.1], [-.17, .0], [0, .02], [.17, .0], [.2, -.1]].map(([u, v]) => [x + u, y + v + .035]); return { points: [...rim(front), ...b], corners: [0, 2 * N, 2 * N + 1, 2 * N + 2, 2 * N + 4, 2 * N + 5].filter(v => v < 2 * N + 6) }; };
    const A = shell(false), B = shell(true), small = 1 - .7 * high;           // (the higher it is, the smaller its shadow)
    g.shadow(oval(dx, .01, .36 * small, .11 * small));
    g.shape('back', A.points, { corners: A.corners, fill: E.dark(color, .25), stroke: line, width: .012, join: 'round' });
    // the soft body between the halves, its feelers and its eyes
    const open = wide > 16, edge = (front, k) => Array.from({ length: 9 }, (_, i) => at(Math.PI * (.09 + .82 * i / 8), k, front));
    g.shape('mantle', [...edge(false, .93), ...edge(true, .9).reverse()], { corners: [0, 8, 9, 17], fill: g.shade('mantle', [0, -1, 0, -.1], [[0, '#8a4a50'], [.5, '#4a2530'], [1, '#3a1f28']]) });
    if (pearl) { const p = at(Math.PI / 2, .93, false), q = at(Math.PI / 2, .9, true); g.stamp('pearl', [lerp(p[0], q[0], .62), lerp(p[1], q[1], .62)], [1, 1], [[0, 0, .085, '#d9d2e6'], [0, -.012, .07, '#f2eef8'], [0, -.036, .022, '#ffffff']]); }
    const back = edge(false, .9), near = edge(true, .97), sway = i => .014 * Math.sin(E.TAU * (time + i * .375));        // (even from left to right when it changes its way)
    g.lines('feelers', [...back.map(([x, y], i) => [[x, y], [x * 1 + sway(i), y + .07]]), ...near.map(([x, y], i) => [[x, y + .01], [x + sway(i + 4), y - .065]])], { on: open, stroke: '#f3d9c8', width: .011, opacity: .85 });
    g.dots('eyes', [...back.map(([x, y]) => [x, y + .022]), ...near.slice(1, -1).map(([x, y]) => [x, y - .012])], .017, { on: open, fill: '#62c4ff' });
    g.shape('front', B.points, { corners: B.corners, fill: g.shade('front', [0, -.9, 0, .05], [[0, E.light(color, .36)], [.55, color], [1, E.dark(color, .25)]]), stroke: line, width: .014, join: 'round' });
    g.lines('ribs', Array.from({ length: N }, (_, i) => { const a = Math.PI * (.03 + .94 * (i + .5) / N); return [.14, .5, .92].map(k => at(a, k, true)); }), { stroke: pale, width: .02, opacity: .65 });
    if (g.fine) g.lines('growth', [.5, .78].map(k => Array.from({ length: 9 }, (_, i) => at(Math.PI * (.06 + .88 * i / 8), k, true))), { stroke: line, width: .009, opacity: .4 });
  };
}

module.exports = { starfish, urchin, scallop };
