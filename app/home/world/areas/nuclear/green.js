// app/home/world/areas/nuclear/green.js: WHAT GROWS WHERE THE WATER IS: date palms up the road and along the banks, reeds at the water's edge, low scrub behind.
// Shapes made here; each is a kit part, so the kit lights, tiles and thins them. Nothing grows further from the water than it could drink.
import { BASINS, INTAKES, SPILLS, GATE, YARD_LINE, SITE } from './layout.js';
import { skin, from } from '../../kit/wood.js';

export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Heights are true beside a car 1.27 m high: palms 6 to 10.5 m, the small trees under 8, reeds near 2, scrub to the door. SIZE says how tall each stands at scale 1
export const SIZE = { palm: 8.9, tree: 7.2, reed: 2.9, bush: 1.25 };
// where: { palm, tree, reed, bush }, each [{ x, y, z, yaw, scale }], own frame
export function greenPlaces(seed = 7) {
  const R = rng(seed), palm = [], tree = [], reed = [], bush = [], far = (list, x, z, d) => list.every((p) => Math.hypot(p.x - x, p.z - z) > d), clear = (x, z) => ![...INTAKES, ...SPILLS].some((p) => Math.hypot(p.x - x, p.z - z) < 26) && !YARD_LINE.some(([a, b]) => Math.hypot(a - x, b - z) < 11) && ![...SITE.office, ...SITE.carport].some((p) => Math.abs(p.x - x) < 30 && Math.abs(p.z - z) < 15);
  const add = (list, x, z, lo, hi, y = 0) => { if (clear(x, z)) list.push({ x, y, z, yaw: R() * 6.283, scale: lo + (hi - lo) * R() }); };
  // the road from the gate: a row each side, not quite even
  for (let z = 172; z < GATE.z - 24; z += 15) for (const x of [-52, -8]) if (R() > 0.06) add(palm, x + (R() - 0.5) * 1.6, z + (R() - 0.5) * 6, 0.98, 1.18);
  for (const b of BASINS) { const hx = b.w / 2, hz = b.d / 2;
    // the banks: palms in loose groups on the two sides away from the units, so the water before them stays open
    for (let k = 0; k < 300; k++) { const side = Math.floor(R() * 3), off = 15 + R() * 16, t = R() * 2 - 1, g = Math.sin(t * 9 + side * 2 + b.x) > -0.1; if (!g) continue;
      const [x, z] = side === 0 ? [b.x + t * hx, b.z + hz + off] : side === 1 ? [b.x - hx - off, b.z + t * hz] : [b.x + hx + off, b.z + t * hz];
      if (Math.abs(x + 30) < 24 || Math.abs(x) > 700 || z > 603 || !far(palm, x, z, 6.5) || !far(tree, x, z, 7)) continue; if (R() < 0.42) add(tree, x, z, 0.6, 1.08); else add(palm, x, z, 0.66, 1.15); }
    // reeds stand in the shallow edge, in beds with open water between
    const L = 2 * (b.w + b.d); for (let s = 0; s < L; s += 1.5) { const on = Math.sin(s * 0.021 + b.x) + 0.7 * Math.sin(s * 0.063 + 2) > 0.35; if (!on || R() < 0.25) continue; const e = 2.1 + R() * 2.0; let x, z;
      if (s < b.w) { x = b.x - hx + s; z = b.z + hz - e; } else if (s < b.w + b.d) { x = b.x + hx - e; z = b.z + hz - (s - b.w); } else if (s < 2 * b.w + b.d) { x = b.x + hx - (s - b.w - b.d); z = b.z - hz + e; if (Math.abs(x - b.x) < hx * 0.55) continue; } else { x = b.x - hx + e; z = b.z - hz + (s - 2 * b.w - b.d); }
      add(reed, x, z, 0.6, 0.95, -1.0); }
    for (let k = 0; k < 900; k++) { const t = R() * L, off = 13 + R() * R() * 30; let x, z; if (t < b.w) { x = b.x - hx + t; z = b.z + hz + off; } else if (t < b.w + b.d) { x = b.x + hx + off; z = b.z - hz + t - b.w; } else if (t < 2 * b.w + b.d) { x = b.x - hx + t - b.w - b.d; z = b.z - hz - off; } else { x = b.x - hx - off; z = b.z - hz + t - 2 * b.w - b.d; }
      if (Math.abs(x + 30) < 12 || Math.abs(x) > 706 || z > 606 || z < 155) continue; add(bush, x, z, 0.35, 0.9); } }
  return { palm, tree, reed, bush };
}

