// app/home/world/areas/town_streets/things.js: WHAT STANDS ALONG THE SMALL STREETS AND AT THEIR ENDS: stop signs and street names, the lots staked out in lime and numbered, the water
// tower and the old car on its post that the two roads west run to, and the board at the ring.
//   lime(w), landmarks(w, roads)      seen from afar too            signs(w, stops), stakes(w)      close by only
//   stops    [{ x, z, turn }]   where a sign stands and which way its face looks, own frame (index.js reads them off the roads)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { strokes } from '../stops/parts.js';
import { LONG, CROSS, MAIN, own } from '../../outside/town_line.js';
import { bar } from './street.js';
import { LOTS, SHOPS, HOUSED } from './lots.js';

const EMPTY = LOTS.slice(SHOPS).filter((l) => !HOUSED.has(l.n));

const TAU = Math.PI * 2;
// small letters: each stroke one flat face, no thickness and no round ends: nobody reads them from nearer than a car's window
const DIGIT = [[[0, 0], [0, 6], [4, 6], [4, 0], [0, 0]], [[1, 5], [2, 6], [2, 0]], [[0, 6], [4, 6], [4, 3], [0, 3], [0, 0], [4, 0]], [[0, 6], [4, 6], [2, 3.4], [4, 2.6], [4, 0], [0, 0]], [[3, 0], [3, 6], [0, 2], [4, 2]], [[4, 6], [0, 6], [0, 3.4], [4, 3.4], [4, 0], [0, 0]], [[4, 6], [0, 6], [0, 0], [4, 0], [4, 3], [0, 3]], [[0, 6], [4, 6], [1.5, 0]], [[0, 0], [0, 6], [4, 6], [4, 0], [0, 0], [0, 3], [4, 3]], [[4, 3], [0, 3], [0, 6], [4, 6], [4, 0], [0, 0]]];
const flat = (w, wears, lines, y, z, t) => { for (const l of lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], [c, e] = l[i + 1], L = Math.hypot(c - a, e - b); w.put(wears, () => new THREE.PlaneGeometry(L + t * 0.7, t).rotateZ(Math.atan2(e - b, c - a)).translate((a + c) / 2, y + (b + e) / 2, z)); } };
export const word = (w, wears, text, h, y, z) => flat(w, wears, strokes(text, h).lines, y, z, h * 0.16), number = (w, wears, n, h, y, z) => { const k = h / 6, d = [...String(n)].map(Number), x0 = -(d.length * 4 + (d.length - 1) * 1.8) / 2; flat(w, wears, d.map((c, i) => DIGIT[c].map(([a, b]) => [(x0 + i * 5.8 + a) * k, b * k])), y, z, h * 0.16); };
const eight = (r) => Array.from({ length: 8 }, (_, i) => [r * Math.cos((i + 0.5) * TAU / 8), r * Math.sin((i + 0.5) * TAU / 8)]);

export function signs(w, stops) {
  for (const { x, z, turn } of stops) w.off(x, z, turn, () => { w.cyl('grey', 0.035, 0.035, 2.75, 0, -0.3, 0, { seg: 8 }); w.side('enamel', eight(0.42), 0.02, 0, 2.2, 0.045); w.side('redgloss', eight(0.385), 0.02, 0, 2.2, 0.052); word(w, 'enamel', 'STOP', 0.2, 2.1, 0.068); });
  // a post on a corner with the names of the two streets that meet there
  const post = (s, d, long, across, h = 3) => { const [x, z] = own(s, d); w.at(x, 0, z, 0, () => { w.cyl('grey', 0.04, 0.04, h, 0, 0, 0, { seg: 8 }); for (const [text, y, turn] of [[long, h - 0.34, 0], [across, h - 0.7, Math.PI / 2]]) w.at(0, y, 0, turn, () => { const wide = strokes(text, 0.17).wide + 0.24; w.box('teal', wide, 0.3, 0.03, 0, 0, 0); for (const r of [0, Math.PI]) w.at(0, 0, 0, r, () => word(w, 'enamel', text, 0.17, 0.065, 0.02)); }); }); };
  const NAMES = { front: 'FRONT ST', middle: 'MIDDLE ST', back: 'NORTH ST' }, FOUR = ['FIRST ST', 'SECOND ST', 'THIRD ST', 'FOURTH ST'];
  for (const k in LONG) { post(MAIN.half + 1.2, LONG[k] - 9, NAMES[k], 'MAIN STREET', 3.3); CROSS.forEach((c, i) => { if (!(k === 'back' && i === 0)) post(c + 5.6, LONG[k] - 5.8, NAMES[k], FOUR[i]); }); }
}

