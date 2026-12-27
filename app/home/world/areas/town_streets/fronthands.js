// app/home/world/areas/town_streets/fronthands.js: THE HANDS THE MAIN STREET'S FRONTS ARE BUILT WITH: walls with deep openings, sashes with a curtained room behind, shop windows with goods in them and a shop behind, cornices on
// scrolled brackets, awnings, painted boards and hung ones. What they wear is said in fitted.js names; panes are worn.js clearpane. The frame: the middle of a front at the ground, +z to the street, +x to the right seen from it.
//   quad(w, wears, a, b, c, d)          a flat piece, its corners against the clock seen from where it is seen          light(w, k, fn)   what fn puts down gets so much of the light
//   wall(w, wears, pts, holes, t)       a front of that outline with holes [[x, y]...] cut through it
//   sash(w, x, y, wide, high, o)        a window upstairs, all but its hole: o { trim, head: 'brick' | 'stone' | 'none', at: how far back, lit, look: a number that says curtains and blind }    -> its hole
//   shopfront(w, x0, x1, h, trim, o)    a shop window with its door set back in it, and the shop behind: o { door: x, goods: a shelf of frontpanels.js, lit, shut, sign: a word on the glass }    -> its hole
//   room(w, box, goods, lit)            a shop: four walls, shelves, a counter, lamps          pane(w, x0, y0, x1, y1, z)
//   crown(w, W, y, trim, deep)          a pressed tin cornice whose underside is at y            awning(w, x0, x1, y, out, cloth, other)
//   letters(w, paint, text, h, x, y, z, d)   as a flat brush leaves them            board(w, text, x, y, L, high, ground, paint)            hung(w, text, x, y, ground, paint, tube, h)     bill(w, x, y, z)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { strokes } from '../stops/parts.js';
import { tag } from './worn.js';

export const F = 0.16, T = 0.42, PANE = -0.24, BACK = 4.4;   // m: the pavement's top; a front wall's thickness; how far a pane sits in it; where the house behind the front begins: so deep is a shop one sees into
const PI = Math.PI;
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], arch = (x, y0, half, spring) => [[x - half, y0], [x + half, y0], ...Array.from({ length: 15 }, (_, i) => [x + half * Math.cos(i * PI / 14), spring + half * Math.sin(i * PI / 14)])];
export const spread = (from, to, about) => { const n = Math.max(1, Math.round((to - from) / about)); return Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n); };
export const light = (w, k, fn) => { const was = w.sky; w.sky = k; fn(); w.sky = was; };
export const quad = (w, wears, a, b, c, d) => w.put(wears, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3)); g.computeVertexNormals(); return g; });
export const wall = (w, wears, pts, holes, t = T) => w.put(wears, () => new THREE.ExtrudeGeometry(w.outline(pts, holes), { depth: t, bevelEnabled: false }).translate(0, 0, -t));
export const pane = (w, x0, y0, x1, y1, z = PANE) => tag(w, 'clearpane', new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z));
const flat = (w, wears, x0, y0, x1, y1, z) => quad(w, wears, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
const some = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

// the inside of a box, five sides of it: what one sees through an opening in its front
function hollow(w, [x0, y0, z0, x1, y1, z1], { back, side, floor, top }, k) {
  light(w, 0.55 * k, () => flat(w, back, x0, y0, x1, y1, z0));
  light(w, 0.62 * k, () => { quad(w, side, [x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]); quad(w, side, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]); });
  light(w, 0.75 * k, () => quad(w, floor, [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0])); light(w, 0.6 * k, () => quad(w, top, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1])); }

