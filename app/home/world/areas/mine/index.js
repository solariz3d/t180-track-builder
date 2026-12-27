// app/home/world/areas/mine/index.js: THE MINE BY THE ROAD NORTH, which is why the town is there: a frame over a shaft on the slope, a bin that filled the wagons, a narrow line down over a dry wash
// to the dock where lorries took the ore, and on that line the last train, which never got there. Beside it the men's graves on a rise, and the tank the engine drank from, painted since.
// The place faces north (heading 90), so its own metres are the world's, moved. AT is the plan of it; everything stands on the land as it lies. The lamp in the frame is still lit.
import { raise, put, fence, rnd, mark } from '../../props/index.js';
import { tuft } from '../../props/dry.js';
import { lay, within, track, trestle, stop, RAIL } from './line.js';
import { headframe, hoist, bin, gangway, heapOf, BIN, DECK, LAMP } from './pithead.js';
import { engine, wagon, van, cart, LONG } from './train.js';
import { dock, graves, DOCK } from './rise.js';

const PI = Math.PI;
export const AT = {
  pit: { x: 136, z: -123, turn: -PI / 2 },   // the shaft, on a knoll of the slope; the engine house lies behind it (-z), the bin before it, over the line
  line: [[117, -137], [116, -100], [110, -58], [101, -22], [82, 18], [46, 60], [2, 92], [-51, 113], [-111, 119], [-166, 121]],   // from the buffer behind the bin, over the wash twice, to the one past the dock
  start: 6.4, binAt: 14, nose: 146, dockAt: 14, dockSide: -1,   // the line's first height; metres along it: the bin, the engine's front; the dock's middle from the far end, and its side of the line (1: left)
  tank: { x: -111, z: 114.6, turn: -2.2 }, graves: { x: 102, z: 67, turn: -PI / 2 },
};
// a point of a turned frame in the area's metres, and the land in that frame over its own 0
const from = (f, x, z) => { const c = Math.cos(f.turn), s = Math.sin(f.turn); return [f.x + x * c + z * s, f.z - x * s + z * c]; };
const landOf = (g, f, y = g(f.x, f.z)) => (x, z) => g(...from(f, x, z)) - y;
const inside = (w, g, f, fn, y = g(f.x, f.z)) => within(w, f.x, y, f.z, f.turn, () => fn(landOf(g, f, y), y));

