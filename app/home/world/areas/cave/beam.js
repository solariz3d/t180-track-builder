// app/home/world/areas/cave/beam.js: THE ONE BEAM OF SUN IN THE CAVE: from the mirror over the hole down onto the craft. Dust drawn by light, not a tube:
// each pixel sums the dust its own line of sight crosses.
//
//   beamShape({ TSL, THREE, toW, MIRROR })     { at(P), R, ... }     how much of the beam is at a point, 0 to 1: full above the craft, a sliver under it
//   makeBeam({ ctx, kit, M, shape, beamPower })     the mesh to add, own frame; its geometry is in .geometry, for the caller to dispose
//
// THE CRAFT IS IN THE WAY. Lines cast from the mirror's disc through the shape in the file land on it 65 to 72 m along the beam, in a plane that leans with it.
// The eye through the craft lets one sliver by, 2.7 m by 0.7, and that is all that reaches the floor. SKIN and SLIVER are those figures: cast them again if the
// craft, its place or the mirror moves.
const SKIN = { at: 68, lean: 0.55, thick: 9.5 }, SLIVER = { x: -3.55, y: -0.15, a: 1.75, b: 0.75 };

export function beamShape({ TSL, THREE, toW, MIRROR }) {
  const { vec3, vec2, dot, length, smoothstep, mix } = TSL, v3 = (v) => vec3(v.x, v.y, v.z), W = (q) => toW(q);
  const A = W(MIRROR.at), ax = W(MIRROR.to).sub(A).normalize(), O = W([0, 0, 0]), e1 = W([1, 0, 0]).sub(O).normalize(), e2 = new THREE.Vector3().crossVectors(ax, e1).normalize();
  // a point as (across, across, along) and how far it is past the craft's skin; a direction likewise
  const local = (P) => { const v = P.sub(v3(A)); return vec3(dot(v, v3(e1)), dot(v, v3(e2)), dot(v, v3(ax))); }, turn = (d) => vec3(dot(d, v3(e1)), dot(d, v3(e2)), dot(d, v3(ax)));
  const past = (q) => q.z.add(q.y.mul(SKIN.lean)).sub(SKIN.at);
  const at = (P) => { const q = local(P), full = smoothstep(MIRROR.r + 0.45, MIRROR.r - 0.45, length(q.xy)), thin = smoothstep(1.25, 0.7, length(q.xy.sub(vec2(SLIVER.x, SLIVER.y)).div(vec2(SLIVER.a, SLIVER.b)))); return mix(full, thin, smoothstep(SKIN.thick, SKIN.thick + 1.5, past(q))).mul(smoothstep(0, 3, q.z)); };
  return { at, local, turn, past, A, ax, r: MIRROR.r };
}

