// app/home/world/roadside/street.js: THE STREET LAMPS' LIGHT, ONE FOR EVERYTHING. A lamp lights whatever lies in its reach, whoever laid it: its own road and the next one, the pavement, the sand, a
// wall, a car. Every surface out here asks for it by its place in the world, so no edge of a road, a floor or a triangle is an edge of the light.
//
//   openStreet({ U }) -> { on(P, N), fill(heads), dispose }
//     on      a node, vec3: what to multiply a surface's colour by, beside the sky's light and the sun's. P its place in the world, N the way it faces. Nothing by day, and nothing is worked out then
//     fill    heads [{ x, y, z, power }], every lamp's (roadside/index.js heads): called once they are known; until then it is dark
//   sorted(heads) -> { data, cells, most }     the one list the shader reads, pure: a square of CELL m to each number, where its lamps' names begin; then those names, LAMPS to a square; then the lamps
//
// It costs a place no more than the few lamps near it: those within REACH of its square are named beforehand, and a square without any is left at once
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { LAMP } from './place.js';
import { COLOUR } from './glow.js';
const { Fn, If, Loop, Break, float, int, vec3, vec4, floor, dot, smoothstep, step } = TSL;

export const CELL = 32, REACH = 48, LAMPS = 12, ROWS = LAMPS / 4;   // m, m, how many a square can name: the nearest are kept
const ACROSS = 480, HALF = ACROSS * CELL / 2, TOP = ACROSS * ACROSS / 4, NAMED = 5000, MOST = 2048, SIZE = TOP + ROWS * NAMED + MOST;   // squares across the land; in rows of four numbers: the squares, the names, the lamps
const DEEP = [3, 7], WRAP = 0.15;                   // m under the road's height where its light gives out, for what lies under a bridge; how much reaches a face whichever way it looks, or a wall under a lamp is black beside its road

export function sorted(heads) {
  if (heads.length >= MOST) throw new Error(`street: ${heads.length} lamps, and there is room for ${MOST - 1}`);
  const data = new Float32Array(4 * SIZE), cells = new Map(), lampsAt = TOP + ROWS * NAMED;
  heads.forEach(({ x, y, z, power }, i) => { data.set([x, y, z, power], 4 * (lampsAt + i + 1)); const from = (c) => Math.max(0, Math.floor((c - REACH + HALF) / CELL)), to = (c) => Math.min(ACROSS - 1, Math.floor((c + REACH + HALF) / CELL));
    for (let b = from(z); b <= to(z); b++) for (let a = from(x); a <= to(x); a++) { const x0 = a * CELL - HALF, z0 = b * CELL - HALF, d = Math.hypot(Math.max(x0 - x, x - x0 - CELL, 0), Math.max(z0 - z, z - z0 - CELL, 0)); if (d >= REACH) continue; const k = b * ACROSS + a; if (!cells.has(k)) cells.set(k, []); cells.get(k).push({ n: i + 1, d: Math.hypot(x - x0 - CELL / 2, z - z0 - CELL / 2) }); } });
  if (cells.size >= NAMED) throw new Error(`street: lamps near ${cells.size} squares, and there is room for ${NAMED - 1}`);
  let next = TOP, most = 0; for (const [k, list] of cells) { most = Math.max(most, list.length); data[k] = next; list.sort((p, q) => p.d - q.d).slice(0, LAMPS).forEach((q, i) => { data[4 * next + i] = lampsAt + q.n; }); next += ROWS; }
  return { data, cells: cells.size, most };
}

export function openStreet({ U }) {
  const a = new THREE.StorageBufferAttribute(new Float32Array(4 * SIZE), 4), list = TSL.storage(a, 'vec4', SIZE).toReadOnly(), lit = TSL.uniform(0), of = (row, k) => dot(list.element(row), step(TSL.abs(vec4(0, 1, 2, 3).sub(k)), vec4(0.5)));
  const H = LAMP.height, on = Fn(([P, N]) => {
    const sum = float(0).toVar(), dusk = smoothstep(0.35, 0.8, U.night).mul(lit).toVar();
    If(dusk.greaterThan(0), () => { const c = floor(P.xz.add(HALF).div(CELL)).toVar();
      If(c.x.greaterThanEqual(0).and(c.y.greaterThanEqual(0)).and(c.x.lessThan(ACROSS)).and(c.y.lessThan(ACROSS)), () => { const k = int(c.y).mul(ACROSS).add(int(c.x)).toVar(), at = int(of(k.div(4), float(k.mod(4)))).toVar();
        If(at.greaterThan(0), () => { Loop(LAMPS, ({ i }) => { const n = int(of(at.add(i.div(4)), float(i.mod(4)))).toVar(); If(n.equal(0), () => { Break(); });
          const L = list.element(n).toVar(), v = L.xyz.sub(P).toVar(), d2 = dot(v, v).max(1).toVar(), d = d2.sqrt().toVar(), up = v.y.div(d).toVar();
          const faces = dot(N, v).div(d).mul(1 - WRAP).add(up.mul(WRAP)).max(0), under = smoothstep(0.03, 0.33, up).mul(smoothstep(H + DEEP[1], H + DEEP[0], v.y)), near = d2.div(REACH * REACH), left = float(1).sub(near.mul(near)).max(0), far = left.mul(left);   // a lamp throws down and to the sides, never up; it runs out at REACH, and long before that hardly less than it would
          sum.addAssign(float(H * H).div(d2).min(1.5).mul(faces).mul(under).mul(far).mul(L.w)); }); }); }); });
    return vec3(...COLOUR).mul(sum).mul(dusk); });
  return { on: (P, N) => on(P, N), fill: (heads) => { a.array.set(sorted(heads).data); a.needsUpdate = true; lit.value = heads.length ? 1 : 0; }, dispose: () => a.dispose && a.dispose() };
}
