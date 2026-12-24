// profile mod (new file): shading cut to shape in advance. Stones, the chest, the ship and others get their dark side
// from a shape clipped to their outline. The browser would make a mask for each of them in every frame, though nothing
// about them ever changes; with the clipped shape worked out here, it only has to fill an outline.
'use strict';

const TOLERANCE = 0.05;                  // a curve becomes straight lines that stay this close to it (drawing units)
const NUDGE = [0.0123, 0.0087];          // so that no two edges lie exactly on each other
const COUNT = { M: 2, L: 2, H: 1, V: 1, C: 6, Q: 4, Z: 0 };                // numbers per segment
const f1 = v => { const r = Math.round(v * 10) / 10; return r === 0 ? 0 : r; };

/** The outlines (lists of points) in path data, or null if there is a segment this file does not know. */
function pathOutlines(d) {
  const all = [];
  let line = [], x = 0, y = 0;
  const curve = (p, bend) => {           // Bézier points from (x, y) on; `bend` says how many lines it takes
    const n = Math.max(1, Math.ceil(Math.sqrt(bend / (8 * TOLERANCE))));
    for (let i = 1; i <= n; i++) {
      let q = p;
      while (q.length > 1) q = q.slice(1).map((b, k) => [0, 1].map(c => q[k][c] + (b[c] - q[k][c]) * i / n));
      line.push(q[0]);
    }
  };
  const bent = (a, b, c) => Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]);
  for (const [, letter, list] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toUpperCase(), n = COUNT[kind], v = (list.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (n === undefined) return null;
    if (kind === 'Z') { if (line.length) [x, y] = line[0]; continue; }
    for (let i = 0; i + n <= v.length; i += n) {
      const [ox, oy] = letter === kind ? [0, 0] : [x, y], q = v.slice(i, i + n);
      if (kind === 'H') x = q[0] + ox;
      else if (kind === 'V') y = q[0] + oy;
      else {
        const p = [[x, y]];
        for (let k = 0; k < n; k += 2) p.push([q[k] + ox, q[k + 1] + oy]);
        [x, y] = p[p.length - 1];
        if (kind === 'M' && i === 0) { line = []; all.push(line); }
        if (kind === 'C') { curve(p, 6 * Math.max(bent(p[0], p[1], p[2]), bent(p[1], p[2], p[3]))); continue; }
        if (kind === 'Q') { curve(p, 2 * bent(p[0], p[1], p[2])); continue; }
      }
      line.push([x, y]);
    }
  }
  return all;
}

function outlinesOf(tag, attributes) {
  const value = name => (attributes.match(new RegExp(` ${name}="([^"]*)"`)) || [])[1], number = name => +(value(name) || 0);
  if (/ (transform|stroke|opacity)=/.test(attributes)) return null;
  if (tag === 'path') return pathOutlines(value('d'));
  if (tag === 'rect') {
    const x = number('x'), y = number('y'), r = x + number('width'), b = y + number('height');
    return [[[x, y], [r, y], [r, b], [x, b]]];
  }
  const rx = number(tag === 'circle' ? 'r' : 'rx'), ry = number(tag === 'circle' ? 'r' : 'ry'), n = Math.ceil(Math.PI / Math.acos(1 - TOLERANCE / Math.max(rx, ry)));
  return [Array.from({ length: n }, (_, i) => [number('cx') + rx * Math.cos(2 * Math.PI * i / n), number('cy') + ry * Math.sin(2 * Math.PI * i / n)])];
}

const area = p => p.reduce((sum, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return sum + (x * v - u * y) / 2; }, 0);
const holds = (p, [x, y]) => p.reduce((odd, [x0, y0], i) => {
  const [x1, y1] = p[(i + 1) % p.length];
  return (y0 > y) !== (y1 > y) && x < x0 + (y - y0) / (y1 - y0) * (x1 - x0) ? !odd : odd;
}, false);

/**
 * The part two outlines have in common, or null if it cannot be told. Both are cut where they cross; the pieces of
 * each that lie inside the other are the outline of what they share.
 */
