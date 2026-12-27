// app/home/world/areas/stops/build.js: WHAT THE STOPS' HOUSES AND FLOORS ARE MADE OF, made in Blender after photographs (tools/blender/stops_build/) and only stood here (../../props/made.js).
//   piece(w, 'shopwin', x, y, z, turn, { paint, size })     one of them, in the frame w is in: shopwin, shopbill, shopdoor (bays of 1.75 m), motelbay (4.2 m), moteldoor, sashwin, olddoor, shedleaf, rollup,
//                                                           vending, unit (a cooler on a roof), meter, slab (4 x 4 m), kerb (2 m), tin (2 x 2 m). Foot at 0, a wall's face at z 0
//   front(w, x0, y, z, 'wwdb', tall)                        a shop's front of such bays from x0 to the right, a letter each: w blinds and shelves, b tins and a bill, d the door. Its glass is the place's own, z - 0.07
//   floor(w, { x, z, w, d }, y, known)                      a poured floor of slabs, its top at y; what lies or stands there afterwards knows that height (known: false in a turned frame, where it cannot)
//   sheets(w, wide, long, place)                            a tin roof's slope: place(x, z) puts one sheet down, x across, z down the slope, from its middle
//   grass(w, [[x, z], ...], seed)                           dry tufts, where no wheel goes          along(a, b, n, seed, off)   n spots by a line, for it
//   wear(w, pumps, seed)                                    pumps [[x, z, turn], ...]: the oil and drips cars leave where they stand to either side of each
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { stand } from '../../props/made.js';
import { mark } from '../../props/marks.js';
import { rnd } from '../../props/shapes.js';

export const BUILD = { file: 'stops_build/build.glb', sheet: 'stops_build/build', at: 34, many: 8 };
// what each is from afar, where it has no paint of its own
const SEEN = { shopwin: 'grey', shopbill: 'grey', shopdoor: 'grey', motelbay: '', moteldoor: '', sashwin: 'white', olddoor: 'green', shedleaf: '', rollup: 'enamel', vending: '', unit: 'grey', meter: 'grey', slab: 'grey', kerb: 'white', tin: '' };
export function piece(w, node, x, y, z, turn = 0, { paint = '', size = 1, near = false } = {}) { if (!(node in SEEN)) throw new Error(`stops: no piece called "${node}": ${Object.keys(SEEN).join(', ')}`); const put = () => stand(w, BUILD, node, { x, y, z, turn, size, paint, far: SEEN[node] || 'grey' }); return near ? w.fine(put) : put(); }

const BAY = 1.75;
export function front(w, x0, y, z, bays, tall = 1) { const size = [1, tall, 1]; [...bays].forEach((c, i) => { const x = x0 + (i + 0.5) * BAY; if (c === 'd') { piece(w, 'shopdoor', x, y, z, 0, { size }); for (const k of [-1, 1]) w.box('chrome', 0.32, 2.45 * tall, 0.07, x + k * 0.715, y, z - 0.05); return; } const node = { w: 'shopwin', b: 'shopbill' }[c]; if (!node) throw new Error(`stops: a shop's bay is w, b or d, not "${c}"`); piece(w, node, x, y, z, 0, { size }); }); return w; }

export function floor(w, { x, z, w: wide, d }, y, known = true) { const a = Math.max(1, Math.round(wide / 4)), b = Math.max(1, Math.round(d / 4)); if (known) (w.floors ||= []).push({ x, z, w: wide, d, y });
  // from afar the floor below it is enough
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) piece(w, 'slab', x + ((i + 0.5) / a - 0.5) * wide, y, z + ((j + 0.5) / b - 0.5) * d, ((i * 7 + j * 5 + i * j) % 4) * Math.PI / 2, { size: ((i * 7 + j * 5 + i * j) % 2 ? [d / b / 4, 1, wide / a / 4] : [wide / a / 4, 1, d / b / 4]), near: true }); return w; }
export const kerbs = (w, x0, x1, z, y = 0, turn = 0) => { const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 2)); for (let i = 0; i < n; i++) piece(w, 'kerb', x0 + (i + 0.5) * (x1 - x0) / n, y, z, turn, { size: [Math.abs(x1 - x0) / n / 2, 1, 1], near: true }); return w; };
export function sheets(w, wide, long, place) { const a = Math.max(1, Math.round(wide / 2)), b = Math.max(1, Math.round(long / 2)); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) place(((i + 0.5) / a - 0.5) * wide, ((j + 0.5) / b - 0.5) * long, [wide / a / 2, 1, long / b / 2 * 1.02]); return w; }

export const along = ([a, b], [c, d], n, seed = 1, off = 0.35) => { const r = rnd(seed); return Array.from({ length: n }, () => { const t = r(); return [a + (c - a) * t + (r() - 0.5) * 2 * off, b + (d - b) * t + (r() - 0.5) * 2 * off]; }); };
export function grass(w, spots, seed = 1) { const r = rnd(seed), G = w.ground, wears = ['trunk', 'straw', 'trunk', 'leaf'];
  return w.fine(() => { for (const [x, z] of spots) { const y = G(x, z), high = 0.14 + 0.42 * r() ** 1.6, n = 16 + Math.floor(r() * 16), wide = 0.05 + 0.15 * r(), p = [];
    for (let i = 0; i < n; i++) { const a = r() * 6.28, d = wide * Math.sqrt(r()), b = a + (r() - 0.5) * 1.4, h = high * (0.5 + 0.5 * r()), out = h * (0.15 + 0.6 * r()), t = 0.0045 + 0.0045 * r(), X = x + d * Math.cos(a), Z = z + d * Math.sin(a), sx = -Math.sin(b) * t, sz = Math.cos(b) * t, mx = X + Math.cos(b) * out * 0.35, mz = Z + Math.sin(b) * out * 0.35;
      const F = [X - sx, y, Z - sz], H = [X + sx, y, Z + sz], M = [mx - sx * 0.8, y + h * 0.62, mz - sz * 0.8], N = [mx + sx * 0.8, y + h * 0.62, mz + sz * 0.8], T = [X + Math.cos(b) * out, y + h, Z + Math.sin(b) * out]; p.push(F, H, N, F, N, M, M, N, T, H, F, N, N, F, M, N, M, T); }
    w.put(wears[Math.floor(r() * 4)], () => { const g = new THREE.BufferGeometry().setFromPoints(p.map((v) => new THREE.Vector3(...v))), q = new Float32Array(p.length * 3); for (let i = 0; i < p.length; i++) { q[3 * i] = (p[i][0] - x) * 0.8; q[3 * i + 1] = 1; q[3 * i + 2] = (p[i][2] - z) * 0.8; } g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); return g; }); } }); }

export function wear(w, pumps, seed = 7) { const r = rnd(seed); for (const [x, z, turn] of pumps) for (const k of [-1, 1]) { const out = (d, s) => [x + k * d * Math.sin(turn) + s * Math.cos(turn), z + k * d * Math.cos(turn) - s * Math.sin(turn)];
  mark(w, 'oil', ...out(2.1 + 0.5 * r(), (r() - 0.5) * 1.4), 1.3 + 1.1 * r(), r() * 6.28, 0.6 + 0.35 * r()); mark(w, 'drips', ...out(1.2 + 0.4 * r(), 0.5 + 0.5 * r()), 1.0 + 0.9 * r(), r() * 6.28, 0.8); if (r() < 0.6) mark(w, 'drips', ...out(2.6, -1.6 + r()), 1.6 + r(), r() * 6.28, 0.6); } return w; }
