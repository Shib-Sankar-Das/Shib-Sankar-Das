// profile mod (new file): every kind of fish, and every whale, is this one body with other measures.
//
// A fish swims with a wave that runs down its body and grows towards the tail; a whale does the same up and down. It turns
// with its head first and the body follows round the curve, so for a moment it is bent like a C and looks at the viewer.
'use strict';

const E = require('./engine');
const { clamp, lerp, rad, table, along, axes, skin, onSkin, outline, loft } = E;

/** Colours: dark back, pale belly, as most fish have, so that they are hard to see from above and from below. */
function paint(g, color, spec) {
  const pale = E.lightness(color) > .62, high = Math.max(...spec.top.map(p => p[1])), low = Math.max(...spec.bottom.map(p => p[1]));
  const c = { color, back: E.dark(color, .45), side: color, belly: E.light(color, pale ? .75 : .6), fin: E.mix(color, pale ? '#a06a10' : '#06202c', .2), edge: E.dark(color, .5), line: E.dark(color, .62), ray: E.dark(color, .5) };
  c.own = spec.second;
  c.second = spec.second || E.shift(color, 150, pale ? .42 : .72);
  Object.assign(c, spec.paint ? spec.paint(color, c) : {});
  c.body = spec.long ? color : g.shade('skin', [0, -high, 0, low], c.skin || [[0, c.back], [.3, c.side], [.62, E.mix(c.side, c.belly, .3)], [1, c.belly]]);
  return c;
}

/**
 * @param {object} spec  measures, in lengths of the body (nose to the root of the tail). See fishes.js
 * @returns {(g:object, m:{phase:number, wave?:number, yaw:(s:number)=>number, turning:boolean, roll?:number})=>void}  draws one moment (phase: of
 *   its fins, wave: of its body)
 */
