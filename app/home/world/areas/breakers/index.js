// app/home/world/areas/breakers/index.js: THE BREAKER'S YARD, in the sandy pocket between the straight to the east climb and the climb itself, a minute before the drift track: where the drifters' cars come from, and where they end.
// The straight runs by four metres higher, so one looks down into it: shells stacked in rows, a crane with one more on its magnet over the lane, and past the crane the wash that has been taking the tyres for thirty years.
// Its fence is doors. An old racer stands on a pole by the gate, and the lorry that will not run again has a painting on its box.
// Own +z looks at the straight, own +x is to the right seen from there. One pulls in before the gate (x 0 to 24, z 40 to 58), and can drive in under the hanging car and turn at the lane's end. No ground is cut for it.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { raise, put, heap, sees, rnd, old, word, PROPS } from '../../props/index.js';
import { hulk, pressed, door, engine, dumped, HULKS, BODY, FLAT, DOOR, cabinHigh } from './hulks.js';

PROPS['dumped tyre'] = dumped;   // the kit's heap() finds things by name
const PI = Math.PI, sides = [-1, 1], PAINTS = ['sky', 'coral', 'cream', 'mustard', 'teal', 'rusted'];
export const AT = {
  gate: { x: 14, z: 36, wide: 9 }, crane: { x: -0.5, z: -5, turn: 1.22 }, hook: { x: 15.5, z: 1, y: 7.4 }, lorry: { x: 37, z: 35.5 }, racer: { x: 22.5, z: 39 }, office: { x: 26, z: 26.5 },
  // rows of shells side by side, noses to +z: where the row begins, how many stand in it, the least and most in a stack
  rows: [{ x: 27, z: -15, n: 10, low: 4, high: 7 }, { x: 27, z: 4, n: 10, low: 2, high: 6 }, { x: 34.5, z: 21, n: 5, low: 2, high: 3 }], pitch: 2.25,
  flats: [[4.5, -19, 9], [7.4, -19.4, 11], [10.4, -19, 6]], tyres: { x: -12, z: 15 },
};

