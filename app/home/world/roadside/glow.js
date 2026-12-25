// app/home/world/roadside/glow.js: WHAT THE STREET LAMPS' LIGHT DOES, with no real lamp in it: one sum on the road and on all that stands by it, a thin sheet of light on
// the ground beside, and one draw that holds a small round glow for every lamp there is, so that a road can be read by its lamps from the hub.
//
//   make(line, spots, { land }) -> { strips, copies }
//     strips   { part: 'spill', mat: 'light', level: 'near', at: [x, z], position, normal, head, head2, out, index }: the ground under a road and 12 m to each side of it, one piece for each tile
//              of the land and made of the land's OWN triangles, so it never cuts into a rock. ADD it over the land after dusk, with polygonOffset, BEFORE the road is drawn (roads begin at order 0.47; else the tar is lit twice. It covers
//              it, but where sand lies on the tar the lit sand shows), and leave it out past SPILL.far. head, head2: x, y, z and power of its nearest lamp and the next (the same one again where there is none), four a point: take the brighter of the two, and no edge shows where one lamp's ground meets another's. out: metres past the tar's edge
//     copies   { shape: 'halo', x, y, z, power }: a lamp's head
//   halos(copies) -> { position, corner, power, index }   all of them, of all the roads, as ONE mesh: four points at each head
//   beside(line, lamps, sv) -> Float32Array      for any strip of any part: metres along to the nearest lamp, and that lamp's side times its power
//   toned(line, lamps, dress)    dressOf's numbers with the lamp's side times its power in the fourth, so the road is lit by the same lamps
// for shaders, on nodes; all they are given is nodes, half too, and they ask nothing but the nodes' own sums, so a test can work out the same lines:
//   lampLight(ds, v, half, tone)      0 to about 1.2: a lamp's light at ds metres along, v across. ds and tone are the two numbers above. Times COLOUR, times the surface's own colour
//   spillLight(P, N, head, out)       the same light on ground of any shape: by its true distance and the way it faces, less the nearer to level it leaves the lamp, none behind the road's own edge
//                                     or on rock that looks away, and nothing at its rim. P, N in the world
//   haloNodes(TSL) -> { vertex, shape }   vertex: for vertexNode; shape: how bright, 0 to 1 and over in the core, to be multiplied by COLOUR, the dusk and what the haze leaves
import { OUT, LAMP } from './place.js';
import { make as lampsOf, LEAST } from './lamps.js';
import { whole, JUST } from './lay.js';

export const COLOUR = [1, 0.66, 0.33];
export const SPILL = { wide: 12, soft: 5, far: 400, reach: 40 };              // m: how wide; over how much it runs out; drawn within; and no further along than this from a lamp
export const HALO = { size: 0.95, pixels: 2.8 };                             // m, and never less than this many pixels: its half width
export const HEAD = OUT.lamp - LAMP.arm;                                             // a head hangs this far out from the tar's edge

const near = (line, lamps, s) => { let ds = 1000, tone = 0; const L = line.length; for (const l of lamps) { let d = Math.abs(l.s - s); if (line.closed) { d %= L; d = Math.min(d, L - d); } if (d < ds) { ds = d; tone = l.side * l.power; } } return [ds, tone]; };
export const beside = (...a) => whole(besides(...a)), toned = (...a) => whole(toning(...a));
export function* besides(line, lamps, sv) { const out = new Float32Array(sv.length); let last = NaN, got = null, n = 0; for (let i = 0; i < sv.length; i += 2) { if (i % 4096 === 4094) yield 'the lamps by a strip'; if (sv[i] !== last) { if (++n % 64 === 0) yield 'the lamps by a strip'; last = sv[i]; got = near(line, lamps, last); } out.set(got, i); } return out; }
export function* toning(line, lamps, dress) { const out = Float32Array.from(dress), st = line.stations; for (let i = 0; i < st.length; i++) { if (i % 64 === 63) yield 'the lamps by a road'; out[4 * i + 3] = near(line, lamps, st[i].s)[1]; } return out; }

// where one lamp stands to the right and the next to the left, tone runs through nothing between two rows: never under LEAST, or a black line would cross the road there
export const lampLight = (ds, v, half, tone) => { const h = LAMP.height, dv = v.sub(tone.sign().mul(HEAD)).sub(tone.sign().mul(half)); return ds.mul(ds).add(dv.mul(dv)).add(h * h).pow(-1.5).mul(h ** 3).mul(tone.abs().clamp(LEAST, 2)); };
// Where two roads meet as one piece (hub/roads_meets.js) a point's metres off the middle are told from the outline, for the paint's sake, and are not how far it is from a lamp. So its
// metres along are made such that lampLight has the true distance after all: to the lamp of either road that is the brighter there. made: meetMesh's; dress(k): four numbers a row of the
// road (0) and the other (1); d: the mesh's aDress, written over
export function lampsOver(made, dress, d) { const h = LAMP.height, lists = [dress(0), dress(1)]; for (let i = 0; i < made.from.length; i++) { const v = made.road[4 * i], half = made.road[4 * i + 2]; let best = null;
  for (const k of [0, 1]) { const [row, t, off, wide] = made.lies[k][i], q = lists[k], at = (n) => q[4 * row + n] + (q[4 * row + 4 + n] - q[4 * row + n]) * t, ds = at(1), tone = at(3), dv = off - Math.sign(tone) * (HEAD + wide), far = ds * ds + dv * dv, light = (far + h * h) ** -1.5 * Math.min(2, Math.max(LEAST, Math.abs(tone))); if (!best || light > best.light) best = { light, far, tone }; }
  const sign = made.onOther[i] ? Math.sign(lists[1][4 * made.lies[1][i][0] + 3]) || 1 : 1, dv = v - sign * (HEAD + half); d[4 * i + 1] = Math.min(1000, Math.sqrt(Math.max(0, best.far - dv * dv))); d[4 * i + 3] = sign * Math.abs(best.tone); } }
