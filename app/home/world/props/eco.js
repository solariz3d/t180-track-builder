// app/home/world/props/eco.js: SUNDEW, a chain that is not a real one: a bright store with a planted roof beside petals that shade its pumps. The parts are made in Blender (tools/blender/props_eco/) and stood
// here (made.js); glass, light, letters and the floor's body are made here. New and looked after, among old things. The place that puts one down hands MORE (eco_look.js) to dress().
//   station(w, 'small' | 'middle' | 'broad' | 'large', { chargers, side, sign })   side: 1, the charging posts to its +x and the pool to the other, -1 the other way about; sign: false, the place stands its own totem()
//                                                   all of it round 0, 0, the road at +z, cars passing the pumps along x either way. Returns what a place's make() returns: { lamps, paved, feet, pumps }
//   SIZES                                          what each size has: bays of store front, bays of its sides, the petals [[x, z, up], ...]
//   store(w, { bays, deep, x, z })   petal(w, x, z, up)   island(w, x, z)   chargers(w, x, z, n)   totem(w, x, z, turn)      the same, singly
//   word(w, wears, text, high, x, y, z)            one of the words cut from outlines (eco_words.js), a small letter `high` tall       mark(w, R, x, y, z)   the lens with the drop and the leaf
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { stand } from './made.js';
import { put } from './index.js';
import { mark as stain } from './marks.js';
import { rnd } from './shapes.js';
import { WORDS } from './eco_words.js';

export { MORE } from './eco_look.js';
export const ECO = { file: 'props_eco/eco.glb', sheet: 'props_eco/eco', at: 45, many: 10 };
const PI = Math.PI, SEEN = { petal: 'white', ecowall: 'white', ecodoor: 'white', ecocorner: 'white', ecolip: 'white', ecolipround: 'white', ecoslats: 'trunk', ecogreen: 'leaf', ecoroof: 'leaf', ecotile: 'white', ecopave: 'grey', ecoshelf: 'cream', ecocooler: 'sky', ecocounter: 'trunk', ecopump: 'white', ecocharger: 'white', ecobowl: 'white', ecototem: 'white' };
export function part(w, node, x, y, z, turn = 0, { size = 1, near = false } = {}) { if (!(node in SEEN)) throw new Error(`eco: no part called "${node}": ${Object.keys(SEEN).join(', ')}`); const it = () => stand(w, ECO, node, { x, y, z, turn, size, far: SEEN[node] }); return near ? w.fine(it) : it(); }

// ---- the word and the mark ----
const area = (l) => l.reduce((s, [a, b], i) => { const [c, d] = l[(i + 1) % l.length]; return s + a * d - c * b; }, 0) / 2;
const inside = ([x, y], l) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > y) !== (l[j][1] > y) && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
function shapesOf(text, k) { const runs = WORDS[text]; if (!runs) throw new Error(`eco: no outlines for "${text}": ${Object.keys(WORDS).join(', ')}`); const big = Math.sign(area(runs.reduce((a, b) => (Math.abs(area(a)) > Math.abs(area(b)) ? a : b)))), V = (l) => l.map(([a, b]) => new THREE.Vector2(a * k, b * k));
  const outer = runs.filter((l) => Math.sign(area(l)) === big).map((l) => ({ l, s: new THREE.Shape(V(l)) })); for (const h of runs) if (Math.sign(area(h)) !== big) { const o = outer.find((q) => inside(h[0], q.l)); if (o) o.s.holes.push(new THREE.Path(V(h))); } return outer.map((o) => o.s); }
export const wideOf = (text, high) => { const x = WORDS[text].flat().map((p) => p[0]); return (Math.max(...x) - Math.min(...x)) * high; };
export const word = (w, wears, text, high, x, y, z, thick = high * 0.14) => w.put(wears, () => new THREE.ExtrudeGeometry(shapesOf(text, high), { depth: thick, bevelEnabled: false }).translate(x, y, z), () => new THREE.ShapeGeometry(shapesOf(text, high)).translate(x, y, z + thick));

