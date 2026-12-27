// app/home/world/areas/old_planes/index.js: THE YARD OF OLD AIRCRAFT, where the narrow way opens toward the airfield: what flew there once, parked in two rows and picked over for parts. One man
// stayed: he cut a hauler's body open to the sun, and lives in it (home.js). Own metres: the road runs along z = 60 to 68, and who comes from the hub comes from +x (../plan.js BESIDE).
import { raise, put, fence, sees, mark, under, rnd } from '../../props/index.js';
import { apron } from '../dishes/dish.js';
import { tuft } from '../../props/dry.js';
import { hauler, dart, radial, prop, body, slab } from './plane.js';
import { home } from './home.js';

const TAU = Math.PI * 2, PI = Math.PI;
const BIG = [{ x: -92, engines: [1, 1], cover: true, number: '21' }, { x: -60, paint: 'old sky', band: 'cream', engines: [0, 1], number: '14' }, { x: -28, engines: [0, 0], band: 'coral', number: '9', wing: 0.42 }, { x: 5, paint: 'old cream', band: 'teal', engines: [1, 0], cover: true, number: '30' }];
const SMALL = [{ number: '7', stripe: 'red' }, { paint: 'zinc', number: '12', stripe: 'mustard', cover: true }, { paint: 'old mustard', number: '3', stripe: 'brown', nose: false }, { number: '18', stripe: 'teal', cover: true }, { paint: 'old coral', number: '5', stripe: 'cream', fin: false }, { paint: 'zinc', number: '26', stripe: 'sky' }, { paint: 'old teal', number: '11', stripe: 'cream', cover: true }];
const HOME = [54, 10], STOP = [58, 49, 25, 10.5], SOCK = [92, 32];

const stand = (w, x, z, turn, wide, long, fn) => { const G = sees(w, x, z, { wide, long, turn }); w.at(x, G.y, z, { ry: turn, rx: G.rx, rz: G.rz }, fn); };
// an engine off its aircraft, on a frame with four feet
function onStand(w, x, z, turn) { (w.stood ||= []).push({ x, z, r: 1.4 }); stand(w, x, z, turn, 1.4, 1.4, () => { for (const a of [-1, 1]) { w.tube('old mustard', [[a * 0.6, 0.06, -0.8], [a * 0.6, 0.06, 0.7]], 0.05, 5); for (const b of [-0.7, 0.55]) w.tube('old mustard', [[a * 0.6, 0.06, b], [a * 0.4, 1.0, -0.25]], 0.045, 5); } w.tube('old mustard', [[-0.6, 0.06, -0.7], [0.6, 0.06, -0.7]], 0.045, 5); w.at(0, 1.28, 0, 0, () => radial(w)); }); }
function jet(w, x, z, turn) { (w.stood ||= []).push({ x, z, r: 2 }); stand(w, x, z, turn, 1.2, 3, () => { for (const b of [-1, 0.9]) { w.box('timber', 1.5, 0.2, 0.25, 0, 0, b); for (const a of [-1, 1]) w.box('timber', 0.2, 0.3, 0.25, a * 0.5, 0.2, b); } w.at(0, 0.86, 0, 0, () => { body(w, 'zinc', [[-2, 0.36, 0.36, 0], [-0.9, 0.5, 0.5, 0], [0.7, 0.48, 0.48, 0], [1.7, 0.42, 0.42, 0]], { n: 18 }); body(w, 'rusted', [[-2.6, 0.3, 0.3, 0], [-1.98, 0.37, 0.37, 0]], { n: 18 }); w.cyl('black', 0.4, 0.4, 0.04, 0, 0, 1.7, { axis: 'z', seg: 16 }); w.cyl('chrome', 0.12, 0.02, 0.3, 0, 0, 1.82, { axis: 'z', seg: 12 }); w.cyl('black', 0.29, 0.29, 0.04, 0, 0, -2.6, { axis: 'z', seg: 14 }); w.fine(() => { for (const z1 of [-0.9, 0, 0.7]) w.ring('rusted', 0.5, 0.025, 0, 0, z1, { seg: 20 }); for (let i = 0; i < 7; i++) w.tube(i % 2 ? 'chrome' : 'rusted', [[0.5 * Math.cos(i), 0.5 * Math.sin(i), -1], [0.52 * Math.cos(i + 0.3), 0.52 * Math.sin(i + 0.3), 0.8]], 0.022, 4); }); }); }); }
// the wind sock: five rings, red and white, half full of wind
function sock(w, x, z) { const y = w.ground(x, z); (w.stood ||= []).push({ x, z, r: 0.8 }); w.at(x, y, z, 0.9, () => { w.cyl('concrete', 0.5, 0.45, 0.5, 0, -0.3, 0, { seg: 12 }); w.cyl('white', 0.09, 0.06, 8.2, 0, 0, 0, { seg: 10 }); w.ring('zinc', 0.52, 0.03, 0, 7.8, 0.6, { seg: 18 }); w.tube('zinc', [[0, 7.8, 0], [0, 7.8, 0.6]], 0.03, 5); w.tube('zinc', [[-0.52, 7.8, 0.6], [0.52, 7.8, 0.6]], 0.015, 4); let a = [0.6, 0.52, 7.8]; for (let i = 0; i < 5; i++) { const b = [a[0] + 0.72, a[1] - 0.055, a[2] - 0.1 - 0.13 * i]; for (const inner of [false, true]) body(w, i % 2 ? 'white' : 'orange', [[a[0], a[1], a[1], a[2]], [b[0], b[1], b[1], b[2]]], { n: 14, inner }); a = b; } }); }

