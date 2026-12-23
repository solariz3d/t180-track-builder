// app/home/world/hub/roads_surface.js: WHAT EVERY ROAD OUT HERE IS MADE OF: one tar and one dirt, one kind of wear, one broken edge, one way of ending in sand. The hub's
// drive, the canyon's roads and the airfield's all ask it, so they are one family.
//
//   openRoads() -> { look(where), ready, dispose }      the scans are fetched once and shared; until they are there the tar and the stones are plain
//     look({ P, N, v, s, half, paved, end, wet }) -> { alb, N, alpha }
//       P, N     the point and the ground's normal, in the world          v, s     metres off the road's middle, metres along it
//       half     half the road's width, m                                 paved    true: old tar; false: packed earth and stones
//       end      0..1, how far it has gone to pieces (a node; left out, whole)
//     alpha is 0 where sand lies on the road or it is gone: THE LAND ITSELF SHOWS THERE, so no colour here has to match the sand. Give it to a see-through
//     material, or discard under 0.5. Call it inside a Fn, once.
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { scan, noisePicture } from './scans.js';
const { float, vec2, vec3, texture, abs, fract, floor, hash, mix, max, smoothstep, step, normalize, fwidth, dFdx, dFdy, length, cameraPosition, select } = TSL;

const WIND = [0.83, 0.56];   // where the wind blows the sand, over every road alike

export function openRoads() {
  const tar = scan('asphalt'), stones = scan('gravel'), noise = noisePicture(); let open = true;
  return { ready: () => Promise.all([tar.ready, stones.ready]), look: (where) => lookOf({ tar, stones, noise }, where), dispose() { if (!open) return; open = false; tar.dispose(); stones.dispose(); } };
}