const DROP = 7, BED = 2.2, ROOM = 1.6, SOFT = 0.6;                                          // m: no light on rock this far under the road's edge; the level ground past the tar, whose edge throws the shadow; how far under that shadow's own line it is dark, for a bed sags; over how much of that it grows dark
export const spillLight = (P, N, head, out) => { const h = LAMP.height, x = head.x.sub(P.x), y = head.y.sub(P.y), z = head.z.sub(P.z), aside = x.mul(x).add(z.mul(z)), away = aside.add(y.mul(y)).add(0.01).pow(-0.5);
  const faces = N.x.mul(x).add(N.y.mul(y)).add(N.z.mul(z)).mul(away).mul(0.85).add(y.mul(away).mul(0.15)).clamp(0, 1), throws = y.mul(away).sub(0.03).mul(1 / 0.3).clamp(0, 1), below = y.mul(-1).add(h);
  const shade = out.sub(BED).clamp(0, 100).mul(h / (BED - HEAD)).add(below).add(ROOM).mul(1 / SOFT).clamp(0, 1), deep = below.add(DROP).mul(0.25).clamp(0, 1), left = out.mul(-1).add(SPILL.wide).div(SPILL.soft).clamp(0, 1);
  return away.mul(away).mul(h * h).mul(faces).mul(throws).clamp(0, 1.5).mul(head.w).mul(shade).mul(deep).mul(left.mul(left)); };

// a glow stands 0.4 m nearer than its lamp, so the head does not cut it, but never past the eye: one behind stays behind and the card drops it. Drawn nearer all the same, it was turned over through the eye and hung in the sky
export function haloNodes({ attribute, vec4, positionLocal, modelViewMatrix, cameraProjectionMatrix, screenSize, length, exp, max }) {
  const corner = attribute('corner', 'vec2'), eye = modelViewMatrix.mul(vec4(positionLocal, 1)), ahead = eye.z.negate(), away = ahead.max(0.1), pixel = away.mul(2).div(cameraProjectionMatrix.element(1).element(1).mul(screenSize.y));
  const wide = max(pixel.mul(HALO.pixels), HALO.size), at = eye.xyz.mul(away.sub(ahead.clamp(0, 0.4)).div(away)), vertex = cameraProjectionMatrix.mul(vec4(at.x.add(corner.x.mul(wide)), at.y.add(corner.y.mul(wide)), at.z, 1));
  const d = length(corner), rim = d.mul(-1).add(1).clamp(0, 1), shape = exp(d.mul(d).mul(-16)).mul(1.4).add(rim.mul(rim).mul(0.16)).mul(rim.mul(4).clamp(0, 1)).mul(attribute('power', 'float'));
  return { vertex, shape };
}
export function halos(copies) {
  const n = copies.length, position = new Float32Array(12 * n), corner = new Float32Array(8 * n), power = new Float32Array(4 * n), index = new Uint32Array(6 * n);
  copies.forEach((c, i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q, k) => { position.set([c.x, c.y, c.z], 12 * i + 3 * k); corner.set(q, 8 * i + 2 * k); power[4 * i + k] = c.power; }); index.set([0, 1, 2, 0, 2, 3].map((k) => 4 * i + k), 6 * i); });
  return { position, corner, power, index };
}

// the lamp nearest to a place along the road and the next, as places in the list: the same one twice where there is no other in reach, null where there is none at all
export function twoOf(line, lamps, s) { let a = -1, b = -1, da = SPILL.reach, db = SPILL.reach; lamps.forEach((l, n) => { let d = Math.abs(l.s - s); if (line.closed) d = Math.min(d, line.length - d); if (d < da) { b = a; db = da; a = n; da = d; } else if (d < db) { b = n; db = d; } }); return a < 0 ? null : [a, b < 0 ? a : b]; }

