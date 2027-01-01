// profile mod (new file): animals without a skeleton: jellyfish, octopus, dumbo octopus, squid, cuttlefish, nautilus.
//
// Most of them swim by pressing water out: they shoot ahead when they squeeze and glide while they fill up again. What hangs
// behind follows late, so a wave runs from the body to the tips of the arms.
'use strict';

const E = require('./engine');
const { clamp, lerp, rad, smooth, table, along, axes, place, outline, loft, tube } = E;

/** How far it is squeezed (0 … 1): quickly together, slowly open again. */
const SQUEEZE = .32;
const squeeze = phase => { const t = ((phase % 1) + 1) % 1; return t < SQUEEZE ? smooth(t / SQUEEZE) : 1 - smooth((t - SQUEEZE) / (1 - SQUEEZE)); };
/**
 * The way it makes in a beat compared with an even pace: ahead after the squeeze, back before the next one. It starts and ends at 0,
 * so nothing moves when a turn follows, or when the picture is mirrored after it.
 */
const surge = (n, far) => { const v = Array.from({ length: 60 }, (_, i) => squeeze(i / 60 - .12)), mean = v.reduce((a, b) => a + b, 0) / 60, x = [0]; v.forEach(s => x.push(x[x.length - 1] + (s - mean) / 60)); return Array.from({ length: n }, (_, i) => x[Math.round(i / n * 60)] * far); };

const name = sgn => (sgn > 0 ? 'r' : 'l');
// (the left eye is the mirror image of the right one, and so is the light in it)
const eyeOf = (g, sgn, p, f, r, line) => g.stamp(`eye${name(sgn)}`, p, [sgn * Math.min(1, Math.max(0, f) * 1.3), 1], [[0, 0, r * 1.2, line], [0, 0, r, '#F8FAFC'], [0, 0, r * .66, '#0B0F14'], [-.24 * r, -.3 * r, r * .26, '#ffffff']], { on: f > .1 });

