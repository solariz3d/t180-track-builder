// app/home/world/areas/base/ground.js: WHAT IS LAID AND PAINTED ON THE LAKE: the runway, its taxiways and apron, the road, two strips marked in black oil on the
// clay, and the pale scuffs of everything that has turned there. Flat ribbons a hand's breadth over the land, drawn by their own metres along and across.
//   RUNWAY { x0, x1, z, w }     ROAD, STRIPS       the area's own metres (plan.js)
//   buildGround(ctx, place, scans) -> { group, tris }
import { AREAS, toLocal, yawOf } from '../plan.js';
import { plain } from '../grandstand/rock.js';
import { openRoads } from '../../hub/roads_surface.js';
import { BASE_ROAD, ROADS, runs } from '../../outside/network.js';
import { middleAt, bendsOf, dashOf } from '../../roadside/onward.js';
import { roadLift } from '../../outside/landdraw.js';
import { linesOn, keptBy, sandBy, GIVE, OPEN } from '../../roadside/ring/ranks.js';

export const RUNWAY = { x0: -1300, x1: 1300, z: 40, w: 50 };
const COMES = BASE_ROAD.p.map(([x, z]) => toLocal(AREAS.base, x, z)), GOES = [COMES[COMES.length - 1], [-120, 420], [-122, 200], [-122, 70], [-122, -60], [-126, -220], [-110, -330], [-96, -392]];   // the road: over from the end of the narrow way, as the network lays it, and on through the gate to the apron
export const STRIPS = [{ x: 330, z: 330, len: 1500, w: 91, turn: 7 }, { x: -640, z: 340, len: 1050, w: 91, turn: -16 }];
const TAXI = [[[60, -398], [60, 20]], [[-1240, 20], [-1240, -120], [-1180, -190], [-1060, -210], [-330, -214], [60, -214]], [[60, -214], [500, -214], [1060, -210], [1180, -190], [1240, -120], [1240, 20]]];
const SCUFFS = [[[900, 60], [700, 120], [420, 150], [120, 260], [60, 420], [220, 500], [420, 440], [430, 300], [300, 190], [120, 150], [-60, 130]], [[-1200, 90], [-900, 170], [-560, 190], [-300, 330], [-420, 470], [-640, 450], [-700, 320], [-560, 230]], [[1290, 40], [1330, 160], [1250, 330], [1000, 420], [640, 400]], [[180, -300], [330, -170], [560, -110], [900, -100], [1180, -60]], [[-300, -330], [-460, -150], [-820, -90], [-1100, -60]]];

const smooth = (p, step) => { const g = (i) => p[Math.max(0, Math.min(p.length - 1, i))], out = []; for (let i = 0; i + 1 < p.length; i++) { const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3))); } } out.push(p[p.length - 1]); return out; };

export const ROAD = [...COMES, ...smooth(GOES, 6).slice(1)];

const SLAB = [7.2, 5.8];   // m: the bays the concrete was cast in
// where wheels have turned on the apron, own metres: the middle of the turn, its radius, half the track
const TURNS = [[96, -452, 53, 1.3], [-14, -446, 57, 1.15], [-128, -462, 58, 1.4], [246, -470, 61, 1.2], [180, -398, 38, 1.0]];

