// rules.js: HOW A SURFACE'S LOOK IS SAID TO THE GAME, for the hub's world (index.js) and for a scene somebody brought in (own.js). Numbers only: it opens no file.
//   AMBIENT, DIFFUSE   how much of a picture's colour the sky and the sun light up, for a scene somebody brought in
//   WORLD              the same two for the hub's world: less of the sun and more of the sky, for its sand is paler than the game's tracks are, and in a player's own weather it burned out beside black shade
//   litBy(factor)      WHAT A FACTOR COMES TO. In linear colour the patch lights a surface by (picture x factor x FIT) to the power CURVE, and 1 / FIT is the factor that changes nothing: 0.5 is not half the light, it is 5.8 times
//   lift(times)        so to be so many times as bright, a factor is multiplied by this
//   glowOf(light, by)  the ksEmissive that gives so much light: it goes through the same power, and then by what the air multiplies all that glows with (GLOW: by day, by night)
//   SHINE              strength, how sharp, and what a thing mirrors square on, at a glance and how fast it goes from one to the other
//   shineOf(rough, metal, light) -> the same five for Blender's own two numbers, 0 to 1; light: how bright its colour is. It passes near the rows of SHINE that have a name
//   srgb(v), linear(byte)
'use strict';
const AMBIENT = 0.4, DIFFUSE = 0.5, WORLD = Object.freeze({ ambient: 0.5, diffuse: 0.35 }), FIT = 40 / 9, CURVE = 2.2, GLOW = Object.freeze({ day: 0.13, night: 1.6 });
const LAMPED = DIFFUSE / WORLD.diffuse;   // a lamp's light falls through the same factor, and its strength through the same power: so much more, and the ground under it is as bright as at DIFFUSE
const litBy = (factor) => (factor * FIT) ** CURVE, lift = (times) => times ** (1 / CURVE), glowOf = (light, by) => (light / by) ** (1 / CURVE);
const SHINE = { none: [0, 1, 0, 0, 1], steel: [0.12, 18, 0.01, 0.06, 5], painted: [0.18, 30, 0.02, 0.1, 5], metal: [0.5, 40, 0.12, 0.3, 3], glass: [1.5, 220, 0.05, 0.75, 5], mirror: [1.5, 400, 0.82, 0.95, 2], water: [2, 300, 0.03, 0.8, 5], marble: [0.6, 90, 0.06, 0.6, 5] };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function shineOf(rough, metal, light = 0.5) {
  const r = clamp(rough, 0, 1), m = clamp(metal, 0, 1), exp = clamp(2 / Math.max(r, 0.045) ** 4 - 2, 1, 400), square = (0.04 * (1 - m) + clamp(light, 0.04, 1) * m) * (1 - r) ** 2;
  return [Math.min(1.5, (0.04 + 0.06 * m) * (exp + 8) / 8 * (r < 1 ? 1 : 0)), exp, square, clamp(Math.max(0.75 * (1 - r) ** 3, square * 2.5), 0, 0.95), 5];
}
const srgb = (v) => { const c = clamp(v, 0, 1); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };
const linear = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
module.exports = { AMBIENT, DIFFUSE, WORLD, FIT, CURVE, GLOW, LAMPED, litBy, lift, glowOf, SHINE, shineOf, srgb, linear };
