// profile mod (new file): the animals with a hard shell and jointed legs: crab, lobster, shrimp, hermit crab.
//
// They walk on the floor. A foot that stands does not move: the body moves past it. Then it is lifted, swings ahead and is put
// down again, while the other legs carry. So a step has to be exactly as long as the way the animal goes in that time (`step`).
'use strict';

const E = require('./engine');
const { clamp, lerp, rad, smooth, table, along, axes, place, outline, loft, tube, joint } = E;

const STAND = 0.6;                 // the part of a step in which a foot stands on the floor
/** Where a foot is in its step: [ahead (+.5 … -.5), height (0 … 1)] */
function footstep(phase, stand = STAND) {
  const t = ((phase % 1) + 1) % 1;
  if (t < stand) return [.5 - t / stand, 0];
  const u = (t - stand) / (1 - stand);
  return [-.5 + smooth(u), Math.sin(Math.PI * u)];
}
/**
 * Turning on the spot: a foot stays where it stands until it is lifted and put down further round, `steps` times.
 * @param {(ahead:number, yaw:number)=>number[]} spot  where the foot belongs when the animal points to `yaw`
 * @param {(t:number)=>number} heading  the way the animal points at the time t (0..1)
 * @param {number} late  0..1: which legs lift first   @param {number[]} ends  [ahead at the start, ahead at the end]
 * @returns {number[]}  the foot, its height in [1] from 0 to 1
 */
function around(t, spot, heading, late, [first, last], steps = 3) {
  const air = .5 / steps, lift = Array.from({ length: steps }, (_, i) => (i + late * .48) / steps);
  let here = spot(first, heading(0));
  for (let i = 0; i < steps; i++) {
    if (t <= lift[i]) return here;
    const down = lift[i] + air, next = i === steps - 1 ? spot(last, heading(1)) : spot(0, heading((down + lift[i + 1]) / 2)), u = (t - lift[i]) / air;
    if (u < 1) { const k = smooth(u); return [lerp(here[0], next[0], k), Math.sin(Math.PI * u), lerp(here[2], next[2], k)]; }
    here = next;
  }
  return here;
}
/** A jointed leg from a to c: its knee is bent upward (in the plane of the leg and the vertical). l1, l2: lengths. */
function knee(a, c, l1, l2) {
  const d = [c[0] - a[0], 0, c[2] - a[2]], far = Math.hypot(d[0], d[2]) || 1e-6, [x, y] = joint([0, a[1]], [far, c[1]], l1, l2, 1);
  return [a[0] + d[0] / far * x, y, a[2] + d[2] / far * x];
}
/** An outline of a leg through its joints, thick at the root and pointed at the end. */
const limb = (cam, joints, widths) => {
  const P = joints.map(cam.flat), L = [], R = [];
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * widths[i], (b[0] - a[0]) / l * widths[i]];
    L.push([p[0] + n[0], p[1] + n[1]]); R.push([p[0] - n[0], p[1] - n[1]]);
  });
  const points = [...L, ...R.reverse()], n = P.length;
  return { points, corners: [0, n - 1, n, 2 * n - 1] };
};

/** An oval on the floor round a point `mid` ahead of the animal, `long` ahead and behind, `wide` to its sides: its shadow on the sand. */
const footprint = (cam, A, mid, long, wide) => Array.from({ length: 16 }, (_, i) => { const a = E.TAU * i / 16; return cam.flat(place([0, 0, 0], A, [mid + long * Math.cos(a), 0, wide * Math.sin(a)])); });

// ---------- crab ----------
/**
 * A crab looks at the viewer and runs sideways, so it never has to turn. Its big claws are open towards each other: C and Ɔ.
 * m: {phase: of the step, go: 1 walks, wave: 0..1 of a gesture with the claws, or 0}
 */