const curve = (f, n) => Array.from({ length: n }, (_, i) => f(i / n)), DROP = curve((t) => { const a = t * 2 * PI, s = Math.sin(a / 2); return [0.50 * Math.sin(a) * s ** 1.5, 0.66 * Math.cos(a) - 0.06]; }, 40);
const LEAF = [...curve((t) => [-0.27 + 0.50 * t, -0.34 + 0.44 * t + 0.20 * Math.sin(PI * t)], 12), ...curve((t) => [0.23 - 0.50 * t, 0.10 - 0.44 * t - 0.17 * Math.sin(PI * t)], 12)];
export function mark(w, R, x, y, z) { const scaled = (l) => l.map(([a, b]) => [a * R, b * R]);
  w.at(x, y, z, 0, () => { w.put('ecosky', () => new THREE.SphereGeometry(R * 1.6, 36, 8, 0, 2 * PI, 0, Math.asin(1 / 1.6)).rotateX(PI / 2).scale(1, 1, 0.55).translate(0, 0, -R * 1.6 * 0.55 * Math.cos(Math.asin(1 / 1.6))), () => new THREE.CircleGeometry(R, 20)); w.ring('chrome', R, R * 0.05, 0, 0, 0, { seg: 40 }); w.cyl('white', R, R, 0.04, 0, 0, -0.03, { axis: 'z', seg: 36 });
    w.side('ecowhite', scaled(DROP), 0.03, 0, 0, R * 0.20); w.side('ecolime', scaled(LEAF), 0.03, 0, 0, R * 0.20 + 0.03); }); return w; }

// ---- under the petals ----
const EDGE = curve((t) => { const a = t * 2 * PI, c = Math.cos(a), s = Math.sin(a), k = 4.47 / (Math.abs(c) ** 5.2 + Math.abs(s) ** 5.2) ** (1 / 5.2); return [k * c, k * s]; }, 48);
export function petal(w, x, z, up = 0) { const k = 1 + up / 5.2; part(w, 'petal', x, 0, z, 0, { size: [1, k, 1] });
  w.ring('ceiling', 1.92, 0.045, x, 4.63 * k, z, { rx: PI / 2, seg: 44 }); w.tube('ecolime', [...EDGE, EDGE[0]].map(([a, b]) => [x + a, 5.075 * k, z + b]), 0.022, 5); return w; }
export function island(w, x, z, y = 0.085) { w.at(x, 0, z, 0, () => { w.plan('concrete', [...curve((t) => [2.35 + 0.65 * Math.sin(PI * t), 0.65 * Math.cos(PI * t)], 12), ...curve((t) => [-2.35 - 0.65 * Math.sin(PI * t), -0.65 * Math.cos(PI * t)], 12)], 0.16, y); for (const s of [-1, 1]) { part(w, 'ecopump', s * 1.65, y + 0.16, 0); w.tube('chrome', [[s * 2.78, y + 0.1, -0.3], [s * 2.78, y + 0.95, -0.3], [s * 2.78, y + 0.95, 0.3], [s * 2.78, y + 0.1, 0.3]], 0.035, 8); } }); return [[x - 1.65, z, 0], [x + 1.65, z, 0]]; }
export function chargers(w, x, z, n = 4, y = 0) { const W = 3.4; w.at(0, y - 0.05, 0, 0, () => w.bays(n, x - n * W / 2, z, 5.6, W, 'ecolime')); for (let i = 0; i < n; i++) { const X = x + (i - (n - 1) / 2) * W; part(w, 'ecocharger', X, y, z - 0.45); w.ring('ecolime', 0.205, 0.012, X, y + 1.41, z - 0.45 + 0.145, { seg: 28 }); } return w; }
export function totem(w, x, z, turn = 0) { return w.at(x, 0, z, turn, () => { part(w, 'ecototem', 0, 0, 0); for (const r of [0, PI]) w.at(0, 0, 0, r, () => { const m = r ? -1 : 1; mark(w, 0.78, 0, 6.75, 0.19); word(w, 'ecosky', 'sundew', 0.40, 0, 4.72, 0.175, 0.05); [['fuel', '1.49'], ['charge', '0.39']].forEach(([a, b], i) => { word(w, 'ecowhite', a, 0.135, -0.50, 2.99 - i * 0.85, 0.187, 0.02); word(w, 'ecowarm', b, 0.255, 0.42, 2.93 - i * 0.85, 0.187, 0.02); }); word(w, 'ecolime', '24 h', 0.26, 0.05 * m, 4.06, 0.175, 0.04); w.tube('ecolime', [[-1.155 * m, 0.4], [-1.225 * m, 3], [-1.205 * m, 6], [-1.085 * m, 7.6], [-0.725 * m, 8.76], [-0.10 * m, 9.42]].map(([a, b]) => [a, b, 0.1]), 0.022, 5); }); }); }