// ---------- jellyfish ----------
/** @param {{dots?:string[], arms:number, fringe:number, tall:number, long:number}} o  dots: colours of the three rings that shine through */
function jelly(color, { dots = null, fringe = 13, arms = 4, tall = .36, long = .8, crest = E.light(color, .18), rim = E.light(color, .6) } = {}) {
  const line = E.dark(color, .45), cam = E.camera(13);
  return function pose(g, { phase }) {
    const c = squeeze(phase), R = t => .5 * (1 - .27 * squeeze(t)), H = tall * (1 + .3 * c), y0 = -.1 + .1 * c, r = R(phase), fine = g.fine, tip = cam.toward[1];
    const thread = (x, z, l, late, sway) => Array.from({ length: 7 }, (_, i) => {
      const s = i / 6, ratio = R(phase - .42 * s) / r, w = sway * s * Math.sin(E.TAU * (phase - .95 * s + late));
      return [x * ratio * (1 - .22 * s) + w, -(y0 - .03) + z * tip + l * s * (1 - .1 * squeeze(phase - .25))];
    });
    const around = Array.from({ length: fringe }, (_, i) => { const a = (i + .5) / fringe * E.TAU; return [Math.cos(a) * r * .97, Math.sin(a) * r * .97, a]; });
    const hang = (front, id) => g.lines(id, around.filter(([, z]) => (z > 0) === front).map(([x, z, a], i) => thread(x, z, long * (.62 + .3 * Math.abs(Math.sin(a * 2.7 + 1))), a * .16, .05)), { stroke: front ? E.light(color, .45) : E.mix(color, '#1c4450', .25), width: .012, opacity: front ? .9 : .6 });
    hang(false, 'threadsback');
    // the arms round its mouth: soft frilled ribbons
    const ribbons = Array.from({ length: arms }, (_, i) => { const x = (i - (arms - 1) / 2) / arms * .5, P = thread(x * r * 2, 0, long * (i % 2 ? .78 : .95), i * .21, .075); return tube(P, s => (.052 * (1 - s) + .006) * (1 + .42 * Math.sin(E.TAU * (3.2 * s - phase + i * .3)))); });
    g.shapes('arms', ribbons, { fill: E.light(color, .5), stroke: E.mix(color, '#ffffff', .2), width: .008, opacity: .85 });
    // the bell: its edge flares while it fills and curls in as it squeezes
    const dome = Array.from({ length: 11 }, (_, i) => { const a = rad(-90 + 18 * i), k = 1 + .05 * c * Math.cos(2 * a); return [Math.sin(a) * r * k, -(y0 + H * Math.cos(a) ** .82)]; });
    const flare = .035 * (1 - c) - .02 * c, lip = [[r + flare, -y0 + .035], [r * .72, -y0 + .03 + .7 * r * tip], [r * .36, -y0 + .035 + .93 * r * tip], [0, -y0 + .035 + r * tip], [-r * .36, -y0 + .035 + .93 * r * tip], [-r * .72, -y0 + .03 + .7 * r * tip], [-r - flare, -y0 + .035]];
    const bell = [...dome, ...lip];
    g.shape('bell', bell, { corners: [11, 17], fill: g.shade('bell', [0, -.42, 0, .16], [[0, crest, .96], [.42, color, .9], [.78, rim, .72], [1, color, .92]]), stroke: line, width: .012 });
    // what shows through: the rings in which a moon jelly carries its eggs
    const moon = (x, y, w, h) => [x, y, w, h];
    if (dots) dots.forEach((c, i) => g.ovals(`dot${i}`, [moon([-.21, 0, .21][i] * r * 2, -(y0 + H * [.36, .68, .36][i]), .09 * (r / .5), .075)], { fill: c }));
    else g.ovals('moons', [moon(-.2 * r * 2, -(y0 + H * .52), .085 * (r / .5), .06), moon(.0, -(y0 + H * .36), .1 * (r / .5), .062), moon(.2 * r * 2, -(y0 + H * .52), .085 * (r / .5), .06)], { fill: E.light(color, .72), fillOpacity: .55, stroke: E.light(color, .85), width: .014, opacity: .9 });
    if (fine) g.lines('veins', [-.72, -.42, .42, .72].map(k => [[k * r * .5, -(y0 + H * .82)], [k * r * .86, -(y0 + H * .4)], [k * r, -y0 + .05 + r * tip * Math.sqrt(1 - k * k)]]), { stroke: E.light(color, .7), width: .008, opacity: .5 });
    g.shape('shine', [[-.26, .62], [-.17, .84], [0, .94], [.06, .9], [-.08, .78], [-.19, .6]].map(([x, y]) => [x * r * 2, -(y0 + H * y)]), { fill: '#ffffff', opacity: .32 });
    hang(true, 'threadsfront');
  };
}

