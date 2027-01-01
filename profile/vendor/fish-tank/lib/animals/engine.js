// profile mod (new file): the animals of the tank are bodies in space, not drawings that get flipped.
//
// An animal is a function that says where every part of it is at a moment of its movement: a body of cross-sections along a
// spine, fins as thin plates, legs and arms as tapering tubes, eyes and marks that sit on the skin. A camera looks at
// it from the side, a little from above. This file has the geometry for that: it turns the parts into outlines and
// the outlines into short path data. bake.js then takes the moments of one movement as the keyframes of an animation, so the
// picture needs no script and plays inside a README.
//
// World: x to the right, y up, z to the viewer. An animal faces +x at yaw 0, turns to the viewer, and faces -x at yaw π.
'use strict';

const TAU = 2 * Math.PI;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const smoother = t => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10); };
const wave = x => Math.sin(TAU * x);
const rad = degrees => degrees * Math.PI / 180;

// ---------- vectors ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + (a[2] || 0) * (a[2] || 0));       // (also of a vector on the picture)
const unit = a => mul(a, 1 / (len(a) || 1));
/** a + b·k + c·m …: along(origin, [direction, distance], …) */
const along = (p, ...steps) => steps.reduce((q, [d, k]) => [q[0] + d[0] * k, q[1] + d[1] * k, q[2] + d[2] * k], p);

/** The axes of a body: forward, up and right, turned by yaw, then pitch (nose up) and roll (right side down). */
function axes(yaw, pitch = 0, roll = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = [c * cp, sp, s * cp], r0 = [-s, 0, c], u0 = [-c * sp, cp, -s * sp];
  const cr = Math.cos(roll), sr = Math.sin(roll);
  return { f, u: add(mul(u0, cr), mul(r0, sr)), r: sub(mul(r0, cr), mul(u0, sr)) };
}
/** A point given in the body's own axes [forward, up, right], in the world. */
const place = (p, A, [x, y, z]) => along(p, [A.f, x], [A.u, y], [A.r, z]);

// ---------- camera ----------
/** Looks from the side, raised by `degrees` (negative: from below). */
function camera(degrees) {
  const c = Math.cos(rad(degrees)), s = Math.sin(rad(degrees));
  return { flat: p => [p[0], -p[1] * c + p[2] * s], depth: p => p[1] * s + p[2] * c, toward: [0, s, c] };
}