export function sash(w, x, y, wide, high, { trim = 'white', head = 'brick', at = -0.27, lit = false, look = 1, stone = 'sill', bars = false } = {}) {
  const a = x - wide / 2, b = x + wide / 2, h = high, t = `trim:${trim}`, on = lit ? '@in' : '', s = (n) => some(look * 3.7 + n);
  pane(w, a, y, b, y + h, at); for (const k of [-1, 1]) w.box(t, 0.09, h, 0.12, x + k * (wide / 2 - 0.045), y, at + 0.05); for (const [v, d, o] of [[0, 0.1, 0.05], [h / 2 - 0.035, 0.07, 0.065], [h - 0.09, 0.09, 0.05]]) w.box(t, wide, d, 0.09, x, y + v, at + o);
  if (bars) { w.box(t, 0.03, h, 0.04, x, y, at + 0.02); for (const v of [0.25, 0.75]) w.box(t, wide, 0.03, 0.04, x, y + v * h, at + 0.02); }
  // behind it: a blind drawn some way, two curtains, a papered room nobody lit, or somebody did
  const down = s(1) < 0.25 ? 0 : 0.2 + 0.55 * s(2), cloth = ['cream', 'stucco', 'white', 'red', 'sky'][Math.floor(s(3) * 4.99)], open = 0.2 + 0.16 * s(4), z = at - 0.09; if (down) light(w, 0.62, () => flat(w, `canvas:cream${on}`, a + 0.06, y + h * (1 - down), b - 0.06, y + h - 0.02, at - 0.045));
  light(w, 0.5, () => { flat(w, `curtain:${cloth}${on}`, a, y, a + wide * open, y + h, z); flat(w, `curtain:${cloth}${on}`, b - wide * (0.52 - open), y, b, y + h, z); }); hollow(w, [a - 0.26, y - 0.5 - 0.1 * s(7), at - 1.7 - 0.1 * s(9), b + 0.26, y + h + 0.24 + 0.1 * s(8), at - 0.16], { back: `paper${on}`, side: `paper${on}`, floor: `boards${on}`, top: `ceiling:cream${on}` }, lit ? 0.5 : 0.2);
  // its head and its sill
  if (stone) { w.box(stone, wide + 0.34, 0.15, 0.4, x, y - 0.14, -0.06); for (const k of [-1, 1]) w.box(stone, 0.15, 0.11, 0.12, x + k * (wide / 2 + 0.02), y - 0.25, 0.05); }
  if (head === 'stone') { w.box(stone, wide + 0.42, 0.32, 0.12, x, y + h - 0.012, 0.045); w.box(stone, 0.2, 0.4, 0.16, x, y + h - 0.02, 0.05); }
  if (head === 'brick') for (let i = -4; i <= 4; i++) { const key = i % 4 === 0, lean = i * 0.075, X = x + i * (wide + 0.2) / 8.4, tall = key ? (i ? 0.42 : 0.5) : 0.37; w.box(key ? 'sill' : 'soldier', key ? 0.15 : 0.125, tall, key ? 0.09 : 0.05, X + Math.sin(lean) * tall / 2, y + h - 0.012, key ? 0.036 : 0.02, { rz: -lean }); }
  return rect(a, y, b, y + h); }