// ---- the crane: tracks, a house, a boom of open steel, and a magnet with a car on it ----
function crane(w, ground) { const { x, z } = AT.crane, H = AT.hook, turn = Math.atan2(H.x - x, H.z - z), y = ground(x, z), far = Math.hypot(H.x - x, H.z - z), house = old('teal');
  (w.stood ||= []).push({ x, z, r: 4.5 }); w.at(x, y, z, turn, () => {
    for (const k of sides) { w.side('black', [[-2.6, 0.45], [-2.2, 0], [2.2, 0], [2.6, 0.45], [2.3, 1.02], [-2.3, 1.02]], 0.75, k * 1.55, 0, 0, { ry: -PI / 2 }); w.fine(() => { for (let i = 0; i < 6; i++) w.cyl('rusted', 0.26, 0.26, 0.8, k * 1.55, 0.36, -1.9 + i * 0.76, { axis: 'x', seg: 10 }); for (let i = 0; i < 12; i++) w.box('rusted', 0.8, 0.05, 0.1, k * 1.55, 1.01, -2.2 + i * 0.4); }); }
    w.box('rusted', 2.5, 0.5, 2.6, 0, 0.55, 0); w.cyl('black', 1.05, 1.05, 0.25, 0, 1.05, 0, { seg: 16 }); w.box('rusted', 3.0, 0.22, 5.4, 0, 1.3, -0.9); w.box(house, 2.0, 1.9, 3.6, -0.45, 1.5, -1.5); w.box('rusted', 3.0, 1.5, 0.8, 0, 1.5, -3.6);
    w.box(house, 1.05, 1.95, 1.7, 1.0, 1.5, 0.75); w.box('glasspane', 0.9, 0.85, 0.03, 1.0, 2.35, 1.61); w.box('glasspane', 0.03, 0.8, 1.2, 1.54, 2.4, 0.8); w.fine(() => { for (let i = 0; i < 6; i++) w.box('black', 0.02, 1.1, 0.12, -1.46, 1.9, -2.9 + i * 0.35); w.cyl('rusted', 0.09, 0.09, 1.0, -0.9, 3.4, -2.6, { seg: 7 }); for (const q of [-0.4, 0.4]) w.box('rusted', 0.05, 1.6, 0.05, 1.62, 0.4, 0.1 + q); });
    // the boom, from its foot to the head: four chords that draw together, and the lacing between them
    const foot = [0, 1.7, 0.9], head = [0, 19, far], at = (t, a, b) => { const s = 0.62 * Math.min(1, 0.35 + 6 * t, 0.3 + 3.2 * (1 - t)); return [a * s, foot[1] + (head[1] - foot[1]) * t + b * s * 0.6, foot[2] + (head[2] - foot[2]) * t - b * s * 0.75]; }, N = 14, stops = Array.from({ length: N + 1 }, (_, i) => i / N);
    w.fine(() => { const four = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [a, b] of four) w.tube(house, stops.map((t) => at(t, a, b)), 0.08, 5); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const p = four[k], q = four[(k + 1) % 4]; w.tube(house, [at(stops[i], ...(i % 2 ? p : q)), at(stops[i + 1], ...(i % 2 ? q : p))], 0.036, 4); } });
    w.afar(() => { for (const a of [-1, 1]) w.tube('teal', [at(0, a, 0), at(0.5, a, 0), at(1, a, 0)], 0.16, 4); });
    const mast = [0, 6.6, -2.6]; for (const k of sides) { w.tube('rusted', [[k * 0.8, 1.5, -0.3], mast], 0.08, 5); w.tube('rusted', [[k * 0.8, 1.5, -3.6], mast], 0.08, 5); } w.fine(() => { for (const k of [-0.14, 0.14]) w.tube('black', [[k, 6.6, -2.6], [k, head[1] - 0.3, head[2] - 0.2]], 0.022, 4); });
    for (const k of sides) w.cyl('rusted', 0.42, 0.42, 0.08, k * 0.16, head[1], head[2] + 0.1, { axis: 'x', seg: 14 }); w.box(house, 0.5, 0.3, 0.5, 0, head[1] - 0.6, head[2] - 0.4);
    // the lamp at the head looks down on what hangs there
    w.cyl(house, 0.42, 0.1, 0.34, 0, head[1] - 1.25, head[2] - 0.55, { seg: 12 }); w.cyl('ceiling', 0.36, 0.36, 0.04, 0, head[1] - 1.28, head[2] - 0.55, { seg: 12 }); });
  // rope, magnet, and the one that is on its way
  const top = y + 19, low = ground(H.x, H.z) + H.y; w.at(H.x, 0, H.z, 0.5, () => { for (const k of [-0.12, 0.12]) w.tube('black', [[k, top - 0.3, 0], [k, low + 3.0, 0]], 0.028, 4); w.box('rusted', 0.5, 0.5, 0.3, 0, low + 2.6, 0); w.fine(() => { for (let i = 0; i < 3; i++) { const a = i * 2.1; w.tube('rusted', [[0, low + 2.6, 0], [0.62 * Math.cos(a), low + 1.95, 0.62 * Math.sin(a)]], 0.03, 4); } }); w.cyl('black', 0.86, 0.8, 0.3, 0, low + 1.54, 0, { seg: 18 }); w.cyl('rusted', 0.5, 0.42, 0.14, 0, low + 1.92, 0, { seg: 12 });
    w.at(0, low, 0, { rz: 0.05, rx: 0.07 }, () => { const loose = Object.create(w, { ground: { value: null }, stood: { value: [], writable: true } }); put(loose, 'car', 0, 0, 0, { y: 0.14, kind: 'saloon', paint: 'coral', wheels: false, seed: 5 }); }); }); }

// ---- the shells, in stacks: each leans a little its own way, only the top one has all its roof ----
function stacks(w, ground) { const r = rnd(805); let last = -1;
  for (const row of AT.rows) for (let i = 0; i < row.n; i++) { const x = row.x + i * AT.pitch + (r() - 0.5) * 0.25, z = row.z + (r() - 0.5) * 0.9, G = sees(w, x, z, { wide: 1.7, long: 4, turn: 0 }), n = row.low + Math.round((row.high - row.low) * (0.5 + 0.5 * Math.sin(i * 1.7 + row.z)) * (0.6 + 0.4 * r())); (w.stood ||= []).push({ x, z, r: 2.6 }); let y = 0;
    w.at(x, G.y - 0.05, z, { rx: G.rx, rz: G.rz }, () => { for (let k = 0; k < n; k++) { let c = Math.floor(r() * PAINTS.length); if (c === last) c = (c + 1) % PAINTS.length; last = c; const kind = HULKS[Math.floor(r() * 3)], top = k === n - 1, stand = top ? 0.75 + 0.25 * r() : 0.3 + 0.35 * r();
      w.at((r() - 0.5) * 0.22, y, (r() - 0.5) * 0.4, { ry: (r() < 0.35 ? PI : 0) + (r() - 0.5) * (top ? 0.2 : 0.09), rz: (r() - 0.5) * 0.05, rx: (r() - 0.5) * 0.03 }, () => hulk(w, kind, PAINTS[c], stand)); y += BODY + cabinHigh(kind) * stand - 0.03; } }); }
  // pressed ones in piles, ready to go
  for (const [x, z, n] of AT.flats) { const G = sees(w, x, z, { wide: 1.8, long: 4 }); w.stood.push({ x, z, r: 2.6 }); w.at(x, G.y, z, { rx: G.rx, rz: G.rz }, () => { for (let k = 0; k < n; k++) w.at((r() - 0.5) * 0.25, k * FLAT, (r() - 0.5) * 0.35, { ry: (r() - 0.5) * 0.12 }, () => pressed(w, PAINTS[(k * 5 + n) % 6], r)); }); } }

