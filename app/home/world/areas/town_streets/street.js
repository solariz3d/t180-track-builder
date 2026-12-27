// app/home/world/areas/town_streets/street.js: THE MAIN STREET between its two ends: kerbs and pavements with rounded corners, slanted parking, crossings, benches, and the
// arch over its north end. The tar itself is a road of the map (outside/town_line.js); this lies along its edges. Put down with the stops' own hands (areas/stops/parts.js).
//   Town          those hands, on sloping ground: what is put down follows the site's plane; off(x, z, turn, fn) stands a thing on the land where it is, for what lies past it
//   mainStreet(w, lines)  what is seen from afar too, and the hands its painted lines go to            furniture(w)        what is only there close by
//   bar(w, wears, [s, d], [s, d], wide, high, y)    a straight strip from one place in the town to another
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { Works } from '../stops/parts.js';
import { MAIN, own } from '../../outside/town_line.js';
import { DASH } from '../../roadside/ring/kept.js';
import { dashOf } from '../../roadside/onward.js';

export class Town extends Works {
  constructor(plane, ground, o) { super(o); this.plane = plane; this.ground = ground; this.level = false; }
  put(wears, g) { const { level } = this; return this.work(() => { super.put(wears, g); if (!level) { const list = this.of.get(wears), p = list[list.length - 1].attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + this.plane(p.getX(i), p.getZ(i))); } }); }
  off(x, z, turn, fn) { this.level = true; this.at(x, this.ground(x, z), z, turn, fn); this.level = false; return this; }
}
export function bar(w, wears, a, b, wide, high, y) { const [x0, z0] = own(...a), [x1, z1] = own(...b); w.box(wears, Math.hypot(x1 - x0, z1 - z0), high, wide, (x0 + x1) / 2, y, (z0 + z1) / 2, { ry: Math.atan2(z0 - z1, x1 - x0) }); }

const H = MAIN.half, ROAD = 3.5, WALK = 3, TOP = 0.16, BACK = 32, [START, BULB] = MAIN.swing;   // m: the thick road's half width past the street's ends; a pavement's width and height; how far it goes on round a corner; where the kerb begins to swing in at an end and how long it takes, as the tar does (town_line.js)
const TURN = 20;   // m from the street's middle, where the ground is the town's one slope again (town_line.js floor): a point there, so a pavement bends with it
// where a street comes in: d, half its tar, its corners' radius (town_line.js TOWN_MOUTHS)
const IN = { 1: [[0, 2.75, 8], [100, 3, 7], [200, 2.75, 7]], [-1]: [[0, 2.75, 8], [100, 2.75, 8]] }, ends = (k) => [{ end: MAIN.from }, ...IN[k].map(([d, h, r]) => ({ d, h, r })), { end: MAIN.to }], blocks = (k) => ends(k).slice(1).map((b, i) => [ends(k)[i], b]);
// the line o metres in from the kerb's face, from one end of a block to the other: [v, d], v out from the street's middle
function kerbLine([a, b], o) {
  // the pavement's back stays straight at an end while its kerb swings in, so it covers the corner of the wide street's tar
  const back = o === WALK, out = [], arc = (c, sign, from, to) => { for (let i = 0; i <= 8; i++) { const t = (from + (to - from) * i / 8) * Math.PI / 2; out.push([H + c.r - (c.r - o) * Math.cos(t), c.d + sign * (c.h + c.r - (c.r - o) * Math.sin(t))]); } }, swing = (d, way, order) => { for (const i of order) { const t = i / 6, e = t * t * (3 - 2 * t); out.push([ROAD + (H - ROAD) * e + o, d + way * (START + BULB * t)]); } };
  if (a.end !== undefined) { out.push([ROAD + o, a.end - 6]); if (back) out.push([H + o, a.end - 0.6]); else swing(a.end, 1, [0, 1, 2, 3, 4, 5, 6]); } else { out.push([BACK, a.d + a.h + o], [TURN, a.d + a.h + o]); arc(a, 1, 1, 0); }
  if (b.end !== undefined) { if (back) out.push([H + o, b.end + 0.6]); else swing(b.end, -1, [6, 5, 4, 3, 2, 1, 0]); out.push([ROAD + o, b.end + 6]); } else { arc(b, -1, 0, 1); out.push([TURN, b.d - b.h - o], [BACK, b.d - b.h - o]); }
  return out;
}
// the free length of kerb in a block, for bays: clear of its corners, its crossing and the ends
const free = ([a, b]) => [a.end !== undefined ? a.end + 4 + BULB + 1 : a.d + a.h + a.r + 5, b.end !== undefined ? b.end - 4 - BULB - 1 : b.d - b.h - b.r - 8], BARS = 1.5;   // m: half a crossing's depth
// a crossing lies between two dashes of the street's middle line, as near its corner as that lets it: the lines stop at the bars and none runs through them
const EVERY = DASH.every * dashOf(MAIN.to - MAIN.from), CLEAR = BARS + DASH.long / 2 + 0.2, between = (d) => { const s = d - MAIN.from, off = s - Math.round(s / EVERY) * EVERY; return Math.abs(off) >= CLEAR ? d : d - off + (off < 0 ? -CLEAR : CLEAR); };
const CROSSING = [[0, 2.75, 8], [100, 3, 8], [200, 2.75, 7]].map(([d, h, r]) => between(d - h - r - 3.2));
const uncrossed = (from, to) => CROSSING.reduce((list, d) => list.flatMap(([a, b]) => [[a, Math.min(b, d - BARS - 0.4)], [Math.max(a, d + BARS + 0.4), b]].filter(([p, q]) => q - p > 1)), [[from, to]]);   // what is left of a line along the street
const offBars = (a, b) => CROSSING.every((d) => Math.max(a, b) < d - BARS - 0.2 || Math.min(a, b) > d + BARS + 0.2);   // no bay is drawn where people cross