// ---------- curves through points ----------
/** Values of a table [[x, v], …] in between: smooth, and it never overshoots (monotone cubic). */
function table(rows) {
  const n = rows.length, xs = rows.map(r => r[0]), vs = rows.map(r => r[1]);
  const d = rows.slice(1).map((r, i) => (r[1] - vs[i]) / (r[0] - xs[i]));
  const m = rows.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])));
  return x => {
    if (x <= xs[0]) return vs[0];
    if (x >= xs[n - 1]) return vs[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, u = 1 - t;
    return vs[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + vs[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}
/** A smooth line through points, `per` steps between two of them (Catmull-Rom). */
function spline(P, per = 6, closed = false) {
  const n = P.length, q = i => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]), out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push(b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  if (!closed) out.push(P[n - 1]);
  return out;
}

// ---------- bodies of cross-sections ----------
/**
 * A body: cross-sections from the front (s = 0) to the back (s = 1). at(s) gives a section: its centre `p`, its axes
 * (f, u, r), how far it reaches up (`top`), down (`bottom`) and sideways (`side`), and `square`: 2 = oval, more = boxy.
 * @param {(s:number)=>object} at   @param {number} n  how many sections to measure
 */
function loft(section, n = 20, ring = 20) {
  const known = new Map(), at = s => { let q = known.get(s); if (!q) known.set(s, q = section(s)); return q; };      // (asked for the same places again and again)
  const S = Array.from({ length: n + 1 }, (_, i) => i / n), sections = S.map(at);
  return { at, S, sections, mesh: sections.map(q => Array.from({ length: ring }, (_, j) => skin(q, j / ring * TAU))) };
}
/** A point on a section: angle 0 = top, π/2 = right, π = bottom. `out` > 1 lies outside the skin. */
function skin(q, angle, out = 1) {
  const c = Math.cos(angle), s = Math.sin(angle), e = 2 / (q.square || 2);
  const y = Math.sign(c) * Math.abs(c) ** e * (c > 0 ? q.top : q.bottom), z = Math.sign(s) * Math.abs(s) ** e * q.side;
  return along(q.p, [q.u, y * out], [q.r, z * out]);
}
/** The outward direction of the skin (front parts also face forward, as they get narrower to the front). */
function normal(body, s, angle) {
  const q = body.at(s), h = 0.01, a = body.at(clamp(s - h)), b = body.at(clamp(s + h)), d = len(sub(b.p, a.p)) || 1e-6;
  const c = Math.cos(angle), z = Math.sin(angle), up = k => (c > 0 ? k.top : k.bottom);
  return unit(along([0, 0, 0], [q.u, c / up(q)], [q.r, z / q.side], [q.f, c * c * (up(b) - up(a)) / d / up(q) + z * z * (b.side - a.side) / d / q.side]));
}
/** The angles between which the skin at s faces the camera: [from, to] around the one that faces it most, or null. */
function seen(body, cam, s) {
  const N = 48, faces = Array.from({ length: N }, (_, i) => dot(normal(body, s, i / N * TAU), cam.toward));
  const best = faces.indexOf(Math.max(...faces));
  if (faces[best] <= 0) return null;
  let a = best, b = best;
  while (b - best < N - 1 && faces[(b + 1) % N] > 0) b++;
  while (best - a < N - 1 && faces[(a - 1 + N) % N] > 0) a--;
  return b - a >= N - 1 ? [-Infinity, Infinity] : [(a - .5) / N * TAU, (b + .5) / N * TAU];
}
/** One mark on the skin: its points [s, angle, how far out?] as the camera sees them. What lies round the edge is pushed back to the edge, all of it to the same one. */
function onSkin(body, cam, points, out = 1) {
  const views = body.views || (body.views = new Map());
  const view = s => { const key = Math.round(clamp(s) * 200); if (!views.has(key)) views.set(key, seen(body, cam, clamp(s))); return views.get(key); };
  const middle = k => points.reduce((sum, p) => sum + p[k], 0) / points.length, near = (a, b) => a + TAU * Math.round((b - a) / TAU);
  const first = view(middle(0)), look = first && first[0] > -1e9 ? (first[0] + first[1]) / 2 : null, shiftBy = look === null ? 0 : near(middle(1), look) - middle(1);
  return points.map(([s, angle, own]) => {
    const v = view(s), q = body.at(clamp(s));
    let a = angle + shiftBy;
    if (!v) a = near(Math.PI / 2, look === null ? 0 : look);
    else if (v[0] > -1e9) {
      const m = (v[0] + v[1]) / 2, d = look === null ? near(angle, m) - a : m - near(m, look);      // the sections of a bent body do not look the same way
      a = clamp(a + d, v[0], v[1]);
    }
    return cam.flat(skin(q, a, own || out));
  });
}

// ---------- outlines ----------
/**
 * The outline of everything in `meshes` (rows of points, neighbours joined) as the camera sees it: how far the picture of
 * the body reaches from its middle in n directions. Good for every body without deep bays. One direction goes exactly to each
 * of the `tips` (points in space), so that a pointed snout is not cut short.
 */
function outline(cam, meshes, n = 24, middle = null, closedRows = true, tips = []) {
  const edges = [], all = [];
  for (const mesh of meshes) {
    const flat = mesh.map(row => row.map(cam.flat));
    flat.forEach((row, i) => row.forEach((p, j) => {
      all.push(p);
      if (closedRows || j + 1 < row.length) edges.push([p, row[(j + 1) % row.length]]);
      if (i + 1 < flat.length && flat[i + 1][j]) edges.push([p, flat[i + 1][j]]);
    }));
  }
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const [cx, cy] = middle || [(x0 + x1) / 2, (y0 + y1) / 2], A = Math.max(x1 - cx, cx - x0), B = Math.max(y1 - cy, cy - y0);
  const aims = Array.from({ length: n }, (_, i) => i / n * TAU);
  for (const tip of tips) { const [x, y] = cam.flat(tip), a = Math.atan2((y - cy) / B, (x - cx) / A); aims[((Math.round(a / TAU * n) % n) + n) % n] = a; }
  return aims.map(a => {
    const dx = Math.cos(a) * A, dy = Math.sin(a) * B;
    let far = 0;
    for (const [p, q] of edges) {
      const px = p[0] - cx, py = p[1] - cy, ex = q[0] - p[0], ey = q[1] - p[1], det = dx * ey - dy * ex;
      if (Math.abs(det) < 1e-9) continue;
      const u = (px * dy - py * dx) / det;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      const t = (px * ey - py * ex) / det;
      if (t > far) far = t;
    }
    return [cx + dx * far, cy + dy * far];
  });
}

/**
 * The outline of a tapering tube (arm, leg, tail, feeler) along flat points: down one side and back up the other.
 * @returns {{points: number[][], corners: number[]}}
 */
function tube(P, radius, { tip = true, root = true } = {}) {
  const n = P.length, r = typeof radius === 'function' ? P.map((_, i) => radius(i / (n - 1))) : radius, left = [], right = [];
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    left.push([p[0] + nx * r[i], p[1] + ny * r[i]]);
    right.push([p[0] - nx * r[i], p[1] - ny * r[i]]);
  });
  if (tip) {                                       // a round end
    const a = P[n - 2], b = P[n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    left.push([b[0] + (b[0] - a[0]) / l * r[n - 1], b[1] + (b[1] - a[1]) / l * r[n - 1]]);
  }
  const points = [...left, ...right.reverse()];
  return { points, corners: root ? [0, points.length - 1] : [] };
}

/**
 * The outline of a long, bending body (neck, arm, tail, eel) in space. Unlike outline() it may curl as it likes.
 * @param {{p:number[], u:number[], r:number[], h:number, w:number}[]} list  places along it: middle, its up and right, half height, half width
 */
function sweep(cam, list, o = {}) {
  const Q = list.map(q => cam.flat(q.p)), n = Q.length;
  const radius = list.map((q, i) => {
    let a = i, b = i, d = 0;
    while (d < 1e-4 && (a > 0 || b < n - 1)) { a = Math.max(0, a - 1); b = Math.min(n - 1, b + 1); d = Math.hypot(Q[b][0] - Q[a][0], Q[b][1] - Q[a][1]); }
    const nx = d ? -(Q[b][1] - Q[a][1]) / d : 0, ny = d ? (Q[b][0] - Q[a][0]) / d : 1, U = cam.flat(q.u), R = cam.flat(q.r);
    return Math.hypot((U[0] * nx + U[1] * ny) * q.h, (R[0] * nx + R[1] * ny) * q.w);
  });
  return tube(Q, radius, o);
}

/** Two bones from a to b with lengths l1 and l2: where the joint is. `side` +1: to the left of the way from a to b. */
function joint(a, b, l1, l2, side = 1) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) + 1e-6, l1 + l2 - 1e-6), L = Math.hypot(dx, dy) || 1;
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
  return [a[0] + dx / L * k - side * dy / L * h, a[1] + dy / L * k + side * dx / L * h];
}

