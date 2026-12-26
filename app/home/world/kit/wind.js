// app/home/world/kit/wind.js: ONE WIND FOR ALL THAT GROWS, and for the ear. node --test app/test/kit-wind.test.js
//
// Gusts cross the land: long uneven fronts that go downwind at PACE metres a second. A plant bends by the gust that stands where it stands, at a beat of its own, so a gust is seen to come and
// no two plants move as one. sound/wind.js asks the same gust where the ear is.
//
//   strengthOf(kmh)            how much things move in a wind of that speed: CALM at 0, 1 at some 28 km/h
//   gustOf(x, z, t, [dx, dz])  0 (a lull) to 1, for numbers; gust(at) the same in the shader, at: a vec2 on the ground
//   turnOf(deg)                where a wind FROM that bearing goes, [x, z] (0 north, which is +z; 90 east, which is -x)
//   blow({ min, max, from })   km/h and degrees, as the hub's own panel has them; step(dt) once a frame. A new strength comes in over some seconds. A new bearing waits for the wind to lie
//                              down first: turned while it blows, all fronts would sweep over the land at once
//   now()                      { dir, low, high }, what blows at this moment
//   sway(P, root, far)         TSL: how far a point at P has gone, metres, in the world's frame. root, vec4: where its plant is held, and in w its height over that; under 0 it hangs, that far down.
//                              By P and root alone, so a limb and the leaf on it go together. Still at the root, slow and small in the wood, more toward the tips. far: metres past which it stands
//                              whatever the lens, for a plant that gives way there to a shape that does not move
//   flutter(at, own, far)      TSL: a leaf's own quick turning, -1 to 1 and some. own: its number, 0..1
//   blows(roots, { step, far })   for held.js, on a mesh's userData.blows: (camera) -> does the wind move any of it that this eye could see move
// NEAR MOVES, FAR STANDS. Past reachTo(slope) metres a plant's way is under half a point of the picture. Over the last 40 % of that it dies away to nothing, so none is seen to stop; and a mesh that
// lies wholly past it is held with the rest of the standing world (held.js).
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { Fn, vec2, vec3, vec4, float, sin, abs, dot, length, smoothstep, mix, select, time, uniform, renderGroup, cameraPosition, cameraProjectionMatrix } = TSL;

export const PACE = 9, CALM = 0.14, NEAR = 42, EASE = 2.5;   // m/s; what still moves with no wind at all; m a plant is seen to move for each unit of the lens's slope (1 / the tangent of half its angle); s
export const strengthOf = (kmh) => CALM + 1.02 * Math.pow(Math.min(35, Math.max(0, kmh)) / 35, 0.75);
export const turnOf = (deg) => { const a = deg * Math.PI / 180; return [Math.sin(a), -Math.cos(a)]; };
export const reachTo = (slope) => NEAR * slope;

// written once, for numbers and for the shader. s: metres downwind, less the way the fronts have gone; c: metres across. Three trains of unlike length, the longest bent to and fro
const fronts = (m, s, c) => m.add(0.5, m.add(m.mul(m.sin(m.add(m.mul(s, 0.047), m.mul(m.sin(m.mul(c, 0.031)), 1.3))), 0.25), m.add(m.mul(m.sin(m.add(m.add(m.mul(s, 0.113), m.mul(c, 0.052)), 2.1)), 0.15), m.mul(m.sin(m.add(m.add(m.mul(s, 0.021), m.mul(c, -0.017)), 0.7)), 0.1))));
const onNumbers = { add: (a, b) => a + b, mul: (a, b) => a * b, sin: Math.sin }, inShader = { add: (a, b) => float(a).add(b), mul: (a, b) => float(a).mul(b), sin: (a) => sin(a) };
export const gustOf = (x, z, t, [dx, dz]) => fronts(onNumbers, x * dx + z * dz - PACE * t, z * dx - x * dz);

const air = uniform(vec4(0, -1, CALM * 0.55, CALM * 1.25)).setGroup(renderGroup);   // where it goes, x and z; how strong it is in a lull and in a gust
export const gust = (at) => fronts(inShader, dot(at, air.xy).sub(time.mul(PACE)), at.y.mul(air.x).sub(at.x.mul(air.y)));
const force = (at) => mix(air.z, air.w, gust(at));

let want = { dir: [0, -1], low: CALM * 0.55, high: CALM * 1.25 };
export function blow({ min = 0, max = min, from = 0 } = {}) {
  for (const [k, v] of Object.entries({ min, max, from })) if (!Number.isFinite(v)) throw new Error(`wind: ${k} is a number (${v})`);
  want = { dir: turnOf(from), low: strengthOf(Math.min(min, max)) * 0.55, high: strengthOf(Math.max(min, max)) * 1.25 }; }
