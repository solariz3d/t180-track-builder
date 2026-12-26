// app/home/world/outside/beyond.js: THE DESERT PAST THE BAKED LAND, out to 70 km: what lies below whoever stands on the rim and looks the other way. A plain that sinks away, washes that
// run out from the rock, the river's green line, two dry lakes, mesas in groups, mountains at the back. One mesh, one draw, no file and no picture of its own.
//
//   openBeyond({ land, basic, skin, pics, light, clouds, ground })   { mesh, look(eye), dispose }      the mesh is not in the scene yet: whoever asked adds it once its shader is built
//     basic() a node material with its own light; skin, pics   the land's (landskin.js); light: { U, lit, haze, hor, shadeOf, raked, nK }, the desert's own (desert.js)
//     look    draws it only for an eye over SHOW[0] m: from every road lower than that the rock hides all of it
//   shapeOf(land)            its numbers: { position, normal, about, index, parts }, pure but for the import
//   clearAir(TSL, eyeY)      how far the air has cleared for an eye that high, 0 to 1 (node): the desert's haze and the painted ranges go by it too
//   groundOutside(pics)      -> ground(albedo, P, Ng): grain and shrubs on the ground past the wall, for an eye on the rim; the land's own shader calls it too
//   cloudShade(pics)         -> over(P): the share of the sun the clouds let through at a place (node), for all the land, in here and out there. They drift
//   MESAS, LAKES             where they stand; bend(x, z) how far the earth has curved away under a place
//
// HOW IT IS DRAWN. First of all, far to near, with no depth: on a camera made for a hub the card's depth has no steps left out here, and faces would flicker through each other. From
// inside a ring what lies farther out is always behind, so drawing it from the outside in is enough; a mesa is ordered the same way round its own middle. All else is
// then drawn over it, so nothing out here can stand before the land, and the camera's far plane need not know of it.
//
// ITS EDGE. The plain wears the land's own skin, worked out by the same sums at the same places, takes its height from the land's edge, and starts a little inside it.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { HALF } from './land.js';
const { Fn, float, vec2, vec3, vec4, attribute, texture, positionWorld, positionLocal, cameraPosition, cameraProjectionMatrix, modelViewMatrix, normalize, length, dot, abs, floor, fract, atan, smoothstep, mix, max, dFdx, dFdy, sin, cos, step, select, screenSize, pow, hash, If } = TSL;

export const SHOW = [60, 150];                       // m of eye height: from here it is drawn, all haze; by here the air is as clear as it gets
export const FAR = 70000, FOOT = 44500;              // m: where it ends; where the plain ends and the mountains' own finer net begins
const EARTH = 12742000, SINK = 70, MEET = 1500;      // m: the earth's width; how far the plain sinks; over how much ground the land's edge goes over into it
const NET = { plain: [160, 40], ranges: [760, 22] };   // round, and out
export const clearAir = ({ smoothstep: s }, eyeY) => s(SHOW[0], SHOW[1], eyeY);
export const bend = (x, z) => (x * x + z * z) / EARTH;

// THE CLOUDS' SHADOWS, some kilometres long, on the wind. Two layers go at their own pace, so a shadow changes as it comes. None on the hub: its own walls do not know of them
const CLOUD = { wide: 23000, fine: 6900, wind: [8.5, 3.5], deep: 0.58, clear: [600, 1700] };   // m; m; m/s; how much of the sun one takes; from the hub, where they begin
export const cloudShade = (pics) => { const { wide, fine, wind: [u, v], deep, clear } = CLOUD, at = (P, size, k) => texture(pics.noise, P.xz.sub(vec2(u, v).mul(TSL.time.mul(k))).div(size)).level(0);
  return (P) => float(1).sub(smoothstep(0.51, 0.69, at(P, wide, 1).g.mul(0.68).add(at(P, fine, 1.35).r.mul(0.32))).mul(deep).mul(smoothstep(clear[0], clear[1], length(P.xz))).mul(smoothstep(62000, 38000, length(P.xz)).mul(0.6).add(0.4))); };

