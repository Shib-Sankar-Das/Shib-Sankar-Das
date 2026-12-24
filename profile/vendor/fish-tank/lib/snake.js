// profile mod (new file): Python swims as a banded sea snake, replacing upstream's block-built "python fish".
//
// It moves like a snake instead of a sprite that flips. The head follows a looping track: long, gently
// sloping runs joined by U-turns, with a sinuous S-curve laid along the whole track. Every body segment
// follows the same track a moment later (follow-the-leader, the way a snake's body passes through the
// points its head went through), so the S-bends flow down the body and the U-turns are swum round a curve.
// SMIL only (animateMotion + mpath), so it plays inside a README image.
'use strict';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const f2 = v => +v.toFixed(2);
const f1 = v => +v.toFixed(1);
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');

/**
 * Closed, smooth track for the snake's head: runs that alternate left/right, joined by semicircular U-turns
 * (up or down), with a sine wiggle laid along the track (weaker inside the U-turns so they stay clean).
 * @returns {{d: string, length: number, turns: number[], dir0: number, points: number[][]}}  SVG path (closed, starts
 *   heading along the first run), its length, the distance along it of every U-turn's apex, the first run's direction
 *   (±1), and evenly spaced points on it
 */
function buildSnakeTrack(index, width, { minY, maxY }, rand, { radius, amp, wavelength, bodyLength, margin = 70 }) {
  let seed = index * 733 + 41;
  const rnd = () => rand(seed++);
  const between = (a, b) => a + (b - a) * rnd();

  // --- x of every U-turn (same scheme as swim.js: alternating runs, the loop closes on the first x)
  const L = margin + radius, R = width - margin - radius;
  const minLeg = Math.max(140, bodyLength * 0.9);
  const legCount = 2 * (2 + Math.floor(rnd() * 2));                    // 4 or 6 runs
  const legLength = () => between(minLeg, (R - L) * 0.95);
  const xs = [between(L, R - minLeg)];
  for (let i = 1; i < legCount; i++) {
    const prev = xs[i - 1];
    if (i % 2) xs.push(clamp(prev + legLength(), (i === legCount - 1 ? Math.max(prev, xs[0]) : prev) + minLeg, R));
    else xs.push(clamp(prev - legLength(), L, prev - minLeg));
  }
  xs.push(xs[0]);
  const flip = rnd() < 0.5;
  const X = x => (flip ? width - x : x);

  // --- depth: each run drifts a little, each U-turn moves one turn-diameter up or down
  const lo = minY + amp + 6, hi = maxY - amp - 6, twoR = 2 * radius;
  const home = lo + ((index * 0.618 + 0.3) % 1) * (hi - lo);
  const ya = [clamp(home + (rnd() - 0.5) * 60, lo, hi)], yb = [];
  for (let i = 0; i < legCount; i++) {
    if (i < legCount - 1) {
      const y = clamp(ya[i] + (rnd() - 0.5) * 80, lo, hi);
      const canDown = y + twoR <= hi, canUp = y - twoR >= lo;
      const down = canDown && (!canUp || rnd() < (y < home ? 0.7 : 0.3));    // drift back toward home depth
      yb.push(y);
      ya.push(y + (down ? twoR : -twoR));
    } else {                                                              // last run ends one U-turn from the start
      const canDown = ya[0] - twoR >= lo, canUp = ya[0] + twoR <= hi;     // "down" = the turn goes down into ya[0]
      yb.push(canDown && (!canUp || rnd() < 0.5) ? ya[0] - twoR : ya[0] + twoR);
    }
  }

  // --- dense polyline of the plain track: cubic runs (level at both ends) + semicircles
  const pts = [], onArc = [];
  const push = (x, y, arc) => { pts.push([x, y]); onArc.push(arc); };
  for (let i = 0; i < legCount; i++) {
    const x0 = X(xs[i]), x1 = X(xs[i + 1]), y0 = ya[i], y1 = yb[i], h = x1 - x0;
    for (let k = 0; k < 160; k++) {
      const t = k / 160, u = 1 - t;
      push(u ** 3 * x0 + 3 * u * u * t * (x0 + h / 3) + 3 * u * t * t * (x1 - h / 3) + t ** 3 * x1,
           u ** 3 * y0 + 3 * u * u * t * y0 + 3 * u * t * t * y1 + t ** 3 * y1, false);
    }
    const dir = Math.sign(h), yN = ya[(i + 1) % legCount], sy = Math.sign(yN - y1), cy = (y1 + yN) / 2;
    for (let k = 0; k < 90; k++) {
      const p = Math.PI * k / 90;
      push(x1 + dir * radius * Math.sin(p), cy - sy * radius * Math.cos(p), true);
    }
  }

  // --- resample at even 1-px steps (periodic)
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1], b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const P = cum[pts.length], STEP = 9;
  const M = STEP * Math.round(P / STEP), ds = P / M;
  const even = [], arcFlag = [];
  for (let j = 0, k = 0; j < M; j++) {
    const s = j * ds;
    while (cum[k + 1] < s) k++;
    const a = pts[k], b = pts[(k + 1) % pts.length], f = (s - cum[k]) / (cum[k + 1] - cum[k] || 1);
    even.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    arcFlag.push(onArc[k]);
  }

  // --- wiggle envelope: full on the runs, 30 % inside the U-turns, eased over 45 px
  const far = 1e9, dist = arcFlag.map(a => (a ? 0 : far));
  for (let pass = 0; pass < 2; pass++) {
    for (let j = 1; j < 2 * M; j++) dist[j % M] = Math.min(dist[j % M], dist[(j - 1) % M] + ds);
    for (let j = 2 * M - 2; j >= 0; j--) dist[j % M] = Math.min(dist[j % M], dist[(j + 1) % M] + ds);
  }
  const lambda = P / Math.max(1, Math.round(P / wavelength));            // whole waves per loop: seamless
  const out = even.map((p, j) => {
    const a = even[(j + M - 1) % M], b = even[(j + 1) % M];
    const tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / tl, ny = (b[0] - a[0]) / tl;
    const off = amp * (0.3 + 0.7 * smooth(dist[j] / 45)) * Math.sin(2 * Math.PI * j * ds / lambda);
    return [p[0] + nx * off, p[1] + ny * off];
  });

  // --- smooth closed path through every STEP-th point (Catmull-Rom → cubic Béziers)
  const Q = out.filter((_, j) => j % STEP === 0), m = Q.length;
  const q = i => Q[(i + m) % m];
  let d = `M${f1(Q[0][0])} ${f1(Q[0][1])}`, length = 0;
  for (let i = 0; i < m; i++) {
    const p0 = q(i - 1), p1 = q(i), p2 = q(i + 1), p3 = q(i + 2);
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ` +
         `${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  const at = [0];                                                        // distance along the path of each point
  for (let j = 0; j < M; j++) {
    const seg = Math.hypot(out[(j + 1) % M][0] - out[j][0], out[(j + 1) % M][1] - out[j][1]);
    length += seg;
    if (j + 1 < M) at.push(at[j] + seg);
  }
  // apex of every U-turn (middle of each run of arc points; the path starts on a run, so none wraps round)
  const turns = [];
  for (let j = 0; j < M;) {
    if (!arcFlag[j]) { j++; continue; }
    let k = j;
    while (k + 1 < M && arcFlag[k + 1]) k++;
    turns.push(at[Math.round((j + k) / 2)]);
    j = k + 1;
  }
  return { d, length, turns, dir0: flip ? -1 : 1, points: out };
}

/**
 * The snake as one SVG group (class "fish", so it gets the same hover callout as the fish).
 * @param {object} o
 * @param {number} o.index      language index (seed)
 * @param {(k:string)=>string} o.id  id prefixer
 * @param {number} o.size       the scale of the snake (body 3.3 x size long, 0.27 x size thick), from its share of the code
 * @param {string} o.color      body colour (already contrast-checked against the water)
 * @param {string} o.outline    outline colour
 * @param {number} o.width      tank width   @param {number} o.height  tank height
 * @param {{minY:number,maxY:number}} o.bounds
 * @param {(seed:number)=>number} o.rand
 * @param {(edge:number)=>string} o.pill  pill markup, given how far the snake reaches from its centre   @param {(edge:number)=>string} o.tip
 * @param {{beside:number,below:number}} o.callout  the room the callout takes beside the snake and below it: the snake keeps
 *   far enough from the glass for it
 * @param {string} o.title      tooltip text   @param {string} o.fade  the fade-in <animate>
 * @returns {{svg: string, boxesAt: (t:number, label:number[])=>number[][]}}  the group, and the boxes [x0, y0, x1, y1] that
 *   the front, the middle and the rear of the body and the label cover t seconds after the picture appears
 */
function renderSnake(o) {
  const { index, id, size, color, outline, width, height, rand } = o;
  let seed = index * 389 + 7;
  const rnd = () => rand(seed++);
  const w = Math.max(7, size * 0.27);               // body width (px)
  const bodyLength = size * 3.3;
  const radius = Math.max(22, w * 2.3);             // U-turn radius
  const amp = Math.max(5, bodyLength * 0.055);      // S-curve amplitude
  const reach = amp + w / 2;                        // from the middle of its track to its edge
  const margin = Math.max(70, o.callout.beside + amp);
  const bounds = { minY: o.bounds.minY, maxY: Math.min(o.bounds.maxY, height - o.callout.below - reach) };
  const track = buildSnakeTrack(index, width, bounds, rand, { radius, amp, wavelength: bodyLength * 0.8, bodyLength, margin });

  const speed = 22 + rnd() * 6;                     // px/s, constant: segments keep their spacing on the track
  const dur = track.length / speed;
  const head0 = -(12 + rnd() * (dur - 14));         // already swimming when the image appears
  const trackId = id('snake-track');
  const follow = (behind, rotate = true) =>
    `<animateMotion dur="${f2(dur)}s" begin="${f2(head0 + behind / speed)}s" repeatCount="indefinite"${rotate ? ' rotate="auto"' : ''}>` +
    `<mpath href="#${trackId}" xlink:href="#${trackId}"/></animateMotion>`;

  // Seen from the side, the back must be up on every run, but a U-turn in the plane of the picture would leave
  // the snake belly-up on the next run. So it rolls over as it swims each U-turn, the way an eel does: its back
  // turns toward the viewer at the apex (where it is seen from above for a moment) and ends on the other edge.
  // Every part rolls as it passes the apex, so the roll stays put while the body slides through it.
  // `roll` is the angle of the back: 0 = back on the segment's -y edge (up while heading right), π = +y edge.
  const D = Math.min(Math.PI * radius * 0.28, 40);   // the roll takes this far either side of the apex (px)
  const wins = track.turns.map(t => [Math.max(1e-4, (t - D) / track.length), Math.min(0.9999, (t + D) / track.length)]);
  const roll0 = track.dir0 > 0 ? 0 : Math.PI;
  const rolling = (behind, type, samples, value) => {
    let th = roll0;
    const kt = [0], vs = [value(th)];
    for (const [t0, t1] of wins) {
      const to = Math.PI - th;
      for (let k = 0; k < samples; k++) {
        const u = k / (samples - 1);
        kt.push(+(t0 + (t1 - t0) * u).toFixed(4));
        vs.push(value(th + (to - th) * u));
      }
      th = to;
    }
    kt.push(1); vs.push(value(th));
    return `<animateTransform attributeName="transform" type="${type}" values="${vs.join(';')}" keyTimes="${kt.join(';')}" ` +
      `dur="${f2(dur)}s" begin="${f2(head0 + behind / speed)}s" repeatCount="indefinite"/>`;
  };

  // body: overlapping capsules from neck to tail, each riding the track at its own distance behind the head.
  // A capsule shows only its rear stretch (the next one toward the head covers the rest), so bands and the
  // stripe along the back are drawn over exactly that stretch: bands get straight edges, the stripe runs unbroken.
  const band = '#FFD43B', bandStripe = mix(band, '#7A5A00', 0.45), stripe = mix(color, '#000000', 0.3);
  const headLen = w * 2.2, s0 = headLen * 0.3, step = Math.max(3.2, w * 0.42), cl = step * 2.3;
  const n = Math.ceil((bodyLength - s0) / step);
  const prof = u => (u < 0.1 ? 0.68 + 2.4 * u : u < 0.32 ? 0.92 + 0.08 * (u - 0.1) / 0.22
    : 1 - 0.8 * smooth((u - 0.32) / 0.68) ** 1.15);
  // One dark outline runs round the whole snake: under each segment lies a slightly bigger, dark one. It is cut off
  // half-way to the segment behind, so it never shows on that one; what sticks out in front is covered by the next.
  const EDGE = 0.9, rim = (wi, last) => {
    const r = wi / 2 + EDGE, straight = Math.max(0, (cl - wi) / 2), back = step / 2 + 0.3;
    if (last) return `<rect x="${f2(-cl / 2 - EDGE)}" y="${f2(-r)}" width="${f2(cl + 2 * EDGE)}" height="${f2(2 * r)}" rx="${f2(r)}" fill="${outline}"/>`;
    const y = back > straight ? Math.sqrt(r * r - (back - straight) ** 2) : r, arc = (x, to) => `A${f2(r)} ${f2(r)} 0 0 1 ${f2(x)} ${f2(to)}`;
    return `<path d="M${f2(-back)} ${f2(-y)}${back > straight ? arc(-straight, -r) : ''}H${f2(straight)}${arc(straight, r)}` +
      `${back > straight ? `H${f2(-straight)}${arc(-back, y)}` : `H${f2(-back)}`}Z" fill="${outline}"/>`;
  };
  const body = [];
  for (let i = n; i >= 0; i--) {                    // tail first, so each segment overlaps the one behind it
    const s = s0 + i * step, u = i / n, wi = w * prof(u), x0 = -cl / 2, seen = step * 1.35;
    const isBand = i % 7 === 3 || i % 7 === 4, fill = isBand ? band : color;
    // the stripe along the back: from 0.88 to 0.48 of the half-width on the back's edge; rolling slides it
    // across the body to the same place on the other edge (it passes the middle as the back faces the viewer)
    const slide = 0.68 * wi, sx = i === n ? x0 + wi / 2 : x0;     // (the tail tip is round: start past it)
    // rounded capsule = the silhouette; the square fill over the seen stretch makes colour edges straight
    // (slightly narrower than the body, so its corners never poke out on a bend; the tail tip has none)
    body.push(`<g>${follow(s)}${rim(wi, i === n)}` +
      `<rect x="${f1(x0)}" y="${f1(-wi / 2)}" width="${f1(cl)}" height="${f1(wi)}" rx="${f1(wi / 2)}" fill="${fill}"/>` +
      (i < n ? `<rect x="${f1(x0)}" y="${f1(-wi * 0.44)}" width="${f1(seen)}" height="${f1(wi * 0.88)}" fill="${fill}"/>` : '') +
      `<g>${rolling(s, 'translate', 2, th => `0 ${f2(slide * th / Math.PI)}`)}` +
      `<rect x="${f1(sx)}" y="${f2(-wi * 0.44)}" width="${f1(seen - (sx - x0))}" height="${f2(wi * 0.2)}" fill="${isBand ? bandStripe : stripe}"/></g></g>`);
  }

  // head in profile (nose along +x): rounded snout, dark top continuing the back stripe, a white eye like the
  // Python logo's, a mouth line and the flicking forked tongue. The outline is symmetric about the axis, so it
  // also serves the moment the snake is seen from above mid-roll; the dark top and the eyes roll with the body.
  const H = headLen, W = w * 1.12;
  const P = (x, y) => `${f2(x * H)} ${f2(y * W)}`;
  const headPath = `M${P(-.5, -.3)}C${P(-.36, -.34)} ${P(-.24, -.5)} ${P(-.02, -.5)}C${P(.2, -.5)} ${P(.4, -.42)} ${P(.49, -.24)}` +
    `C${P(.54, -.14)} ${P(.55, -.06)} ${P(.55, 0)}C${P(.55, .06)} ${P(.54, .14)} ${P(.49, .24)}` +
    `C${P(.4, .42)} ${P(.2, .5)} ${P(-.02, .5)}C${P(-.24, .5)} ${P(-.36, .34)} ${P(-.5, .3)}Z`;
  const clipId = id('snake-head');
  // The head is treated as round in section, and everything on it turns with the roll the way marks on a
  // cylinder do (clipped to the outline). The dark top spans ±dt round the back: in profile, the top of the
  // head down to just above the middle; from above, all of it. The eyes sit ±a from the back: the near one
  // shows in profile, slides toward the belly edge and narrows to nothing as the snake rolls, while the far
  // one comes round over the back. Each eye carries its mouth line, which lies a little further from the back.
  const rc = 0.62 * w, dt = Math.acos(0.18 * w / rc);
  const edge = th => -rc * Math.cos(clamp(th, 0, Math.PI));
  const cap = `<g>${rolling(0, 'translate', 9, th => `0 ${f2(edge(th - dt))}`)}` +
    `<g>${rolling(0, 'scale', 9, th => `1 ${f2(edge(th + dt) - edge(th - dt))}`)}` +
    `<rect x="${f2(-.6 * H)}" width="${f2(1.2 * H)}" height="1" fill="${stripe}"/></g></g>`;
  const ex = 0.14 * H, ey = 0.17 * w, er = 0.135 * w, rh = 0.48 * W, a = Math.acos(ey / rh);
  const mt = Math.max(0.35, w * 0.035), my = rh * Math.cos(a) / Math.sin(a);   // mouth: half-thickness, offset
  const eye = sgn => `<g>${rolling(0, 'translate', 9, th => `0 ${f2(-rh * Math.cos(th + sgn * a))}`)}` +
    `<g>${rolling(0, 'scale', 9, th => `1 ${f2(Math.max(0, Math.sin(th + sgn * a)))}`)}` +
    `<path d="M${f2(.6 * H)} ${f2(sgn * my - mt)}H${f2(.2 * H)}L${f2(.1 * H)} ${f2(sgn * my)}L${f2(.2 * H)} ${f2(sgn * my + mt)}H${f2(.6 * H)}Z" fill="${outline}"/>` +
    `<circle cx="${f2(ex)}" r="${f2(er)}" fill="#fff"/></g></g>`;
  const tl = H * 0.6;
  const tongue = `<g transform="translate(${f2(.46 * H)} 0)"><g>` +
    `<animateTransform attributeName="transform" type="scale" values="0 1;0 1;1 1;.65 1;1 1;0 1;0 1" ` +
    `keyTimes="0;.6;.64;.68;.72;.77;1" dur="${f2(3.1 + rnd())}s" begin="${f2(-rnd() * 3)}s" repeatCount="indefinite"/>` +
    [[outline, Math.max(1, w * .1) + 2 * EDGE], ['#E5484D', Math.max(1, w * .1)]].map(([c, thick]) =>
      `<path d="M0 0H${f2(tl * .7)}M${f2(tl * .7)} 0L${f2(tl)} ${f2(-tl * .17)}M${f2(tl * .7)} 0L${f2(tl)} ${f2(tl * .17)}" ` +
      `fill="none" stroke="${c}" stroke-width="${f2(thick)}" stroke-linecap="round"/>`).join('') + '</g></g>';
  const head = `<g>${follow(0)}${tongue}<path d="${headPath}" fill="${color}"/>` +
    `<g clip-path="url(#${clipId})">${cap}${eye(1)}${eye(-1)}</g></g>`;
  const headRim = `<g>${follow(0)}<path d="${headPath}" fill="${outline}" stroke="${outline}" stroke-width="${2 * EDGE}" stroke-linejoin="round"/></g>`;   // behind the neck

  // label + hover callout ride along with the middle of the body (they do not rotate)
  const mid = bodyLength * 0.42;
  const boxesAt = (t, label) => {
    const at = behind => track.points[Math.floor((((t - head0 - behind / speed) / dur) % 1 + 1) % 1 * track.points.length)];
    const parts = [0, 1, 2].map(k => {
      const q = [0, .5, 1].map(f => at((k + f) / 3 * bodyLength)), xs = q.map(p => p[0]), ys = q.map(p => p[1]);
      return [Math.min(...xs) - w / 2, Math.min(...ys) - w / 2, Math.max(...xs) + w / 2, Math.max(...ys) + w / 2];
    });
    const [x, y] = at(mid);
    return [...parts, [x + label[0], y + reach + 5 + label[1], x + label[2], y + reach + 5 + label[3]]];
  };
  const svg = `
    <g class="fish snake" opacity="0">
      <title>${o.title}</title>
      ${o.fade}
      <defs>
        <path id="${trackId}" d="${track.d}"/>
        <clipPath id="${clipId}"><path d="${headPath}"/></clipPath>
      </defs>
      <g>${headRim}${body.join('')}${head}</g>
      <g>${follow(mid, false)}${o.pill(reach + 5)}</g>
      <g>${follow(mid, false)}${o.tip(reach + 5)}</g>
    </g>`;
  return { svg, boxesAt };
}

module.exports = { renderSnake, buildSnakeTrack };