const aslantOf = (q) => vec2(q.x.mul(0.79).add(q.y.mul(0.61)), q.y.mul(0.79).sub(q.x.mul(0.61)));
function lookOf({ tar, stones, noise }, { P, N, v, s, half: h, paved, end = null }) {
  const half = float(h), wide = smoothstep(2.9, 3.1, half);
  const q = P.xz, nz = (p) => texture(noise, p), far = length(P.sub(cameraPosition)), av = abs(v);
  // 0 to 1 as x passes 0, over a pixel and a little
  const cut = (x, soft = 0.02) => { const w = fwidth(x).mul(0.8).min(0.14).add(soft); return smoothstep(w.negate(), w, x); };
  const big = nz(q.div(41)), mid = nz(q.div(7.3)), fine = nz(q.div(1.45)), near = smoothstep(90, 25, far);
  // seen low and far a small noise is only its own mean, and a road broken up by it turns into a film: there the breaking is done by pieces large enough to see
  const lump = mix(mid.g.mul(0.62).add(fine.g.mul(0.38)), nz(aslantOf(q).div(13)).g.mul(0.65).add(mid.g.mul(0.35)).sub(0.5).mul(1.8).add(0.5), smoothstep(14, 45, far));
  // what bites the edges: two sizes with no common measure, turned off the grid, or a road running along the picture's repeat is pinched like a string of beads
  const aslant = aslantOf(q), gnaw = nz(aslant.div(31.7)).b.sub(0.5).mul(1.1).add(nz(aslant.yx.div(12.9).add(0.17)).a.sub(0.5).mul(0.55));
  const wind = vec2(q.x.mul(WIND[0]).add(q.y.mul(WIND[1])), q.y.mul(WIND[0]).sub(q.x.mul(WIND[1])));
  const G = stones.at(q, smoothstep(0.42, 0.58, mid.b)), heap = G.rgb.g.sub(1).mul(0.5).clamp(-0.4, 0.5);    // heap: which stones stand up, roughly their lightness
  // which way the road's middle lies, on the ground: from how v runs across the screen
  const a = dFdx(q), b = dFdy(q), va = dFdx(v), vb = dFdy(v), det = a.x.mul(b.y).sub(a.y.mul(b.x)), aside = normalize(vec2(va.mul(b.y).sub(vb.mul(a.y)), vb.mul(a.x).sub(va.mul(b.x))).mul(select(det.greaterThan(0), float(1), float(-1))).add(1e-9));
  const tip = (slope) => normalize(N.add(vec3(slope.x, 0, slope.y)));
  // the wheels' two lines, wandering a little, and where two cars have passed each other
  const roam = nz(vec2(s.div(160), 0.31)).r.sub(0.5).mul(1.1), wheelAt = (c, w) => { const x = abs(v.sub(roam)).sub(c); return smoothstep(w, w * 0.25, abs(x)); };
  // sand lies in tongues down the wind, deepest at the sides, thinnest where the wheels go; its rim is ragged by the grain it lies on
  // a road may run square across the wind for kilometres, so nothing here may come round again soon: three sizes with no common measure, bent by a slow drift
  const drift = nz(q.div(211)).a.mul(60).add(nz(q.div(83).add(0.6)).r.mul(17)), lie = wind.y.add(drift), run = wind.x.add(drift.mul(0.4));
  const tongue = nz(vec2(run.div(163), lie.div(71))).g.mul(0.5).add(nz(vec2(run.div(59), lie.div(18.7)).add(0.4)).b.mul(0.32)).add(nz(vec2(run.div(13.3), lie.div(4.1)).add(0.7)).r.mul(0.18)), side = smoothstep(half.mul(0.5), half, av);

  if (paved) {
    const wheels = wheelAt(0.84, 0.5), T = tar.at(q, smoothstep(0.42, 0.58, mid.a));
    // the edge: bitten by the metre, crumbled by the hand
    const bite = gnaw.mul(0.8).add(fine.r.sub(0.5).mul(0.34)).sub(smoothstep(0.62, 0.72, big.b).mul(0.5)), e = half.sub(av).add(bite).sub(0.25);
    // where it goes to pieces: holes first, then islands, then nothing
    const gone = end ? float(end).mul(1.25).sub(lump) : float(-1), pot = big.a.mul(0.5).add(mid.b.mul(0.5)).sub(0.79).mul(3);
    const solid = max(max(e.negate(), gone), pot), whole = cut(solid.negate(), 0.012), lip = smoothstep(-0.09, 0.0, solid).mul(near.mul(0.7).add(0.1));
    // cracks across it every few lengths and down its middle, some sealed with a black line; whole squares cut out and laid again
    const line = (x, w) => { const f = fwidth(x).add(0.004); return smoothstep(f.add(w), f.mul(0.2).add(w * 0.4), abs(x)).mul(smoothstep(0.35, 0.05, f)); }, jag = fine.b.sub(0.5).mul(0.5).add(mid.g.sub(0.5).mul(1.5));
    const cell = s.div(9.3), id = floor(cell), across = line(fract(cell).sub(0.5).mul(9.3).add(jag).add(v.mul(hash(id.add(31)).sub(0.5))), 0.02).mul(step(0.35, hash(id.add(57)))).mul(cut(half.mul(hash(id.add(71)).add(0.6)).sub(av)));
    const along = line(v.add(jag.mul(0.5)).add(0.1), 0.018).mul(smoothstep(0.42, 0.55, big.g)), sealed = step(0.6, hash(id.add(11)));
    const bed = s.div(6.1), bid = floor(bed), laid = step(0.74, hash(bid.add(401))).mul(cut(fract(bed).sub(0.12).mul(6.1))).mul(cut(float(0.9).sub(fract(bed)).mul(6.1))).mul(cut(v.mul(select(hash(bid.add(77)).greaterThan(0.5), float(1), float(-1))).sub(0.12))).mul(cut(half.sub(0.7).sub(av)));
    const oil = smoothstep(0.55, 0.0, abs(v.sub(roam))).mul(smoothstep(0.35, 0.7, mid.r)).mul(0.16), crack = max(across, along);
    let c = mix(vec3(0.190, 0.158, 0.128), vec3(0.275, 0.228, 0.180), big.r.mul(0.6).add(mid.a.mul(0.4))).mul(mix(vec3(1), T.rgb, 0.9));
    c = mix(c, vec3(0.115, 0.108, 0.1).mul(T.rgb), laid.mul(0.75)); c = c.mul(float(1).sub(wheels.mul(0.17)).sub(oil));
    c = mix(c, c.mul(mix(float(0.28), float(0.12), sealed)), crack.mul(mix(float(0.75), float(0.9), sealed)));
    // sand in the pits of the tar before it lies over it, and dust everywhere
    const depth = tongue.add(side.mul(0.17)).sub(wheels.mul(0.1)).add(end ? float(end).mul(0.22) : float(0)).sub(0.715), pits = T.rgb.g.sub(1).mul(-0.06), sand = cut(depth.add(pits).add(fine.g.sub(0.5).mul(0.05)), 0.012), dusty = smoothstep(-0.2, 0.0, depth).mul(0.3).add(0.06);
    c = mix(c, vec3(0.50, 0.315, 0.205).mul(mix(vec3(1), T.rgb, 0.45)), dusty); c = c.mul(float(1).sub(lip.mul(0.6)));
    // off the edge: the stones it was laid on, spilled out and thinning
    const spill = cut(float(0.55).sub(max(e.negate(), gone.mul(2.2).max(pot.mul(2))).mul(0.75)).add(heap).add(mid.b.sub(0.5).mul(0.7)).sub(0.12), 0.05).mul(float(1).sub(cut(depth.add(0.03), 0.02)));
    const base = vec3(0.40, 0.29, 0.215).mul(G.rgb);
    return { alb: mix(base, c, whole), N: tip(mix(G.slope.mul(0.9), T.slope.mul(0.7), whole).add(aside.mul(lip.mul(0.25)).mul(select(v.greaterThan(0), float(1), float(-1)))).mul(near.mul(0.8).add(0.2))), alpha: mix(spill, float(1).sub(sand), whole) };
  }

  // packed earth: two pale smooth ruts pressed into it, loose stones on the crown and thrown out along the sides, sand over all of it here and there
  const rut = wheelAt(0.86, 0.46), pass = wheelAt(mix(float(1.7), float(2.35), wide), 0.5).mul(smoothstep(0.4, 0.62, big.g)).mul(mix(float(0.4), float(0.75), wide)), worn = max(rut, pass);
  const x = av.sub(half.mul(0.86)), berm = smoothstep(0.75, 0.1, abs(x)).mul(mid.r.mul(0.8).add(0.3)), e = half.sub(av).add(gnaw.mul(1.2)).add(fine.r.sub(0.5).mul(0.5)).sub(end ? float(end).mul(half).mul(1.4) : float(0));
  const loose = cut(berm.mul(0.75).add(float(1).sub(worn).mul(0.28)).add(heap).add(mid.b.sub(0.5).mul(0.8)).sub(0.42), 0.06).mul(smoothstep(-0.7, 0.1, e)), press = max(worn.mul(0.95), smoothstep(0.1, 1.3, e).mul(0.7));
  // from afar the sand's rim is not seen as a line: cut hard there, its tongues stand across the road like the teeth of a comb
  const depth = tongue.add(side.mul(0.12)).sub(worn.mul(0.12)).sub(0.64), sand = cut(depth.add(fine.g.sub(0.5).mul(0.08)).add(heap.mul(-0.08)), mix(float(0.02), float(0.22), smoothstep(12, 80, far))).mul(0.92);
  const earth = mix(vec3(0.40, 0.225, 0.135), vec3(0.55, 0.335, 0.21), worn.mul(0.75).add(big.r.mul(0.25))).mul(mix(vec3(1), G.rgb, float(0.62).sub(worn.mul(0.34)))).mul(fine.b.sub(0.5).mul(0.16).add(1)), rock = vec3(0.415, 0.245, 0.155).mul(G.rgb);
  // a rut's sides, from the slope of its own pressing
  const u = v.sub(roam), dip = (c) => { const y = abs(u).sub(c); return y.div(0.3).mul(smoothstep(0.55, 0.1, abs(y))).mul(u.sign()); }, sides = dip(0.86).mul(-0.16).add(x.mul(smoothstep(0.7, 0.1, abs(x))).mul(v.sign()).mul(0.55));
  const cover = max(press.mul(cut(e.add(heap.mul(0.8)).sub(0.12), 0.08)), loose);
  return { alb: mix(earth, rock, loose), N: tip(G.slope.mul(mix(float(0.35), float(1), loose)).mul(near.mul(0.8).add(0.2)).add(aside.mul(sides.mul(near)))), alpha: cover.mul(float(1).sub(sand)).mul(mix(float(1), float(0.6), smoothstep(80, 500, far))) };
}