// THE GROUND OUTSIDE THE WALL, as an eye on the rim sees it, on either side of the land's edge: the sand's grain, too fine a thing for the land's own skin to keep at that distance, and dark
// shrubs in drifts, to some 4 km past the edge. Only for an eye that is up there: under SHOW[0] m the land's shader leaves all of it out, and so does every dot whose share of it (here) is nought:
// the whole canyon. A picture read in such a branch is told its slopes, which are taken before it
export const groundOutside = (pics) => (alb0, P0, Ng0) => { const alb = vec3(alb0).toVar(), P = vec3(P0).toVar(), up = clearAir(TSL, cameraPosition.y).toVar(), flat = smoothstep(0.94, 0.985, vec3(Ng0).y).toVar();
  If(up.greaterThan(0), () => { const q = P.xz.toVar(), qx = dFdx(q).toVar(), qy = dFdy(q).toVar(), nz = (lin, off = 0) => texture(pics.noise, lin(q).add(off)).grad(lin(qx), lin(qy)), about = (x) => x.sub(0.5).mul(2), here = smoothstep(6000, 6800, length(q)).mul(flat).mul(smoothstep(70, 35, P.y)).mul(up).toVar(), foot = max(length(qx), length(qy)).toVar();
    If(here.greaterThan(0), () => {
    const grain = about(nz((v) => vec2(v.x.mul(0.83).add(v.y.mul(0.56)).div(1250), v.y.mul(0.83).sub(v.x.mul(0.56)).div(760))).b).mul(0.15).add(about(nz((v) => v.div(290)).b).mul(0.12)).add(about(nz((v) => vec2(v.x.div(6100), v.y.div(2700)), 0.2).a).mul(0.10));
    // one shrub or none to a square of S m, as thick as its drift is; where a pixel spans more than that, what they come to on average. The squares lie askew, two sizes over each other, and no shrub is round
    const drifts = smoothstep(0.34, 0.74, nz((v) => v.div(3700)).a.mul(0.45).add(nz((v) => v.div(1150), 0.4).g.mul(0.35)).add(nz((v) => v.div(330), 0.7).b.mul(0.20))).toVar();
    const strewn = (S, R, k, turn) => { const s = Math.sin(turn), o = Math.cos(turn), g = vec2(q.x.mul(o).add(q.y.mul(s)), q.y.mul(o).sub(q.x.mul(s))).div(S), c = floor(g), id = c.x.add(9000).toUint().mul(18211).add(c.y.add(9000).toUint()).mul(5).add(k), at = vec2(hash(id), hash(id.add(1))).mul(0.7).add(0.15), size = hash(id.add(2)).pow(2).mul(0.75).add(0.25).mul(R / S), long = hash(id.add(3)).mul(0.9).add(0.6), e = fract(g).sub(at);
      return mix(smoothstep(size, size.mul(0.3), length(vec2(e.x.mul(long), e.y.div(long)))).mul(step(hash(id.add(4)), drifts.mul(0.9).add(0.06))).mul(hash(id.add(1)).mul(0.5).add(0.5)), drifts.mul(1.1 * (R / S) ** 2), smoothstep(S * 0.5, S * 1.6, foot)); };
    const shrubs = strewn(19, 4.6, 0, 0.4).max(strewn(33, 7.5, 7, 1.1)).mul(smoothstep(HALF + 5200, HALF + 3200, max(abs(q.x), abs(q.y))));
    alb.assign(mix(alb.mul(grain.mul(here).add(1)), vec3(0.150, 0.120, 0.065), shrubs.mul(here).mul(0.9))); }); });
  return alb; };

