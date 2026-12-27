// app/home/world/areas/stores/places.js: HOW EACH OF THE FOUR GREEN STORES LIES ON ITS GROUND. Pure but for the parts it puts down (props/eco.js); index.js builds them. Metres of the place's own: +z looks at the road,
// whose tar begins at z = 29; +x is to the left of who looks out. The ground is level over 80 x 50 m round 0, 0 (outside/stores_line.js), and its tar is hub/roads_yards.js YARDS.
//
//   LAY    { id: { yard, size, side, posts, at: [x, z], quarter, sign: [x, z, turn], beds, grove } }
//     size, side, posts    which Sundew it is (props/eco.js station)          at, quarter    where its front's middle stands, and by how many quarters it is turned
//     sign                 at the end of the bed that who comes along on the store's side reaches first: no palm stands before it
//     beds                 [{ x, z, w, d, full }]  planted beds with a kerb round them            grove    [[kind, x, z, scale], ...]  what stands alone, on the sand or in a bed
//   lay(w, id)      puts it down (w.bare: the land without what is laid on it) and returns { lamps, paved, feet, pumps, yard }, in the place's metres     plants(id, land, toWorld)     what grows there, as roadside/ring/beds.js stand() takes it
// BETWEEN z = 14 AND 24 NOTHING STANDS, from side to side: there a car is put down and drives off (spots.js LANE).
import { station, totem } from '../../props/eco.js';
import { rng, drifts, feet, hung } from '../../roadside/ring/beds.js';

const PI = Math.PI, KERB = 0.17, SOIL = 0.10;   // m over the ground: a bed's kerb, the ground in it
export const LAY = {
  // the last before the empty land: the small one, facing the road, a wind-break of olives behind it
  store_north: { yard: 'store north', size: 'small', side: 1, posts: 2, at: [0, -2], quarter: 0, sign: [13.4, 26.7, 1.2], beds: [{ x: 0, z: 26.7, w: 34, d: 3.2, full: 1 }],
    grove: [['tree', -17, -9, 1.0], ['tree', -21.6, -13.4, 0.86], ['tree', -12, -17, 1.1], ['tree', -4, -18.6, 0.92], ['tree', 5, -17.4, 1.05], ['tree', 14, -18.4, 0.9], ['tree', 22.6, -14.4, 1.0], ['palm', -11.6, 26.8, 0.94], ['palm', -6.8, 26.6, 0.8]] },
  // at the crossing: its front looks along the loop at who comes, its pumps stand across to the road
  store_south: { yard: 'store south', size: 'middle', side: -1, posts: 2, at: [12, -2], quarter: -1, sign: [14.6, 26.7, 1.35], beds: [{ x: 1, z: 26.7, w: 32, d: 3.2, full: 1 }, { x: 29.6, z: -4, w: 4.4, d: 26, full: 0.8 }],
    grove: [['palm', 29.4, 5.6, 1.0], ['palm', 30.2, -1.4, 0.86], ['palm', 29.2, -8.6, 1.08], ['palm', -10.6, 26.7, 0.9], ['tree', -31.6, -12, 1.0], ['tree', -33.6, -4.6, 0.84], ['tree', -28, -19.4, 1.1]] },
  // on the longest straight: the large one, eight pumps in two rows, palms in a line before it
  store_east: { yard: 'store east', size: 'large', side: -1, posts: 4, at: [3, -9], quarter: 0, sign: [15.2, 26.7, 1.2], beds: [{ x: 0, z: 26.7, w: 35, d: 3.2, full: 1 }, { x: 28.6, z: -14.6, w: 9, d: 5, full: 0.9 }],
    grove: [['palm', 7.4, 26.7, 0.92], ['palm', 0.2, 26.7, 1.0], ['palm', -7, 26.7, 0.9], ['palm', -14.2, 26.7, 1.02], ['palm', 27, -14.8, 1.1], ['palm', 30.8, -14.2, 0.92], ['tree', -35.6, -14, 1.0], ['tree', -37, -6.4, 0.86]] },
  // before the climb: low and broad, over to one side; where the rest of the ground is, a garden
  store_west: { yard: 'store west', size: 'broad', side: 1, posts: 2, at: [-6, -2], quarter: 0, sign: [11.2, 26.7, 1.2], beds: [{ x: -3, z: 26.7, w: 32, d: 3.2, full: 1 }, { x: 27.6, z: -8, w: 11, d: 15, full: 0.7 }],
    grove: [['tree', 25.6, -11.4, 1.16], ['tree', 30, -5.4, 0.96], ['palm', 24.8, -3.6, 1.04], ['palm', 30.6, -12.6, 0.9], ['palm', -12.6, 26.7, 0.94], ['tree', -27.6, -10.4, 1.0], ['tree', -31, -5, 0.84]] },
};
const rowOf = (id) => { const L = LAY[id]; if (!L) throw new Error(`stores: there is none called "${id}"`); return L; };