function fish(spec, color) {
  const top = table(spec.top), bottom = table(spec.bottom), side = table(spec.side), cam = E.camera(spec.camera || 15);
  const pivot = spec.pivot || 0.38, { head = 0.018, tail = 0.1, length = 1.1, from = 0, up = false } = spec.wave || {};
  const swing = s => { const k = clamp((s - from) / (1 - from), 0, 1.5); return lerp(head, tail, k * k); };
  const flukes = spec.flukes || [], end = 1 + Math.max(...(spec.tail || flukes).map(p => p[0]), 0.2) + 0.05;

  return function pose(g, { phase, wave = phase, yaw, turning = false, roll = 0 }) {
    const c = paint(g, color, spec), fine = g.fine;
    // the spine: where it points at s (0 = nose, 1 = root of the tail, further on the tail itself)
    const beat = s => -swing(s) * Math.sin(E.TAU * (wave - s / length)), slope = s => Math.atan((beat(s + .02) - beat(s - .02)) / .04);
    const bearing = s => yaw(s) + (up ? 0 : slope(s)), pitch = s => (up ? -slope(s) : 0);
    const N = 30, D = end / N, P = [[0, 0, 0]];
    for (let i = 0; i < N; i++) { const s = (i + .5) * D; P.push(along(P[i], [axes(bearing(s), pitch(s)).f, -D])); }
    const raw = s => { const k = clamp(s / D, 0, N - 1e-6), i = Math.floor(k), t = k - i; return P[i].map((v, j) => lerp(v, P[i + 1][j], t)); };
    const o = raw(pivot), a0 = yaw(pivot), lift = beat(pivot);                     // the middle stays on its course, swaying a little
    const origin = up ? [o[0], o[1] - lift, o[2]] : [o[0] + Math.sin(a0) * lift, 0, o[2] - Math.cos(a0) * lift];
    const at = s => E.sub(raw(s), origin), frame = s => axes(bearing(clamp(s, 0, end)), pitch(clamp(s, 0, end)), roll);
    const body = loft(s => ({ p: at(s), ...frame(s), top: top(s), bottom: bottom(s), side: side(s), square: spec.square }), 20, 16);
    const flat = p => cam.flat(p);

    // thin fins on the middle line: points [s, height above the edge, corner?], bending sideways with the wave
    const plate = (points, edge, flex = .5) => points.map(([s, h]) => {
      const q = frame(s), e = edge(s), sway = up ? 0 : flex * h * (beat(s - .12) - beat(s)) * 9;
      return flat(along(at(s), [q.u, e + Math.sign(e) * h], [q.r, sway]));
    });
    const corners = points => points.flatMap((p, i) => (p[2] ? [i] : []));
    const middle = [...(spec.dorsal || []).map(f => [f, top]), ...(spec.anal || []).map(f => [f, s => -bottom(s)])], ribs = [];
    const sheets = new Map();                                                     // outlines by colour
    const add = (fill, item) => sheets.set(fill, [...(sheets.get(fill) || []), item]);
    for (const [f, edge] of middle) {
      add(f.fill ? c[f.fill] : c.fin, { points: plate(f.points, edge, f.flex), corners: corners(f.points) });
      if (f.rays && fine) {                                                       // from the root to the rim
        const rim = f.points.filter(p => p[1] > .01), s0 = f.points[0][0], s1 = f.points[f.points.length - 1][0];
        for (let i = 0; i < f.rays; i++) { const t = (i + .7) / (f.rays + .4), r = rim[Math.min(rim.length - 1, Math.floor(t * rim.length))]; ribs.push(plate([[lerp(s0, s1, t), -.01], [r[0], r[1] * .86]], edge, f.flex)); }
      }
    }
    // tail: the same wave goes on through it, so it lags behind the body and bends. (A whale's lies flat)
    const upright = ([x, y]) => flat(along(at(1 + x), [frame(1 + x).u, y])), level = ([x, z]) => flat(along(at(1 + x), [frame(1 + x).r, z]));
    if (spec.tail) add(c.tail || c.fin, { points: spec.tail.map(upright), corners: corners(spec.tail) });
    if (spec.tailRays && fine) ribs.push(...spec.tailRays.map(l => l.map(upright)));
    [...sheets].forEach(([fill, items], i) => g.shapes(`fins${i}`, items, { fill, stroke: c.edge, width: .012, join: 'round', opacity: c.sheer }));
    if (ribs.length) g.lines('rays', ribs, { stroke: c.ray, width: .009, opacity: .7 });
    if (flukes.length) g.shape('flukes', flukes.map(level), { corners: corners(flukes), fill: c.tail || c.fin, stroke: c.edge, width: .012, join: 'round' });

    // paired fins. The one on the far side is drawn behind the body
    const pairs = (spec.paired || []).flatMap((f, i) => [1, -1].map(sgn => {
      const A = frame(f.s), root = skin(body.at(f.s), sgn * rad(f.angle), .9), beats = f.beat || 1, t = E.TAU * (phase * beats + (f.late || .1));
      const swingA = rad(f.out + f.swing * Math.sin(t)), sweep = rad(f.sweep + (f.row || 0) * Math.cos(t));
      const back = along([0, 0, 0], [A.f, -Math.cos(swingA) * Math.cos(sweep)], [A.r, sgn * Math.sin(swingA)], [A.u, -Math.cos(swingA) * Math.sin(sweep)]);
      const wide = E.unit(along([0, 0, 0], [A.f, Math.sin(sweep)], [A.u, -Math.cos(sweep)])), late = Math.sin(t - 1.1);           // the rim bends after the root
      const point = ([x, y]) => flat(along(root, [back, x], [wide, y], [A.r, -sgn * f.swing / 55 * late * x * x]));
      return { f, sgn, name: `pair${i}${sgn > 0 ? 'r' : 'l'}`, points: f.points.map(point), ribs: (f.ribs || []).map(l => l.map(point)) };
    }));
    const fins = (p, where, on) => {
      if (!turning && !on) return;
      g.shape(`${p.name}${where}`, p.points, { corners: corners(p.f.points), on, fill: p.f.fill ? c[p.f.fill] : c.paired || c.fin, stroke: c.edge, width: .011, join: 'round', opacity: where === 'back' ? undefined : p.f.opacity });
      if (p.ribs.length && fine) g.lines(`${p.name}${where}ribs`, p.ribs, { on, stroke: c.ray, width: .009, opacity: .7 });
    };
    const before = p => E.dot(E.normal(body, p.f.s, p.sgn * rad(p.f.angle)), cam.toward) > 0;       // is its root on the side we see?
    pairs.forEach(p => fins(p, 'back', !before(p)));

    // the body
    const skinOf = (Q, k) => onSkin(body, cam, Q, k);
    const both = (draw, name) => [1, -1].forEach(sgn => draw(name + (sgn > 0 ? 'r' : 'l'), sgn));      // (the far side too: one sees a little of it over the back)
    const shows = (s, a) => E.dot(E.normal(body, s, a), cam.toward) > .08;            // that part of the skin faces the viewer
    const cut = spec.stiff ? 0 : Math.round((spec.front || .42) * 20) / 20;        // where its front ends (a stiff one never hides its rear behind its head)
    const tools = { shows, g, body, cam, skinOf, both, turning, flat, frame, at, phase, wave, c, top, bottom, side, fine, yaw, cut };
    if (spec.loose) spec.loose(tools, 'back');
    const tubeOf = (to, n, less = 0) => E.sweep(cam, Array.from({ length: n }, (_, i) => { const q = body.at(to * i / (n - 1)); return { ...q, h: Math.max(.001, (q.top + q.bottom) / 2 - less), w: Math.max(.001, q.side - less) }; }), { tip: !less }).points;
    g.shape('body', spec.long ? tubeOf(1, 15) : outline(cam, [body.mesh], fine ? spec.points || 22 : 14, null, true, [body.at(0).p]), { fill: c.body, stroke: c.line, width: .016 });
    // what is drawn on it. In a turn the head comes before the rear, so the marks of the rear are first, then the front of the body once more (a
    // little smaller, so that its outline stays), then the marks of the front
    if (spec.marks && !(turning && !spec.stiff)) spec.marks(tools, 'all');
    if (turning && !spec.stiff) {
      const less = .011, slim = q => ({ ...q, top: Math.max(.001, q.top - less), bottom: Math.max(.001, q.bottom - less), side: Math.max(.001, q.side - less) });
      const thick = body.sections.filter((q, i) => i <= cut * 20 + .5 && q.top + q.bottom > .045).map(q => Array.from({ length: 16 }, (_, j) => skin(slim(q), j / 16 * E.TAU)));
      if (spec.marks) spec.marks(tools, 'rear');
      g.shape('front', spec.long ? tubeOf(cut, 7, less) : outline(cam, [thick], fine ? 16 : 12), { corners: spec.long ? [6, 7] : [], on: Math.abs(Math.cos(yaw(0))) < .9, fill: c.body });
      if (spec.marks) spec.marks(tools, 'front');
    }
    if (spec.loose) spec.loose(tools, 'front');
    pairs.forEach(p => fins(p, 'front', before(p)));
    if (spec.cargo) spec.load(tools);

    // face: gill cover, mouth, eyes. Each sits on its side of the head and narrows as that side turns away
    const facing = (s, a) => clamp(E.dot(E.normal(body, s, a), cam.toward));
    if (spec.gill && fine) both((id, sgn) => { const [s, a, b, bend] = spec.gill; g.lines(id, [skinOf([0, .33, .67, 1].map(t => [s + bend * Math.sin(Math.PI * t), sgn * rad(lerp(a, b, t))]))], { on: facing(s, sgn * rad((a + b) / 2)) > .12, stroke: c.line, width: .014, opacity: .6 }); }, 'gill');
    if (spec.mouth) both((id, sgn) => { const [s, a] = spec.mouth[spec.mouth.length >> 1]; g.lines(id, [skinOf(spec.mouth.map(([s, a]) => [s, sgn * rad(a)]))], { on: facing(s, sgn * rad(a)) > 0, stroke: c.line, width: .016 }); }, 'mouth');
    both((id, sgn) => {
      const { s, angle, r, iris = '#F8FAFC', pupil = .62, look = .14 } = spec.eye, a = sgn * rad(angle), f = facing(s, a), w = Math.min(1, f * 1.25);
      g.stamp(id, flat(skin(body.at(s), a, 1)), [sgn * w, 1], [[0, 0, r * 1.18, c.line], [0, 0, r, c.iris || iris], [0, 0, r * pupil, '#0B0F14'], [look * r - .2 * r, -.28 * r, r * .24, '#ffffff']], { on: f > .1 });
    }, 'eye');
  };
}

module.exports = { fish, paint };