// a leaf strip out along a bent rib: leaflets as single triangles, both sides. foot: its stalk, from inside the trunk's neck to where the leaflets begin, broad and straw brown
function frond(P, N, yaw, lift, L, R, leaflets, foot = null) {
  const c = Math.cos(yaw), s = Math.sin(yaw), at = (t) => { const r = L * (t - 0.18 * t * t * (1 - lift)), y = L * (lift * t - 0.72 * t * t); return [r * c, y, r * s]; };
  if (foot) { const rows = [[0.012, 0.11], [0.06, 0.055], [0.17, 0.03]].map(([t, w]) => { const p = at(t); return [-1, 1].map((q) => [p[0] - s * w * q, p[1], p[2] + c * w * q]); }); for (let k = 0; k < 2; k++) { const [a, b] = rows[k], [d, e] = rows[k + 1]; foot.P.push(...a, ...e, ...b, ...a, ...d, ...e); for (let q = 0; q < 6; q++) foot.N.push(-c * 0.25, 0.93, -s * 0.25); } }
  for (let i = 0; i < leaflets; i++) { const t0 = 0.1 + 0.88 * i / leaflets, t1 = t0 + 0.88 / leaflets * 1.25, a = at(t0), b = at(Math.min(1, t1)), w = L * 0.2 * Math.sin(Math.PI * Math.min(1, t0 * 0.85 + 0.12)) + 0.05;
    for (const q of [-1, 1]) { const m = at(Math.min(1, t0 + 0.13)), tip = [m[0] - s * w * q, m[1] - w * (0.42 + 0.2 * R()), m[2] + c * w * q]; P.push(...a, ...(q > 0 ? [...tip, ...b] : [...b, ...tip])); for (let k = 0; k < 3; k++) N.push(-c * 0.25, 0.93, -s * 0.25); } }
}
// a feathery desert tree: a few leaning stems and a crown of small leaf sprays, thickest at its skin
const stems = (sides, rows = 3) => { const p = [], idx = []; for (const [a, lean, h] of [[0.4, 0.34, 3.6], [2.5, 0.42, 3.2], [4.4, 0.3, 4.1]]) { const b = p.length / 3; for (let j = 0; j <= rows; j++) { const t = j / rows, r = 0.2 * (1 - 0.6 * t); for (let i = 0; i < sides; i++) { const q = i / sides * 6.2832; p.push(Math.cos(a) * lean * h * t * t + r * Math.cos(q), h * t - 0.2, Math.sin(a) * lean * h * t * t + r * Math.sin(q)); } } for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides, u = b + j * sides + i, v = b + j * sides + k; idx.push(u, u + sides, v, v, u + sides, v + sides); } } return { p, idx }; };
const CROWN = [[0.9, 4.4, 0.5, 2.1], [-1.2, 4.0, 1.0, 1.8], [-0.3, 5.5, -0.9, 2.0], [0.2, 3.7, -1.9, 1.5], [1.9, 3.6, -0.6, 1.4]];
// the stems and the trunk as they stand in the far version (far.js): one or two pixels wide
export function plants({ THREE, partOf, geo }) {
  const made = [], G = (P, N, dark = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const col = new Float32Array(P.length / 3 * 4); for (let i = 0; i < col.length; i += 4) col.set([dark, 0, 0, 1], i); g.setAttribute('color', new THREE.BufferAttribute(col, 4)); made.push(g); return geo(g, { box: true }); };
  const H = 8.6, trunk = (sides, rows) => { const p = [], idx = []; for (let j = 0; j <= rows; j++) { const t = j / rows, k = Math.max(0, (t - 0.86) / 0.14), r = (0.27 - 0.07 * t) * (j % 2 && sides > 5 ? 1.16 : 1) + (t < 0.06 ? 0.12 : 0) + (sides > 3 ? 0.06 * k * k * (3 - 2 * k) : 0); for (let i = 0; i < sides; i++) { const a = i / sides * 2 * Math.PI; p.push(0.7 * t * t + r * Math.cos(a), H * t - 0.3, r * Math.sin(a)); } }
    const cap = sides > 3 ? (sides > 5 ? [[0.16, 0.25], [0.34, 0.17], [0.52, 0.05]] : [[0.4, 0.13]]) : []; for (const [y, r] of cap) for (let i = 0; i < sides; i++) { const a = i / sides * 2 * Math.PI; p.push(0.7 + r * Math.cos(a), H - 0.3 + y, r * Math.sin(a)); } rows += cap.length;
    for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const k = (i + 1) % sides, a = j * sides + i, b = j * sides + k; idx.push(a, a + sides, b, b, a + sides, b + sides); } if (cap.length) { const top = p.length / 3; p.push(0.7, H - 0.3 + cap[cap.length - 1][0] + 0.06, 0); for (let i = 0; i < sides; i++) idx.push((rows * sides) + i, top, rows * sides + (i + 1) % sides); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); made.push(g); return geo(g, { box: true }); };
  const crown = (n, leaflets, seed) => { const R = rng(seed), P = [], N = [], old = [], oldN = []; for (let i = 0; i < n; i++) { const k = i / n, dead = k < 0.16, [p, q] = dead ? [old, oldN] : [P, N]; frond(p, q, i * 2.39996, dead ? -0.25 : -0.05 + 1.15 * k, (3.3 + 0.9 * R()) * (k > 0.85 ? 0.8 : 1), R, leaflets, { P: old, N: oldN }); }
    const up = (p) => { for (let i = 0; i < p.length; i += 3) { p[i] += 0.7; p[i + 1] += H - 0.35; } return p; }; return [{ geometry: G(up(P), N, 0.8), surface: 'leaf' }, { geometry: G(up(old), oldN, 0.7), surface: 'straw' }]; };
  const tuft = (n, h, w, lean, seed, r) => { const R = rng(seed), P = [], N = []; for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r, x = d * Math.cos(a), z = d * Math.sin(a), b = R() * 6.283, k = h * (0.55 + 0.45 * R()), lx = Math.cos(a) * lean * k * R(), lz = Math.sin(a) * lean * k * R(), c = Math.cos(b) * w, s = Math.sin(b) * w; P.push(x - c, 0, z - s, x + c, 0, z + s, x + lx, k, z + lz); for (let q = 0; q < 3; q++) N.push(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4); } return G(P, N, 0.8); };
  const wood = (sides, rows) => { const { p, idx } = stems(sides, rows), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); made.push(g); return geo(g, { box: true }); };
  const grown = () => { const p = [], n = [], ix = [], put = (path, sides) => { const k = skin(path, { sides }), o = p.length / 3; p.push(...k.p); n.push(...k.n); for (const i of k.ix) ix.push(o + i); };
    const up = (a, b, r) => [[...a.map((v, k) => v + (b[k] - v) * 0.5 + (k === 1 ? 0.12 : 0)), r], [...b, r * 0.35]];   // to the middle of a cloud of leaves, bowed a little
    for (const [a, lean, h, on, side] of [[0.4, 0.34, 3.6, 0, 4], [2.5, 0.42, 3.2, 1, null], [4.4, 0.3, 4.1, 2, 3]]) { const stem = [0, 1, 2, 3].map((j) => { const t = j / 3; return [Math.cos(a) * lean * h * t * t, h * t - 0.2, Math.sin(a) * lean * h * t * t, 0.2 * (1 - 0.6 * t)]; });
      put([...stem, ...up(stem[3].slice(0, 3), CROWN[on].slice(0, 3), 0.05)], 7); if (side !== null) { const at = stem[2]; put(from(at, at[3], up(at.slice(0, 3), CROWN[side].slice(0, 3), 0.06)), 5); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); made.push(g); return geo(g, { box: true }); };
  const sprays = (n, size, seed) => { const R = rng(seed), P = [], N = []; for (const [cx, cy, cz, cr] of CROWN) for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * 6.283, s = Math.sqrt(1 - u * u), d = cr * (0.55 + 0.45 * Math.sqrt(R())), nx = s * Math.cos(a), ny = u, nz = s * Math.sin(a), x = cx + nx * d, y = cy + ny * d * 0.8, z = cz + nz * d, b = R() * 6.283, l = size * (0.6 + 0.8 * R()), tx = Math.cos(b), tz = Math.sin(b);
      P.push(x - tz * l * 0.28, y, z + tx * l * 0.28, x + tz * l * 0.28, y, z - tx * l * 0.28, x + tx * l + nx * l * 0.4, y - l * 0.35 + ny * l * 0.3, z + tz * l + nz * l * 0.4); for (let k = 0; k < 3; k++) N.push(nx * 0.8, ny * 0.8 + 0.35, nz * 0.8); } return G(P, N, 0.85); };
  return { made, far: { palm: { geometry: trunk(3, 2), surface: 'bark' }, tree: { geometry: wood(3, 1), surface: 'bark' } },
    tree: partOf('tree', [{ geometry: grown(), surface: 'bark' }, { geometry: sprays(230, 0.62, 31), surface: 'feather' }]), tree_far: partOf('tree_far', [{ geometry: wood(3), surface: 'bark' }, { geometry: sprays(26, 1.9, 32), surface: 'feather' }]),
    palm: partOf('palm', [{ geometry: trunk(9, 26), surface: 'bark' }, ...crown(34, 15, 3)]), palm_far: partOf('palm_far', [{ geometry: trunk(4, 3), surface: 'bark' }, ...crown(20, 7, 3)]),
    reed: partOf('reed', [{ geometry: tuft(90, 2.9, 0.026, 0.32, 11, 1.0), surface: 'reed' }]), reed_far: partOf('reed_far', [{ geometry: tuft(34, 2.7, 0.065, 0.3, 12, 0.95), surface: 'reed' }]),
    bush: partOf('bush', [{ geometry: tuft(120, 1.25, 0.05, 1.0, 21, 0.75), surface: 'scrub' }]), bush_far: partOf('bush_far', [{ geometry: tuft(48, 1.15, 0.08, 1.0, 22, 0.72), surface: 'scrub' }]) };
}
const leafy = (colour) => ({ as: 'painted', colour, rust: 0, wear: 0, streak: 0, metal: 0, relief: 0.2, rough: 0.2, low: [0, 0], dust: 0.12, vary: 0.2, twoSided: true });
export const LEAVES = ['leaf', 'straw', 'reed', 'feather', 'scrub'];   // the surfaces that are leaves: these thin with the distance, the bark does not
export const GREEN_WEAR = { leaf: leafy([0.085, 0.13, 0.045]), straw: leafy([0.3, 0.21, 0.11]), reed: leafy([0.15, 0.19, 0.06]), feather: leafy([0.14, 0.17, 0.075]), scrub: leafy([0.25, 0.235, 0.13]), bark: { as: 'timber', colour: [0.2, 0.14, 0.095], low: [0.5, 0.4] } };
