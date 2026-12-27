// app/home/world/areas/town_streets/fitted.js: THE MAIN STREET'S SHAPES LAID ON THEIR BAKED SHEETS. What the hands put down (street.js Town) by a name this file knows is taken out of them and cut where a panel ends, so that brick,
// boards, stone and tin come out of pictures made in Blender: frontpanels.js, and of the houses' (panels.js) their lapped boards, bare wood and roofing iron. What it does not know (panes, lamps, tubes) stays with dress().
//   a name    '<panel>'  or  '<panel>:<paint>'      '...@in': inside a room somebody lights after dusk        the old names ('brick', 'white', 'timber') are read as they are meant: OLD, or a painted board
//   await fitted(breathe, works, floor) -> { fronts, homes, rooms }     each { p, n, u, a, f, ix } as cloth.js clothShape takes it. A shape's own colour (Works.sky) says how much light comes to it
//   HOW a face lies on its panel:  wall: by where it stands, courses run on from shape to shape     strip: along its longest edge, drawn narrower if it must be     band: its foot on the panel's foot, a whole number of parts
//                                  whole: the panel once     walk: across the pavement from the wall to the kerb
import { FRONTS } from './frontpanels.js';
import { PANELS, SIDE } from './panels.js';

const IN = 1.5, SIDEWAYS = 7;   // dots a face keeps inside its panel; sideways more on a wall, or from far the next panel's colour shows as a line at every seam (up and down a course of bricks would be lost)
const WALL = ['ink', 'brick', 'painted', 'rock', 'redstone', 'smooth', 'paper', 'ceiling', 'tiles', 'boards', 'gravel', 'h.laps', 'h.raw', 'h.batten', 'h.tin', 'h.stucco'], BAND = { stall: 1.0667, cornice: 0.5333, soldier: 0.0889, bottles: 0.8, tins: 0.8, shoes: 0.8, hats: 1.2, tools: 2.4, music: 1.2, cups: 0.8, papers: 0.15, clothes: 2.4, jars: 0.8, goods: 0.2, canvas: 0.05, signboard: 0.05, kerb: 0.05 }, WHOLE = ['shopdoor', 'olddoor', 'curtain', 'bills'];
const FLOORS = new Set(['walk', 'kerb', 'tiles', 'sill']);   // they have their own dirt in their pictures; elsewhere sand lies at the foot
// letters: the painted board's own picture by where it stands, so that two strokes that lie over each other show one and the same; the middle of its strip, clear of its edges
const INK = [FRONTS.trim[0], FRONTS.trim[1] + 5, FRONTS.trim[2], 22, 3.2, 0.1375, 0];
const table = (name) => (name === 'ink' ? INK : name.startsWith('h.') ? PANELS[name.slice(2)] : FRONTS[name]);
// what the sheet's grey is times to be 1 (as fronts.py prints it)
const GREY = { painted: 2.05, cornice: 2.12, stall: 2.2, sign: 2, signboard: 2, ceiling: 2.05, shopdoor: 2.1, olddoor: 2.1, curtain: 2.4, canvas: 1.9, trim: 1.93, ink: 1.93, iron: 2.07, 'h.laps': 2.05, 'h.batten': 2.2, 'h.tin': 2.45, 'h.stucco': 2 };
// paints, linear; none is paler than this sun leaves a colour in
export const PAINTS = { white: [0.50, 0.47, 0.405], cream: [0.47, 0.375, 0.24], ochre: [0.42, 0.225, 0.055], brown: [0.115, 0.05, 0.027], teal: [0.032, 0.15, 0.15], mint: [0.225, 0.34, 0.275], coral: [0.42, 0.135, 0.085], mustard: [0.42, 0.25, 0.05], red: [0.30, 0.04, 0.027], green: [0.04, 0.115, 0.062], sky: [0.17, 0.29, 0.35], black: [0.025, 0.023, 0.022], grey: [0.235, 0.225, 0.205], stucco: [0.45, 0.30, 0.215], tin: [0.24, 0.085, 0.055], gold: [0.46, 0.29, 0.07], rust: [0.19, 0.085, 0.045], oxblood: [0.15, 0.042, 0.03] };
const OLD = { brick: 'brick', oldbrick: 'brick', concrete: 'smooth', sandstone: ['rock', [1.28, 0.98, 0.78]], oldstone: 'redstone', timber: 'h.grey', straw: ['h.grey', [1.5, 1.35, 1.05]], tin: 'h.tin:tin', gravel: 'gravel', black: 'iron:black', redgloss: 'iron:red' };
const NOON = 0.88;   // how much of its own brightness what is not painted keeps
const known = new Map();
function dressOf(full) {
  if (known.has(full)) return known.get(full); const [name, inside] = full.split('@'); let [panel, paint] = name.split(':'), tone = null, d = null;
  if (!table(panel)) { const o = OLD[panel]; if (o) { [panel, tone] = Array.isArray(o) ? o : [o, null]; if (panel.includes(':')) [panel, paint] = panel.split(':'); } else if (PAINTS[panel]) { paint = panel; panel = 'board'; } else panel = null; }
  if (panel) { if (paint && !PAINTS[paint]) throw new Error(`town: no paint "${paint}"`); const c = paint ? PAINTS[paint] : (tone || [1, 1, 1]).map((v) => v * (inside ? 1 : NOON)); d = { panel, paint: c, painted: !!paint, sheet: inside === 'in' ? 'rooms' : panel.startsWith('h.') ? 'homes' : 'fronts' }; }
  known.set(full, d); return d;
}
// a painted board with no panel named: by how high it stands
const boardOf = (high) => (high < 0.42 ? 'trim' : 'signboard');