// ---- the shop ----
const KEEPS = { bottles: 'tins', tins: 'bottles', shoes: 'shoes', hats: 'clothes', tools: 'jars', music: 'music', cups: 'bottles', papers: 'papers', clothes: 'clothes', jars: 'tools' };   // what lies on the side walls
export function room(w, [x0, y0, z0, x1, y1, z1], goods, lit = true, seed = 1) { const on = lit ? '@in' : '', k = lit ? 1 : 0.4, L = x1 - x0, top = Math.min(y1 - 0.25, y0 + 2.75);
  hollow(w, [x0, y0, z0, x1, y1, z1], { back: `paper${on}`, side: `paper${on}`, floor: `boards${on}`, top: `ceiling:cream${on}` }, k); if (!goods) return;
  light(w, 0.72 * k, () => { const m = (x0 + x1) / 2, z = z0 + 0.32; if (L > 6.4) { flat(w, goods + on, x0, y0 + 0.75, m, top, z); flat(w, (KEEPS[goods] || goods) + on, m, y0 + 0.75, x1, top, z); } else flat(w, goods + on, x0, y0 + 0.75, x1, top, z); w.box(`varnish${on}`, L, 0.1, 0.42, m, top, z0 + 0.2); w.box(`stall:brown${on}`, L, 0.75, 0.42, m, y0, z0 + 0.21); });
  light(w, 0.6 * k, () => { const g = (KEEPS[goods] || goods) + on, a = z0 + 0.5, b = z1 - 1.3; if (b - a > 0.8) { quad(w, g, [x0 + 0.3, y0 + 0.6, b], [x0 + 0.3, y0 + 0.6, a], [x0 + 0.3, top - 0.3, a], [x0 + 0.3, top - 0.3, b]); quad(w, g, [x1 - 0.3, y0 + 0.6, a], [x1 - 0.3, y0 + 0.6, b], [x1 - 0.3, top - 0.3, b], [x1 - 0.3, top - 0.3, a]); for (const [x, e] of [[x0, 1], [x1, -1]]) w.box(`varnish${on}`, 0.3, top - 0.3 - y0, 0.04, x + e * 0.15, y0, b); } });
  // the counter, a till on it; lamps on cords
  const c = x0 + L * (0.36 + 0.28 * some(seed)), l = Math.min(3.6, L * 0.5); light(w, 0.85 * k, () => { w.box(`stall:brown${on}`, l, 0.92, 0.6, c, y0, z0 + 1.35); w.box(`varnish${on}`, l + 0.12, 0.05, 0.72, c, y0 + 0.92, z0 + 1.35); w.box(`iron:gold${on}`, 0.36, 0.3, 0.34, c + l * 0.28, y0 + 0.97, z0 + 1.35); w.box(`iron:gold${on}`, 0.3, 0.12, 0.1, c + l * 0.28, y0 + 1.27, z0 + 1.28); });
  for (const x of spread(x0, x1, 3.2).slice(1).map((v, i, a) => v - L / a.length / 2)) { w.box('iron:black', 0.014, 0.75, 0.014, x, y1 - 0.75, z0 + 1.9); if (lit) w.ball('globe', 0.13, x, y1 - 0.85, z0 + 1.9, 1); else w.ball('enamel', 0.13, x, y1 - 0.85, z0 + 1.9, 1); } }

// what stands in the window: a step with cloth over it, a low rack of the goods, boxes before it. depth: from the glass in
function display(w, a, b, y, goods, on, k, seed) { const l = b - a, x = (a + b) / 2, s = (n) => some(seed * 5.1 + a * 1.7 + n), cloth = ['red', 'green', 'cream', 'teal', 'brown'][Math.floor(s(0) * 4.99)];
  light(w, 0.8 * k, () => { w.box(`varnish${on}`, l, 0.06, 0.95, x, y - 0.06, PANE - 0.5); w.box(`canvas:${cloth}${on}`, l * 0.9, 0.22, 0.4, x, y, PANE - 0.68); });
  if (goods === 'cups') { light(w, 0.8 * k, () => { const h = 1.0; flat(w, `curtain:cream${on}`, a, y, x - 0.06, y + h, PANE - 0.12); flat(w, `curtain:cream${on}`, x + 0.05, y, b, y + h, PANE - 0.12); w.box(`iron:gold${on}`, l, 0.025, 0.025, x, y + h, PANE - 0.11); }); return; }
  light(w, 0.9 * k, () => { const n = Math.max(1, Math.round(l / 1.3)); for (let i = 0; i < n; i++) if (s(i + 9) < 0.72) { const c = a + (i + 0.5) * l / n, q = Math.min(0.5, l / n * 0.42), h = 0.42 + 0.3 * s(i + 3); flat(w, `${goods}${on}`, c - q, y + 0.22, c + q, y + 0.22 + h, PANE - 0.62); }
    for (let i = 0, e = a + 0.15; e < b - 0.25; i++) { const q = 0.12 + 0.16 * s(i + 20), h = 0.1 + 0.2 * s(i + 40); if (s(i + 60) < 0.75) w.box(`goods${on}`, q, h, 0.14, e + q / 2, y, PANE - 0.24 - 0.12 * s(i + 80), { ry: 0.5 * (s(i + 90) - 0.5) }); e += q + 0.06 + 0.2 * s(i + 70); } }); }

