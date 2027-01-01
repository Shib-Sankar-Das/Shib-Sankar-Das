// profile mod (new file): the moments of a movement become the keyframes of an SVG animation.
//
// An animal draws itself on a Sheet for one moment: shapes, lines, dots and stamps, each with a name that stays the same
// from moment to moment. `still` shows one moment, `moving` animates them all. To keep the picture small, everything is written in
// whole numbers (one is UNIT of a pixel), and a moment that lies on the straight way between two others is left out.
'use strict';

const { pathData, ovalData, num, rgb } = require('./engine');

const UNIT = 0.2;
const STYLE = { fill: 'fill', stroke: 'stroke', width: 'stroke-width', opacity: 'opacity', fillOpacity: 'fill-opacity', cap: 'stroke-linecap', join: 'stroke-linejoin' };
const round2 = v => +v.toFixed(2);

class Sheet {
  constructor() { this.parts = new Map(); this.defs = new Map(); this.fine = true; }
  put(id, part) { if (this.parts.has(id)) throw new Error(`two parts are called ${id}`); this.parts.set(id, part); return this; }
  /** A filled outline through the points P. `corners`: where it has a sharp corner; `on`: false = not to be seen now. */
  shape(id, P, { corners = [], on = true, ...style }) { return this.put(id, { lines: [P], corners: [corners], closed: true, on, style }); }
  /** Several outlines that look the same, in one path. items: [{points, corners}] */
  shapes(id, items, { on = true, ...style }) { return this.put(id, { lines: items.map(i => i.points), corners: items.map(i => i.corners || []), closed: true, on, style }); }
  /** Smooth strokes, all in one path. */
  lines(id, lines, { on = true, corners = [], ...style }) { return this.put(id, { lines, corners: lines.map(() => corners), closed: false, on, style: { fill: 'none', cap: 'round', ...style } }); }
  /** Round dots of one size (radius r), all in one path. */
  dots(id, points, r, { on = true, fill, ...style }) { return this.put(id, { dots: points, r, on, style: { fill: 'none', stroke: fill, width: 2 * r, cap: 'round', ...style } }); }
  /** Ovals: [[x, y, rx, ry], …], all in one path. */
  ovals(id, list, { on = true, ...style }) { return this.put(id, { ovals: list, on, style }); }
  /** A small drawing that stays the same and is only moved and squeezed: circles [[x, y, r, fill, ry?], …] about a point. */
  stamp(id, [x, y], [sx, sy], circles, { on = true, turn = 0 } = {}) { return this.put(id, { stamp: circles, at: [x, y, sx, sy, turn], on, style: {} }); }
  /** A colour that runs from top to bottom (or along any line): returns the fill for it. stops: [[offset, colour, opacity?], …] */
  shade(name, [x1, y1, x2, y2], stops) { this.defs.set(name, { box: [x1, y1, x2, y2], stops }); return `url(#@${name})`; }
  glow(name, [cx, cy, r], stops) { this.defs.set(name, { circle: [cx, cy, r], stops }); return `url(#@${name})`; }
}

const dataOf = (part, k) => (part.ovals ? part.ovals.map(o => ovalData(...o.map(v => v * k))).join('')
  : part.dots ? part.dots.map(([x, y]) => `M${Math.round(x * k)} ${Math.round(y * k)}h0`.replace(' -', '-')).join('')
    : part.lines.map((l, i) => pathData(l.map(([x, y]) => [x * k, y * k]), { closed: part.closed, corners: part.corners[i] })).join(''));
const numbersOf = part => (part.ovals ? part.ovals.flat() : part.dots ? part.dots.flat() : part.stamp ? part.at.slice(0, 2) : part.lines.flat(2));
const attributes = (style, k) => Object.entries(style).filter(([key, v]) => STYLE[key] && v !== undefined)
  .map(([key, v]) => ` ${STYLE[key]}="${key === 'width' ? num(Math.max(1.4, v * k)) : typeof v === 'number' ? round2(v) : v}"`).join('');
const circles = (list, k) => list.map(([x, y, r, fill, ry]) => (ry === undefined ? `<circle${x ? ` cx="${num(x * k)}"` : ''}${y ? ` cy="${num(y * k)}"` : ''} r="${num(r * k)}" fill="${fill}"/>`
  : `<ellipse${x ? ` cx="${num(x * k)}"` : ''}${y ? ` cy="${num(y * k)}"` : ''} rx="${num(r * k)}" ry="${num(ry * k)}" fill="${fill}"/>`)).join('');