export function lime(w) { for (const { s: [a, b], d: [c, e] } of EMPTY) for (const [p, q] of [[[a, c], [b, c]], [[a, e], [b, e]], [[a, c], [a, e]], [[b, c], [b, e]]]) bar(w, 'white', p, q, 0.16, 0.05, -0.025); }

export function stakes(w) {
  const done = new Set(); for (const { n, s, d, faces } of EMPTY) { for (const a of s) for (const b of d) { const key = `${a.toFixed(1)} ${b.toFixed(1)}`; if (done.has(key)) continue; done.add(key); const [x, z] = own(a, b); w.box('timber', 0.055, 1.15, 0.055, x, -0.2, z); w.box('coral', 0.065, 0.16, 0.065, x, 0.8, z); w.box('coral', 0.3, 0.05, 0.008, x + 0.17, 0.86, z); }
    const m = [(s[0] + s[1]) / 2, (d[0] + d[1]) / 2], p = faces === 's' ? [m[0], d[0]] : faces === 'n' ? [m[0], d[1]] : faces === 'w' ? [s[0], m[1]] : [s[1], m[1]], [x, z] = own(...p);   // its number, toward its street
    w.at(x, 0, z, { s: Math.PI, n: 0, w: Math.PI / 2, e: -Math.PI / 2 }[faces], () => { w.box('timber', 0.06, 1.0, 0.05, 0, -0.2, 0); w.box('white', 0.52, 0.34, 0.025, 0, 0.62, 0.035); number(w, 'black', n, 0.22, 0.68, 0.052); }); }
}