// ---- the fence of doors, from the wash to the gate, on to the lorry, and round the right side ----
function doors(w, ground) { const r = rnd(41), run = (pts, gone) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.floor(L / (DOOR + 0.03)), turn = -Math.atan2(d - b, c - a); let was = -1;
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = a + (c - a) * t, z = b + (d - b) * t, y = ground(x, z); if (k % 2 === 0) w.tube('timber', [[x, y - 0.3, z - 0.1], [x + (r() - 0.5) * 0.1, y + 1.3, z - 0.1]], 0.05, 5); if (r() < gone) continue; let q = Math.floor(r() * 6); if (q === was) q = (q + 1) % 6; was = q; w.at(x, y + 0.03 + 0.05 * r(), z, { ry: turn, rz: (r() - 0.5) * 0.1, rx: -0.03 - 0.08 * r() }, () => door(w, PAINTS[q], r)); (w.stood ||= []).push({ x, z, r: 0.8 }); }
    const m = Math.max(1, Math.round(L / 4)); w.afar(() => { for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, x = a + (c - a) * t, z = b + (d - b) * t; w.at(x, ground(x, z), z, turn, () => w.box(old(PAINTS[(k * 5) % 6]), L / m, 0.95, 0.06, 0, 0, 0)); } }); } };
  const { x, z, wide } = AT.gate; run([[x - wide / 2 - 0.6, z], [-3, 35.5]], 0.05); run([[x + wide / 2 + 0.6, z], [31.5, 35.8]], 0.05); run([[42.5, 35], [51, 32], [53, 12], [52.5, -12]], 0.1); }

function gate(w, ground) { const { x, z, wide } = AT.gate, y = (ground(x - 5, z) + ground(x + 5, z)) / 2; w.at(x, y, z, 0, () => { for (const k of sides) { w.cyl('rusted', 0.17, 0.17, 6.6, k * (wide / 2 + 0.2), -0.9, 0, { seg: 9 }); w.fine(() => w.tube('rusted', [[k * (wide / 2 + 0.2), 3.6, 0], [k * (wide / 2 - 1.3), 4.9, 0]], 0.06, 5)); } w.box('rusted', wide + 1.6, 0.16, 0.2, 0, 4.85, -0.02); w.box('rusted', wide + 1.6, 0.12, 0.16, 0, 6.15, -0.02);
    w.box(old('cream'), 8, 1.14, 0.06, 0, 5.01, 0.06); word(w, 'black', 'BREAKERS', 0.74, 0, 5.2, 0.09, 0.15); });
  for (const k of sides) (w.stood ||= []).push({ x: x + k * 4.7, z, r: 0.6 });
  // one of those that raced here once, on a pole for all to see
  const q = AT.racer, g = ground(q.x, q.z); w.stood.push({ x: q.x, z: q.z, r: 0.8 }); w.cyl('rusted', 0.16, 0.13, 6.2, q.x, g - 0.8, q.z, { seg: 9 }); w.at(q.x, g + 5.3, q.z, { ry: -1.15, rx: -0.26 }, () => { const loose = Object.create(w, { ground: { value: null }, stood: { value: [], writable: true } }); w.box('rusted', 0.6, 0.12, 1.4, 0, 0.12, 0); put(loose, 'car', 0, 0, 0, { y: 0, kind: 'racer', paint: 'teal', seed: 3 }); }); }

