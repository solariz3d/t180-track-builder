// app/home/world/hub/roads_yards.js: WHERE A ROAD MEETS A PLACE, BUILT AS ONE PIECE. A real station by a highway has no box of tar and no two strips leading up to it: its yard comes to the road, is open to it at its mouths,
// and stops where no wheel goes. So a place has one outline here, from the road's edge round its mouths and round the yard and back, with islands of plain sand in it, and one mesh of the road's own tar fills it.
//
//   YARDS          { place: { on, out, islands, ... } }   on: the road it lies at. out: the yard's outline, islands: what stays sand in it, as points in the place's own metres (x to its left, z the way it faces) that a smooth
//                  line is drawn through. Both run on over the road's edge, where the road cuts them. old, fresh: how well its tar is kept inside, and where it leaves the road. slab: a clean floor in it, laid by the place
//   yardOf({ yard, place, road, land })    -> { position, normal, index, road, wear, lift }, in the place's own metres:  road: as aRoad: m off a middle that lies HALF inside the edge, m along, HALF, 1;
//                  wear: how well kept, how much sand; lift: 0 where paint lies on it, 1 by the road, which is lifted toward the eye and this with it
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
};

const HALF = 6, STEP = 1.25, PAST = 1.9, SPILL = 1.4, DEEP = 3, FADE = 16, RAISE = 0.045, LIFTS = [26, 8];   // m: the edge's own middle line; the grid; how far the tar lies over the road, past its edge line; how far beyond the outline stones may lie; past DEEP m inside no edge is near; over FADE the road's tar goes over into the yard's; over the land; from so far off the road it begins to be lifted, and is as the road is
// a closed smooth line through points, as many short straight ones
function loopOf(pts, each = 5) { const n = pts.length, out = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]); for (let j = 0; j < each; j++) { const t = j / each, q = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); out.push([q(0), q(1)]); } } return out; }
// m to a closed line, more than 0 inside it
function inside(line, x, z) { let best = Infinity, is = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) { const [ax, az] = line[j], [bx, bz] = line[i], dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (d < best) best = d; if ((az > z) !== (bz > z) && x < ax + (z - az) / (bz - az) * (bx - ax)) is = !is; } return (is ? 1 : -1) * Math.sqrt(best); }
const drawn = new Map(), shapeOf = (yard) => { if (!drawn.has(yard)) drawn.set(yard, { out: loopOf(yard.out), islands: yard.islands.map((l) => loopOf(l)) }); return drawn.get(yard); };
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
  const { out } = shapeOf(yard), xs = out.map((q) => q[0]), zs = out.map((q) => q[1]), x0 = Math.min(...xs) - 3, z0 = Math.min(...zs) - 3, nx = Math.ceil((Math.max(...xs) + 3 - x0) / STEP) + 1, nz = Math.ceil((Math.max(...zs) + 3 - z0) / STEP) + 1, off = offRoad(road, place, 160), edge = road.w / 2;
  // the grid, each point with how far inside the outline it is and how far short of the place where the road's own tar takes over; what lies past either is cut away along it
  const at = []; for (let j = 0; j < nz; j++) { for (let i = 0; i < nx; i++) { const x = x0 + i * STEP, z = z0 + j * STEP, o = off(x, z); at.push({ x, z, d: within(yard, x, z), r: o - (edge - PAST), o }); } yield; }
  const P = [], N = [], R = [], W = [], L = [], index = [], ids = new Map();
  const put = (q) => { const k = `${q.x.toFixed(3)},${q.z.toFixed(3)}`; if (ids.has(k)) return ids.get(k); const w = toWorld(place, q.x, q.z), n = land.normalAt(w[0], w[1], 4), c = Math.cos((90 - place.heading) * Math.PI / 180), i = P.length / 3, by = q.o - edge, far = ease(0, FADE, by), rim = ease(DEEP + 2, 0, q.d);
    const y = land.at(w[0], w[1]) - place.y + RAISE; P.push(q.x, y, q.z); N.push(...n); R.push(HALF - Math.min(DEEP, q.d), q.x + 0.3 * q.z, HALF, 1); W.push(yard.fresh + (yard.old - yard.fresh) * far, 0.03 + (0.13 + 0.12 * rim) * far); L.push(1 - ease(LIFTS[1], LIFTS[0], by)); ids.set(k, i); return i; };
  const cut = (poly, f) => { const o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push(Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] - a[k]) * t]))); } }); return o; };
  for (let j = 0; j + 1 < nz; j++, yield) for (let i = 0; i + 1 < nx; i++) { const a = at[j * nx + i], b = at[j * nx + i + 1], c = at[(j + 1) * nx + i], d = at[(j + 1) * nx + i + 1]; for (const tri of [[a, c, b], [b, c, d]]) { if (tri.every((q) => q.d < -SPILL) || tri.every((q) => q.r < 0)) continue; const poly = cut(cut(tri, (q) => q.d + SPILL), (q) => q.r); if (poly.length < 3) continue; const v = poly.map(put); for (let k = 1; k + 1 < v.length; k++) if (v[0] !== v[k] && v[k] !== v[k + 1] && v[0] !== v[k + 1]) index.push(v[0], v[k], v[k + 1]); } }
  return { position: new Float32Array(P), normal: new Float32Array(N), road: new Float32Array(R), wear: new Float32Array(W), lift: new Float32Array(L), index: new Uint32Array(index) };
}