const four = (w, wears, [a, b, c, d]) => w.put(wears, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3)); g.computeVertexNormals(); return g; });
export function mainStreet(w, lines) {
  for (const k of [1, -1]) for (const block of blocks(k)) { const at = (l) => l.map(([v, d]) => own(k * v, d)), face = at(kerbLine(block, 0));
    w.plan('walk', [...at(kerbLine(block, 0.24)), ...at(kerbLine(block, WALK)).reverse()], TOP + 0.3, -0.3);   // (from behind the painted stone: two faces in one plane show by turns)
    // the kerb, a stone between each two points of its line: the face to the street and its top
    { const back = at(kerbLine(block, 0.26)); for (let i = 0; i + 1 < face.length; i++) { const [a, b, c, d] = [face[i], face[i + 1], back[i + 1], back[i]], y = TOP + 0.02, n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.02) continue; const on = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; for (let j = 0; j < n; j++) { const [p, q, r, s] = [on(a, b, j / n), on(a, b, (j + 1) / n), on(d, c, (j + 1) / n), on(d, c, j / n)], v = ([x, z], h) => [x, h, z], turn = (l) => (k > 0 ? l : l.reverse());
      four(w, 'kerb', turn([v(q, -0.12), v(p, -0.12), v(p, y), v(q, y)])); four(w, 'kerb', turn([v(q, y), v(p, y), v(s, y), v(r, y)])); } } }
    const [d0, d1] = free(block), n = Math.floor((d1 - d0 - 5.4) / 3.7); if (n > 0) for (let i = 0; i <= n; i++) { const d = d0 + (k > 0 ? 0 : 5.4) + i * 3.7; if (offBars(d, d + k * 5.4)) bar(lines, 'white', [k * (ROAD + 0.2), d], [k * (H - 0.05), d + k * 5.4], 0.12, 0.012, 0.062); } }
  // the lanes' edges, where the bays begin; open where a street comes in
  for (const k of [1, -1]) for (const [a, b] of blocks(k)) for (const [from, to] of uncrossed(a.end !== undefined ? a.end + 4 : a.d + a.h + a.r - 2, b.end !== undefined ? b.end - 4 : b.d - b.h - b.r + 2)) bar(lines, 'white', [k * ROAD, from], [k * ROAD, to], 0.12, 0.012, 0.062);
  for (const d of CROSSING) for (let v = -H + 0.6; v < H - 0.3; v += 1) bar(lines, 'white', [v, d - BARS], [v, d + BARS], 0.5, 0.012, 0.062);
  // the arch: two posts on the pavement where the street narrows, a flat truss between them and its name on both sides
  const [ax, az] = own(0, MAIN.to - 1); w.at(ax, 0, az, 0, () => { const X = ROAD + 1.7; for (const s of [-1, 1]) { w.box('concrete', 0.9, 0.7, 0.9, s * X, TOP, 0); w.cyl('teal', 0.17, 0.13, 7.3, s * X, TOP + 0.6, 0, { seg: 14 }); w.ball('globe', 0.24, s * X, TOP + 8.1, 0, 2); }
    for (const y of [5.6, 7.35]) w.box('teal', 2 * X, 0.14, 0.2, 0, y, 0); for (let i = 0; i < 8; i++) { const x0 = -X + i * X / 4, up = i % 2; w.tube('teal', [[x0, up ? 7.4 : 5.7, 0], [x0 + X / 4, up ? 5.7 : 7.4, 0]], 0.035, 6); }
    w.box('teal', 8.6, 1.5, 0.08, 0, 5.78, 0); for (const r of [0, Math.PI]) w.at(0, 0, 0, r, () => w.sign('white', 'tubewhite', 'MAIN STREET', 0.82, 0, 6.12, 0.05)); });
}

