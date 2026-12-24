// Renderer from GitHub-Fish-Tank by hadoyyo (MIT, see ../LICENSE), vendored and modified for the
// Shib-Sankar-Das profile README. Every change is marked "profile mod"; ../NOTICE.md lists them.
const { drawSpecies, speciesColor, isSnake } = require('./species');     // profile mod: a fish for every language
const { renderDecorations } = require('./decorations');
const { renderScenery } = require('./scenery'); // profile mod: the floor of the larger tanks
const { buildFishRoute, planSwim, MARGIN } = require('./swim');
const { renderSnake } = require('./snake');     // profile mod
const { sortShapes } = require('./parts');      // profile mod
const { cutToShape } = require('./clip');       // profile mod

// profile mod: the more languages, the bigger the tank. A bigger tank is drawn smaller, to fit the same place on
// the page, so all the fish and the things on the floor shrink and get more room, and scenery.js puts more things
// on the longer floor. Labels shrink less than the fish, to stay readable. Six sizes, five thresholds:
const TANKS = [
  // up to this many languages; width of the tank (it is half as high); size of a fish in it (tank units, 1 = as in
  // the small tank); size of the labels on the page (1 = 11 px), of the languages below SMALL_SHARE last
  { languages: 8, width: 800, fish: 1, labels: [1, 1] },
  { languages: 14, width: 960, fish: 1.08, labels: [0.92, 0.84] },
  { languages: 20, width: 1120, fish: 1.15, labels: [0.86, 0.77] },
  { languages: 28, width: 1280, fish: 1.21, labels: [0.8, 0.72] },
  { languages: 40, width: 1520, fish: 1.26, labels: [0.72, 0.64] },
  { languages: Infinity, width: 1760, fish: 1.3, labels: [0.64, 0.57] },
];
const SMALL_SHARE = 0.5;   // percent
const SMALL_FISH = 36;     // shorter than this on the page (px), a fish moves in two parts instead of three
const tankFor = languages => TANKS.find(t => languages <= t.languages);

/**
 * profile mod: how big a fish is for its language's share of the code (in percent): the side of a square with the
 * same painted area, in units of the small tank. It always grows with the share, so a fish gets bigger or smaller
 * as its language does; the first term keeps a language with a hundredth of a percent visible.
 */
const fishSize = share => 13 + 62 * Math.sqrt(share / 100);
const SNAKE_AREA = 0.87;   // lib/snake.js: painted size of the snake per unit of its `size`

/**
 * profile mod: the size at which a fish is drawn. A long thin fish would soon be too long to turn before the glass, so
 * near the size at which it just fits (`most`) it grows ever more slowly, but it never stops growing.
 */
const LONGEST = MARGIN - 4;        // half the length of a fish that still fits
const fitting = (size, most) => (size <= 0.75 * most ? size : most * (1 - 0.25 * Math.exp(3 - 4 * size / most)));

// profile mod: bodies that are a shell or a bell bend less with the tail beat (fraction of a fish's)
const STIFF = { turtle: 0.3, hermit: 0.2, nautilus: 0.25, jelly: 0.4, octo: 0.5, seahorse: 0.45, puffer: 0.6, box: 0.7 };

// profile mod: how a fish turns round (see facingTrack)
const TURN_SECONDS = 0.6;    // head: nose one way → pointing at the viewer → nose the other way
const TURN_LAG = 0.15;       // the rear half follows this much later
const EDGE_ON = 0.14;        // narrowest a half gets mid-turn (fraction of its side-on width)

/**
 * profile mod: the facing (signed width) of one body part over the swim loop, as SMIL keyframes.
 * Turning is a smooth 180° yaw: width = cos(angle), with the angle eased in and out, so the part passes
 * edge-on in an instant and spends the rest of the turn showing its side, as a solid body does.
 * @param {number[]} turns  turn times (0..1) from planSwim; the last one is the loop seam
 * @param {Array<{dir:number}>} legs
 * @param {number} duration  loop length (s)
 * @param {number} turnSec   duration of a turn (s)
 * @param {number} lagSec    delay of this part behind the head (s)
 * @param {number} steps     samples per turn (even)
 */
