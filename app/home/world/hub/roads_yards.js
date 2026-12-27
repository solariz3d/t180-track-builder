// app/home/world/hub/roads_yards.js: WHERE A ROAD MEETS A PLACE, BUILT AS ONE PIECE. A real station by a highway has no box of tar and no two strips leading up to it: its yard comes to the road, is open to it at its mouths,
// and stops where no wheel goes. So a place has one outline here, from the road's edge round its mouths and round the yard and back, with islands of plain sand in it, and one mesh of the road's own tar fills it.
//
//   YARDS          { place: { on, out, islands, ... } }   on: the road it lies at. out: the yard's outline, islands: what stays sand in it, as points in the place's own metres (x to its left, z the way it faces) that a smooth
//                  line is drawn through. Both run on over the road's edge, where the road cuts them. old, fresh: how well its tar is kept inside, and where it leaves the road. slab: a clean floor in it, laid by the place
//                  earth: trodden earth in place of tar; tracks: closed lines the wheels have worn in it, as points like the outline, none across another, one may lie within another
//   yardOf({ yard, place, road, land })    -> { position, normal, index, road, wear, lift }, in the place's own metres:  road: as aRoad: m off a middle that lies HALF inside the edge, m along, HALF, 1;
//                  wear: how well kept, how much sand; lift: 0 where paint lies on it, 1 by the road, which is lifted toward the eye and this with it
//   yardSoon(what, breathe)                the same, a piece a frame, for whoever lays it while something moves
//   yardAt(roads)  (x, z) -> m inside the nearest yard's tar, less than 0 outside: nothing may stand in a mouth
//   sweptBy(flats)  (road's name, x, z) -> how much of the wind's sand lies on it there, 0..1
//   yardMesh({ made, light, own })         the mesh
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { toWorld, toLocal } from '../areas/plan.js';
import { openRoads } from './roads_surface.js';