function cut(pts, k, at, s) { const out = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], f = s * (p[k] - at), g = s * (q[k] - at); if (f >= -1e-6) out.push(p); if ((f > 1e-6 && g < -1e-6) || (f < -1e-6 && g > 1e-6)) { const t = f / (f - g); out.push(p.map((v, j) => v + (q[j] - v) * t)); } } return out.length < 3 ? [] : out; }
function each(poly, k, size, fn) { let lo = Infinity, hi = -Infinity; for (const p of poly) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } const a = Math.floor(lo / size + 1e-4), b = Math.ceil(hi / size - 1e-4); if (b - a <= 1) { fn(poly, a); return; } for (let i = a; i < b; i++) { let q = poly; if (i > a) q = cut(q, k, i * size, 1); if (q.length && i < b - 1) q = cut(q, k, (i + 1) * size, -1); if (q.length) fn(q, i); } }

// the pavement: which way is across it. Past the street's own width it is a side street's
const MID = 204, OUT = 12.2, NEAR = [[-93, 2.75], [7, 2.875], [107, 2.75]];
const across = (x, z) => { if (Math.abs(x - MID) <= OUT + 0.01) return [z, OUT - Math.abs(x - MID)]; const [d, h] = NEAR.reduce((a, b) => (Math.abs(z - b[0]) < Math.abs(z - a[0]) ? b : a)); return [x, h + 3 - Math.abs(z - d)]; };

// two triangles that make a four-sided piece are one again: half as many cuts
function whole([a, b]) { const same = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 1e-5, lone = b.filter((q) => !a.some((p) => same(p, q))); if (lone.length !== 1) return [a, b]; const i = a.findIndex((p) => !b.some((q) => same(p, q))); return i < 0 ? [a, b] : [[a[i], a[(i + 1) % 3], lone[0], a[(i + 2) % 3]]]; }

