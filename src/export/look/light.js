// light.js: ONE HOUR OF THE HUB'S LIGHT, worked out for the game. The hub's own numbers (outside/sky.js, outside/land.js, themes/daylight.js), none made up here.
//
//   openLight(land, { date })  -> { toSun, height, open(x, z), lit(x, y, z), bounce(p, n), dark(p, far), ground(x, z) }
//     open     how much of the sky a place sees, 0 to 1 (the land's own 20 m grid)
//     lit      1 in the sun, 0 in the rock's shadow, for the hour
//     bounce   what the painted colour is multiplied by there, r g b: the light thrown back by lit sand and lit rock, over the light the game itself gives, held under MOST, and with half of its own colour (HUE). The soft dark is NOT in it: the points carry that
//     dark     the share a point carries (vao.js). far: past the reach of the game's shadows its sunlight is 3 x what the game makes of the share - 1 (vao.js: about the share to the power 2.2), and nothing else says whether it is in shade. NO HOUR'S SHADE IS WRITTEN THERE: the game's sun is not
//              the hub's, in the weather a player picks it stands on the other side, and a wall painted dark for the one lay dark in the full light of the other and lit up as one drove at it. So a far point is held over FAR_SUN
'use strict';
const path = require('node:path'), { pathToFileURL } = require('node:url'), WORLD = path.join(__dirname, '../../../app/home/world'), DAY = require('../../../app/home/world/themes/daylight.js');
const GROUND = [0.45, 0.25, 0.145], ROCK = [0.175, 0.108, 0.08], SPILL = 0.26;   // outside/sky.js airNodes: a test holds them to it
// MOST: it is one hour's light in a picture that every hour's sun falls on. What lies in shade at noon gets the most of it, and the low sun stands square on just that: at 2.2 those cliffs burned out at sunset
// HUE: scaled down as a colour it was near white, and rock in shade had half the red against blue it has in the hub. Its colour alone does not burn anything out, but in the sun it reddens too, where the rock is right: so half (as a power)
const FAR_SUN = 0.84, MOST = 1.3, HUE = 0.5;
const clamp01 = (v) => Math.min(1, Math.max(0, v)), step = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const NOON = new Date(2026, 11, 21, 12);
async function openLight(land, { date = NOON } = {}) {
  const im = (f) => import(pathToFileURL(path.join(WORLD, f)).href), L = await im('outside/land.js'), { skyAt } = await im('outside/sky.js'), day = DAY.lightAt(date), air = skyAt(day.elev), toSun = day.toSun; if (!(day.elev > 3)) throw new Error('look: the hour that is baked is an hour of day');
  const g = land.grid(10), S = new Float32Array(g.N * g.N); for (const _ of L.shadowField(g, toSun, S));
  const read = (a, N, cell, x, z) => { const u = Math.min(N - 1.001, Math.max(0, (x + L.HALF) / cell)), w = Math.min(N - 1.001, Math.max(0, (z + L.HALF) / cell)), i = u | 0, j = w | 0, s = u - i, t = w - j, q = j * N + i; return (a[q] * (1 - s) + a[q + 1] * s) * (1 - t) + (a[q + N] * (1 - s) + a[q + N + 1] * s) * t; };
  const open = (x, z) => clamp01(read(land.sky, L.SKY_N, L.SKY_CELL, x, z) / 255), lit = (x, y, z) => step(-2.6, 1.4, y - read(S, g.N, 10, x, z)), sun = air.sunCol.map((c) => c * air.oSun);
  const bounce = ([x, y, z], n) => { const s = open(x, z), l = lit(x, y, z), up = n[1] * 0.5 + 0.5, face = Math.max(0, n[0] * toSun[0] + n[1] * toSun[1] + n[2] * toSun[2]) * l;
    const full = [0, 1, 2].map((c) => { const sky = air.oAmb[c] * s, back = GROUND[c] * (sun[c] * Math.max(0, toSun[1]) * (SPILL + (1 - SPILL) * l) + sky) * (1 - up) + ROCK[c] * sun[c] * (1 - s), own = sky * up + sun[c] * face; return 1 + back / Math.max(own, 1e-3); }), top = Math.max(...full); return full.map((v) => Math.min(top, MOST) * (v / top) ** HUE); };
  const dark = ([x, , z], far = false) => { const s = open(x, z); return far ? Math.max(s, FAR_SUN) : s; };
  return { toSun, height: day.elev, air, open, lit, bounce, dark, ground: (x, z) => land.at(x, z) };
}
module.exports = { openLight, NOON, GROUND, ROCK, SPILL, FAR_SUN };
