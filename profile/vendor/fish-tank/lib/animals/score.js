// profile mod (new file): where an animal goes, and which movement it makes when.
//
// An animal has a few movements ("clips"): `go` (one beat of swimming or walking, repeated), `turn` (from facing one way to
// facing the other), `stand`. A score is the list of movements of one long loop. Everything in it happens on one beat: a turn
// takes one bar, and every stretch in between takes whole bars, so each movement starts where the one before it ended.
'use strict';

const { buildFishRoute } = require('../swim');
const { clamp, lerp, smoother } = require('./engine');

const bez = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
function measure(seg, steps = 48) {
  const points = [[0, seg.p0.x, seg.p0.y]];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, x = bez(seg.p0.x, seg.c1.x, seg.c2.x, seg.p1.x, t), y = bez(seg.p0.y, seg.c1.y, seg.c2.y, seg.p1.y, t), [l, px, py] = points[i - 1];
    points.push([l + Math.hypot(x - px, y - py), x, y]);
  }
  return points;
}

/** How an animal points while it turns: 0 → 1 over the time t (0..1) for its part at s (0 = nose, 1 = tail): the nose goes first. */
const LAG = 0.22;
const turned = (t, s = 0) => smoother(t * (1 + LAG) - LAG * clamp(s, 0, 1.3));
// It goes where it points: across the picture it moves at speed × cos(angle), so it comes to rest at the middle of a turn. What
// it covers from there to the end of the turn, in bars × speed:
const DRIFT = Array.from({ length: 200 }, (_, i) => Math.abs(Math.cos(Math.PI * turned((i + .5) / 200, .4)))).reduce((a, b) => a + b, 0) / 400;
const SLOW_DOWN = `.3 ${(.3 * .5 / DRIFT).toFixed(3)} .6 1`, SPEED_UP = `.4 0 .7 ${(1 - .3 * .5 / DRIFT).toFixed(3)}`;

/**
 * The score of a swimmer: it wanders through the tank and turns anywhere (the route of lib/swim.js).
 * @param {{index:number, width:number, height:number, bounds:{minY:number,maxY:number}, margin:number, rand:(n:number)=>number, bar:number, speed:number}} o
 *   bar: seconds of a turn; speed: times the usual one
 */