export const YARDS = {
  // two mouths and an island between them with the name on it, as at Teec Nos Pos, Arizona: the one narrow, the other wide
  'station east': { on: 'rim road', old: 0.36, fresh: 0.86,
    out: [[68, 79.5], [62, 74.5], [56, 69.5], [51.6, 62.5], [49.8, 54], [49.5, 45], [50, 35], [52, 24], [56, 11], [58, -4], [55.5, -18], [47, -27.5], [33, -30.5], [18, -28], [2, -25.5], [-14, -26.5], [-30, -29.5], [-45, -30.5], [-55, -25.5], [-59.5, -13], [-58, 2], [-54, 15], [-51.8, 27], [-51.8, 36], [-53.6, 43.5], [-57.4, 49.6], [-63.5, 53.6], [-71, 55.4], [-79, 55.4], [-82, 59], [-40, 65.5], [0, 71], [40, 76.5]],
    islands: [[[20, 73.5], [25.5, 69], [31, 64], [34.6, 56.5], [35.4, 46], [34.4, 35], [32, 26.5], [26.5, 20.6], [17, 18.8], [4, 19.6], [-9, 19.4], [-20, 19.8], [-28.5, 24], [-33, 31], [-34.4, 40], [-33.2, 48], [-29, 55], [-23, 60], [-18, 66], [0, 71]]] },
  // on a corner: no mouths, the yard lies open to the highway along its front for the lorries, and a bank of sand with the sign and a row of stones keeps them off by the junction, as at Hanksville, Utah
  'station west': { on: 'rim road', old: 0.3, fresh: 0.74,
    out: [[37, 60], [30, 54.5], [24, 49], [18.6, 41.5], [15.8, 33], [16.2, 24.5], [20.5, 19.3], [28, 19.4], [35, 22.4], [43, 24.8], [50, 23.6], [54, 17], [55, 6], [54.3, -6], [54, -18], [51, -27], [40, -29.4], [20, -28.6], [2, -28.4], [-14, -26.4], [-30, -27.4], [-46, -28.6], [-53, -24.4], [-53.8, -12], [-52.4, 2], [-48.6, 14], [-44.6, 24], [-42.4, 33], [-43.4, 41], [-48, 48], [-56, 53.4], [-66, 57], [-76, 60], [-40, 60.4], [0, 60.4]], islands: [] },
  // trodden earth, never paved: a yard as wide as cars have used it, drawn out to one wide mouth aslant to the highway, and the tracks of the wheels in it to the pumps and to the cabins, as at Teec Nos Pos behind the tar
  'station town': { on: 'rim road', earth: true, old: 0, fresh: 0,
    out: [[-1, 92], [-8, 86.5], [-10, 78], [-7, 67], [-1, 55], [5, 44], [9.5, 34.5], [12.4, 27], [19, 18.6], [29, 14], [40, 9], [47.6, 1], [50, -9], [48.6, -19.6], [41, -24.8], [24, -24.4], [6, -25], [-12, -24.6], [-30, -24.2], [-46, -22.8], [-53, -14], [-54.6, 0], [-52.8, 12], [-46, 19], [-37, 23], [-30.6, 30], [-30.4, 40], [-35, 52], [-43, 64], [-53, 75.6], [-66, 84.6], [-80, 92], [-56, 94], [-28, 94]],
    islands: [[[-26, -19.4], [-14.5, -20], [-12, -15], [-14, -10.4], [-20.5, -8.6], [-26.6, -12]]],
    tracks: [[[-34, 128], [-26, 98], [-17, 74], [-8.6, 56], [-2, 39], [5.6, 25], [9.6, 15.6], [5, 10], [-4, 9.8], [-13.6, 14], [-19.6, 26], [-23.6, 42], [-31.6, 58], [-42, 74], [-56, 92], [-74, 124]], [[17, 11.6], [28, 5], [38, 0], [40.6, -6], [33, -8.4], [20, -6.4], [11.6, -2], [11.4, 6]]] },
  // small and round, by a narrow way: two short mouths at its corners and one tar with the way itself
  visitors: { on: 'the narrow way', old: 0.38, fresh: 0.8,
    out: [[50, 47.4], [43.4, 43.6], [38, 39], [35.6, 33.6], [37.2, 28.8], [41.8, 24], [44.6, 15], [45.2, 2], [45.6, -16], [43, -26.8], [33, -30], [14, -30.2], [-6, -29.4], [-24, -30.2], [-38, -27], [-44.6, -17], [-45.4, -2], [-44, 13], [-41, 23], [-36.8, 28.8], [-35.2, 33.8], [-37.4, 39.2], [-42.6, 43.8], [-49, 47.4], [-20, 48.4], [0, 48.6], [20, 48.4]],
    islands: [[[19.6, 48], [23.2, 42.8], [26.2, 38], [26, 33], [21.4, 30.4], [10, 30], [-4, 30.8], [-16, 30], [-22.6, 31], [-26.2, 34.2], [-26.4, 38.8], [-23.4, 43], [-19.8, 48], [0, 48.6]]] },
  // a fan of trodden earth, as wide as the rows before the screen, with a worn lane behind each of them, and one way to it that parts behind its mouth: in by the ticket window, out past the other end, sand and the name between them, as at Barstow, California
  'drive-in': { on: 'rim road', earth: true, old: 0, fresh: 0,
    out: [[36, -134], [27, -124], [21, -116], [21, -108], [28, -101], [42, -95.5], [57, -88], [68, -77], [73.5, -63], [73, -45], [70.4, -26], [66, -8], [58, 9], [46, 24], [31, 34], [14, 39], [-4, 39.6], [-20, 37.6], [-36, 31], [-48, 30], [-59, 29], [-63, 20], [-63, 6], [-68, -10], [-71.6, -28], [-73.4, -46], [-71.6, -63], [-64, -77.6], [-48, -87.4], [-28, -94.6], [-11, -100.6], [-2.6, -106], [0, -114], [-5, -122], [-14, -134], [0, -137], [18, -137]],
    islands: [[[10.6, -99], [22, -92], [38, -85.4], [52, -77.4], [58.6, -68], [54, -61.4], [40, -59], [20, -58], [0, -57.8], [-20, -58], [-40, -59.4], [-55, -62.6], [-56, -69], [-46, -75], [-28, -82], [-8, -88.6], [3, -94]]],
    tracks: [[[17, -160], [15, -130], [15, -117], [16.6, -108.4], [22.6, -99.8], [37, -91], [54.6, -81], [66, -66], [66, -46], [62.4, -26], [55, -6], [44, 11], [28, 23], [8, 28], [-10, 27], [-28, 21], [-42, 10], [-54, -6], [-62, -26], [-65.6, -46], [-64, -63], [-53, -78], [-28, -88.4], [-7, -96.4], [2, -104.4], [6, -115], [6.4, -130], [4, -160]], [[-34.5, 7.7], [-24.2, 0.5], [-12.5, -4], [0, -5.5], [12.5, -4], [24.2, 0.5], [34.5, 7.7], [40, -7.1], [27.7, -14.4], [14.2, -18.9], [0, -20.5], [-14.2, -18.9], [-27.7, -14.4], [-40, -7.1]], [[-39.5, -12.6], [-27.2, -19.2], [-13.8, -23.2], [0, -24.6], [13.8, -23.2], [27.2, -19.2], [39.5, -12.6], [44.6, -28.1], [30.5, -34.9], [15.5, -39.1], [0, -40.5], [-15.5, -39.1], [-30.5, -34.9], [-44.6, -28.1]]] },
  // the four green stores (areas/stores): new tar, two wide mouths and between them a planted bed with the sign, close along the road; round behind only where a wheel has something to do there
  'store north': { on: 'the north-east road', old: 0.72, fresh: 0.86,
    out: [[47, 33], [40, 29], [35.8, 24.6], [33.6, 18.6], [30.6, 11], [25.6, 4], [21, -2], [19.4, -8.6], [12, -11], [0, -11.4], [-10, -8], [-13.4, -1], [-19.6, 3.6], [-27, 9.4], [-32, 15.6], [-34.4, 21], [-36.4, 26], [-41, 29.6], [-48, 32.6], [-24, 34.4], [0, 34.6], [24, 34]],
    islands: [[[19.6, 34], [20.6, 29.4], [19.6, 25.6], [14, 24.2], [0, 24], [-14, 24.2], [-19.6, 25.6], [-20.6, 29.4], [-19.6, 34], [0, 34.6]]] },
  // its pumps stand across to the road, so there is room to come round behind them
  'store south': { on: 'the south loop', old: 0.7, fresh: 0.86,
    out: [[47, 34], [40, 29.4], [35.6, 24.8], [33, 19], [28, 14.4], [24, 9], [22.6, -4], [22.4, -16], [18, -23.4], [6, -24.6], [-10, -24.4], [-20, -21.4], [-25.6, -13], [-28, -2], [-30, 9], [-32.4, 17], [-34.4, 24], [-39, 29], [-46, 33.6], [-24, 36], [0, 36], [24, 36]],
    islands: [[[20.6, 36], [20.6, 29.8], [19.4, 25.6], [13, 24.2], [0, 24], [-11, 24.2], [-17.4, 25.6], [-18.6, 29.8], [-18.6, 36], [0, 36.6]]] },
  // the large one, on the longest straight: mouths for who comes in fast
  'store east': { on: 'the south loop', old: 0.7, fresh: 0.86,
    out: [[52, 34], [43.6, 29.6], [38.6, 25], [35.4, 18.6], [32.4, 9], [29, -1], [23.6, -8.6], [16, -12], [0, -19], [-16, -19.6], [-29, -18.6], [-32.4, -11], [-33.4, 0], [-34.6, 10], [-36.4, 18.4], [-39.4, 25], [-44.6, 29.6], [-53, 34], [-26, 36], [0, 36], [26, 36]],
    islands: [[[21, 36], [21, 29.8], [19.8, 25.6], [13, 24.2], [0, 24], [-13, 24.2], [-19.8, 25.6], [-21, 29.8], [-21, 36], [0, 36.6]]] },
  // broad and low, set over to one side: its other half is a planted yard
  'store west': { on: 'to the west climb', old: 0.72, fresh: 0.86,
    out: [[45, 33.4], [37.6, 29], [32.6, 24.6], [29, 18.6], [24.6, 11], [19, 3], [16, -4], [14.4, -10.4], [6, -14], [-8, -14.6], [-17, -9], [-23, -3], [-29.4, 2], [-33.6, 9], [-35.6, 17.6], [-37.6, 24.6], [-42.4, 29], [-50, 33], [-24, 34.6], [0, 34.8], [24, 34.4]],
    islands: [[[15.6, 34.4], [16.4, 29.4], [15.4, 25.6], [9, 24.2], [-4, 24], [-16, 24.2], [-21.6, 25.6], [-22.6, 29.4], [-21.8, 34.4], [-4, 34.8]]] },
  // no two mouths: its court runs out wide to the highway and is open along its front, with a thin strip of sand before it, as at Mexican Hat, Utah
  motel: { on: 'rim road', old: 0.42, fresh: 0.8,
    out: [[88, 78], [80, 73.6], [70, 69], [61.5, 62], [55, 53.5], [50, 45], [45.5, 37], [39, 30.4], [32, 24.4], [24, 20], [16.5, 18.6], [12.9, 13], [12.4, 0], [12.5, -14], [12.4, -26], [6, -28], [-8, -28], [-20, -27.6], [-22.8, -22], [-22.6, -8], [-22.7, 8], [-23, 21], [-25.4, 28], [-30, 33], [-35.5, 40], [-40, 48.5], [-46, 57], [-53.5, 64.5], [-62, 69.6], [-72, 74], [-80, 78], [-40, 78.5], [0, 78.5], [40, 78.5]],
    islands: [[[33, 78], [31.6, 71.6], [26, 67], [15, 63.6], [0, 61.4], [-14, 61.6], [-26, 63.6], [-35.5, 67], [-41.4, 72], [-43.5, 78], [-20, 78.5], [10, 78.5]]] },
};

