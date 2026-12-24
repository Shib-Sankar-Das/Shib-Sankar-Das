// profile mod (new file): the floor of the larger tanks.
//
// With more languages the fish move into a bigger aquarium (TANKS in renderer.js): the scene gets wider and
// higher and is drawn smaller, to fit the same place on the page. So everything standing in it shrinks, and
// this file fills the longer floor with more things, in up to four rows, which also gives the tank depth:
//   far     silhouettes sunk into the colour of the water, behind the last dune (with a faint reef beyond them)
//   middle  a little hazy, between the dunes
//   main    the row the small tank has
//   front   small things lying on the sand
// The things of decorations.js are used again; the ones added here follow the same style: two opaque tones per
// surface, light from the upper left, no outlines, bases buried in the sand.
'use strict';

const D = require('./decorations');
const { stone, sway, shade, mix, STONE } = D;

const f1 = v => { const r = Math.round(v * 10) / 10; return r === 0 ? 0 : r; };
const rad = deg => deg * Math.PI / 180;

// ---------- new things ----------

/** natural stone arch */
const arch = id => stone(id, 'M-66 8C-74-32-60-74-18-83C26-92 63-64 65-20L70 8H35C36-20 29-45 3-49C-23-52-35-26-32 8Z', 'M20-95C46-72 50-30 43 10H74V-95Z');