// ---- the store: its front at z, the middle of it at x; bays of 3 m between corners 3 m round, `deep` of them down each side ----
const R0 = 3, UP = 0.12;
const plan = (a, b, o = 0, n = 8) => [[1, 1, 0], [1, -1, PI / 2], [-1, -1, PI], [-1, 1, 1.5 * PI]].flatMap(([sx, sz, from]) => Array.from({ length: n + 1 }, (_, i) => { const t = from + PI / 2 * i / n; return [sx * a + (R0 + o) * Math.sin(t), sz * b + (R0 + o) * Math.cos(t)]; }));
export function store(w, { bays = 4, deep = 1, x = 0, z = 0, green = -1 } = {}) { const a = bays * 1.5, b = deep * 1.5, D = 2 * b + 2 * R0, W = 2 * a + 2 * R0, door = Math.floor(bays / 2) - (bays % 2 ? 0 : 1), F = b + R0, r = rnd(bays * 7 + 1);
  return w.at(x, 0, z - F, 0, () => {
    w.plan('concrete', plan(a, b, 1.25), UP - 0.02 + 0.3, -0.3); w.plan('white', plan(a, b, 0.05), 0.02, UP - 0.02);
    for (let i = 0; i < bays; i++) part(w, i === door ? 'ecodoor' : 'ecowall', (i + 0.5) * 3 - a, UP, F); const sheet = (wears, W_, H, X, Y, Z, turn) => w.put(wears, () => new THREE.PlaneGeometry(W_, H).rotateY(turn).translate(X, Y + H / 2, Z));
    for (const s of [-1, 1]) { w.at(s * a, UP, b, s > 0 ? 0 : -PI / 2, () => { part(w, 'ecocorner', 0, 0, 0); w.fine(() => w.put('ecopane', () => new THREE.CylinderGeometry(2.97, 2.97, 3.36, 14, 1, true, 0, PI / 2).translate(0, 0.14 + 1.68, 0))); w.afar(() => w.put('ecoroom', () => new THREE.CylinderGeometry(2.97, 2.97, 3.36, 5, 1, true, 0, PI / 2).translate(0, 0.14 + 1.68, 0))); });
      // its sides: green on the one (green: -1 or 1), slats on the other; the corners behind are three flat pieces each
      for (let i = 0; i < deep; i++) part(w, s === green ? 'ecogreen' : 'ecoslats', s * (a + R0), UP, (i + 0.5) * 3 - b, s * PI / 2); for (let i = 0; i < 3; i++) { const t = s * (PI / 2 + PI / 12 + i * PI / 6), q = R0 * Math.cos(PI / 12); part(w, 'ecoslats', s * a + q * Math.sin(t), UP, -b + q * Math.cos(t), t, { size: [0.522, 1, 1] }); } }
    for (let i = 0; i < bays; i++) part(w, 'ecoslats', (i + 0.5) * 3 - a, UP, -F, PI);
    w.fine(() => sheet('ecopane', 2 * a, 3.36, 0, UP + 0.14, F - 0.03, 0)); w.afar(() => sheet('ecoroom', 2 * a, 3.36, 0, UP + 0.14, F - 0.03, 0));
    // the shell's edge all round, the planted roof within it, the line of light under its lip
    for (const [n, X, Z, t] of [[bays, 0, b, 0], [bays, 0, -b, PI]]) for (let i = 0; i < n; i++) part(w, 'ecolip', X + (i + 0.5) * 3 - a, UP, Z + (t ? -R0 : R0), t); for (const s of [-1, 1]) for (let i = 0; i < deep; i++) part(w, 'ecolip', s * (a + R0), UP, (i + 0.5) * 3 - b, s * PI / 2);
    [[1, 1, 0], [1, -1, PI / 2], [-1, -1, PI], [-1, 1, -PI / 2]].forEach(([sx, sz, t]) => part(w, 'ecolipround', sx * a, UP, sz * b, t)); w.plan('leaf', plan(a, b, -0.15), 0.22, UP + 4.28);
    const nx = bays + 2, nz = deep + 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cx = i === 0 || i === nx - 1, cz = j === 0 || j === nz - 1, k = cx && cz ? 0.62 : 1, X = (i + 0.5) * 3 - a - R0, Z = (j + 0.5) * 3 - F; part(w, 'ecoroof', X - (k < 1 ? Math.sign(X) * 0.56 : cx ? Math.sign(X) * 0.12 : 0), UP + 4.45, Z - (k < 1 ? Math.sign(Z) * 0.56 : cz ? Math.sign(Z) * 0.12 : 0), Math.floor(r() * 4) * PI / 2, { size: k < 1 ? k : 1 }); }
    const edge = plan(a, b, 1.10, 6).map(([p, q]) => [p, UP + 3.585, q]); w.tube('ecolime', [...edge, edge[0]], 0.022, 5);
    // the room: a white ceiling with long lamps, coolers along the back, shelves, the counter by the right wall
    w.sky = 0.55; w.fine(() => { w.put('soffit', () => { const s = new THREE.Shape(plan(a, b, -0.06).map(([p, q]) => new THREE.Vector2(p, q))); return new THREE.ShapeGeometry(s).rotateX(PI / 2).translate(0, UP + 3.56, 0); });
      for (let j = 0; j < nz; j++) w.box('ceiling', 2 * a + 2.4, 0.03, 0.16, 0, UP + 3.5, (j + 0.5) * 3 - F); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const c = (i === 0 || i === nx - 1) && (j === 0 || j === nz - 1); part(w, 'ecotile', ((i + 0.5) * 3 - a - R0) * (c ? 0.94 : 1), UP + 0.012 - (c ? 0.004 : 0), ((j + 0.5) * 3 - F) * (c ? 0.9 : 1), 0, { size: c ? [0.8, 1, 0.8] : 1 }); }
      w.box('soffit', 2 * a + 0.1, 3.5, 0.06, 0, UP, -F + 0.12); for (const s of [-1, 1]) w.box('soffit', 0.06, 3.5, 2 * b + 0.1, s * (a + R0 - 0.13), UP, 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const t = s * (PI / 2 + PI / 12 + i * PI / 6), q = R0 * Math.cos(PI / 12) - 0.13; w.box('soffit', 1.47, 3.5, 0.06, s * a + q * Math.sin(t), UP, -b + q * Math.cos(t), { ry: t }); }
      w.box('ecolime', 2 * a + 1.2, 0.5, 0.02, 0, UP + 2.72, -F + 0.17);
      const cool = Math.floor((2 * a + 0.8) / 3); for (let i = 0; i < cool; i++) { const X = (i - (cool - 1) / 2) * 3; part(w, 'ecocooler', X, UP + 0.015, -F + 0.95); for (let k = 0; k < 4; k++) w.box('ceiling', 0.62, 0.02, 0.03, X - 1.125 + k * 0.75, UP + 2.05, -F + 0.86); }
      const row = Math.max(1, Math.floor((2 * a - 0.5) / 2.9)); for (let j = 0; j <= deep; j++) for (let i = 0; i < row; i++) part(w, 'ecoshelf', (i - (row - 1) / 2) * 2.9 - 1.0, UP + 0.015, F - 3.7 - j * 2.3); part(w, 'ecocounter', a + 1.35, UP + 0.015, 0.2, -PI / 2); word(w, 'ecowhite', 'sundew', 0.26, 0, UP + 2.85, -F + 0.185, 0.02); }); w.sky = 1;
    // the word stands on the lip, the mark beside it
    const h = 0.92, L = wideOf('sundew', h), X = -a + 0.4 + L / 2 + 1.4, Y = UP + 4.68; w.box('chrome', L + 2.4, 0.05, 0.05, X - 1.0, Y - 0.06, F + 0.5); for (let i = 0; i < 6; i++) w.box('chrome', 0.04, 0.3, 0.04, X - 1.0 + (i / 5 - 0.5) * (L + 2.2), Y - 0.33, F + 0.5); word(w, 'ecowhite', 'sundew', h, X, Y, F + 0.44); mark(w, 0.85, X - L / 2 - 1.15, Y + 0.80, F + 0.45);
    for (const X_ of [(door + 0.5) * 3 - a - 2.1, (door + 0.5) * 3 - a + 2.1]) part(w, 'ecobowl', X_, UP, F + 0.72, X_, { size: 0.86 }); }); }

