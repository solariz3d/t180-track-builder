// app/home/world/areas/breakers/hulks.js: WHAT A BREAKER HAS LEFT OF A CAR: the bare shell, the shell pressed flat, a door, a worn tyre, an engine. Nose to +z, foot at 0, in few triangles: they stand by the hundred.
// No maker's car: three outlines of a kind. The wheel arches and the windows are cut right through, so a shell reads as one from all sides.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { old } from '../../props/index.js';

const PI = Math.PI, sides = [-1, 1];
// an outline [[z, y], ...] with holes, pulled out across x, its middle at x
const pulled = (w, wears, pts, thick, x = 0, holes = []) => w.put(wears, () => new THREE.ExtrudeGeometry(w.outline(pts, holes), { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(-PI / 2).translate(x, 0, 0));
const arch = (z, r = 0.4) => [-1, -0.6, 0, 0.6, 1].map((t) => [z + t * r, r * 0.95 * Math.sqrt(Math.max(0, 1 - t * t))]);
// waist: the body's outline over the sills, from the tail to the nose; cabin: [foot at the back, top at the back, top in front, foot in front]; post: where the middle post stands
const KINDS = {
  saloon: { waist: [[2.18, 0.16], [2.2, 0.46], [2.08, 0.58], [0.95, 0.7], [-1.45, 0.72], [-2.16, 0.62], [-2.22, 0.3], [-2.16, 0.14]], axles: [-1.38, 1.4], cabin: [-1.55, -1.02, 0.34, 0.95], post: -0.28, high: 0.5 },
  coupe: { waist: [[2.26, 0.14], [2.3, 0.38], [2.1, 0.5], [0.7, 0.64], [-1.7, 0.7], [-2.18, 0.62], [-2.24, 0.26], [-2.12, 0.12]], axles: [-1.36, 1.46], cabin: [-1.72, -0.85, 0.1, 0.72], post: -0.66, high: 0.44 },
  estate: { waist: [[2.12, 0.16], [2.16, 0.48], [2.02, 0.6], [1.0, 0.72], [-2.1, 0.74], [-2.18, 0.3], [-2.1, 0.14]], axles: [-1.36, 1.36], cabin: [-2.1, -1.92, 0.4, 1.0], post: -0.35, high: 0.52 },
};
export const HULKS = Object.keys(KINDS), WIDE = 1.66, BODY = 0.72;
export const cabinHigh = (kind) => KINDS[kind].high;
// stand: how much of the cabin still stands, 1 the whole of it
export function hulk(w, kind, paint, stand = 1) { const K = KINDS[kind], s = old(paint), T = BODY - 0.01, H = K.high * stand, [a, b, c, d] = K.cabin;
  w.fine(() => { pulled(w, s, [...K.waist, ...K.axles.flatMap((z) => arch(z))], WIDE); w.box('black', WIDE - 0.5, 0.42, 3.9, 0, 0.03, 0);
    const p = 0.09, top = T + H, f = (z0, z1, t) => z0 + (z1 - z0) * t, lo = T + 0.05, hi = top - 0.07;
    // each side of the cabin: its frame with two windows out
    if (H > 0.12) for (const k of sides) pulled(w, s, [[a, T], [d, T], [c, top], [b, top]], 0.05, k * 0.74, [[[a + 0.16, lo], [K.post - p / 2, lo], [K.post - p / 2, hi], [f(a, b, 0.9) + 0.1, hi]], [[K.post + p / 2, lo], [d - 0.2, lo], [f(d, c, 0.85) - 0.07, hi], [K.post + p / 2, hi]]]);
    w.box(s, 1.52, 0.045, c - b + 0.1, 0, top - 0.02, (b + c) / 2); w.box('rusted', 0.62, 0.12, 0.62, 0, T - 0.05, (d + 2) / 2); for (const k of sides) w.box('black', 0.3, 0.16, 0.03, k * 0.56, 0.36, 2.19 + (kind === 'coupe' ? 0.09 : 0)); });
  w.afar(() => { w.box(s, WIDE, BODY - 0.12, 4.3, 0, 0.08, 0); w.box(s, 1.5, H, c - b + 0.6, 0, T, (b + c) / 2); }); return w; }

// pressed flat: a slab in three bent leaves, its edges out of line
export const FLAT = 0.34;
export function pressed(w, paint, r) { const s = old(paint); w.fine(() => { for (const [i, wd] of [1.8, 1.7, 1.86].entries()) w.box(i === 1 ? 'black' : s, wd + 0.1 * r(), i === 1 ? 0.07 : 0.12, 4.1 + 0.35 * r(), 0.08 * (r() - 0.5), i * 0.105, 0.2 * (r() - 0.5), { ry: 0.05 * (r() - 0.5), rx: 0.012 * (r() - 0.5), rz: 0.03 * (r() - 0.5) }); }); w.afar(() => w.box(s, 1.8, FLAT, 4.2, 0, 0, 0)); return w; }

// a door on end, its outer face to +z, as wide as it is
export const DOOR = 1.04;
export function door(w, paint, r) { const s = old(paint), slant = r() < 0.5 ? 1 : -1, e = (l) => l.map(([x, y]) => [x * slant, y]), frame = e([[-0.5, 0.08], [-0.44, 0], [0.44, 0], [0.5, 0.1], [0.5, 0.66], [0.26, 1.14], [-0.42, 1.16], [-0.5, 0.68]]), pane = e([[-0.42, 0.72], [0.4, 0.7], [0.2, 1.07], [-0.36, 1.09]]);
  w.fine(() => { const holes = r() < 0.75 ? [pane] : []; w.put(s, () => new THREE.ExtrudeGeometry(w.outline(frame, holes), { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03)); w.box('chrome', 0.13, 0.025, 0.02, -0.33 * slant, 0.58, 0.04); w.box('black', 0.98, 0.02, 0.008, 0, 0.36, 0.032); }); return w; }

export function engine(w) { w.fine(() => { w.box('rusted', 0.5, 0.42, 0.66, 0, 0.1, 0); w.box('zinc', 0.3, 0.14, 0.6, 0, 0.52, 0); w.cyl('black', 0.15, 0.15, 0.05, 0, 0.3, 0.36, { axis: 'z', seg: 10 }); w.cyl('zinc', 0.17, 0.12, 0.34, 0, 0.3, -0.48, { axis: 'z', seg: 9 }); for (let i = 0; i < 4; i++) w.cyl('rusted', 0.035, 0.035, 0.16, 0.3, 0.42, -0.22 + i * 0.15, { axis: 'x', seg: 5 }); }); return w; }

// a tyre for the heap: half the triangles of the kit's
export const dumped = { size: [0.68, 0.22, 0.68], lean: false, make: (w) => w.put('black', new THREE.TorusGeometry(0.235, 0.105, 5, 9).rotateX(PI / 2)) };