// scans: { clay, concrete, asphalt } the kit's pictures over their own mean (kit/surface.js grainOf); without them the ground is plain
export function buildGround(ctx, place = null, scans = {}) {
  const { THREE, TSL } = ctx, { Fn, If, Loop, vec2, vec3, vec4, float, int, uint, mix, smoothstep, fract, floor, abs, max, min, dot, sign, exp, length, normalize, select, step, dFdx, dFdy, fwidth, uv, hash, mx_noise_float, positionWorld: P } = TSL, L = ctx.light, group = new THREE.Group(); let tris = 0;
  // ribbons of one material and one order are one piece, but for those told apart by `own`: laid() makes them, once all are down
  const lots = new Map(), laid = () => { for (const { pos, t, ix, mat, name, order } of lots.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); tris += ix.length / 3;
    const m = new THREE.Mesh(g, mat); m.name = name; m.renderOrder = order; group.add(m); } };
  const ribbon = (p, w, y, mat, name, order, own = '') => { const k = `${mat.uuid}|${order}|${own}`; if (!lots.has(k)) lots.set(k, { pos: [], t: [], ix: [], mat, name, order }); const { pos, t, ix } = lots.get(k), first = pos.length / 3; let s = 0; p.forEach((c, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; if (i) s += Math.hypot(c[0] - p[i - 1][0], c[1] - p[i - 1][1]);
      for (const e of [-1, 1]) { pos.push(c[0] + nx * e * w / 2, y, c[1] + nz * e * w / 2); t.push(s, e * w / 2); } if (i) { const k = first + 2 * i; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); };
  const n = (x, y, k) => mx_noise_float(vec3(x, y, k)), xz = P.xz, clay = mix(vec3(0.67, 0.515, 0.385), vec3(0.76, 0.635, 0.505), n(xz.x.mul(0.03), xz.y.mul(0.03), 2).mul(0.5).add(0.5));
  // 1 between a and b, its edges as wide as a pixel
  const band = (x, a, b) => { const w = fwidth(x).max(0.02); return smoothstep(float(a).sub(w), float(a).add(w), x).mul(smoothstep(float(b).add(w), float(b).sub(w), x)); };
  const up = vec3(0, 1, 0), done = (alb, alpha, offset, glow = null) => plain(ctx, L.fog(glow ? L.lit(alb, up, P).add(alb.mul(glow)) : L.lit(alb, up, P), P), { transparent: true, alpha, offset });
  // the same for a surface with relief: paint() -> { alb, tilt (how far the normal leans, world x and z), glow }. In the rock's shade only the sky over the lake is left, so a face
  // that leans out toward it is the lighter one
  const yaw = place ? yawOf(place) : 0, out = vec2(Math.sin(yaw), Math.cos(yaw));
  const carved = (paint, alpha, offset) => plain(ctx, Fn(() => { const { alb, tilt, glow } = paint(), s = L.shadeOf(P).toVar(), N = normalize(vec3(tilt.x, 1, tilt.y)), c = L.lit(alb.mul(dot(tilt, out).clamp(-0.7, 0.7).mul(0.9).mul(s.x.oneMinus()).add(1)), N, P, s); return L.fog(glow ? c.add(alb.mul(glow)) : c, P); })(), { transparent: true, alpha: alpha, offset });
  const u = uv().x, v = uv().y, big = n(xz.x.mul(0.05), xz.y.mul(0.05), 5), mid = n(xz.x.mul(0.4), xz.y.mul(0.4), 6).mul(smoothstep(2.2, 0.5, fwidth(xz.x).max(fwidth(xz.y)))), grit = n(xz.x.mul(5), xz.y.mul(5), 7);
  // cracks that run across and along, broken off here and there, sealed with tar; gone where a pixel is wider than they are
  const fine = smoothstep(0.5, 0.05, fwidth(v).max(fwidth(u))), crackAt = (q, w, k) => smoothstep(0.05, 0.015, abs(fract(q.div(w).add(n(xz.x.mul(0.35), xz.y.mul(0.35), k).mul(0.055)).add(n(xz.x.mul(2.1), xz.y.mul(2.1), k).mul(0.006))).sub(0.5)).mul(w)).mul(smoothstep(0.02, 0.2, n(xz.x.mul(0.07), xz.y.mul(0.07), k + 20)));
  const cracked = max(crackAt(u, 23, 11), max(crackAt(v, 9.5, 12), crackAt(u.add(v.mul(0.6)), 41, 13))).mul(fine).mul(0.5);

  // ---- shapes to break things with ----
  const n2 = (q, k, o = 0) => mx_noise_float(q.mul(k).add(o));   // on the flat: half the price of n()
  const wide = max(fwidth(xz.x), fwidth(xz.y)), fray = n2(xz, 1.9, 3).mul(0.5).add(n2(xz, 7.3, 5).mul(0.3)).add(n2(xz, 31, 9).mul(0.24).mul(smoothstep(0.05, 0.008, wide)));
  // blown sand lies in patches with a torn edge; an edge of paving is broken off in bites
  const dust = (half) => smoothstep(-0.03, 0.09, big.mul(0.6).add(mid.mul(0.45)).add(smoothstep(half * 0.62, half, abs(v)).mul(0.55)).sub(0.42).add(fray.mul(0.34))).mul(0.92);
  const ragged = (half, soft) => { const w = fwidth(v).max(0.012); return smoothstep(w.negate(), w, float(half).sub(abs(v)).sub(n2(xz, 0.43, 2).mul(0.7).add(fray).add(0.45).max(0).mul(soft))); };
  // the share of a pixel `foot` wide, `d` from the middle of a line `w` to each side of it, that the line covers: far off it thins out into the ground and never stops
  const cover = (d, w, foot) => { const f = float(foot).max(0.0015); return d.add(w).div(f).add(0.5).clamp(0, 1).sub(d.sub(w).div(f).add(0.5).clamp(0, 1)).clamp(0, 1); };
  const seedOf = (c) => uint(int(c.x).add(int(1 << 20))).mul(uint(73856093)).bitXor(uint(int(c.y).add(int(1 << 20))).mul(uint(19349663)));
  const rnd = (c, k = 0) => hash(seedOf(c).add(uint(k * 7919)));
  // the plain split into cells one unit wide: x how far to the nearest border, yz the way to it, w a number of the cell's own
  const cells = Fn(([p]) => {
    const c = floor(p).toVar(), f = fract(p).toVar(), at = (g) => { const s = seedOf(c.add(g)); return vec2(hash(s), hash(s.add(uint(101)))).mul(0.8).add(0.1).add(g).sub(f); };
    const best = float(9).toVar(), own = vec2(0).toVar(), to = vec2(0).toVar(), edge = float(9).toVar(), way = vec2(0, 1).toVar(), span = { start: int(-1), end: int(1), type: 'int', condition: '<=' };
    Loop({ ...span, name: 'j' }, ({ j }) => { Loop({ ...span, name: 'i' }, ({ i }) => { const g = vec2(float(i), float(j)).toVar(), r = at(g).toVar(), d = dot(r, r).toVar(); If(d.lessThan(best), () => { best.assign(d); to.assign(r); own.assign(g); }); }); });
    Loop({ ...span, name: 'k' }, ({ k }) => { Loop({ ...span, name: 'l' }, ({ l }) => { const r = at(own.add(vec2(float(l), float(k)))).toVar(), q = r.sub(to).toVar(); If(dot(q, q).greaterThan(0.0001), () => { const m = normalize(q).toVar(), d = dot(to.add(r).mul(0.5), m).toVar(); If(d.lessThan(edge), () => { edge.assign(d); way.assign(m); }); }); }); });
    return vec4(edge, way, hash(seedOf(c.add(own)).add(uint(977))));
  }).setLayout({ name: 'baseCells', type: 'vec4', inputs: [{ name: 'p', type: 'vec2' }] });
  // a scan laid twice, turned and shifted, so that no patch of it repeats; and the lean of its small bumps
  const scanOf = (scan, q, bump, turned = true) => { if (!scan) return { g: vec3(1), lean: vec2(0) }; const w = smoothstep(-0.1, 0.1, n2(q, 0.31, 7)), q2 = (turned ? vec2(q.y.mul(0.93).add(q.x.mul(0.37)), q.y.mul(0.37).sub(q.x.mul(0.93))) : q).add(0.63), e = 0.006;
    const at = (o) => mix(scan.at(q.add(o)), scan.at(q2.add(o)), w), g = at(vec2(0)).toVar(), k = bump / e; return { g, lean: vec2(g.y.sub(scan.at(q.add(vec2(e, 0))).y), g.y.sub(scan.at(q.add(vec2(0, e))).y)).mul(w.oneMinus()).mul(k).clamp(-0.35, 0.35) }; };

  // ---- the lake's own skin, laid over the land's ----
  // Clay that dried from the top: plates a few steps wide, split again, and those into the crumbs the scan has. A split stops at the older crack it meets. Rims curl up, wind fills
  // the low places with dust, the finest first, and salt is left where water stood last
  const lake = () => {
    const sx = dFdx(P.xz).toVar(), sy = dFdy(P.xz).toVar(), across = (m) => abs(dot(m, sx)).add(abs(dot(m, sy))), px = max(length(sx), length(sy)).toVar();
    const bend = vec2(n2(xz, 0.8, 41), n2(xz, 0.8, 97)).mul(0.26).add(vec2(n2(xz, 3.7, 13), n2(xz, 3.7, 71)).mul(0.055)).add(vec2(n2(xz, 17, 23), n2(xz, 17, 61)).mul(0.011).mul(smoothstep(0.1, 0.02, px)));
    const q = xz.add(bend).toVar(), G = cells(xz.add(vec2(n2(xz, 0.06, 44), n2(xz, 0.06, 45)).mul(9)).add(bend.mul(3)).div(29)).toVar();
    const A = cells(q.div(2.3)).toVar(), B = cells(q.div(0.61).add(vec2(floor(A.w.mul(997)), floor(A.w.mul(613))))).toVar();
    const blown = n2(xz, 0.045, 51).add(n2(xz, 0.31, 52).mul(0.55)).add(n2(xz, 1.7, 53).mul(0.25)).toVar(), open = n2(xz, 0.7, 54).toVar(), gap = n2(xz, 2.6, 55).toVar();
    const dG = G.x.mul(29), dA = A.x.mul(2.3), dB = B.x.mul(0.61);
    const wA = open.mul(0.6).add(gap.mul(0.35)).add(0.55).max(0.12).mul(0.030).mul(smoothstep(0.95, 0.4, blown)), wB = gap.mul(0.8).add(open.mul(0.5)).add(0.42).max(0).mul(0.0125).mul(smoothstep(0.6, 0.12, blown));
    const cA = cover(dA, wA, across(A.yz)).toVar(), cB = cover(dB, wB, across(B.yz)).toVar();
    // rims: up toward the crack, then down into it
    const rim = (d, w, r, k, size) => exp(d.sub(w).max(0).div(-r)).mul(k).mul(smoothstep(size * 0.7, size * 0.1, px)), curl = smoothstep(0.35, -0.25, blown);
    let tilt = A.yz.mul(cA.mul(0.8).sub(rim(dA, wA, 0.13, 0.17, 2.3).mul(A.w.add(0.35)).mul(curl).mul(cA.oneMinus())));
    tilt = tilt.add(B.yz.mul(cB.mul(0.8).sub(rim(dB, wB, 0.045, 0.24, 0.61).mul(B.w.mul(1.3).add(0.1)).mul(curl).mul(cB.oneMinus()))));
    tilt = tilt.add(vec2(A.w.sub(0.5), fract(A.w.mul(37)).sub(0.5)).mul(0.05)).add(vec2(B.w.sub(0.5), fract(B.w.mul(37)).sub(0.5)).mul(0.09).mul(curl).mul(smoothstep(0.6, 0.1, px)));
    tilt = tilt.add(G.yz.mul(smoothstep(0.5, 0.06, dG)).mul(0.2).mul(smoothstep(0.5, 0.08, px)));
    const lies = smoothstep(0.1, 0.42, blown.add(fray.mul(0.35)).add(smoothstep(0.16, 0.0, dA).mul(0.12))), S = scanOf(scans.clay, xz, 0.004), salt = smoothstep(0.05, 0.7, n(xz.x.mul(0.011), xz.y.mul(0.017), 43).add(mid.mul(0.2)).add(fray.mul(0.12)));
    const tone = A.w.sub(0.5).mul(0.13).mul(smoothstep(4, 0.6, px)).add(B.w.sub(0.5).mul(0.11).mul(smoothstep(0.9, 0.15, px))).add(G.w.sub(0.5).mul(0.075)).add(big.mul(0.06)).add(n2(xz, 0.011, 57).mul(0.09)).add(1);
    let alb = mix(clay, vec3(0.82, 0.74, 0.645), salt.mul(0.5)).mul(tone).mul(mix(vec3(1), S.g, lies.mul(-0.5).add(0.85)));      // under the dust the small plates are lost
    // the rim is thin and dry, so it is paler; dust is the land's own, redder than the clay
    alb = alb.mul(rim(dA, wA, 0.05, 0.07, 2.3).add(rim(dB, wB, 0.02, 0.06, 0.61)).mul(curl).add(1));
    alb = mix(alb, vec3(0.70, 0.505, 0.36).mul(mid.mul(0.1).add(fray.mul(0.07)).add(1)), lies.mul(0.62));
    alb = alb.mul(cA.mul(0.70).oneMinus()).mul(cB.mul(0.60).oneMinus()).mul(cover(dG, open.mul(0.022).add(gap.mul(0.012)).add(0.022).max(0), across(G.yz)).mul(0.62).oneMinus()).mul(cover(dG, fray.mul(0.55).add(open.mul(0.3)).add(0.5).max(0.05), across(G.yz).add(0.25)).mul(0.10).oneMinus());
    return { alb, tilt: tilt.add(S.lean.mul(lies.mul(-0.6).add(1))) }; };
  // the shore wanders; by the rock it stays away from the wall except where the yard is
  const far = n2(xz, 0.017, 61).mul(26).add(n2(xz, 0.07, 62).mul(11)).add(n2(xz, 0.33, 63).mul(4)).add(fray.mul(2)), shore = smoothstep(0, 16, float(1350).sub(abs(u.sub(1350))).sub(42).add(far)).mul(smoothstep(0, 22, float(587).sub(abs(v)).sub(smoothstep(400, 640, abs(u.sub(1350))).mul(smoothstep(0, -50, v)).mul(n2(xz, 0.0065, 64).mul(90).add(85)).add(36)).add(far)));
  ribbon([[-1350, 23], [0, 23], [1350, 23]], 1174, 0.012, carved(lake, shore, 1), 'base-lakebed', -1);

  // ---- concrete, cast in bays ----
  // the way u and v run in the world, from how they change across the screen: a ribbon may turn
  const frame = () => { const a = dFdx(P.xz), b = dFdy(P.xz), ua = dFdx(uv()), ub = dFdy(uv()), det = ua.x.mul(ub.y).sub(ub.x.mul(ua.y)), s = sign(det); return [normalize(a.mul(ub.y).sub(b.mul(ua.y)).mul(s)), normalize(b.mul(ua.x).sub(a.mul(ub.x)).mul(s))]; };
  const bays = (yard) => {
    const q = uv().toVar(), fu = fwidth(q.x).max(0.002).toVar(), fv = fwidth(q.y).max(0.002).toVar(), px = max(fu, fv).toVar(), size = vec2(...SLAB), [U, V] = frame();
    const w1 = n2(q, 0.7, 3).toVar(), w2 = n2(q, 3.3, 4).toVar(), w3 = n2(q, 13, 5).mul(smoothstep(0.12, 0.02, px)).toVar();
    const p = q.add(vec2(w1.mul(0.012).add(w2.mul(0.008)), w1.mul(-0.012).add(w2.mul(0.008)))).toVar(), id = floor(p.div(size)).toVar(), f = p.sub(id.mul(size)).toVar(), e = min(f, size.sub(f)).toVar(), side = sign(f.sub(size.mul(0.5)));
    const inX = e.x.lessThan(e.y), way = select(inX, vec2(side.x, 0), vec2(0, side.y)).toVar(), d = min(e.x, e.y).toVar(), foot = select(inX, fu, fv).toVar(), run = select(inX, p.y, p.x), joint = select(inX, vec2(floor(p.x.div(size.x).add(0.5)), id.y), vec2(id.x, floor(p.y.div(size.y).add(0.5)).add(5000))).toVar();
    // some bays have sunk: a step of a centimetre or two at the joint, a lean across the whole
    const drop = (c) => smoothstep(0.55, 1, rnd(c, 1)).mul(0.022), own = rnd(id, 2).toVar(), lip = drop(id).sub(drop(id.add(way))).toVar();
    let tilt = way.mul(lip.div(0.03).mul(cover(d, 0.022, foot)).negate()).add(vec2(rnd(id, 3).sub(0.5), rnd(id, 4).sub(0.5)).mul(0.03));
    const S = scanOf(scans.concrete, q.yx.mul(0.8), 0.003, false), cast = select(own.greaterThan(0.945), vec3(1.14, 1.14, 1.12), select(own.lessThan(0.045), vec3(0.81, 0.82, 0.84), vec3(own.sub(0.5).mul(0.13).add(1))));
    let alb = mix(vec3(0.44, 0.40, 0.35), vec3(0.54, 0.49, 0.43), big.mul(0.5).add(0.5)).mul(cast).mul(mix(vec3(1), S.g, 0.6)).mul(n2(q, 41, 36).mul(0.09).mul(smoothstep(0.03, 0.006, px)).add(w3.mul(0.05)).add(1)).mul(w1.mul(0.05).add(w2.mul(0.04)).add(1));
    // cracks: right across the bays that sank or carried most, and a corner broken off
    const K = cells(p.add(vec2(w1, w2).mul(0.16)).add(vec2(w2.mul(0.1), w3.mul(0.03))).div(3.7).add(id.mul(17))).toVar(), split = step(0.66, rnd(id, 5)), corner = id.add(step(vec2(0.5), f.div(size))).toVar(), bite = step(0.72, rnd(corner, 6)).mul(step(0.4, rnd(corner.add(id.mul(3)), 7))).mul(rnd(corner, 8).mul(0.75).add(0.18)), ec = e.x.add(e.y).add(w2.mul(0.09)).add(w3.mul(0.03));
    const crack = max(cover(K.x.mul(3.7), w1.mul(0.006).add(0.0065).max(0), px.mul(0.7)).mul(split), cover(abs(ec.sub(bite)), 0.009, px.mul(0.7)).mul(step(0.05, bite))).toVar(), gone = step(0.05, bite).mul(smoothstep(0.012, -0.012, ec.sub(bite.mul(w1.mul(0.5).add(0.45)))));
    alb = alb.mul(crack.mul(0.62).oneMinus());
    // the joint: chipped along its edges, and in it sand, or tar poured by hand, and what grows there
    const chips = smoothstep(0.22, 0.5, w2.add(w3.mul(0.55))).mul(0.045), open = cover(d, chips.add(0.009), foot).toVar(), tarred = step(0.52, rnd(joint, 9)), wTar = w2.mul(0.016).add(w3.mul(0.012)).add(0.030).max(0.006), tar = cover(d, wTar, foot).mul(tarred).mul(smoothstep(-0.42, -0.36, n2(vec2(run, joint.x.add(joint.y)), 0.45, 8).add(w3.mul(0.1)))).toVar();
    const bank = cover(d, w1.mul(0.09).add(w2.mul(0.05)).add(w3.mul(0.03)).add(0.03).max(0), foot).toVar();
    tilt = tilt.add(way.mul(open.sub(tar.mul(0.5)).mul(0.45)));
    alb = mix(alb.mul(open.mul(0.55).oneMinus()), clay.mul(0.92), max(bank.mul(tarred.oneMinus()).mul(0.72), gone.mul(0.85))); alb = mix(alb, vec3(0.045, 0.04, 0.037), tar.mul(0.88));
    if (yard) {
      // oil: a pool where something stood and dripped, darkest at its rim where it dried last, drips round it, and a run along the nearest joint
      const cp = q.div(12.6).add(vec2(w1, w2).mul(0.004)), ci = floor(cp).toVar(), o = vec2(rnd(ci, 21), rnd(ci, 22)).mul(0.6).add(0.2), r = rnd(ci, 23).pow(2).mul(1.15).add(0.16).toVar(), on = step(0.5, rnd(ci, 24)).toVar();
      const away = length(cp.sub(ci).sub(o).mul(12.6).mul(vec2(1, rnd(ci, 25).mul(0.8).add(0.8)))).add(w1.mul(0.4).mul(r)).add(w2.mul(0.09)).add(w3.mul(0.035)).toVar(), soft = px.mul(0.7).add(0.008), pool = smoothstep(soft, soft.negate(), away.sub(r)).mul(on), brim = cover(abs(away.sub(r.mul(0.95))), 0.022, px).mul(on);
      const D = cells(q.div(0.42)).toVar(), drip = smoothstep(0.2, 0.26, D.x.add(w3.mul(0.06)).sub(D.w.mul(0.12))).mul(step(0.62, D.w)).mul(smoothstep(r.add(1.5), r.mul(0.6), away)).mul(on), wick = cover(d, w2.mul(0.05).add(w3.mul(0.03)).add(0.055).max(0), foot).mul(smoothstep(r.add(2.6), r.add(0.6), away)).mul(on);
      const oil = max(max(pool.mul(w2.mul(0.18).add(w1.mul(0.16)).add(0.44)), brim.mul(0.6)), max(drip.mul(0.5), wick.mul(0.7))).mul(px.mul(-0.12).add(1).clamp(0.4, 1)); alb = mix(alb, alb.mul(vec3(0.17, 0.155, 0.145)), oil);
      // wheels: the arcs they turn in, laid down in scuffs
      let marks = float(0); const area = vec2(q.x.sub(250), q.y.sub(466));
      TURNS.forEach(([x, z, R, g], i) => { const to = area.sub(vec2(x, z)), l = length(to).sub(R), a = TSL.atan(to.y, to.x); for (const s of [0, 0.42]) marks = max(marks, cover(abs(abs(l.sub(s * 3)).sub(g)), 0.12, px.mul(0.8)).mul(smoothstep(0.02, 0.3, n2(vec2(a.mul(2.4), i * 9 + s * 5), 1).add(0.1))).mul(s ? 0.5 : 0.8)); });
      alb = mix(alb, alb.mul(0.34), marks.mul(n2(q, 5.1, 31).mul(0.6).add(w3.mul(0.5)).add(0.62).clamp(0, 1)).mul(0.75));
      // rings to tie things down to, every other bay: a cup in the slab, and the rust that has run from it
      const even = step(0.5, fract(id.x.mul(0.5)).add(0.25)).mul(step(0.5, fract(id.y.mul(0.5)).add(0.25))).mul(step(0.25, rnd(id, 26))), k = f.sub(size.mul(0.5)).toVar(), long = own.mul(1.7).add(0.5), tail = cover(abs(k.x.add(w1.mul(0.09).mul(k.y)).add(w2.mul(0.012))), float(0.075).sub(k.y.div(long).mul(0.055)).add(w3.mul(0.03)).max(0), fu).mul(smoothstep(-0.02, 0.05, k.y)).mul(smoothstep(long, long.mul(0.2), k.y)).mul(even), kl = length(k);
      alb = mix(alb, vec3(0.24, 0.095, 0.045), tail.mul(w3.mul(0.4).add(w2.mul(0.3)).add(0.62).clamp(0, 0.9))); alb = mix(alb, vec3(0.05, 0.038, 0.03), smoothstep(px.add(0.004), px.negate(), kl.sub(0.1)).mul(even).mul(0.85)); alb = mix(alb, vec3(0.30, 0.14, 0.08), cover(abs(length(k.sub(vec2(0.012, 0.02))).sub(0.052)), 0.011, px).mul(even));
    } else {
      const c = abs(q.y); alb = mix(alb, alb.mul(0.5), cover(abs(c.sub(2.7)), 0.34, fv).mul(smoothstep(-0.2, 0.35, w1.mul(0.5).add(w2.mul(0.6)).add(w3.mul(0.3)))).mul(0.5));
      alb = mix(alb, vec3(0.62, 0.43, 0.10), cover(c, 0.13, fv).mul(smoothstep(-0.3, -0.15, S.g.y.sub(1).mul(1.4).add(w2.mul(0.7)).add(w3.mul(0.3)))).mul(0.8)); }
    // blown sand over all of it, thickest along the edges and in the lee of the joints; dry weeds in the joints that have the most
    const half = yard ? 68 : 9.6, deep = big.mul(0.6).add(mid.mul(0.45)).add(smoothstep(half * 0.62, half, abs(q.y)).mul(0.5)).sub(yard ? 0.5 : 0.36).add(fray.mul(0.36)).add(bank.mul(0.16)).toVar(), sand = smoothstep(-0.02, 0.07, deep); alb = mix(alb, vec3(0.60, 0.462, 0.352).mul(fray.mul(0.16).add(w2.mul(0.08)).add(1)), sand.mul(smoothstep(-0.02, 0.4, deep).mul(0.45).add(0.4))); tilt = tilt.mul(sand.mul(0.75).oneMinus());
    const tuft = n2(q, 1.15, 33).add(n2(q, 0.13, 34).mul(0.7)), blade = n2(vec2(q.x.mul(27), q.y.mul(19)), 1, 35), weed = smoothstep(0.0, 0.06, tuft.sub(0.42).add(blade.mul(0.3)).sub(d.mul(2.6))).mul(tarred.oneMinus().max(gone)); alb = mix(alb, mix(vec3(0.115, 0.105, 0.05), vec3(0.40, 0.31, 0.165), smoothstep(-0.25, 0.35, blade.add(w3.mul(0.5)))), weed.mul(0.9));
    return { alb, tilt: U.mul(tilt.x).add(V.mul(tilt.y)).add(S.lean) }; };

  // ---- the runway: laid in lanes, patched, and never once swept ----
  const LEN = RUNWAY.x1 - RUNWAY.x0, e = abs(u.sub(LEN / 2)).mul(-1).add(LEN / 2), av = abs(v), H = RUNWAY.w / 2;   // e: metres from the nearer end
  const white = max(max(band(fract(u.div(61)).mul(61), 0, 36.6).mul(band(av, -1, 0.46)).mul(band(e, 75, 9999)), band(av, H - 2.6, H - 1.7)), max(band(fract(av.div(3.5)).mul(3.5), 0.85, 2.6).mul(band(av, -1, H - 4)).mul(band(e, 9, 55)), band(e, 305, 351).mul(band(av, 5, 11))));
  const tarmac = () => {
    const q = uv().toVar(), fu = fwidth(q.x).max(0.002).toVar(), fv = fwidth(q.y).max(0.002).toVar(), px = max(fu, fv).toVar(), across = (m) => abs(m.x).mul(fu).add(abs(m.y).mul(fv)), w1 = n2(q, 0.6, 3).toVar(), w2 = n2(q, 2.9, 4).toVar(), w3 = n2(q, 12, 5).mul(smoothstep(0.12, 0.02, px)).toVar(), S = scanOf(scans.asphalt, q, 0.005);
    const lane = floor(q.y.div(4.17)).toVar(), seam = abs(fract(q.y.div(4.17).add(0.5)).sub(0.5)).mul(4.17).add(w1.mul(0.02)).add(w2.mul(0.012));
    let alb = mix(vec3(0.20, 0.185, 0.17), vec3(0.30, 0.27, 0.24), big.mul(0.5).add(0.5)).mul(rnd(vec2(lane, floor(q.x.div(340).add(rnd(vec2(lane, 3), 40)))), 41).sub(0.5).mul(0.16).add(1)).mul(mix(vec3(1), S.g, 0.95)).mul(w1.mul(0.07).add(w2.mul(0.05)).add(1));
    // rubber where wheels come down: streaks, each with a hard side
    const streak = n2(vec2(q.x.mul(0.021), q.y.mul(1.3)), 1, 3).mul(0.55).add(n2(vec2(q.x.mul(0.045), q.y.mul(7.3)), 1, 6).mul(0.75)).add(n2(vec2(q.x.mul(0.11), q.y.mul(23)), 1, 8).mul(0.5).mul(smoothstep(0.05, 0.012, fv))), landed = band(e, 230, 760).mul(smoothstep(230, 330, e)).mul(smoothstep(760, 480, e)).mul(smoothstep(8.5, 0.5, abs(av.sub(3.4)))).toVar();
    const rubber = landed.mul(streak.mul(1.1).add(0.42).clamp(0, 1)).mul(w2.mul(0.25).add(w3.mul(0.2)).add(0.95)).mul(S.g.y.mul(-0.5).add(1.4)); alb = mix(alb, vec3(0.05), rubber.clamp(0, 1).mul(0.6));
    // squares cut out and laid again, their edges sealed: no two of a size, darker the newer they are
    const pc = vec2(q.x.div(19), q.y.div(8.3).add(0.5)), pi = floor(pc).toVar(), pf = pc.sub(pi).mul(vec2(19, 8.3)), mid0 = vec2(rnd(pi, 42).mul(9).add(5), rnd(pi, 43).mul(2.6).add(2.8)), hs = vec2(rnd(pi, 44).pow(2).mul(4).add(0.7), rnd(pi, 45).mul(1.7).add(0.6)), pd = abs(pf.sub(mid0)).sub(hs).add(w2.mul(0.02)).toVar(), pm = max(pd.x, pd.y).toVar(), has = step(0.70, rnd(pi, 46)).toVar(), pfoot = select(pd.x.greaterThan(pd.y), fu, fv);
    alb = alb.mul(mix(float(1), rnd(pi, 47).mul(0.5).add(0.55), smoothstep(pfoot, pfoot.negate(), pm).mul(has))); const sealed = cover(abs(pm), w2.mul(0.015).add(w3.mul(0.01)).add(0.022).max(0), pfoot).mul(has).toVar();
    // cracks: the lanes' seams, long ones across, a net of them where the ground under it gave. The old ones were sealed by hand, and opened again beside the tar
    const T = cells(vec2(q.x.div(17), q.y.div(46)).add(vec2(w1.mul(0.05).add(w2.mul(0.012)).add(w3.mul(0.003)), n2(vec2(q.x.div(17), 5), 1).mul(0.4)))).toVar(), N = cells(q.add(vec2(w1, w2).mul(0.3)).add(vec2(w2, w3).mul(0.07)).div(3.1)).toVar(), M = cells(q.add(vec2(w2, w3).mul(0.05)).div(0.31)).toVar();
    const worn = n2(q, 0.055, 48).add(w1.mul(0.35)).add(smoothstep(H - 9, H, av).mul(0.4)).toVar(), dT = abs(T.x.div(length(T.yz.div(vec2(17, 46))))), thin = w2.mul(0.004).add(0.006);
    const crack = max(max(cover(seam, thin.mul(smoothstep(-0.25, 0.1, n2(vec2(q.x.mul(0.09), lane), 1, 49))), fv), cover(dT, thin.mul(1.3), fu)), max(cover(N.x.mul(3.1), thin.mul(smoothstep(0.05, 0.3, worn)), across(N.yz)), cover(M.x.mul(0.31), thin.mul(0.7).mul(smoothstep(0.36, 0.55, worn)), across(M.yz)).mul(0.8))).toVar();
    const band0 = w2.mul(0.03).add(w3.mul(0.02)).add(0.055).max(0.01), poured = max(max(cover(dT, band0, fu).mul(step(0.45, T.w)), cover(seam, band0.mul(0.8), fv).mul(step(0.1, n2(vec2(q.x.mul(0.031), lane.mul(1.7)), 1, 50)))), sealed).toVar();
    alb = mix(alb, vec3(0.038, 0.035, 0.033), poured.mul(0.85)); alb = alb.mul(crack.mul(0.68).oneMinus());
    // paint: gone first where the stones stand up
    alb = mix(alb, vec3(0.74, 0.71, 0.64).mul(mix(vec3(1), S.g, 0.35)), white.mul(smoothstep(-0.12, 0.1, S.g.y.sub(1).mul(-0.55).add(w2.mul(0.42)).add(w1.mul(0.3)).add(w3.mul(0.3)).add(0.2))).mul(crack.mul(0.8).oneMinus()).mul(0.86));
    const sand = smoothstep(-0.03, 0.06, big.mul(0.6).add(mid.mul(0.45)).add(smoothstep(H * 0.66, H, av).mul(0.62)).sub(0.5).add(fray.mul(0.38)).add(crack.mul(0.1))); alb = mix(alb, mix(clay, vec3(0.66, 0.475, 0.34), 0.5).mul(fray.mul(0.1).add(1)), sand.mul(0.8));
    return { alb, tilt: S.lean.mul(sand.mul(0.7).oneMinus()) }; };
  ribbon([[RUNWAY.x0, RUNWAY.z], [0, RUNWAY.z], [RUNWAY.x1, RUNWAY.z]], RUNWAY.w + 3, 0.09, carved(tarmac, ragged(H + 1.3, 1.5), 6), 'base-runway', 3);

  const taxi = carved(() => bays(false), ragged(9.9, 0.6), 5);
  TAXI.forEach((p, i) => ribbon(smooth(p, 24), 20, 0.07, taxi, 'base-taxiway', 2, i));   // each its own: the road crosses one, and which lies on top goes by how near each is
  // the light that falls out through the door left ajar: a fan on the concrete, from the gap (x 37 to 48, z -527) outward
  const ahead = v.add(66), side = abs(u.sub(292.5)), fan = smoothstep(ahead.mul(0.42).add(6.5), ahead.mul(0.2).add(3.5), side).mul(smoothstep(-1.5, 0.5, ahead)).div(ahead.max(0).mul(0.055).add(1)).mul(smoothstep(75, 30, ahead));
  ribbon([[-250, -466], [60, -466], [370, -466]], 136, 0.06, carved(() => ({ ...bays(true), glow: vec3(1, 0.72, 0.42).mul(fan).mul(0.75) }), ragged(67.6, 1.1), 4), 'base-apron', 1);
  // the road in, in the surface and the paint every road of the canyon has (hub/roads_surface.js, roadside/ring/ranks.js): kept as the narrow way is where that one ends, so nothing shows where the one
  // goes over to the other. It ends before the apron at a white line right across
  { const roads = openRoads(), way = { name: BASE_ROAD.name, kind: 'paved', w: BASE_ROAD.w, bar: true, p: ROAD }, s = runs(ROAD), all = s[s.length - 1], middle = middleAt(way, ROADS, bendsOf(way)), half = BASE_ROAD.w / 2, wide = half + 1, FAR_OUT = 3, LAP = 1.2, LOW = -0.071, pos = [], road = [], mid = [], ix = [];
  const [e, d] = ROAD, back = LAP / Math.hypot(d[0] - e[0], d[1] - e[1]), drawn = [[e[0] - (d[0] - e[0]) * back, e[1] - (d[1] - e[1]) * back], ...ROAD.slice(1)]; s[0] = -LAP;   // it begins a little over the other's end
  drawn.forEach((c, i) => { const a = drawn[Math.max(0, i - 1)], b = drawn[Math.min(drawn.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const v of [-wide, 0, wide]) { pos.push(c[0] + nx * v, LOW + (0.075 - LOW) * Math.min(1, Math.max(0, s[i] / 12)), c[1] + nz * v); road.push(v, s[i], half, OPEN + all - s[i]); mid.push(middle(s[i])); }
    if (i) for (const k of [3 * i - 3, 3 * i - 2]) ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 4)); g.setAttribute('aMiddle', new THREE.Float32BufferAttribute(mid, 1)); g.setIndex(ix); tris += ix.length / 3;
  const tarred = plain(ctx, Fn(() => { const R = TSL.attribute('aRoad', 'vec4'), lines = linesOn(R, TSL.attribute('aMiddle', 'float'), vec4(0, 0, GIVE, dashOf(all)), float(0)), k = roads.look({ P, N: up, v: R.x, s: R.y, half: R.z, paved: true, end: float(0), kept: float(keptBy(FAR_OUT)), sand: float(sandBy(FAR_OUT)), paint: lines.xy, middle: lines.z }); return vec4(L.fog(L.lit(k.alb, k.N, P), P), k.alpha); })(), { transparent: true, offset: 5 }); tarred.positionNode = roadLift();   // from the other road's height up to its own, and toward the eye as that one is
  const lane = new THREE.Mesh(g, tarred); lane.name = 'base-road'; lane.renderOrder = 2; group.add(lane); tarred.addEventListener('dispose', () => roads.dispose()); }
  // the strips on the clay: the ground between dragged smooth and a little darker, a line of oil down each side and a broken one across each end, both long since gone to stains
  const black = done(vec3(0.27, 0.205, 0.15).mul(grit.mul(0.2).add(1)), ragged(2.6, 1.7).mul(smoothstep(-1.0, 0.45, n(xz.x.mul(0.0083), xz.y.mul(0.0083), 71).mul(0.9).add(mid.mul(0.45)).add(big.mul(0.5)))).mul(0.72), 4);
  const dragged = done(clay.mul(vec3(0.86, 0.835, 0.81)).mul(n(v.mul(0.55), u.mul(0.006), 72).mul(0.07).add(1)), smoothstep(45, 38, abs(v).add(big.mul(4)).add(mid.mul(2))).mul(smoothstep(-0.7, 0.2, n(xz.x.mul(0.008), xz.y.mul(0.008), 73).add(big.mul(0.4)))).mul(0.6), 2);
  for (const s of STRIPS) { const c = Math.cos(s.turn * Math.PI / 180), q = Math.sin(s.turn * Math.PI / 180), at = (a, b) => [s.x + c * a - q * b, s.z + q * a + c * b], h = s.len / 2, k = s.w / 2; ribbon([at(-h, 0), at(0, 0), at(h, 0)], s.w, 0.03, dragged, 'base-strip', 0); for (const b of [-k, k]) ribbon([at(-h, b), at(0, b), at(h, b)], 6, 0.05, black, 'base-strip', 1); for (const a of [-h, h]) for (const b of [-30, -10, 10, 30]) ribbon([at(a, b - 6), at(a, b + 6)], 3.2, 0.05, black, 'base-strip', 1); }
  const pair = smoothstep(0.42, 0.12, abs(av.sub(1.1))), scuff = done(clay.mul(0.8), pair.mul(smoothstep(-0.5, 0.3, big.add(mid.mul(0.4)))).mul(0.5), 3);
  for (const p of SCUFFS) for (const d of [0, 3.4, -5.1]) ribbon(smooth(p.map(([x, z], i) => [x + d * (1 + i % 3), z - d * (i % 2 ? 2 : 0.6)]), 10), 3.4, 0.04, scuff, 'base-scuffs', 0);
  laid();
  return { group, tris };
}
