// profile mod (new file): all kinds of animals: how each one is drawn and which movements it has.
//
// An animal is { pose, clips, travel, bar, … }: pose(sheet, moment) draws it, a clip gives the moments of one movement:
//   go     one beat of swimming or walking, repeated `beats` times a bar
//   turn   from facing one way to facing the other, once, in one bar
//   stand  a pause of a walker
// Each ends in the pose in which the next one starts. `bar` is the time of a turn in seconds, on which everything is set.
'use strict';

const E = require('./engine'), { fish } = require('./fish'), { FISHES } = require('./fishes'), { turned } = require('./score');
const { turtle } = require('./turtle'), { ray, RAYS } = require('./ray'), { crab, lobster, hermit, shrimp, STRIDE } = require('./crust');
const { jelly, dumbo, jetter, cuttlefish, nautilus, surge } = require('./soft'), { seahorse } = require('./seahorse'), { starfish, urchin, scallop } = require('./floor');

const cache = new Map();
/**
 * A swimmer: how it swims straight on and how it turns. lean: degrees it leans over in a turn. After a turn it is drawn as its
 * own mirror image. So that nobody sees the change, whatever goes from side to side (`wave`) makes half a beat more in a turn, unless it
 * goes up and down (`level`), and what differs between left and right changes sides on the way (`spin` 0 … 1).
 */
function swims(pose, { rest = 7, beats = 1, bar, speed = 1, lean = 0, frames = 8, stiff = 0, level = false, ...more }) {
  const r = E.rad(rest), tip = t => E.rad(lean) * Math.sin(Math.PI * E.smooth(t));
  return {
    pose, travel: 'swim', bar, speed, ...more,
    clips: {
      go: { frames, beats, at: t => ({ phase: t, yaw: () => r }) },
      turn: { frames: 12, once: true, at: t => ({ phase: t * beats, wave: t * (beats + (level ? 0 : .5)), spin: t, turning: true, roll: tip(t), yaw: s => E.lerp(r, Math.PI - r, turned(t, stiff ? .4 : s)) }) },
    },
  };
}
const SOFT = { bar: 2, frames: 10, speed: .7 };
/** @param {object} options  variations: second (colour), tint (manta), dots (jelly), arms (starfish), house (hermit crab), pearl (scallop) … */
function make(kind, color, options = {}) {
  if (FISHES[kind]) {
    const spec = { ...FISHES[kind], ...options }, { beats = 2, rest = 7, bar = 1.3, speed = 1, lean = 0 } = spec;
    return swims(fish(spec, color), { beats, rest, bar, speed, lean, level: !!(spec.wave || {}).up });
  }
  if (RAYS[kind]) return swims(ray(RAYS[kind], color, options), { bar: 2.4, rest: 18, lean: 26, speed: .9, stiff: 1, frames: 10 });
  const walks = more => ({ travel: 'walk', ...more }), only = (frames, more = {}) => ({ sides: false, clips: { go: { frames, at: t => ({ phase: t }) } }, ...more });
  switch (kind) {
    // in the open water
    case 'turtle': return swims(turtle(color), { bar: 2.6, rest: 12, lean: 24, speed: .8, stiff: 1, frames: 10 });
    case 'shrimp': return swims(shrimp(color, options), { bar: 1.5, beats: 2, rest: 10, speed: .8, frames: 10, steep: .7 });
    case 'dumbo': return swims(dumbo(color), { ...SOFT, bar: 2.4, rest: 48, speed: .6, stiff: 1, steep: .1 });
    case 'octopus': case 'squid': return swims(jetter(color, { kind }), { ...SOFT, rest: 9, speed: .95, surge: surge(10, .9).map(v => [v, 0]) });
    case 'cuttlefish': return swims(cuttlefish(color, options), { ...SOFT, rest: 14, stiff: 1 });
    case 'nautilus': return swims(nautilus(color), { ...SOFT, bar: 2.2, rest: 172, speed: .6, stiff: 1, steep: .2, surge: surge(10, .6).map(v => [v, 0]) });
    case 'seahorse': case 'seadragon': return swims(seahorse(color, { leafy: kind === 'seadragon', ...options }), { ...SOFT, rest: 14, speed: .45, frames: 12, steep: .08 });
    case 'jelly': return { pose: jelly(color, options), travel: 'drift', bar: 2.4, speed: 1, tilt: 24, surge: surge(12, 1.1).map(v => [0, -v]), clips: { go: { frames: 12, at: t => ({ phase: t }) } } };
    // on the floor. `step`: how far it goes in a bar; `sides: false`: it looks the same whichever way it goes
    case 'starfish': return walks({ pose: starfish(color, options), bar: 3, step: .16, ...only(10) });
    case 'urchin': return walks({ pose: urchin(color), bar: 3, step: .1, ...only(8) });
    case 'scallop': { const step = .8; return walks({ pose: scallop(color, options), bar: 2.2, step, clips: { go: { frames: 22, at: t => ({ phase: t, step }) }, stand: { frames: 8, at: t => ({ idle: t }) } } }); }
    case 'crab': return walks({ pose: crab(color, options), bar: 2.1, step: 3 * STRIDE.crab, clips: { go: { frames: 10, beats: 3, at: t => ({ phase: t }) }, stand: { frames: 14, at: t => ({ phase: 0, go: 0, wave: t || 1e-9 }) } } });
    case 'lobster': case 'hermit': {
      const snail = kind === 'hermit', r = E.rad(snail ? 14 : 9), beats = snail ? 2 : 3, lag = s => (snail ? .4 : s), heading = (t, s) => E.lerp(r, Math.PI - r, turned(t, lag(s)));
      return walks({
        pose: snail ? hermit(color, options) : lobster(color, options), bar: 2.4, step: beats * STRIDE[kind],
        clips: {
          go: { frames: 10, beats, at: t => ({ phase: t, yaw: () => r }) }, stand: { frames: 12, at: t => ({ phase: 0, idle: t, yaw: () => r }) },
          turn: { frames: 12, once: true, at: t => ({ phase: 0, turning: true, spin: t, heading: u => heading(u, 0), yaw: s => heading(t, s) }) },
        },
      });
    }
  }
  throw new Error(`no animal called ${kind}`);
}
function animal(kind, color, options = {}) {
  const key = `${kind} ${color} ${JSON.stringify(options)}`;
  if (!cache.has(key)) cache.set(key, { kind, ...make(kind, color, options) });
  return cache.get(key);
}
const KINDS = [...Object.keys(FISHES), ...Object.keys(RAYS), 'turtle', 'crab', 'lobster', 'hermit', 'shrimp', 'jelly', 'dumbo', 'octopus', 'squid', 'cuttlefish', 'nautilus', 'seahorse', 'seadragon', 'starfish', 'urchin', 'scallop'];
module.exports = { animal, KINDS };