const TAU = 2 * Math.PI, mixN = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dice = (i, j) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return mixN(mixN(dice(i, j), dice(i + 1, j), a), mixN(dice(i, j + 1), dice(i + 1, j + 1), a), b); };
const drift = (x, z, n) => { let s = 0, a = 1, w = 0; for (let o = 0; o < n; o++) { s += a * noise(x + 19 * o, z - 7 * o); w += a; a *= 0.5; x *= 2.07; z *= 2.07; } return s / w; };

// ---- what stands on it. The two rims look out along x, one each way: each has a group before it, far enough off to be seen whole; the rest stand about in groups, never in a ring ----
const M = (x, z, r, h, long = 1, turn = 0) => ({ x, z, r, h, long, turn });   // m: its middle, the radius of its top, its height; how long it is for its width, and which way (rad)
export const MESAS = [
  M(9700, -10600, 620, 285, 1.4, 0.4), M(9500, -6900, 150, 250), M(-11300, -2900, 700, 290, 1.4, 2.2), M(-10000, -200, 140, 240),   // near enough to the rims to pass before the rest as a car goes by
  M(13300, -4300, 1250, 390, 1.35, 0.5), M(15650, -6500, 210, 330), M(15100, -2150, 95, 255), M(20600, -11800, 1650, 430, 1.5, 2.2), M(24600, -8600, 420, 380, 1.2), M(28200, 900, 2300, 440, 1.6, 1.1), M(30300, -4900, 700, 350, 1.4, 0.2),
  M(-17300, -2900, 1150, 370, 1.4, 2.7), M(-15500, -5100, 170, 310), M(-14900, 1500, 85, 235), M(-22800, 4300, 1700, 420, 1.3, 0.9), M(-27400, -7600, 2100, 450, 1.7, 2.0), M(-26300, 8200, 520, 360, 1.3, 0.4), M(-33600, -900, 1500, 400, 1.5, 1.4),
  M(6200, 17800, 1500, 380, 1.4, 0.1), M(9300, 19400, 240, 300), M(1700, 26900, 2000, 430, 1.5, 0.3),
  M(-11200, 24400, 1300, 340, 1.6, 2.4), M(18800, 14600, 900, 300, 1.3, 2.1),
  M(3100, -19300, 1200, 350, 1.5, 0.2), M(-1400, -21600, 330, 330), M(8900, -27800, 2100, 440, 1.4, 0.6), M(-14600, -23800, 1800, 410, 1.5, 2.6), M(-11900, -21900, 200, 290),
];
export const LAKES = [{ x: 13300, z: -9400, a: 1500, b: 2500, turn: 0.45 }, { x: -12500, z: 2500, a: 1250, b: 2600, turn: -0.2 }, { x: 20400, z: 4600, a: 2900, b: 1800, turn: 0.35 }, { x: -9800, z: 14800, a: 2400, b: 1500, turn: 0.7 }];   // m: its middle, half its length and width
// BY NIGHT: three small towns, a handful of lamps each, strung along a street, and one mast with a red light that comes and goes
export const TOWNS = [{ x: 16300, z: -10600, n: 58, long: 1100, turn: 0.9 }, { x: -17500, z: 4600, n: 46, long: 1200, turn: 1.3 }, { x: 5200, z: -14600, n: 30, long: 800, turn: 1.2 }], MAST = { x: -15200, z: -900, top: 95 };
const lakeAt = (l, x, z) => { const c = Math.cos(l.turn), s = Math.sin(l.turn), u = (x - l.x) * c + (z - l.z) * s, v = (z - l.z) * c - (x - l.x) * s; return Math.hypot(u / l.a, v / l.b); };