// ---------- dumbo octopus ----------
/** It hovers upright over the floor, rowing with the two fins that stand off its head like an elephant's ears. */
function dumbo(color) {
  const cam = E.camera(13), line = E.dark(color, .6), deep = E.dark(color, .32), pale = E.light(color, .5);
  const R0 = table([[0, .47], [.1, .46], [.22, .4], [.34, .32], [.46, .285], [.6, .285], [.74, .265], [.87, .19], [.95, .115], [1, .01]]);
  return function pose(g, { phase, yaw, turning = false }) {
    const y = yaw(0), A = axes(y, .04 * Math.sin(E.TAU * phase)), near = Math.cos(y) > 0 ? 1 : -1, O = [0, -.4 + .02 * Math.sin(E.TAU * (phase - .2)), 0], at = v => place(O, A, v);
    const wide = h => R0(h) * (1 + .16 * Math.sin(E.TAU * (phase - .12 - .3 * (1 - h))) * (1 - h) ** 1.4);
    // fins: far one behind, near one in front
    const ear = sgn => {
      const beat = Math.sin(E.TAU * phase), up = rad(8 + 40 * beat), late = Math.sin(E.TAU * (phase - .18));
      return [[.02, -.1], [.1, -.17], [.27, -.19], [.42, -.12], [.47, .02], [.4, .14], [.24, .18], [.08, .13], [.02, .07]].map(([x, w]) => { const bend = .8 * (late - beat) * x; return cam.flat(at([-.02 - w * .62, .6 + Math.sin(up + bend) * x - w * .74, sgn * (.23 + Math.cos(up + bend) * x)])); });
    };
    const ears = (sgn, where, on) => g.shape(`ear${where}${name(sgn)}`, ear(sgn), { on, corners: [0, 8], fill: E.tone(sgn, y, E.light(color, .16), E.dark(color, .18)), stroke: line, width: .012, join: 'round' });
    [1, -1].forEach(sgn => { if (turning || sgn !== near) ears(sgn, 'back', sgn !== near); });
    // arms under the skirt: only their tips look out, and curl
    const arms = Array.from({ length: 8 }, (_, i) => { return rad(22.5 + 45 * i); }).map(a => {
      const P = [[.14, .4], [.02, .43], [-.07, .45], [-.13, .5], [-.14, .57]].map(([h, r], j) => { const k = 1 + .2 * Math.sin(E.TAU * (phase - .2 - .11 * j)) * (.3 + .2 * j); return cam.flat(at([Math.cos(a) * r * k, h + .014 * j * Math.sin(E.TAU * (phase - .3) + 1.8 * Math.cos(a)), Math.sin(a) * r * k])); });
      return tube(P, s => lerp(.062, .014, s));
    });
    g.shapes('arms', arms, { fill: E.dark(color, .15), stroke: line, width: .01 });
    const body = loft(s => { const h = 1 - s; return { p: at([0, h * .86, 0]), f: A.u, u: A.f, r: A.r, top: wide(h), bottom: wide(h), side: wide(h) }; }, 16, 18);
    g.shape('body', outline(cam, [body.mesh], g.fine ? 24 : 16), { fill: g.shade('skin', [0, -.5, 0, .5], [[0, E.light(color, .38)], [.35, color], [.7, E.dark(color, .12)], [1, E.mix(color, pale, .6)]]), stroke: line, width: .014 });
    g.lines('web', [-66, -22, 22, 66].map(d => E.onSkin(body, cam, [.6, .78, .98].map(s => [s, rad(90 - y * 180 / Math.PI + d) ]))), { stroke: deep, width: .016, opacity: .55 });
    [1, -1].forEach(sgn => {
      const s = .46, a = sgn * rad(54), f = E.dot(E.normal(body, s, a), cam.toward);
      if (turning || f > .1) eyeOf(g, sgn, cam.flat(E.skin(body.at(s), a)), f, .052, line);
    });
    // the funnel it breathes through: a short trunk
    const F = [[.26, .37], [.4, .33], [.46, .24 + .02 * Math.sin(E.TAU * phase)], [.47, .17 + .03 * Math.sin(E.TAU * (phase - .1))]].map(([x, h]) => cam.flat(at([x, h, 0])));
    g.shape('funnel', tube(F, s => lerp(.055, .032, s)).points, { fill: E.light(color, .16), stroke: line, width: .011 });
    [1, -1].forEach(sgn => { if (turning || sgn === near) ears(sgn, 'front', sgn === near); });
  };
}