function facingTrack(turns, legs, duration, turnSec, lagSec, steps = 8) {
  const half = turnSec / 2 / duration, lag = lagSec / duration;
  const seam = { from: legs[legs.length - 1].dir, to: legs[0].dir };
  const wins = [{ c: lag, ...seam }];
  for (let i = 0; i < legs.length - 1; i++) wins.push({ c: turns[i] + lag, from: legs[i].dir, to: legs[i + 1].dir });
  wins.push({ c: 1 + lag, ...seam });
  const at = t => {
    let f = seam.from;
    for (const w of wins) {
      if (t >= w.c - half && t <= w.c + half) {
        const u = (t - w.c + half) / (2 * half), e = u * u * (3 - 2 * u);
        return w.from * Math.cos(Math.PI * e);
      }
      if (t > w.c + half) f = w.to;
    }
    return f;
  };
  // 9 samples a turn (5 for small fish). The middle one is doubled: the part steps from a narrow sliver on one side to one on
  // the other instead of passing through zero width, where a flat drawing shows as a hairline (a card's edge)
  const keys = [[0, at(0)], [1, at(1)]];
  for (const w of wins) {
    for (let k = 0; k <= steps; k++) {
      const t = +(w.c - half + k * (2 * half) / steps).toFixed(4);
      if (t < 0 || t > 1) continue;
      if (k === steps / 2) keys.push([t, w.from * EDGE_ON], [t, -w.from * EDGE_ON]);
      else keys.push([t, at(t)]);
    }
  }
  keys.sort((a, b) => a[0] - b[0]);     // stable: the doubled middle keeps its order
  const out = keys.filter((k, i) => i === 0 || k[0] !== keys[i - 1][0] || k[1] !== keys[i - 1][1]);
  return { keyTimes: out.map(k => k[0]), values: out.map(k => k[1]) };
}

