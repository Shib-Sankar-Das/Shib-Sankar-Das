// profile mod (new file): the floor of the aquarium.
//
// The more languages, the bigger the tank (TANKS in renderer.js): the scene gets wider and higher and is drawn smaller, to
// fit the same place on the page. So everything in it shrinks, and the longer floor has room for more things.
//
// From the back to the front:
//   - a faint reef, far off
//   - the things, on dunes one behind the other: `far` ones sunk into the colour of the water, `mid` ones a little hazy, the
//     others in full colour. All of them stand side by side, in small groups, so none is in front of another one
//   - the sand on which the animals walk. Nothing stands there, so there is nothing but sand behind them. A few pebbles and
//     shells lie where none of them ever comes by
// The fish swim above the things: skyline() tells how high these reach.
//
// The things of decorations.js are used again; the ones added here follow the same style: two opaque tones per surface,
// light from the upper left, no outlines, bases buried in the sand.
'use strict';

const D = require('./decorations');
const { stone, sway, shade, mix, STONE } = D;

const f1 = v => { const r = Math.round(v * 10) / 10; return r === 0 ? 0 : r; };
const rad = deg => deg * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;

// ---------- new things ----------

/** natural stone arch */
const arch = id => stone(id, 'M-66 8C-74-32-60-74-18-83C26-92 63-64 65-20L70 8H35C36-20 29-45 3-49C-23-52-35-26-32 8Z', 'M20-95C46-72 50-30 43 10H74V-95Z');

/** kelp: young stems, leaves left and right in turn, all leaves of a stem in two paths */
function kelp(c, sh) {
  return [[-24, 58, -9], [-9, 82, -7], [6, 75, 7], [20, 54, 10]].map(([x, h, lean], i) => {
    const d = ['', ''];
    for (let y = 20, k = i; y < h + 6; y += 19, k++) {
      const t = Math.min(1, y / h), px = x + lean * t * t, py = -h * t, s = k % 2 ? 1 : -1, len = 35 - 12 * t, a = rad(-32 - 16 * t);
      const P = (l, w) => `${f1(px + s * (Math.cos(a) * l - Math.sin(a) * w))} ${f1(py + Math.sin(a) * l + Math.cos(a) * w)}`;
      d[k % 2] += `M${P(0, 0)}Q${P(len * .5, -8)} ${P(len, 0)}Q${P(len * .45, 6)} ${P(0, 0)}Z`;
    }
    return `<g><path d="M${x} 4Q${f1(x + lean * .1)} ${f1(-h * .5)} ${x + lean} ${-h}" stroke="${sh}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
      `<path d="${d[0]}" fill="${c}"/><path d="${d[1]}" fill="${sh}"/>${sway(i)}</g>`;
  }).join('');
}

const CLAY = { base: '#c67f52', shade: '#9c5c38', band: '#e2b48a', hole: '#3b2217' };
/** a jar lying on its side, half sunk in */
function amphora(id) {
  const k = id(), jar = 'M-8-62L-9-51C-21-45-27-31-24-16C-21-3-9 8 0 10C9 8 21-3 24-16C27-31 21-45 9-51L8-62Z';
  return `<g transform="translate(18 -8) rotate(-63)"><path d="M-9-57C-22-60-27-47-20-40M9-57C22-60 27-47 20-40" fill="none" stroke="${CLAY.shade}" stroke-width="3.4" stroke-linecap="round"/>` +
    `<clipPath id="${k}"><path d="${jar}"/></clipPath><path d="${jar}" fill="${CLAY.base}"/>` +
    `<g clip-path="url(#${k})"><rect x="-30" y="-66" width="19" height="80" fill="${CLAY.shade}"/><path d="M-28-35.2H28V-32.8H-28ZM-28-29.2H28V-26.8H-28Z" fill="${CLAY.band}"/></g>` +
    `<ellipse cx="0" cy="-62" rx="10.5" ry="3.4" fill="${CLAY.base}"/><ellipse cx="0" cy="-62.6" rx="7.4" ry="2" fill="${CLAY.hole}"/></g>`;
}

const ANEMONE = { base: '#b9659f', shade: '#93497e', arm: '#d98cc3', tip: '#ffd3f1' };
function anemone() {
  const arms = Array.from({ length: 11 }, (_, i) => {
    const a = rad(-75 + i * 15), x0 = (i - 5) * 2.5, l = 22 + (i * 7 % 5) * 1.8, x = x0 + Math.sin(a) * l, y = -15 - Math.cos(a) * l;
    return `<g><path d="M${f1(x0)}-14Q${f1(x0 + Math.sin(a) * l * .35)} ${f1(-17 - l * .55)} ${f1(x)} ${f1(y)}" stroke="${i % 2 ? ANEMONE.arm : ANEMONE.base}" stroke-width="4.4" fill="none" stroke-linecap="round"/>` +
      `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.7" fill="${ANEMONE.tip}"/>${sway(i % 4)}</g>`;
  }).join('');
  return `${arms}<path d="M-14 8C-17-2-14-11-16-17Q0-23 16-17C14-11 17-2 14 8Z" fill="${ANEMONE.base}"/><path d="M5 8C8-2 6-11 7-19.6Q12-19 16-17C14-11 17-2 14 8Z" fill="${ANEMONE.shade}"/>`;
}