function swimmer({ index, width, height, bounds, margin, rand, bar, speed = 1, steep = .55, tilt = 12 }) {
  const route = buildFishRoute(index, width, height, bounds, rand, margin);
  const segments = [...route.segments, route.segments[0]], tables = segments.map(s => measure(s));          // the first one again: the loop ends a little way into it
  const starts = [0];
  tables.forEach(t => starts.push(starts[starts.length - 1] + t[t.length - 1][0]));
  const length = starts[starts.length - 1];
  let at = 0;
  const legs = route.legs.map(leg => {
    const from = starts[at], to = starts[at += leg.segments], bars = Math.max(1, Math.round((to - from) / (leg.speed * speed * bar) - 2 * DRIFT));
    return { from, to, bars, dir: leg.dir, v: (to - from) / (bars + 2 * DRIFT) };          // v: px a bar
  });
  const total = legs.reduce((n, l) => n + l.bars + 1, 0), loop = starts[starts.length - 2];
  // [time in bars, distance, easing from here on]
  const keys = [], steps = [];
  let bars = 0;
  legs.forEach((leg, i) => {
    const next = legs[(i + 1) % legs.length], base = i + 1 < legs.length ? 0 : loop;
    keys.push([bars, leg.from + leg.v * DRIFT, '0 0 1 1'], [bars + leg.bars, leg.to - leg.v * DRIFT, SLOW_DOWN], [bars + leg.bars + .5, leg.to, SPEED_UP]);
    steps.push({ clip: 'go', from: bars, mirror: leg.dir }, { clip: 'turn', from: bars + leg.bars, mirror: leg.dir });
    bars += leg.bars + 1;
    if (i + 1 === legs.length) keys.push([bars, base + next.from + next.v * DRIFT, '']);
  });
  const spline = (text, x) => {
    const [x1, y1, x2, y2] = text.split(' ').map(Number);
    let lo = 0, hi = 1, p = x;
    for (let i = 0; i < 30; i++) { p = (lo + hi) / 2; if (bez(0, x1, x2, 1, p) < x) lo = p; else hi = p; }
    return bez(0, y1, y2, 1, p);
  };
  const point = d => {
    let k = 0;
    while (k < tables.length - 1 && d > starts[k + 1]) k++;
    const T = tables[k], l = d - starts[k];
    let j = 1;
    while (j < T.length - 1 && T[j][0] < l) j++;
    const a = T[j - 1], b = T[j], u = (l - a[0]) / (b[0] - a[0] || 1);
    return { x: lerp(a[1], b[1], u), y: lerp(a[2], b[2], u), slope: (b[2] - a[2]) / (b[1] - a[1] || 1e9) };
  };
  const positionAt = t => {                                                  // t: 0..1 of the loop
    const b = t * total;
    let i = 0;
    while (i < keys.length - 2 && b > keys[i + 1][0]) i++;
    const [b0, d0, ease] = keys[i], [b1, d1] = keys[i + 1];
    return point(lerp(d0, d1, spline(ease, clamp((b - b0) / (b1 - b0)))));
  };
  const n = Math.round(total * bar), pitch = Array.from({ length: n + 1 }, (_, i) => clamp(Math.atan(positionAt(i % n / n).slope) * 180 / Math.PI * steep, -tilt, tilt));
  const r2 = v => Math.round(v * 10) / 10, p = q => `${r2(q.x)} ${r2(q.y)}`;
  const d = segments.reduce((s, g, i) => `${s}${i ? '' : `M${p(g.p0)}`}C${p(g.c1)} ${p(g.c2)} ${p(g.p1)}`, '');
  return {
    bars: total, seconds: total * bar, steps, positionAt, pitch,
    motion: { path: d, keyTimes: keys.map(k => k[0] / total), keyPoints: keys.map(k => k[1] / length), keySplines: keys.slice(0, -1).map(k => k[2]) },
  };
}

/**
 * The score of a walker: it walks a few steps, stands, walks on or turns back, on the floor between two places.
 * @param {{index:number, range:number[], y:number, bar:number, step:number, rand:(n:number)=>number, turns:boolean}} o
 *   step: how far it walks in a bar (so that its feet never slide); turns: it turns round to go back (a crab just walks the other way)
 *   sides: it is drawn as its mirror image when it goes to the left
 */
function walker({ index, range, y, bar, step, rand, turns = true, sides = true, rest = 1 }) {
  let seed = index * 613 + 29;
  const rnd = () => rand(seed++), places = Math.max(1, Math.floor((range[1] - range[0]) / step)), x0 = (range[0] + range[1] - places * step) / 2;
  let at = Math.round(rnd() * places * .6 + places * .2), dir = rnd() < .5 ? 1 : -1, bars = 0;
  const home = at, home0 = dir, steps = [], keys = [[0, at]];
  const act = (clip, n, move = 0) => { steps.push({ clip, from: bars, mirror: sides ? dir : 1 }); bars += n; at += move; keys.push([bars, at]); };
  const stand = () => act('stand', 1 + Math.floor(rnd() * 2.4 * rest));
  const turn = () => { if (turns) act('turn', 1); dir = -dir; };
  const walk = to => { if ((to - at) * dir < 0) turn(); if (to !== at) act('go', Math.abs(to - at), to - at); };
  for (let i = 0; i < 9; i++) {
    const room = dir > 0 ? places - at : at, far = Math.max(1, Math.round(places * (.15 + rnd() * .5)));
    const on = room >= 1 && rnd() < .6;
    walk(on ? at + dir * Math.min(room, far) : at - dir * Math.min(places - room, far));
    stand();
  }
  walk(home);
  stand();
  if (dir !== home0) { turn(); if (!turns) stand(); }
  const X = j => x0 + j * step;
  const positionAt = t => {
    const b = t * bars;
    let i = 0;
    while (i < keys.length - 2 && b > keys[i + 1][0]) i++;
    return { x: X(lerp(keys[i][1], keys[i + 1][1], clamp((b - keys[i][0]) / (keys[i + 1][0] - keys[i][0])))), y };
  };
  return {
    bars, seconds: bars * bar, steps, positionAt, pitch: null,
    motion: { values: keys.map(k => `${Math.round(X(k[1]) * 10) / 10},${Math.round(y * 10) / 10}`), keyTimes: keys.map(k => k[0] / bars) },
  };
}

