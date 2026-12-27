// app/home/world/areas/breakers/hulks.js: WHAT A BREAKER HAS LEFT OF A CAR: the bare shell, the shell pressed flat, a door, a worn tyre, an engine. Nose to +z, foot at 0; they stand by the hundred.
// Shell, pressed one and door are the saloon of ../../props/cars.js itself, cut and crushed (tools/blender/props_cars/cars.py), and wear its sheet.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { old } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { SET } from '../../props/cars.js';

const PI = Math.PI;
// how a stack counts: a body BODY high, and over it as much of the cabin as still stands of cabinHigh(). The kinds are how the wreck came in: nose or tail knocked short, or whole; and which of the two rusts it has
const KINDS = { whole: [1, 1, 1, ''], short: [1, 1, 0.965, '_b'], wide: [1.02, 0.98, 1.01, '_b'] };
export const HULKS = Object.keys(KINDS), WIDE = 1.78, BODY = 0.72;
export const cabinHigh = () => 0.5;
// from the road, two boxes: there are a hundred of them
const boxes = (w, s, cabin) => w.afar(() => { w.box(s, 1.7, BODY - 0.12, 4.3, 0, 0.08, 0); w.box(s, 1.5, cabin, 2.2, 0, BODY, -0.35); });
// up: how much of the cabin still stands, 1 the whole of it. Under two thirds it is the shell whose roof has been sat on
export function hulk(w, kind, paint, up = 1) { const [a, b, c, rust] = KINDS[kind], low = up < 0.67, whole = low ? 0.915 : 1.215, high = BODY + cabinHigh() * up; const s = old(paint); w.fine(() => stand(w, SET, `shell${rust}${low ? '_low' : ''}`, { paint: s, size: [a, high / whole * (0.99 + 0.01 * b), c] })); boxes(w, s, cabinHigh() * up); return w; }

export const FLAT = 0.34;
export function pressed(w, paint, r) { const long = 0.93 + 0.07 * r(), back = r() < 0.5; const wide = 0.96 + 0.05 * r(); w.fine(() => stand(w, SET, r() < 0.5 ? 'pressed' : 'pressed_b', { paint: old(paint), turn: back ? PI : 0, size: [wide, 1, long] })); w.afar(() => w.box(old(paint), 1.8, FLAT, 4.2, 0, 0, 0)); return w; }

// a door on end, its outer face to +z, as wide as it is
export const DOOR = 1.04;
// it leans on its post, its foot out before it
export function door(w, paint, r) { w.fine(() => stand(w, SET, r() < 0.5 ? 'saloon_door' : 'saloon_door_b', { paint: old(paint), x: 0.274, y: -0.40, z: -0.56, turn: -PI / 2, size: [1, 1, 0.88 + 0.05 * r()] })); return w; }

export function engine(w) { w.fine(() => { w.box('rusted', 0.5, 0.42, 0.66, 0, 0.1, 0); w.box('zinc', 0.3, 0.14, 0.6, 0, 0.52, 0); w.cyl('black', 0.15, 0.15, 0.05, 0, 0.3, 0.36, { axis: 'z', seg: 10 }); w.cyl('zinc', 0.17, 0.12, 0.34, 0, 0.3, -0.48, { axis: 'z', seg: 9 }); for (let i = 0; i < 4; i++) w.cyl('rusted', 0.035, 0.035, 0.16, 0.3, 0.42, -0.22 + i * 0.15, { axis: 'x', seg: 5 }); }); return w; }

// a tyre for the heap: half the triangles of the kit's
export const dumped = { size: [0.68, 0.22, 0.68], lean: false, make: (w) => w.put('black', new THREE.TorusGeometry(0.235, 0.105, 5, 9).rotateX(PI / 2)) };
