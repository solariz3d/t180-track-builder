// dirtroad.js: HOW A DIRT ROAD OF THE WORLD DRIVES IN ASSETTO CORSA: as the game's own ROAD to the figure, but a wheel that spins on it leaves a dug track and no black rubber.
//
//   KEY                    a mesh whose name begins with `1${KEY}` drives on it (worldwrite.js names dirt so)
//   dirtSurface(n)         the [SURFACE_n] text
//   withDirt(surfacesIni)  a track's data/surfaces.ini with this surface after the ones it has; one that has it already is an error
//
// WHAT DECIDES THE MARK is the shaders patch (read in its dwrite.dll, 2026-12): a surface is dirt to it if DIRT_ADDITIVE is over 0 AND its type is GRAVEL or SAND, said here or guessed from its sound (the desert's is sand.wav).
// With DIRT_ADDITIVE 0 the mark is black whatever the type. But the game takes grip away by the same figure: a tyre takes up DIRT_ADDITIVE x 0.03 a metre and holds up to a fifth less for it. So it is FAINT here:
// over 0, and under a thousandth of the grip in 100 km. What it does change: on DIRT_ADDITIVE 0 a tyre that comes dirty off the desert gets clean again, in some 330 m; on this it stays as it is until tar.
'use strict';
const { withSurface } = require('./desertground.js');
const KEY = 'DIRT', FAINT = '0.000001';
const dirtSurface = (n) => [`[SURFACE_${n}]`, '; a dirt road: the game\'s ROAD, but its marks are dug and not black', `KEY=${KEY}`, 'FRICTION=1', 'DAMPING=0', 'WAV=', 'WAV_PITCH=0', 'FF_EFFECT=NULL', `DIRT_ADDITIVE=${FAINT}`, 'BLACK_FLAG_TIME=0', 'IS_VALID_TRACK=1', 'SIN_HEIGHT=0', 'SIN_LENGTH=0', 'IS_PITLANE=0', 'VIBRATION_GAIN=0', 'VIBRATION_LENGTH=0', '_EXT_SURFACE_TYPE=GRAVEL', ''].join('\n');
const withDirt = (ini) => withSurface(ini, KEY, dirtSurface);
module.exports = { KEY, dirtSurface, withDirt };