export function make(w, ground) {
  for (const { x, ...o } of BIG) { (w.stood ||= []).push({ x, z: -14, r: 11 }); stand(w, x, -14, 0.06 * Math.sin(x), 3.7, 7, () => hauler(w, o)); }
  SMALL.forEach((o, i) => { const x = -100 + i * 14.2, z = 22 + 0.6 * Math.sin(i * 5), turn = 0.38; w.stood.push({ x, z, r: 5.5 }); stand(w, x, z, turn, 3, 4.3, () => dart(w, o)); });
  // what came off them: a wing on trestles, a wing on the sand, propellers against a drum, engines on their frames
  const q = [-28, 6]; stand(w, 22, 4, 0.2, 3, 8, () => { for (const z of [-3, 1.6]) { w.box('timber', 2.6, 0.12, 0.14, -0.8, 0.9, z); for (const x of [-1.9, 0.3]) for (const b of [-0.3, 0.3]) w.tube('timber', [[x, 0, z + b], [x, 0.95, z]], 0.045, 5); } w.at(0, 1.2, 0, { ry: PI / 2 }, () => slab(w, 'zinc', { at: [-4.5, 0, 0.6], chord: 2.9, thick: 0.45 }, { at: [3.6, 0, 0.1], chord: 2.1, thick: 0.25 })); });
  onStand(w, 27, 25, 0.5); onStand(w, 31, 27, 0.3); onStand(w, 35.2, 27.6, -0.2); jet(w, 24, 31.5, 1.2); for (const [x, z, t] of [[33.5, 32, 0.4], [36, 33, -0.3]]) { put(w, 'barrel', x, z, 0, { paint: 'brown' }); stand(w, x + 0.2, z + 0.55, t, 1, 1, () => w.at(0, 1.05, 0, { rx: -0.25 }, () => prop(w, 1.7, t * 2))); }
  put(w, 'crate', 29, 22.4, 0.4, { open: true }); put(w, 'crate', 30.2, 22.0, 1.1); put(w, 'pallet', 38.5, 28.5, 0.2); put(w, 'tyres', q[0] + 6, q[1] + 2); put(w, 'tyres', q[0] + 6.9, q[1] + 2.4, 0, { n: 3 }); put(w, 'tyre', q[0] + 7.4, q[1] + 1.2); put(w, 'barrel', q[0] + 4.6, q[1] + 2.6, 0, { paint: 'mustard', lying: true }); put(w, 'ladder', q[0] - 4.4, q[1] - 13, PI, { high: 4.4, lean: 0.22 });
  put(w, 'car', 37, 12, 2.5, { kind: 'pickup', paint: 'mustard' });

  // the ground: oil under every engine that is or was, the dark of a belly, grass at the wheels and along the fence
  { const q = rnd(12); for (const { x } of BIG) { under(w, x, -13, 0, 4.4, 9, 0.5); for (const k of [-4.7, 4.7]) mark(w, 'oil', x + k, -9.5 + q(), 1.6 + q(), q() * 6.28, 0.7); for (const [a, b] of [[-1.9, -13.4], [2, -12.6], [0.4, -6.6]]) tuft(w, x + a + q() - 0.5, b + q() - 0.5, 0.8 + 0.6 * q(), q() * 6.28); } for (let i = 0; i < 7; i++) { const x = -100 + i * 14.2; under(w, x, 22, 0.38, 1.6, 7, 0.45); mark(w, q() < 0.5 ? 'oil' : 'drips', x - 1.6, 17.6, 1.3 + q(), q() * 6.28, 0.6); tuft(w, x + 1.6, 20.6, 0.9, q() * 6.28); }
    for (const [x, z, n] of [[27, 25.6, 2.2], [31.2, 27.4, 1.8], [24.4, 32, 2.4], [37, 13.6, 1.8]]) mark(w, 'oil', x, z, n, q() * 6.28, 0.85); for (let i = 0; i < 26; i++) tuft(w, -106 + i * 5 + 2 * q(), 40.5 + q(), 0.7 + 0.8 * q(), q() * 6.28); }
  const h = home(w, ...HOME); sock(w, ...SOCK); const [sx, sz, sw, sd] = STOP; apron(w, 'gravel', sx, sz, sw, sd);
  put(w, 'sign', 88, 47, 0.95, { w: 3.6, h: 1.6, text: ['ALL FLIGHTS', 'CANCELLED'], ink: 'red', paint: 'cream' }); put(w, 'sign', 31, 38, 0.2, { w: 2.2, h: 0.9, foot: 0.6, text: 'PARTS', ink: 'brown', paint: 'mustard' });
  fence(w, [[-108, 40], [-60, 41], [-10, 41], [22, 40]], { gone: 0.14, seed: 9 });
  return { lamps: h.lamps, paved: [{ x: sx, z: sz, w: sw * 1.86, d: sd * 1.86 }], feet: [{ x: sx, z: sz, w: sw * 2 + 2, d: sd * 2 + 2 }, { x: HOME[0], z: HOME[1] + 2, w: 24, d: 16 }] };
}
export const build = (ctx, place, kit) => raise(ctx, place, kit, make, { name: 'old_planes', radius: 112, size: 1024 });