export function shopfront(w, x0, x1, h, trim, { door = 0, goods = 'tins', shut = false, lit = !shut, sign = '', wood = null, seed = x0 * 1.3 + x1 } = {}) {
  const R = 0.82, D = 0.53, IN = -1.25, foot = F + 0.62, head = F + 2.5, t = wood || `trim:${trim}`, on = lit ? '@in' : '', k = lit ? 1 : 0.35, mid = (x0 + x1) / 2, z = PANE;
  room(w, [x0 + 0.02, F + 0.01, -BACK + 0.06, x1 - 0.02, F + h - 0.02, z - 0.06], shut ? null : goods, lit, seed);
  for (const [a, b] of [[x0, door - R], [door + R, x1]]) { const l = b - a, x = (a + b) / 2; if (l < 0.3) continue;
    w.box(`stall:${trim}`, l, 0.56, 0.14, x, F, z); w.box(t, l, 0.07, 0.26, x, foot - 0.07, z + 0.03); w.box('smooth', l, 0.1, 0.2, x, F - 0.02, z + 0.03); pane(w, a, foot, b, head, z);
    for (const e of spread(a, b, 1.9)) { w.box(t, 0.085, head - foot, 0.13, Math.max(a + 0.045, Math.min(b - 0.045, e)), foot, z + 0.02); } light(w, 0.5, () => w.box(t, l, 0.62, 0.03, x, F, z - 0.09)); if (!shut) display(w, a, b, foot + 0.01, goods, on, k, seed);
    if (sign && l > 1.7) letters(w, 'gold', sign, Math.min(0.2, 0.5 * l / strokes(sign, 1).wide), x, foot + 1.12, z + 0.006, 0.004); if (some(seed + a) < 0.7) bill(w, a + 0.32, foot + 0.12, z + 0.004, 0.36);
    if (shut) for (let i = 0; i < 4; i++) w.box('h.raw', l + 0.12, 0.2, 0.035, x, foot + 0.1 + i * 0.46, z + 0.1, { rz: 0.035 * (some(seed + i) - 0.5) }); }
  // the way in: splayed panes, a tiled floor, the door
  for (const s of [-1, 1]) { const a = [door + s * R, z], b = [door + s * D, IN], P = (p, y) => [p[0], y, p[1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2(b[0] - a[0], b[1] - a[1]) + (s > 0 ? -PI / 2 : PI / 2);
    w.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, { ry: turn + PI }, () => { w.box(`stall:${trim}`, L, 0.6, 0.06, 0, F, 0); w.box(t, L, 0.05, 0.12, 0, foot - 0.05, 0); pane(w, -L / 2, foot, L / 2, head, 0); for (const e of [-1, 1]) w.box(t, 0.07, head - foot, 0.08, e * (L / 2 - 0.035), foot, 0); });
    w.box(t, 0.12, head - F, 0.12, door + s * R, F, z + 0.01); void P; }
  quad(w, 'tiles', [door - R, F + 0.035, 0.02], [door + R, F + 0.035, 0.02], [door + D, F + 0.035, IN], [door - D, F + 0.035, IN]); light(w, 0.55, () => quad(w, 'ceiling:cream', [door - D, head - 0.015, IN], [door + D, head - 0.015, IN], [door + R, head - 0.015, z], [door - R, head - 0.015, z]));
  light(w, 0.72, () => { flat(w, `${shut ? 'olddoor' : 'shopdoor'}:${trim}`, door - 0.49, F + 0.03, door + 0.49, F + 2.32, IN); w.box(t, 1.06, 0.2, 0.08, door, F + 2.32, IN); for (const s of [-1, 1]) w.box(t, 0.07, 2.36, 0.09, door + s * 0.52, F, IN + 0.01); }); if (!shut) { pane(w, door - 0.36, F + 1.04, door + 0.36, F + 2.18, IN + 0.012); bill(w, door - 0.02, F + 1.3, IN + 0.014, 0.24); }
  // small panes over all of it
  w.box(t, x1 - x0, 0.15, 0.24, mid, head, z + 0.03); w.box(t, x1 - x0, 0.09, 0.14, mid, F + h - 0.09, z + 0.02); pane(w, x0, head + 0.15, x1, F + h, z); for (const e of spread(x0, x1, 0.62)) w.box(t, 0.045, h - 2.65, 0.09, e, head + 0.15, z + 0.01);
  for (const s of [-1, 1]) w.box(t, 0.09, h, 0.2, s > 0 ? x1 - 0.045 : x0 + 0.045, F, z + 0.02); return rect(x0, F, x1, F + h); }

// ---- what hangs over ----
const scroll = (y, high, out) => [[0, y], [out * 0.16, y], [out * 0.3, y + high * 0.1], [out * 0.34, y + high * 0.3], [out * 0.42, y + high * 0.48], [out * 0.7, y + high * 0.6], [out * 0.95, y + high * 0.72], [out, y + high * 0.86], [out, y + high], [0, y + high]];
export const bracket = (w, wears, x, y, high, out, wide = 0.15) => w.put(wears, () => new THREE.ExtrudeGeometry(w.outline(scroll(y, high, out)), { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2).rotateY(-PI / 2).translate(x, 0, 0));
export function crown(w, W, y, trim, deep = 0.6, every = 1.5) { const t = `iron:${trim}`; w.box(`cornice:${trim}`, W, 0.62, 0.1, 0, y - 0.62, 0.05); w.box(t, W, 0.07, 0.17, 0, y - 0.68, 0.085); light(w, 0.8, () => w.box(t, W + 0.04, 0.12, deep, 0, y, deep / 2)); w.box(t, W + 0.16, 0.13, deep + 0.1, 0, y + 0.12, deep / 2 + 0.05); w.box(t, W + 0.08, 0.08, deep - 0.04, 0, y + 0.25, deep / 2 - 0.02);
  for (const x of spread(-W / 2 + 0.12, W / 2 - 0.12, every)) bracket(w, t, x, y - 0.66, 0.66, deep * 0.86); }
export function awning(w, x0, x1, y, out, cloth, other = null) { const n = other ? Math.max(3, Math.round((x1 - x0) / 0.55)) | 1 : Math.max(2, Math.round((x1 - x0) / 1.4)), k = (x1 - x0) / n, drop = out * 0.5, sag = 0.05;
  for (let i = 0; i < n; i++) { const a = x0 + i * k, b = a + k, c = `canvas:${i % 2 && other ? other : cloth}`, m = [y - drop / 2 - sag, out / 2]; for (const [p, q] of [[[y, 0.03], m], [m, [y - drop, out]]]) { quad(w, c, [a, q[0], q[1]], [b, q[0], q[1]], [b, p[0], p[1]], [a, p[0], p[1]]); light(w, 0.5, () => quad(w, c, [a, p[0] - 0.015, p[1]], [b, p[0] - 0.015, p[1]], [b, q[0] - 0.015, q[1]], [a, q[0] - 0.015, q[1]])); }
    const lip = 0.2 + 0.05 * (i % 2), z = out + 0.004, Y = y - drop; w.put(c, () => { const g = new THREE.BufferGeometry(), e = 5, pts = []; for (let j = 0; j < e; j++) { const u = (t) => [a + k * t, Y - lip + 0.09 * Math.abs(2 * t - 1) ** 2]; const [p, q] = [u(j / e), u((j + 1) / e)]; pts.push(p[0], p[1], z, q[0], q[1], z, q[0], Y, z, p[0], p[1], z, q[0], Y, z, p[0], Y, z, q[0], q[1], z - 0.012, p[0], p[1], z - 0.012, p[0], Y, z - 0.012, q[0], q[1], z - 0.012, p[0], Y, z - 0.012, q[0], Y, z - 0.012); } g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.computeVertexNormals(); return g; }); }
  for (const s of [x0 + 0.04, x1 - 0.04]) { w.tube('iron:black', [[s, y - drop - 0.1, 0.05], [s, y - drop, out]], 0.016, 5); w.tube('iron:black', [[s, y - 0.01, 0.04], [s, y - drop / 2 - sag - 0.02, out / 2], [s, y - drop - 0.02, out]], 0.012, 4); } w.box('iron:black', x1 - x0, 0.025, 0.025, (x0 + x1) / 2, y - drop - 0.02, out); }

// ---- words ----
// a flat brush's edge drawn along every stroke, wide across and thin down: uprights are heavy, bars thin, and a corner closes by itself
const brush = (a, b, w, h) => { const p = [a, b].flatMap(([x, y]) => [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]]).sort((q, r) => q[0] - r[0] || q[1] - r[1]); const half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (q[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (q[0] - out.at(-2)[0]) < 1e-9) out.pop(); out.push(q); } return out.slice(0, -1); }; return [...half(p), ...half([...p].reverse())]; };
export function letters(w, paint, text, h, x, y, z, d = 0.03) { const put = (pts) => w.put(`ink:${paint}`, () => { const g = new THREE.ExtrudeGeometry(w.outline(pts), { depth: d, bevelEnabled: false }); return (d > 0.01 ? g : new THREE.ShapeGeometry(w.outline(pts))).translate(x, y, z - (d > 0.01 ? d / 2 : 0)); });
  for (const l of strokes(text, h).lines) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]]; put(brush(a, b, 0.1 * h, 0.042 * h)); if (Math.abs(a[0] - b[0]) < 0.01) for (const [u, v] of [a, b]) if (v < 0.02 * h || v > 0.98 * h) put(brush([u - 0.1 * h, v], [u + 0.1 * h, v], 0.1 * h, 0.036 * h)); } }