const EARTH = { half: 10, floor: 2.5 };   // m: trodden earth's edge by its own middle line, and where on it the floor within lies: roads_surface.js wears a dirt road there, and presses a pair of ruts on its middle
const DRAGGED = 0.7;   // m: wheels drag earth on to the tar, here farther and there less
const HALF = 6, STEP = 1.25, PAST = 1.9, SPILL = 1.4, DEEP = 3, FADE = 16, RAISE = 0.045, LIFTS = [26, 8];   // m: the edge's own middle line; the grid; how far the tar lies over the road, past its edge line; how far beyond the outline stones may lie; past DEEP m inside no edge is near; over FADE the road's tar goes over into the yard's; over the land; from so far off the road it begins to be lifted, and is as the road is
// a closed smooth line through points, as many short straight ones
function loopOf(pts, each = 5) { const n = pts.length, out = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]); for (let j = 0; j < each; j++) { const t = j / each, q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([q(0), q(1)]); } } return out; }
// m to a closed line, more than 0 inside it
function inside(line, x, z) { let best = Infinity, is = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [ax, az] = line[j], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < best) best = d; if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) is = !is; } return (is ? 1 : -1) * Math.sqrt(best); }
const drawn = new Map(), shapeOf = (yard) => { if (!drawn.has(yard)) drawn.set(yard, { out: loopOf(yard.out), islands: yard.islands.map((l) => loopOf(l)), tracks: (yard.tracks || []).map((l) => loopOf(l)) }); return drawn.get(yard); };
// m inside the tar's outline, by the place's own metres. Nobody drew it with a ruler: it wanders by some hands
const within = (yard, x, z) => { const { out, islands } = shapeOf(yard); return Math.min(inside(out, x, z), ...islands.map((l) => -inside(l, x, z))) + 0.55 * Math.sin(x * 0.31 + z * 0.13 + 1.1) * Math.sin(z * 0.27 - x * 0.09) + 0.1 * Math.sin(x * 0.83 - 0.4) * Math.sin(z * 0.71 + 0.9); };
// m from a road's middle toward the place, less than 0 on its other side, by the place's own metres; only what lies near is asked
function offRoad(road, place, reach) { const p = road.p.map((q) => toLocal(place, q[0], q[1])), near = []; for (let i = 1; i < p.length; i++) if (Math.min(...[p[i - 1], p[i]].map((q) => Math.hypot(q[0], q[1]))) < reach) near.push([p[i - 1], p[i]]); if (!near.length) throw new Error(`roads_yards: ${road.name} does not come near`);
  const to = (x, z) => { let best = Infinity, side = 1; for (const [[ax, az], [bx, bz]] of near) { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; side = Math.sign(dx * (z - az) - dz * (x - ax)) || 1; } } return best * side; }, own = Math.sign(to(0, 0)); return (x, z) => own * to(x, z); }
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** the yard in one go */
export function yardOf(what) { const it = yardSteps(what); let s; while (!(s = it.next()).done); return s.value; }
/** the same a row of its grid at a time, for whoever lays it while something moves: it hands back between two rows, and its last step returns the yard */
export function* yardSteps({ yard, place, road, land }) {
  const { out, tracks } = shapeOf(yard), xs = out.map((q) => q[0]), zs = out.map((q) => q[1]), x0 = Math.min(...xs) - 3, z0 = Math.min(...zs) - 3, nx = Math.ceil((Math.max(...xs) + 3 - x0) / STEP) + 1, nz = Math.ceil((Math.max(...zs) + 3 - z0) / STEP) + 1, off = offRoad(road, place, 160), edge = road.w / 2;
  // the grid, each point with how far inside the outline it is and how far short of the place where the road's own tar takes over; what lies past either is cut away along it
  const at = []; for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { const x = x0 + i * STEP, z = z0 + j * STEP, o = off(x, z); at.push({ x, z, d: within(yard, x, z), r: o - (edge - PAST) + (yard.earth ? DRAGGED * (0.6 * Math.sin(x * 0.7 + 0.4) + 0.4 * Math.sin(x * 1.9 + z * 0.8)) : 0), o }); } yield; }
  const P = [], N = [], R = [], W = [], L = [], index = [], ids = new Map();
  // m off the middle of the road it is drawn as: from its edge inward; on trodden earth the wheels' tracks lie in the floor
  const offMiddle = (q) => { if (!yard.earth) return HALF - Math.min(DEEP, q.d); const base = Math.max(EARTH.half - q.d, EARTH.floor), d = tracks.map((l) => inside(l, q.x, q.z)), side = d.reduce((k, v) => (v > 0 ? -k : k), 1); const near = Math.min(...d.map(Math.abs)); return side * Math.min(base, near + 3 * Math.max(0, 2 - q.d) * Math.min(1, near / 2)); }, half = yard.earth ? EARTH.half : HALF;
  const put = (q) => { const k = `${q.x.toFixed(3)},${q.z.toFixed(3)}`; if (ids.has(k)) return ids.get(k); const w = toWorld(place, q.x, q.z), n = land.normalAt(w[0], w[1], 4), c = Math.cos((90 - place.heading) * Math.PI / 180), i = P.length / 3, by = q.o - edge, far = ease(0, FADE, by), rim = ease(DEEP + 2, 0, q.d);
    const y = land.at(w[0], w[1]) - place.y + RAISE; P.push(q.x, y, q.z); N.push(...n); R.push(offMiddle(q), q.x + 0.3 * q.z, half, 1); W.push(yard.fresh + (yard.old - yard.fresh) * far, 0.03 + (0.13 + 0.12 * rim) * far); L.push(1 - ease(LIFTS[1], LIFTS[0], by)); ids.set(k, i); return i; };
  const cut = (poly, f) => { const o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push(Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]))); } }); return o; };
  for (let j = 0; j + 1 < nz; j++, yield) for (let i = 0; i + 1 < nx; i++) { const a = at[j * nx + i], b = at[j * nx + i + 1], c = at[(j + 1) * nx + i], d = at[(j + 1) * nx + i + 1]; for (const tri of [[a, c, b], [b, c, d]]) { if (tri.every((q) => q.d < -SPILL) || tri.every((q) => q.r < 0)) continue; const poly = cut(cut(tri, (q) => q.d + SPILL), (q) => q.r); if (poly.length < 3) continue; const v = poly.map(put); for (let k = 1; k + 1 < v.length; k++) if (v[0] !== v[k] && v[k] !== v[k + 1] && v[0] !== v[k + 1]) index.push(v[0], v[k], v[k + 1]); } }
  return { position: new Float32Array(P), normal: new Float32Array(N), road: new Float32Array(R), wear: new Float32Array(W), lift: new Float32Array(L), index: new Uint32Array(index), earth: !!yard.earth };
}