// the land's own triangles near a road: for each tile its points within reach, each with the place on the road nearest to it, never one on a bridge, whose ground lies far below
function* sheet(line, lamps, land) {
  const st = line.stations, wide = line.half + SPILL.wide, out = [], ends = st.slice(1).map((b, i) => [st[i], b]).filter(([a, b]) => !a.bridge && !b.bridge); let n = 0; const LIGHT = 'the light on the ground';
  let bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity; for (const { x, z } of st) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
  for (const t of land.tiles) {
    const V = Math.round(Math.sqrt(t.h.length)), reach = wide + t.step * 1.5, size = t.step * (V - 1), most = reach * reach * JUST, found = new Map();
    if (bx1 + reach < t.x0 || bz1 + reach < t.z0 || bx0 - reach > t.x0 + size || bz0 - reach > t.z0 + size) continue;   // no part of this road comes near it
    for (const [a, b] of ends) { if (++n % 1024 === 0) yield LIGHT; const x0 = Math.min(a.x, b.x) - reach - t.x0, x1 = Math.max(a.x, b.x) + reach - t.x0, z0 = Math.min(a.z, b.z) - reach - t.z0, z1 = Math.max(a.z, b.z) + reach - t.z0; if (x1 < 0 || z1 < 0 || x0 > size || z0 > size) continue;
      n += 48; if (n % 384 < 48) yield LIGHT; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; if (l2 < 1e-9) continue;
      for (let j = Math.max(0, Math.ceil(z0 / t.step)); j <= Math.min(V - 1, Math.floor(z1 / t.step)); j++) for (let i = Math.max(0, Math.ceil(x0 / t.step)); i <= Math.min(V - 1, Math.floor(x1 / t.step)); i++) {
        const x = t.x0 + i * t.step - a.x, z = t.z0 + j * t.step - a.z, u = Math.min(1, Math.max(0, (x * dx + z * dz) / l2)), ex = x - dx * u, ez = z - dz * u, d2 = ex * ex + ez * ez; if (d2 > most) continue; const k = j * V + i, was = found.get(k); if (was && d2 > was.d * was.d * JUST) continue; const d = Math.hypot(ex, ez); if (!was) { if (d <= reach) found.set(k, { d, s: a.s + (b.s - a.s) * u }); } else if (d < was.d) { was.d = d; was.s = a.s + (b.s - a.s) * u; } } }
    const P = [], N = [], H = [], H2 = [], F = [], I = [], made = new Map(), point = (k, [lamp, next]) => { const key = (k * 4096 + lamp) * 4096 + next; if (made.has(key)) return made.get(key); const x = t.x0 + (k % V) * t.step, z = t.z0 + Math.floor(k / V) * t.step, c = lamps[lamp], c2 = lamps[next]; P.push(x, t.h[k], z); N.push(...land.normalAt(x, z, t.step)); H.push(...c.head, c.power); H2.push(...c2.head, c2.power); F.push(found.get(k).d - line.half); made.set(key, F.length - 1); return F.length - 1; };
    const lit = new Map(), lampBy = (s) => { if (!lit.has(s)) lit.set(s, twoOf(line, lamps, s)); return lit.get(s); };
    const add = (three) => { const all = three.map((q) => found.get(q)); if (all.some((q) => !q) || all.every((q) => q.d > wide)) return; const lamp = lampBy(all.reduce((b, q) => (q.d < b.d ? q : b)).s); if (!lamp) return;
      const y = lamp.map((n) => lamps[n].head[1]), h = three.map((q) => t.h[q]); if (h.every((q) => q < Math.min(...y) - LAMP.height - DROP) || h.every((q) => q > Math.max(...y))) return; I.push(...three.map((q) => point(q, lamp))); };
    // each square's two triangles, split as the land is drawn (land.js indexFor). One whose first corner is out of reach has none that matters: reach is a square and a half past the rim
    for (const k of found.keys()) { if (++n % 16 === 0) yield LIGHT; if (k % V < V - 1 && k < V * (V - 1)) { add([k, k + V, k + 1]); add([k + 1, k + V, k + V + 1]); } }
    for (let i = 0; i < I.length;) { // cut before 65,536 points
      const use = new Map(), index = []; while (i < I.length && use.size < 65530) { if (++n % 1024 === 0) yield LIGHT; for (let q = 0; q < 3; q++, i++) { if (!use.has(I[i])) use.set(I[i], use.size); index.push(use.get(I[i])); } } const pick = function* (A, w) { yield LIGHT; const r = new Float32Array(use.size * w); for (const [from, to] of use) for (let q = 0; q < w; q++) r[to * w + q] = A[from * w + q]; return r; };
      out.push({ part: 'spill', mat: 'light', level: 'near', at: [t.x0 + size / 2, t.z0 + size / 2], position: yield* pick(P, 3), normal: yield* pick(N, 3), head: yield* pick(H, 4), head2: yield* pick(H2, 4), out: yield* pick(F, 1), index: Uint16Array.from(index) }); } }
  return out;
}

export const make = (...a) => whole(making(...a));
export function* making(line, spots, { land } = {}) {
  if (!land || !land.tiles) throw new Error('glow: needs the land, its tiles too'); const lamps = lampsOf(line, spots).copies;
  return { strips: lamps.length ? yield* sheet(line, lamps, land) : [], copies: lamps.map((l) => ({ shape: 'halo', x: l.head[0], y: l.head[1], z: l.head[2], power: l.power })) };
}