/** sea fan: a flat, branching coral */
function seaFan(c, sh) {
  const d = [];
  const grow = (x, y, a, l, n) => {
    const x1 = x + Math.sin(a) * l, y1 = y - Math.cos(a) * l;
    (d[n] ||= []).push(`M${f1(x)} ${f1(y)}Q${f1(x + Math.sin(a * .6) * l * .55)} ${f1(y - Math.cos(a * .6) * l * .55)} ${f1(x1)} ${f1(y1)}`);
    if (n) for (const turn of [-.5, -.02, .46]) grow(x1, y1, a + turn, l * .76, n - 1);
  };
  grow(0, 6, .03, 25, 3);
  const all = (color, dx) => d.map((q, n) => (q ? `<path d="${q.join('')}" stroke-width="${f1(1.7 + n * 1.1)}"/>` : '')).join('').replace(/^/, `<g fill="none" stroke="${color}" stroke-linecap="round" transform="translate(${dx} 0)">`) + '</g>';
  return `<g>${all(sh, 1.2)}${all(c, -.3)}${sway(3)}</g>`;
}

const SPONGE = { base: '#e0ad4c', shade: '#b68433', rim: '#f0cb80', hole: '#5a3c14' };
/** tube sponge */
const tubes = () => [[-18, 34, 10], [19, 28, 10], [-5, 56, 12], [8, 43, 11]].map(([x, h, w]) =>
  `<path d="M${x - w * .4} 8L${x - w / 2} ${-h}H${x + w / 2}L${x + w * .4} 8Z" fill="${SPONGE.base}"/><path d="M${f1(x + w * .1)} 8L${f1(x + w * .14)} ${-h}H${x + w / 2}L${x + w * .4} 8Z" fill="${SPONGE.shade}"/>` +
  `<ellipse cx="${x}" cy="${-h}" rx="${w / 2}" ry="2.7" fill="${SPONGE.rim}"/><ellipse cx="${x}" cy="${-h}" rx="${f1(w * .32)}" ry="1.6" fill="${SPONGE.hole}"/>`).join('');

const BRAIN = { base: '#86b073', shade: '#648c54', line: '#52794a' };
/** brain coral */
function brain(id) {
  const k = id(), dome = 'M-26 8C-30-12-15-26 1-26C19-26 30-12 27 8Z';
  return `<clipPath id="${k}"><path d="${dome}"/></clipPath><path d="${dome}" fill="${BRAIN.base}"/><path d="M8-28C21-20 23-6 19 9H32V-28Z" fill="${BRAIN.shade}" clip-path="url(#${k})"/>` +
    `<path d="M-23 0C-19-7-13 0-11-7C-9-14-3-7 1-13C4-18-1-21-6-20M-4 3C0-4 4 2 8-4C11-9 16-3 20-8M-16-13C-13-17-10-14-8-17M9-15C13-19 16-13 19-14" fill="none" stroke="${BRAIN.line}" stroke-width="2" stroke-linecap="round"/>`;
}