export function yardMesh({ made, light, own, name = 'yard' }) {
  const { Fn, attribute, float, vec2, vec3, vec4, positionLocal, positionWorld, cameraPosition, modelWorldMatrix, normalWorld, normalize, length } = TSL, roads = openRoads(), g = new THREE.BufferGeometry(), m = new THREE.MeshBasicNodeMaterial(); own.push(g, m, roads);
  for (const [k, a, n] of [['position', made.position, 3], ['normal', made.normal, 3], ['aRoad', made.road, 4], ['aWear', made.wear, 2], ['aLift', made.lift, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(made.index, 1));
  m.name = 'yard-tar'; m.setupEnvironment = () => null; m.transparent = true; m.depthWrite = false;   // no offset toward the eye: RAISE clears the land, and what is painted on the yard lies 3 cm over it
  m.positionNode = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).mul(0.0006).mul(attribute('aLift', 'float')), 0));   // outside/landdraw.js roadLift
  m.colorNode = Fn(() => { const P = positionWorld, A = attribute('aRoad', 'vec4'), w = attribute('aWear', 'vec2'), k = roads.look({ P, N: normalize(normalWorld), v: A.x, s: A.y, half: A.z, paved: true, end: float(0), kept: w.x, sand: w.y, paint: vec2(0, 0), middle: float(0) }); return vec4(light.fog(light.onLand(k.alb, k.N, P), P), k.alpha); })();
  const o = new THREE.Mesh(g, m); o.name = name; o.renderOrder = 0.97; o.receiveShadow = false; o.userData.noShadow = true; return o;   // over the roads (outside/desert.js), under the shade that is laid on the land
}
// how much of the wind's sand is left on a road by a yard, 0..1: they sweep before their own door
const SWEPT = [105, 200], LEFT = 0.2;   // m from the place: all of it swept, none; what stays
export function sweptBy(flats) { const l = flats.filter((f) => YARDS[f.name]); return (name, x, z) => l.reduce((k, f) => (YARDS[f.name].on === name ? Math.min(k, LEFT + (1 - LEFT) * ease(SWEPT[0], SWEPT[1], Math.hypot(x - f.x, z - f.z))) : k), 1); }
// for what stands beside the roads: is there a yard's tar? flats: the network's, by name
const asked = new WeakMap();
export function yardAt(flats) { if (!asked.has(flats)) asked.set(flats, flats.filter((f) => YARDS[f.name])); const l = asked.get(flats); return (x, z) => { let best = -Infinity; for (const f of l) { if (Math.hypot(x - f.x, z - f.z) > 130) continue; const [a, b] = toLocal(f, x, z); best = Math.max(best, within(YARDS[f.name], a, b)); } return best; }; }