// ---------- path data ----------
const num = v => { const t = (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '').replace(/^(-?)0\./, '$1.'); return t === '-0' ? '0' : t; };
const pack = list => list.reduce((s, v) => { const t = String(Math.round(v) || 0); return s + (s && t[0] !== '-' ? ' ' : '') + t; }, '');     // whole numbers (see UNIT in bake.js)
const round = p => p.map(v => Math.round(v));

/**
 * Control points of a smooth curve that passes through P; `ends`: they are given (an open curve). None goes farther from its point
 * than half way to the nearer neighbour: where a near and a far one lie on the same side, the curve would shoot out in a spike.
 */
function controls(P, ends) {
  const n = P.length, apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const reach = P.map((p, i) => .5 * Math.min(apart(p, i > 0 ? P[i - 1] : ends ? ends[0] : P[n - 1]), apart(p, i < n - 1 ? P[i + 1] : ends ? ends[1] : P[0])));
  const near = (c, i) => { const d = apart(c, P[i]), f = d > reach[i] ? reach[i] / d : 1; return c.map((v, j) => P[i][j] + (v - P[i][j]) * f); };
  let C = P.map(p => [...p]);
  for (let pass = 0; pass < 9; pass++) {
    const before = i => (i > 0 ? mid(C[i - 1], C[i]) : ends ? ends[0] : mid(C[n - 1], C[0]));
    const after = i => (i < n - 1 ? mid(C[i], C[i + 1]) : ends ? ends[1] : mid(C[n - 1], C[0]));
    C = C.map((c, i) => { const a = before(i), b = after(i); return near(c.map((v, j) => v + 1.25 * (P[i][j] - (a[j] + 2 * v + b[j]) / 4)), i); });
  }
  return C;
}
const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/**
 * Path data of a smooth outline. It is a chain of quadratic curves in which each one gives its end only ("t": the bend follows
 * from the one before), two numbers a point, the shortest way to write a curve that can still be animated.
 * @param {number[][]} P  points, rounded to whole numbers   @param {{closed?:boolean, corners?:number[]}} o
 */
