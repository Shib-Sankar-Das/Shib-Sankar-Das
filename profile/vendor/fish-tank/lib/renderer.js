// Renderer from GitHub-Fish-Tank by hadoyyo (MIT, see ../LICENSE), vendored and modified for the
// Shib-Sankar-Das profile README. Every change is marked "profile mod"; ../NOTICE.md lists them.
const { getLanguageColor, getFishShape, resolveShapeForLanguage } = require('./fish-shapes');
const { renderDecorations } = require('./decorations');
const { buildFishRoute, planSwim } = require('./swim');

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

    // a seeded wandering loop: turns anywhere in the tank, varying speed, depth and pauses (lib/swim.js);
    // motion, turning and pitch share one timeline, so a fish never swims backwards
    const route = buildFishRoute(index, width, height, swimBounds, seededRandom);
    const swim = planSwim(route);
    const swimDuration = +swim.duration.toFixed(3);
    const list = (xs, digits = 4) => xs.map(v => +v.toFixed(digits)).join(';');
    // profile mod: every fish is already swimming when the image appears (negative begin, spread along
    // its loop) and fades in within ~2 s, instead of fish arriving one by one over half a minute
    const begin = `${-(seededRandom(index * 7 + 3) * swimDuration).toFixed(2)}s`;
    const fadeAt = +(index * 0.18).toFixed(2);

    const sx = scale;   // facing +1 = the shape's own orientation (nose right)
    const sy = scale;

    // profile mod: logo pill under the fish (never mirrored: it sits outside the facing flip)
    const labelY = Math.round(scale * 16 + 12);
    const lw = stat.labelWidth, iconW = stat.icon ? 15 : 0;
    const pw = 7 + iconW + lw + 8, ph = 18, px = -pw / 2;
    const pill = `
      <g class="pill" transform="translate(0 ${labelY})">
        <rect x="${r1(px)}" y="-12.5" width="${r1(pw)}" height="${ph}" rx="9" fill="${T.pill}" fill-opacity=".82" stroke="${color}" stroke-opacity=".55"/>
        ${stat.icon ? `<path transform="translate(${r1(px + 7)} -9.5) scale(${(12 / 24).toFixed(3)})" fill="${stat.icon.fill}" d="${stat.icon.path}"/>` : ''}
        <text x="${r1(px + 7 + iconW)}" y="0" font-family="${T.font}" font-weight="700" font-size="11" fill="${T.text}">${esc(stat.label)}</text>
      </g>`;
    // profile mod: hover callout (only when the SVG is opened on its own; README images get no pointer events)
    const tw = stat.tipWidth + 20;
    const tipY = -Math.round(scale * 22 + 20);
    const tip = `
      <g class="tip" transform="translate(0 ${tipY})">
        <rect x="${r1(-tw / 2)}" y="-16" width="${r1(tw)}" height="24" rx="7" fill="${T.pill}" stroke="${color}"/>
        <path d="M-5 8L0 13L5 8Z" fill="${T.pill}" stroke="${color}"/><rect x="-5.5" y="6" width="11" height="3" fill="${T.pill}"/>
        <text x="0" y="0" text-anchor="middle" font-family="${T.font}" font-weight="400" font-size="11.5" fill="${T.text}">${esc(stat.tip)}</text>
      </g>`;

    const fishSVG = `
    <g class="fish" opacity="0">
      <title>${esc(stat.tip)}</title>
      <animate attributeName="opacity" values="0;0;1" keyTimes="0;${(fadeAt / (fadeAt + 1.2)).toFixed(3)};1" dur="${(fadeAt + 1.2).toFixed(2)}s" begin="0s" fill="freeze"/>

      <animateMotion
        dur="${swimDuration}s"
        repeatCount="indefinite"
        begin="${begin}"
        calcMode="spline"
        keyPoints="${list(swim.motion.keyPoints)}"
        keyTimes="${list(swim.motion.keyTimes)}"
        keySplines="${swim.motion.keySplines.join(';')}"
        path="${route.d}"
      />

      <g>
        <animateTransform
          attributeName="transform"
          type="rotate"
          values="${swim.pitch.values.join(';')}"
          keyTimes="${list(swim.pitch.keyTimes)}"
          dur="${swimDuration}s"
          repeatCount="indefinite"
          begin="${begin}"
        />
        <g>
          <animateTransform
            attributeName="transform"
            type="scale"
            values="${swim.facing.values.map(f => `${+(sx * f).toFixed(3)} ${+sy.toFixed(3)}`).join(';')}"
            keyTimes="${list(swim.facing.keyTimes, 5)}"
            dur="${swimDuration}s"
            repeatCount="indefinite"
            begin="${begin}"
          />
          ${getFishShape(shapeName, color)}
        </g>
      </g>
      ${pill}
      ${tip}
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
  const svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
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