/** kelp: three tall stems, leaves left and right in turn, all leaves of a stem in two paths */
function kelp(c, sh) {
  return [[-15, 176, -14], [1, 236, 8], [15, 148, 16]].map(([x, h, lean], i) => {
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

const STAR = { base: '#ee9a52', shade: '#c2703a', dot: '#ffd9a8' };
function starfish() {
  const P = (i, r) => { const a = rad(-78 + i * 36); return [f1(Math.cos(a) * r), f1(Math.sin(a) * r * .52)]; };
  const poly = (from, n) => Array.from({ length: n }, (_, i) => P(from + i, (from + i) % 2 ? 4.6 : 13).join(' ')).join('L');
  const dots = [0, 2, 4, 6, 8].map(i => { const [x, y] = P(i, 7.4); return `<circle cx="${x}" cy="${y}" r="1" fill="${STAR.dot}"/>`; }).join('');
  return `<path d="M${poly(0, 10)}Z" fill="${STAR.base}" stroke="${STAR.base}" stroke-width="4" stroke-linejoin="round"/>` +
    `<path d="M0 0L${poly(1, 3)}Z" fill="${STAR.shade}" stroke="${STAR.shade}" stroke-width="4" stroke-linejoin="round"/>${dots}`;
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

function urchin() {
  let d = '';
  for (let i = 0; i < 15; i++) { const a = rad(-188 + i * 14), r = i % 2 ? 19 : 16; d += `M0-6L${f1(Math.cos(a) * r)} ${f1(-6 + Math.sin(a) * r)}`; }
  return `<path d="${d}" stroke="#7a66ad" stroke-width="1.5" stroke-linecap="round"/><circle cy="-6" r="9" fill="#5a4a8a"/><path d="M3-14.5A9 9 0 0 1 3 2.5C6-2 6-10 3-14.5Z" fill="#45386d"/>`;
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

const pebbles = () => [[-13, 1, 5.4, 3.4, STONE.base], [-3.5, 2, 4.4, 2.7, STONE.shade], [5, 0, 6.4, 4, STONE.light], [14, 2, 3.6, 2.2, STONE.base]]
  .map(([x, y, rx, ry, c]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`).join('');
const FLAT_SHELL = D.fanPath(0, 3, 9.5, 11.6, -168, -12, 5, 3.4);
const scallop = id => {
  const k = id();
  return `<clipPath id="${k}"><path d="${FLAT_SHELL}"/></clipPath><path d="${FLAT_SHELL}" fill="#f0b7a4"/><path d="M3-10C7-4 6 0 4 5H14V-10Z" fill="#d08f7c" clip-path="url(#${k})"/>`;
};

// ---------- the catalogue: [room to the left, room to the right, depth in the sand, scale, drawing] ----------

const leaf = ['#6aa84f', '#4d8a3c'], weed = ['#3f8a5a', '#2f7049'], stem = ['#5fa15a', '#417e43'], olive = ['#7d9a43', '#5b7532'];
const THINGS = {
  rock1: [48, 31, -2, 1.3, D.rock1], rock2: [43, 47, -2, 1.3, D.rock2], rock3: [45, 44, -2, 1.3, D.rock3], arch: [70, 70, 0, 1, arch],
  pcb: [58, 62, 16, 1.1, (id, o) => D.pcb(id, o.pcbLed, o.pcbFont)], robot: [30, 48, 4, 1, robot], castle: [50, 50, 4, 1, () => D.castle()],
  ship: [118, 82, -3, 1.3, D.ship], statue: [26, 28, 2, 1.25, D.statue], chest: [27, 46, 3, 1, id => D.chest(id) + D.place(33, -3, 1, D.coins())],
  helmet: [25, 25, 0, 1, helmet], amphora: [44, 34, 2, 1, amphora], clam: [32, 32, -2, 1, D.clam],
  coral: [37, 38, -2, 1.35, () => D.coral()], twig: [20, 20, -2, .7, () => D.coral(8)], fan: [34, 34, 0, 1, () => seaFan('#a97bd0', '#8157a8')],
  redFan: [34, 34, 0, 1, () => seaFan('#e07a72', '#b4544f')], tubes: [25, 26, 0, 1, tubes], brain: [30, 30, 0, 1, brain], anemone: [34, 34, 0, 1, anemone],
  grass: [38, 27, 3, 1.1, () => D.grass(...weed)], sword: [38, 38, 3, 1.05, () => D.sword(...leaf)], stems: [33, 36, 4, 1.85, () => D.stemPlant(...stem, D.STEMS_CORNER)],
  bush: [32, 36, 4, 1.45, () => D.stemPlant(...stem, D.STEMS_SMALL)], kelp: [48, 50, 4, 1, () => kelp(...olive)], anubias: [52, 49, -1, 1.4, D.anubias],
  red: [27, 33, 3, 1.05, () => D.redPlant(D.RED.leaf, D.RED.leafSh, D.RED.stem)], ribbons: [40, 43, 4, .85, () => D.redTape('#c95a44', '#9c3e30')],
  starfish: [16, 16, 2, 1, starfish], urchin: [20, 20, 0, 1, urchin], pebbles: [20, 20, 2, 1, pebbles], scallop: [13, 13, 2, 1, scallop], coins: [6, 12, 1, 1, () => D.coins()],
};

// what stands in each larger tank, from left to right (its size and the number of languages: TANKS in renderer.js)
const SCENES = {
  960: {
    far: 'kelp arch bush tubes rock2 stems',
    main: 'rock1 grass pcb sword rock2 anemone chest twig coral clam rock3 grass',
    front: 'pebbles starfish scallop pebbles',
  },
  1120: {
    far: 'stems rock2 kelp castle bush arch kelp',
    middle: 'fan brain bush tubes',
    main: 'rock1 grass pcb sword anemone rock2 amphora chest twig coral clam helmet rock3 grass',
    front: 'pebbles starfish urchin scallop pebbles',
  },
  1280: {
    far: 'kelp rock3 stems castle bush arch stems ship kelp',
    middle: 'grass fan brain bush redFan tubes sword',
    main: 'rock1 grass pcb sword helmet rock2 anemone amphora chest twig coral clam robot tubes rock3 grass',
    front: 'pebbles starfish scallop urchin pebbles starfish coins',
  },
  1520: {
    far: 'kelp rock3 stems castle bush arch kelp rock2 ship stems kelp',
    middle: 'fan grass brain bush statue redFan tubes sword rock1 fan',
    main: 'rock1 grass pcb sword helmet rock2 red anemone amphora chest twig coral clam robot tubes anubias rock3 brain grass',
    front: 'pebbles starfish scallop urchin pebbles coins starfish scallop pebbles',
  },
  1760: {
    far: 'kelp rock3 stems castle bush arch kelp rock2 ribbons stems ship bush arch kelp',
    middle: 'fan grass brain bush statue redFan tubes sword rock1 fan ribbons brain grass',
    main: 'rock1 grass pcb sword helmet rock2 red anemone amphora chest twig coral clam robot tubes anubias rock3 fan statue sword twig brain grass',
    front: 'pebbles starfish scallop urchin pebbles coins starfish scallop urchin pebbles starfish',
  },
};
const VENTS = { pcb: [16, -72], helmet: [8, -34], clam: [0, -30], robot: [6, -62], amphora: [-38, -36], chest: [14, -36], ship: [30, -40] };   // [dx, dy]

const ROWS = {                                                 // [scale, haze, dune the row stands behind]
  far: [.72, .56, 1], middle: [.84, .26, 2], main: [1, 0, 3], front: [1, 0, 4],
};

// ---------- the floor ----------

/** Four dunes, the last one in front; y(i, x) is the surface of dune i. The floor is deeper in a bigger tank. */
function floorOf(width, height) {
  const deep = 1 + (width - 800) / 2400;
  const waves = [[58, 3.4, 520, 1.1, 1.6, 210, .3], [45, 3, 420, .6, 1.4, 170, 2.1], [34, 2.6, 380, 2.4, 1.2, 150, .4], [23, 2.4, 460, 4, 1, 190, 1.3]];
  const y = (i, x) => { const [up, a1, l1, p1, a2, l2, p2] = waves[i]; return height - up * deep + a1 * Math.sin(x / l1 * 2 * Math.PI + p1) + a2 * Math.sin(x / l2 * 2 * Math.PI + p2); };
  const path = i => {
    let d = `M0 ${f1(y(i, 0))}`;
    for (let x = 16; x < width + 16; x += 16) d += `L${x} ${f1(y(i, x))}`;
    return d + `V${height + 6}H0Z`;                // past the glass, or what is buried would shine through its edge
  };
  return { y, path };
}

/** Two ridges of a far-off reef, higher at the sides, barely darker or lighter than the water. */
function reef(width, height, water) {
  const ridge = (tall, seed, tone) => {
    const y = x => {
      const side = Math.abs(2 * x / width - 1), bumps = .5 + .5 * Math.sin(x / 83 + seed) * Math.sin(x / 41 + seed * 2.3), long = .5 + .5 * Math.sin(x / 190 + seed * 1.7);
      return height - 63 - tall * (.3 + .55 * side ** 1.8 + .28 * long + .2 * bumps);
    };
    const third = 40 / 3, slope = x => (y(x + 1) - y(x - 1)) / 2;
    let d = `M0 ${f1(y(0))}`;
    for (let x = 0; x < width; x += 40) d += `C${[x + third, y(x) + slope(x) * third, x + 2 * third, y(x + 40) - slope(x + 40) * third, x + 40, y(x + 40)].map(f1).join(' ')}`;
    return `<path d="${d}V${height + 6}H0Z" fill="${mix(water, '#6f959c', tone)}"/>`;
  };
  const tall = height * .3;
  return ridge(tall, 1.4, .13) + ridge(tall * .62, 4.1, .24);
}

function randomFrom(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** Spreads things over the width: what is left of it is shared out as uneven gaps, the outer ones small. */
function spread(names, scale, width, rnd) {
  const room = names.map(n => (THINGS[n][0] + THINGS[n][1]) * scale), gaps = Array.from({ length: names.length + 1 }, (_, i) => (i % names.length ? .45 + rnd() : .25 + .3 * rnd()));
  const unit = (width - room.reduce((a, b) => a + b, 0)) / gaps.reduce((a, b) => a + b, 0);
  let x = 0;
  return names.map((n, i) => { x += gaps[i] * unit; const at = x + THINGS[n][0] * scale; x += room[i]; return at; });
}

/** everything in a drawing blended towards the water (haze), and its swaying shifted in time */
const sink = (markup, water, t) => (t ? markup.replace(/#[0-9a-f]{6}\b/gi, c => mix(c, water, t)) : markup);
const later = (markup, s) => markup.replace(/begin="-([\d.]+)s"/g, (_, v) => `begin="-${f1(+v + s)}s"`);

/**
 * Sand and scenery of a tank wider than the standard 800.
 * @param {{width:number, height:number, bgColor:string, sandColor:string, pcbLed:string, pcbFont:string}} o
 * @returns {{svg: string, vents: number[][]}} markup, and the places [x, y] where bubbles rise
 */
function renderScenery(o) {
  const { width, height, bgColor: water, sandColor: sand } = o, scene = SCENES[width], floor = floorOf(width, height), rnd = randomFrom(width);
  const vents = [];
  let n = 0;
  const id = () => `dc-${n++}`;
  const row = key => {
    if (!scene[key]) return '';
    const [scale, haze, dune] = ROWS[key], names = scene[key].split(' '), at = spread(names, scale, width, rnd);
    return names.map((name, i) => {
      const [, , depth, size, draw] = THINGS[name], x = f1(at[i]);
      const surface = key === 'front' ? floor.y(3, x) + 4 + rnd() * 6 : floor.y(dune, x) + depth * scale;
      if (VENTS[name]) vents.push([f1(x + VENTS[name][0] * scale), f1(surface + VENTS[name][1] * scale)]);
      return D.place(x, surface, f1(size * scale * 100) / 100, sink(later(draw(id, o), rnd() * 9), water, haze));
    }).join('');
  };
  const dune = (i, tone, haze) => `<path d="${floor.path(i)}" fill="${mix(shade(sand, tone), water, haze)}"/>`;

  // grains in the front dune, packed into two paths (one per opacity)
  const d = ['', ''];
  for (let i = 0; i < Math.round(width * .17); i++) {
    const x = rnd() * width, top = floor.y(3, x) + 4, y = top + rnd() * (height - 3 - top), r = f1(.5 + rnd() * 1.1);
    d[i % 2] += `M${f1(x - r)} ${f1(y)}a${r} ${r} 0 1 0 ${f1(2 * r)} 0a${r} ${r} 0 1 0 ${f1(-2 * r)} 0`;
  }
  const grain = shade(sand, -40);
  const svg = reef(width, height, water) + dune(0, -58, .4) + row('far') + dune(1, -46, .1) + row('middle') + dune(2, -17, 0) + row('main') + dune(3, 10, 0) +
    `<path d="${d[0]}" fill="${grain}" opacity=".45"/><path d="${d[1]}" fill="${grain}" opacity=".7"/>` + row('front');
  return { svg, vents };
}

module.exports = { renderScenery, SCENES, THINGS, ROWS };