// ---- a whole one ----
const pave = (w, x, y, z, turn) => part(w, 'ecopave', x, y, z, turn * PI / 2, { near: true });
export const SIZES = { small: { bays: 2, deep: 1, petals: [[0, 12, 0]], court: [21, 18] }, middle: { bays: 4, deep: 1, petals: [[-4.15, 12.5, 0], [4.15, 12.5, 0.45]], court: [30, 18] }, broad: { bays: 3, deep: 2, petals: [[-8.3, 12.5, 0.45], [0, 12.5, 0], [8.3, 12.5, 0.45]], court: [39, 18] }, large: { bays: 6, deep: 2, petals: [[-4.15, 12.5, 0], [4.15, 12.5, 0.45], [-4.15, 21.5, 0.45], [4.15, 21.5, 0]], court: [33, 27] } };
export function station(w, size = 'middle', { chargers: posts = size === 'small' ? 2 : 4, side = 1, sign = true } = {}) { const Z = SIZES[size]; if (!Z) throw new Error(`eco: a station is ${Object.keys(SIZES).join(', ')}, not "${size}"`); const { bays, deep, petals, court: [cw, cd] } = Z, a = bays * 1.5 + 3, top = 0.085, z0 = 1.2, C = { x: 0, z: z0 + cd / 2, w: cw, d: cd }, back = -(deep * 3 + 6), pumps = [], lamps = [], warm = [1, 0.94, 0.82];
  store(w, { bays, deep, green: -side });
  // the floor under the petals: plates near by, one slab from afar
  w.box('concrete', cw, 0.4, cd, C.x, top - 0.42, C.z); (w.floors ||= []).push({ ...C, y: top }); const nx = Math.round(cw / 3), nz = Math.round(cd / 3); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) pave(w, C.x + ((i + 0.5) / nx - 0.5) * cw, top, C.z + ((j + 0.5) / nz - 0.5) * cd, (i * 7 + j * 3) % 4);
  const front = Math.max(...petals.map((p) => p[1])); for (const [x, z, up] of petals) { petal(w, x, z, up); if (z === front) word(w, 'ecowhite', 'sundew', 0.50, x, 5.36 * (1 + up / 5.2), z + 4.22, 0.08); pumps.push(...island(w, x, z, top)); lamps.push({ at: [x, 3.3, z + 0.9], power: 2.8, reach: 16, colour: warm }); }
  const r = rnd(9); for (const [x, z] of pumps) for (const s of [-1, 1]) { stain(w, 'drips', x + (r() - 0.5), z + s * (1.9 + 0.5 * r()), 0.9 + 0.7 * r(), r() * 6.28, 0.5); if (r() < 0.4) stain(w, 'oil', x + (r() - 0.5), z + s * (2.3 + 0.4 * r()), 0.8 + 0.5 * r(), r() * 6.28, 0.35); }
  // still water along the green wall, a bench by it; bins in green; posts for cars that charge at the right, the sign by the road
  const px = side * (-a - 3.4), pz = back / 2 - 0.4, pl = -back - 1.6; w.box('white', 3.4, 0.42, pl, px, -0.12, pz); w.box('pool', 3.0, 0.02, pl - 0.4, px, 0.302, pz); for (const e of [-1, 1]) { w.box('white', 0.2, 0.10, pl, px + e * 1.6, 0.29, pz); w.box('white', 3.4, 0.10, 0.2, px, 0.29, pz + e * (pl / 2 - 0.1)); } for (let i = 0; i < 3; i++) part(w, 'ecobowl', px - side * 2.6, 0, pz + (i - 1) * 2.6, i * 2, { size: 1.15 + 0.2 * (i % 2) });
  put(w, 'bench', -a + 1.6, 1.55, 0, { y: 0.1, paint: 'green' }); for (const [x, z] of petals) put(w, 'bin', x, z + 1.05, 0, { y: top, paint: 'green' }); const Q = { x: side * (a + 4 + posts * 1.7), z: z0 - 4.5, w: posts > 2 ? 15 : 9, d: 9 }; w.box('concrete', Q.w, 0.4, Q.d, Q.x, top - 0.42, Q.z); w.floors.push({ ...Q, y: top }); for (let i = 0; i < Q.w / 3; i++) for (let j = 0; j < 3; j++) pave(w, Q.x + (i + 0.5) * 3 - Q.w / 2, top, Q.z + (j - 1) * 3, (i * 3 + j) % 4); petal(w, Q.x, -6.6, 0); chargers(w, Q.x, -4.9, posts, top); const T = [-cw / 2 - 3.2, z0 + cd + 1.2]; if (sign) { totem(w, T[0], T[1], 0.45); for (const s of [-1, 1]) part(w, 'ecobowl', T[0] + s * 2.4, 0, T[1] + 0.2 * s, s, { size: 1.1 }); lamps.push({ at: [T[0] + 1, 4, T[1] + 3], power: 0.7, reach: 13, colour: [0.9, 1, 0.8] }); }
  const F = back / 2; for (let i = 0; i < Math.min(4, bays); i++) lamps.push({ at: [(i - (Math.min(4, bays) - 1) / 2) * (2 * a - 5) / Math.min(4, bays), 2.75, F + (i % 2 ? 1.2 : -1.2)], power: deep > 1 ? 4.2 : 2.4, reach: deep > 1 ? 14 : 10, colour: [1, 0.96, 0.88] }); lamps.push({ at: [0, 3.0, 2.6], power: 1.6, reach: 13, colour: warm }, { at: [Q.x, 3, -3.9], power: 2.4, reach: 14, colour: warm });
  return { lamps, paved: [C, Q], pumps, feet: [{ x: 0, z: (back + z0 + cd) / 2, w: 2 * a + 2 * posts * 3.4 + 20, d: z0 + cd - back + 6 }] }; }