// ---- the tyres: a slope of them down into the wash, thrown from the yard's edge ----
function tyres(w, ground) { const { x: X, z: Z } = AT.tyres, r = rnd(77), WX = 3.4, WZ = 5.4, high = (x, z) => 1.8 * Math.exp(-(((x - X) / WX) ** 2 + ((z - Z) / WZ) ** 2) / 0.9), list = [], q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 430; i++) { const a = r() * PI * 2, loose = r() < 0.09, d = loose ? 1.5 + 0.7 * r() : 1.45 * Math.sqrt(r()), x = X + Math.cos(a) * d * WX, z = Z + Math.sin(a) * d * WZ; if (x > 3) continue; const on = !loose && r() < 0.14; q.setFromEuler(e.set(on ? 1.2 + r() * 0.5 : (r() - 0.5) * (loose ? 0.1 : 0.9), r() * 6.28, on ? 0 : (r() - 0.5) * (loose ? 0.1 : 0.7), 'YXZ')); list.push({ x, z, y: ground(x, z) + (loose ? 0.08 : high(x, z) + (on ? 0.2 : 0.06) + 0.14 * r()), turn: q.toArray() }); }
  heap(w, 'dumped tyre', list); (w.stood ||= []).push({ x: X, z: Z, r: 9 });
  const N = 16, rings = [0, 0.4, 0.75, 1.1, 1.4], p = [], ix = []; rings.forEach((d, k) => { for (let n = 0; n < N; n++) { const a = n / N * PI * 2, x = X + Math.cos(a) * d * WX, z = Z + Math.sin(a) * d * WZ; p.push(x, ground(x, z) + high(x, z) - 0.16 - 0.03 * k, z); } if (k) for (let n = 0; n < N; n++) { const o = (k - 1) * N, m = (n + 1) % N; ix.push(o + n, o + m, o + N + n, o + m, o + N + m, o + N + n); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); w.put('black', g);   // what lies under the ones one sees; from afar it is all of them
  // and the ones worth something, by the gate
  for (const [x, z, n] of [[5.6, 38.2, 6], [4.8, 38.7, 5], [6.3, 38.9, 4]]) put(w, 'tyres', x, z, 0, { n }); put(w, 'sign', 2.4, 38.4, 0.12, { w: 2.6, h: 1.1, text: ['TYRES', 'FOR DRIFTERS'], ink: 'brown' }); }

async function yard(w, ground, place, rest = () => {}) { for (const put of [crane, stacks, doors, gate, tyres]) { put(w, ground); await rest(); }
  put(w, 'lorry', AT.lorry.x, AT.lorry.z, -PI / 2, { paint: 'teal', picture: 'lorry', wheels: false, seed: 4 });
  // the lorry that still runs, loaded with pressed ones, its nose to the gate
  put(w, 'lorry', 5.5, 16, 0.06, { paint: 'coral', box: false, seed: 11 }); const r = rnd(12), G = sees(w, 5.5, 16, { wide: 2.5, long: 9.6, turn: 0.06 }); w.at(5.5, G.y, 16, { ry: 0.06, rx: G.rx, rz: G.rz }, () => { for (const [z, n] of [[-2.6, 5], [0.0, 0]]) for (let k = 0; k < n; k++) w.at(0, 1.02 + k * FLAT, z + 0.4, { ry: (r() - 0.5) * 0.06 }, () => pressed(w, PAINTS[(k * 3 + 1) % 6], r)); });
  await rest();
  // who runs it: a caravan just inside the gate, a table of parts, engines in a row, one car half apart
  const o = AT.office; put(w, 'caravan', o.x, o.z, -PI / 2, { paint: 'cream', lit: true, awning: false, seed: 2 }); put(w, 'chair', o.x - 1.4, o.z + 2.6, -0.4, { paint: 'coral' }); put(w, 'table', o.x + 0.8, o.z + 3.1, 0.1); put(w, 'barrel', o.x + 3.4, o.z + 1.9, 0, { paint: 'mustard' });
  put(w, 'car', 21.5, 14.5, -0.5, { kind: 'pickup', paint: 'sky', bonnet: 'up', wheels: false, seed: 9 }); for (let i = 0; i < 6; i++) { const x = 23.2 + (i % 2) * 0.12, z = 6.5 - i * 1.35, y = ground(x, z); w.at(x, y, z, PI / 2 + 0.2 * Math.sin(i * 3), () => engine(w)); } w.stood.push({ x: 23.2, z: 3, r: 4 });
  for (const [x, z] of [[21.4, 11.4], [20.4, 17.4]]) put(w, 'tyre', x, z, 0); put(w, 'crate', 24.2, 13.2, 0.4, { open: true }); put(w, 'barrel', 24.4, 11.8, 0, { paint: 'teal', open: true });
  // where to stop: old tyres sunk to half along the edge of the open ground before the gate
  for (let i = 0; i < 6; i++) put(w, 'tyre', 26.2 + 0.5 * Math.sin(i), 41.5 + i * 2.6, 0.3 * i, { standing: true, up: -0.3 });
  const at = (x, up, z) => [x, ground(x, z) + up, z];
  return { lamps: [{ at: at(14.6, 16.6, 0.6), power: 24, reach: 34, colour: [1, 0.86, 0.62] }, { at: at(37, 3.4, 41), power: 1.7, reach: 11, colour: [1, 0.84, 0.6] }, { at: at(o.x - 1, 2.3, o.z + 2.4), power: 0.9, reach: 8 }] }; }

export { yard };
export const build = (ctx, place, kit) => raise(ctx, place, kit, (w, g, p) => yard(w, g, p, ctx.breathe), { name: 'breakers', radius: 62, size: 1024 });
