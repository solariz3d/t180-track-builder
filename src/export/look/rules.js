// rules.js: HOW A SURFACE'S LOOK IS SAID TO THE GAME, for the hub's world (index.js) and for a scene somebody brought in (own.js). Numbers only: it opens no file.
//   AMBIENT, DIFFUSE   how much of a picture's colour the sky and the sun light up, for a scene somebody brought in
//   WORLD              the same two for the hub's world. THE SUN'S IS THE ONE THAT CHANGES NOTHING, 1 / FIT: a wall gives back its own colour and no more. A low sun stands square on a wall and only grazes the road, and the eye opens for the road:
//                      at 0.35, 2.6 times the colour, every wall burned out white then. More of the sky, for the shade was black beside it: a weather lights the shade with the darkest of its sky and throws nothing back from the ground, and at 0.5 rock, cars and walls in shade had some four fifths of the light they have in the hub. (Our own air is handed over by so much weaker, and stays as it is.) Ground and walls, near and far, have the same two, or they would part where they meet
//   litBy(factor)      WHAT A FACTOR COMES TO. In linear colour the patch lights a surface by (picture x factor x FIT) to the power CURVE, and 1 / FIT is the factor that changes nothing: 0.5 is not half the light, it is 5.8 times
//   lift(times)        so to be so many times as bright, a factor is multiplied by this
//   glowOf(light, by)  the ksEmissive that gives so much light: it goes through the same power, and then by what the air multiplies all that glows with (GLOW: by day, by night)
//   SHINE, shineBy(rough, square)   strength, how sharp, and what a thing mirrors square on, at a glance and how fast it goes from one to the other
//   shineOf(rough, metal, light) -> the same five for Blender's own two numbers, 0 to 1; light: how bright its colour is. It passes near the rows of SHINE that have a name
//   srgb(v), linear(byte)
'use strict';
const AMBIENT = 0.4, DIFFUSE = 0.5, FIT = 40 / 9, WORLD = Object.freeze({ ambient: 0.553, diffuse: 1 / FIT }), CURVE = 2.2, GLOW = Object.freeze({ day: 0.13, night: 1.6 });
const litBy = (factor) => (factor * FIT) ** CURVE, lift = (times) => times ** (1 / CURVE), glowOf = (light, by) => (light / by) ** (1 / CURVE);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// A LAMP. Its colour and its strength both go through the power: read off a night picture of the game, where a lamp of 12 gave 1 : 0.66 : 0.33 back as 1 : 0.4 : 0.09, and twenty-five times the hub's light.
// STREET: a street lamp's strength (power 2.6 in the hub), 6 on ground of 0.35: strength and factor go through the one power, so it is as much stronger as the ground's factor is less. With WORLD.diffuse it lights a road some two thirds as strongly in the game's numbers as the middle of other tracks' lamps and roads do, for sand is paler than tar and the pools overlap
// lampOf(colour, power, { reach, high }) -> [r, g, b, strength] for the settings, with no reach a street lamp's       GLASS: the ksEmissive of a lit lamp's glass, the middle of other tracks'. LAMPS: what our own air multiplies all lamps by, so that the ground
// right under a street lamp has the hub's light: there the game's lamp, RANGE 24 and 7.6 m up, leaves 0.576 of its strength (its fall is close to the hub's from there on)
const STREET = +(6 * 0.35 / WORLD.diffuse).toFixed(2), UNDER = 0.576, GLASS = +glowOf(60, GLOW.night).toFixed(1), LAMPS = 1 / (STREET ** CURVE * UNDER * litBy(WORLD.diffuse));
// reach, high: a lamp of another reach, that hangs so high. The hub's light falls off with the square of the way as well as toward its reach (kit/shadow.js readLamps), the game's only toward its reach
// fitOf(reach, high) -> { range, gives }   THE SAME LIGHT OVER ALL THAT A LAMP LIGHTS: made equal at one distance alone, a tube under the grandstand's roof gave its seats, 25 m off, four times the hub's light and the wall behind them
//                    twenty, and it stood there white. So the game's lamp has a shorter reach of its own, in m, and gives so much of its strength, the two that come nearest to the hub's fall as the eye sees light, from the nearest thing it
//                    lights to its reach, what lies further off counting more, for there is more of it. The nearest: as far as it is high, but no further than a fifth of its reach, for what hangs in a stand or a hall has a roof and walls nearer than the land
// wall: a flood turned at a wall. It gives that wall as much light in all as the hub's gives it: over the dam's own faces the two are one at a quarter of the reach (79 m of 330).
// BEAMS: how much of any lamp's light the land and the roads give back in the game, the cars' own among them: the one word a track has about them (the patch's LIT_MULT, for cars CAR_LIGHTS_LIT_MULT). Other tracks are made of dark tar,
// 0.08 of the light; the hub's old tar gives 0.23 and its sand more, so a car's lamps, made for the one, whitened the other. Our own lamps are made as much stronger, and stay what they were. INFERRED: that it multiplies light, not the number that goes through the power
// endOf(reach) -> { at, smooth }   m from the eye: where a lamp is half gone and over how long it goes. Past that worldglow.js has its light. The patch has room for some two hundred at once
const BEAMS = 0.34, endOf = (reach) => (reach < 60 ? { at: 350, smooth: 200 } : reach < 150 ? { at: 700, smooth: 300 } : { at: 1000, smooth: 400 });
const hubFall = (d, reach) => { const t = clamp(1 - d / reach, 0, 1), s = t * t * (3 - 2 * t); return s * s / (1 + 0.06 * d * d); }, gameFall = (d, reach) => clamp((1 - d / reach) / 0.9, 0, 1) ** 2;
const POST = { high: 7.6, reach: 24 }, given = (d, reach) => hubFall(d, reach) / gameFall(d, reach);
const fits = new Map();
function fitOf(reach, high = Infinity) {
  if (!(reach > 0) || !(high > 0)) throw new Error(`rules: a lamp that reaches ${reach} m, ${high} m up`); const near = Math.min(high, reach / 5), key = `${reach},${near}`; if (fits.has(key)) return fits.get(key);
  const seen = (v) => v ** (1 / CURVE), STEPS = 100, at = Array.from({ length: STEPS }, (_, i) => near + (reach - near) * i / STEPS); let best = null;
  // for one range the strength that comes nearest is a sum over the way; so only the range is looked for
  for (let range = Math.max(1, Math.ceil(near * 1.2)); range <= Math.max(1, reach); range++) { let hg = 0, gg = 0, hh = 0; for (const d of at) { const h = seen(hubFall(d, reach)), g = seen(gameFall(d, range)); hg += d * h * g; gg += d * g * g; hh += d * h * h; } const off = hh - hg * hg / gg; if (gg > 0 && (!best || off < best.off)) best = { off, range, gives: (hg / gg) ** CURVE }; }
  if (!best) throw new Error(`rules: no reach fits a lamp of ${reach} m`); fits.set(key, best); return best;
}
const lampOf = (colour, power, { reach, high, wall = false } = {}) => [...colour.map((v) => +lift(v).toFixed(2)), +(STREET * lift(1 / BEAMS) * lift(power / 2.6 * (reach === undefined ? 1 : wall ? UNDER * given(reach / 4, reach) : fitOf(reach, high).gives / given(POST.high, POST.reach)))).toFixed(1)];
// what the hub's own light says (kit/light.js lit): how much of the sky a surface mirrors, for how rough it is, what it mirrors square on, and how squarely it is seen
const mirrored = (rough, square, facing) => { const r = 1 - rough, a = Math.min(r * r, 2 ** (-9.28 * facing)) * r - 0.0275 * rough + 0.0425; return clamp(square * (1.04 - 0.572 * rough - 1.04 * a) + Math.max(0, 1.04 * a + 0.022 * rough - 0.04), 0, 1); };
// the same surface in the game's five numbers. No glint is stronger than 6: past that a field of mirrors only flares. The patch squares what is mirrored, raises both falls to 2.2 times the power, and multiplies the strength by FIT; and the light it falls under is the one WORLD.diffuse is made up for
const shineBy = (rough, square) => { const r = Math.max(rough, 0.2), a2 = r ** 4, n = (v) => +v.toFixed(4); return [n(Math.min(6, square / 4 / a2 / FIT * litBy(WORLD.diffuse))), n(Math.max(1, (2 / a2 - 2) / CURVE)), n(Math.sqrt(mirrored(rough, square, 1))), n(Math.sqrt(mirrored(rough, square, 0))), n(5 / CURVE)]; };
// how rough: the hub's scans (assets/kit/surfaces.json) and what its things say of themselves. Tar, concrete, rock, sand and timber are not here: at 0.77 and rougher a lamp's shine on them is under a hundredth of its light
const SHINE = { none: [0, 1, 0, 0, 1], steel: shineBy(0.8, 0.055), painted: shineBy(0.5, 0.04), metal: shineBy(0.45, 0.4), glass: shineBy(0.05, 0.04), mirror: shineBy(0.02, 0.85), water: shineBy(0.05, 0.02), marble: shineBy(0.3, 0.04) };
function shineOf(rough, metal, light = 0.5) {
  const r = clamp(rough, 0, 1), m = clamp(metal, 0, 1), exp = clamp(2 / Math.max(r, 0.045) ** 4 - 2, 1, 400), square = (0.04 * (1 - m) + clamp(light, 0.04, 1) * m) * (1 - r) ** 2;
  return [Math.min(1.5, (0.04 + 0.06 * m) * (exp + 8) / 8 * (r < 1 ? 1 : 0)), exp, square, clamp(Math.max(0.75 * (1 - r) ** 3, square * 2.5), 0, 0.95), 5];
}
const srgb = (v) => { const c = clamp(v, 0, 1); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };
const linear = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
module.exports = { AMBIENT, DIFFUSE, WORLD, FIT, CURVE, GLOW, STREET, GLASS, LAMPS, BEAMS, endOf, fitOf, lampOf, litBy, lift, glowOf, SHINE, shineBy, shineOf, srgb, linear };