// a name as large as it fits; ground: the board it stands on, null where it is painted on the wall itself
export function board(w, text, x, y, L, high, ground, paint) { const h = Math.min(high * 0.6, 0.84 * L / strokes(text, 1).wide); if (ground) { w.box(`signboard:${ground}`, L, high, 0.07, x, y, 0.035); for (const v of [y - 0.03, y + high - 0.03]) w.box(`trim:${paint}`, L + 0.06, 0.06, 0.12, x, v, 0.06); for (const s of [-1, 1]) w.box(`trim:${paint}`, 0.06, high, 0.12, x + s * L / 2, y, 0.06); } letters(w, paint, text, h, x, y + (high - h) / 2, ground ? 0.085 : 0.006, ground ? 0.03 : 0.008); }
export function hung(w, text, x, y, ground, paint, tube = null, h = 0.42) { const L = strokes(text, h).wide + 0.42, z = 0.35 + L / 2, H = h + 0.38; w.box(`signboard:${ground}`, 0.1, H, L, x, y, z); for (const v of [y - 0.02, y + H - 0.03]) w.box(`trim:${paint}`, 0.15, 0.05, L + 0.05, x, v, z); for (const e of [-1, 1]) w.box(`trim:${paint}`, 0.15, H, 0.05, x, y, z + e * L / 2);
  w.box('iron:black', 0.05, 0.05, L + 0.45, x, y + H + 0.1, z - 0.2); for (const e of [-0.32, 0.32]) w.box('iron:black', 0.02, 0.1, 0.02, x, y + H, z + e * L); w.tube('iron:black', [[x, y + H + 0.75, 0.02], [x, y + H + 0.13, z + L * 0.3]], 0.012, 4); w.ball('iron:black', 0.045, x, y + H + 0.125, z + L / 2 + 0.05, 1);
  for (const r of [1, -1]) w.at(x, 0, z, r * PI / 2, () => { letters(w, paint, text, h, 0, y + 0.18, 0.062, tube ? 0.02 : 0.02); if (tube) w.neon(`${tube}/cream`, text, h, 0, y + 0.18, 0.085, h * 0.028); }); }
export const bill = (w, x, y, z, wide = 0.42) => flat(w, 'bills', x - wide / 2, y, x + wide / 2, y + wide * 1.35, z);