const CRAB_STEP = .36;
function crab(color, { claw = color, round = false } = {}) {
  const cam = E.camera(20), line = E.dark(color, .66), deep = E.dark(color, .4), pale = E.light(color, .55), clawDark = E.dark(claw, .35);
  return function pose(g, { phase, go = 1, wave = 0 }) {
    const fine = g.fine, bounce = go * .012 * (Math.cos(E.TAU * 2 * phase) - 1) + .008 * Math.sin(E.TAU * wave), B = [go * .01 * Math.sin(E.TAU * phase), .36 + bounce, 0];
    const at = (x, y, z) => [B[0] + x, B[1] + y, B[2] + z];
    g.shadow(footprint(cam, axes(0), 0, .78, .36));
    // four legs on each side, in two sets that take turns: while one set carries, the other one steps. (At phase 0 all feet are
    // down and the left ones mirror the right ones: here it can stop, or go back the other way, without a jolt)
    const legs = [];
    for (const sgn of [1, -1]) for (let i = 0; i < 4; i++) {
      const [ahead, high] = footstep(phase + .05 + (i % 2 ? .5 : 0) + (sgn > 0 ? 0 : .5)), reach = [.66, .78, .8, .68][i], z = [.2, .05, -.12, -.27][i];
      const foot = [sgn * reach + ahead * CRAB_STEP, .11 * high, z * 1.5], hip = at(sgn * [.3, .34, .33, .28][i], -.06, z * .6);
      const k = knee(hip, foot, [.3, .35, .35, .31][i], [.38, .45, .45, .4][i]), shin = along(k, [E.sub(foot, k), .52]);
      legs.push({ sgn, i, z, shape: limb(cam, [hip, k, along(shin, [[0, 1, 0], .015]), foot], [.032, .034, .024, .004]) });
    }
    const set = (list, id, fill) => g.shapes(id, list.map(l => l.shape), { fill, stroke: line, width: .012, join: 'round' });
    set(legs.filter(l => l.i >= 2), 'legsback', deep);
    set(legs.filter(l => l.i < 2), 'legsfront', E.dark(color, .18));

    // the carapace: wide, with teeth along its front edge
    const half = [[0, .2], [.13, .205], [.25, .19], [.3, .2], [.345, .165], [.4, .165], [.43, .125], [.5, .09], [.45, .03], [.36, -.08], [.22, -.15], [0, -.17]];
    const soft = [[0, .2], [.16, .2], [.3, .165], [.4, .1], [.44, .02], [.4, -.07], [.26, -.14], [0, -.165]], edge = round ? soft : half;
    const shell = [...edge, ...edge.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => cam.flat(at(x, y, y * .25)));
    g.shape('shell', shell, { corners: round ? [] : [2, 3, 4, 5, 6, 7].flatMap(i => [i, shell.length - i]).sort((a, b) => a - b), fill: g.shade('shell', [0, -.62, 0, -.2], [[0, E.light(color, .35)], [.45, color], [1, deep]]), stroke: line, width: .016, join: 'round' });
    if (fine) g.lines('groove', [[[-.11, .1], [-.05, .03], [-.07, -.05]], [[.11, .1], [.05, .03], [.07, -.05]], [[-.3, .09], [-.2, .02]], [[.3, .09], [.2, .02]]].map(l => l.map(([x, y]) => cam.flat(at(x, y, .1)))), { stroke: deep, width: .014, opacity: .7 });
    // the pale front with the parts of its mouth, which never rest
    const chew = .008 * Math.sin(E.TAU * (wave ? 3 * wave : phase));
    g.shape('mouth', [[-.15, -.07], [0, -.05], [.15, -.07], [.1, -.17], [0, -.19], [-.1, -.17]].map(([x, y]) => cam.flat(at(x, y, .2))), { fill: pale, stroke: line, width: .01 });
    g.lines('chew', [[[-.02 - chew, -.07], [-.035 - chew, -.16]], [[.02 + chew, -.07], [.035 + chew, -.16]]].map(l => l.map(([x, y]) => cam.flat(at(x, y, .21)))), { stroke: line, width: .012 });
    // eyes on stalks
    for (const sgn of [1, -1]) {
      const root = at(sgn * .095, .17, .08), sway = .016 * Math.sin(E.TAU * (wave + .25 * sgn)), tip = at(sgn * .125 + sway, .29 - .012 * Math.cos(E.TAU * 2 * (phase + wave)), .1), p = cam.flat(tip);
      g.lines(`stalk${sgn > 0 ? 'r' : 'l'}`, [[cam.flat(root), p]], { stroke: E.dark(color, .25), width: .04 });
      g.stamp(`eye${sgn > 0 ? 'r' : 'l'}`, p, [sgn, 1], [[0, 0, .043, '#0B0F14'], [-.013, -.015, .014, '#ffffff']]);
    }
    // the claws: an arm with an elbow, a palm and two fingers bent like a C; the upper one opens and snaps shut
    for (const sgn of [1, -1]) {
      const lift = wave ? .13 * Math.sin(Math.PI * wave) ** 2 * (sgn > 0 ? 1 : .4) : .012 * (Math.cos(E.TAU * 2 * phase + sgn) - Math.cos(1)), open = .28 + .75 * Math.max(0, Math.sin(E.TAU * (2 * wave + (sgn > 0 ? 0 : .25)))) * Math.sin(Math.PI * wave), name = sgn > 0 ? 'r' : 'l';
      const shoulder = at(sgn * .25, -.05, .2), elbow = at(sgn * .47, -.1 + .5 * lift, .3), wrist = at(sgn * .5, .0 + lift, .36);
      g.shape(`arm${name}`, tube([shoulder, elbow, wrist].map(cam.flat), [.05, .066, .058]).points, { fill: clawDark, stroke: line, width: .01 });
      const w = cam.flat(wrist), turn = sgn * rad(-4 - 26 * lift), C = Math.cos(turn) * 1.32, S = Math.sin(turn) * 1.32, put = ([x, y]) => { const X = -sgn * x; return [w[0] + X * C - y * S, w[1] + X * S + y * C]; };
      const hinge = [-.005, -.21], turned = a => ([x, y]) => { const c = Math.cos(a), s = Math.sin(a), u = x - hinge[0], v = y - hinge[1]; return [hinge[0] + u * c - v * s, hinge[1] + u * s + v * c]; };
      // x: towards the middle of the crab, y: down. The palm with the lower finger, then the upper finger
      const palm = [[-.045, .04], [-.12, -.045], [-.135, -.15], [-.08, -.24], [.005, -.25], [.022, -.2], [-.012, -.15], [-.003, -.095], [.055, -.075], [.125, -.095], [.185, -.15], [.175, -.065], [.1, .005], [.02, .045]];
      const finger = [[-.03, -.195], [-.045, -.25], [.025, -.3], [.115, -.29], [.185, -.225], [.2, -.165], [.13, -.21], [.06, -.222], [.01, -.19]].map(turned(-open * .5));
      g.shape(`finger${name}`, finger.map(put), { corners: [5], fill: clawDark, stroke: line, width: .01, join: 'round' });
      g.shape(`claw${name}`, palm.map(put), { corners: [10], fill: g.shade('claw', [0, -.78, 0, -.25], [[0, E.light(claw, .45)], [.55, claw], [1, clawDark]]), stroke: line, width: .011, join: 'round' });
    }
  };
}