// a bed: a kerb with round corners, and the ground it holds
const round = (w, d, r, n = 5) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([p, q], c) => Array.from({ length: n + 1 }, (_, i) => { const t = (c + i / n) * PI / 2; return [p * (w / 2 - r) + r * Math.cos(t), q * (d / 2 - r) + r * Math.sin(t)]; }));
// it is level and stands on the highest ground under it: along the front the road's verge comes down to the court at a slant
const topOf = ({ x, z, w, d }, ground) => Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].flatMap((k) => [-0.5, 0.5].map((q) => ground(x + k * w, z + q * d))));
function bed(w, b) { const { x, z, w: wide, d } = b, r = Math.min(1.1, d / 2 - 0.02); w.at(x, topOf(b, w.ground), z, 0, () => { w.plan('concrete', round(wide, d, r), KERB + 0.3, -0.3, [round(wide - 0.32, d - 0.32, r - 0.16).reverse()]); w.plan('gravel', round(wide - 0.3, d - 0.3, r - 0.15), SOIL + 0.3, -0.3); }); }

// round each court the concrete runs out to the tar at a slant, or a wheel would meet the edge of the slab: up to 0.2 m, where the verge has left the ground low
const OUT = 0.9;
function aprons(w, courts, ground) { const within = (x, z, me) => courts.some((c) => c !== me && Math.abs(x - c.x) < c.w / 2 && Math.abs(z - c.z) < c.d / 2);
  w.fine(() => { for (const c of courts) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const long = nx ? c.d : c.w, deep = (nx ? c.w : c.d) / 2, n = Math.ceil(long / 3), at = (t, out) => { const k = (t / n - 0.5) * (long + 2 * out); return [c.x + nx * (deep + out) + (nx ? 0 : k), c.z + nz * (deep + out) + (nx ? k : 0)]; };
    for (let i = 0; i < n; i++) { const [a, b, o, q] = [at(i, 0), at(i + 1, 0), at(i + 1, OUT), at(i, OUT)]; if (within((a[0] + o[0]) / 2, (a[1] + o[1]) / 2, c)) continue; const low = ([x, z]) => [x, Math.min(c.y - 0.002, ground(x, z) + 0.035), z]; w.plate('concrete', [[a[0], c.y - 0.002, a[1]], [b[0], c.y - 0.002, b[1]], low(o), low(q)], 0.02); } } }); }

