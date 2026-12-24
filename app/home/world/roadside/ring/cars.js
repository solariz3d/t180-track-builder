// app/home/world/roadside/ring/cars.js: THE THREE CARS IN THE LOOP, in marble at over twice life size (loop.js CARS): seen from the drive, one comes down on the left, one
// hangs at the top, one climbs on the right, and each leans a little toward the drive so that its top is what is seen from there. They are the player's own installed cars,
// read where the bays read them and cut for stone off the page's thread (cars_cut.js in cars_worker.js); nothing of a car is written anywhere, and each is cut again at
// every opening. A car that is not installed, or that cannot be cut, is our plain one (cars_plain.js). A place is empty until its car is cut, so no car is ever seen to
// change into another.
//
//   placeCar(spot, car, { frame, sit }) -> { near, far, sit, room }
//     spot    one of loop.js CARS: { name, angle, scale, lean, nose }. car: what cutCar or plainCar gives. sit: m from the loop's middle to the plane its tyres would stand on
//             unleaned; by default as far out as its furthest point lets it
//     near, far   the loop's own kind of arrays, in the world's metres: the car, and near also a block of black stone under each tyre that holds it off the road
//     room    { name, reach, far, side, lowest, from, to, blocks }: its furthest point from the loop's middle and which end that is, its widest from the road's middle,
//             its lowest over the drive, the angles it spans at the loop's middle, its blocks' heights. All metres and radians
//   carFaults(rooms) -> [what is wrong]      each car clear of the road and the water on it, inside the kerbs, apart from the next, high over the drive
//   makeCars({ list, shape, put, breathe, note }) -> { done, dispose }
//     list    the hub's cars, { id, name }. shape(id) -> Promise of a car's shape (world.js W.carShape). put(name, placed) -> Promise: the loop takes it (loop.js setCar)
//     note    told as each car stands: { state: 'making' | 'done', cars: [{ name, real, tris, far, ms, info, room, why }], ms }
import { RING, LEVEL, KIND, frameOf } from './marble.js';
import { PLAN } from './pools.js';
import { CARS } from './loop.js';
import { findCars } from './cars_find.js';
import { plainCar } from './cars_plain.js';

export const REACH = RING.r - 0.2;   // m from the loop's middle: no point of a car comes nearer the road than this, for the water runs under it
export const MOST = { near: 11000, far: 450 };   // triangles a car, before its blocks: three of them and their blocks stay under 36,000 near and 1,500 far
const BLOCK = { long: 0.17, wide: 0.13, into: 0.03, foot: 0.05 };   // a block under a tyre: half its length and width at life size; m its top stands in the tyre and its foot in the stone
const UV = [1.2, 0], KERB = 1, APART = 2, OVER = 8.5;   // the middle of one block of the stone, so no joint crosses a car (marble.js); m a car keeps from the kerbs, from the next car, and over the drive