// ---------- lobster and shrimp ----------
const LOBSTER_STEP = .15, SLOW = .76;          // three of its four feet on a side are always down, and at phase 0 all of them
/**
 * A lobster: a stiff front with the head, a tail of six rings and a fan. It walks ahead on eight thin legs, its heavy claws
 * held before it, and feels its way with two long antennae. To turn, it steps round on the spot.
 * m: {phase: of the step, yaw, turning, idle: 0..1 of a pause, spin: 0..1 of a turn, heading(t): where it points at a time of the turn}
 */
function lobster(color, { claws = true, slim = 1 } = {}) {
  // what differs between right and left changes sides during a turn, as after it the animal is drawn as its own mirror image
  const swap = (sgn, a, b, spin) => lerp(sgn > 0 ? a : b, sgn > 0 ? b : a, smooth(spin));
  const cam = E.camera(20), line = E.dark(color, .66), deep = E.dark(color, .38), under = E.mix(E.light(color, .45), '#ffd9b0', .4);
  const TOP = table([[0, .012], [.08, .03], [.16, .07], [.32, .1], [.47, .092], [.52, .082], [.7, .078], [.9, .05], [1, .03]]), LOW = table([[0, .012], [.1, .03], [.25, .07], [.45, .07], [.6, .05], [.9, .032], [1, .02]]);
  const SIDE = table([[0, .008], [.08, .03], [.2, .068], [.4, .08], [.52, .07], [.75, .066], [.92, .05], [1, .04]]);
  return function pose(g, { phase, yaw, turning = false, idle = 0, spin = 0, heading }) {
    const y = yaw(0), A = axes(y), fine = g.fine, near = Math.cos(y) > 0 ? 1 : -1, rest = Math.sin(E.TAU * idle), O = [0, .18 + .006 * (Math.cos(E.TAU * 2 * phase) - 1) + .006 * rest, 0], at = v => place(O, A, v), flat = v => cam.flat(at(v));
    const name = sgn => (sgn > 0 ? 'r' : 'l');
    // the tail hangs down a little at its end, and follows the front round the turn
    const late = s => yaw(s) , frame = s => { const B = axes(late(s), s > .5 ? .5 * (s - .5) : 0); return B; };
    const N = 20, D = 1 / N, P = [[0, 0, 0]];
    for (let i = 0; i < N; i++) P.push(along(P[i], [frame((i + .5) * D).f, -D]));
    const mid = P[8], sp = s => { const k = clamp(s / D, 0, N - 1e-6), i = Math.floor(k); return E.add(O, E.sub(P[i].map((v, j) => lerp(v, P[i + 1][j], k - i)), mid)); };
    const body = loft(s => ({ p: sp(s), ...frame(s), top: TOP(s) * slim, bottom: LOW(s) * slim, side: SIDE(s) * slim }), 20, 14);
    // its shadow: as wide as the claws and the legs reach, narrow under the tail, and bent like it
    const edge = sgn => [...[[.7, .12], [.5, .2], [.25, .26], [0, .25]].map(([l, w]) => place([0, 0, 0], A, [l, 0, sgn * w])), ...[[.68, .11], [.86, .08], [1, .11]].map(([s, w]) => { const p = along(sp(s), [frame(s).r, sgn * w]); return [p[0], 0, p[2]]; })];
    g.shadow([...edge(1), ...edge(-1).reverse()].map(cam.flat));

    // legs: four on each side; a wave of steps runs from the hind ones to the front
    const legs = [1, -1].flatMap(sgn => [0, 1, 2, 3].map(i => {
      const time = .25 * i + (sgn > 0 ? 0 : .5), [ahead, high] = footstep(phase + time, SLOW), hx = [.16, .1, .04, -.02][i], spread = [.24, .3, .3, .25][i], reach = [.17, .07, -.07, -.2][i];
      const spot = (k, angle) => place([0, 0, 0], axes(angle), [hx + reach + k * LOBSTER_STEP, 0, sgn * spread]);
      const q = turning ? around(spin, spot, heading, (time * 2) % 1, [ahead, footstep(time + .5, SLOW)[0]]) : spot(ahead, y);
      const hip = at([hx, -.03, sgn * .055]), foot = [q[0], .05 * (turning ? q[1] : high), q[2]], k = knee(hip, foot, .2, .22);
      return { sgn, shape: limb(cam, [hip, k, foot], [.013, .014, .003]) };
    }));
    // in a turn claws and legs pass from one side to the other: both places are drawn, one is shown. Seen from ahead, the claws are before the head
    const facing = Math.abs(Math.cos(y)), inFront = (sgn, k) => sgn === near || facing < k;
    const legSet = (sgn, where) => g.shapes(`legs${where}${name(sgn)}`, legs.filter(l => l.sgn === sgn).map(l => l.shape), { on: inFront(sgn, 0) === (where === 'near'), fill: E.tone(sgn, y, E.dark(color, .15), deep), stroke: line, width: .008, join: 'round' });
    const claw = (sgn, where) => {
      const swing = .02 * Math.sin(E.TAU * (phase + (sgn > 0 ? 0 : .5))), up = .02 + .06 * Math.max(0, Math.sin(Math.PI * idle)) ** 2 * (sgn > 0 ? 1 : .2), open = .5 + .5 * Math.sin(E.TAU * 2 * idle) * Math.sin(Math.PI * idle);
      const shoulder = at([.2, -.02, sgn * .07]), elbow = at([.33 + swing, -.06 + up, sgn * .17]), wrist = at([.42 + swing, -.04 + up, sgn * .17]);
      const on = inFront(sgn, .5) === (where === 'near');
      g.shape(`arm${where}${name(sgn)}`, tube([shoulder, elbow, wrist].map(cam.flat), [.022, .032, .03]).points, { on, fill: E.tone(sgn, y, E.dark(color, .15), deep), stroke: line, width: .008 });
      const dir = E.unit(along([0, 0, 0], [A.f, 1], [A.r, -sgn * .12], [A.u, .1 + up])), sideways = E.unit(E.cross(dir, A.u)), upward = E.cross(sideways, dir), big = swap(sgn, 1, .86, spin);
      const pincer = (h, w, l, lift, tilt) => { const d = E.unit(along([0, 0, 0], [dir, Math.cos(tilt)], [upward, Math.sin(tilt)])), v = E.unit(E.cross(sideways, d)); return loft(s => ({ p: along(wrist, [upward, lift], [d, l[0] + (l[1] - l[0]) * s]), f: d, u: upward, r: sideways, top: h(s) * big, bottom: h(s) * big, side: w(s) * big }), 10, 12); };
      const fill = g.shade('claw', [0, -.3, 0, .16], [[0, E.light(color, .28)], [.55, color], [1, E.dark(color, .25)]]);
      const thumb = pincer(table([[0, .02], [.3, .03], [1, .006]]), table([[0, .02], [1, .006]]), [.15, .34 * big], .045, .12 + open * .5), palm = pincer(table([[0, .022], [.2, .062], [.5, .068], [.75, .036], [1, .006]]), table([[0, .02], [.3, .045], [.6, .04], [1, .008]]), [0, .35 * big], 0, -.05);
      g.shape(`thumb${where}${name(sgn)}`, outline(cam, [thumb.mesh], 10), { on, fill: E.tone(sgn, y, E.dark(color, .2), deep), stroke: line, width: .009 });
      g.shape(`claw${where}${name(sgn)}`, outline(cam, [palm.mesh], fine ? 16 : 12), { on, fill, stroke: line, width: .01 });
    };
    const both = where => [-near, near].forEach(sgn => { if (turning || (sgn === near) === (where === 'near')) { if (claws) claw(sgn, where); legSet(sgn, where); } });
    // tail fan: five flat lobes
    const Z = frame(1), root = sp(.97), lobes = [-52, 52, -27, 27, 0].map(a => {
      const d = E.unit(along([0, 0, 0], [Z.f, -Math.cos(rad(a))], [Z.r, Math.sin(rad(a))], [Z.u, -.12])), q = E.unit(E.cross(d, Z.u)), l = a === 0 ? .17 : .18;
      return { points: [[0, -.012], [.5, -.04], [.9, -.036], [1, 0], [.9, .036], [.5, .04], [0, .012]].map(([x, w]) => cam.flat(along(root, [d, x * l], [q, w]))), corners: [0, 6] };
    });
    g.shapes('fan', lobes, { fill: E.dark(color, .12), stroke: line, width: .009, join: 'round' });
    both('far');
    g.shape('body', outline(cam, [body.mesh], fine ? 24 : 16), { fill: g.shade('shell', [0, -.34, 0, -.1], [[0, E.light(color, .32)], [.35, color], [.8, deep], [1, under]]), stroke: line, width: .012 });
    // the rings of the tail, the groove behind the head
    const arc = (s, a0, a1, bow) => E.onSkin(body, cam, [0, .25, .5, .75, 1].map(t => [s + bow * Math.sin(Math.PI * t), near * rad(lerp(a0, a1, t))]));
    g.lines('rings', [...[.5, .58, .66, .74, .82, .9].map(s => arc(s, -40, 118, .012)), arc(.27, -30, 110, -.05)], { stroke: E.dark(color, .5), width: .011, opacity: .8 });
    // eyes and antennae
    for (const sgn of [-near, near]) {
      const p = flat([.34, .055, sgn * .035]);
      g.stamp(`eye${name(sgn)}`, p, [sgn, 1], [[0, 0, .02, '#0B0F14'], [-.006, -.007, .006, '#ffffff']]);
    }
    const feel = sgn => Array.from({ length: 9 }, (_, i) => { const t = i / 8, b = .1 * Math.sin(E.TAU * (phase + idle + spin + swap(sgn, 0, .4, spin) - .3 * t)) * t; return flat([.37 + .28 * t - .66 * t * t, .02 + .52 * t - .12 * t * t + b * .5, sgn * (.03 + (.22 + b) * t)]); });
    g.lines('antennae', [feel(1), feel(-1)], { stroke: E.light(color, .15), width: .011 });
    g.lines('antennules', [1, -1].map(sgn => [flat([.37, .03, sgn * .02]), flat([.43, .08 + .01 * rest, sgn * .03]), flat([.49, .1 + .02 * Math.sin(E.TAU * (phase + idle * 2 + spin * 2)), sgn * .05])]), { stroke: E.light(color, .15), width: .008 });
    both('near');
  };
}