const BRASS = { base: '#cc9c4d', shade: '#9d7331', rim: '#e8c582', glass: '#17303a', shine: '#3f6d7a' };
/** an old diver's helmet */
function helmet(id) {
  const k = id(), body = 'M-23 8C-24-2-20-7-17-9C-22-24-14-38 0-38C14-38 22-24 17-9C20-7 24-2 23 8Z';
  return `<rect x="-3.5" y="-43" width="7" height="7" rx="2" fill="${BRASS.shade}"/><clipPath id="${k}"><path d="${body}"/></clipPath><path d="${body}" fill="${BRASS.base}"/>` +
    `<g clip-path="url(#${k})"><path d="M7-40C15-28 14-14 9-8L13 9H26V-40Z" fill="${BRASS.shade}"/><rect x="-25" y="-9.5" width="50" height="3" fill="${BRASS.rim}"/></g>` +
    `<circle cx="-3" cy="-22" r="10" fill="${BRASS.rim}"/><circle cx="-3" cy="-22" r="7.4" fill="${BRASS.glass}"/><path d="M-8-24A5.4 5.4 0 0 1-3-27.4" fill="none" stroke="${BRASS.shine}" stroke-width="1.8" stroke-linecap="round"/>` +
    `<path d="M-3-29V-15M-10-22H4" stroke="${BRASS.rim}" stroke-width="1.2"/><ellipse cx="13.6" cy="-22" rx="3.4" ry="6" fill="${BRASS.rim}"/><ellipse cx="14.2" cy="-22" rx="2" ry="4.2" fill="${BRASS.glass}"/>`;
}

const ROBOT = { base: '#b7c2cd', shade: '#8c99a7', dark: '#4d5866', visor: '#13212b', eye: '#2DD4BF', lamp: '#FBBF24', weed: '#4d8a3c' };
/** the profile owner builds robots; this one took a swim */
function robot(id) {
  const k = id(), hull = 'M-17-36H17Q22-36 22-31V8H-22V-31Q-22-36-17-36Z', head = 'M-12-66H12Q17-66 17-61V-46Q17-41 12-41H-12Q-17-41-17-46V-61Q-17-66-12-66Z';
  return `<g transform="rotate(-11)"><path d="M20-25L35-33L38-47" fill="none" stroke="${ROBOT.shade}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M33-54L38-47L45-51" fill="none" stroke="${ROBOT.dark}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<rect x="-5" y="-43" width="10" height="9" fill="${ROBOT.dark}"/><path d="M4-66V-75" stroke="${ROBOT.dark}" stroke-width="2"/><circle cx="4" cy="-77" r="3" fill="${ROBOT.lamp}"/>` +
    `<clipPath id="${k}"><path d="${hull}${head}"/></clipPath><path d="${hull}${head}" fill="${ROBOT.base}"/><rect x="8" y="-68" width="16" height="78" fill="${ROBOT.shade}" clip-path="url(#${k})"/>` +
    `<rect x="-12.5" y="-60" width="25" height="12" rx="6" fill="${ROBOT.visor}"/><circle cx="-5.5" cy="-54" r="3" fill="${ROBOT.eye}"/><circle cx="5.5" cy="-54" r="3" fill="${ROBOT.eye}"><animate attributeName="opacity" values="1;1;.12;1;1" keyTimes="0;.86;.9;.94;1" dur="4.2s" repeatCount="indefinite"/></circle>` +
    `<rect x="-14" y="-28" width="19" height="13" rx="2" fill="${ROBOT.dark}"/><circle cx="-9" cy="-21.5" r="1.8" fill="${ROBOT.eye}"/><circle cx="-4" cy="-21.5" r="1.8" fill="${ROBOT.lamp}"/><circle cx="1" cy="-21.5" r="1.8" fill="#FB7185"/>` +
    `<path d="M-19-63C-23-68-16-72-14-67C-11-73-5-70-7-65Z" fill="${ROBOT.weed}"/></g>`;
}