export function makeBeam({ ctx, kit, M, shape, beamPower, from, to }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, positionWorld, cameraPosition, normalize, dot, length, smoothstep, mix, floor, fract, sin, mx_noise_float, time } = TSL, K = kit.light;
  const R = shape.r * 1.42, WIDE = shape.r * 1.8, TOP = 9, END = 88;
  // the dust along a line o + v t inside a round column of radius r, thinning to nothing at its side as (1 - q^2)^2, between two planes z + lean y = z0 and z1.
  // Exact: the sum has a plain form. Gives (metres of full dust, where its middle is)
  const F = (x) => { const y = x.mul(x); return x.mul(float(1).sub(y.mul(2 / 3)).add(y.mul(y).mul(0.2))); };
  const column = (o, v, r, z0, z1, off = null, squash = null) => {
    let p = off ? o.xy.sub(off) : o.xy, d = v.xy; if (squash) { p = p.div(squash); d = d.div(squash); }
    const a = dot(d, d).max(1e-5), mid = dot(p, d).div(a).negate(), h2 = float(r * r).sub(dot(p, p).sub(mid.mul(mid).mul(a))).max(0).div(r * r), T = h2.sqrt().mul(r).div(a.sqrt()).max(1e-4);
    const w = v.z.add(v.y.mul(SKIN.lean)), s = w.abs().max(1e-4).mul(w.greaterThanEqual(0).select(1, -1)), z = o.z.add(o.y.mul(SKIN.lean)), ta = float(z0).sub(z).div(s), tb = float(z1).sub(z).div(s);
    const lo = ta.min(tb).max(0).max(mid.sub(T)), hi = ta.max(tb).min(mid.add(T)).max(lo), sum = F(hi.sub(mid).div(T).clamp(-1, 1)).sub(F(lo.sub(mid).div(T).clamp(-1, 1))).max(0).mul(T).mul(h2.mul(h2));
    return vec2(sum, lo.add(hi).mul(0.5)); };
  const m = M.basic({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.colorNode = Fn(() => {
    const P = positionWorld, V = normalize(P.sub(cameraPosition)).toVar(), o = shape.local(cameraPosition).toVar(), v = shape.turn(V).toVar(), over = smoothstep(4, 1.5, shape.past(shape.local(P))).toVar();   // under the craft, what is above it is hidden
    // the beam, ended at three depths about the skin so its foot has no edge; round its foot, the dust lit by the bright pool it makes; under the craft, the sliver
    const S0 = SKIN.at, main = column(o, v, R, TOP, S0 - 1.6).toVar(), foot = column(o, v, R, S0 - 1.6, S0 - 0.4).x.mul(0.8).add(column(o, v, R, S0 - 0.4, S0 + 0.8).x.mul(0.45));
    const glow = column(o, v, WIDE, S0 - 9, S0 + 0.5).x.mul(0.10).add(column(o, v, WIDE, S0 - 4.5, S0 + 0.5).x.mul(0.12)), low = column(o, v, 1.35, S0 + SKIN.thick + 0.3, END, vec2(SLIVER.x, SLIVER.y), vec2(SLIVER.a, SLIVER.b));
    const t = mix(low.y, main.y, over), Q = cameraPosition.add(V.mul(t)).toVar(), along = shape.local(Q).z, now = time.mul(0.05);
    // two sizes of dust: slow veils, and single motes close to, which go before they are smaller than a pixel
    const veil = mx_noise_float(Q.mul(0.13).add(vec3(0, now.mul(1.3), now))).mul(0.42).add(mx_noise_float(Q.mul(0.55).add(vec3(now, now.mul(2.6), 0))).mul(0.24)).add(0.92).max(0.15);
    const c = Q.div(0.42).add(vec3(now.mul(1.7), now.mul(2.4), now)), id = floor(c), rnd = (k) => fract(sin(dot(id, vec3(12.9898, 78.233, 37.719)).add(k)).mul(43758.5453)), spot = fract(c).sub(0.5).sub(vec3(rnd(1), rnd(2), rnd(3)).sub(0.5).mul(0.7));
    const motes = smoothstep(0.085, 0.02, length(spot)).mul(rnd(4)).mul(smoothstep(52, 14, t)).mul(3.2);
    const high = smoothstep(S0, TOP, along).mul(0.7).add(0.95).mul(smoothstep(TOP, TOP + 13, along));   // brighter toward the hole, gone in the open air over it
    const toward = dot(V, vec3(shape.ax.x, shape.ax.y, shape.ax.z)).negate().mul(0.5).add(0.5), seen = toward.mul(toward).mul(0.9).add(0.72);   // dust throws light on, more than back
    const sum = main.x.add(foot).mul(high).add(glow).mul(over).add(low.x.mul(1.3).mul(over.oneMinus()));
    return beamPower.mul(sum.div(sum.mul(0.03).add(1))).mul(veil.add(motes)).mul(seen).mul(vec3(1, 0.8, 0.61)).mul(0.0105).mul(float(1).sub(K.haze(P))); })();
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a).normalize(), g = new THREE.CylinderGeometry(WIDE + 0.1, WIDE + 0.1, END - TOP + 6, 36, 1, true), mesh = new THREE.Mesh(g, m);
  mesh.position.copy(a).addScaledVector(d, (END + TOP) / 2); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d); mesh.name = 'cave-beam'; mesh.userData.noShadow = true; mesh.renderOrder = 3; return mesh;
}