/** the same laid beside a picture that goes on: about a millisecond of it at a time, then breathe() */
export async function yardSoon(what, breathe) { const it = yardSteps(what); let s, t0 = performance.now(); while (!(s = it.next()).done) if (performance.now() - t0 > 1) { await breathe(); t0 = performance.now(); } return s.value; }

export function yardMesh({ made, light, own, name = 'yard' }) {
  const { Fn, attribute, float, vec2, vec3, vec4, positionLocal, positionWorld, cameraPosition, modelWorldMatrix, normalWorld, normalize, length } = TSL, roads = openRoads(), g = new THREE.BufferGeometry(), m = new THREE.MeshBasicNodeMaterial(); own.push(g, m, roads);
  for (const [k, a, n] of [['position', made.position, 3], ['normal', made.normal, 3], ['aRoad', made.road, 4], ['aWear', made.wear, 2], ['aLift', made.lift, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(made.index, 1));
  m.name = made.earth ? 'yard-earth' : 'yard-tar'; m.setupEnvironment = () => null; m.transparent = true; m.depthWrite = false;   // no offset toward the eye: RAISE clears the land, and what is painted on the yard lies 3 cm over it
  m.positionNode = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).mul(0.0006).mul(attribute('aLift', 'float')), 0));   // outside/landdraw.js roadLift
  m.colorNode = Fn(() => { const P = positionWorld, A = attribute('aRoad', 'vec4'), w = attribute('aWear', 'vec2'), k = roads.look({ P, N: normalize(normalWorld), v: A.x, s: A.y, half: A.z, paved: !made.earth, end: float(0), kept: w.x, sand: w.y, paint: vec2(0, 0), middle: float(0) }); return vec4(light.fog(light.onLand(k.alb, k.N, P), P), k.alpha); })();
  const o = new THREE.Mesh(g, m); o.name = name; o.renderOrder = 0.97; o.receiveShadow = false; o.userData.noShadow = true; return o;   // over the roads (outside/desert.js), under the shade that is laid on the land
}
// how much of the wind's sand is left on a road by a yard, 0..1: they sweep before their own door
const SWEPT = [105, 200], LEFT = 0.2;   // m from the place: all of it swept, none; what stays
export function sweptBy(flats) { const l = flats.filter((f) => YARDS[f.name]); return (name, x, z) => l.reduce((k, f) => (YARDS[f.name].on === name ? Math.min(k, LEFT + (1 - LEFT) * ease(SWEPT[0], SWEPT[1], Math.hypot(x - f.x, z - f.z))) : k), 1); }
// for what stands beside the roads: is there a yard's tar? flats: the network's, by name
const asked = new WeakMap();
const REACH = 150;   // m: past the far end of the longest mouth there is, the drive-in's at 139
export function yardAt(flats) { if (!asked.has(flats)) asked.set(flats, flats.filter((f) => YARDS[f.name])); const l = asked.get(flats); return (x, z) => { let best = -Infinity; for (const f of l) { if (Math.hypot(x - f.x, z - f.z) > REACH) continue; const [a, b] = toLocal(f, x, z); best = Math.max(best, within(YARDS[f.name], a, b)); } return best; }; }
