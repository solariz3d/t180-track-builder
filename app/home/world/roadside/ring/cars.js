// app/home/world/roadside/ring/cars.js: THE THREE CARS IN THE LOOP, in marble at over twice life size (loop.js CARS): seen from the drive, one comes down on the left, one
// hangs at the top, one climbs on the right. All four tyres of each touch the loop's road and nothing else holds it. They are the player's own installed cars, read where the
// bays read them and cut for stone off the page's thread (cars_cut.js in cars_worker.js); nothing of a car is written anywhere, and each is cut again at every opening. A car
// that is not installed, or that cannot be cut, is our plain one (cars_plain.js). A place is empty until its car is cut, so no car is ever seen to change into another.
//
//   placeCar(spot, car) -> { near, far, rigid, sit, road, room }
//     spot    one of loop.js CARS: { name, angle, scale, nose }. car: what cutCar or plainCar gives
//     near, far   the loop's own kind of arrays, in the world's metres. They are one shape: a car is whole from any distance, and there is no place where it changes
//     rigid   the same points before the ends were laid along the road: the car only turned, scaled and moved
//     sit     m from the loop's middle to the plane its tyres stand on
//     road    the road as the car has it, in its own metres at life size: { r, y, z } its radius and its middle, over the tyres' plane and along the car; soft, ease: SOFT and EASE. The game's script lays a car by them too (src/export/look/hallcars.js)
//     room    { name, reach, far, side, lowest, from, to, tyres }: its furthest point from the loop's middle and which end that is, its widest from the road's middle,
//             its lowest over the drive, the angles it spans at the loop's middle, the air under each tyre. All metres and radians
//   carFaults(rooms) -> [what is wrong]      every tyre on the road, nothing through it, inside the kerbs, apart from the next, high over the drive
//   makeCars({ list, shape, put, breathe, note }) -> { done, dispose }
//     list    the hub's cars, { id, name }. shape(id) -> Promise of a car's shape (world.js W.carShape). put(name, placed) -> Promise: the loop takes it (loop.js setCar)
//     note    told as each car stands: { state: 'making' | 'done', cars: [{ name, real, tris, ms, info, room, why }], ms }
//
// A CAR IS STRAIGHT AND THE ROAD IS ROUND: with its tyres on it, nose and tail would stand up to a metre in the stone. What comes nearer the road than SOFT beyond the axles is
// laid along it, the further through the flatter, and keeps its order: the lines seen from inside the loop stay, and no two faces fall into one.
import { RING, LEVEL, KIND, frameOf } from './marble.js';
import { PLAN } from './pools.js';
import { CARS } from './loop.js';
import { findCars } from './cars_find.js';
import { plainCar } from './cars_plain.js';

export const MOST = 11000;   // triangles a car
const FOOT = { long: 0.5, wide: 0.25, high: 0.5 }, SOFT = 0.3, EASE = 1;   // where a tyre's points are looked for round its place, m at life size; m from the road where the laying begins, and m past the axle over which it comes in
const UV = [1.2, 0], KERB = 1, APART = 2, OVER = 8.5, AIR = 0.03;   // the middle of one block of the stone, so no joint crosses a car (marble.js); m a car keeps from the kerbs, from the next car, and over the drive; the most air under a tyre

// where the loop's middle is, seen from the car: [up from the tyres' plane, along the car], so that the lowest tyre of each axle just touches the road
function middleOf(feet, r = RING.r) {
  const [front, rear] = [1, -1].map((s) => feet.filter((f) => f.end === s).flatMap((f) => f.points)), most = (points, y, z) => points.reduce((m, p) => Math.max(m, Math.hypot(y - p[0], z - p[1])), 0);
  let y = r * 0.98, z = 0; const mid = (points) => points.reduce((s, p) => s + p[1], 0) / points.length, base = mid(front) - mid(rear);
  for (let i = 0; i < 60; i++) { const f = most(front, y, z) - r, b = most(rear, y, z) - r; y -= (f + b) / 2; z += (f - b) / 2 * r / base; if (Math.abs(f) + Math.abs(b) < 1e-7) return [y, z]; }
  throw new Error('cars: no place in the loop where both axles touch the road');
}