const swell = (x, z) => { const r = Math.hypot(x, z); return 5 - SINK * ease(9500, 24000, r) + (drift(x / 3100, z / 3100, 3) - 0.5) * (6 + 44 * ease(8500, 15000, r)); };
const plain = (x, z) => { let y = swell(x, z); for (const l of LAKES) { const d = lakeAt(l, x, z); if (d < 1.6) y = mixN(swell(l.x, l.z) - 5, y, ease(1.05, 1.6, d)); } return y; };
// the mountains: three long ridges, one behind the other and each higher than the one before it, with low places between; how far out, how high, half how wide (m)
const RIDGES = [[47000, 930, 2900], [55500, 1600, 3800], [65000, 2450, 4600]];
const range = (x, z) => { const r = Math.hypot(x, z); if (r < FOOT - 2500) return 0; let top = 0;
  RIDGES.forEach(([out, high, wide], k) => { const u = x / r * out, v = z / r * out, crest = out + 5200 * (drift(u / 17000 + 9 * k, v / 17000 - 4 * k, 2) - 0.5), h = high * (0.22 + 1.05 * ease(0.22, 0.80, drift(u / 14500 - 5 * k, v / 14500 + 11 * k, 4))), w = (r - crest) / wide, lies = Math.exp(-1.5 * w * w); top = Math.max(top, h * lies * (1 + 0.55 * (drift(x / 3400 + k, z / 3400, 3) - 0.5))); });
  return top * ease(FOOT - 2500, FOOT + 1500, r); };

export function shapeOf(land) {
  const P = [], N = [], A = [], I = [], put = (p, n, about) => { P.push(...p); const l = 127 / Math.hypot(...n); N.push(n[0] * l, n[1] * l, n[2] * l, 0); A.push(...about.map((v) => Math.round(255 * Math.min(1, Math.max(0, v))))); return P.length / 3 - 1; };
  // the plain's height with the earth's curve in it; near the square it is the land's own edge carried outward
  const edge = (x, z) => { const k = (HALF - 1) / Math.max(HALF - 1, Math.abs(x), Math.abs(z)); return land.at(x * k, z * k); };
  const floorAt = (x, z) => { const e = ease(HALF, HALF + MEET, Math.max(Math.abs(x), Math.abs(z))); return e >= 1 ? plain(x, z) - bend(x, z) : mixN(edge(x, z), plain(x, z) - bend(x, z), e); };
  const slope = (at, x, z, e) => [(at(x - e, z) - at(x + e, z)) / (2 * e), 1, (at(x, z - e) - at(x, z + e)) / (2 * e)];
  // a net of rings, its rows from the outside in. about: x how much sky a place sees, y how much of it is mountain, z 1 on a mesa, w how much fallen rock lies there
  const net = ([round, out], radius, at, reach, share) => { const o = P.length / 3; for (let j = 0; j <= out; j++) for (let i = 0; i <= round; i++) { const t = i / round * TAU, c = Math.cos(t), s = Math.sin(t), r = radius(c, s, j, out), x = c * r, z = s * r; put([x, at(x, z), z], slope(at, x, z, reach(r)), [1, share(r), 0, 0]); }
    for (let j = out - 1; j >= 0; j--) for (let i = 0; i < round; i++) { const a = o + j * (round + 1) + i, b = a + 1, c = a + round + 1, d = c + 1; I.push(a, b, c, b, d, c); } };
  const high = (x, z) => plain(x, z) - bend(x, z) + range(x, z), inner = (d) => (c, s) => (HALF + d) / Math.max(Math.abs(c), Math.abs(s)), start = inner(-24), first = inner(40);
  net(NET.ranges, (c, s, j, out) => mixN(FOOT - 2500, FAR, (j / out) ** 0.9), high, () => 420, (r) => ease(FOOT - 2500, FOOT, r)); const ranges = I.length / 3;
  net(NET.plain, (c, s, j, out) => (j === 0 ? start(c, s) : first(c, s) * (FOOT / first(c, s)) ** ((j - 1) / (out - 1))), floorAt, (r) => Math.max(50, r * 0.012), () => 0); const ground = I.length / 3 - ranges;
  for (const m of [...MESAS].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))) mesa(m, floorAt, put, I);
  const mesas = I.length / 3 - ranges - ground;
  // a lamp is four points at one place, each with its corner where the others have their slope, and its kind beside it (1 a lamp, a half the mast); about.x: how bright
  const lamp = (x, y, z, kind, bright) => { const o = P.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y, z); N.push(127 * u, 127 * v, 0, 127 * kind); A.push(Math.round(255 * bright), 0, 0, 0); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const [k, t] of TOWNS.entries()) for (let i = 0; i < t.n; i++) { const c = Math.cos(t.turn), s = Math.sin(t.turn), u = (dice(i, 71 + k) * 1.3 + dice(i, 72 + k) * 0.7 - 1) * t.long, v = i % 3 === 0 ? 0 : (dice(i, 73 + k) - 0.5) * t.long * 0.42 * (1 - Math.abs(u) / t.long), x = t.x + u * c - v * s, z = t.z + u * s + v * c; lamp(x, floorAt(x, z) + 7, z, 1, 0.25 + 0.75 * dice(i, 74 + k) ** 2); }
  lamp(MAST.x, floorAt(MAST.x, MAST.z) + MAST.top, MAST.z, 0.5, 1);
  if (P.length / 3 > 65535) throw new Error('beyond: too many points for a short index');
  return { position: new Float32Array(P), normal: new Int8Array(N), about: new Uint8Array(A), index: new Uint16Array(I), parts: { ranges, ground, mesas, lamps: I.length / 3 - ranges - ground - mesas } };
}

