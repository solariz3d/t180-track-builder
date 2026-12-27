// app/home/world/props/stop.js: WHAT STANDS AT A FILLING STOP, made in Blender after photographs (tools/blender/props_stop/) and only stood here (made.js), by the same rule as shapes.js: foot at 0, front to +z.
//   put(w, 'pump', x, z, turn, { paint: 'red' })      and so all of them: pump, oldpump, icebox, bin, bench, pallet, case, bucket, bollard, yardlamp, signbox, canopy
// paint is only what a maker would paint for his customer (a pump's cap, an ice box's band, a roof's edge); the rest keeps the sheet's own colours. 'old red' is the same, sun-dead.
// What shines by night is the kit's own and joins what else shines there; what falls on the ground from it is one of the place's twelve lamps, for the place to give.
import { stand } from './made.js';
import { word } from './shapes.js';

const PI = Math.PI, sides = [-1, 1];
export const STOP = { file: 'props_stop/stop.glb', sheet: 'props_stop/stop', at: 36, k: { bench: 2.2 } };
const one = (w, node, o) => stand(w, STOP, node, o);

// a sign's box, wide x high, its foot at y, a face to either side: words on it in ink, one line or several
function box(w, { wide = 2, high = 1, y = 0, z = 0, paint = 'cream', text = '', ink = 'brown' }) { one(w, 'signbox', { y, z, size: [wide / 2, high, 1], paint }); const rows = Array.isArray(text) ? text : text ? [text] : [], each = high * 0.8 / Math.max(1, rows.length);
  for (const r of [0, PI]) w.at(0, y, z, r, () => rows.forEach((t, i) => word(w, ink, t, Math.min(each * 0.62, wide * 0.9 / (String(t).length * 0.9)), 0, high * 0.9 - each * (i + 0.5) - each * 0.31, 0.101))); }

// a roof over pumps, of any size: wide along x, deep along z, its ceiling at `under`, its edge `thick` high; posts [[x, z], ...]; lamps [along, across]: how many panels of light are set in its ceiling
function canopy(w, { wide = 12, deep = 7, under = 4.5, thick = 1, paint = 'orange', post = paint, posts = [[-wide / 4, 0], [wide / 4, 0]], lamps = [Math.max(1, Math.round(wide / 4)), Math.max(1, Math.round(deep / 4))] }) {
  const n = (l, by) => Math.max(1, Math.round(l / by)), run = (l, turn, out) => w.at(0, under, 0, turn, () => { const m = n(l, 2); for (let i = 0; i < m; i++) one(w, 'edge', { x: (i + 0.5) * l / m - l / 2, z: out, size: [l / m / 2, thick, 1], paint }); });
  w.fine(() => { run(wide, 0, deep / 2); run(wide, PI, deep / 2); run(deep, PI / 2, wide / 2); run(deep, -PI / 2, wide / 2);
    const a = n(wide, 2), b = n(deep, 2), sky = w.sky; w.sky = 0.7; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) one(w, 'ceiling', { x: (i + 0.5) * wide / a - wide / 2, y: under + 0.02, z: (j + 0.5) * deep / b - deep / 2, size: [wide / a / 2, 1, deep / b / 2] }); w.sky = sky;
    const c = n(wide, 4), d = n(deep, 4); for (let i = 0; i < c; i++) for (let j = 0; j < d; j++) one(w, 'deck', { x: (i + 0.5) * wide / c - wide / 2, y: under + thick * 0.9, z: (j + 0.5) * deep / d - deep / 2, turn: (i * 7 + j * 3) % 2 ? PI : 0, size: [wide / c / 4, 1, deep / d / 4] });
    for (let i = 0; i < lamps[0]; i++) for (let j = 0; j < lamps[1]; j++) { const x = ((i + 0.5) / lamps[0] - 0.5) * wide, z = ((j + 0.5) / lamps[1] - 0.5) * deep; one(w, 'lampframe', { x, y: under, z }); w.box('ceiling', 1.28, 0.03, 0.48, x, under - 0.02, z); } });
  // from afar a roof is a box with a pale belly and a dusty top
  w.afar(() => { w.box(paint, wide, thick, deep, 0, under, 0); w.box('white', wide - 0.3, 0.05, deep - 0.3, 0, under - 0.03, 0); w.box('grey', wide - 0.2, 0.05, deep - 0.2, 0, under + thick, 0); w.box('ceiling', wide * 0.8, 0.02, deep * 0.12, 0, under - 0.055, 0); });
  for (const [x, z] of posts) { one(w, 'post', { x, z, size: [1, (under + 0.05) / 4, 1], paint: post }); one(w, 'postfoot', { x, z, seen: 'mustard' }); } }