// ---------- hermit crab ----------
const HERMIT_STEP = .2;
/**
 * A hermit crab lives in whatever it finds, and drags it along: here a cup of coffee. It reaches ahead with its pointed legs,
 * then pulls its house after it. m: as for the lobster. house: 'cup' or 'shell' (of a sea snail)
 */
function hermit(color, { house = 'shell', cup = house === 'cup' ? '#f4efe6' : E.mix('#e9d3ad', color, .12), stripe = house === 'cup' ? '#5382A1' : E.mix('#a8623a', color, .35), steam = '#F0593E', drink = '#4b2b16' } = {}) {
  const cam = E.camera(19), line = E.dark(color, .66), deep = E.dark(color, .38), cupLine = E.dark(cup, .55);
  const swap = (sgn, a, b, spin) => lerp(sgn > 0 ? a : b, sgn > 0 ? b : a, smooth(spin));
  const CUP = table([[0, .19], [.05, .215], [.2, .265], [.5, .325], [.85, .355], [1, .36]]), SNAIL = table([[0, .1], [.06, .24], [.2, .325], [.33, .3], [.385, .245], [.5, .255], [.585, .225], [.625, .18], [.7, .185], [.76, .16], [.795, .115], [.86, .112], [.91, .07], [1, .008]]);
  const HEAD = [table([[0, .012], [.08, .06], [.3, .1], [.65, .105], [1, .05]]), table([[0, .012], [.1, .05], [.5, .075], [1, .04]]), table([[0, .02], [.12, .09], [.45, .14], [1, .12]])];
  return function pose(g, { phase, yaw, turning = false, idle = 0, spin = 0, heading }) {
    const y = yaw(0), A = axes(y), fine = g.fine, near = Math.cos(y) > 0 ? 1 : -1, name = sgn => (sgn > 0 ? 'r' : 'l');
    const pull = Math.sin(E.TAU * 2 * phase), O = [0, 0, 0], at = v => place(O, A, v), flat = v => cam.flat(at(v));
    g.shadow(footprint(cam, A, .16, .66, .42));
    // ---- the cup, leaning back on the crab, rocking with every pull
    const lean = rad(13 + 2.4 * pull + 1.2 * Math.sin(E.TAU * idle)), axis = E.unit(along([0, 0, 0], [A.u, Math.cos(lean)], [A.f, -Math.sin(lean)])), ahead = E.unit(E.cross(axis, A.r)), foot = at([-.1, .17 + .008 * pull, 0]);
    const R = CUP, H = .6;
    const wall = loft(s => ({ p: along(foot, [axis, H * s]), f: axis, u: ahead, r: A.r, top: R(s), bottom: R(s), side: R(s) }), 12, 24);
    const ring = (s, k = 1, n = 16) => Array.from({ length: n }, (_, i) => cam.flat(E.skin(wall.at(s), i / n * E.TAU, k)));
    const handle = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = Math.PI * t; return along(foot, [axis, H * (.84 - .6 * t)], [ahead, -(R(.84 - .6 * t) - .02) - .2 * Math.sin(a) ** .8]); });
    // ---- the crab: legs, claws, head under the front of the cup
    const head = loft(s => ({ p: at([lerp(.47, .04, s), .17 + .01 * pull - .03 * s * s, 0]), ...A, top: HEAD[0](s), bottom: HEAD[1](s), side: HEAD[2](s) }), 10, 14);
    const legs = [1, -1].flatMap(sgn => [0, 1].map(i => {
      const time = (i ? .5 : 0) + (sgn > 0 ? 0 : .5), [forward, high] = footstep(phase + time), x = [.6, .06][i], spread = [.33, .42][i], spot = (k, angle) => place(O, axes(angle), [x + k * HERMIT_STEP, 0, sgn * spread]);
      const hip = at([.27 - .09 * i, .13, sgn * .11]), q = turning ? around(spin, spot, heading, time % 1, [forward, footstep(time + .5)[0]], 4) : spot(forward, y), toe = [q[0], .07 * (turning ? q[1] : high), q[2]], k = knee(hip, toe, [.26, .2][i], [.3, .27][i]);
      return { sgn, shape: limb(cam, [hip, k, along(k, [E.sub(toe, k), .5], [[0, 1, 0], .012]), toe], [.026, .032, .024, .004]) };
    }));
    const facing = Math.abs(Math.cos(y)), inFront = (sgn, k) => sgn === near || facing < k;
    const legSet = (sgn, where) => g.shapes(`legs${where}${name(sgn)}`, legs.filter(l => l.sgn === sgn).map(l => l.shape), { on: inFront(sgn, .5) === (where === 'near'), fill: E.tone(sgn, y, E.dark(color, .1), deep), stroke: line, width: .01, join: 'round' });
    const claw = (sgn, where) => {                                  // the right one is the big one: it shuts the door
      const big = swap(sgn, 1, .68, spin), raise = .1 * Math.sin(Math.PI * idle) ** 2 * (sgn > 0 ? .7 : 1.3) + .012 * pull, open = .42 + .45 * Math.sin(E.TAU * 2 * idle) * Math.sin(Math.PI * idle);
      const shoulder = at([.36, .14, sgn * .08]), elbow = at([.46, .1 + .5 * raise, sgn * .17]), wrist = at([.54, .12 + raise, sgn * .15]);
      const on = inFront(sgn, .5) === (where === 'near');
      g.shape(`arm${where}${name(sgn)}`, tube([shoulder, elbow, wrist].map(cam.flat), [.03, .03 + .012 * big, .022 + .014 * big]).points, { on, fill: E.tone(sgn, y, E.dark(color, .18), deep), stroke: line, width: .01 });
      const dir = E.unit(along([0, 0, 0], [A.f, 1], [A.r, -sgn * .2], [A.u, -.06 + 2 * raise])), sideways = E.unit(E.cross(dir, A.u)), upward = E.cross(sideways, dir);
      const pincer = (h, w, l, lift, tilt) => { const d = E.unit(along([0, 0, 0], [dir, Math.cos(tilt)], [upward, Math.sin(tilt)])); return loft(s => ({ p: along(wrist, [upward, lift], [d, l[0] + (l[1] - l[0]) * s]), f: d, u: upward, r: sideways, top: h(s) * big, bottom: h(s) * big, side: w(s) * big }), 8, 12); };
      g.shape(`thumb${where}${name(sgn)}`, outline(cam, [pincer(table([[0, .025], [.3, .04], [1, .007]]), table([[0, .03], [1, .01]]), [.13 * big, .33 * big], .055 * big, .14 + open * .55).mesh], 10), { on, fill: E.tone(sgn, y, E.dark(color, .25), deep), stroke: line, width: .01 });
      g.shape(`claw${where}${name(sgn)}`, outline(cam, [pincer(table([[0, .03], [.22, .082], [.5, .084], [.74, .042], [1, .007]]), table([[0, .03], [.35, .065], [1, .012]]), [-.02, .35 * big], 0, -.07).mesh], fine ? 16 : 12), { on, fill: g.shade('claw', [0, -.28, 0, .16], [[0, E.light(color, .34)], [.55, E.light(color, .06)], [1, E.dark(color, .25)]]), stroke: line, width: .011 });
    };

    // far side first; the cup stands between the two
    for (const sgn of turning ? [-near, near] : [-near]) { claw(sgn, 'far'); legSet(sgn, 'far'); }
    if (house === 'shell') {                                       // a turban shell: whorl upon whorl, each smaller than the one before
      const back = rad(118 + 2.4 * pull + 1.2 * Math.sin(E.TAU * idle)), spire = E.unit(along([0, 0, 0], [A.f, Math.cos(back)], [A.u, Math.sin(back)])), up = E.unit(E.cross(spire, A.r)), base = at([.06, .2 + .008 * pull, 0]);
      const snail = loft(s => ({ p: along(base, [spire, .86 * s]), f: spire, u: up, r: A.r, top: SNAIL(s), bottom: SNAIL(s), side: SNAIL(s) }), 24, 20);
      const arc = (s, rise) => { const v = E.seen(snail, cam, s), [p, q] = v && v[0] > -1e9 ? v : [0, Math.PI], lift = lerp(rise, -rise, smooth(spin)); return Array.from({ length: 7 }, (_, i) => cam.flat(E.skin(snail.at(clamp(s + lift * (i / 6 - .5) + .03 * Math.sin(Math.PI * i / 6))), lerp(p, q, i / 6), .985))); };
      g.shape('snail', outline(cam, [snail.mesh], fine ? 30 : 20, null, true, [snail.at(1).p]), { fill: g.shade('cup', [0, -.9, 0, -.1], [[0, E.light(cup, .35)], [.5, cup], [1, E.dark(cup, .3)]]), stroke: cupLine, width: .014, join: 'round' });
      g.lines('bands', [.17, .3, .48, .69, .85].map(s => arc(s, .03)), { stroke: stripe, width: .035, opacity: .75, cap: 'butt' });
      g.lines('whorls', [.385, .625, .795, .91].map(s => arc(s, .05)), { stroke: cupLine, width: .013 });
      const mouth = loft(s => ({ p: at([.12 + .1 * s, .19, 0]), ...A, top: .2 - .03 * s, bottom: .17 - .02 * s, side: .2 - .02 * s }), 3, 16);
      g.shape('mouth', outline(cam, [mouth.mesh], 14), { fill: E.dark(cup, .12), stroke: cupLine, width: .012 });
    }
    if (house === 'cup') {
    g.lines('handleline', [handle.map(cam.flat)], { stroke: cupLine, width: .085 });
    g.lines('handle', [handle.map(cam.flat)], { stroke: E.dark(cup, .08), width: .06 });
    g.shape('cup', outline(cam, [wall.mesh], fine ? 22 : 16), { fill: g.shade('cup', [-.46, 0, .46, 0], [[0, E.dark(cup, .3)], [.25, cup], [.5, E.light(cup, .5)], [.75, cup], [1, E.dark(cup, .3)]]), stroke: cupLine, width: .013 });
    const front = s => { const a = E.seen(wall, cam, s), [p, q] = a && a[0] > -1e9 ? a : [0, Math.PI]; return Array.from({ length: 9 }, (_, i) => cam.flat(E.skin(wall.at(s), lerp(p, q, i / 8)))); };
    g.lines('stripes', [front(.3), front(.42)], { stroke: stripe, width: .03, cap: 'butt' });
    g.shape('rim', ring(1), { fill: E.dark(cup, .1), stroke: cupLine, width: .012 });
    g.shape('coffee', ring(.97, .88), { fill: drink });
    // steam, as in the Java logo: it rises, curls and fades
    const top = along(foot, [axis, H]), wisp = (dx, l, late) => Array.from({ length: 9 }, (_, i) => { const t = i / 8, w = .055 * (.35 + t) * Math.sin(E.TAU * (.95 * t - phase - idle * 2 - spin * 2 - late)); const p = cam.flat(top); return [p[0] + dx * (1 + .25 * t) + w, p[1] - .03 - l * t]; });
    const mist = g.shade('steam', [0, -1.35, 0, -.8], [[0, steam, 0], [.45, steam, .75], [1, steam, .95]]);
    const drift = k => lerp([0, .33, .6][k], [1.1, .83, 1.5][k], smooth(spin));      // (its own mirror image at the end of a turn)
    g.lines('steam', [wisp(-.13, .36, drift(0)), wisp(.0, .5, drift(1)), wisp(.13, .36, drift(2))], { stroke: mist, width: .045, ghost: true });
    }

    g.shape('head', outline(cam, [head.mesh], 14), { fill: g.shade('head', [0, -.32, 0, -.05], [[0, E.light(color, .25)], [.6, color], [1, deep]]), stroke: line, width: .011 });
    for (const sgn of [-near, near]) {
      const p0 = flat([.4, .23, sgn * .04]), p = flat([.47, .35 + .012 * Math.sin(E.TAU * (idle * 2 + phase + spin + .25)), sgn * .065]);
      g.lines(`stalk${name(sgn)}`, [[p0, p]], { stroke: E.light(color, .3), width: .034 });
      g.stamp(`eye${name(sgn)}`, p, [sgn, 1], [[0, 0, .034, '#0B0F14'], [-.01, -.012, .011, '#ffffff']]);
    }
    const feel = sgn => Array.from({ length: 7 }, (_, i) => { const t = i / 6, b = .06 * Math.sin(E.TAU * (phase + 2 * idle + spin + swap(sgn, 0, .4, spin) - .3 * t)) * t; return flat([.43 + .5 * t, .2 + .3 * t - .22 * t * t + b, sgn * (.05 + .17 * t)]); });
    g.lines('antennae', [feel(1), feel(-1)], { stroke: E.light(color, .2), width: .012 });
    for (const sgn of turning ? [-near, near] : [near]) { legSet(sgn, 'near'); claw(sgn, 'near'); }
  };
}

