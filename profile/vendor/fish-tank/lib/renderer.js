// Renderer from GitHub-Fish-Tank by hadoyyo (MIT, see ../LICENSE), vendored and modified for the
// Shib-Sankar-Das profile README. Every change is marked "profile mod"; ../NOTICE.md lists them.
const { renderDecorations } = require('./decorations');
const { renderScenery } = require('./scenery'); // profile mod: the floor of the larger tanks
const { renderSnake } = require('./snake');     // profile mod
const { cutToShape } = require('./clip');       // profile mod
// profile mod: an animal for every language: which one, how it is drawn and moves, how it gets through the tank
const { animalOf, colorOf } = require('./animals/which');
const { animal } = require('./animals/animals');
const { renderCreature, size } = require('./animals/creature');
const { hash } = require('./animals/engine');

// profile mod: the more languages, the bigger the tank. A bigger tank is drawn smaller, to fit the same place on
// the page, so all the animals and the things on the floor shrink and get more room, and scenery.js puts more things
// on the longer floor. Labels shrink less than the animals, to stay readable. Six sizes, five thresholds:
const TANKS = [
  // up to this many languages; width of the tank (it is half as high); size of an animal in it (tank units, 1 = the
  // size that fishSize() gives); size of the labels on the page (1 = 11 px), of the languages below SMALL_SHARE last
  { languages: 8, width: 800, fish: 1.3, labels: [1, 1] },
  { languages: 14, width: 960, fish: 1.4, labels: [0.92, 0.84] },
  { languages: 20, width: 1120, fish: 1.5, labels: [0.86, 0.77] },
  { languages: 28, width: 1280, fish: 1.56, labels: [0.8, 0.72] },
  { languages: 40, width: 1520, fish: 1.62, labels: [0.72, 0.64] },
  { languages: Infinity, width: 1760, fish: 1.66, labels: [0.64, 0.57] },
];
const SMALL_SHARE = 0.5;   // percent
const tankFor = languages => TANKS.find(t => languages <= t.languages);

/**
 * profile mod: how big an animal is for its language's share of the code (in percent): the side of a square with the
 * same painted area. It always grows with the share, so an animal gets bigger or smaller as its language does; the
 * first term keeps a language with a hundredth of a percent visible.
 */
const fishSize = share => 13 + 62 * Math.sqrt(share / 100);
const SNAKE_AREA = 0.87;   // lib/snake.js: painted size of the snake per unit of its `size`

/**
 * profile mod: the size at which an animal is drawn. A long thin one would soon be too long to turn before the glass, so
 * near the size at which it just fits (`most`) it grows ever more slowly, but it never stops growing.
 */