// the station in a frame of its own: what it lays on the ground (floors, marks) and what it returns is told in its metres, and is turned into the place's here
function stood(w, { size, side, posts, at: [X, Z], quarter }) { const c = [1, 0, -1, 0][(quarter + 4) % 4], s = [0, 1, 0, -1][(quarter + 4) % 4], out = (x, z) => [X + x * c + z * s, Z - x * s + z * c], rect = ({ x, z, w: a, d, ...o }) => { const q = out(x, z); return { x: q[0], z: q[1], w: s ? d : a, d: s ? a : d, ...o }; };
  const G = w.ground, marks = w.marks, floors = w.floors || [], mine = []; w.marks = undefined; w.floors = mine; w.ground = (x, z) => { const f = mine.find((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2); return f ? f.y - 0.045 : G(...out(x, z)); };
  let made; try { w.at(X, 0, Z, quarter * PI / 2, () => { made = station(w, size, { chargers: posts, side, sign: false }); }); } finally { w.ground = G; }
  const M = w.marks; if (M) for (let i = 0; i < M.p.length; i += 3) [M.p[i], M.p[i + 2]] = out(M.p[i], M.p[i + 2]); if (marks && M) { const n = marks.k.length; for (const k of ['p', 'uv', 'k']) marks[k].push(...M[k]); marks.ix.push(...M.ix.map((i) => i + n)); } w.marks = marks || M; w.floors = [...floors, ...mine.map(rect)];
  return { lamps: made.lamps.map((l) => { const q = out(l.at[0], l.at[2]); return { ...l, at: [q[0], l.at[1], q[1]] }; }), paved: made.paved.map(rect), pumps: made.pumps.map(([x, z, t]) => [...out(x, z), t + quarter * PI / 2]) }; }

export function lay(w, id) { const L = rowOf(id), made = stood(w, L), [x, z, turn] = L.sign; aprons(w, w.floors, w.bare || w.ground); for (const b of L.beds) bed(w, b); w.at(0, topOf(L.beds[0], w.ground), 0, 0, () => totem(w, x, z, turn));   // the sign stands in the first bed
  // which way one goes in and out: an arrow on the tar of each mouth, as traffic keeps to the right
  for (const [mx, inward] of YARD_MOUTHS[L.yard]) { const [a, b] = [24, 27.2].map((q) => w.ground(mx, q)), k = inward ? 1 : -1; w.at(mx, (a + b) / 2 + 0.09, 25.6, { ry: inward ? 0 : PI, rx: -k * Math.atan2(b - a, 3.2) }, () => { w.box('white', 0.2, 0.012, 2.2, 0, 0, 0.7); w.plan('white', [[-0.65, -0.4], [0.65, -0.4], [0, -1.9]], 0.012); }); }
  return { yard: L.yard, pumps: made.pumps, lamps: [...made.lamps, { at: [x, 3.4, z + 1.8], power: 0.7, reach: 13, colour: [0.9, 1, 0.8] }], paved: [...made.paved.map((c) => ({ ...c, w: c.w + 2 * OUT, d: c.d + 2 * OUT })), ...L.beds.map(({ x: a, z: b, w: e, d }) => ({ x: a, z: b, w: e, d }))], feet: [{ x: 0, z: 0, w: 80, d: 50 }, { x: 28, z: 27, w: 24, d: 6 }, { x: -28, z: 27, w: 24, d: 6 }] }; }
// [x, is it the way in] of the arrows: who drives on the right with the store beside him comes from the +x side
const YARD_MOUTHS = { 'store north': [[27, true], [-28, false]], 'store south': [[27, true], [-26, false]], 'store east': [[29, true], [-30, false]], 'store west': [[23.6, true], [-30, false]] };

// what grows there, in the world's metres. In a bed it stands in drifts, a kind to a patch; nothing grows where the sign stands
export function plants(id, land, toWorld) { const L = rowOf(id), seed = 40 + 13 * Object.keys(LAY).indexOf(id), R = rng(seed), out = { palm: [], tree: [], shrub: [], grass: [], agave: [] }, tops = L.beds.map((b) => topOf(b, (x, z) => land.at(...toWorld(x, z))) + SOIL), inBed = (x, z) => L.beds.findIndex((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
  const put = (kind, x, z, more) => { const [X, Z] = toWorld(x, z), n = inBed(x, z); out[kind].push({ x: X, y: n < 0 ? land.at(X, Z) : tops[n], z: Z, yaw: R() * 2 * PI, ...more }); }, [sx, sz] = L.sign;
  for (const b of L.beds) { const long = Math.max(b.w, b.d) - 1, wide = Math.min(b.w, b.d) - 0.9, turned = b.d > b.w; drifts(rng(seed + 7 + b.x), { long, wide, full: b.full }, (kind, t, u, { size }) => { const [p, q] = [t - long / 2, wide / 2 - u], x = b.x + (turned ? q : p), z = b.z + (turned ? p : q); if (Math.hypot(x - sx, z - sz) < 1.9) return; put(kind, x, z, { size, scale: size[1], tone: [R(), kind === 'grass' ? 0.25 + R() * 0.6 : R() * 0.8] }); }); }
  for (const [kind, x, z, scale] of L.grove) { const [X, Z] = toWorld(x, z); put(kind, x, z, { scale, tone: kind === 'palm' ? [0.86 + 0.14 * R(), hung(X, Z) * 0.5] : [R(), R() * 0.5] }); if (kind === 'tree' && inBed(x, z) < 0) for (let i = 0; i < 4; i++) { const a = R() * 2 * PI, r = 0.8 + 1.8 * R(); put(i % 2 ? 'grass' : 'shrub', x + r * Math.cos(a), z + r * Math.sin(a), { scale: 0.6 + 0.7 * R(), tone: [R(), R()] }); } }
  return feet(out, { at: (x, z) => out.palm.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)).y }); }   // every palm stands in a bed: what grows at its foot stands as high as it does
