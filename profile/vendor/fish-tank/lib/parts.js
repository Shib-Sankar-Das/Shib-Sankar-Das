// profile mod (new file): which shapes of a drawing belong to which part of the body. A fish bends and turns in
// parts (tail, middle, front). Drawing all of it once per part, cut to size, made the browser draw three fish for
// every one it shows; sorted like this, only the shapes that lie across a joint are drawn more than once.
'use strict';

const ANYWHERE = [-Infinity, Infinity];
const COUNT = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, Z: 0 };      // numbers per segment

/** Leftmost and rightmost x of path data. Curves count with their control points, so this is never too narrow. */
function pathSpan(d) {
  let x = 0, first = 0, control = null, lo = Infinity, hi = -Infinity;
  const see = v => { lo = Math.min(lo, v); hi = Math.max(hi, v); return v; };
  for (const [, letter, list] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const kind = letter.toUpperCase(), n = COUNT[kind], v = (list.match(/-?\d*\.?\d+/g) || []).map(Number);
    if (n === undefined) return ANYWHERE;                                    // an arc
    if (kind === 'Z') x = first;
    for (let i = 0; n && i + n <= v.length; i += n) {
      if (kind === 'V') { control = null; continue; }
      const from = letter === kind ? 0 : x, xs = [];
      for (let k = 0; k < n; k += 2) xs.push(see(v[i + k] + from));
      if ('ST'.includes(kind) && control !== null) see(2 * x - control);     // the control point these two leave out
      control = kind === 'T' ? (control === null ? x : 2 * x - control) : xs.length > 1 ? xs[xs.length - 2] : null;
      x = xs[xs.length - 1];
      if (kind === 'M' && i === 0) first = x;
    }
  }
  return [lo, hi];
}

function shapeSpan(tag, attributes) {
  if (attributes.includes(' transform=')) return ANYWHERE;
  const value = name => (attributes.match(new RegExp(` ${name}="([^"]*)"`)) || [])[1];
  const number = name => +(value(name) || 0);
  let span = ANYWHERE;
  if (tag === 'path') span = pathSpan(value('d'));
  else if (tag === 'circle') span = [number('cx') - number('r'), number('cx') + number('r')];
  else if (tag === 'ellipse') span = [number('cx') - number('rx'), number('cx') + number('rx')];
  else if (tag === 'rect') span = [number('x'), number('x') + number('width')];
  const margin = 0.3 + (value('stroke') ? 2 * (number('stroke-width') || 1) : 0);   // (a sharp corner of a line reaches out)
  return [span[0] - margin, span[1] + margin];
}

/**
 * @param {string} markup      a fish from lib/species.js: one <g> of paths, circles, ellipses and rects
 * @param {number[][]} parts   left and right limit of each part, in the coordinates of the drawing
 * @returns {string[]}         the shapes that reach into each part, in their order
 */
function sortShapes(markup, parts) {
  const shapes = [...markup.matchAll(/<(path|circle|ellipse|rect)( [^>]*?)\/>/g)].map(([text, tag, attributes]) => [text, shapeSpan(tag, attributes)]);
  return parts.map(([left, right]) => shapes.filter(([, [lo, hi]]) => hi > left && lo < right).map(([text]) => text).join(''));
}

module.exports = { sortShapes, pathSpan, shapeSpan };