function pathData(P, { closed = true, corners = [] } = {}) {
  let out = '', at;
  const rel = p => { const q = round(p), v = [q[0] - at[0], q[1] - at[1]]; at = q; return v; };
  const chain = (C, end) => {                     // C: control points; end: the last point of the chain
    let c = round(C[0]);
    C.forEach((_, i) => {
      const stop = round(i === C.length - 1 ? end : mid(c, C[i + 1])), from = at;
      if (i === 0) { out += `q${pack([c[0] - from[0], c[1] - from[1], stop[0] - from[0], stop[1] - from[1]])}`; at = stop; }
      else out += `t${pack(rel(stop))}`;
      c = [2 * stop[0] - c[0], 2 * stop[1] - c[1]];
    });
  };
  const line = p => { out += `l${pack(rel(p))}`; };
  const run = Q => (Q.length === 2 ? line(Q[1]) : chain(controls(Q.slice(1, -1), [Q[0], Q[Q.length - 1]]), Q[Q.length - 1]));
  const move = p => { at = round(p); out += `M${pack(at)}`; };
  if (!closed) {
    const stops = [0, ...corners, P.length - 1];
    move(P[0]);
    for (let i = 0; i + 1 < stops.length; i++) run(P.slice(stops[i], stops[i + 1] + 1));
    return out;
  }
  if (!corners.length) {
    const C = controls(P), start = mid(C[C.length - 1], C[0]);
    move(start); chain(C, start);
    return out + 'z';
  }
  const n = P.length, k = [...corners].sort((a, b) => a - b);
  move(P[k[0]]);
  k.forEach((c, i) => {
    const stop = i + 1 < k.length ? k[i + 1] : k[0] + n;
    if (stop === k[0] + n && stop - c === 1) return;                   // the last side is straight: z draws it
    run(Array.from({ length: stop - c + 1 }, (_, j) => P[(c + j) % n]));
  });
  return out + 'z';
}
/** An oval as path data (so that one animation moves and squeezes it). */
function ovalData(x, y, rx, ry) {
  const [a, b] = [Math.max(1, Math.round(rx)), Math.max(1, Math.round(ry))], t = 2 * a;
  return `M${pack([x - a, y])}a${pack([a, b])} 0 1 0 ${t} 0a${pack([a, b])} 0 1 0-${t} 0z`;
}
/** Straight strokes, all in one path. */
const strokes = lines => lines.map(l => pathData(l, { closed: false })).join('');

// ---------- chance, colours ----------
function hash(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; }
function chance(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => lerp(v, y[i], t))); };
const light = (c, t) => mix(c, '#ffffff', t), dark = (c, t) => mix(c, '#04121c', t);
const lightness = h => { const c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; };
/** The colour of a limb on the right (sgn 1) or left (-1) of a body that points to `yaw`: `near` on the side of the viewer, `far` on the other. */
const tone = (sgn, yaw, near, far) => mix(far, near, smooth((1.06 + sgn * Math.cos(yaw) * 1.1) / 2.12));
/** The colour with its hue turned by some degrees. */
function shift(color, degrees, l) {
  const [r, g, b] = rgb(color).map(v => v / 255), M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, L = (M + m) / 2;
  const h = d === 0 ? 210 : 60 * (M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4), s = d === 0 ? .2 : d / (1 - Math.abs(2 * L - 1));
  const H = ((h + degrees) % 360 + 360) % 360, K = l === undefined ? L : l, c = (1 - Math.abs(2 * K - 1)) * Math.max(s, .35);
  const f = n => { const k = (n + H / 30) % 12; return K - c / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return hex([f(0), f(8), f(4)].map(v => v * 255));
}

module.exports = {
  TAU, clamp, lerp, smooth, smoother, wave, rad, add, sub, mul, dot, cross, len, unit, along, axes, place, camera, table, spline,
  loft, skin, normal, seen, onSkin, outline, tube, sweep, joint, num, pathData, ovalData, strokes, hash, chance, rgb, hex, mix, light, dark, lightness, shift, tone,
};