function common(a, b) {
  const cuts = [a.map(() => []), b.map(() => [])];
  let crossings = 0;
  a.forEach((p, i) => b.forEach((r, j) => {
    const q = a[(i + 1) % a.length], s = b[(j + 1) % b.length], dx = q[0] - p[0], dy = q[1] - p[1], ex = s[0] - r[0], ey = s[1] - r[1];
    const slope = dx * ey - dy * ex, t = ((r[0] - p[0]) * ey - (r[1] - p[1]) * ex) / slope, u = ((r[0] - p[0]) * dy - (r[1] - p[1]) * dx) / slope;
    if (!(t > 0 && t < 1 && u > 0 && u < 1)) return;
    const point = [p[0] + t * dx, p[1] + t * dy];
    cuts[0][i].push([t, point]); cuts[1][j].push([u, point]); crossings++;
  }));
  if (!crossings) return holds(b, a[0]) ? [a] : holds(a, b[0]) ? [b] : [];
  const next = new Map();                // where the outline goes on from each point
  let forked = false;
  [[a, b], [b, a]].forEach(([line, other], k) => line.forEach((start, i) => {
    const stops = [start, ...cuts[k][i].sort((m, n) => m[0] - n[0]).map(c => c[1]), line[(i + 1) % line.length]];
    for (let j = 0; j + 1 < stops.length; j++) {
      const [m, n] = [stops[j], stops[j + 1]];
      if (!holds(other, [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2])) continue;
      forked ||= next.has(m);
      next.set(m, n);
    }
  }));
  const loops = [];
  while (next.size && !forked) {
    const first = next.keys().next().value, loop = [];
    let at = first;
    while (next.has(at)) { loop.push(at); const to = next.get(at); next.delete(at); at = to; }
    if (at !== first) return null;
    loops.push(loop);
  }
  return forked ? null : loops;
}

/** One shape clipped to the outlines of a mask, as a path; null if it has to stay as it is. */
function clipped(tag, attributes, mask) {
  const shape = outlinesOf(tag, attributes), fill = (attributes.match(/ fill="[^"]*"/) || [''])[0];
  if (!shape || !mask) return null;
  if (shape.every(p => mask.some(m => p.every(q => holds(m, q)) && (common(p, m) || [])[0] === p))) return `<${tag}${attributes}/>`;     // nothing to clip
  if (/ rx=/.test(attributes) && tag === 'rect') return null;
  const same = p => (area(p) < 0 ? [...p].reverse() : p);          // both must run the same way round
  const parts = shape.flatMap(p => mask.map(m => common(same(p.map(([x, y]) => [x + NUDGE[0], y + NUDGE[1]])), same(m))));
  if (parts.includes(null)) return null;
  const d = parts.flat().map(loop => {
    const points = loop.map(p => p.map(f1).join(' ')).filter((p, i, all) => p !== all[(i + 1) % all.length]);
    return points.length > 2 ? `M${points[0]}L${points.slice(1).join(' ')}Z` : '';
  }).join('').replace(/ -/g, '-');
  return d && `<path d="${d}"${fill}/>`;
}

/**
 * @param {string} markup  drawings in which `clip-path` cuts still shapes to the outline of others
 * @returns {string} the same picture without the clip paths (but for those this file cannot work out)
 */
function cutToShape(markup) {
  const SHAPE = /<(path|rect|circle|ellipse)( [^>]*?)\/>/g, MASK = /<clipPath id="([^"]+)">([\s\S]*?)<\/clipPath>/g;
  const masks = new Map([...markup.matchAll(MASK)].map(([, id, shapes]) => {
    const outlines = [...shapes.matchAll(SHAPE)].map(([, tag, attributes]) => outlinesOf(tag, attributes));
    return [id, outlines.includes(null) ? null : outlines.flat()];
  }));
  const needed = new Set();
  const cut = (id, all, shapes) => {
    const done = [...shapes.matchAll(SHAPE)].map(([, tag, attributes]) => clipped(tag, attributes, masks.get(id)));
    if (!done.includes(null) && !shapes.replace(SHAPE, '').trim()) return done.join('');
    needed.add(id);
    return all;
  };
  return markup
    .replace(/<g clip-path="url\(#([^")]+)\)">([\s\S]*?)<\/g>/g, (all, id, shapes) => cut(id, all, shapes))
    .replace(/<(path|rect|circle|ellipse)( [^>]*?) clip-path="url\(#([^")]+)\)"([^>]*?)\/>/g, (all, tag, before, id, after) => cut(id, all, `<${tag}${before}${after}/>`))
    .replace(MASK, (all, id) => (needed.has(id) ? all : ''));
}

module.exports = { cutToShape, pathOutlines, common, area };