export const STOPS = {
  // seen from both sides; its two hoses hang at its right hand (+x)
  pump: { size: [1.0, 1.77, 0.6], make: (w, { paint = 'red' }) => { one(w, 'pump', { paint, seen: 'enamel' }); w.afar(() => w.box(paint, 1.02, 0.19, 0.62, 0, 1.6, 0)); } },
  // lit: the ball of light on its hat
  oldpump: { size: [0.66, 2.5, 0.66], make: (w, { paint = 'red', lit = true }) => { one(w, 'pump_old', { paint }); w.ball(lit ? 'globe' : 'enamel', 0.21, 0, 2.23, 0); } },
  icebox: { size: [1.75, 1.87, 0.8], make: (w, { paint = 'sky' }) => { one(w, 'icebox', { paint, seen: 'enamel' }); w.afar(() => w.box(paint, 1.79, 0.36, 0.05, 0, 1.5, 0.32)); } },
  bin: { size: [0.6, 1.2, 0.6], make: (w, { paint = 'green' }) => { one(w, 'bin', { paint }); } },
  bench: { size: [1.8, 0.94, 0.6], make: (w, { paint = 'green' }) => { one(w, 'bench', { paint }); } },
  pallet: { size: [1.2, 0.14, 1.1], lean: true, make: (w) => { one(w, 'pallet', { seen: 'timber' }); } },
  // the packing case, larger than the crate
  case: { size: [1.24, 1.2, 1.03], lean: true, make: (w) => { one(w, 'case', { seen: 'timber' }); } },
  bucket: { size: [0.31, 0.62, 0.31], make: (w) => { w.fine(() => one(w, 'bucket', { seen: 'white' })); } },
  bollard: { size: [0.26, 1.07, 0.26], make: (w, { paint = 'mustard' }) => { one(w, 'bollard', { paint }); } },
  // heads: how many, round the pole. The light on the ground is a lamp of the place, at [x, high - 0.3, z + 0.6]
  yardlamp: { size: [0.36, 7, 0.36], make: (w, { paint = 'grey', high = 7, heads = 1, lit = true }) => { one(w, 'lamppole', { size: [1, high / 7, 1], paint }); for (let i = 0; i < heads; i++) w.at(0, high - 0.1, 0, i * 2 * PI / heads, () => { one(w, 'lamphead', { seen: 'black' }); if (lit) w.box('ceiling', 0.32, 0.015, 0.5, 0, -0.088, 0.63); }); } },
  // a board on one post or two: wide x high, its foot at `foot`
  signbox: { size: [2, 3.2, 0.3], make: (w, { w: wide = 2, h: high = 1, foot = 2.2, posts = wide > 2.6 ? 2 : 1, post = 'brown', ...o }) => { for (let i = 0; i < posts; i++) one(w, 'post', { x: posts > 1 ? (i - 0.5) * wide * 0.7 : 0, y: -0.3, size: [0.5, (foot + 0.32) / 4, 0.5], paint: post }); box(w, { wide, high, y: foot, ...o }); } },
  canopy: { size: [12, 5.5, 7], make: canopy },
};