const LONGEST = 120, TALLEST = 0.46;        // half the length of one that still fits; its height, in heights of the tank
const fitting = (size, most) => (size <= 0.75 * most ? size : most * (1 - 0.25 * Math.exp(3 - 4 * size / most)));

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
 * @param {number[][][]} taken  for every moment in WATCHED, the boxes of the fish placed before
 * @param {number} first     phase to try first (0..1)
 * @returns {{phase:number, cost:number, boxes:number[][]}} phase at time 0 (0..1), what it covers, and where it will be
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
  return best;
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

  // profile mod: every language is an animal (lib/animals); Python is the sea snake of lib/snake.js
  const animals = fish.map(({ language, percentage }) => {
    const { kind, options, color: own } = animalOf(language), isSnake = kind === 'snake';
    // GitHub's own colours, as long as they can be seen in the water
    const color = readable(own || colorOf(language), T.water[1], isSnake ? 2.4 : 1.5);
    // in half units: so an animal is not drawn all over again for every new line of code
    const painted = Math.round(2 * fishSize(percentage) * tank.fish) / 2;
    if (isSnake) return { isSnake, color, painted };
    // scaled by its painted area, so equal shares look equally big
    const body = animal(kind, color, options), m = size(body), half = Math.max(m.left, m.right);
    return { color, body, m, half, scale: fitting(painted / Math.sqrt(m.area), Math.min(LONGEST / half, TALLEST * height / (m.top + m.bottom))) };
  });
  // those that walk share the floor: each has its own stretch, in an order that only depends on their names
  const walkers = animals.filter(a => a.body && a.body.travel === 'walk'), spot = new Map(animals.map((a, i) => [a, hash(fish[i].language)]));
  const need = a => 2 * Math.max(a.half * a.scale, 46) + 2 * a.body.step * a.scale, edge = 10 / zoom, all = walkers.reduce((n, a) => n + need(a), 0);
  walkers.sort((a, b) => spot.get(a) - spot.get(b)).reduce((x, a, i) => {
    const w = need(a) / all * (width - 2 * edge), reach = Math.min(w / 2, Math.max(a.half * a.scale, 46)), least = Math.max(0, a.body.step * a.scale - (w - 2 * reach)) / 2;
    Object.assign(a, { range: [x + reach - least, x + w - reach + least], depth: i % 2 });
    return x + w;
  }, edge);

  // drawn biggest first, so small ones pass in front; the snake finds its place first, being the longest
  const order = fish.map((stat, index) => [stat, index, animals[index]]).sort(([, , a], [, , b]) => !!b.isSnake - !!a.isSnake);
  order.forEach(([stat, index, { isSnake, color, painted, body, m, scale, range, depth }]) => {
    const { percentage } = stat;
    // profile mod: every animal is already on its way when the image appears (negative begin, spread along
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
    // (above those that walk: below them there is no room)
    const tip = (edge, above = false) => {
      const line = (y, weight, text) => `<text x="0" y="${above ? y - 38 : y}" text-anchor="middle" font-family="${T.font}" font-weight="${weight}" font-size="11.5" fill="${T.text}">${esc(text)}</text>`;
      return `
      <g class="tip" transform="translate(0 ${r1(above ? edge - 3.5 : edge + 3.5)})${by(v)}">
        <path d="${above ? 'M-5 -1L0 4L5 -1Z' : 'M-5 1L0-4L5 1Z'}" fill="${T.pill}" stroke="${color}"/><rect x="${r1(-tw / 2)}" y="${above ? -38 : 0}" width="${r1(tw)}" height="38" rx="7" fill="${T.pill}" stroke="${color}"/><path d="${above ? 'M-4.4 -1.4L0 3L4.4 -1.4Z' : 'M-4.4 1.4L0-3L4.4 1.4Z'}" fill="${T.pill}"/>
        ${line(16, 700, stat.tipLines[0])}
        ${line(31, 400, stat.tipLines[1])}
      </g>`;
    };
    const label = [-pw * u / 2, 4.5, pw * u / 2, 4.5 + ph * u];     // the pill's box, below the fish's edge

    // profile mod: Python is a sea snake that slithers along its own track (lib/snake.js)
    if (isSnake) {
      const snake = renderSnake({
        index, id: k => id(`${k}-${index}`), size: painted / SNAKE_AREA, color, outline: readable(adjustColor(color, -70), T.water[1], 1.6),
        width, height, bounds: { minY: Math.max(topY + 12, 40), maxY: floorY }, rand: seededRandom, pill, tip, callout, title: esc(stat.tip), fade,
      });
      WATCHED.forEach((t, i) => taken[i].push(...snake.boxesAt(t, label)));
      fishElements[index] = snake.svg;
      return;
    }

    // profile mod: all others are bodies in space with movements of their own (lib/animals): each swims, walks or drifts
    // on a track that suits it, and turns its head first, through the viewer
    fishElements[index] = renderCreature({
      animal: body, size: m, scale, index, id: k => id(k), width, height, rand: seededRandom, pill, tip, callout, title: esc(stat.tip), fade,
      bounds: { minY: topY, maxY: floorY }, clear: walkers.length ? 84 : 0, range, ground: height - 9 - label[3] - m.bottom * scale - (depth ? 5 : 0),
      start: (ways, box) => {                     // of several ways through the tank, the one that crosses the others least
        const around = [Math.min(box[0], label[0]), box[1], Math.max(box[2], label[2]), box[3] + label[3]];
        const best = ways.map(score => ({ score, ...startPhase(score.positionAt, score.seconds, around, taken, seededRandom(index * 7 + 3)) })).reduce((a, b) => (b.cost < a.cost ? b : a));
        best.boxes.forEach((b, i) => taken[i].push(b));
        return best;
      },
    }).svg;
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

module.exports = { generateAquariumSVG, readable, TANKS, tankFor, fishSize, fitting, LONGEST };