class Fitter {
  constructor(floor) { this.floor = floor; this.sets = Object.fromEntries(['fronts', 'homes', 'rooms'].map((k) => [k, { p: [], n: [], u: [], a: [], f: [], ix: [] }])); this.k = 0; }
  chance() { this.k = (this.k * 1.61803 + 0.3719) % 1; return this.k; }
  lay(d, panel, poly) { const c = this.sets[d.sheet], ix = WALL.includes(panel) ? SIDEWAYS : IN, [x, y, w, h, W, H] = table(panel), o = c.p.length / 3, k = d.painted ? GREY[panel] || 2 : 0, foot = d.sheet === 'rooms' || FLOORS.has(panel) ? -99 : this.floor(poly[0][0], poly[0][2]) + 0.16;
    for (const q of poly) { const g = Math.max(0, q[8]); c.p.push(q[0], q[1], q[2]); c.n.push(q[3], q[4], q[5]); c.u.push((x + ix + (w - 2 * ix) * Math.min(1, Math.max(0, q[6] / W))) / SIDE, 1 - (y + IN + (h - 2 * IN) * (1 - Math.min(1, Math.max(0, q[7] / H)))) / SIDE); c.a.push(d.paint[0] * g, d.paint[1] * g, d.paint[2] * g, k); c.f.push(foot); }
    for (let i = 2; i < poly.length; i++) c.ix.push(o, o + i - 1, o + i); }
  // poly's last three numbers: u, v in metres on endless panels, and its light
  tiles(d, panel, poly) { const [, , , , W, H, up] = table(panel); each(poly, 6, W, (a, i) => each(a, 7, H, (b, j) => this.lay(d, panel, b.map((q) => { const r = [...q], u = q[6] - i * W, v = q[7] - j * H; r[6] = i & 1 ? W - u : u; r[7] = !up && (j & 1) ? H - v : v; return r; })))); }
  shape(d, g) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, sides = new Map(), seed = this.chance(), tone = WALL.includes(d.panel) ? 1 : 0.95 + 0.1 * this.chance();
    for (let t = 0; t < P.length / 9; t++) { const i = 9 * t, e = [P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]], f = [P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n); if (l < 1e-9) continue; for (let k = 0; k < 3; k++) n[k] /= l;
      const key = `${Math.round(n[0] * 30)},${Math.round(n[1] * 30)},${Math.round(n[2] * 30)},${Math.round((n[0] * P[i] + n[1] * P[i + 1] + n[2] * P[i + 2]) * 40)}`; let s = sides.get(key); if (!s) sides.set(key, s = { n, tris: [] }); s.tris.push(t); }
    for (const { n, tris } of sides.values()) {
      const at = (t, k) => [P[9 * t + 3 * k], P[9 * t + 3 * k + 1], P[9 * t + 3 * k + 2]], light = (t, k) => C[4 * (3 * t + k)] * tone, own = (t, k) => [N[9 * t + 3 * k], N[9 * t + 3 * k + 1], N[9 * t + 3 * k + 2]];
      if (d.panel === 'walk') { for (const t of tris) { const all = [0, 1, 2].map((k) => { const p = at(t, k); return [...p, ...own(t, k), 0, 0, light(t, k)]; }); if (Math.abs(n[1]) < 0.7) { this.tiles({ ...d }, 'sill', all.map((q) => { const r = [...q]; r[6] = q[0] + q[2]; r[7] = Math.max(0, Math.min(0.35, q[1] - this.floor(q[0], q[2]) + 0.2)); return r; })); continue; }
        for (const part of [cut(cut(all, 0, MID - OUT, 1), 0, MID + OUT, -1), cut(all, 0, MID - OUT, -1), cut(all, 0, MID + OUT, 1)]) if (part.length) for (const half of [cut(part, 0, MID, 1), cut(part, 0, MID, -1)]) if (half.length) { const m = [0, 2].map((k) => half.reduce((s, q) => s + q[k], 0) / half.length), side = Math.abs(m[0] - MID) > OUT, q = half.map((p) => { const r = [...p], a = side ? [p[0], (() => { const [e, h] = NEAR.reduce((x, y) => (Math.abs(m[1] - y[0]) < Math.abs(m[1] - x[0]) ? y : x)); return h + 3 - Math.abs(p[2] - e); })()] : across(Math.max(MID - OUT, Math.min(MID + OUT, p[0])), p[2]); [r[6], r[7]] = a; r[6] += 200; return r; }); this.tiles(d, 'walk', q); } } continue; }
      // the face's own two ways: level and up for a wall; for what has a length, along its longest edge
      const wallish = WALL.includes(d.panel); let U, V; if (Math.abs(n[1]) > 0.85) U = [0, 0, 1]; else { const l = Math.hypot(n[0], n[2]); U = [n[2] / l, 0, -n[0] / l]; }
      if (!wallish && !WHOLE.includes(d.panel)) { const seen = new Map(), id = (p) => p.map((v) => Math.round(v * 500)).join(); for (const t of tris) for (let k = 0; k < 3; k++) { const a = at(t, k), b = at(t, (k + 1) % 3), [i, j] = [id(a), id(b)], e = i < j ? `${i}|${j}` : `${j}|${i}`; if (seen.has(e)) seen.set(e, null); else seen.set(e, [a, b]); } let far = 0, best = null; for (const e of seen.values()) if (e) { const l = Math.hypot(e[1][0] - e[0][0], e[1][1] - e[0][1], e[1][2] - e[0][2]); if (l > far + 1e-3) { far = l; best = e; } }
        if (best) { const w = best[1].map((v, k) => (v - best[0][k]) / far), banded = BAND[d.panel] && Math.abs(n[1]) < 0.85 && d.panel !== 'canvas'; if (!banded) { U = w[0] * U[0] + w[1] * U[1] + w[2] * U[2] < 0 ? w.map((v) => -v) : w; } } }
      V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]]; if (V[1] < -0.01) { V = V.map((v) => -v); U = U.map((v) => -v); }
      let list = tris.map((t) => [0, 1, 2].map((k) => { const p = at(t, k); return [...p, ...own(t, k), p[0] * U[0] + p[1] * U[1] + p[2] * U[2], p[0] * V[0] + p[1] * V[1] + p[2] * V[2], light(t, k)]; })); if (list.length === 2) list = whole(list); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (const q of list) for (const p of q) { u0 = Math.min(u0, p[6]); u1 = Math.max(u1, p[6]); v0 = Math.min(v0, p[7]); v1 = Math.max(v1, p[7]); }
      const L = u1 - u0, T = v1 - v0, panel = d.panel === 'board' ? boardOf(T) : d.panel, [, , , , W, H] = table(panel); let ku = 1, kv = 1, du = 0, dv = 0;
      if (WALL.includes(panel)) { du = 400; dv = Math.abs(n[1]) > 0.85 ? 400 : 3 + (panel === 'rock' || panel === 'smooth' ? 0.1 : 0); }
      else if (WHOLE.includes(panel) && panel !== 'bills') { ku = W / L; kv = H / T; du = -u0 * ku; dv = -v0 * kv; }
      else if (panel === 'bills') { ku = 0.6 / L; kv = H / T; du = -u0 * ku + 0.6 * Math.floor(seed * 4); dv = -v0 * kv; }
      else if (BAND[panel]) { const m = BAND[panel]; ku = Math.max(1, Math.round(L / m)) * m / L; kv = H / T; if (panel === 'canvas' || panel === 'signboard') { kv = Math.min(1, H / T); ku = 1; } du = -u0 * ku + (panel === 'canvas' || panel === 'signboard' || panel === 'kerb' ? seed * W : panel === 'goods' ? Math.floor(seed * 8) * 0.2 : 0); dv = -v0 * kv; }
      else { const room = H - 0.006; kv = T > room ? room / T : 1; du = -u0 + seed * W; dv = -v0 * kv + (room - T * kv) * ((seed * 7.3) % 1) + 0.003; }
      for (const q of list) { for (const p of q) { p[6] = p[6] * ku + du; p[7] = p[7] * kv + dv; } this.tiles(d, panel, q); }
    }
  }
}

export async function fitted(breathe, works, floor) { const F = new Fitter(floor); let from = performance.now(); const spell = () => (breathe.spell ? breathe.spell() : 1);
  for (const w of works) { const all = w.of; for (const [name, list] of [...all]) { const d = dressOf(name); if (!d) continue; all.delete(name); for (const g of list) { F.shape(d, g); if (performance.now() - from >= spell()) { await breathe(); from = performance.now(); } } } } return F.sets; }
