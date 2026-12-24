// app/home/world/areas/lines/poles.js: THE WOODEN POLES that take power the last way: from the yard by the town to the town itself, to the stops along the ring, and to the road lamps they pass.
// Where they stand is poles_laid.js, set out by tools/hub-poles.cjs. No wire ends in the air: a run ends on a pole with a transformer on it and a cable down into the ground, held back by a stay;
// and every TAP-th pole on the way has a transformer for the lamps beside it.
//
//   standing(runs, land)    -> { poles: { pole, tap, end: [{ x, y, z, yaw }] }, spans: [{ a, b, d, sag }] }   for kit.many and wires.js
//   shapes(Works)           -> { pole, tap, end, and each with _far }: lists of [surface, geometry]
import { hooks, hang } from './wires.js';

export const HIGH = 9.8, WIRES = [[-0.95, 9.62], [0, 10.02], [0.95, 9.62]], SAG = 0.016, TAP = 6;   // m: the pole's top; where its wires sit; sag for each metre of span
export const OVER = { road: 6.8, land: 5.6 };   // m the wires keep, at the least
export const hung = (a, b, n) => hang(a, b, SAG, n);
const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);

export function standing(runs, land) {
  const poles = { pole: [], tap: [], end: [] }, spans = [], stood = new Set();
  for (const p of Object.values(runs)) { const at = p.map(([x, z], i) => { const last = i === p.length - 1, a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)]; let yaw = yawTo(a, b); return { x, z, y: land.at(x, z), yaw, last, key: `${x},${z}` }; });
    at.forEach((q, i) => { if (!stood.has(q.key)) { stood.add(q.key); poles[q.last ? 'end' : i % TAP === TAP - 1 ? 'tap' : 'pole'].push({ x: q.x, y: q.y, z: q.z, yaw: q.yaw }); }   // where a run leaves another the pole is there already
      if (!i) return; const a = hooks(at[i - 1], WIRES), b = hooks(q, WIRES); a.forEach((s, k) => spans.push({ a: s, b: b[k], d: 0.022, sag: SAG })); }); }
  return { poles, spans };
}

// ---- the pole, one master; what a tap and an end carry besides. +z is the way the wires run on
export function shapes(Works) {
  const make = (kind, far) => { const w = new Works(), seg = far ? 5 : 9, tube = (s, p, r, n) => w.tube(s, p, r, far ? 3 : n); if (far) { const put = w.put.bind(w); w.put = (s, ...a) => put('timber', ...a); }   // from afar one surface, so one draw
    w.cyl('timber', 0.17, 0.115, HIGH + 1.2, 0, -1.2, 0, { seg }); w.box('timber', 2.2, 0.12, 0.1, 0, 9.3, 0.13);
    if (!far) { for (const s of [-1, 1]) tube('steel', [[s * 0.62, 9.34, 0.16], [0, 8.72, 0.15]], 0.016, 4); for (const [x, y] of WIRES) { w.cyl('insulator', 0.045, 0.075, 0.1, x, y - 0.2, x ? 0.13 : 0, { seg: 9 }); w.cyl('insulator', 0.05, 0.03, 0.09, x, y - 0.1, x ? 0.13 : 0, { seg: 9 }); } for (let i = 0; i < 9; i++) w.box('steel', 0.3, 0.02, 0.02, (i % 2 ? 1 : -1) * 0.16, 3 + i * 0.62, 0); w.box('yellow', 0.02, 0.26, 0.2, 0.17, 1.8, 0); }
    if (kind !== 'pole') { w.cyl('steel', 0.3, 0.3, 0.86, -0.02, 7.0, 0.5, { seg: far ? 7 : 16 }); if (!far) { w.cyl('steel', 0.315, 0.27, 0.07, -0.02, 7.86, 0.5, { seg: 16 }); for (const k of [-0.12, 0.12]) { w.cyl('insulator', 0.05, 0.035, 0.26, k, 7.92, 0.5, { seg: 8 }); tube('dark', [[k, 8.18, 0.5], [k * 4, 8.75, 0.32], [k * 7.9, 9.5, 0.13]], 0.012, 4); } for (const y of [7.15, 7.65]) w.box('steel', 0.2, 0.06, 0.36, 0, y, 0.22); }
      // what goes on from here goes down the pole and under the ground
      tube('dark', [[0.27, 7.3, 0.42], [0.2, 6.5, 0.1], [0.19, 2.9, 0.02]], 0.03, 5); w.cyl('steel', 0.055, 0.055, 3.4, 0.19, -0.4, 0.02, { seg: far ? 4 : 8 }); if (!far) w.box('boxpaint', 0.34, 0.5, 0.2, 0, 1.15, 0.24); }
    if (kind === 'end') { tube('steel', [[0, 9.1, 0.1], [0, 0, 4.6]], far ? 0.03 : 0.014, 4); if (!far) tube('yellow', [[0, 2.2, 3.55], [0, 0.3, 4.45]], 0.035, 6); w.box('concrete', 0.5, 0.35, 0.5, 0, -0.15, 4.6); }
    return [...w.of]; };
  return Object.fromEntries(['pole', 'tap', 'end'].flatMap((k) => [[k, make(k, false)], [`${k}_far`, make(k, true)]]));
}