function definitions(sheets, k, prefix) {
  const all = new Map(sheets.flatMap(s => [...s.defs]));
  return [...all].map(([name, { box, circle, stops }]) => {
    const inner = stops.map(([o, c, a]) => `<stop offset="${num(o * 100)}%" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('');
    return box ? `<linearGradient id="${prefix}${name}" gradientUnits="userSpaceOnUse" x1="${num(box[0] * k)}" y1="${num(box[1] * k)}" x2="${num(box[2] * k)}" y2="${num(box[3] * k)}">${inner}</linearGradient>`
      : `<radialGradient id="${prefix}${name}" gradientUnits="userSpaceOnUse" cx="${num(circle[0] * k)}" cy="${num(circle[1] * k)}" r="${num(circle[2] * k)}">${inner}</radialGradient>`;
  }).join('');
}

/** One moment as markup. */
function still(sheet, scale = 1, prefix = 'x-') {
  const k = scale / UNIT, body = [...sheet.parts.values()].filter(p => p.on).map(p => (p.stamp
    ? `<g transform="translate(${num(p.at[0] * k)} ${num(p.at[1] * k)}) rotate(${num(p.at[4])}) scale(${round2(p.at[2])} ${round2(p.at[3])})">${circles(p.stamp, k)}</g>` : `<path d="${dataOf(p, k)}"${attributes(p.style, k)}/>`)).join('');
  return `<g transform="scale(${UNIT})"><defs>${definitions([sheet], k, prefix)}</defs>${body.replace(/url\(#@/g, `url(#${prefix}`)}</g>`;
}

/**
 * Points an outline can do without: in every moment they lie (nearly) where a smooth line through their neighbours runs anyway.
 * So a small animal is drawn with few points and a big one with many.
 * @param {number[][][]} moments  the same outline in all moments (units)   @returns {number[]} places to keep
 */
function keep(moments, closed, corners, tolerance) {
  let list = moments[0].map((_, i) => i);
  const fixed = new Set(closed ? corners : [0, list.length - 1, ...corners]);
  for (let pass = 0; pass < 3; pass++) {
    const n = list.length, out = new Set();
    for (let k = 0; k < n; k++) {
      if (n - out.size <= (closed ? 5 : 3)) break;
      if (fixed.has(list[k]) || out.has(k - 1) || (closed && k === n - 1 && out.has(0))) continue;
      // two neighbours on each side, but never across a corner
      const near = (d, count) => { const r = []; for (let j = k + d; r.length < count; j += d) { if (!closed && (j < 0 || j >= n)) break; const i = list[(j + n) % n]; r.push(i); if (fixed.has(i)) break; } return r; };
      const before = near(-1, 2), after = near(1, 2), around = [...before, ...after];
      if (!before.length || !after.length || around.length < 3) { if (!(before.length && after.length)) continue; }
      const far = moments.reduce((worst, P) => {
        if (worst > tolerance) return worst;
        const p = P[list[k]], t = i => Math.hypot(P[i][0] - p[0], P[i][1] - p[1]) || 1e-6, at = [], a0 = t(before[0]), b0 = t(after[0]);
        at.push(-a0); if (before[1] !== undefined) at.push(-a0 - Math.hypot(P[before[1]][0] - P[before[0]][0], P[before[1]][1] - P[before[0]][1]) - 1e-6);
        at.push(b0); if (after[1] !== undefined) at.push(b0 + Math.hypot(P[after[1]][0] - P[after[0]][0], P[after[1]][1] - P[after[0]][1]) + 1e-6);
        let x = 0, y = 0;
        around.forEach((i, m) => { let w = 1; at.forEach((v, j) => { if (j !== m) w *= -v / (at[m] - v); }); x += w * P[i][0]; y += w * P[i][1]; });
        return Math.max(worst, Math.hypot(x - p[0], y - p[1]));
      }, 0);
      if (far <= tolerance) out.add(k);
    }
    if (!out.size) break;
    list = list.filter((_, k) => !out.has(k));
  }
  return list;
}

const num3 = v => { const t = v.toFixed(4).replace(/\.?0+$/, '').replace(/^0\./, '.'); return t === '' ? '0' : t; };

/** Which of the moments a..b are needed: the others lie (nearly) on the way between their neighbours. */
function needed(rows, a, b, tolerance) {
  let far = 0, at = -1;
  for (let i = a + 1; i < b; i++) {
    const t = (i - a) / (b - a), e = rows[i].reduce((m, v, j) => Math.max(m, Math.abs(v - (rows[a][j] + (rows[b][j] - rows[a][j]) * t))), 0);
    if (e > far) { far = e; at = i; }
  }
  return far <= tolerance ? [a, b] : [...needed(rows, a, at, tolerance), ...needed(rows, at, b, tolerance).slice(1)];
}

/**
 * All moments as animated markup, in units (the caller scales it by UNIT).
 * @param {Sheet[]} sheets  the moments in order, evenly spread over the time; the last one is the end
 * @param {number} scale    px per model unit   @param {{dur:number, tolerance?:number}} o  seconds; how far (in units) a
 *   point may be from where it was drawn when a moment is left out
 */
function moving(sheets, scale, prefix, { dur, tolerance: TOLERANCE = 1.1 }) {
  const k = scale / UNIT, last = sheets.length - 1, ids = [];       // drawing order: that of the first moment a part is seen in
  sheets.forEach(s => { let at = 0; for (const id of s.parts.keys()) { const i = ids.indexOf(id); if (i < 0) ids.splice(at, 0, id); at = (i < 0 ? at : i) + 1; } });
  const clock = ` dur="${dur}s" repeatCount="indefinite"`;
  /** The values of one attribute, without the moments that are not needed. rows: numbers that tell how far apart two moments are */
  const track = (rows, text, attribute, tolerance = TOLERANCE, tag = 'animate') => {
    const shown = rows.map((r, i) => (r ? i : -1)).filter(i => i >= 0), runs = [];
    shown.forEach(i => { const run = runs[runs.length - 1]; if (run && run[1] === i - 1) run[1] = i; else runs.push([i, i]); });
    let stops = runs.flatMap(([a, b]) => (a === b ? [a] : needed(rows, a, b, tolerance)));
    if (new Set(stops.map(text)).size === 1) return { first: text(stops[0]), animation: '' };
    const at = stops.map(i => i);
    if (at[0] > 0) { at.unshift(0); stops.unshift(stops[0]); }
    if (at[at.length - 1] < last) { at.push(last); stops.push(stops[stops.length - 1]); }
    const even = at.length === last + 1;
    return { first: text(stops[0]), animation: `<${tag} attributeName="${attribute}" values="${stops.map(text).join(';')}"${even ? '' : ` keyTimes="${at.map(i => num3(i / last)).join(';')}"`}${clock}/>` };
  };
  const body = ids.map(id => {
    let parts = sheets.map(s => s.parts.get(id));
    const on = parts.map(p => !!(p && p.on)), some = parts.filter((p, i) => on[i]);
    if (!some.length) return '';
    if (some[0].lines) {
      const kept = some[0].lines.map((l, i) => (l.length < 5 ? null : keep(some.map(p => p.lines[i].map(([x, y]) => [x * k, y * k])), some[0].closed, some[0].corners[i], TOLERANCE * .8)));
      parts = parts.map(p => p && p.lines && p.on ? { ...p, lines: p.lines.map((l, i) => (kept[i] ? kept[i].map(j => l[j]) : l)), corners: p.corners.map((c, i) => (kept[i] ? c.map(j => kept[i].indexOf(j)) : c)) } : p);
    }
    const first = parts.find((p, i) => on[i]), rows = parts.map((p, i) => (on[i] ? numbersOf(p).map(v => v * k) : null));
    const few = on.map((v, i) => i === 0 || v !== on[i - 1]);
    const flicker = on.every(Boolean) ? '' : `<animate attributeName="display" calcMode="discrete" values="${on.filter((_, i) => few[i]).map(v => (v ? 'inline' : 'none')).join(';')}"` +
      ` keyTimes="${on.map((_, i) => i).filter(i => few[i]).map(i => num3(Math.max(0, i - (on[i] && i ? .5 : i ? .5 : 0)) / last)).join(';')}"${clock}/>`;
    if (first.stamp) {
      const move = track(rows, i => `${Math.round(rows[i][0])} ${Math.round(rows[i][1])}`.replace(' -', '-'), 'transform', TOLERANCE, 'animateTransform');
      const shape = (c, n) => parts.map((p, i) => (on[i] ? c(p.at).map(v => v * n) : null));
      const turnRows = shape(a => [a[4]], .3), sizeRows = shape(a => [a[2], a[3]], 20), two = v => num3(round2(v));
      const turn = track(turnRows, i => `${Math.round(parts[i].at[4])}`, 'transform', TOLERANCE, 'animateTransform'), squeeze = track(sizeRows, i => `${two(parts[i].at[2])} ${two(parts[i].at[3])}`, 'transform', TOLERANCE, 'animateTransform');
      const typed = (a, type) => a.replace('attributeName="transform"', `attributeName="transform" type="${type}"`);
      let inner = circles(first.stamp, k);
      if (squeeze.animation) inner = `<g>${typed(squeeze.animation, 'scale')}${inner}</g>`;
      else if (squeeze.first !== '1 1') inner = `<g transform="scale(${squeeze.first})">${inner}</g>`;
      if (turn.animation) inner = `<g>${typed(turn.animation, 'rotate')}${inner}</g>`;
      else if (turn.first !== '0') inner = `<g transform="rotate(${turn.first})">${inner}</g>`;
      return `<g${move.animation ? '' : ` transform="translate(${move.first})"`}>${flicker}${typed(move.animation, 'translate')}${inner}</g>`;
    }
    // (a limb that comes round from the far side gets lighter on the way)
    const tone = parts.every((p, i) => !on[i] || p.style.fill === first.style.fill) ? '' : track(parts.map((p, i) => (on[i] ? rgb(p.style.fill) : null)), i => parts[i].style.fill, 'fill', 10).animation;
    const d = track(rows, i => dataOf(parts[i], k), 'd'), inside = d.animation + tone + flicker;
    return `<path d="${d.first}"${attributes(first.style, k)}${inside ? `>${inside}</path>` : '/>'}`;
  }).filter(Boolean).join('\n          ');
  return { body: body.replace(/url\(#@/g, `url(#${prefix}`), defs: definitions(sheets, k, prefix) };
}

/** What a moment covers: its box [x0, y0, x1, y1] and, if asked for, its painted area, in model units. */
function measure(sheet, painted = true) {
  const P = [], polygons = [], oval = (x, y, rx, ry) => polygons.push(Array.from({ length: 12 }, (_, i) => [x + rx * Math.cos(i * Math.PI / 6), y + ry * Math.sin(i * Math.PI / 6)]));
  for (const p of sheet.parts.values()) {
    if (!p.on || p.style.ghost) continue;
    if (p.ovals) p.ovals.forEach(o => oval(...o));
    else if (p.stamp) p.stamp.forEach(([x, y, r]) => oval(p.at[0] + x * p.at[2], p.at[1] + y * p.at[3], r * p.at[2], r * p.at[3]));
    else if (p.dots) p.dots.forEach(([x, y]) => oval(x, y, p.r, p.r));
    else for (const l of p.lines) { if (p.closed) polygons.push(l); P.push(...l); }
  }
  polygons.forEach(q => P.push(...q));
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  if (!painted) return { box };
  const N = 90, dx = (box[2] - box[0]) / N, dy = (box[3] - box[1]) / N;
  let covered = 0;
  for (let i = 0; i < N; i++) {
    const y = box[1] + (i + .5) * dy, row = new Uint8Array(N);
    for (const q of polygons) {
      const cuts = [];
      q.forEach(([xa, ya], j) => { const [xb, yb] = q[(j + 1) % q.length]; if ((ya > y) !== (yb > y)) cuts.push([xa + (y - ya) / (yb - ya) * (xb - xa), yb > ya ? 1 : -1]); });
      cuts.sort((a, b) => a[0] - b[0]);
      let turn = 0;
      cuts.forEach(([x, w], j) => { turn += w; if (turn && cuts[j + 1]) for (let c = Math.max(0, Math.ceil((x - box[0]) / dx - .5)); c < N && box[0] + (c + .5) * dx < cuts[j + 1][0]; c++) row[c] = 1; });
    }
    covered += row.reduce((a, b) => a + b, 0);
  }
  return { box, area: covered * dx * dy };
}

module.exports = { Sheet, still, moving, measure, num3, UNIT };