// ---------- octopus and squid ----------
/** They shoot through the water back first; the arms spread a little while they breathe in, and stream behind when they jet. */
function jetter(color, { kind = 'octopus' } = {}) {
  const squid = kind === 'squid', cam = E.camera(16), line = E.dark(color, .6), deep = E.dark(color, .32), pale = E.light(color, .55);
  const R0 = squid ? table([[0, .004], [.06, .04], [.25, .1], [.55, .135], [.8, .13], [.86, .1], [.93, .1], [1, .085]]) : table([[0, .02], [.05, .1], [.2, .19], [.42, .225], [.62, .18], [.72, .135], [.84, .15], [1, .12]]);
  const L = squid ? .72 : .58, mantle = squid ? .84 : .7, reach = squid ? .5 : .86;
  return function pose(g, { phase, yaw, turning = false, spin = 0 }) {
    const change = smooth(spin), to = (i, n) => lerp(i, n - 1 - i, change);                    // an arm takes over the movement of the one on the other side
    const c = squeeze(phase), A = axes(yaw(0), rad(squid ? 4 : 13) + .03 * Math.sin(E.TAU * phase)), B = s => axes(yaw(.3 + .7 * s), rad(squid ? 4 : 13)), near = Math.cos(yaw(0)) > 0 ? 1 : -1;
    const wide = s => R0(s) * (s < mantle ? 1 + (squid ? .1 : .16) * (.5 - c) * Math.sin(Math.PI * s / mantle) : 1), x0 = .62 * L, at = v => place([0, 0, 0], A, v);
    const body = loft(s => ({ p: at([x0 - L * s, 0, 0]), ...A, top: wide(s) * (squid ? .92 : 1), bottom: wide(s), side: wide(s) }), 18, 16);
    // fins of a squid: two soft triangles at its front end, with a wave running along them
    const fin = sgn => [[.02, 0], [.1, .1], [.24, .22], [.33, .25], [.38, .17], [.44, .07], [.47, 0]].map(([s, z]) => cam.flat(at([x0 - L * s, .1 * z * 4 * Math.sin(E.TAU * (2 * phase - 1.6 * s)) * .35, sgn * (wide(s) * .8 + z)])));
    const fins = (sgn, where, on) => squid && g.shape(`fin${where}${name(sgn)}`, fin(sgn), { on, corners: [0, 6], fill: E.tone(sgn, yaw(0), E.light(color, .15), deep), stroke: line, width: .01, join: 'round' });
    const before = sgn => (turning ? E.dot(E.normal(body, .26, sgn * Math.PI / 2), cam.toward) > 0 : sgn === near);      // its root has come round the edge
    [1, -1].forEach(sgn => { if (turning || sgn !== near) fins(sgn, 'back', !before(sgn)); });
    // arms: root in a ring behind the head
    const count = 8, root = .1, arms = Array.from({ length: count }, (_, i) => {
      const a = rad(22.5 + 360 / count * i), y = Math.cos(a), z = Math.sin(a), size = j => reach * (1 - .12 * ((j * 3) % 4) / 3), long = lerp(size(i), size(count - 1 - i), change);
      const P = [0]; let p = at([x0 - L * .97, y * root * .8, z * root]); const line3 = [p];
      for (let k = 1; k <= 7; k++) {
        const s = k / 7, open = (squid ? .2 : .62) * (1 - squeeze(phase - .3 * s)) + .06, out = open * Math.cos(Math.PI * .72 * s), w = (squid ? .12 : .34) * Math.sin(E.TAU * (phase - .8 * s + to(i, count) * .13)) * s, F = B(s * 1.2);
        p = along(p, [E.unit(along([0, 0, 0], [F.f, -1], [F.u, y * out + w], [F.r, z * out + w * lerp(.5, -.5, change)])), long / 7]); line3.push(p);
      }
      return { z: z * near, P: line3.map(cam.flat), i };
    });
    // (0–3 are its right arms, 4–7 the left ones: those on the far side are drawn first)
    for (const where of ['back', 'front']) for (const sgn of [1, -1]) {
      const on = (sgn === near) === (where === 'front');
      if (turning || on) g.shapes(`arms${where}${name(sgn)}`, arms.filter(a => (a.i < 4) === (sgn > 0)).map(a => tube(a.P, s => lerp(squid ? .03 : .05, .007, s ** .8))), { on, fill: E.tone(sgn, yaw(0), E.dark(color, .06), deep), stroke: line, width: .01 });
    }
    if (squid) g.lines('whips', [1, -1].map(sgn => Array.from({ length: 6 }, (_, k) => { const s = k / 5; return cam.flat(at([x0 - L - .78 * s, .05 * Math.sin(E.TAU * (phase - .7 * s + sgn * lerp(.1, -.1, change))) * s, sgn * .04])); })), { stroke: E.dark(color, .15), width: .018 });
    g.shape('body', outline(cam, [body.mesh], g.fine ? 24 : 16), { fill: g.shade('skin', [0, -.24, 0, .24], [[0, E.light(color, .28)], [.45, color], [1, pale]]), stroke: line, width: .013 });
    if (g.fine) for (const sgn of turning ? [1, -1] : [near]) { const rnd = E.chance(7), P = Array.from({ length: 9 }, () => [.1 + .5 * rnd(), sgn * rad(20 + 90 * rnd())]); g.dots(`spots${name(sgn)}`, P.map(q => E.onSkin(body, cam, [q], .94)[0]), .014, { on: E.dot(E.normal(body, .4, sgn * Math.PI / 2), cam.toward) > .1, fill: deep, opacity: .55 }); }
    [1, -1].forEach(sgn => {
      const s = squid ? .9 : .84, a = sgn * rad(squid ? 84 : 58), f = E.dot(E.normal(body, .5, a), cam.toward);
      if (turning || sgn === near) eyeOf(g, sgn, cam.flat(E.skin(body.at(s), a, squid ? 1 : 1.06)), f, squid ? .036 : .046, line);
    });
    [1, -1].forEach(sgn => { if (turning || sgn === near) fins(sgn, 'front', before(sgn)); });
  };
}