// a body drawn through cross sections [z, half width, underside, top], its corners rounded
function loft(w, wears, secs, soft = 0.42, n = 24) { const p = [], ix = [], sg = (v) => Math.sign(v) * Math.abs(v) ** soft; for (const [z, hw, y0, y1] of secs) for (let j = 0; j < n; j++) { const a = j * TAU / n; p.push(hw * sg(Math.cos(a)), (y0 + y1) / 2 + (y1 - y0) / 2 * sg(Math.sin(a)), z); }
  for (let i = 0; i + 1 < secs.length; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (const [i, d] of [[0, -1], [secs.length - 1, 1]]) { const [z, , y0, y1] = secs[i], c = p.length / 3; p.push(0, (y0 + y1) / 2, z); for (let j = 0; j < n; j++) p.push(...p.slice((i * n + j) * 3, (i * n + j) * 3 + 3)); for (let j = 0; j < n; j++) { const a = c + 1 + j, b = c + 1 + (j + 1) % n; ix.push(...(d > 0 ? [c, a, b] : [c, b, a])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); w.put(wears, g); }
// an old pick-up, nose to +z, 5 m
export function truck(w, paint) {
  loft(w, paint, [[-2.45, 0.86, 0.5, 1.12], [-2.3, 0.92, 0.42, 1.18], [0.1, 0.92, 0.42, 1.18], [0.25, 0.92, 0.4, 1.2]], 0.3); w.box('black', 1.5, 0.02, 2.1, 0, 1.185, -1.25);   // the bed
  loft(w, paint, [[0.1, 0.82, 0.5, 1.25], [0.25, 0.86, 0.45, 1.78], [0.6, 0.85, 0.45, 1.9], [1.05, 0.83, 0.45, 1.84], [1.42, 0.8, 0.45, 1.25]], 0.42); loft(w, 'glasspane', [[0.17, 0.7, 1.32, 1.68], [0.5, 0.87, 1.3, 1.75], [1.05, 0.86, 1.3, 1.72], [1.3, 0.72, 1.28, 1.52]], 0.4);
  loft(w, paint, [[1.3, 0.72, 0.5, 1.26], [2.1, 0.6, 0.5, 1.2], [2.5, 0.46, 0.55, 1.08]], 0.6);   // the bonnet
  for (const k of [-1, 1]) { for (const z of [-1.55, 1.85]) { w.cyl('black', 0.4, 0.4, 0.22, k * 0.82, 0.4, z, { axis: 'x', seg: 20 }); w.cyl('enamel', 0.2, 0.2, 0.22, k * 0.84, 0.4, z, { axis: 'x', seg: 16 }); loft(w, paint, [[z - 0.62, 0.05, 0.42, 0.5], [z - 0.4, 0.17, 0.62, 0.84], [z, 0.2, 0.72, 0.95], [z + 0.4, 0.17, 0.6, 0.82], [z + 0.62, 0.05, 0.4, 0.48]].map(([a, b, c, e]) => [a, b + 0.72, c, e]), 0.5, 20); } w.ball('globe', 0.12, k * 0.62, 0.95, 2.34, 1); }
  for (const z of [-2.6, 2.68]) w.box('chrome', 1.7, 0.14, 0.07, 0, 0.46, z); for (let i = 0; i < 5; i++) w.box('chrome', 0.6 - i * 0.03, 0.035, 0.03, 0, 0.62 + i * 0.09, 2.5);
}

export function landmarks(w, { tower, round, board }) {
  // the water tower
  w.off(...tower.at, 0.5, () => { const legs = [0, 1, 2, 3].map((i) => (i + 0.5) * TAU / 4), at = (a, y) => { const r = 4.3 - 1.1 * y / 15; return [r * Math.cos(a), y, r * Math.sin(a)]; };
    legs.forEach((a, i) => { const b = legs[(i + 1) % 4]; w.cyl('concrete', 0.7, 0.55, 0.9, ...at(a, 0).map((v, k) => (k === 1 ? -0.5 : v)), { seg: 12 }); w.tube('mint', [at(a, 0.2), at(a, 15.2)], 0.17, 10); for (const [y0, y1] of [[0.6, 5.2], [5.2, 10], [10, 14.8]]) { w.tube('mint', [at(a, y1), at(b, y1)], 0.07, 6); w.tube('grey', [at(a, y0), at(b, y1)], 0.03, 5); w.tube('grey', [at(b, y0), at(a, y1)], 0.03, 5); } });
    w.cyl('mint', 0.34, 0.34, 16, 0, 0, 0, { seg: 14 }); w.cyl('mint', 1.2, 4.5, 1.7, 0, 14.6, 0, { seg: 40 }); w.cyl('white', 4.5, 4.5, 5.4, 0, 16.3, 0, { seg: 48 }); w.cyl('teal', 4.53, 4.53, 0.9, 0, 18.5, 0, { seg: 48 }); w.cyl('mint', 4.75, 0.35, 2.3, 0, 21.7, 0, { seg: 48 });
    w.ring('grey', 5.3, 0.04, 0, 17.3, 0, { rx: Math.PI / 2, seg: 48 }); w.ring('mint', 4.95, 0.38, 0, 16.2, 0, { rx: Math.PI / 2, seg: 48 }); for (let i = 0; i < 24; i++) { const a = i * TAU / 24; w.cyl('grey', 0.022, 0.022, 1.1, 5.3 * Math.cos(a), 16.2, 5.3 * Math.sin(a), { seg: 5 }); }
    w.cyl('grey', 0.05, 0.05, 1.3, 0, 23.9, 0, { seg: 6 }); w.ball('tubecoral', 0.2, 0, 25.3, 0, 2); });
  // the old pick-up on a post, in the middle of a place wide enough to go round sideways
  w.off(...round.at, 0.9, () => { w.ring('white', 7.1, 0.16, 0, 0.02, 0, { rx: Math.PI / 2, seg: 60 }); w.cyl('gravel', 7.05, 6.4, 0.32, 0, -0.1, 0, { seg: 48 }); w.cyl('concrete', 1.0, 0.8, 0.7, 0, 0.1, 0, { seg: 24 }); w.cyl('grey', 0.24, 0.2, 5.1, 0, 0.6, 0, { seg: 16 }); w.at(0, 5.45, 0, { rx: -0.24, rz: 0.1 }, () => truck(w, 'coral'));
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9; w.ring('black', 0.3, 0.12, 6.0 * Math.cos(a), 0.36, 6.0 * Math.sin(a), { ry: -a, seg: 20 }); w.ring(i % 2 ? 'white' : 'coral', 0.3, 0.075, 6.06 * Math.cos(a), 0.36, 6.06 * Math.sin(a), { ry: -a, seg: 20 }); } });
  // the board at the ring
  w.off(...board.at, board.turn, () => { for (const s of [-3, 3]) w.cyl('white', 0.13, 0.13, 4.9, s, -0.5, -0.16, { seg: 12 }); w.box('cream', 7.6, 2.35, 0.16, 0, 1.75, 0); for (const y of [1.65, 4.05]) w.box('teal', 7.8, 0.12, 0.26, 0, y, 0); w.sign('teal', 'tubeteal', 'HOUSE LOTS', 0.74, 0, 2.9, 0.09); word(w, 'brown', 'DRIVE ON IN', 0.42, 2.05, 0.09); });
}