/**
 * The score of a drifter (a jellyfish): it swims up and sinks, wanders sideways, and leans the way it goes.
 * @param {{index:number, width:number, bounds:{minY:number,maxY:number}, margin:number, rand:(n:number)=>number, bar:number, speed:number}} o
 */
function drifter({ index, width, bounds, margin, rand, bar, speed = 1, tilt = 24 }) {
  let seed = index * 857 + 11;
  const rnd = () => rand(seed++), n = 8 + Math.floor(rnd() * 4), home = margin + rnd() * (width - 2 * margin), { minY, maxY } = bounds;
  const P = Array.from({ length: n }, (_, i) => [
    clamp(home + (rnd() - .5) * width * .62, margin, width - margin), i % 2 ? lerp(minY, maxY, rnd() * .35) : lerp(minY, maxY, .6 + rnd() * .4)]);
  const q = i => P[(i + n) % n], segments = P.map((p, i) => {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)], k = .16, V = v => ({ x: clamp(v[0], margin, width - margin), y: clamp(v[1], minY, maxY) });
    return { p0: V(b), c1: V(b.map((v, j) => v + (c[j] - a[j]) * k)), c2: V(c.map((v, j) => v - (d[j] - b[j]) * k)), p1: V(c) };
  });
  const tables = segments.map(s => measure(s)), starts = [0];
  tables.forEach(t => starts.push(starts[starts.length - 1] + t[t.length - 1][0]));
  const length = starts[n], point = d => {
    let k = 0;
    while (k < n - 1 && d > starts[k + 1]) k++;
    const T = tables[k], l = d - starts[k];
    let j = 1;
    while (j < T.length - 1 && T[j][0] < l) j++;
    const a = T[j - 1], b = T[j], u = (l - a[0]) / (b[0] - a[0] || 1);
    return { x: lerp(a[1], b[1], u), y: lerp(a[2], b[2], u), dx: b[1] - a[1], dy: b[2] - a[2] };
  };
  const bars = Math.round(length / (13 * speed * bar)), positionAt = t => point((t % 1) * length);
  const m = Math.round(bars * bar / 1.5), soft = i => { let s = 0; for (let k = -3; k <= 3; k++) { const p = positionAt(((i + k) / m + 1) % 1); s += p.dx / (Math.hypot(p.dx, p.dy) || 1) * tilt; } return s / 7; };
  const r = v => Math.round(v * 10) / 10, p = v => `${r(v.x)} ${r(v.y)}`;
  return {
    bars, seconds: bars * bar, steps: [{ clip: 'go', from: 0, mirror: 1 }], positionAt, pitch: Array.from({ length: m + 1 }, (_, i) => soft(i % m)),
    motion: { path: segments.reduce((s, g, i) => `${s}${i ? '' : `M${p(g.p0)}`}C${p(g.c1)} ${p(g.c2)} ${p(g.p1)}`, ''), keyTimes: [0, 1], keyPoints: [0, 1], keySplines: ['0 0 1 1'] },
  };
}

module.exports = { swimmer, walker, drifter, turned, DRIFT };