export const plan = (g, at = AT) => lay(g, at.line, { start: at.start });
export async function make(w, g, breathe = async () => {}, at = AT) {
  const T = plan(g, at), P = at.pit, feet = [], foot = (f, x, z, r) => { const [a, b] = from(f, x, z); feet.push({ x: a, z: b, r }); }, putIn = (f, name, x, z, t = 0, o = {}) => { const [a, b] = from(f, x, z); put(w, name, a, b, t + f.turn, o); };
  // ---- the line, what carries it, and its two ends ----
  await track(w, g, T, breathe); await trestle(w, g, T, breathe); stop(w, T, 1.6, -1); stop(w, T, T.L - 1.6, 1); for (let i = 0; i < T.p.length; i += 4) feet.push({ x: T.p[i].x, z: T.p[i].z, r: 3.2 });
  // ---- the pit head ----
  let floor = 0; const E = { ...P, ...(([x, z]) => ({ x, z }))(from(P, 0, -23)) }; await inside(w, g, E, async (h, y) => { floor = await hoist(w, h, breathe) + y - g(P.x, P.z); }); await breathe();
  await inside(w, g, P, (h) => headframe(w, h, floor, breathe)); await breathe();
  const b = T.at(at.binAt), F = { x: b.x, z: b.z, turn: b.yaw - PI / 2 }, face = Math.cos(F.turn - P.turn) < 0 ? PI : 0; let top = 0; await inside(w, g, { ...F, turn: F.turn + face }, async (h, y) => { top = await bin(w, h, b.y + RAIL - y, breathe) + y - g(P.x, P.z); }); await breathe();
  await inside(w, g, P, async (h) => { const c = Math.cos(P.turn), s = Math.sin(P.turn), dx = b.x - P.x, dz = b.z - P.z, bx = dx * c - dz * s, bz = dx * s + dz * c; await gangway(w, h, [0, DECK + 0.08, 2.5], [bx, top + 0.1, bz - BIN.d / 2 + 0.2], breathe); await breathe(); await gangway(w, h, [-2.6, DECK + 0.08, -0.4], [-20, DECK - 1.7, -5], breathe); await breathe(); w.at(-17.2, DECK - 1.17, -4.26, { ry: -PI / 2 - 0.26, rx: 0.1 }, () => cart(w, { load: 0.8 })); w.at(-23, 0, -6, 0, () => heapOf(w, (x, z) => h(x - 23, z - 6), 2.9, 3, 24, 2)); });
  for (const [x, z, r] of [[0, 0, 6], [0, -11, 6], [0, -23, 7.5], [-10, -2, 3], [-15, -4, 3], [-23, -6, 19]]) foot(P, x, z, r); feet.push({ x: b.x, z: b.z, r: 5 }); await breathe();
  // what lay about it: props for the workings, a cart on its side, the winding man's truck, his chair in the door
  for (const [n, x, z, t, o] of [['planks', 7.6, -8.5, 0.2, {}], ['planks', 9.0, -7.9, 0.35, { n: 5 }], ['crate', 6.2, -19.4, 0.3, {}], ['crate', 7.2, -18.8, -0.2, { open: true }], ['barrel', -6.6, -20.2, 0, { paint: 'teal' }], ['barrel', -7.3, -19.6, 0, { paint: 'mustard' }], ['barrel', -8.4, -18.9, 1.1, { paint: 'coral', lying: true }], ['chair', 1.0, -18.2, 0.2, { paint: 'green' }], ['car', -9, 31, 0.5, { kind: 'pickup', paint: 'sky' }], ['sheet', -5.2, -13.4, 0.8, {}], ['tins', 2.2, -18.5, 0, {}]]) { putIn(P, n, x, z, t, o); await breathe(); }
  for (const [x, z, t, tip] of [[7.4, 4.2, 0.4, 0], [8.8, 5.2, 0.9, 1.45], [-5.2, 5.6, -0.5, 0]]) { const [a, c] = from(P, x, z); w.at(a, g(a, c) + (tip ? 0.38 : 0), c, { ry: P.turn + t, rz: tip }, () => cart(w, { paint: tip ? 'old teal' : 'rusted' })); foot(P, x, z, 1.2); } await breathe();
  // ---- the last train: its wagons full, its nose to the dock ----
  let s = at.nose - LONG.engine / 2; const onLine = (fn) => { const q = T.at(s); return within(w, q.x, q.y + RAIL, q.z, { ry: q.yaw, rx: q.tilt }, fn); }; await onLine(() => engine(w, breathe)); await breathe(); s -= LONG.engine / 2;
  for (let i = 0; i < 6; i++) { s -= LONG.wagon / 2; await onLine(() => wagon(w, { seed: i + 3, load: [0.9, 0.8, 1, 0.85, 0, 0.7][i], paint: i % 3 === 1 ? 'old teal' : 'rusted', word: String(i + 4) })); s -= LONG.wagon / 2; await breathe(); } s -= LONG.van / 2; await onLine(() => van(w, breathe)); await breathe();
  // ---- the dock ----
  const d = T.at(T.L - at.dockAt), D = { x: d.x, z: d.z, turn: d.yaw + (at.dockSide < 0 ? PI : 0) }; await inside(w, g, D, async (h, y) => { const Y = await dock(w, h, d.y + RAIL - y, breathe); await breathe(); const on = (n, x, z, t, o = {}) => put(w, n, x, z, t, { y: Y - 0.02, ...o }); on('crate', 2.2, -6.6, 0.1); on('crate', 3.3, -6.7, -0.15); on('crate', 2.7, -6.6, 0.3, { up: 0.7 }); on('barrel', 4.1, -4.9, 0, { paint: 'teal' }); on('chair', 3.6, -1.6, 1.2, { paint: 'coral' }); w.at(3.1, Y, 5.4, 0.25, () => cart(w, { load: 0 })); });
  for (const z of [-7, -3, 1, 5, 9, 13]) foot(D, (DOCK.x0 + DOCK.x1) / 2, z, 3.4); putIn(D, 'lorry', 8.6, -2.5, PI, { paint: 'mustard', box: false }); await breathe();
  // ---- what is on the ground: oil under the engine and where the carts were filled, grass at the foot of all that stands in the wind's way ----
  { const q = rnd(31), e = T.at(at.nose - LONG.engine / 2), tufts = (f, list, s = 1) => { for (const [x, z] of list) { const [a, c] = from(f, x + (q() - 0.5) * 0.7, z + (q() - 0.5) * 0.7); tuft(w, a, c, s * (0.8 + 0.8 * q()), q() * 6.28); } }; for (const [f, x, z, n] of [[F, -1.5, 0, 2.6], [F, 1.5, 0.4, 2.2], [P, -9, 31, 1.8], [D, 8.4, -4.5, 2.2], [D, 8.9, 1.6, 1.4]]) { const [a, c] = from(f, x, z); mark(w, 'oil', a, c, n, q() * 6.28, 0.6 + 0.3 * q()); } if (T.at(at.nose).h < 1) mark(w, 'oil', e.x + Math.cos(e.yaw) * 1.4, e.z - Math.sin(e.yaw) * 1.4, 1.6, 1, 0.5);
    tufts(P, [[-3.6, -1.6], [-3.6, 2.2], [3.7, 2.6], [3.8, -2.2], [-3.6, -10.4], [3.9, -11.9], [7, -9.6], [9.9, -8.6], [6.4, -20.6], [-6, -21.2], [7.1, 5.1], [9.6, 5.6], [-5.9, 5.1]]); tufts(F, [[-3.2, -2.1], [0.4, 2.2], [3.2, 2.3], [2.8, -2.2], [-0.3, -2.3]]); tufts(D, [[1.1, -8.8], [1.0, -4], [1.2, 1.4], [5.3, -7], [5.4, -1.2], [5.2, 4.1], [5.3, 8.9], [3, 13.2], [1.4, 8.8], [7.5, -6.2]]); tufts(at.tank, [[-1.8, -1.6], [1.7, 1.9], [2.0, -1.7], [-1.6, 1.8]], 1.2); tufts(at.graves, [[-8.2, -6.2], [-4, -6.5], [1, -6.3], [8.3, -2], [8.2, 4.5], [-8.3, 1.3], [-1.7, 6.6], [1.8, 6.5]]);
    for (let u = 8; u < T.L - 4; u += 5 + 6 * q()) { const v = T.at(u), o = (q() < 0.5 ? -1 : 1) * (1.5 + Math.max(0, v.h) * 1.1 + q()); if (v.h < 2.4) tuft(w, v.x + Math.cos(v.yaw) * o, v.z - Math.sin(v.yaw) * o, 0.7 + 0.8 * q(), q() * 6.28); } } await breathe();
  // ---- the tank, and what else is out there ----
  put(w, 'tank', at.tank.x, at.tank.z, at.tank.turn, { picture: 'tank' }); await breathe(); putIn(at.tank, 'ladder', 3.6, 2.6, 0.4, { lean: 1.45 });
  let yard = null; await inside(w, g, at.graves, async (h) => { yard = await graves(w, h, breathe); }); await breathe(); fence(w, yard.fence.map(([x, z]) => from(at.graves, x, z)), { kind: 'rail', high: 1.05, gone: 0.1, seed: 5 }); { const [x, z, t] = yard.chair; putIn(at.graves, 'chair', x, z, t, { paint: 'sky' }); } foot(at.graves, 0, 0, 10.5);
  const lampAt = (() => { const [x, z] = from(P, LAMP[0], LAMP[2]); return [x, g(P.x, P.z) + LAMP[1], z]; })(), low = from(P, 2.9, -17.2), paint = from(at.tank, 0, 6.6);
  return { feet, line: T, lamps: [{ at: lampAt, power: 5, reach: 26, colour: [1, 0.74, 0.44] }, { at: [low[0], g(...low) + 2.2, low[1]], power: 1.6, reach: 8, colour: [1, 0.7, 0.38] }, { at: [paint[0], g(...paint) + 7, paint[1]], power: 1.7, reach: 9, colour: [1, 0.78, 0.5] }] };
}
export const build = (ctx, place, kit) => raise(ctx, place, kit, (w, g, p, rest) => make(w, g, rest), { name: 'mine', radius: place.footprint.r, size: 2048, step: 3 });
