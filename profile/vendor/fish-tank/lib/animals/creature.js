// profile mod (new file): one animal of the tank as an SVG group: its movements (bake.js) played by its score (score.js).
'use strict';

const { Sheet, moving, measure, UNIT } = require('./bake');
const { swimmer, walker, drifter } = require('./score');

const r1 = v => +v.toFixed(1), r2 = v => +v.toFixed(2);
const tight = s => s.replace(/(^|[;, ])(-?)0\.(?=\d)/g, '$1$2.');
const keys = list => list.map(v => tight(String(+v.toFixed(5)))).join(';');

/** The moments of each movement of an animal, from its beginning to its end. (Kept: they are needed to measure it, and again to draw it.) */
const kept = new WeakMap();
function moments(animal, fine) {
  const own = kept.get(animal) || {}, draw = m => { const g = new Sheet(); g.fine = fine; animal.pose(g, m); return g; };
  if (own[fine]) return own[fine];
  kept.set(animal, own);
  return own[fine] = Object.fromEntries(Object.entries(animal.clips).map(([name, clip]) => [name, { ...clip, sheets: Array.from({ length: clip.frames + 1 }, (_, i) => draw(clip.at(i / clip.frames))) }]));
}

/** Painted area and reach of an animal (model units), measured over its movements. `peak`: the top of its steam, if it has any. */
function size(animal) {
  const all = moments(animal, true), go = all.go.sheets.map(s => measure(s, false)), every = Object.values(all).flatMap(c => c.sheets.map(s => measure(s, false)));
  const ext = k => every.map(m => m.box[k]), some = [0, .25, .5, .75].map(t => measure(all.go.sheets[Math.floor(t * all.go.frames)]).area);
  return {
    area: some.reduce((a, v) => a + v, 0) / some.length,
    left: Math.max(...go.map(m => -m.box[0])), right: Math.max(...go.map(m => m.box[2])), top: -Math.min(...ext(1)), bottom: Math.max(...ext(3)),
    peak: -Math.min(...Object.values(all).flatMap(c => c.sheets.map(s => measure(s, false, true).box[1]))),
  };
}

/** How far an animal reaches from its middle (px). */
const reachOf = ({ size: m, scale: k }) => ({ left: m.left * k, right: m.right * k, top: m.top * k, bottom: m.bottom * k });

/** The ways it could take through the tank (score.js), and the box of its body about its middle. `o` as below. */
function ways(o) {
  const { animal, index, scale: k, width, height, rand, callout } = o, { bar } = animal, reach = reachOf(o), half = Math.max(reach.left, reach.right);
  const bounds = { minY: o.bounds.minY + reach.top, maxY: Math.min(o.bounds.maxY, height - Math.max(callout.below, o.clear) - reach.bottom) };
  const margin = Math.max(half + 6, callout.beside), plan = { width, height, bounds, margin, rand, bar, speed: animal.speed };
  const way = index => (animal.travel === 'walk' ? walker({ ...plan, index, range: [Math.max(o.range[0], margin), Math.min(o.range[1], width - margin)], y: o.ground, step: animal.step * k, turns: !!animal.clips.turn, sides: animal.sides !== false })
    : animal.travel === 'drift' ? drifter({ ...plan, index, tilt: animal.tilt }) : swimmer({ ...plan, index, steep: animal.steep, tilt: animal.tilt }));
  return { scores: Array.from({ length: 6 }, (_, i) => way(index + 101 * i)), box: [-half, -reach.top, half, reach.bottom] };
}

/**
 * @param {object} o
 * @param {object} o.animal   what it is: pose, clips, travel ('swim', 'walk' or 'drift'), bar … (animals.js)
 * @param {object} o.size     its measures (size() above)   @param {number} o.scale  px per model unit
 * @param {number} o.index    place of its language (seed)   @param {(k:string)=>string} o.id
 * @param {number} o.width    tank   @param {number} o.height   @param {{minY:number,maxY:number}} o.bounds  room of the swimmers: the
 *   highest point of their bodies, the lowest of their middles; they stay `clear` of the bottom
 * @param {number} o.ground   where walkers walk   @param {number[]} o.range  from where to where
 * @param {(edge:number, above?:number)=>string} o.pill   @param {(edge:number, above?:number)=>string} o.tip
 * @param {{score:object, start:number}} place  the way it takes, and the bar of it that it starts with (arrange.js)
 * @returns {string}  the group
 */
