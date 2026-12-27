// desertground.js: HOW THE OPEN DESERT DRIVES IN ASSETTO CORSA. The game's own SAND is its gravel trap: it is there to stop a car, and with it every metre off a road dragged. This is firm desert ground instead, loose
// but quick, with SAND's dust and its sound. All of its figures stand in FEEL, and nowhere else.
//
//   KEY                      a mesh whose name begins with `1${KEY}` drives on it (worldland.js names the land so)
//   desertSurface(n)         the [SURFACE_n] text
//   withDesert(surfacesIni)  a track's data/surfaces.ini with this surface after the ones it has; one that has it already is an error
//   withSurface(ini, key, surface)  the same for any other surface(n) (dirtroad.js)
'use strict';
const KEY = 'DESERT';
const FEEL = {
  FRICTION: 0.88,      // the grip, where a road has 1 and the game's SAND 0.8
  DAMPING: 0.01,       // how much it holds a wheel back: SAND has 0.1, a road 0
  SIN_HEIGHT: 0.01,    // m, the waves in it, and
  SIN_LENGTH: 0.5,     // m from one to the next; SAND's are 4 cm high
};
const desertSurface = (n) => [`[SURFACE_${n}]`, '; firm desert ground: the open land', `KEY=${KEY}`, `FRICTION=${FEEL.FRICTION}`, `DAMPING=${FEEL.DAMPING}`, 'WAV=sand.wav', 'WAV_PITCH=0', 'FF_EFFECT=0', 'DIRT_ADDITIVE=1', 'IS_VALID_TRACK=1', 'BLACK_FLAG_TIME=0', `SIN_HEIGHT=${FEEL.SIN_HEIGHT}`, `SIN_LENGTH=${FEEL.SIN_LENGTH}`, 'IS_PITLANE=0', 'VIBRATION_GAIN=0.2', 'VIBRATION_LENGTH=0.3', ''].join('\n');
function withSurface(ini, key, surface) {
  const l = ini.replace(/\r\n/g, '\n'); if (new RegExp(`^KEY=${key}$`, 'm').test(l)) throw new Error(`desertground: ${key} is defined there already`);
  const n = [...l.matchAll(/^\[SURFACE_(\d+)\]/gm)].reduce((a, m) => Math.max(a, Number(m[1]) + 1), 0), at = [...l.matchAll(/^\[(?!SURFACE_)[^\]]+\]/gm)].map((m) => m.index)[0];   // before what is no surface, or its lines would be read as that one's
  return at === undefined ? `${l.trimEnd()}\n\n${surface(n)}` : `${l.slice(0, at)}${surface(n)}\n${l.slice(at)}`;
}
const withDesert = (ini) => withSurface(ini, KEY, desertSurface);
module.exports = { KEY, FEEL, desertSurface, withDesert, withSurface };