// ---------- shrimp ----------
// middle line of its body from the head to the tail: [forward, up, half height, half width]
const ARCH = [[.34, .01, .018, .014], [.27, .025, .056, .042], [.15, .04, .084, .06], [.03, .045, .09, .065], [-.1, .05, .086, .06], [-.22, .035, .076, .053], [-.33, -.005, .063, .045], [-.415, -.07, .05, .036], [-.47, -.15, .037, .028], [-.49, -.225, .026, .02]];
/**
 * A shrimp swims with the five pairs of paddles under its tail, which beat one after the other like the oars of a galley. Its
 * walking legs are folded, its feelers stream back over its body.
 * m: {phase: two strokes of the paddles, wave, spin, yaw, turning}
 */
function shrimp(color, { second = E.light(color, .55) } = {}) {
  const cam = E.camera(15), line = E.dark(color, .6), deep = E.dark(color, .3), pale = E.light(color, .55), T = [0, 1, 2, 3].map(k => table(ARCH.map((q, i) => [i / 9, q[k]])));
  return function pose(g, { phase, wave = phase, yaw, turning = false, spin = 0 }) {
    const fine = g.fine, flex = .05 * Math.sin(E.TAU * phase), y = yaw(0), A = axes(y), near = Math.cos(y) > 0 ? 1 : -1, N = fine ? 18 : 12, lift = .012 * Math.sin(E.TAU * (phase - .2));
    // the body bends in a turn, and its tail moves up and down a little with the strokes
    const Q = Array.from({ length: N + 1 }, (_, i) => { const s = i / N, k = Math.max(0, s - .45); return { s, x: T[0](s), y: T[1](s) + flex * k * 1.6, h: T[2](s), w: T[3](s), B: axes(yaw(s)) }; });
    const P = [[0, 0, 0]]; for (let i = 0; i < N; i++) P.push(along(P[i], [Q[i].B.f, Q[i + 1].x - Q[i].x], [[0, 1, 0], Q[i + 1].y - Q[i].y]));
    const at = s => { const k = clamp(s * N, 0, N - 1e-6), i = Math.floor(k), t = k - i; return P[i].map((v, j) => lerp(v, P[i + 1][j], t)); }, mid = at(.38), put = (s, [a, b, c]) => { const q = Q[Math.round(clamp(s) * N)]; return along(E.sub(at(s), mid), [[0, 1, 0], lift + b], [q.B.f, a], [q.B.r, c]); };
    const flat = (s, v) => cam.flat(put(s, v)), trunk = Q.map((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(N, i + 1)], t = E.unit([b.x - a.x, b.y - a.y, 0]); return { p: put(q.s, [0, 0, 0]), u: along([0, 0, 0], [q.B.f, t[1]], [[0, 1, 0], -t[0]]), r: q.B.r, h: q.h, w: q.w }; });
    const name = sgn => (sgn > 0 ? 'r' : 'l'), rear = yaw(.66), chest = yaw(.3), before = (sgn, a) => sgn * Math.cos(a) > 0;
    // paddles under the tail, legs under the front: those on the far side behind the body
    const paddles = (sgn, where) => g.shapes(`paddles${where}${name(sgn)}`, [0, 1, 2, 3, 4].map(i => {
      const s = .47 + .1 * i, q = Q[Math.round(s * N)], a = rad(-14 + 38 * Math.sin(E.TAU * (2 * phase + .13 * i))), l = .15 - .012 * i, o = [0, -q.h * .8, sgn * q.w * .6];
      return { points: [[0, -.02], [.5, -.036], [1, -.01], [.95, .03], [.5, .036], [0, .02]].map(([x, w]) => flat(s, [o[0] - Math.sin(a) * x * l + Math.cos(a) * w, o[1] - Math.cos(a) * x * l - Math.sin(a) * w, o[2] + sgn * .02 * x])), corners: [0, 5] };
    }), { on: before(sgn, rear) === (where === 'near'), fill: E.tone(sgn, rear, pale, E.dark(color, .12)), stroke: line, width: .008, join: 'round' });
    const legs = (sgn, where) => g.lines(`legs${where}${name(sgn)}`, [0, 1, 2, 3, 4].map(i => { const s = .2 + .05 * i, w = .012 * Math.sin(E.TAU * (phase + .17 * i)); return [[0, -.05, .03], [.05, -.13, .07], [.12 + w, -.17 - .01 * i, .06], [.17 + w, -.235 - .008 * i, .05]].map(([a, b, c]) => flat(s, [a, b, sgn * c])); }), { on: before(sgn, chest) === (where === 'near'), stroke: E.tone(sgn, chest, E.dark(color, .18), deep), width: .014 });
    // tail fan
    const Z = Q[N], dir = E.unit([T[0](1) - T[0](.9), T[1](1) - T[1](.9) + .03, 0]), lobes = [-44, 44, -22, 22, 0].map(d => { const c = Math.cos(rad(d)), e = Math.sin(rad(d)) * .8, l = d ? .15 : .13; return { points: [[0, -.012], [.5, -.034], [.92, -.03], [1, 0], [.92, .03], [.5, .034], [0, .012]].map(([x, w]) => flat(.98, [dir[0] * x * l * c - dir[1] * w * .9, dir[1] * x * l * c + dir[0] * w * .9, e * x * l + w * .5 * (Math.sign(d) || lerp(1, -1, smooth(spin)))])), corners: [0, 6] }; });
    g.shapes('fan', lobes, { fill: E.mix(color, second, .35), stroke: line, width: .009, join: 'round' });
    for (const sgn of turning ? [-near, near] : [-near]) { legs(sgn, 'far'); paddles(sgn, 'far'); }
    const beak = [[-.02, .05], [.06, .064], [.15, .085], [.05, .026], [-.02, .02]].map(v => flat(.07, [v[0] + .03, v[1], 0]));
    g.shape('beak', beak, { corners: [0, 2, 4], fill: color, stroke: line, width: .01, join: 'round' });
    g.shape('body', E.sweep(cam, trunk, { tip: true }).points, { corners: [], fill: g.shade('skin', [0, -.14, 0, .2], [[0, E.light(color, .25)], [.45, color], [1, pale]]), stroke: line, width: .013, join: 'round' });
    // the rings of the tail, bands of colour, the edge of the shell
    const ring = (s, k = .97) => { const q = trunk[Math.round(s * N)], a = Math.atan2(E.dot(q.r, cam.toward) / q.w, E.dot(q.u, cam.toward) / q.h); return [-1, -.5, 0, .5, 1].map(t => { const b = a + t * Math.PI / 2; return cam.flat(along(q.p, [q.u, q.h * k * Math.cos(b)], [q.r, q.w * k * Math.sin(b)])); }); };
    g.lines('bands', [.5, .61, .72, .83].map(s => ring(s, .84)), { stroke: second, width: .03, opacity: .75, cap: 'butt' });
    g.lines('rings', [.45, .56, .67, .78, .89].map(s => ring(s)), { stroke: deep, width: .011, opacity: .8 });
    for (const sgn of turning ? [1, -1] : [near]) g.lines(`shell${name(sgn)}`, [[.06, .2, .33, .42].map((s, i) => flat(s, [0, [-.01, -.045, -.05, .02][i], sgn * .05]))], { on: sgn * Math.cos(y) > .12, stroke: deep, width: .01, opacity: .7 });
    // feelers: two long ones over the back, two short ones ahead
    const feel = sgn => Array.from({ length: 9 }, (_, i) => { const t = i / 8, late = Math.sin(E.TAU * (wave - .7 * t)), up = Math.sin(E.TAU * (phase - .6 * t + lerp(sgn > 0 ? 0 : .3, sgn > 0 ? .3 : 0, smooth(spin)))); return cam.flat(along(put(.06, [0, .01, sgn * .02]), [A.f, .16 * Math.sin(Math.PI * Math.min(1, t * 1.25)) - .78 * t * t], [[0, 1, 0], .3 * Math.sin(Math.PI * .62 * t) + .03 * up * t], [A.r, sgn * .16 * t + .02 * late * t])); });
    g.lines('feelers', [feel(1), feel(-1)], { stroke: E.light(color, .12), width: .011 });
    g.lines('whiskers', [1, -1].map(sgn => [flat(.06, [.02, 0, sgn * .015]), flat(.06, [.1, .0 + .01 * Math.sin(E.TAU * phase), sgn * .03]), flat(.06, [.19, -.03 + .015 * Math.sin(E.TAU * (phase - .2)), sgn * .05])]), { stroke: E.light(color, .12), width: .009 });
    for (const sgn of turning ? [-near, near] : [near]) {
      const f = E.dot(E.unit(along([0, 0, 0], [A.r, sgn], [A.f, .55], [A.u, .2])), cam.toward);
      g.stamp(`eye${name(sgn)}`, flat(.1, [.02, .045, sgn * .046]), [sgn * Math.min(1, Math.max(0, f) * 1.5), 1], [[0, 0, .03, line], [0, 0, .025, '#0B0F14'], [-.007, -.009, .008, '#ffffff']], { on: f > .1 });
    }
    for (const sgn of turning ? [-near, near] : [near]) { paddles(sgn, 'near'); legs(sgn, 'near'); }
  };
}

module.exports = { shrimp, crab, lobster, hermit, STRIDE: { crab: CRAB_STEP / STAND, lobster: LOBSTER_STEP / SLOW, hermit: HERMIT_STEP / STAND }, footstep, around, knee, limb };
