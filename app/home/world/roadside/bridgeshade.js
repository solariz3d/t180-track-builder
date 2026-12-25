// app/home/world/roadside/bridgeshade.js: THE SHADOW A BRIDGE THROWS on the ground and the water by it, and the dimness under its deck. The land's own shadow
// (outside/landdraw.js makeShade) is kept on a 10 m grid, on which a bridge would be a smear.
//
//   make(line, spots, { land, river }) -> { strips, copies }
//     strips   { part: 'bridge shadow', mat: 'shade', level: 'near', at: [x, z], position, normal, aSpan, aDeck, aUnder, aLie, index }: for each bridge one sheet in the land's OWN
//              triangles and one over its water, of the same triangles laid level, so the two meet on the very line where the water does. Drawn after the roads and the river, MULTIPLIED on what is there; it lies in them, so it needs polygonOffset
//       aSpan    the bridge's middle x, z and the way it runs, x, z
//       aDeck    half its length, half its width, its height in the middle, its height at its ends
//       aUnder   a slab: its depth, 0, 0, 0       arches: how many, their foot, the first one's middle in metres from the bridge's own, the stone over a crown
//       aLie     1 on water, 0 on land; metres this one stands over the other of the two: under 0 it is not drawn
//   waterOver(land, river) -> (x, z) -> the water's level there, or null where the ground is dry
//   shadeNodes(P, toSun, { span, deck, under }) -> { sun, sky }     for shaders: how much of the sun the bridge takes from a point, and how much of its sky
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { RIVER } from '../outside/network.js';
import { planning, SLAB, ARCH } from './bridge.js';
import { whole, JUST } from './lay.js';

export const REACH = 45, SEEN = 400;                                           // m: how far to each side of a bridge its shadow is followed; seen no further than this

// the river by a place: how far out from its middle, 1 at the edge, and how high it stands
function riverBy({ p, half }, x, z) {
  let off = Infinity, most = Infinity, out = null; for (let i = 1; i < p.length; i++) { const [ax, ay, az] = p[i - 1], [bx, by, bz] = p[i], dx = bx - ax, dz = bz - az, u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), ex = x - ax - dx * u, ez = z - az - dz * u; if (ex * ex + ez * ez > most) continue; const d = Math.hypot(ex, ez); if (d < off) { off = d; most = d * d * JUST; out = { off: d, reach: (half[i - 1] + (half[i] - half[i - 1]) * u) * 1.6 + 8, level: ay + (by - ay) * u }; } }   // reach: as far as riverwater.js looks for the water's edge
  return out;
}
const BY = 60;   // m: a square of the list below
export function waterOver(land, river = RIVER) {
  const cells = new Set(), { p, half } = river; for (let i = 1; i < p.length; i++) { const [ax, , az] = p[i - 1], [bx, , bz] = p[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / BY) + 1, r = Math.ceil((Math.max(half[i - 1], half[i]) * 1.6 + 8) / BY); for (let k = 0; k <= n; k++) { const a = Math.floor((ax + (bx - ax) * k / n) / BY), b = Math.floor((az + (bz - az) * k / n) / BY); for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) cells.add((a + u) * 4096 + b + v); } }
  return (x, z) => { if (!cells.has(Math.floor(x / BY) * 4096 + Math.floor(z / BY))) return null; const q = riverBy(river, x, z); return q.off < q.reach && q.level > land.at(x, z) ? q.level : null; };
}

