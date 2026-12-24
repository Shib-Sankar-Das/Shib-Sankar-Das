#!/usr/bin/env node
// profile mod (new file): offline entry point for the vendored GitHub-Fish-Tank renderer.
// profile/render.py pipes a JSON job on stdin and embeds the SVG printed on stdout in the
// "Language aquarium" card. No network, no server: the upstream API/Express entry points are not used.
//
// stdin : {"fish": [{language, percentage, label, labelWidth, tip, tipLines: [name, details], tipWidth,
//                    icon: {path, fill} | {letters} | null}, ...]   (biggest share first),
//          "theme": {water: [top, mid, bottom], sand, pill, text, ...}, "idPrefix": "aq-dark"}
// stdout: {"svg": "<svg width=\"800\" height=\"400\" ...>", "colors": {language: fish colour}}
'use strict';

const { generateAquariumSVG, readable } = require('./lib/renderer');
const { speciesColor } = require('./lib/species');

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; });
process.stdin.on('end', () => {
  const job = JSON.parse(input);
  const svg = generateAquariumSVG(job.fish, { theme: job.theme || {}, idPrefix: job.idPrefix || 'aq' });
  const water = job.theme && job.theme.water ? job.theme.water[1] : '#0A2730';
  const colors = Object.fromEntries(job.fish.map(f => [f.language, readable(speciesColor(f.language), water)]));
  process.stdout.write(JSON.stringify({ svg: svg.replace(/\n\s*\n/g, '\n'), colors }));
});
