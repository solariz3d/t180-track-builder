// app/home/world/hub/roads_surface.js: WHAT EVERY ROAD OUT HERE IS MADE OF: one tar and one dirt, one kind of wear, one broken edge, one way of ending in sand. The hub's
// drive, the canyon's roads and the airfield's all ask it, so they are one family.
//
//   openRoads() -> { look(where), ready, dispose }      the scans are fetched once and shared; until they are there the tar and the stones are plain
//     look({ P, N, v, s, half, paved, end, kept, sand, paint, middle, gravel }) -> { alb, N, alpha }
//       P, N     the point and the ground's normal, in the world          v, s     metres off the road's middle, metres along it
//       half     half the road's width, m                                 paved    true: old tar; false: packed earth and stones
//       end      0..1, how far it has gone to pieces (a node; left out, whole)
//       kept     0..1 (a node; left out, 0): tar that is looked after: 1 is freshly laid, whole to its straight edge, with nothing on it. paint: vec2, how white and how dark a line is there; middle: 0..1 (a node; left out, 0), that the line is the road's middle one, yellow
//       drive    0..1 (a node; left out, 0): the hub's own drive, whose tar has the shade of the lane inside (roads.js), so that the two are one road
//       sand     0..1 (a node; left out, as much as the wear has): sand and dust alone, on tar: 0 none, a little along the sides, then further in, and at 1 tongues across it
//       gravel   m (a node; left out, 0): an even band of stones laid so wide along the tar's edge, thinning into the sand. 0: only what has spilled from under a broken edge
//     alpha is 0 where sand lies on the road or it is gone: THE LAND ITSELF SHOWS THERE, so no colour here has to match the sand. Give it to a see-through
//     material, or discard under 0.5. Call it inside a Fn, once.
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { scan, noisePicture } from './scans.js';
import { seen } from '../kit/surface.js';
const { float, vec2, vec3, texture, abs, fract, floor, hash, mix, max, smoothstep, step, normalize, fwidth, dFdx, dFdy, length, cameraPosition, select } = TSL;

export const DRIVE_TAR = [0.156, 0.157, 0.161];   // what the lane in the hub comes to over a few metres (roads.js, its 0.175 with its wear)
const FRESH = vec3(0.098, 0.106, 0.126), MIDDLE = vec3(0.72, 0.40, 0.045), LINES = [vec3(0.66, 0.655, 0.63), vec3(0.016, 0.017, 0.020)];   // new tar; a middle line; what else is painted on it, and the gutter's dark
export const WIND = [0.83, 0.56];   // where the wind blows the sand, over every road alike

export function openRoads() {
  const tar = scan('asphalt'), stones = scan('gravel'), noise = noisePicture(); let open = true;
  return { ready: () => Promise.all([tar.ready, stones.ready]), look: (where) => lookOf({ tar, stones, noise }, where), dispose() { if (!open) return; open = false; tar.dispose(); stones.dispose(); } };
}