export const make = (...a) => whole(making(...a));
export function* making(line, spots, { land, river = RIVER, plans = new Map() } = {}) {
  const strips = []; if (!line.bridges.length) return { strips, copies: [] }; if (!land || !land.tiles) throw new Error('bridgeshade: needs the land, its tiles too');
  for (const b of line.bridges) { if (b.own) continue;   // it throws a shadow of its own
    const plan = plans.get(b) || (yield* planning(line, b, river)), mid = (b.from + b.to) / 2, c = line.at(mid), [tx, tz] = c.t, long = (b.to - b.from) / 2, wide = line.half + (plan.arched ? ARCH.over : SLAB.over);
    const y = (s) => line.height(s, 0), foot = plan.arched ? Math.min(...plan.piers.map((q) => line.ground(q.s, 0))) : 0;
    const span = [c.x, c.z, tx, tz], deck = [long, wide, y(mid), (y(b.from) + y(b.to)) / 2], under = plan.arched ? [plan.arches.length, foot, plan.arches[0].s - mid, ARCH.crown] : [plan.deep, 0, 0, 0];
    const by = (x, z) => [(x - c.x) * tx + (z - c.z) * tz, (z - c.z) * tx - (x - c.x) * tz], inside = ([u, v]) => Math.abs(u) < long + 2 && Math.abs(v) < wide + REACH;
    const put = (P, N, W, index) => { if (!index.length) return; const n = P.length / 3, all = (one) => { const A = new Float32Array(4 * n); for (let i = 0; i < n; i++) A.set(one, 4 * i); return A; };
      strips.push({ part: 'bridge shadow', mat: 'shade', level: 'near', at: [c.x, c.z], position: Float32Array.from(P), normal: Float32Array.from(N), aSpan: all(span), aDeck: all(deck), aUnder: all(under), aLie: Float32Array.from(W), index: Uint32Array.from(index) }); };
    for (const t of land.tiles) { const V = Math.round(Math.sqrt(t.h.length)), size = t.step * (V - 1), r = long + wide + REACH; if (c.x + r < t.x0 || c.x - r > t.x0 + size || c.z + r < t.z0 || c.z - r > t.z0 + size) continue;
      const P = [], N = [], W = [], I = [], wP = [], wN = [], wW = [], wI = [], made = new Map(), at = (k) => [t.x0 + (k % V) * t.step, t.z0 + Math.floor(k / V) * t.step];
      const point = (k) => { if (!made.has(k)) { const [x, z] = at(k), q = riverBy(river, x, z); made.set(k, W.length / 2); P.push(x, t.h[k], z); N.push(...land.normalAt(x, z, t.step)); const over = q.off < q.reach ? t.h[k] - q.level : 5; W.push(0, over); wP.push(x, q.level, z); wN.push(0, 1, 0); wW.push(1, -over); } return made.get(k); };
      // each square's two triangles, split as the land is drawn (land.js indexFor). Only those a corner of which can lie within reach are looked at: a tile has thousands
      const low = (c0, t0) => Math.max(0, Math.floor((c0 - r - 2 - t0) / t.step) - 1), high = (c0, t0) => Math.min(V - 1, Math.ceil((c0 + r + 2 - t0) / t.step) + 1);
      for (let j = low(c.z, t.z0); j < high(c.z, t.z0); j++) { yield 'a bridge\'s shadow on the land'; for (let i = low(c.x, t.x0); i < high(c.x, t.x0); i++) { if (i % 16 === 15) yield 'a bridge\'s shadow on the land'; const k = j * V + i; for (const three of [[k, k + V, k + 1], [k + 1, k + V, k + V + 1]]) if (three.some((q) => inside(by(...at(q)))) && three.some((q) => t.h[q] < deck[2])) { const o = three.map(point); I.push(...o); if (o.some((q) => wW[2 * q + 1] > 0)) wI.push(...o); } } }
      put(P, N, W, I); put(wP, wN, wW, wI); }
  }
  return { strips, copies: [] };
}

// The bridge is a straight box with holes: along the ray to the sun, the piece that lies between its two faces is looked at once, in the middle of it. In shadow, where that piece
// is under the parapet's top and over the slab's underside or the arch's
export function shadeNodes(P, toSun, { span, deck, under }) {
  const { float, vec2, abs, max, min, smoothstep, select, dot, fract, step } = TSL, t = span.zw, n = vec2(span.w.negate(), span.z), d = P.xz.sub(span.xy), u = dot(d, t), v = dot(d, n), su = dot(toSun.xz, t), sv0 = dot(toSun.xz, n), sy = toSun.y.max(0.03), L = deck.x, W = deck.y;
  const high = (x) => { const k = x.div(L).clamp(-1, 1); return deck.z.add(deck.w.sub(deck.z).mul(k.mul(k))); };
  const sv = select(abs(sv0).lessThan(1e-3), float(1e-3), sv0), t1 = W.negate().sub(v).div(sv), t2 = W.sub(v).div(sv), a = max(min(t1, t2), 0), over = deck.z.add(1.2).sub(P.y).div(sy).max(0), b = min(max(max(t1, t2), 0), over), m = a.add(b).mul(0.5), um = u.add(su.mul(m)), y0 = P.y.add(a.mul(sy)), y1 = P.y.add(b.mul(sy));
  const top = high(um).add(SLAB.top), arched = step(1.5, under.x), i = um.sub(under.z).div(ARCH.every).add(0.5), k = fract(i).sub(0.5).mul(ARCH.every / ARCH.open), bow = max(float(1).sub(k.mul(k)), 0).pow(0.4), solid = float(1).sub(step(0, i).mul(step(i, under.x)));
  const crown = high(um).sub(under.w), low = select(arched.greaterThan(0.5), under.y.add(crown.sub(under.y).mul(bow)).sub(solid.mul(100)), high(um).sub(under.x)), soft = m.mul(0.015).add(0.12), on = (x) => smoothstep(soft.negate(), soft, x);
  const sun = on(top.sub(y0)).mul(on(y1.sub(low))).mul(on(L.sub(abs(um)))).mul(smoothstep(0, 0.4, b.sub(a)));
  // under the deck: the less sky the lower it hangs, and a little of that beside it
  const room = high(u).sub(P.y).max(0.5), sky = smoothstep(room.mul(0.7).add(0.5), room.mul(-0.6), abs(v).sub(W)).mul(smoothstep(L.add(1), L.sub(3), abs(u))).mul(float(0.75).div(room.mul(0.06).add(1)));
  // where the deck comes down on the ground, what lies there is the road
  const open = max(smoothstep(0.7, 1.7, high(u).sub(P.y)), smoothstep(0, 0.3, abs(v).sub(W)));
  return { sun: sun.mul(open), sky: sky.mul(open) };
}