export function placeCar(spot, car, { frame = frameOf(), sit = null } = {}) {
  if (!spot || !Number.isFinite(spot.angle) || !(spot.scale > 0)) throw new TypeError('cars: a place in the loop is { name, angle, scale, lean, nose }');
  if (!car || !car.near || !car.far || !Array.isArray(car.wheels)) throw new TypeError('cars: a cut car is { near, far, wheels }');
  const k = spot.scale, a = spot.angle, lean = spot.lean || 0, way = spot.nose === -1 ? -1 : 1, cl = Math.cos(lean), sl = Math.sin(lean), P = car.near.position;
  // the loop's own directions at the car's place, each as [out along the drive, up, across it]: U to the loop's middle, T along its road the way the angle grows; with the
  // drive's own they are a right hand. The car's: its up is U leant toward the far end of the drive, its nose is along T or against it, its left is up x nose
  const U = [0, -Math.sin(a), -Math.cos(a)], T = [0, Math.cos(a), -Math.sin(a)], Y = [sl, U[1] * cl, U[2] * cl], Z = T.map((v) => v * way), X = [Y[1] * Z[2] - Y[2] * Z[1], Y[2] * Z[0] - Y[0] * Z[2], Y[0] * Z[1] - Y[1] * Z[0]];
  // a point or a direction of the car, in the loop's: [along the drive, toward the middle, along the road]
  const inLoop = (x, y, z) => { const d = x * X[0] + y * Y[0] + z * Z[0], h = x * X[1] + y * Y[1] + z * Z[1], v = x * X[2] + y * Y[2] + z * Z[2]; return [d, h * U[1] + v * U[2], h * T[1] + v * T[2]]; };
  // a point at [x, y, z] in the loop's directions is hypot(sit - y, z) from the loop's middle: so the furthest out the car may stand is the least of y + sqrt(REACH^2 - z^2)
  const n = P.length / 3, Q = new Float64Array(P.length); let most = Infinity;
  for (let i = 0; i < n; i++) { const q = inLoop(P[3 * i] * k, P[3 * i + 1] * k, P[3 * i + 2] * k); Q.set(q, 3 * i); most = Math.min(most, q[1] + Math.sqrt(Math.max(0, REACH * REACH - q[2] * q[2]))); }
  const s = sit ?? most, o = [PLAN.at, RING.up + s * Math.sin(a), s * Math.cos(a)];
  const point = (x, y, z) => frame.place([o[0] + x, o[1] + y * U[1] + z * T[1], o[2] + y * U[2] + z * T[2]]), turn = (x, y, z) => frame.place([x, y * U[1] + z * T[1], y * U[2] + z * T[2]]);

  // the blocks stand square to the road, not to the leaning car: four sides each, from inside the tyre to 5 cm inside the road at the corner nearest the car's middle
  const B = { p: [], n: [], index: [] }, blocks = [];
  for (const [wx, wz] of car.wheels) { const [cx, cy, cz] = inLoop(wx * k, 0, wz * k), hl = BLOCK.long * k, hw = BLOCK.wide * k, zin = Math.max(0, Math.abs(cz) - hl), foot = -(Math.sqrt((RING.r + BLOCK.foot) ** 2 - zin * zin) - s), top = cy + BLOCK.into + hw * Math.abs(sl); if (!(foot < top)) continue; blocks.push(top - foot);
    const c = [[cx - hw, cz - hl], [cx + hw, cz - hl], [cx + hw, cz + hl], [cx - hw, cz + hl]], out = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
    for (let f = 0; f < 4; f++) { const [x0, z0] = c[f], [x1, z1] = c[(f + 1) % 4], nrm = out[f], at = B.p.length, q = [[x0, top, z0], [x1, top, z1], [x1, foot, z1], [x0, foot, z0]]; B.p.push(...q); B.n.push(nrm, nrm, nrm, nrm);
      for (const [i, j, l] of [[0, 1, 2], [0, 2, 3]]) { const e = q[j].map((v, m) => v - q[i][m]), g = q[l].map((v, m) => v - q[i][m]), x = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; B.index.push(at + i, ...(x[0] * nrm[0] + x[1] * nrm[1] + x[2] * nrm[2] > 0 ? [at + j, at + l] : [at + l, at + j])); } } }

  const stand = (A, more) => { const nA = A.position.length / 3, m = more ? more.p.length : 0, out = { position: new Float32Array((nA + m) * 3), normal: new Float32Array((nA + m) * 3), uv: new Float32Array((nA + m) * 2), extra: new Float32Array((nA + m) * 2), size: 2, index: new Uint32Array(A.index.length + (more ? more.index.length : 0)) };
    for (let i = 0; i < nA; i++) { out.position.set(point(...inLoop(A.position[3 * i] * k, A.position[3 * i + 1] * k, A.position[3 * i + 2] * k)), 3 * i); out.normal.set(turn(...inLoop(A.normal[3 * i], A.normal[3 * i + 1], A.normal[3 * i + 2])), 3 * i); }
    out.extra.set(A.extra); out.index.set(A.index);
    for (let j = 0; j < m; j++) { out.position.set(point(...more.p[j]), 3 * (nA + j)); out.normal.set(turn(...more.n[j]), 3 * (nA + j)); out.extra.set([KIND.black, 0.6], 2 * (nA + j)); }
    if (more) more.index.forEach((v, j) => { out.index[A.index.length + j] = v + nA; });
    for (let i = 0; i < nA + m; i++) out.uv.set(UV, 2 * i);
    return out; };

  // its room, from the same points: each is `r` from the loop's middle, at the car's angle and a little more or less as it lies along the road
  let reach = 0, end = 'nose', side = 0, lowest = Infinity, from = Infinity, to = -Infinity;
  for (let i = 0; i < n; i++) { const x = Q[3 * i], y = Q[3 * i + 1], z = Q[3 * i + 2], r = Math.hypot(s - y, z), t = a + Math.atan2(z, s - y); if (r > reach) { reach = r; end = P[3 * i + 2] >= 0 ? 'nose' : 'tail'; } side = Math.max(side, Math.abs(x)); lowest = Math.min(lowest, RING.up + r * Math.sin(t) - LEVEL.road); from = Math.min(from, t); to = Math.max(to, t); }
  return { near: stand(car.near, B), far: stand(car.far, null), sit: s, room: { name: spot.name, reach, far: end, side, lowest, from, to, blocks } };
}