// ---------- cuttlefish ----------
/** It glides on a fin that ripples all round its body, and lets bands of colour run over its skin: nobody restyles faster. */
function cuttlefish(color, { second = E.shift(color, 50) } = {}) {
  const cam = E.camera(24), line = E.dark(color, .6), deep = E.dark(color, .35), pale = E.light(color, .6);
  const TOP = table([[0, .05], [.12, .1], [.28, .11], [.34, .125], [.6, .135], [.85, .085], [1, .01]]), SIDE = table([[0, .05], [.12, .1], [.28, .115], [.36, .165], [.62, .175], [.86, .11], [1, .02]]);
  return function pose(g, { phase, yaw, turning = false, spin = 0 }) {
    const change = smooth(spin), y = yaw(0), A = axes(y, .03 * Math.sin(E.TAU * phase)), near = Math.cos(y) > 0 ? 1 : -1, O = [0, .008 * Math.sin(E.TAU * (phase - .2)), 0], at = v => place(O, A, v), x = s => .42 - .9 * s;
    const body = loft(s => ({ p: at([x(s), 0, 0]), ...A, top: TOP(s), bottom: TOP(s) * .7, side: SIDE(s) }), 18, 16);
    const S = Array.from({ length: 8 }, (_, i) => lerp(.33, 1, i / 7)), hem = sgn => {
      const w = s => .075 * Math.sin(Math.PI * clamp((s - .3) / .74)) ** .6 + .012, ripple = s => .05 * Math.sin(E.TAU * (2 * phase - 2.3 * s + (sgn > 0 ? 0 : .5) + .5 * change));
      return [...S.map(s => at([x(s) - .02, -.01, sgn * SIDE(s) * .95])), ...S.slice().reverse().map(s => at([x(s) - .03, -.015 + ripple(s), sgn * (SIDE(s) * .9 + w(s))]))].map(cam.flat);
    };
    const fins = (sgn, where, on) => g.shape(`hem${where}${name(sgn)}`, hem(sgn), { on, corners: [0, 7], fill: E.tone(sgn, y, pale, E.dark(pale, .25)), stroke: line, width: .009, opacity: .9, join: 'round' });
    const before = sgn => sgn === near;
    [1, -1].forEach(sgn => { if (turning || sgn !== near) fins(sgn, 'back', !before(sgn)); });
    // arms: held together in front, like a trunk, feeling a little
    const arm = [-.05, -.018, .018, .05].map((z, i) => Array.from({ length: 5 }, (_, k) => { const s = k / 4; return cam.flat(at([x(.02) + .3 * s, -.01 - .09 * s * s + .03 * Math.sin(E.TAU * (phase - .3 * s + lerp(i, 3 - i, change) * .2)) * s, z * (1 - .2 * s) * 1.1])); }));
    g.shapes('arms', arm.map(P => tube(P, s => lerp(.034, .01, s))), { fill: E.light(color, .15), stroke: line, width: .009 });
    g.shape('body', outline(cam, [body.mesh], g.fine ? 24 : 16), { fill: g.shade('skin', [0, -.17, 0, .14], [[0, E.light(color, .3)], [.5, color], [1, pale]]), stroke: line, width: .012 });
    // bands of colour: they start behind the head and run to the tail, all the time
    const n = 5, strip = k => { const s = .34 + .66 * (((k + phase) / n) % 1), w = .034 * Math.sin(Math.PI * clamp((s - .33) / .66)) + .002, reach = lerp(-50, -84, 1 - Math.abs(Math.cos(y)) ** 2), a = [0, .25, .5, .75, 1].map(t => near * rad(lerp(reach, 84, t))); return [...a.map(t => [s - w + .012 * Math.cos(t * 5), t]), ...a.slice().reverse().map(t => [s + w + .012 * Math.cos(t * 5), t])]; };
    for (let k = 0; k < n; k++) { const s = .34 + .66 * (((k + phase) / n) % 1); g.shape(`band${k}`, E.onSkin(body, cam, strip(k), .97), { fill: second, opacity: .8, on: s > .36 && s < .985 }); }
    [1, -1].forEach(sgn => {
      const a = sgn * rad(66), f = E.dot(E.normal(body, .2, a), cam.toward), p = cam.flat(E.skin(body.at(.17), a, 1.02));
      if (turning || sgn === near) { g.stamp(`eye${name(sgn)}`, p, [sgn * Math.min(1, Math.max(0, f) * 1.3), 1], [[0, 0, .05, line], [0, 0, .041, '#f6e7b4'], [-.016, .004, .013, '#0B0F14', .013], [.016, .004, .013, '#0B0F14', .013], [0, .012, .02, '#0B0F14', .009]], { on: f > .1 }); }
    });
    [1, -1].forEach(sgn => { if (turning || sgn === near) fins(sgn, 'front', before(sgn)); });
  };
}