const aslantOf = (q) => vec2(q.x.mul(0.79).add(q.y.mul(0.61)), q.y.mul(0.79).sub(q.x.mul(0.61)));
function lookOf({ tar, stones, noise }, { P, N, v, s, half: h, paved, end = null, kept = null, sand: dirt = null, paint = null, middle = null, gravel = null, drive = null }) {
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
  const G = stones.loose(q, smoothstep(0.42, 0.58, mid.b)), heap = G.rgb.g.sub(1).mul(0.5).clamp(-0.4, 0.5);    // heap: which stones stand up, roughly their lightness
  // which way the road's middle lies, on the ground: from how v runs across the screen
  const a = dFdx(q), b = dFdy(q), va = dFdx(v), vb = dFdy(v), det = a.x.mul(b.y).sub(a.y.mul(b.x)), aside = normalize(vec2(va.mul(b.y).sub(vb.mul(a.y)), vb.mul(a.x).sub(va.mul(b.x))).mul(select(det.greaterThan(0), float(1), float(-1))).add(1e-9));
  const tip = (slope) => normalize(N.add(vec3(slope.x, 0, slope.y)));
  // the wheels' two lines, wandering a little, and where two cars have passed each other
  const roam = nz(vec2(s.div(160), 0.31)).r.sub(0.5).mul(1.1), wheelAt = (c, w) => { const x = abs(v.sub(roam)).sub(c); return smoothstep(w, w * 0.25, abs(x)); };
  // sand lies in tongues down the wind, deepest at the sides, thinnest where the wheels go; its rim is ragged by the grain it lies on
  // a road may run square across the wind for kilometres, so nothing here may come round again soon: three sizes with no common measure, bent by a slow drift
  const drift = nz(q.div(211)).a.mul(60).add(nz(q.div(83).add(0.6)).r.mul(17)), lie = wind.y.add(drift), run = wind.x.add(drift.mul(0.4));
  const sheets = nz(vec2(run.div(163), lie.div(71))).g, tongues = nz(vec2(run.div(59), lie.div(18.7)).add(0.4)).b, fingers = nz(vec2(run.div(13.3), lie.div(4.1)).add(0.7)).r, tongue = sheets.mul(0.5).add(tongues.mul(0.32)).add(fingers.mul(0.18)), side = smoothstep(half.mul(0.5), half, av);

  if (paved) {
    const worn = (x) => (kept ? x.mul(float(1).sub(kept)) : x), never = (x) => (kept ? mix(x, float(-1), kept) : x);   // what use and weather did, less where it is kept
    const wheels = wheelAt(0.84, 0.5), T = tar.loose(q, smoothstep(0.42, 0.58, mid.a));
    // the edge: bitten by the metre, crumbled by the hand; where somebody still looks after the tar it only wanders a little
    const bite = gnaw.mul(0.8).add(fine.r.sub(0.5).mul(0.34)).sub(smoothstep(0.62, 0.72, big.b).mul(0.5)), e = kept ? half.sub(av).add(worn(bite.sub(0.25)).mul(smoothstep(0.55, 0.1, kept).mul(0.8).add(0.2))) : half.sub(av).add(bite).sub(0.25);
    // where it goes to pieces: holes first, then islands, then nothing
    const gone = dirt ? max(never(lump.negate()), float(end || 0).mul(1.25).sub(lump).sub(smoothstep(0.1, 0, float(end || 0)))) : never(end ? float(end).mul(1.25).sub(lump) : float(-1)), pot = never(big.a.mul(0.5).add(mid.b.mul(0.5)).sub(0.79).mul(3));
    const solid = max(max(e.negate(), gone), pot), whole = cut(solid.negate(), 0.012), lip = worn(smoothstep(-0.09, 0.0, solid).mul(near.mul(0.7).add(0.1)));
    // cracks across it every few lengths and down its middle, some sealed with a black line; whole squares cut out and laid again
    const line = (x, w) => { const f = fwidth(x).add(0.004); return smoothstep(f.add(w), f.mul(0.2).add(w * 0.4), abs(x)).mul(smoothstep(0.35, 0.05, f)); }, jag = fine.b.sub(0.5).mul(0.5).add(mid.g.sub(0.5).mul(1.5));
    const cell = s.div(9.3), id = floor(cell), across = line(fract(cell).sub(0.5).mul(9.3).add(jag).add(v.mul(hash(id.add(31)).sub(0.5))), 0.02).mul(step(dirt ? float(0.35).add(kept.mul(0.85)) : float(0.35), hash(id.add(57)))).mul(cut(half.mul(hash(id.add(71)).add(0.6)).sub(av)));
    const along = line(v.add(jag.mul(0.5)).add(0.1), 0.018).mul(smoothstep(0.42, 0.55, dirt && kept ? big.g.sub(kept.mul(0.14)) : big.g)), sealed = step(0.6, hash(id.add(11)));
    const bed = s.div(6.1), bid = floor(bed), laid = step(0.74, hash(bid.add(401))).mul(cut(fract(bed).sub(0.12).mul(6.1))).mul(cut(float(0.9).sub(fract(bed)).mul(6.1))).mul(cut(v.mul(select(hash(bid.add(77)).greaterThan(0.5), float(1), float(-1))).sub(0.12))).mul(cut(half.sub(0.7).sub(av)));
    const oil = smoothstep(0.55, 0.0, abs(v.sub(roam))).mul(smoothstep(0.35, 0.7, mid.r)).mul(0.16), crack = max(across, along);
    let c = mix(vec3(0.190, 0.158, 0.128), vec3(0.275, 0.228, 0.180), big.r.mul(0.6).add(mid.a.mul(0.4))).mul(mix(vec3(1), T.rgb, 0.9));
    c = mix(c, vec3(0.115, 0.108, 0.1).mul(T.rgb), laid.mul(dirt ? smoothstep(0.42, 0.12, kept).mul(0.75) : 0.75)); c = c.mul(float(1).sub(wheels.mul(0.17)).sub(oil));
    c = mix(c, c.mul(mix(float(0.28), float(0.12), sealed)), crack.mul(mix(float(0.75), float(0.9), sealed)));
    if (kept) c = mix(c, (drive ? mix(FRESH, vec3(...DRIVE_TAR), drive) : FRESH).mul(mix(vec3(1), T.rgb, 0.85)).mul(big.r.mul(0.12).add(0.94)), kept.mul(smoothstep(0.45, 0.9, kept).mul(0.45).add(0.55)));   // the sun has bleached what is not new
    // sand in the pits of the tar before it lies over it, and dust everywhere
    // a road with a number for its sand: how much has to blow in before it lies at the edge, and out in the middle, and how far in the one goes over to the other
    // somebody sweeps every road whose tar is still looked after: a third less lies on it, thin along the edges, and the middle of each lane is clear. The last stretches are left to the wind
    const swept = dirt && kept ? smoothstep(0.1, 0.42, kept) : float(0), blown = dirt && dirt.mul(swept.mul(-0.14).add(1));
    const reach = dirt && smoothstep(half.sub(1.1).sub(blown.mul(2.4)), half, av), bar = dirt && mix(mix(float(0.94), float(0.6), blown).add(swept.mul(0.05)), mix(float(0.66), float(0.46), blown).add(smoothstep(0.1, 0, blown).mul(0.6)), reach);
    const more = end ? float(end).mul(0.22) : float(0), depth = dirt ? sheets.mul(0.32).add(tongues.mul(0.42)).add(fingers.mul(0.26)).sub(bar).sub(wheels.mul(0.13).mul(float(1).sub(reach))).add(more) : tongue.add(side.mul(0.17)).sub(wheels.mul(0.1)).add(more).sub(0.715), pits = T.rgb.g.sub(1).mul(-0.06), thin = depth.add(pits).add(fine.g.sub(0.5).mul(dirt ? 0.08 : 0.05)), lies = cut(thin, dirt ? 0.004 : 0.012), sand = dirt ? lies : worn(lies);
    const dusty = dirt ? smoothstep(-0.07, 0.0, thin.add(pits)).mul(blown.mul(0.25).add(0.2)).mul(smoothstep(0, 0.1, blown)).add(blown.mul(big.g.mul(0.2).add(0.1)).mul(swept.mul(-0.25).add(1))) : worn(smoothstep(-0.2, 0.0, depth).mul(0.3).add(0.06));
    // a worn line is gone in flakes, first from the stones that stand up
    if (dirt && paint) c = mix(mix(c, (middle ? mix(LINES[0], MIDDLE, middle) : LINES[0]).mul(mix(vec3(1), T.rgb, 0.3)), paint.x.mul(smoothstep(0, 0.3, kept.mul(1.32).sub(mid.a.mul(0.6)).sub(T.rgb.g.sub(1).mul(0.6)).sub(0.1)))), LINES[1], paint.y.mul(kept));
    c = mix(c, vec3(0.50, 0.315, 0.205).mul(mix(vec3(1), T.rgb, 0.45)), dusty); c = c.mul(float(1).sub(lip.mul(0.6)));
    if (!dirt && kept && paint) c = mix(mix(c, LINES[0].mul(mix(vec3(1), T.rgb, 0.3)), paint.x.mul(kept)), LINES[1], paint.y.mul(kept));
    // off the edge: the stones it was laid on, spilled out and thinning
    const spill = worn(cut(float(0.55).sub(max(e.negate(), gone.mul(2.2).max(pot.mul(2))).mul(0.75)).add(heap).add(mid.b.sub(0.5).mul(0.7)).sub(0.12), 0.05).mul(float(1).sub(cut(depth.add(0.03), 0.02))));
    const base = kept ? mix(vec3(0.40, 0.29, 0.215).mul(G.rgb), c, kept) : vec3(0.40, 0.29, 0.215).mul(G.rgb);   // under a whole edge there is nothing else to show
    // the band laid along the edge: close beside the tar, fewer toward its rim, the last of them single stones; where a tongue of sand crosses it, it is under the sand
    const laidBy = gravel && step(0.01, gravel), out = gravel && av.sub(half).div(max(gravel, 0.01)), band = gravel && cut(float(1.25).sub(max(out, 0).mul(1.6)).add(heap.mul(0.9)).add(fine.b.sub(0.5).mul(0.3)), 0.06).mul(float(1).sub(cut(depth.add(0.03), 0.02))).mul(laidBy);
    const under = gravel ? mix(base, vec3(0.40, 0.29, 0.215).mul(G.rgb), laidBy) : base, beside = gravel ? max(spill, band) : spill;
    return { alb: mix(under, c, whole), N: tip(mix(G.slope.mul(0.9), T.slope.mul(kept ? mix(float(0.7), float(0.4), kept) : 0.7), whole).add(aside.mul(lip.mul(0.25)).mul(select(v.greaterThan(0), float(1), float(-1)))).mul(near.mul(0.8).add(0.2))), alpha: mix(beside, float(1).sub(sand), whole) };
  }

  // packed earth: two pale smooth ruts pressed into it, loose stones on the crown and thrown out along the sides, sand over all of it here and there
  // looked down on from high up, as a map is read, a dirt road is its two dark sides and the pale strip between them, whole from end to end; from the seat of a car the sand may hide it
  const above = smoothstep(0.45, 0.8, cameraPosition.y.sub(P.y).div(far.max(1))).mul(smoothstep(120, 450, far));
  // a yard of it lies whole under the eye, so what repeats here in few metres is broken up: its lumps are of two sizes, one turned, by patches, and where a repeat of its crumbs is only some dots wide, larger ones that come round after 19 m take their place, and stand in for the stones' own unevenness (far off)
  const lumps = mix(mid, nz(aslant.div(11.9).add(0.4)), smoothstep(0.42, 0.58, big.a)), close = seen(q.div(1.45)), crumbs = mix(nz(aslant.div(19).add(0.2)), fine, close), uneven = crumbs.a.sub(0.5).mul(float(1).sub(close)).mul(0.55);
  const rut = wheelAt(0.86, 0.46), pass = wheelAt(mix(float(1.7), float(2.35), wide), 0.5).mul(smoothstep(0.4, 0.62, big.g)).mul(mix(float(0.4), float(0.75), wide)), worn = max(rut, pass);
  const x = av.sub(half.mul(0.86)), berm = smoothstep(0.75, 0.1, abs(x)).mul(lumps.r.mul(0.8).add(0.3)), e = half.sub(av).add(gnaw.mul(1.2)).add(crumbs.r.sub(0.5).mul(0.5)).sub(end ? float(end).mul(half).mul(1.4) : float(0));
  const loose = cut(berm.mul(0.75).add(float(1).sub(worn).mul(0.28)).add(heap).add(uneven).add(lumps.b.sub(0.5).mul(0.8)).sub(0.42), 0.06).mul(smoothstep(-0.7, 0.1, e)), press = max(worn.mul(0.95), smoothstep(0.1, 1.3, e).mul(0.7));
  // from afar the sand's rim is not seen as a line: cut hard there, its tongues stand across the road like the teeth of a comb
  const depth = tongue.add(side.mul(0.12)).sub(worn.mul(0.12)).sub(0.64), sand = cut(depth.add(crumbs.g.sub(0.5).mul(0.08)).add(heap.mul(-0.08)), mix(float(0.02), float(0.22), smoothstep(12, 80, far))).mul(0.92).mul(float(1).sub(above.mul(0.85)));
  const earth = mix(vec3(0.40, 0.225, 0.135), vec3(0.55, 0.335, 0.21), worn.mul(0.75).add(big.r.mul(0.25))).mul(mix(vec3(1), G.rgb, float(0.62).sub(worn.mul(0.34)))).mul(crumbs.b.sub(0.5).mul(0.16).add(1)), rock = vec3(0.415, 0.245, 0.155).mul(G.rgb).mul(crumbs.r.sub(0.5).mul(float(1).sub(close)).mul(0.5).add(1));
  // a rut's sides, from the slope of its own pressing
  const u = v.sub(roam), dip = (c) => { const y = abs(u).sub(c); return y.div(0.3).mul(smoothstep(0.55, 0.1, abs(y))).mul(u.sign()); }, sides = dip(0.86).mul(-0.16).add(x.mul(smoothstep(0.7, 0.1, abs(x))).mul(v.sign()).mul(0.55));
  const cover = max(max(press.mul(cut(e.add(heap.mul(0.8)).sub(0.12), 0.08)), loose), cut(e).mul(above)), sideOf = smoothstep(half.mul(0.36), half.mul(0.56), av).mul(above);
  return { alb: mix(mix(earth, rock, loose), vec3(0.25, 0.145, 0.092), sideOf.mul(0.8)), N: tip(G.slope.mul(mix(float(0.35), float(1), loose)).mul(near.mul(0.8).add(0.2)).add(aside.mul(sides.mul(near)))), alpha: cover.mul(float(1).sub(sand)).mul(mix(float(1), float(0.6), smoothstep(80, 500, far).mul(float(1).sub(above)))) };
}
