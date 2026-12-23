// app/home/world/areas/farms/lines.js: WHERE THE STEPS ARE. Pure: reads the ground the plan's terraces were cut into and says where each wall stands, so walls, channels
// and crops follow the land's own contour. The farms' own metres (0 the road's middle at the farms' centre; the road falls toward the hub).
//   axis(z)                the road's level
//   stepLines({ T, ground, z0, z1, dz }) -> { zs, x: [side][step][k] }     side 0 is -x, 1 is +x; x the distance from the road's middle to the foot of
//                        a step's lower wall: 4.4 m before the land's own cut, which is a slope 5 m long, so that the cut comes up behind the walls and not through them
//   stepLinesSoon(same, rest)   the same, awaiting rest() between one cut across the canyon and the next, for the hub's own loading
//   vigour(x, z, flumes)   how well a crop stands there; patchy(x, z) a smooth 0..1 with a cell of 1
//   plots(rnd, z0, z1)     lengths of field along a step: [{ z0, z1, crop }]
export const axis = (z) => -0.0226 * z;
export const BED = 3.0, BACK = 6.0;   // m: the narrow bed between a step's two walls; how far the earth behind the upper one reaches over the cut
export function stepLines(o) { const s = lineOf(o); for (const at of s.all) s.cut(at); return s.done(); }
export async function stepLinesSoon(o, rest) { const s = lineOf(o); for (const at of s.all) { s.cut(at); await rest(); } return s.done(); }
function lineOf({ T, ground, z0 = -292, z1 = 292, dz = 6 }) {
  const zs = [], all = [], rows = [0, 1].map(() => Array.from({ length: T.steps }, () => [])); for (let z = z0; z <= z1 + 1e-6; z += dz) zs.push(z); for (const s of [0, 1]) for (const z of zs) all.push([s, z]);
  const cut = ([s, z]) => { const side = s ? 1 : -1; let n = 0; for (let e = T.from - 26; e < T.to + 14 && n < T.steps; e += 0.5) if (ground(side * e, z) > axis(z) + T.rise * n + 0.25 + 0.2 * T.rise) { rows[s][n].push(e - 4.4); n++; }
    for (; n < T.steps; n++) rows[s][n].push(NaN); };
  return { all, cut, done: () => ({ zs, x: rows.map((r) => r.map((q) => ease(fill(q)))) }) };
}
const fill = (r) => { const ok = r.map((v, i) => [v, i]).filter(([v]) => Number.isFinite(v)); if (!ok.length) throw new Error('farms: a step has no edge anywhere: does the ground still carry the plan\'s terraces?'); return r.map((v, i) => (Number.isFinite(v) ? v : ok.reduce((b, q) => (Math.abs(q[1] - i) < Math.abs(b[1] - i) ? q : b))[0])); };
const ease = (r) => r.map((v, i) => (r[Math.max(0, i - 1)] + 2 * v + r[Math.min(r.length - 1, i + 1)]) / 4);
// how well a crop stands at a place, about 0.4 to 1.1: the water comes in at the flumes and there is less of it the farther along the rows it has run; some of the soil is better
const lattice = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }, ease1 = (t) => t * t * (3 - 2 * t);
export function patchy(x, z) { const i = Math.floor(x), j = Math.floor(z), a = ease1(x - i), b = ease1(z - j); return (lattice(i, j) * (1 - a) + lattice(i + 1, j) * a) * (1 - b) + (lattice(i, j + 1) * (1 - a) + lattice(i + 1, j + 1) * a) * b; }
export function vigour(x, z, flumes) { const d = Math.min(...flumes.map((f) => Math.abs(z - f))), dry = ease1(Math.min(1, Math.max(0, (d - 20) / 95))); return 1.02 - 0.24 * dry + 0.44 * (patchy(x / 12 + 40, z / 17 + 40) - 0.5) + 0.22 * (patchy(x / 3.1, z / 4.3) - 0.5); }
export const CROPS = ['alfalfa', 'maize', 'vines', 'beans', 'straw', 'fallow', 'shade'];
export function plots(rnd, z0, z1, dry = 0) { const out = []; let z = z0; while (z < z1 - 8) { const l = Math.min(z1 - z, 30 + rnd() * 44), k = rnd(), crop = k < dry ? (rnd() < 0.5 ? 'straw' : 'fallow') : ['alfalfa', 'maize', 'vines', 'beans', 'alfalfa', 'maize', 'shade', 'straw'][Math.floor(rnd() * 8)]; out.push({ z0: z + 1, z1: z + l - 1, crop }); z += l; } return out; }