// where a car stands in its bay, own frame, nose to the kerb: [x, z, turn], block by block
export const stands = () => [1, -1].flatMap((k) => blocks(k).flatMap((block) => { const [d0, d1] = free(block), n = Math.floor((d1 - d0 - 5.4) / 3.7); return Array.from({ length: Math.max(0, n) }, (_, i) => [...own(k * 6.3, d0 + (k > 0 ? 0 : 5.4) + (i + 0.5) * 3.7 + k * 2.6), Math.atan2(-k, k)]); }));

export function furniture(w) {
  for (const [s, d, k] of [[H + 2.3, 28, 1], [H + 2.3, 66, 1], [H + 2.3, 140, 1], [-H - 2.3, 33, -1], [-H - 2.3, 60, -1], [-H - 2.3, 135, -1], [-H - 2.3, 160, -1]]) { const [x, z] = own(s, d); w.at(x, TOP, z, k > 0 ? Math.PI / 2 : -Math.PI / 2, () => {   // a bench, its back to the lots
    for (const e of [-0.75, 0.75]) w.box('black', 0.06, 0.42, 0.42, e, 0, 0); for (const y of [-0.14, 0, 0.14]) w.box('timber', 1.8, 0.04, 0.11, 0, 0.42, y); for (const y of [0.6, 0.76]) w.box('timber', 1.8, 0.11, 0.035, 0, y, -0.21); for (const e of [-0.75, 0.75]) w.box('black', 0.05, 0.45, 0.04, e, 0.42, -0.23); w.cyl('teal', 0.2, 0.23, 0.72, 1.5, 0, 0, { seg: 14 }); }); }
  for (const [s, d] of [[H + 0.7, 87], [-H - 0.7, 12.5], [H + 0.7, 113]]) { const [x, z] = own(s, d); w.at(x, TOP, z, 0, () => { w.cyl('redgloss', 0.13, 0.12, 0.5, 0, 0, 0, { seg: 12 }); w.ball('redgloss', 0.13, 0, 0.52, 0, 1); w.cyl('redgloss', 0.06, 0.06, 0.4, 0, 0.36, 0, { axis: 'x', seg: 10 }); }); }
}
