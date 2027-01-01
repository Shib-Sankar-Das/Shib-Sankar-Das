// profile mod (new file): which way each animal takes through the tank, and where on it it is when the picture appears, so that
// the animals and their labels hide each other as little as possible while the picture is being watched.
'use strict';

const { lerp } = require('./engine');

// the moments that count (seconds): the first two minutes; the first one three times as much, for that is when most people look
const WATCHED = Array.from({ length: 48 }, (_, i) => 1 + 2.5 * i), COUNTS = WATCHED.map(t => (t < 60 ? 3 : 1));
const ROUNDS = 2;          // each may choose again when it can see where the others are
const FINE = 4;            // places worked out for a bar

/** How much of one box lies under another one (0..1). */
function hidden(under, over) {
  const w = Math.min(under[2], over[2]) - Math.max(under[0], over[0]), h = Math.min(under[3], over[3]) - Math.max(under[1], over[1]);
  return w > 0 && h > 0 ? w * h / ((under[2] - under[0]) * (under[3] - under[1])) : 0;
}

/**
 * How much it harms the picture that one animal is in front of another. Each is given by its boxes, the label last. A label can
 * no longer be read once a third of it is covered. An animal may lose a little behind a label, but the more of it is gone, the
 * worse it gets. Two animals that pass each other do the least harm: that is what animals do.
 */
function hides(front, back) {
  const last = front.length - 1, parts = back.length - 1;
  let harm = 0;
  for (let k = 0; k <= last; k++) {
    harm += Math.min(1, 3 * hidden(back[parts], front[k]));
    for (let i = 0; i < parts; i++) { const h = hidden(back[i], front[k]); harm += (k === last ? h + 9 * h * h : 0.5 * h) / parts; }
  }
  return harm;
}

/**
 * @param {{boxesAt?:(t:number)=>number[][], scores?:object[], box?:number[], label?:number[], first?:number}[]} animals  in the order in
 *   which they are drawn: the later ones are in front. One with `boxesAt` has its place already; each of the others takes one of
 *   its `scores` (score.js), from one of its bars on. box, label: [left, top, right, bottom] about its middle; first: where on
 *   its way it would like to start (0..1)
 * @returns {({score:object, start:number}|undefined)[]}
 */
function arrange(animals) {
  const M = WATCHED.length, where = animals.map(a => a.boxesAt && WATCHED.map(a.boxesAt)), chosen = animals.map(() => undefined);
  const tables = animals.map(a => a.scores && a.scores.map(s => Array.from({ length: s.bars * FINE }, (_, i) => s.positionAt(i / (s.bars * FINE)))));
  // the box round everything of an animal at each moment: most of them are far apart, which this tells at once
  const round = boxes => [0, 1, 2, 3].map(k => (k < 2 ? Math.min : Math.max)(...boxes.map(b => b[k]))), all = new Float64Array(animals.length * M * 4).fill(NaN);
  const note = me => where[me].forEach((boxes, i) => all.set(round(boxes), (me * M + i) * 4));
  const choose = me => {
    const { scores, box, label, first } = animals[me], own = [box, label], [left, top, right, bottom] = round(own);
    const at = (x, y) => own.map(b => [x + b[0], y + b[1], x + b[2], y + b[3]]);
    let best = { harm: Infinity };
    scores.forEach((score, way) => {
      const table = tables[me][way], n = table.length, later = WATCHED.map(t => t / score.seconds * n);
      const middle = (start, i) => { const t = start * FINE + later[i], j = Math.floor(t), a = table[j % n], b = table[(j + 1) % n]; return [lerp(a.x, b.x, t - j), lerp(a.y, b.y, t - j)]; };
      for (let k = 0; k < score.bars && best.harm > 0; k++) {
        const start = (Math.floor(first * score.bars) + k) % score.bars;
        let harm = 0;
        for (let i = 0; i < M && harm < best.harm; i++) {
          const [x, y] = middle(start, i);
          let mine;
          for (let other = 0, q = i * 4; other < animals.length; other++, q += M * 4) {
            if (other !== me && all[q] < x + right && all[q + 2] > x + left && all[q + 1] < y + bottom && all[q + 3] > y + top) {
              mine ||= at(x, y);
              harm += COUNTS[i] * (other < me ? hides(mine, where[other][i]) : hides(where[other][i], mine));
            }
          }
        }
        if (harm < best.harm) best = { harm, score, start, boxes: () => WATCHED.map((_, i) => at(...middle(start, i))) };
      }
    });
    where[me] = best.boxes();
    note(me);
    chosen[me] = { score: best.score, start: best.start };
  };
  animals.forEach((a, me) => { if (where[me]) note(me); });
  for (let r = 0; r < ROUNDS; r++) animals.forEach((a, me) => { if (a.scores) choose(me); });
  return chosen;
}

module.exports = { arrange };