// ---- a mesa: a cap, a bench, a great cliff and the slope of what fell off it, as the canyon's walls are stepped. Round its middle, so the order it is drawn in is known: the
// sectors turned away from the hub first; in those turned to it the top first, in the others the foot ----
function mesa(m, floorAt, put, I) {
  const n = Math.min(112, Math.max(32, 8 * Math.round((26 + m.r / 17) / 8))), H = m.h, seed = Math.abs(Math.round(m.x * 0.37 + m.z * 0.71)) % 997, mid = floorAt(m.x, m.z), rows = [], own = (k) => dice(seed, k), step = 0.66 + 0.18 * own(1), wide = own(2) < 0.35 ? 0.25 : 1;   // where its bench lies, and whether it has a broad one
  const of = (k, c, s, at) => noise(c * k + seed + at, s * k + seed * 0.6 - at), PROFILE = 7;
  for (let i = 0; i < n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t), u = Math.cos(t - m.turn), v = Math.sin(t - m.turn), gully = Math.max((1 - Math.abs(2 * of(5.2, c, s, 9) - 1)) ** 6, 0.7 * (1 - Math.abs(2 * of(11, c, s, 14) - 1)) ** 5);
    const rim = m.r / Math.hypot(u / Math.sqrt(m.long), v * Math.sqrt(m.long)) * (0.60 + 0.74 * of(1.25, c, s, 0) + 0.38 * (of(3.7, c, s, 3) - 0.5) + 0.15 * (of(10, c, s, 5) - 0.5)) * (1 - 0.20 * gully), bench = H * (0.06 + 1.5 * wide * of(1.6, c, s, 40) ** 2.4), worn = 0.10 * of(2.3, c, s, 60) ** 2, cap = Math.max(0.34 * rim, rim - bench - 0.05 * H), low = 0.40 + 0.12 * (of(3, c, s, 21) - 0.5);
    const line = [[cap, 1 - worn], [cap + 0.05 * H, step + 0.03], [Math.max(rim, cap + 0.09 * H), step], [rim + 0.13 * H, low], [rim + 0.45 * H, 0.45 * low], [rim + 0.86 * H, 0.14 * low], [rim + 1.45 * H, 0]];
    rows.push({ gully, p: line.map(([r, h]) => { const x = m.x + c * r, z = m.z + s * r; return [x, mixN(floorAt(x, z), mid, Math.min(1, h / step)) + h * H, z]; }) }); }
  const at = (i) => rows[(i + n) % n].p, normal = (i, k, b) => { const a = at(i + 1)[k], o = at(i - 1)[k], q = at(i), [tx, ty, tz] = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], [dx, dy, dz] = [0, 1, 2].map((e) => q[b + 1][e] - q[b][e]), v = [ty * dz - tz * dy, tz * dx - tx * dz, tx * dy - ty * dx], l = Math.hypot(...v) || 1; return v.map((e) => e / l); };
  const SKY = [[0.95, 0.70], [0.74, 0.95], [0.92, 0.62], [0.72, 0.86], [0.86, 0.96], [0.96, 1]], FELL = [[0, 0], [0.5, 0], [0, 0], [1, 0.9], [0.9, 0.5], [0.5, 0]], id = [];   // how much sky a band sees, and how much fallen rock lies on it, at its top and at its foot
  for (let i = 0; i < n; i++) { const own = []; for (let b = 0; b < PROFILE - 1; b++) { const sum = (k, bs) => bs.map((q) => normal(i, k, q)).reduce((x, y) => x.map((e, j) => e + y[j])), top = b > 3 ? sum(b, [b - 1, b]) : normal(i, b, b), foot = b === 5 ? [0, 1, 0] : b > 2 ? sum(b + 1, [b, b + 1]) : normal(i, b + 1, b), dim = 1 - (b < 3 ? 0.55 : 0.2) * rows[i].gully;
    own.push([put(at(i)[b], top, [SKY[b][0] * dim, 0, 1, FELL[b][0]]), put(at(i)[b + 1], foot, [SKY[b][1] * dim, 0, 1, FELL[b][1]])]); } own.push(put(at(i)[0], [0, 1, 0], [1, 0, 1, 0])); id.push(own); }
  const middle = put([m.x, mid + H * 0.99, m.z], [0, 1, 0], [1, 0, 1, 0]), home = Math.atan2(-m.z, -m.x), off = (i) => { const d = (i + 0.5) / n * TAU - home; return Math.abs(d - TAU * Math.round(d / TAU)); };
  for (const i of [...Array(n).keys()].sort((a, b) => off(b) - off(a))) { const a = id[i], z = id[(i + 1) % n], bands = Array.from({ length: PROFILE - 1 }, (_, b) => [a[b][0], z[b][0], a[b][1], z[b][0], z[b][1], a[b][1]]), top = [middle, z[6], a[6]];
    I.push(...(off(i) < Math.PI / 2 ? [top, ...bands] : [...bands.reverse(), top]).flat()); }
}