function renderCreature(o, { score, start }) {
  const { animal, index, scale: k, width, title, fade } = o, { bar } = animal, m = o.size, reach = reachOf(o), walks = animal.travel === 'walk';
  // (it starts on a bar, so the movements, which repeat every bar, need no shift)
  const loop = +score.seconds.toFixed(3), begin = -+(start * bar).toFixed(3), clock = `dur="${loop}s" begin="${begin}s" repeatCount="indefinite"`;

  // the movements, each shown while it is its turn; an animal that faces the other way is the mirror image
  const all = moments(animal, k * (m.left + m.right) * (800 / width) > 40), names = Object.keys(all), prefix = `${o.id(index)}-`;
  // what a beat does to its speed: it surges forward and slows down again (not while it turns: then it has no way to make)
  const surge = !animal.surge ? '' : `<animateTransform attributeName="transform" type="translate" values="${[...animal.surge, animal.surge[0]].map(p => p.map(v => Math.round(v * k / UNIT) || 0).join(' ')).join(';')}" dur="${+(bar / (all.go.beats || 1)).toFixed(4)}s" repeatCount="indefinite"/>`;
  let defs = '';
  const clips = names.map(name => {
    const c = all[name], seconds = +(bar / (c.beats || 1)).toFixed(4);
    const { body: still, defs: d } = moving(c.sheets, k, `${prefix}${name[0]}`, { dur: seconds, tolerance: c.once ? 3 : 1.6 }), body = name === 'go' && surge ? `<g>${surge}${still}</g>` : still;
    defs += d;
    if (names.length === 1) return body;
    const shown = score.steps.map(s => (s.clip === name ? 'inline' : 'none')), at = score.steps.map(s => s.from / score.bars);
    const few = shown.map((v, i) => i === 0 || v !== shown[i - 1]), show = shown.filter((_, i) => few[i]);
    return `<g><animate attributeName="display" calcMode="discrete" values="${show.join(';')}" keyTimes="${keys(at.filter((_, i) => few[i]))}" ${clock}/>
          ${body}</g>`;
  }).join('\n          ');
  const turns = score.steps.filter((s, i) => i === 0 || s.mirror !== score.steps[i - 1].mirror);
  const mirror = turns.length === 1 ? '' : `<animateTransform attributeName="transform" type="scale" calcMode="discrete" values="${turns.map(s => `${s.mirror} 1`).join(';')}" keyTimes="${keys(turns.map(s => s.from / score.bars))}" ${clock}/>`;
  const { motion } = score, move = motion.path
    ? `<animateMotion ${clock} calcMode="spline" keyPoints="${keys(motion.keyPoints)}" keyTimes="${keys(motion.keyTimes)}" keySplines="${motion.keySplines.join(';')}" path="${motion.path}"/>`
    : `<animateMotion ${clock} calcMode="linear" values="${motion.values.join(';')}" keyTimes="${keys(motion.keyTimes)}"/>`;
  const pitch = !score.pitch ? '' : `<animateTransform attributeName="transform" type="rotate" values="${tight(score.pitch.map(r1).join(';'))}" ${clock}/>`;
  const picture = `<g transform="scale(${UNIT})">${clips}</g>`, inner = mirror ? `<g>${mirror}${picture}</g>` : picture;
  return `
    <g class="fish" opacity="0">
      <title>${title}</title>
      ${fade}
      <defs>${defs}</defs>
      ${move}
      <g>${pitch}
        ${inner}
      </g>
      ${o.pill(reach.bottom)}
      ${o.tip(walks ? -reach.top : reach.bottom, walks)}
    </g>`;
}

module.exports = { renderCreature, ways, size, moments };
