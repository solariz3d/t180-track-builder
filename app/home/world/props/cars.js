// app/home/world/props/cars.js: WHAT HAD WHEELS: the dead cars, the lorry and the caravan, by the same rule as shapes.js. Nose to +z, wheels on 0. All by one maker who never was: a low sun of upright
// bars in the nose, a lamp in a barrel at each end of it, a spear pressed along the side. Saloon, lorry, pickup and caravan are made in Blender (tools/blender/props_cars/) and stood by made.js;
// coupe and van are still shapes in code.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { old, word } from './shapes.js';
import { stand } from './made.js';
import { painting } from './painter.js';

const TAU = Math.PI * 2, PI = Math.PI, sides = [-1, 1];
// a body drawn through sections [z, half its width, underside, top], corners rounded: the smaller soft, the squarer. From afar eight-sided
function loft(w, wears, secs, soft = 0.45, n = 20) { const make = (N) => { const p = [], ix = [], sg = (v) => Math.sign(v) * Math.abs(v) ** soft, K = secs.length; for (const [z, hw, y0, y1] of secs) for (let j = 0; j < N; j++) { const a = (j + 0.5) * TAU / N; p.push(hw * sg(Math.cos(a)), (y0 + y1) / 2 + (y1 - y0) / 2 * sg(Math.sin(a)), z); }
    for (let i = 0; i + 1 < K; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + (j + 1) % N; ix.push(a, b, a + N, b, b + N, a + N); } for (const [i, d] of [[0, -1], [K - 1, 1]]) { const c = p.length / 3; p.push(0, (secs[i][2] + secs[i][3]) / 2, secs[i][0]); for (let j = 0; j < N; j++) p.push(...p.slice((i * N + j) * 3, (i * N + j) * 3 + 3)); for (let j = 0; j < N; j++) { const a = c + 1 + j, b = c + 1 + (j + 1) % N; ix.push(...(d > 0 ? [c, a, b] : [c, b, a])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }; return w.put(wears, make(n), () => make(8)); }
const wheel = (w, k, x, z, r, wide, { gone, flat, hub = 'rusted' }) => { if (gone) { w.cyl('rusted', r * 0.42, r * 0.42, wide * 0.7, k * (x - 0.06), r * 0.62, z, { axis: 'x', seg: 10 }); return; } const y = flat ? r * 0.86 : r; w.cyl('black', r, r, wide, k * x, y, z, { axis: 'x', seg: 18 }); w.cyl(hub, r * 0.56, r * 0.5, wide + 0.03, k * x, y, z, { axis: 'x', seg: 12 }); if (flat) w.box('black', wide * 1.35, 0.06, r * 1.25, k * x, 0, z); };

// kind: [body, glass, roof] sections, the two axles, the wheel, where the bonnet lies [z0, z1, y, half width]
const KINDS = {
  coupe: { body: [[-2.3, 0.46, 0.52, 0.76], [-2.0, 0.72, 0.36, 0.96], [-1.2, 0.86, 0.3, 1.02], [0, 0.88, 0.28, 0.98], [1.1, 0.85, 0.28, 0.96], [2.0, 0.72, 0.32, 0.88], [2.36, 0.5, 0.42, 0.76]], glass: [[-1.75, 0.45, 0.86, 0.95], [-1.0, 0.66, 0.88, 1.24], [-0.35, 0.69, 0.88, 1.31], [0.1, 0.66, 0.88, 1.24], [0.62, 0.58, 0.88, 0.95]], roof: [[-1.7, 0.42, 0.98, 1.02], [-1.0, 0.63, 1.24, 1.3], [-0.35, 0.67, 1.28, 1.36], [0.08, 0.62, 1.23, 1.3]], posts: [-0.75, 0.2], axles: [-1.38, 1.48], r: 0.33, x: 0.77, wings: 0.5, hood: [0.7, 2.1, 0.95, 0.62] },
  van: { body: [[-2.2, 0.78, 0.42, 1.8], [-2.05, 0.86, 0.34, 1.9], [0.8, 0.86, 0.32, 1.9], [1.5, 0.84, 0.32, 1.72], [1.95, 0.78, 0.34, 1.1], [2.2, 0.68, 0.42, 0.96]], glass: [[1.2, 0.8, 1.14, 1.66], [1.58, 0.79, 1.14, 1.6], [1.94, 0.72, 1.12, 1.18]], roof: null, posts: [1.62], axles: [-1.35, 1.45], r: 0.34, x: 0.75, wings: 0, hood: null },
};
const CARPAINT = ['sky', 'coral', 'cream', 'green', 'mustard', 'teal', 'brown', 'mint'];
// ---- made in Blender ----
export const SET = { file: 'props_cars/cars.glb', sheet: 'props_cars/cars', at: 28 }, HAUL = { file: 'props_cars/haul.glb', sheet: 'props_cars/haul', at: 28 };
const MADE = { saloon: { axles: [-1.36, 1.40], x: 0.75, r: 0.335 }, pickup: { axles: [-1.45, 1.46], x: 0.72, r: 0.36 } };
// what is left of a car. In sand it has sunk to its rims, and may have lost a wheel and leans on that corner; on a deck or a hook (a height of its own, y) it stands as it is. Of the saloon a pane is seldom
// left, its bonnet is up, off, shut or from another, its driver's door shut, hanging open, gone, or from another
const HINGE = [0.875, 0.86], NOWHERE = -1e4;   // how low the ground is under what hangs or stands on something: no sand is thrown up at it
// kept: one that still runs: whole, on its wheels, every pane in, its paint not gone
function made(w, { kind, paint, wheels, bonnet, glass, sunk, y, r, kept }) { const K = MADE[kind], any = () => (kept ? s0 : old(CARPAINT[Math.floor(r() * CARPAINT.length)])), s0 = kept ? paint || CARPAINT[Math.floor(r() * CARPAINT.length)] : '', s = kept ? s0 : paint ? old(paint) : any(), sand = !y, saloon = kind === 'saloon', flat = r(), steer = (r() - 0.5) * 0.7, lost = !kept && saloon && wheels && sand && r() < 0.6 ? [r() < 0.5 ? -1 : 1, r() < 0.7 ? 1 : 0] : null;
  const down = wheels ? (sand ? 0.07 + 0.05 * r() : 0) : (sand ? 0.35 : 0.18), lean = lost ? { rz: -lost[0] * 0.055, rx: lost[1] ? 0.04 : -0.04 } : { rz: (r() - 0.5) * 0.05, rx: wheels ? (r() - 0.5) * 0.02 : 0 }; if (!sand) w.foot = NOWHERE; w.at(0, -down - sunk - (lost ? 0.06 : 0), 0, lean, () => {
    const all = saloon ? SET : HAUL; stand(w, all, kind, { paint: s }); if (glass && (kept || !saloon || r() > 0.88)) w.fine(() => stand(w, all, `${kind}_glass`));
    if (saloon) { const door = kept ? 0.5 : r(), a = -(0.35 + 0.7 * r()), [x, z] = HINGE, c = Math.cos(a), q = Math.sin(a), leaf = { paint: r() < 0.4 ? any() : s }; if (door < 0.4) stand(w, SET, 'saloon_door', { ...leaf, turn: a, x: x - x * c - z * q, z: z + x * q - z * c, y: -0.015 }); else if (door < 0.85) stand(w, SET, 'saloon_door', leaf);
      const lid = { paint: r() < 0.45 ? any() : s }; if (bonnet === 'up') stand(w, SET, 'saloon_bonnet', { ...lid, turn: { rx: -0.95 }, y: 1.02 - 1.02 * Math.cos(0.95) + 1.16 * Math.sin(-0.95), z: 1.16 - 1.16 * Math.cos(0.95) + 1.02 * Math.sin(0.95) }); else if (!bonnet) stand(w, SET, 'saloon_bonnet', lid); }
    if (wheels) for (const k of sides) for (const [i, z] of K.axles.entries()) { if (lost && lost[0] === k && lost[1] === i) continue; const low = !kept && flat < 0.25 + 0.4 * i ? 0.045 : 0; stand(w, SET, 'wheel', { x: k * K.x, y: K.r - low, z, turn: { ry: (k > 0 ? 0 : PI) + (i ? steer : 0), rx: r() * TAU }, size: K.r / 0.335, paint: s }); } }); }

function car(w, { kind = 'saloon', paint = null, wheels = true, bonnet = '', glass = true, sunk = 0, y, r, kept = false }) { const K = KINDS[kind]; if (kind === 'racer') return racer(w, { paint: paint || 'red', wheels, sunk, y, r }); if (MADE[kind]) return made(w, { kind, paint, wheels, bonnet, glass, sunk, y, r, kept }); if (!K) throw new Error(`props: no car of kind "${kind}": ${[...Object.keys(KINDS), ...Object.keys(MADE)].join(', ')}, racer`);
  const s = old(paint || CARPAINT[Math.floor(r() * CARPAINT.length)]), drop = wheels ? 0 : 0.16, flat = r(); w.at(0, -drop - sunk, 0, { rz: (r() - 0.5) * 0.05 }, () => {
    loft(w, s, K.body); loft(w, glass ? 'glasspane' : 'black', K.glass, 0.5); if (K.roof) loft(w, s, K.roof, 0.5); w.box('black', 1.3, 0.2, 3.9, 0, 0.22, 0);
    w.fine(() => { for (const k of sides) for (const z of K.posts) { const g = K.glass, i = Math.max(0, g.findIndex((q) => q[0] > z) - 1), [a, b] = [g[i], g[i + 1] || g[i]], t = (z - a[0]) / (b[0] - a[0] || 1), hw = a[1] + (b[1] - a[1]) * t, top = a[3] + (b[3] - a[3]) * t; w.box(s, 0.035, Math.max(0.1, top - a[2] - 0.02), 0.08, k * (hw - 0.005), a[2], z); } });
    if (K.wings) for (const k of sides) for (const [i, z] of K.axles.entries()) { const q = i ? 1 : 0.86; w.at(k * K.x, 0, 0, 0, () => loft(w, s, [[z - 0.62 * q, 0.05, 0.42, 0.5], [z - 0.4 * q, 0.15, 0.6, 0.8], [z, 0.17, 0.68, 0.94], [z + 0.42 * q, 0.15, 0.56, 0.82], [z + 0.66 * q, 0.05, 0.42, 0.55]], 0.6, 12)); }
    for (const k of sides) for (const [i, z] of K.axles.entries()) wheel(w, k, K.x, z, K.r, 0.2, { gone: !wheels, flat: wheels && flat < 0.25 + 0.4 * i });
    if (K.bed) { for (const k of sides) { w.box(s, 0.05, 0.48, 2.1, k * 0.76, 0.62, -1.3); w.box(s, 0.1, 0.05, 2.12, k * 0.76, 1.08, -1.3); } w.box('timber', 1.48, 0.05, 2.1, 0, 0.66, -1.3); w.box(s, 1.5, 0.46, 0.05, 0, 0.62, -0.26); w.at(0, 0.64, -2.36, { rx: r() < 0.5 ? -1.45 : 0 }, () => w.box(s, 1.5, 0.46, 0.05, 0, 0, 0)); }
    if (kind === 'van') { for (const k of sides) w.box('black', 0.012, 1.35, 0.012, k * 0.862, 0.4, 0.5); w.box('black', 0.012, 1.4, 0.012, 0, 0.42, -2.205); w.box('zinc', 1.5, 0.14, 0.1, 0, 0.42, 2.2); }
    if (K.hood) { const [z0, z1, y, hw] = K.hood, L = z1 - z0; if (bonnet) { w.box('black', hw * 1.7, 0.05, L * 0.86, 0, y - 0.025, (z0 + z1) / 2, { rx: 0.05 }); w.box('rusted', 0.42, 0.16, 0.6, 0, y, (z0 + z1) / 2 - 0.05); w.cyl('zinc', 0.16, 0.16, 0.08, 0.02, y + 0.15, (z0 + z1) / 2, { seg: 12 }); } if (bonnet === 'up') w.at(0, y + 0.02, z0, { rx: -0.95 }, () => w.box(s, hw * 1.75, 0.03, L, 0, 0, L / 2)); }
    // the face: lamps, what is left of the grille, the bumpers
    const e = K.body[K.body.length - 1], z1 = e[0]; for (const k of sides) { const lamp = r() < 0.7; w.cyl('chrome', 0.125, 0.125, 0.1, k * (e[1] + 0.02), 0.76, z1 - 0.14, { axis: 'z', seg: 12 }); w.cyl(lamp ? 'enamel' : 'black', 0.1, 0.1, 0.11, k * (e[1] + 0.02), 0.76, z1 - 0.13, { axis: 'z', seg: 12 }); w.cyl('redgloss', 0.045, 0.045, 0.05, k * 0.6, 0.78, K.body[0][0] - (K.bed ? 2.42 : 0) + 0.05, { axis: 'z', seg: 8 }); }
    for (let i = 0; i < 4; i++) w.box('chrome', e[1] * 1.25, 0.03, 0.05, 0, 0.52 + i * 0.075, z1 - 0.01); w.at(0, 0.4, z1 + 0.1, { rz: (r() - 0.5) * 0.16 }, () => w.box('chrome', 1.6, 0.11, 0.06, 0, 0, 0)); if (r() < 0.75) w.box('chrome', 1.6, 0.11, 0.06, 0, 0.42, K.bed ? -2.44 : K.body[0][0] - 0.06); }); }
// one of those that raced here once, the same maker's: a tub, a tail, a number nobody can place
function racer(w, { paint, wheels, sunk, y, r }) { const s = old(paint); if (y !== undefined) w.foot = NOWHERE; w.at(0, -sunk - (wheels ? 0 : 0.2), 0, 0, () => { stand(w, SET, 'racer', { paint: s }); if (wheels) for (const [z, x] of [[-1.05, 0.72], [1.3, 0.7]]) for (const k of sides) stand(w, SET, 'wheel', { x: k * x, y: 0.36, z, turn: { ry: k > 0 ? 0 : PI, rx: r() * TAU }, size: 0.36 / 0.335, paint: s });
  for (const k of sides) w.at(k * 0.388, 0, 0.72, k * PI / 2, () => { w.cyl('cream', 0.155, 0.155, 0.02, 0, 0.6, 0, { axis: 'z', seg: 20 }); word(w, 'black', '7', 0.2, 0, 0.5, 0.012); }); }); }

function lorry(w, { paint = 'red', box = true, wheels = true, on = 'cream', picture = '', r }) { const s = old(paint); w.at(0, wheels ? 0 : -0.42, 0, 0, () => {
  stand(w, HAUL, 'lorry', { paint: s }); w.fine(() => stand(w, HAUL, 'lorry_glass'));
  if (wheels) for (const k of sides) for (const [x, z] of [[0.95, 3.75], [0.72, -2.7], [1.03, -2.7], [0.72, -3.75], [1.03, -3.75]]) stand(w, HAUL, 'truck_wheel', { x: k * x, y: 0.5, z, turn: { ry: k > 0 ? 0 : PI, rx: r() * TAU }, paint: s });
  stand(w, HAUL, box ? 'lorry_box' : 'lorry_bed', { paint: box ? old(on) : '' }); if (box && picture) painting(w, picture, 1.225, 2.42, -1.3, PI / 2, 7.0); }); }

function caravan(w, { paint = 'mint', lit = false, flat = true, awning = false, r }) { const s = old(paint), G = lit ? 'glass' : 'glasspane'; w.at(0, flat ? -0.05 : 0, 0, { rz: flat ? 0.025 : 0 }, () => {
  stand(w, HAUL, 'caravan', { paint: s }); for (const k of sides) stand(w, SET, 'wheel', { x: k * 0.93, y: flat ? 0.30 : 0.33, z: -1.40, turn: { ry: k > 0 ? 0 : PI, rx: r() * TAU }, paint: s });
  // the panes are the kit's own, so that they can be lit; the door on its hinge, ajar if it likes; a step
  const pane = (x, y, z, wd, h, ry) => w.box(G, wd, h, 0.012, x, y, z, { ry }); pane(1.045, 1.38, 1.45, 1.06, 0.63, PI / 2); pane(1.045, 1.42, -1.55, 0.96, 0.57, PI / 2); pane(-1.045, 1.38, 0.9, 1.21, 0.63, PI / 2); pane(-1.045, 1.42, -1.4, 0.81, 0.51, PI / 2); w.box(G, 1.51, 0.59, 0.012, 0, 1.415, 2.56); w.box(G, 0.91, 0.48, 0.012, 0, 1.445, -2.56);
  const ajar = r() < 0.4 ? 0.9 : 0.02; stand(w, HAUL, 'caravan_door', { x: 1.06, z: -0.76, turn: ajar, paint: s }); w.at(1.06, 0, -0.76, ajar, () => w.box(G, 0.012, 0.43, 0.37, -0.018, 1.695, 0.33)); w.box('timber', 0.5, 0.2, 0.7, 1.42, 0.06, -0.42);
  if (awning) { for (let i = 0; i < 8; i++) { const z = -1.7 + i * 0.4; w.plate(i % 2 ? 'cream' : paint, [[1.05, 2.3, z], [1.05, 2.3, z + 0.4], [3.2, 1.95, z + 0.4], [3.2, 1.95, z]], 0.02); } for (const z of [-1.68, 1.48]) { w.cyl('zinc', 0.025, 0.025, 2.1, 3.15, -0.15, z, { seg: 6 }); w.tube('cream', [[3.15, 1.95, z], [4.0, 0, z * 1.2]], 0.008, 4); } } }); }

export const CARS = {
  car: { size: [1.8, 1.5, 4.7], lean: true, make: car },
  lorry: { size: [2.5, 3.7, 9.6], lean: true, make: lorry },
  caravan: { size: [2.2, 2.6, 5.4], lean: true, make: caravan },
};