export function placeCar(spot, car, { frame = frameOf() } = {}) {
  if (!spot || !Number.isFinite(spot.angle) || !(spot.scale > 0)) throw new TypeError('cars: a place in the loop is { name, angle, scale, nose }');
  if (!car || !car.near || !Array.isArray(car.wheels) || car.wheels.length !== 4) throw new TypeError('cars: a cut car is { near, wheels }');
  const A = car.near, k = spot.scale, a = spot.angle, way = spot.nose === -1 ? -1 : 1, P = A.position, n = P.length / 3, ends = car.wheels.reduce((s, w) => s + w[1], 0) / 4;
  const feet = car.wheels.map(([wx, wz]) => { const points = []; for (let i = 0; i < n; i++) if (Math.abs(P[3 * i] - wx) < FOOT.wide && Math.abs(P[3 * i + 2] - wz) < FOOT.long && P[3 * i + 1] < FOOT.high) points.push([P[3 * i + 1] * k, P[3 * i + 2] * k]); if (!points.length) throw new Error('cars: no tyre where a wheel is said to be'); return { end: wz > ends ? 1 : -1, points }; });
  const [sit, zo] = middleOf(feet), axle = [1, -1].map((s) => { const w = car.wheels.filter((q) => Math.sign(q[1] - ends) === s); return w.reduce((m, q) => m + q[1], 0) / w.length * k; });
  // in the loop's section at the car's angle: a car's point [across, up, along], from the loop's middle [across, out to the road, along the road the way the angle grows]
  const laid = new Float64Array(3 * n), stiff = new Float64Array(3 * n), across = way;   // the car's left lies out along the drive when its nose goes the way the angle grows, else back toward the hub
  for (let i = 0; i < n; i++) { const x = P[3 * i] * k * across, out = sit - P[3 * i + 1] * k, z = P[3 * i + 2] * k, v = (z - zo) * way, r = Math.hypot(out, v), g = RING.r - r, past = Math.max(z - axle[0], axle[1] - z, 0), soft = SOFT * Math.min(1, past / EASE);
    const to = g >= soft ? g : soft > 1e-6 ? soft * Math.exp((g - soft) / soft) : Math.max(0, g), m = (RING.r - to) / r; stiff.set([x, out, v], 3 * i); laid.set([x, out * m, v * m], 3 * i); }
  const ca = Math.cos(a), sa = Math.sin(a), turn = (x, out, v) => frame.place([x, out * sa + v * ca, out * ca - v * sa]), world = (Q) => { const o = new Float32Array(3 * n), [mx, my, mz] = frame.place([PLAN.at, RING.up, 0]); for (let i = 0; i < n; i++) { const [x, y, z] = turn(Q[3 * i], Q[3 * i + 1], Q[3 * i + 2]); o.set([mx + x, my + y, mz + z], 3 * i); } return o; };
  const normal = new Float32Array(3 * n), uv = new Float32Array(2 * n); for (let i = 0; i < n; i++) { normal.set(turn(A.normal[3 * i] * across, -A.normal[3 * i + 1], A.normal[3 * i + 2] * way), 3 * i); uv.set(UV, 2 * i); }
  const near = { position: world(laid), normal, uv, extra: Float32Array.from(A.extra), size: 2, index: Uint32Array.from(A.index) };

  let reach = 0, end = 'nose', side = 0, lowest = Infinity, from = Infinity, to = -Infinity;
  for (let i = 0; i < n; i++) { const out = laid[3 * i + 1], v = laid[3 * i + 2], r = Math.hypot(out, v), t = a + Math.atan2(v, out); if (r > reach) { reach = r; end = P[3 * i + 2] >= 0 ? 'nose' : 'tail'; } side = Math.max(side, Math.abs(laid[3 * i])); lowest = Math.min(lowest, RING.up + r * Math.sin(t) - LEVEL.road); from = Math.min(from, t); to = Math.max(to, t); }
  const tyres = feet.map((f) => RING.r - f.points.reduce((m, [y, z]) => Math.max(m, Math.hypot(sit - y, z - zo)), 0));
  return { near, far: near, rigid: world(stiff), sit, road: { r: RING.r / k, y: sit / k, z: zo / k, soft: SOFT / k, ease: EASE / k }, room: { name: spot.name, reach, far: end, side, lowest, from, to, tyres } };
}

export function carFaults(rooms) {
  const bad = [], by = [...rooms].sort((p, q) => p.from - q.from);
  for (const r of rooms) {
    if (r.reach > RING.r + 1e-3) bad.push(`${r.name}: its ${r.far} is ${(r.reach - RING.r).toFixed(2)} m into the road`);
    if (r.side > RING.half - KERB) bad.push(`${r.name}: ${(RING.half - r.side).toFixed(2)} m from a kerb`);
    if (r.lowest < OVER) bad.push(`${r.name}: ${r.lowest.toFixed(1)} m over the drive`);
    if (r.tyres.length !== 4 || r.tyres.some((h) => !(h < AIR))) bad.push(`${r.name}: air under a tyre, ${Math.max(...r.tyres).toFixed(2)} m`);
  }
  for (let i = 1; i < by.length; i++) { const gap = (by[i].from - by[i - 1].to) * (RING.r - 3); if (gap < APART) bad.push(`${by[i - 1].name} and ${by[i].name}: ${gap.toFixed(1)} m apart`); }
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
      if (hit) try { const s = await shape(hit.id); await breathe(); if (gone) return state; car = await cut(s, { key: spot.name, kinds: KIND, tris: MOST }); } catch (e) { why = (e && e.message) || String(e); console.error(`the Ring's ${spot.name} is the plain car: ${why}`); }
      if (gone) return state; const real = !!car; if (!car) car = plainCar(PLAIN[spot.name]);
      await breathe(); const placed = placeCar(spot, car); await breathe(); if (gone) return state; await put(spot.name, placed);
      state.cars.push({ name: spot.name, real, tris: placed.near.index.length / 3, ms: Math.round(performance.now() - t), info: car.info || null, room: placed.room, why }); state.ms = Math.round(performance.now() - t0); note({ ...state, cars: [...state.cars] }); }
    state.state = 'done'; state.ms = Math.round(performance.now() - t0); note({ ...state, cars: [...state.cars] }); if (worker) { worker.terminate(); worker = null; }
    return state;
  })();
  return { done, dispose: () => { gone = true; if (worker) { worker.terminate(); worker = null; } } };
}