function adjustColor(hex, amount) {
  hex = hex.replace(/^#/, '');
  
  let r = parseInt(hex.substring(0, 2), 16);
  let g = parseInt(hex.substring(2, 4), 16);
  let b = parseInt(hex.substring(4, 6), 16);
  
  r = Math.max(0, Math.min(255, r + amount));
  g = Math.max(0, Math.min(255, g + amount));
  b = Math.max(0, Math.min(255, b + amount));
  
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function seededRandom(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// profile mod: WCAG contrast helpers, so every fish (e.g. C's grey) stays visible against the water
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const hexOf = rgb => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function luminance(hex) {
  const ch = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const [r, g, b] = rgbOf(hex);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
function readable(hex, water, min = 2.4) {
  let rgb = rgbOf(hex);
  const target = luminance(water) < 0.2 ? 255 : 0;
  for (let i = 0; i < 14 && contrast(hexOf(rgb), water) < min; i++) rgb = rgb.map(v => v + (target - v) * 0.12);
  return hexOf(rgb);
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = v => +v.toFixed(1);
// profile mod: numbers in long lists without their leading zero ("0.5;-0.25" -> ".5;-.25"), which SVG allows
const tight = s => s.replace(/(^|[;, ])(-?)0\.(?=\d)/g, '$1$2.');

// profile mod: fish and their labels should cover each other as little as possible while the picture is being
// watched, so each fish starts at the point of its loop where it crosses the fewest others in the first minutes
const WATCHED = Array.from({ length: 30 }, (_, i) => i * 4);       // seconds
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

/**
 * @param {(t:number)=>{x:number,y:number}} positionAt  position at cycle time 0..1
 * @param {number} duration  loop length (s)
 * @param {number[]} size    [left, top, right, bottom] of the fish with its label, about its centre
 * @param {number[][][]} taken  for every moment in WATCHED, the boxes of the fish placed before; the new one is added
 * @param {number} first     phase to try first (0..1)
 * @returns {number} phase at time 0 (0..1)
 */
function startPhase(positionAt, duration, size, taken, first) {
  let best = { cost: Infinity };
  for (let c = 0; c < 40; c++) {
    const phase = (first + c / 40) % 1;
    let cost = 0;
    const boxes = WATCHED.map((t, i) => {
      const { x, y } = positionAt((phase + t / duration) % 1), box = size.map((v, k) => (k % 2 ? y : x) + v);
      for (const other of taken[i]) cost += overlap(box, other);
      return box;
    });
    if (cost < best.cost) best = { cost, phase, boxes };
    if (!cost) break;
  }
  best.boxes.forEach((box, i) => taken[i].push(box));
  return best.phase;
}

/**
 * @param {Array<{language:string, percentage:number, label:string, labelWidth:number, tip:string, tipLines:string[], tipWidth:number,
 *                icon:{path:string, fill:string}|{letters:string}|null}>} languageStats  biggest first; label and callout widths
 *        are measured by profile/render.py with the embedded font, so pills fit their text exactly
 * @param {object} options  profile mod: `theme` carries the Circuit Lab colours and the font family names
 */
function generateAquariumSVG(languageStats, options = {}) {
  const { idPrefix = 'aq', theme = {}, showBubbles = true, showRays = true } = options;
  // profile mod: every language with a share gets a fish, and their number decides the size of the tank. All
  // measures below are in tank units; the whole tank is scaled to 800 x 400 on the page
  const fish = languageStats.filter(stat => stat.percentage > 0);
  const tank = tankFor(fish.length), width = tank.width, height = width / 2, zoom = 800 / width;
  const T = {
    water: ['#0E3540', '#0A2730', '#061920'], sand: '#7d6a4f', pill: '#0B0F14', pillStroke: '#1F2A36',
    text: '#E6EDF3', muted: '#8B98A5', bubble: '#9feee0', bubbleStroke: 'none', ray: '#bff7ee', rayOpacity: 0.07,
    font: 'JB', fontBold: 'JB', pcbLed: '#4ADE80', ...theme,
  };
  const id = k => `${idPrefix}-${k}`;

  const fishElements = [], taken = WATCHED.map(() => []);
  const floorY = height - 112, topY = 16 / zoom;                   // above the things on the floor, below the surface

  // drawn biggest first, so small fish pass in front; the snake finds its place first, being the longest
  const order = fish.map((stat, index) => [stat, index]).sort(([a], [b]) => isSnake(b.language) - isSnake(a.language));
  order.forEach(([stat, index]) => {
    const { language, percentage } = stat;
    const color = readable(speciesColor(language), T.water[1]);   // profile mod: GitHub's own colours
    const painted = fishSize(percentage) * tank.fish;
    // profile mod: every fish is already swimming when the image appears (negative begin, spread along
    // its loop) and fades in within ~2 s, instead of fish arriving one by one over half a minute
    const fadeAt = +(index * Math.min(0.18, 2.2 / fish.length)).toFixed(2);
    const fade = `<animate attributeName="opacity" values="0;0;1" keyTimes="0;${(fadeAt / (fadeAt + 1.2)).toFixed(3)};1" dur="${(fadeAt + 1.2).toFixed(2)}s" begin="0s" fill="freeze"/>`;

    // profile mod: logo pill under the fish; on hover it opens into a callout with the share and the amount of code
    // (neither is ever mirrored). Hovering works when the SVG is opened on its own: README images get no pointer
    // events. `edge` is how far the fish reaches from its centre
    const lw = stat.labelWidth, iconW = stat.icon ? 15 : 0;
    const pw = 7 + iconW + lw + 8, ph = 18, px = -pw / 2;
    // the scale of the pill (u) and of the callout (v, the same size on the page in every tank)
    const u = tank.labels[percentage < SMALL_SHARE ? 1 : 0] / zoom, v = 1 / zoom, by = k => (k === 1 ? '' : ` scale(${+k.toFixed(3)})`);
    const mark = !stat.icon ? '' : stat.icon.path
      ? `<path transform="translate(${r1(px + 7)} -9.5) scale(${(12 / 24).toFixed(3)})" fill="${stat.icon.fill}" d="${stat.icon.path}"/>`
      : `<rect x="${r1(px + 7)}" y="-9.5" width="12" height="12" rx="2.6" fill="${color}"/>` +     // no logo exists: its letters
        `<text x="${r1(px + 13)}" y="-1" text-anchor="middle" font-family="${T.font}" font-weight="700" font-size="7" fill="${luminance(color) > 0.22 ? '#0B0F14' : '#FFFFFF'}">${esc(stat.icon.letters)}</text>`;
    const pill = edge => `
      <g class="pill" transform="translate(0 ${r1(edge + 4.5 + 12.5 * u)})${by(u)}">
        <rect x="${r1(px)}" y="-12.5" width="${r1(pw)}" height="${ph}" rx="9" fill="${T.pill}" fill-opacity=".82" stroke="${color}" stroke-opacity=".55"/>
        ${mark}
        <text x="${r1(px + 7 + iconW)}" y="0" font-family="${T.font}" font-weight="700" font-size="11" fill="${T.text}">${esc(stat.label)}</text>
      </g>`;
    const tw = Math.max(stat.tipWidth + 20, pw * u / v + 4);       // covers the pill
    // the room it takes beside the fish and below its edge: a fish turns early enough for the glass never to cut it off
    const callout = { beside: tw * v / 2 + 2, below: 42 * v + 6 };
    const tip = edge => `
      <g class="tip" transform="translate(0 ${r1(edge + 3.5)})${by(v)}">
        <path d="M-5 1L0-4L5 1Z" fill="${T.pill}" stroke="${color}"/><rect x="${r1(-tw / 2)}" y="0" width="${r1(tw)}" height="38" rx="7" fill="${T.pill}" stroke="${color}"/><path d="M-4.4 1.4L0-3L4.4 1.4Z" fill="${T.pill}"/>
        <text x="0" y="16" text-anchor="middle" font-family="${T.font}" font-weight="700" font-size="11.5" fill="${T.text}">${esc(stat.tipLines[0])}</text>
        <text x="0" y="31" text-anchor="middle" font-family="${T.font}" font-weight="400" font-size="11.5" fill="${T.text}">${esc(stat.tipLines[1])}</text>
      </g>`;
    const label = [-pw * u / 2, 4.5, pw * u / 2, 4.5 + ph * u];     // the pill's box, below the fish's edge

    // profile mod: Python is a sea snake that slithers along its own track (lib/snake.js)
    if (isSnake(language)) {
      const snake = renderSnake({
        index, id: k => id(`${k}-${index}`), size: painted / SNAKE_AREA, color, outline: readable(adjustColor(color, -70), T.water[1], 1.6),
        width, height, bounds: { minY: Math.max(topY + 12, 40), maxY: floorY }, rand: seededRandom, pill, tip, callout, title: esc(stat.tip), fade,
      });
      WATCHED.forEach((t, i) => taken[i].push(...snake.boxesAt(t, label)));
      fishElements[index] = snake.svg;
      return;
    }

    // profile mod: the fish is drawn by lib/species.js and centred on its own bounding box, so it turns and
    // bends about its middle; it is scaled by its painted area, so equal shares look equally big
    const { markup: body, box: [bx0, by0, bx1, by1], joint: [jy0, jy1], area, plan } = drawSpecies(language, color);
    const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, hw = (bx1 - bx0) / 2, hh = (by1 - by0) / 2;
    const scale = fitting(painted / Math.sqrt(area), LONGEST / hw);
    const reach = hh * scale;

    // a seeded wandering loop: turns anywhere in the tank, varying speed, depth and pauses (lib/swim.js);
    // motion, turning and pitch share one timeline, so a fish never swims backwards
    const bounds = { minY: topY + reach, maxY: Math.min(floorY, height - Math.max(62, callout.below) - reach) };
    const route = buildFishRoute(index, width, height, bounds, seededRandom, Math.max(MARGIN, callout.beside));
    const swim = planSwim(route);
    const swimDuration = +swim.duration.toFixed(3);
    const dur = `${swimDuration}s`;
    const list = (xs, digits = 4) => tight(xs.map(x => +x.toFixed(digits)).join(';'));
    const around = [Math.min(-hw * scale, label[0]), -reach, Math.max(hw * scale, label[2]), reach + label[3]];
    const phase = startPhase(swim.positionAt, swimDuration, around, taken, seededRandom(index * 7 + 3));
    const begin = `${-(phase * swimDuration).toFixed(2)}s`;

    // the parts of the body that move on their own, [left, right] of the fish's centre, overlapping a little. A part
    // draws only the shapes that reach into it (lib/parts.js), so the browser hardly draws anything twice
    const small = 2 * hw * scale * zoom < SMALL_FISH;
    const tailAt = r1(-0.42 * hw);                 // joint between mid-body and tail
    const limits = small ? { tail: [-hw - 20, 0.6], front: [-0.6, hw + 20] }
      : { tail: [-hw - 20, tailAt + 0.6], mid: [tailAt - 0.6, 0.6], front: [-0.6, hw + 20] };
    const names = Object.keys(limits), shapes = sortShapes(body, names.map(k => limits[k].map(x => x + cx)));
    const clips = names.map(k => `<clipPath id="${id(`${k}-${index}`)}"><rect x="${r1(limits[k][0] + cx)}" y="${r1(by0 - 20)}" ` +
      `width="${r1(limits[k][1] - limits[k][0])}" height="${r1(2 * hh + 40)}"/></clipPath>`).join('');
    const piece = (k, from = 0) => `<g clip-path="url(#${id(`${k}-${index}`)})" transform="translate(${r1(r1(-cx) - from)} ${r1(-cy)})">${shapes[names.indexOf(k)]}</g>`;

    // profile mod: turning. Upstream squashed the whole fish flat and stretched it out the other way, like a
    // card being flipped. Now each half of the body yaws like a solid: its side view narrows with cos(angle),
    // and its cross-section (a rounded cap at the middle, width ∝ sin(angle)) shows while it points at the
    // viewer, so the fish keeps its thickness. The rear half yaws a beat after the head: the body curls round.
    const facing = lagSec => {
      const f = facingTrack(swim.turns, route.legs, swim.duration, TURN_SECONDS, lagSec, small ? 4 : 8);
      const anim = values => `<animateTransform attributeName="transform" type="scale" values="${tight(values.join(';'))}" ` +
        `keyTimes="${list(f.keyTimes)}" dur="${dur}" begin="${begin}" repeatCount="indefinite"/>`;
      return {
        side: anim(f.values.map(v => `${+v.toFixed(2)} 1`)),
        end: anim(f.values.map(v => `${+Math.sqrt(Math.max(0, 1 - v * v)).toFixed(2)} 1`)),
      };
    };
    // the cross-section: as tall as the body is at the joint (measured per shape), a little inside its outline
    const capRy = 0.46 * (jy1 - jy0), capRx = 0.45 * capRy, capY = (jy0 + jy1) / 2 - cy;
    const cap = anim => `<g>${anim}<ellipse cy="${r1(capY)}" rx="${r1(capRx)}" ry="${r1(capRy)}" fill="${color}"/></g>`;
    // profile mod: swimming. A wave runs down the rear of the body: the mid-body sways a little about the
    // centre, the tail a lot more about its joint and a quarter-beat later (shear keeps the seams closed)
    const beat = +(0.85 + seededRandom(index * 13 + 5) * 0.4 + painted / 150).toFixed(2), bend = STIFF[plan] || 1;
    const wag0 = -(seededRandom(index * 17 + 9) * beat + beat);
    const EASE = '0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1';
    const wag = (deg, delay) => `<animateTransform attributeName="transform" type="skewY" values="0;${r1(deg * bend)};0;${r1(-deg * bend)};0" ` +
      `keyTimes="0;.25;.5;.75;1" calcMode="spline" keySplines="${EASE}" dur="${beat}s" begin="${(wag0 + delay).toFixed(2)}s" repeatCount="indefinite"/>`;
    let parts;
    if (small) {           // too small to see the body curl round: both halves turn together, and the rear one wags
      const both = facing(0);
      parts = `${cap(both.end)}
          <g>${both.side}<g>${wag(7, 0)}${piece('tail')}</g>${piece('front')}</g>`;
    } else {
      const head = facing(0), rear = facing(TURN_LAG);
      parts = `<g>${rear.side}
            <g>${wag(3.5, 0)}
              <g transform="translate(${tailAt} 0)"><g>${wag(9, beat * 0.22)}${piece('tail', tailAt)}</g></g>
              ${piece('mid')}
            </g>
          </g>
          ${cap(rear.end)}${cap(head.end)}
          <g>${head.side}${piece('front')}</g>`;
    }

    const fishSVG = `
    <g class="fish" opacity="0">
      <title>${esc(stat.tip)}</title>
      ${fade}
      <defs>${clips}</defs>
      <animateMotion
        dur="${dur}"
        repeatCount="indefinite"
        begin="${begin}"
        calcMode="spline"
        keyPoints="${list(swim.motion.keyPoints)}"
        keyTimes="${list(swim.motion.keyTimes)}"
        keySplines="${swim.motion.keySplines.join(';')}"
        path="${route.d}"
      />
      <g>
        <animateTransform attributeName="transform" type="rotate" values="${tight(swim.pitch.values.join(';'))}"
          dur="${dur}" repeatCount="indefinite" begin="${begin}"/>
        <g transform="scale(${+scale.toFixed(3)})">
          ${parts}
        </g>
      </g>
      ${pill(reach)}
      ${tip(reach)}
    </g>
  `;

    fishElements[index] = fishSVG;
  });

  // profile mod: Circuit Lab water (three stops from the theme) instead of one colour shaded
  const background = `
      <defs>
        <linearGradient id="${id('water')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${T.water[0]}"/>
          <stop offset=".45" stop-color="${T.water[1]}"/>
          <stop offset="1" stop-color="${T.water[2]}"/>
        </linearGradient>
        <linearGradient id="${id('surface')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".16"/>
          <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="${id('ray')}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="${T.ray}" stop-opacity="1"/>
          <stop offset="1" stop-color="${T.ray}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#${id('water')})" />
    `;

  // profile mod: slow light shafts from the surface, more of them in a longer tank
  const across = (count, first, spreadBy, seed) => Array.from({ length: count }, (_, i) =>      // count places over the width
    Math.round((i + first + spreadBy * seededRandom(i * seed + 1)) / count * width));
  const shafts = width === 800 ? [[150, 70, 9.5, 0], [390, 52, 12, -3], [610, 84, 10.5, -6]]
    : across(Math.round(width / 250), 0.3, 0.4, 3).map((x, i) => [x, 54 + (i * 17) % 34, +(9.5 + (i * 1.3) % 3).toFixed(1), -3 * i]);
  const rays = !showRays ? '' : shafts.map(([x, w, dur, b]) => `
      <path d="M${x - w / 2} 0H${x + w / 2}L${x + w * 1.6} ${height * .82}H${x - w * .4}Z" fill="url(#${id('ray')})" opacity="${T.rayOpacity}">
        <animate attributeName="opacity" values="${T.rayOpacity};${(T.rayOpacity * 2.2).toFixed(3)};${T.rayOpacity}" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/>
      </path>`).join('');

  // sand + decorations (lib/decorations.js; lib/scenery.js for the larger tanks); bubbles are appended below, fish come after
  const floor = { bgColor: T.water[1], sandColor: T.sand, pcbLed: T.pcbLed, pcbFont: T.font };
  const { svg: scenery, vents } = width > 800 ? renderScenery({ width, height, ...floor }) : {
    svg: renderDecorations({
      ...floor,
      showRocks: true, showPlants: true, showPlantsAlt: false,
      showCastle: false, showPcb: true,
      showShip: false, showChest: true, showAnubias: false,
      showShell: true, showStatue: false,
    }),
    vents: [],
  };
  let decorations = cutToShape(scenery);

  if (showBubbles) {
    // profile mod: the upstream bubble columns, with themed colour; one column rises from the board's LED.
    // In the larger tanks they rise from the things on the floor (board, helmet, clam ...) and from the sand
    const groups = [[[0, 4, 4.8, 0], [5, 2.5, 5.3, .3], [-2, 3, 4.5, .7]], [[0, 3.2, 5.6, 1], [5, 2, 5, 1.5]],
      [[0, 3.5, 4.4, 2], [-5, 2, 5.1, 2.3], [8, 2.8, 5.5, 2.7]], [[0, 2.5, 6.2, .8]], [[0, 2.2, 5.8, 1.2], [3, 1.6, 6.4, 3.4]]];
    const places = width === 800 ? [[120, 370], [380, 365], [580, 360], [750, 370], [214, 348]]
      : [...vents, ...across(Math.round(width / 260), 0.25, 0.5, 5).map((x, i) => [x, height - 30 - i % 3 * 5])];
    decorations += places.map(([cx, y], i) => `<g>${groups[i % groups.length].map(([ox, r, seconds, b]) => {
      const dur = +(seconds * (width === 800 ? 1 : (y - 25) / 345)).toFixed(1);          // same speed over a longer way up
      return `
        <circle cx="${r1(cx + ox)}" cy="${y}" r="${r}" fill="${T.bubble}" fill-opacity=".55" stroke="${T.bubbleStroke}" stroke-opacity=".35">
          <animate attributeName="cy" from="${y}" to="25" dur="${dur}s" repeatCount="indefinite" begin="${b}s"/>
          <animate attributeName="cx" values="${[0, 3, -3, 1, 0].map(dx => r1(cx + ox + dx)).join(';')}" dur="${(dur / 2).toFixed(1)}s" repeatCount="indefinite" begin="${b}s"/>
          <animate attributeName="opacity" from=".9" to="0" dur="${dur}s" repeatCount="indefinite" begin="${b}s"/>
        </circle>`;
    }).join('')}</g>`).join('');
  }

  const borderRadius = 12 / zoom;
  // profile mod: no outer glass frame or legend panel (the README card draws the frame and the share bar);
  // ids are prefixed so the tank can be nested inside another SVG
  const svg = `<svg width="800" height="400" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <style>.fish{cursor:default}.fish .tip{display:none;pointer-events:none}.fish:hover .tip{display:inline}@media (prefers-reduced-motion:no-preference){.fish:hover .tip{animation:aq-tip .2s}}@keyframes aq-tip{from{opacity:0}}</style>
      <defs>
        <clipPath id="${id('clip')}">
          <rect x="0" y="0" width="${width}" height="${height}" rx="${borderRadius}" ry="${borderRadius}" />
        </clipPath>
      </defs>
      <g clip-path="url(#${id('clip')})">
        ${background}
        ${rays}
        ${decorations}

        ${fishElements.join('\n')}

        <rect x="0" y="0" width="${width}" height="22" fill="url(#${id('surface')})" />
      </g>
    </svg>`;

  return svg;
}

module.exports = { generateAquariumSVG, buildFishRoute, readable, TANKS, tankFor, fishSize, fitting, LONGEST };
