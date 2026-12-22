// app/home/world/areas/farms/lines.js: WHERE THE STEPS ARE. Pure: reads the ground the plan's terraces were cut into and says where each wall stands, so walls, channels
// and crops follow the land's own contour. The farms' own metres (0 the road's middle at the farms' centre; the road falls toward the hub).
//   axis(z)                the road's level
//   stepLines({ T, ground, z0, z1, dz }) -> { zs, x: [side][step][k] }     side 0 is -x, 1 is +x; x the distance from the road's middle to the foot of
//                        a step's lower wall: 4.4 m before the land's own cut, which is a slope 5 m long, so that the cut comes up behind the walls and not through them
//   plots(rnd, z0, z1)     lengths of field along a step: [{ z0, z1, crop }]
export const axis = (z) => -0.0226 * z;
export const BED = 3.0, BACK = 6.0;   // m: the narrow bed between a step's two walls; how far the earth behind the upper one reaches over the cut
export function stepLines({ T, ground, z0 = -292, z1 = 292, dz = 6 }) {
  const zs = []; for (let z = z0; z <= z1 + 1e-6; z += dz) zs.push(z);
  const x = [-1, 1].map((side) => { const rows = Array.from({ length: T.steps }, () => []); for (const z of zs) { let n = 0; for (let e = T.from - 26; e < T.to + 14 && n < T.steps; e += 0.5) if (ground(side * e, z) > axis(z) + T.rise * n + 0.25 + 0.2 * T.rise) { rows[n].push(e - 4.4); n++; }
      for (; n < T.steps; n++) rows[n].push(NaN); }
    return rows.map((r) => ease(fill(r))); });
  return { zs, x };
}
const fill = (r) => { const ok = r.map((v, i) => [v, i]).filter(([v]) => Number.isFinite(v)); if (!ok.length) throw new Error('farms: a step has no edge anywhere: does the ground still carry the plan\'s terraces?'); return r.map((v, i) => (Number.isFinite(v) ? v : ok.reduce((b, q) => (Math.abs(q[1] - i) < Math.abs(b[1] - i) ? q : b))[0])); };
const ease = (r) => r.map((v, i) => (r[Math.max(0, i - 1)] + 2 * v + r[Math.min(r.length - 1, i + 1)]) / 4);
export const CROPS = ['alfalfa', 'maize', 'vines', 'beans', 'straw', 'fallow', 'shade'];
export function plots(rnd, z0, z1, dry = 0) { const out = []; let z = z0; while (z < z1 - 8) { const l = Math.min(z1 - z, 30 + rnd() * 44), k = rnd(), crop = k < dry ? (rnd() < 0.5 ? 'straw' : 'fallow') : ['alfalfa', 'maize', 'vines', 'beans', 'alfalfa', 'maize', 'shade', 'straw'][Math.floor(rnd() * 8)]; out.push({ z0: z + 1, z1: z + l - 1, crop }); z += l; } return out; }