export function openBeyond({ land, basic, skin, pics, light, clouds, ground }) {
  const { U, lit, haze, hor, shadeOf, raked, nK } = light, made = shapeOf(land), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(made.position, 3)); g.setAttribute('aNor', new THREE.BufferAttribute(made.normal, 4, true)); g.setAttribute('aAbout', new THREE.BufferAttribute(made.about, 4, true)); g.setIndex(new THREE.BufferAttribute(made.index, 1));
  const nz = (p) => texture(pics.noise, p), about = (x) => x.sub(0.5).mul(2);
  const m = basic(); m.depthTest = m.depthWrite = false;
  // its depth is set in the middle of what the camera takes, so none of it is cut off by the far plane
  // a lamp's corners are set by the picture's own pixels, as the stars' are; by day all four lie on one spot, and nothing is drawn
  const kind = attribute('aNor', 'vec4').w, dark = smoothstep(0.35, 0.8, U.night), dot2 = screenSize.y.div(1440).max(1).mul(attribute('aAbout', 'vec4').x.mul(0.55).add(0.5));
  m.vertexNode = Fn(() => { const c = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(positionLocal, 1)), wide = step(0.25, kind).mul(step(0.01, dark)).mul(dot2); return vec4(c.xy.add(attribute('aNor', 'vec4').xy.mul(wide).mul(2).div(screenSize).mul(c.w)), c.w.mul(0.5), c.w); })();
  m.colorNode = Fn(() => {
    const P = positionWorld, q = P.xz, r = length(q), A = attribute('aAbout', 'vec4'), Ng = normalize(attribute('aNor', 'vec4').xyz), out = max(abs(q.x), abs(q.y)), open = smoothstep(8600, 11500, r).mul(float(1).sub(A.z)).mul(smoothstep(0.5, 0.1, A.y)).toVar();
    // the dry lakes: an oval whose shore wanders
    const d1 = about(nz(q.div(9100).add(0.13)).g).mul(0.38).add(about(nz(q.div(2900)).r).mul(0.16)), dry = LAKES.map((l) => { const e = q.sub(vec2(l.x, l.z)), c = Math.cos(l.turn), s = Math.sin(l.turn); return length(vec2(e.x.mul(c).add(e.y.mul(s)).div(l.a), e.y.mul(c).sub(e.x.mul(s)).div(l.b))); }).reduce((a, b) => a.min(b)).add(d1).toVar();
    const clump = nz(q.div(1900)).b.toVar(), grit = nz(q.div(410)).a.toVar(), rim = dry.add(about(clump).mul(0.10)).add(about(grit).mul(0.07)).toVar(), lake = smoothstep(1.05, 0.86, rim).mul(open).toVar(), damp = smoothstep(1.36, 1.04, rim).mul(smoothstep(0.90, 1.02, rim)).mul(open), shore = smoothstep(1.7, 1.05, dry).mul(open);
    // the washes: from the rock outward, one to a share of the round, each wandering inside its own. off: the metres to its middle; px: how many of them a pixel spans. Its growth thins out to either side
    const line = (off, wide, px) => smoothstep(wide.add(px), wide.mul(0.35), abs(off)).mul(wide.mul(2).div(px).min(1)), bends = (at) => sin(r.div(530).add(at).add(sin(r.div(1900).add(at)).mul(1.8))).mul(85).add(sin(r.div(1370).add(at.mul(3))).mul(150));
    const side = vec2(q.y.negate(), q.x).div(r.max(1)), px = abs(dot(dFdx(q), side)).add(abs(dot(dFdy(q), side))).max(1).toVar(), WASHES = 19;
    const share = atan(q.y, q.x).div(TAU).mul(WASHES).add(0.25), own = floor(share).mul(2.4), way = sin(r.div(7900).add(own.mul(5))).mul(0.17).add(sin(r.div(3300).add(own.mul(7))).mul(0.07)).add(0.5), wash = fract(share).sub(way).mul(r.mul(TAU / WASHES)).add(bends(own));
    // the river comes out from under the rock's north-west corner and turns away west
    const turn = mix(float(-2.37), float(-2.93), smoothstep(8000, 30000, r)), river = q.y.mul(cos(turn)).sub(q.x.mul(sin(turn))).add(sin(r.div(4700)).mul(900)).add(bends(float(1.3)).mul(1.5)), ahead = smoothstep(0, 3000, q.x.mul(cos(turn)).add(q.y.mul(sin(turn))));
    const grown = line(wash, clump.mul(clump).mul(150).add(14), px).mul(clump.mul(0.5).add(0.25)).max(line(river, clump.mul(170).add(90), px).mul(0.9).max(line(river, clump.mul(500).add(260), px).mul(0.4)).mul(ahead)).mul(grit.mul(0.7).add(0.6)).min(1).mul(open).mul(float(1).sub(lake)).toVar();

    const k = skin(vec3(P.x, P.y.add(r.mul(r).div(EARTH)), P.z), Ng, vec2(lake.mul(0.6), 0)), alb = vec3(ground(k.alb.mul(k.ao), P, Ng)).toVar();
    alb.assign(mix(alb, mix(vec3(0.56, 0.285, 0.16), vec3(0.68, 0.40, 0.245), nz(q.div(8300)).r), smoothstep(27000, 40000, r).mul(float(1).sub(A.z))));
    const wide = nz(q.div(12700).add(0.4)).b.mul(0.6).add(nz(q.div(4100)).a.mul(0.4)), scrub = smoothstep(0.42, 0.68, wide.add(about(grit).mul(0.09))).mul(0.55).max(shore.mul(0.4)).mul(open).mul(float(1).sub(lake));
    alb.assign(mix(alb, vec3(0.35, 0.25, 0.15), scrub)); alb.assign(mix(alb, vec3(0.30, 0.205, 0.13), damp.mul(0.62)));
    const low = pow(float(1).sub(abs(normalize(P.sub(cameraPosition)).y)), float(14));   // seen along its face a salt flat shines
    alb.assign(mix(alb, mix(vec3(0.62, 0.435, 0.285), vec3(0.72, 0.56, 0.405), smoothstep(0.2, 0.75, nz(q.div(3700).add(0.6)).g.mul(0.7).add(smoothstep(0.95, 0.3, dry).mul(0.4)))).mul(low.mul(0.12).add(1)), lake.mul(0.92))); alb.assign(mix(alb, vec3(0.13, 0.17, 0.07), grown));
    alb.assign(mix(alb, vec3(0.45, 0.225, 0.135).mul(grit.mul(0.5).add(0.75)), A.w.mul(0.7)));   // what fell off a mesa lies redder than the sand
    // the mountains' rock is another, grey and old, with sand on their feet; their slopes are drawn steeper than they are, or so far off they would be one tone
    const tall = P.y.add(r.mul(r).div(EARTH)), old = A.y.mul(smoothstep(-20, 170, tall.add(about(clump).mul(60)))).toVar(), rough = vec2(about(nz(q.div(7100)).g), about(nz(q.div(7100).add(0.37)).g)).mul(0.22), Nm = normalize(vec3(Ng.x.mul(2.2).add(rough.x), Ng.y, Ng.z.mul(2.2).add(rough.y))), behind = A.y.mul(smoothstep(46000, 66000, r)).toVar();   // each ridge bluer and paler than the one before it
    alb.assign(mix(alb, mix(mix(vec3(0.27, 0.19, 0.15), vec3(0.41, 0.30, 0.235), wide.mul(0.6).add(clump.mul(0.4))), vec3(0.23, 0.25, 0.32), behind.mul(0.85)), old));
    alb.mulAssign(mix(float(1), float(0.42), nK.mul(smoothstep(8800, 17000, r))));   // by night the plain sinks toward the dark ranges behind it
    const s = mix(shadeOf(P), vec2(clouds(P), A.x), smoothstep(HALF, HALF + 900, out));      // the canyon wall's shadow runs on over the edge of its own picture, and thins out
    const c = lit(alb, normalize(mix(raked(k.N, Ng), Nm, old)), P, s), thick = mix(float(1), mix(haze(P), float(1), behind.mul(0.45)), clearAir(TSL, cameraPosition.y));
    const blink = smoothstep(-0.2, 0.5, sin(TSL.time.mul(TAU / 2.4))), lamp = mix(vec3(2.2, 0.09, 0.05).mul(blink), vec3(1.55, 0.98, 0.50).mul(A.x), step(0.75, kind)).mul(dark);
    return mix(select(kind.greaterThan(0.25), lamp, c), hor(normalize(P.sub(cameraPosition))), thick); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'desert-beyond'; mesh.renderOrder = -2; mesh.frustumCulled = false; mesh.raycast = () => {};
  return { mesh, parts: made.parts, look: (eye) => { if (mesh.parent) mesh.visible = eye.y > SHOW[0]; }, dispose: () => { mesh.removeFromParent(); g.dispose(); } };
}
