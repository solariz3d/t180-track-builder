// app/home/world/areas/breakers/hulks.js: WHAT A BREAKER HAS LEFT OF A CAR: the bare shell, the shell pressed flat, a door, a worn tyre, an engine. Nose to +z, foot at 0; they stand by the hundred.
// Shell, pressed one and door are the saloon of ../../props/cars.js itself, cut and crushed (tools/blender/props_cars/cars.py), and wear its sheet.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { old } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { SET } from '../../props/cars.js';

const PI = Math.PI;
// how a stack counts: a body BODY high, and over it as much of the cabin as still stands of cabinHigh(). The kinds are how the wreck came in: nose or tail knocked short, or whole
const KINDS = { whole: [1, 1, 1], short: [1, 1, 0.965], wide: [1.02, 0.98, 1.01] };
// NO TWO NEIGHBOURS ALIKE. A look is which wreck it is (two, each hit elsewhere and with a rust of its own) and which end it shows. Each takes the one least like those already standing near it: what touches it counts
// most, the same look in the same paint a few cars off a little
const LOOKS = [['', 1], ['_b', 1], ['', -1], ['_b', -1]], stood = new WeakMap();
function look(w, looks, paint, near) { if (!stood.has(w)) stood.set(w, []); const all = stood.get(w), e = w.m.elements, at = [e[12], e[13], e[14]], cost = looks.map((l, i) => { let c = 0.01 * ((i + all.length * 3) % looks.length); for (const q of all) { if (q.looks !== looks) continue; const d = Math.hypot(q.at[0] - at[0], (q.at[1] - at[1]) * 2, q.at[2] - at[2]); if (d > near * 4) continue; if (d < near) c += q.i === i ? 10 : l[0] === looks[q.i][0] ? 1 : 0; else if (q.i === i && q.paint === paint) c += near / d; } return c; });
  const i = cost.indexOf(Math.min(...cost)); all.push({ at, i, paint, looks }); return looks[i]; }
const faces = (w) => Math.sign(w.m.elements[10]) || 1;
export const HULKS = Object.keys(KINDS), WIDE = 1.78, BODY = 0.72;
export const cabinHigh = () => 0.5;
// from the road, two boxes: there are a hundred of them
const boxes = (w, s, cabin) => w.afar(() => { w.box(s, 1.7, BODY - 0.12, 4.3, 0, 0.08, 0); w.box(s, 1.5, cabin, 2.2, 0, BODY, -0.35); });
// up: how much of the cabin still stands, 1 the whole of it. Under two thirds it is the shell whose roof has been sat on
export function hulk(w, kind, paint, up = 1) { const [a, b, c] = KINDS[kind], [rust, end] = look(w, LOOKS, paint, 2.8), low = up < 0.67, whole = low ? 0.915 : 1.215, high = BODY + cabinHigh() * up; const s = old(paint); w.fine(() => stand(w, SET, `shell${rust}${low ? '_low' : ''}`, { paint: s, turn: end === faces(w) ? 0 : PI, size: [a, high / whole * (0.99 + 0.01 * b), c] })); boxes(w, s, cabinHigh() * up); return w; }

export const FLAT = 0.34;
const FLATS = LOOKS.map((q) => [...q]);
export function pressed(w, paint, r) { const long = 0.93 + 0.07 * r(), wide = 0.96 + 0.05 * r(), [rust, end] = look(w, FLATS, paint, 1.5); w.fine(() => stand(w, SET, `pressed${rust}`, { paint: old(paint), turn: end === faces(w) ? 0 : PI, size: [wide, 1, long] })); w.afar(() => w.box(old(paint), 1.8, FLAT, 4.2, 0, 0, 0)); return w; }

// a door on end, its outer face to +z, as wide as it is
export const DOOR = 1.04;
const DOORS = [['', 1], ['_b', 1], ['_c', 1], ['_d', 1]];   // two rusts, two bent frames
// it leans on its post, its foot out before it
export function door(w, paint, r) { w.fine(() => stand(w, SET, `saloon_door${look(w, DOORS, paint, 2.6)[0]}`, { paint: old(paint), x: 0.274, y: -0.40, z: -0.56, turn: -PI / 2, size: [1, 1, 0.88 + 0.05 * r()] })); return w; }

export function engine(w) { w.fine(() => { w.box('rusted', 0.5, 0.42, 0.66, 0, 0.1, 0); w.box('zinc', 0.3, 0.14, 0.6, 0, 0.52, 0); w.cyl('black', 0.15, 0.15, 0.05, 0, 0.3, 0.36, { axis: 'z', seg: 10 }); w.cyl('zinc', 0.17, 0.12, 0.34, 0, 0.3, -0.48, { axis: 'z', seg: 9 }); for (let i = 0; i < 4; i++) w.cyl('rusted', 0.035, 0.035, 0.16, 0.3, 0.42, -0.22 + i * 0.15, { axis: 'x', seg: 5 }); }); return w; }

// a tyre for the heap: half the triangles of the kit's
export const dumped = { size: [0.68, 0.22, 0.68], lean: false, make: (w) => w.put('black', new THREE.TorusGeometry(0.235, 0.105, 5, 9).rotateX(PI / 2)) };