// ---------- nautilus ----------
/** It carries its shell like a balloon and swims back first, rocking with every push. */
function nautilus(color, { shellColor = E.mix('#fbf4e4', color, .06) } = {}) {
  const cam = E.camera(13), line = E.dark(color, .5), deep = E.dark(color, .25), flesh = E.mix(E.light(color, .45), '#f3c9a4', .45);
  const RIM = table([[30, .33], [60, .39], [90, .425], [135, .46], [180, .485], [225, .51], [270, .53], [310, .54], [332, .52]]);
  return function pose(g, { phase, yaw, turning = false, spin = 0 }) {
    const rock = .1 * Math.sin(E.TAU * (phase - .1)), A = axes(yaw(0), rock), near = Math.cos(yaw(0)) > 0 ? 1 : -1, at = v => place([0, 0, 0], A, v);
    // (x points to where it looks: it swims the other way). q: 0 middle … 1 edge of the shell
    const shell = (deg, q, sgn) => { const r = RIM(deg), a = rad(deg); return at([-.06 + Math.cos(a) * r * q, .07 + Math.sin(a) * r * q, sgn * .25 * Math.sqrt(Math.max(0, 1 - q ** 2.3)) * (deg > 200 ? 1 : .92)]); };
    const D = Array.from({ length: 15 }, (_, i) => 30 + 302 * i / 14), mesh = [0, .35, .6, .8, .92, 1, .92, .8, .6, .35].map((q, i) => D.map(d => shell(d, q, i <= 5 ? 1 : -1)));
    // arms and hood come out of the opening
    const arms = Array.from({ length: 11 }, (_, i) => { const t = i / 10, z = ((i * 7) % 11 / 10 - .5) * lerp(.26, -.26, smooth(spin)), y0 = lerp(.05, -.24, t), l = .3 * (1 - .35 * Math.abs(t - .45)); return Array.from({ length: 5 }, (_, k) => { const s = k / 4; return cam.flat(at([.24 + .05 * Math.sin(Math.PI * t) + l * s, y0 - .05 * (t - .3) * s + .05 * Math.sin(E.TAU * (phase - .4 * s + i * .17)) * s, z * (1 + .3 * s)])); }); });
    g.shapes('armsback', arms.filter((_, i) => i % 2).map(P => tube(P, s => lerp(.02, .009, s))), { fill: E.dark(flesh, .2), stroke: line, width: .007 });
    g.shapes('armsfront', arms.filter((_, i) => i % 2 === 0).map(P => tube(P, s => lerp(.022, .01, s))), { fill: flesh, stroke: line, width: .007 });
    const c = squeeze(phase), F = [[.16, -.24], [.27, -.33], [.36, -.34 - .02 * c]].map(([x, y]) => cam.flat(at([x, y, 0])));
    g.shape('funnel', tube(F, s => lerp(.05, .034 + .012 * c, s)).points, { fill: E.light(flesh, .2), stroke: line, width: .009 });
    const face = () => { const M = Array.from({ length: 8 }, (_, i) => Array.from({ length: 10 }, (_, j) => { const a = i / 7 * Math.PI, b = j / 10 * E.TAU; return at([.2 + .15 * Math.sin(a) * Math.cos(b), -.09 + .2 * Math.cos(a), .18 * Math.sin(a) * Math.sin(b)]); }));
      g.shape('face', outline(cam, [M], 14), { fill: g.shade('face', [0, -.15, 0, .3], [[0, flesh], [1, E.light(flesh, .35)]]), stroke: line, width: .01 }); };
    g.shape('shell', outline(cam, [mesh], g.fine ? 26 : 18), { fill: g.shade('shell', [0, -.5, 0, .5], [[0, E.light(shellColor, .5)], [.55, shellColor], [1, E.dark(shellColor, .22)]]), stroke: line, width: .014 });
    face();
    // flames of colour over the back of the shell, pointed like the prompt: >
    const sides = turning ? [1, -1] : [near], look = [A.f, A.u, A.r].map(v => E.dot(v, cam.toward));
    const visible = (deg, q, sgn) => {                                              // how far out on the shell, pushed to the nearest place that faces the viewer
      const a = rad(deg), R = Math.cos(a) * look[0] + Math.sin(a) * look[1], S = sgn * look[2];
      if (R >= 0 && S >= 0) return q;
      if (R <= 0 && S <= 0) return 1;
      let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (.64 * m ** 1.3 / Math.sqrt(1 - m ** 2.3) < -S / R) lo = m; else hi = m; }
      return S > 0 ? Math.min(q, lo) : Math.max(q, lo);
    };
    sides.forEach(sgn => {
      const on = E.dot(A.r, cam.toward) * sgn > .05, flame = d => { const e = k => d + 9 * Math.sin(Math.PI * k), P = [.34, .55, .76, .97], put = (deg, q) => cam.flat(shell(deg, turning ? visible(deg, q, sgn) : q, sgn)); return { points: [...P.map(q => put(clamp(e(q) - 1 - 8 * q, 30, 332), q)), ...P.slice().reverse().map(q => put(clamp(e(q) + 1 + 8 * q, 30, 332), q))], corners: [0, 3, 4, 7] }; };
      g.shapes(`flames${name(sgn)}`, [58, 88, 118, 148, 178, 208, 236].map(flame), { on: !turning || sgn * look[2] > -.95, fill: color });
      const eye = [-.0, -.06, sgn * .0];
      g.lines(`spiral${name(sgn)}`, [Array.from({ length: 8 }, (_, i) => { const a = rad(330 - 46 * i), r = .15 * Math.exp(-.24 * i); return cam.flat(at([-.05 + Math.cos(a) * r, .05 + Math.sin(a) * r, sgn * .245])); })], { on, stroke: deep, width: .014 });
      const f = E.dot(E.unit(along([0, 0, 0], [A.r, sgn], [A.f, .5])), cam.toward);
      g.stamp(`eye${name(sgn)}`, cam.flat(at([.235, -.07, sgn * .175])), [-sgn * Math.min(1, Math.max(0, f) * 1.3), 1], [[0, 0, .058, line], [0, 0, .048, '#fff6df'], [.006, 0, .014, '#0B0F14', .034], [-.014, -.018, .01, '#ffffff']], { on: f > .1 });
    });
    // the hood: a leathery lid over the opening
    const hood = [[.0, .2], [.12, .25], [.25, .17], [.33, .03], [.27, -.01], [.15, .05], [.05, .1]];
    const lid = [1, -1].flatMap(sgn => [hood.map(([x, y]) => at([x, y, sgn * .1])), hood.map(([x, y]) => at([x * .98, y * .96, sgn * .17]))]);
    g.shape('hood', outline(cam, [[lid[0], lid[2]], [lid[1], lid[0]], [lid[3], lid[2]]].map(rows => rows), 14), { fill: g.shade('hood', [0, -.3, 0, .05], [[0, E.light(color, .15)], [1, deep]]), stroke: line, width: .011 });
  };
}

module.exports = { jelly, dumbo, jetter, cuttlefish, nautilus, squeeze, surge };
