// app/home/world/props/made.js: THE WAY IN FOR WHAT IS MADE IN BLENDER. A thing's make() (shapes.js, cars.js) says stand() where it said box() and tube(), and every place that puts that thing down has the new one:
// index.js brings the file, draws all copies of a node together, each in its own paint, and gives the far version of the place the light shape in plain paint.
//
//   const SET = { file: 'props_cars/cars.glb', sheet: 'props_cars/cars', k: { saloon: 2 }, at: 40 }       the shapes, their sheet of pictures (kit/baked.js), what the sheet's grey is times under paint (else 2),
//                    and, for many of one kind, from how many metres off they are drawn light (else 14: right for a barrel, too near for a car); many: from how many of a kind on (else 12); tile: the side of the squares they are drawn in, m (else 16);
//                    cast: false throws no shadow (wires and rails, whose own is finer than the grain of a large place's shadow picture)
//   stand(w, SET, 'saloon', { x, y, z, turn, size, paint, far })   one node, in the frame w is in, as w.box() is. turn: as w.at() takes it. size: a number, or [x, y, z]
//       paint   any name index.js knows ('teal', 'old teal', 'zinc'); left out, the sheet's own colours           far   the plain paint it has from afar, where it has no paint of its own ('black')
//       seen    the plain paint it has from afar although it has a paint of its own: for a thing that is painted only in part
//   In the file: what wears the sheet is a material called `sheet`; any other (`glasspane`) is the name of a paint index.js knows and is dressed in that. Nose to +z, foot at 0; the light shape beside it, <node>_far, its uv on the same sheet. w.fine() and w.afar() hold for it as for any shape
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

const S = new THREE.Matrix4();
export function stand(w, set, node, { x = 0, y = 0, z = 0, turn = 0, size = 1, paint = '', far = 'black', seen = '' } = {}) {
  if (!w.stands) throw new Error(`props: "${node}" is made in Blender and stands only in a place that raise() makes`);
  return w.at(x, y, z, turn, () => { const [a, b, c] = Array.isArray(size) ? size : [size, size, size]; w.stands.push({ set, node, m: w.m.clone().multiply(S.makeScale(a, b, c)), paint, far: seen || paint || far, foot: w.foot ?? null, only: w.only, sky: w.sky }); }); }

const BELOW = -1e4;   // in a heap nobody knows how high the ground is under one: no sand from below
// what was stood, by the node: one draw each. frames: where each copy of all of it stands, in a heap
export const byNode = (stands, frames = null) => { const all = new Map(); for (const q of stands) { if (q.only === 'far') continue; const key = `${q.set.file} ${q.node}`; if (!all.has(key)) all.set(key, { set: q.set, node: q.node, copies: [] }); const { copies } = all.get(key); for (const m of frames || [null]) copies.push(m ? { m: m.clone().multiply(q.m), paint: q.paint, foot: BELOW } : { m: q.m, paint: q.paint, foot: q.foot }); } return [...all.values()]; };
export const filesOf = (stands) => [...new Set(stands.map((q) => q.set.file))];
export const partIn = (shapes, node) => { const p = shapes[node]; if (!p) throw new Error(`props: no node "${node}" in the file: ${Object.keys(shapes).join(', ')}`); return p; };
// the paint of one copy as numbers. colour: linear, or null for the sheet's own. No two stand in quite the same shade: it goes by where the copy is
export const paintOf = (colour, k, { elements: e }) => { const h = Math.abs(Math.sin(e[12] * 12.9898 + e[13] * 4.1 + e[14] * 78.233) * 43758.5453) % 1, t = 0.93 + 0.14 * h; return colour ? [...colour.map((v) => v * t), k] : [t, t, t, 0]; };