const heap = list => () => list.map(([x, y, rx, ry, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${STONE[c]}"/>`).join('');
const pebbles = heap([[-13, 1, 5.4, 3.4, 'base'], [-3.5, 2, 4.4, 2.7, 'shade'], [5, 0, 6.4, 4, 'light'], [14, 2, 3.6, 2.2, 'base']]);
const gravel = heap([[-9, .5, 4, 2.6, 'shade'], [-1, 1.5, 6.8, 4.2, 'base'], [9.5, 3, 3.4, 2.1, 'light']]), stones = heap([[-4, 1, 5.2, 3.2, 'light'], [5, 2, 4.2, 2.6, 'shade']]);
const FLAT_SHELL = D.fanPath(0, 3, 9.5, 11.6, -168, -12, 5, 3.4);
const scallop = id => {
  const k = id();
  return `<clipPath id="${k}"><path d="${FLAT_SHELL}"/></clipPath><path d="${FLAT_SHELL}" fill="#f0b7a4"/><path d="M3-10C7-4 6 0 4 5H14V-10Z" fill="#d08f7c" clip-path="url(#${k})"/>`;
};

// ---------- the catalogue ----------

// How far each reaches to the left, to the right and up (also while it sways), how deep it stands in the sand, its scale, its drawing
const leaf = ['#6aa84f', '#4d8a3c'], weed = ['#3f8a5a', '#2f7049'], stem = ['#5fa15a', '#417e43'], olive = ['#7d9a43', '#5b7532'];
const STEMS = [[-30, 48, -7], [-19, 72, -6], [-7, 86, -3], [5, 79, 4], [17, 66, 6], [28, 44, 7]];
const THINGS = {
  rock1: [47, 31, 33, -2, 1.3, D.rock1], rock2: [43, 46, 24, -2, 1.3, D.rock2], rock3: [45, 43, 23, -2, 1.3, D.rock3], arch: [69, 70, 85, 6, 1, arch],
  pcb: [63, 53, 72, 16, 1.1, (id, o) => D.pcb(id, o.pcbLed, o.pcbFont)], robot: [33, 36, 80, 4, 1, robot], castle: [48, 48, 100, 8, 1, () => D.castle()],
  ship: [123, 74, 106, 14, 1.3, D.ship], statue: [24, 30, 73, 4, 1.25, D.statue], chest: [26, 26, 42, 3, 1, D.chest],
  helmet: [24, 23, 43, 0, 1, helmet], amphora: [43, 28, 53, 2, 1, amphora], clam: [30, 29, 52, -2, 1, D.clam],
  coral: [37, 38, 63, -2, 1.35, () => D.coral()], twig: [20, 20, 33, -2, .7, () => D.coral(8)], fan: [32, 35, 65, 0, 1, () => seaFan('#a97bd0', '#8157a8')],
  redFan: [32, 35, 65, 0, 1, () => seaFan('#e07a72', '#b4544f')], tubes: [24, 24, 59, 0, 1, tubes], brain: [27, 27, 26, 0, 1, brain], anemone: [37, 37, 45, 0, 1, anemone],
  grass: [25, 17, 83, 3, .75, () => D.grass(...weed)], sword: [35, 31, 60, 3, 1.05, () => D.sword(...leaf)],
  stems: [43, 41, 87, 4, 1, () => D.stemPlant(...stem, STEMS)], kelp: [51, 47, 95, 4, 1, () => kelp(...olive)], anubias: [55, 48, 86, -1, 1.4, D.anubias],
  pebbles: [19, 18, 4, 2, 1, pebbles], gravel: [14, 14, 3, 2, 1, gravel], stones: [10, 10, 3, 2, 1, stones], scallop: [10, 9, 8, 2, 1, scallop], coins: [5, 10, 1, 1, 1, () => D.coins()],
};

// What stands in each tank, from left to right (width of the tank: TANKS in renderer.js); `|`: a wider gap between two groups
const SCENES = {
  800: 'far:kelp rock1 mid:fan | pcb sword | chest coral | mid:brain clam | helmet far:stems',
  960: 'far:kelp rock1 mid:fan | pcb sword | far:arch | chest coral | mid:brain clam | helmet mid:tubes far:stems',
  1120: 'far:kelp rock1 mid:fan | pcb sword | far:castle amphora mid:brain | anemone chest | coral clam | helmet mid:tubes grass far:stems',
  1280: 'far:kelp rock1 mid:fan | pcb sword | far:castle amphora mid:brain | anemone chest | far:arch robot | coral clam | helmet mid:tubes grass far:stems',
  1520: 'far:kelp rock1 mid:fan | pcb sword | far:castle amphora mid:brain | mid:statue anemone chest | far:ship robot | coral mid:redFan | far:arch clam | helmet mid:tubes grass far:stems',
  1760: 'far:kelp rock1 mid:fan | pcb sword mid:statue | far:castle amphora mid:brain | anubias chest | far:ship anemone | robot coral mid:redFan | far:arch clam twig | helmet mid:tubes rock2 | grass far:stems',
};
const ROWS = { far: [.66, .56, 1], mid: [.8, .26, 2], main: [.92, 0, 3] };    // [scale, haze, dune whose crest hides the foot of the things]
const LITTER = ['pebbles', 'scallop', 'gravel', 'stones'];                // on the sand in front, and coins that fell out of the chest
const VENTS = { pcb: [16, -72], helmet: [8, -34], clam: [0, -30], robot: [6, -62], amphora: [-38, -36], chest: [14, -36], ship: [30, -40] };   // [dx, dy]

// ---------- the floor ----------

function randomFrom(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** The crests of four dunes, y(i, x), measured from the sand in front, which begins with the last one. In a bigger tank they lie further apart. */
function dunes(width) {
  const deep = 1 + (width - 800) / 2400;
  const waves = [[35, 3.4, 520, 1.1, 1.6, 210, .3], [22, 3, 420, .6, 1.4, 170, 2.1], [11, 2.6, 380, 2.4, 1.2, 150, .4], [0, 2.4, 460, 4, 1, 190, 1.3]];
  return (i, x) => { const [up, a1, l1, p1, a2, l2, p2] = waves[i]; return a1 * Math.sin(x / l1 * 2 * Math.PI + p1) + a2 * Math.sin(x / l2 * 2 * Math.PI + p2) - up * deep; };
}

/** Where everything stands: a group close together, the rest of the width shared out between the groups, a little of it at the glass. */
function layout(width) {
  const rnd = randomFrom(width), crest = dunes(width), CLOSE = 5;
  const groups = SCENES[width].split(' | ').map(g => g.split(' ').map(word => { const [name, row = 'main'] = word.split(':').reverse(); return { name, row, scale: ROWS[row][0] }; }));
  const room = g => g.reduce((n, t) => n + (THINGS[t.name][0] + THINGS[t.name][1]) * t.scale + CLOSE, -CLOSE), gaps = [.35, ...groups.slice(1).map(() => .7 + .6 * rnd()), .35];
  const unit = (width - groups.reduce((n, g) => n + room(g), 0)) / gaps.reduce((a, b) => a + b, 0);
  let x = 0;
  return groups.flatMap((g, i) => {
    x += gaps[i] * unit;
    return g.map((t, k) => {
      const [left, right, high, depth] = THINGS[t.name].map(v => v * t.scale), at = f1(x + (k ? CLOSE : 0) + left), y = crest(ROWS[t.row][2], at) + depth;
      x = at + right;
      return { ...t, x: at, y, box: [at - left, y - high, at + right] };
    });
  });
}

/** How high the things reach above the sand in front. */
const skyline = width => Math.max(...layout(width).map(t => -t.box[1]));

/** Two ridges of a far-off reef, higher at the sides, barely darker or lighter than the water. */
function reef(width, height, bed, water) {
  const ridge = (tall, seed, tone) => {
    const y = x => {
      const side = Math.abs(2 * x / width - 1), bumps = .5 + .5 * Math.sin(x / 83 + seed) * Math.sin(x / 41 + seed * 2.3), long = .5 + .5 * Math.sin(x / 190 + seed * 1.7);
      return bed - 37 - tall * (.3 + .55 * side ** 1.8 + .28 * long + .2 * bumps);
    };
    const third = 40 / 3, slope = x => (y(x + 1) - y(x - 1)) / 2;
    let d = `M0 ${f1(y(0))}`;
    for (let x = 0; x < width; x += 40) d += `C${[x + third, y(x) + slope(x) * third, x + 2 * third, y(x + 40) - slope(x + 40) * third, x + 40, y(x + 40)].map(f1).join(' ')}`;
    return `<path d="${d}V${f1(height + 6)}H0Z" fill="${mix(water, '#6f959c', tone)}"/>`;
  };
  const tall = width * .15;
  return ridge(tall, 1.4, .13) + ridge(tall * .62, 4.1, .24);
}

/** everything in a drawing blended towards the water (haze), and its swaying shifted in time */
const sink = (markup, water, t) => (t ? markup.replace(/#[0-9a-f]{6}\b/gi, c => mix(c, water, t)) : markup);
const later = (markup, s) => markup.replace(/begin="-([\d.]+)s"/g, (_, v) => `begin="-${f1(+v + s)}s"`);

/**
 * The floor with everything on it.
 * @param {{width:number, height:number, bed:number, walked:number[][], bgColor:string, sandColor:string, pcbLed:string, pcbFont:string}} o
 *   bed: where the sand in front begins; walked: the boxes [left, top, right, bottom] in which animals walk there
 * @returns {{svg: string, vents: number[][]}} markup, and the places [x, y] where bubbles rise
 */
function renderScenery(o) {
  const { width, height, bed, walked, bgColor: water, sandColor: sand } = o, crest = dunes(width), rnd = randomFrom(width + 1), things = layout(width), vents = [], front = height - bed;
  let n = 0;
  const id = () => `dc-${n++}`, draw = (name, x, y, scale, haze) => D.place(f1(x), y, f1(THINGS[name][4] * scale * 100) / 100, sink(later(THINGS[name][5](id, o), rnd() * 9), water, haze));
  const row = key => things.filter(t => t.row === key).map(({ name, x, y, scale }) => {
    if (VENTS[name]) vents.push([f1(x + VENTS[name][0] * scale), f1(bed + y + VENTS[name][1] * scale)]);
    return draw(name, x, bed + y, scale, ROWS[key][1]);
  }).join('');
  const dune = (y, tone, haze = 0) => {
    let d = `M0 ${f1(y(0))}`;
    for (let x = 16; x < width + 16; x += 16) d += `L${x} ${f1(y(x))}`;
    return `<path d="${d}V${f1(height + 6)}H0Z" fill="${mix(shade(sand, tone), water, haze)}"/>`;        // past the glass, or what is buried would shine through its edge
  };
  const behind = i => x => bed + crest(i, x);
  let svg = reef(width, height, bed, water) + dune(behind(0), -58, .4) + row('far') + dune(behind(1), -46, .1) + row('mid') + dune(behind(2), -17) + row('main') + dune(behind(3), 10);

  // the sand in front: where it is deep, long flat waves, the nearer the lighter
  if (front > 60) [[.36, 14, 610, .9], [.68, 18, 740, 3.6]].forEach(([at, tone, long, p], i) => { svg += dune(x => bed + at * front + 4.2 * Math.sin(x / long * 2 * Math.PI + p) + 1.6 * Math.sin(x / 230 * 2 * Math.PI + 2 * p + i), tone); });
  // ripples, and grains packed into two paths (one per opacity), which get bigger towards the glass
  const d = ['', ''], grain = shade(sand, -40), place = () => { const x = rnd() * width, t = rnd(); return [x, lerp(bed + crest(3, x) + 5, height - 3, t), t]; };
  for (let i = 0; i < Math.round(width * front / 420); i++) {
    const [x, y, t] = place(), r = f1((.5 + rnd() * 1.1) * (.8 + .5 * t));
    d[i % 2] += `M${f1(x - r)} ${f1(y)}a${r} ${r} 0 1 0 ${f1(2 * r)} 0a${r} ${r} 0 1 0 ${f1(-2 * r)} 0`;
  }
  const ripples = front > 60 ? Array.from({ length: Math.round(width / 62) }, () => { const [x, y, t] = place(), w = f1((9 + 9 * rnd()) * (.7 + .6 * t)); return `M${f1(x)} ${f1(Math.min(y, height - 8))}q${f1(w / 2)} ${f1(-w * .18)} ${w} 0t${w} 0`; }).join('') : '';
  if (ripples) svg += `<path d="${ripples}" fill="none" stroke="${shade(sand, -18)}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`;
  svg += `<path d="${d[0]}" fill="${grain}" opacity=".45"/><path d="${d[1]}" fill="${grain}" opacity=".7"/>`;

  // pebbles and shells, where nobody walks
  const taken = [...walked], lay = (name, x, y, scale) => {
    const [left, right, high, low] = [...THINGS[name].slice(0, 3), 6].map(v => v * scale + 5), box = [x - left, y - high, x + right, y + low];
    if (box[0] < 0 || box[2] > width || box[3] > height + 2 || box[1] < bed + crest(3, x) || taken.some(b => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1])) return false;
    svg += draw(name, x, f1(y), scale, 0);
    return taken.push(box);
  };
  for (const t of things) if (t.name === 'chest') lay('coins', t.x + 22, bed + 11, 1);
  for (let i = 0, tries = 0; i < Math.round(width / 190) && tries < 400; tries++) { const [x, y, t] = place(); if (lay(LITTER[i % LITTER.length], x, y, f1((.85 + .3 * t) * 10) / 10)) i++; }
  return { svg, vents };
}

module.exports = { renderScenery, skyline, layout, THINGS };