export function carFaults(rooms) {
  const bad = [], by = [...rooms].sort((p, q) => p.from - q.from);
  for (const r of rooms) {
    if (r.reach > REACH + 1e-6) bad.push(`${r.name}: its ${r.far} is ${(r.reach - REACH).toFixed(2)} m into the room kept for the water on the road`);
    if (r.side > RING.half - KERB) bad.push(`${r.name}: ${(RING.half - r.side).toFixed(2)} m from a kerb`);
    if (r.lowest < OVER) bad.push(`${r.name}: ${r.lowest.toFixed(1)} m over the drive`);
    if (r.blocks.length !== 4 || r.blocks.some((h) => !(h > 0))) bad.push(`${r.name}: not held under all four tyres`);
  }
  for (let i = 1; i < by.length; i++) { const gap = (by[i].from - by[i - 1].to) * (REACH - 3); if (gap < APART) bad.push(`${by[i - 1].name} and ${by[i].name}: ${gap.toFixed(1)} m apart`); }
  return bad;
}

const PLAIN = { mach6: KIND.red, typea: KIND.blue, grx: KIND.gold };   // what stone a stand-in is cut from
export function makeCars({ list, shape, put, breathe = async () => {}, note = () => {}, spots = CARS }) {
  if (typeof shape !== 'function' || typeof put !== 'function') throw new TypeError('cars: needs shape(id) and put(name, placed)');
  let gone = false, worker = null, asks = 0; const waits = new Map(), t0 = performance.now(), state = { state: 'making', cars: [], ms: 0 };
  const cut = (car, how) => new Promise((res, rej) => {
    if (!worker) { worker = new Worker(new URL('./cars_worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const w = waits.get(e.data.id); if (!w) return; waits.delete(e.data.id); if (e.data.ok) w.res(e.data); else w.rej(new Error(e.data.message)); };
      worker.onerror = (e) => { const err = new Error(`the cutter did not run: ${(e && e.message) || 'no message'}`); for (const w of waits.values()) w.rej(err); waits.clear(); }; }
    const id = ++asks; waits.set(id, { res, rej }); worker.postMessage({ id, shape: car, how }, car.groups.flatMap((g) => [g.positions.buffer, g.normals.buffer, g.indices.buffer]));
  });
  const done = (async () => {
    const found = findCars(Array.isArray(list) ? list : []); for (const line of found.log) console.info(`the Ring's cars: ${line}`);
    for (const spot of spots) { if (gone) return state;
      const hit = found[spot.name], t = performance.now(); let car = null, why = hit ? null : 'not installed';
      if (hit) try { const s = await shape(hit.id); await breathe(); if (gone) return state; car = await cut(s, { key: spot.name, kinds: KIND, tris: MOST.near, far: MOST.far }); } catch (e) { why = (e && e.message) || String(e); console.error(`the Ring's ${spot.name} is the plain car: ${why}`); }
      if (gone) return state; const real = !!car; if (!car) car = plainCar(PLAIN[spot.name]);
      await breathe(); const placed = placeCar(spot, car); await breathe(); if (gone) return state; await put(spot.name, placed);
      state.cars.push({ name: spot.name, real, tris: placed.near.index.length / 3, far: placed.far.index.length / 3, ms: Math.round(performance.now() - t), info: car.info || null, room: placed.room, why }); state.ms = Math.round(performance.now() - t0); note({ ...state, cars: [...state.cars] }); }
    state.state = 'done'; state.ms = Math.round(performance.now() - t0); note({ ...state, cars: [...state.cars] }); if (worker) { worker.terminate(); worker = null; }
    return state;
  })();
  return { done, dispose: () => { gone = true; if (worker) { worker.terminate(); worker = null; } } };
}