/** straight to what was asked for: before anything is drawn */
export const settle = () => { air.value.set(...want.dir, want.low, want.high); };
export function step(dt) {
  const v = air.value, turned = Math.abs(v.x - want.dir[0]) + Math.abs(v.y - want.dir[1]) > 1e-4, low = turned ? 0 : want.low, high = turned ? 0 : want.high, k = 1 - Math.exp(-Math.max(0, dt) / EASE * 3);
  if (turned && v.w < 0.02) { v.x = want.dir[0]; v.y = want.dir[1]; }
  v.z = Math.abs(low - v.z) < 1e-4 ? low : v.z + (low - v.z) * k; v.w = Math.abs(high - v.w) < 1e-4 ? high : v.w + (high - v.w) * k; }
export const now = () => ({ dir: [air.value.x, air.value.y], low: air.value.z, high: air.value.w });

const seen = (at, far) => { const lens = cameraProjectionMatrix.element(1).y.abs().mul(NEAR), to = Number.isFinite(far) ? lens.min(far) : lens; return smoothstep(to, to.mul(0.6), length(at.sub(cameraPosition))); };

export const sway = (P, root, far = Infinity) => Fn(() => {
  const r = vec4(root).toVar(), tall = abs(r.w).max(0.05).toVar(), h = abs(P.y.sub(r.y)).div(tall).clamp(0, 1.3).toVar(), k = force(r.xz).mul(seen(r.xyz, far)).toVar(), own = r.x.mul(1.71).add(r.z.mul(2.37)).toVar();
  const beat = float(5.4).div(tall.add(0.6).sqrt()).toVar(), slow = sin(time.mul(beat).add(own)), slower = sin(time.mul(beat.mul(0.43)).add(own.mul(1.7))), limb = P.x.mul(0.9).add(P.z.mul(1.1)).add(P.y.mul(0.6)).add(own);
  const most = tall.mul(0.011).add(0.03).mul(k).toVar(), on = vec2(air.xy), over = vec2(on.y.negate(), on.x);
  // standing: leaned downwind by the gust, swinging about that, and each limb a little by itself, up and down too
  const bent = h.mul(h).mul(most), limbs = h.mul(most).mul(0.95), a = bent.mul(slow.mul(0.55).add(0.8)).add(limbs.mul(sin(time.mul(beat.mul(1.6)).add(limb)))), b = bent.mul(slower).mul(0.4).add(limbs.mul(sin(time.mul(beat.mul(1.9)).add(limb.mul(1.3)))).mul(0.7)), up = limbs.mul(sin(time.mul(beat.mul(1.37)).add(limb.mul(0.8)))).mul(0.45);
  const stands = vec3(on.x.mul(a).add(over.x.mul(b)), up, on.y.mul(a).add(over.y.mul(b)));
  // hanging: along the wall behind it, never into it (every wall here runs round the hub's middle), a wave that goes down it
  const along = vec2(r.z.negate(), r.x).div(length(r.xz).max(0.1)), w = h.mul(most).mul(2.4).mul(sin(time.mul(beat).add(own).sub(h.mul(1.8))).mul(0.6).add(sin(time.mul(beat.mul(1.7)).add(own.mul(2.3)).sub(h.mul(2.6))).mul(0.4)));
  return select(r.w.lessThan(0), vec3(along.x.mul(w), 0, along.y.mul(w)), stands); })();

export const flutter = (at, own, far = Infinity) => Fn(() => { const n = float(own).mul(61).toVar(), k = force(at.xz).mul(seen(at, far)); return sin(time.mul(float(own).mul(5).add(6.5)).add(n)).mul(0.65).add(sin(time.mul(float(own).mul(3).add(11)).add(n.mul(2.7))).mul(0.35)).mul(k); })();

/** roots(): [x, y, z, ...] of each plant of a mesh in the world, one after another, `step` numbers apart. Asked when an eye has come to rest, never in every frame. far: as sway()'s */
export const blows = (roots, { step = 4, far = Infinity } = {}) => (camera) => { const e = camera.matrixWorld.elements, l = roots(), to = Math.min(far, reachTo(Math.abs(camera.projectionMatrix.elements[5]))) ** 2;
  for (let i = 0; i + 2 < l.length; i += step) if ((e[12] - l[i]) ** 2 + (e[13] - l[i + 1]) ** 2 + (e[14] - l[i + 2]) ** 2 < to) return true; return false; };
