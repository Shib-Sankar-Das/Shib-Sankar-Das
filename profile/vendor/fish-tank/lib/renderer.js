// Renderer from GitHub-Fish-Tank by hadoyyo (MIT, see ../LICENSE), vendored and modified for the
// Shib-Sankar-Das profile README. Every change is marked "profile mod"; ../NOTICE.md lists them.
const { getLanguageColor, getFishShape, resolveShapeForLanguage } = require('./fish-shapes');
const { renderDecorations } = require('./decorations');
const { buildFishRoute, planSwim } = require('./swim');
const { BOXES: SHAPE_BOXES, JOINTS: SHAPE_JOINTS } = require('./shape-boxes');   // profile mod
const { renderSnake } = require('./snake');     // profile mod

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
 */
function facingTrack(turns, legs, duration, turnSec, lagSec) {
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
  // 9 samples a turn. The middle one is doubled: the part steps from a narrow sliver on one side to one on
  // the other instead of passing through zero width, where a flat drawing shows as a hairline (a card's edge)
  const keys = [[0, at(0)], [1, at(1)]];
  for (const w of wins) {
    for (let k = 0; k <= 8; k++) {
      const t = +(w.c - half + k * (2 * half) / 8).toFixed(4);
      if (t < 0 || t > 1) continue;
      if (k === 4) keys.push([t, w.from * EDGE_ON], [t, -w.from * EDGE_ON]);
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

/**
 * @param {Array<{language:string, percentage:number, label:string, labelWidth:number, tip:string, tipWidth:number,
 *                icon:{path:string, fill:string}|null}>} languageStats  biggest first; label widths are measured by
 *        profile/render.py with the embedded font, so pills fit their text exactly
 * @param {object} options  profile mod: `theme` carries the Circuit Lab colours and the font family names
 */
function generateAquariumSVG(languageStats, options = {}) {
  const {
    width = 800,
    height = 400,
    idPrefix = 'aq',
    theme = {},
    showBubbles = true,
    showRays = true,
  } = options;
  const T = {
    water: ['#0E3540', '#0A2730', '#061920'], sand: '#7d6a4f', pill: '#0B0F14', pillStroke: '#1F2A36',
    text: '#E6EDF3', muted: '#8B98A5', bubble: '#9feee0', bubbleStroke: 'none', ray: '#bff7ee', rayOpacity: 0.07,
    font: 'JB', fontBold: 'JB', pcbLed: '#4ADE80', ...theme,
  };
  const id = k => `${idPrefix}-${k}`;

  // profile mod: at most nine fish; upstream's 0.5 % floor stays
  const filteredStats = languageStats.filter(stat => stat.percentage > 0.5).slice(0, 9);

  const fishElements = [];
  const swimBounds = { minY: 58, maxY: height - 112 };

  filteredStats.forEach((stat, index) => {
    const { language, percentage } = stat;
    const color = readable(getLanguageColor(language), T.water[1]);
    const shapeName = resolveShapeForLanguage(language, {}, index);

    const size = 22 + Math.pow(percentage / 100, 0.6) * 53;
    const scale = size / 30;
    // profile mod: every fish is already swimming when the image appears (negative begin, spread along
    // its loop) and fades in within ~2 s, instead of fish arriving one by one over half a minute
    const fadeAt = +(index * 0.18).toFixed(2);
    const fade = `<animate attributeName="opacity" values="0;0;1" keyTimes="0;${(fadeAt / (fadeAt + 1.2)).toFixed(3)};1" dur="${(fadeAt + 1.2).toFixed(2)}s" begin="0s" fill="freeze"/>`;

    // profile mod: logo pill under the fish and hover callout above it (neither is ever mirrored); the
    // callout only shows when the SVG is opened on its own (README images get no pointer events)
    const lw = stat.labelWidth, iconW = stat.icon ? 15 : 0;
    const pw = 7 + iconW + lw + 8, ph = 18, px = -pw / 2;
    const pill = labelY => `
      <g class="pill" transform="translate(0 ${labelY})">
        <rect x="${r1(px)}" y="-12.5" width="${r1(pw)}" height="${ph}" rx="9" fill="${T.pill}" fill-opacity=".82" stroke="${color}" stroke-opacity=".55"/>
        ${stat.icon ? `<path transform="translate(${r1(px + 7)} -9.5) scale(${(12 / 24).toFixed(3)})" fill="${stat.icon.fill}" d="${stat.icon.path}"/>` : ''}
        <text x="${r1(px + 7 + iconW)}" y="0" font-family="${T.font}" font-weight="700" font-size="11" fill="${T.text}">${esc(stat.label)}</text>
      </g>`;
    const tw = stat.tipWidth + 20;
    const tip = tipY => `
      <g class="tip" transform="translate(0 ${tipY})">
        <rect x="${r1(-tw / 2)}" y="-16" width="${r1(tw)}" height="24" rx="7" fill="${T.pill}" stroke="${color}"/>
        <path d="M-5 8L0 13L5 8Z" fill="${T.pill}" stroke="${color}"/><rect x="-5.5" y="6" width="11" height="3" fill="${T.pill}"/>
        <text x="0" y="0" text-anchor="middle" font-family="${T.font}" font-weight="400" font-size="11.5" fill="${T.text}">${esc(stat.tip)}</text>
      </g>`;

    // profile mod: Python is a sea snake that slithers along its own track (lib/snake.js)
    if (shapeName === 'python') {
      fishElements.push(renderSnake({
        index, id: k => id(`${k}-${index}`), size, color, outline: readable(adjustColor(color, -70), T.water[1], 1.6),
        width, bounds: swimBounds, rand: seededRandom, pill, tip, title: esc(stat.tip), fade,
      }));
      return;
    }

    // a seeded wandering loop: turns anywhere in the tank, varying speed, depth and pauses (lib/swim.js);
    // motion, turning and pitch share one timeline, so a fish never swims backwards
    const route = buildFishRoute(index, width, height, swimBounds, seededRandom);
    const swim = planSwim(route);
    const swimDuration = +swim.duration.toFixed(3);
    const dur = `${swimDuration}s`;
    const list = (xs, digits = 4) => xs.map(v => +v.toFixed(digits)).join(';');
    const begin = `${-(seededRandom(index * 7 + 3) * swimDuration).toFixed(2)}s`;

    // profile mod: the fish is centred on its own bounding box, so it turns and bends about its middle
    const [bx0, by0, bx1, by1] = SHAPE_BOXES[shapeName] || [-18, -15, 18, 8];
    const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, hw = (bx1 - bx0) / 2, hh = (by1 - by0) / 2;
    const body = getFishShape(shapeName, color);
    const part = (clip, x0, x1) => `<clipPath id="${id(`${clip}-${index}`)}"><rect x="${r1(x0)}" y="${r1(-hh - 20)}" width="${r1(x1 - x0)}" height="${r1(2 * hh + 40)}"/></clipPath>`;
    const tailAt = -0.42 * hw;                     // joint between mid-body and tail
    const clips = part('front', -0.6, hw + 20) + part('mid', tailAt - 0.6, 0.6) + part('tail', -hw - 20, tailAt + 0.6);
    const shapeId = id(`shape-${index}`);        // drawn once, shown three times (front, mid-body, tail)
    const shapeDef = `<g id="${shapeId}" transform="translate(${r1(-cx)} ${r1(-cy)})">${body}</g>`;
    const piece = clip => `<g clip-path="url(#${id(`${clip}-${index}`)})"><use href="#${shapeId}" xlink:href="#${shapeId}"/></g>`;

    // profile mod: turning. Upstream squashed the whole fish flat and stretched it out the other way, like a
    // card being flipped. Now each half of the body yaws like a solid: its side view narrows with cos(angle),
    // and its cross-section (a rounded cap at the middle, width ∝ sin(angle)) shows while it points at the
    // viewer, so the fish keeps its thickness. The rear half yaws a beat after the head: the body curls round.
    const facing = lagSec => {
      const f = facingTrack(swim.turns, route.legs, swim.duration, TURN_SECONDS, lagSec);
      const anim = values => `<animateTransform attributeName="transform" type="scale" values="${values.join(';')}" ` +
        `keyTimes="${list(f.keyTimes)}" dur="${dur}" begin="${begin}" repeatCount="indefinite"/>`;
      return {
        side: anim(f.values.map(v => `${+v.toFixed(2)} 1`)),
        end: anim(f.values.map(v => `${+Math.sqrt(Math.max(0, 1 - v * v)).toFixed(2)} 1`)),
      };
    };
    const head = facing(0), rear = facing(TURN_LAG);
    // the cross-section: as tall as the body is at the joint (measured per shape), a little inside its outline
    const [jy0, jy1] = SHAPE_JOINTS[shapeName] || [cy - 0.4 * hh, cy + 0.4 * hh];
    const capRy = 0.46 * (jy1 - jy0), capRx = 0.45 * capRy, capY = (jy0 + jy1) / 2 - cy;
    const cap = anim => `<g>${anim}<ellipse cy="${r1(capY)}" rx="${r1(capRx)}" ry="${r1(capRy)}" fill="${color}"/></g>`;
    // profile mod: swimming. A wave runs down the rear of the body: the mid-body sways a little about the
    // centre, the tail a lot more about its joint and a quarter-beat later (shear keeps the seams closed)
    const beat = +(0.85 + seededRandom(index * 13 + 5) * 0.4 + size / 150).toFixed(2);
    const wag0 = -(seededRandom(index * 17 + 9) * beat + beat);
    const EASE = '0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1;0.37 0 0.63 1';
    const wag = (deg, delay) => `<animateTransform attributeName="transform" type="skewY" values="0;${deg};0;${-deg};0" ` +
      `keyTimes="0;.25;.5;.75;1" calcMode="spline" keySplines="${EASE}" dur="${beat}s" begin="${(wag0 + delay).toFixed(2)}s" repeatCount="indefinite"/>`;

    const fishSVG = `
    <g class="fish" opacity="0">
      <title>${esc(stat.tip)}</title>
      ${fade}
      <defs>${clips}${shapeDef}</defs>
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
        <animateTransform attributeName="transform" type="rotate" values="${swim.pitch.values.join(';')}"
          keyTimes="${list(swim.pitch.keyTimes)}" dur="${dur}" repeatCount="indefinite" begin="${begin}"/>
        <g transform="scale(${+scale.toFixed(3)})">
          <g>${rear.side}
            <g>${wag(3.5, 0)}
              <g transform="translate(${r1(tailAt)} 0)"><g>${wag(9, beat * 0.22)}<g transform="translate(${r1(-tailAt)} 0)">${piece('tail')}</g></g></g>
              ${piece('mid')}
            </g>
          </g>
          ${cap(rear.end)}${cap(head.end)}
          <g>${head.side}${piece('front')}</g>
        </g>
      </g>
      ${pill(Math.round(hh * scale + 17))}
      ${tip(-Math.round(hh * scale + 19))}
    </g>
  `;

    fishElements.push(fishSVG);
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

  // profile mod: slow light shafts from the surface
  const rays = !showRays ? '' : [[150, 70, 9.5, 0], [390, 52, 12, -3], [610, 84, 10.5, -6]].map(([x, w, dur, b]) => `
      <path d="M${x - w / 2} 0H${x + w / 2}L${x + w * 1.6} ${height * .82}H${x - w * .4}Z" fill="url(#${id('ray')})" opacity="${T.rayOpacity}">
        <animate attributeName="opacity" values="${T.rayOpacity};${(T.rayOpacity * 2.2).toFixed(3)};${T.rayOpacity}" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/>
      </path>`).join('');

  // sand + decorations (lib/decorations.js); bubbles are appended below, fish come after
  let decorations = renderDecorations({
    bgColor: T.water[1], sandColor: T.sand,
    showRocks: true, showPlants: true, showPlantsAlt: false,
    showCastle: false, showPcb: true, pcbLed: T.pcbLed, pcbFont: T.font,
    showShip: false, showChest: true, showAnubias: false,
    showShell: true, showStatue: false,
  });

  if (showBubbles) {
    // profile mod: the upstream bubble columns, with themed colour; one column rises from the board's LED
    const cols = [[120, 30, [[0, 4, 4.8, 0], [5, 2.5, 5.3, .3], [-2, 3, 4.5, .7]]], [380, 35, [[0, 3.2, 5.6, 1], [5, 2, 5, 1.5]]],
      [580, 40, [[0, 3.5, 4.4, 2], [-5, 2, 5.1, 2.3], [8, 2.8, 5.5, 2.7]]], [750, 30, [[0, 2.5, 6.2, .8]]], [214, 52, [[0, 2.2, 5.8, 1.2], [3, 1.6, 6.4, 3.4]]]];
    decorations += cols.map(([cx, dy, bs]) => `<g>${bs.map(([ox, r, dur, b]) => `
        <circle cx="${cx + ox}" cy="${height - dy}" r="${r}" fill="${T.bubble}" fill-opacity=".55" stroke="${T.bubbleStroke}" stroke-opacity=".35">
          <animate attributeName="cy" from="${height - dy}" to="25" dur="${dur}s" repeatCount="indefinite" begin="${b}s"/>
          <animate attributeName="cx" values="${cx + ox};${cx + ox + 3};${cx + ox - 3};${cx + ox + 1};${cx + ox}" dur="${(dur / 2).toFixed(1)}s" repeatCount="indefinite" begin="${b}s"/>
          <animate attributeName="opacity" from=".9" to="0" dur="${dur}s" repeatCount="indefinite" begin="${b}s"/>
        </circle>`).join('')}</g>`).join('');
  }

  const borderRadius = 12;
  // profile mod: no outer glass frame or legend panel (the README card draws the frame and the share bar);
  // ids are prefixed so the tank can be nested inside another SVG
  const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
      <style>.fish .tip{opacity:0;transition:opacity .2s}.fish:hover .tip{opacity:1}.fish{cursor:default}</style>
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

module.exports = { generateAquariumSVG, buildFishRoute, readable };
