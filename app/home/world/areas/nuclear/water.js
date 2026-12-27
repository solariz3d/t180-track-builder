// app/home/world/areas/nuclear/water.js: STILL WATER THAT DOUBLES THE PLANT. The desert's own water mirrors only the sky; a reservoir is there for what stands
// behind it. Each point sends its mirrored ray at the few plain solids of layout.js MIRROR and draws what it meets in the same light and the same shadow, so the
// doubles stand exactly under the real ones, break in the ripples and need no second picture of the scene.
import { MIRROR, HALL, DOME } from './layout.js';

// opts: light (ctx.light), kitLight (kit.light, or null), shadow (a kit shadow, or null), local(P) and turn(v): world to own frame, unturn(v): back; solids: false for a pool
export function mirrorWater({ THREE, TSL, light, kitLight, shadow, place, solids = MIRROR, colour = [0.035, 0.10, 0.095], calm = 1 }) {
  const { Fn, float, vec2, vec3, positionWorld, cameraPosition, normalize, dot, length, reflect, mix, smoothstep, pow, max, min, sqrt, abs, step, select, fract, mx_noise_float, time } = TSL, U = light.U;
  const h = place.heading * Math.PI / 180, c = Math.cos(h), s = Math.sin(h), FAR = 1e6;
  const turn = (v) => vec3(v.x.mul(s).sub(v.z.mul(c)), v.y, v.x.mul(c).add(v.z.mul(s))), back = (v) => vec3(v.x.mul(s).add(v.z.mul(c)), v.y, v.z.mul(s).sub(v.x.mul(c)));
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'plant-water'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => {
    const P = positionWorld, V = P.sub(cameraPosition), d = length(V), v = V.div(d), q = P.xz, t = time.mul(0.3);
    // mostly glass, with patches where a breath of wind has touched it
    const wind = smoothstep(0.05, 0.55, mx_noise_float(vec3(q.x.mul(0.006), q.y.mul(0.013), t.mul(0.12)))), a = mix(float(0.0035), float(0.03), wind).div(float(1).add(d.mul(0.004))).mul(calm);
    const nx = mx_noise_float(vec3(q.mul(0.45), t)).add(mx_noise_float(vec3(q.mul(1.7), t.mul(1.7))).mul(0.5)), nz = mx_noise_float(vec3(q.mul(0.45).add(31), t)).add(mx_noise_float(vec3(q.mul(1.7).add(17), t.mul(1.7))).mul(0.5));
    const N = normalize(vec3(nx.mul(a), 1, nz.mul(a))), r0 = reflect(v, N), r = vec3(r0.x, max(r0.y.abs(), 0.0005), r0.z), sky2 = light.shadeOf(P);
    const face = float(0.02).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.98));
    // the shore and the far walls, low in the mirror
    const wall = light.lit(vec3(0.42, 0.18, 0.10), normalize(vec3(r.x.negate(), 0.2, r.z.negate())), P.add(vec3(0, 60, 0))), low = smoothstep(float(1).sub(sky2.y).mul(1.5).add(0.02), 0.0, r.y).mul(smoothstep(0.985, 0.85, sky2.y));
    let mirror = mix(light.skyOf(r), wall, low).add(vec3(U.sunCol).mul(U.oSun).mul(pow(dot(r, vec3(U.toSun)).max(0), float(900))).mul(9).mul(sky2.x));
    if (solids.length) {
      const o = turn(P.sub(vec3(place.x, place.y, place.z))), k = turn(r), kh = max(dot(k.xz, k.xz), 1e-6);
      const T = float(FAR).toVar(), Nn = vec3(0, 1, 0).toVar(), alb = vec3(0.32, 0.285, 0.24).toVar(), glow = float(0).toVar();
      for (const b of solids) {
        if (b.kind === 'box') {
          const lo = vec3(b.x - b.w / 2, -2, b.z - b.d / 2), hi = vec3(b.x + b.w / 2, b.h, b.z + b.d / 2), inv = vec3(1).div(select(abs(k).lessThan(1e-5), vec3(1e-5), k)), t0 = lo.sub(o).mul(inv), t1 = hi.sub(o).mul(inv), a0 = min(t0, t1), a1 = max(t0, t1);
          const near = max(a0.x, max(a0.y, a0.z)), far = min(a1.x, min(a1.y, a1.z)), hit = near.lessThan(far).and(near.greaterThan(0)).and(near.lessThan(T)), y = o.y.add(k.y.mul(near)), x = o.x.add(k.x.mul(near));
          const n = select(near.equal(a0.x), vec3(k.x.sign().negate(), 0, 0), select(near.equal(a0.y), vec3(0, -1, 0), vec3(0, 0, k.z.sign().negate())));
          Nn.assign(select(hit, n, Nn)); T.assign(select(hit, near, T));
          if (b.hall) { const clad = step(HALL.h / 3, y), rib = float(1).sub(step(0.9, fract(x.div(12))).mul(0.35)), glass = step(HALL.glass[0], y).mul(step(y, HALL.glass[1]));
            alb.assign(select(hit, mix(vec3(0.30, 0.265, 0.22), mix(vec3(0.44, 0.40, 0.33).mul(rib), vec3(0.05, 0.07, 0.08), glass), clad), alb)); glow.assign(select(hit, glass.mul(smoothstep(0.25, 0.9, fract(x.div(4).floor().mul(12.99).sin().mul(43758.5)))), glow)); }
          else { alb.assign(select(hit, vec3(0.29, 0.255, 0.21), alb)); glow.assign(select(hit, float(0), glow)); }
        } else {
          const e = vec2(o.x.sub(b.x), o.z.sub(b.z)), B = dot(e, k.xz), C = dot(e, e).sub(b.r * b.r), D = B.mul(B).sub(kh.mul(C)), root = sqrt(D.max(0)), near = B.negate().sub(root).div(kh), y = o.y.add(k.y.mul(near));
          const hit = D.greaterThan(0).and(near.greaterThan(0)).and(near.lessThan(T)).and(y.lessThan(b.h)), n = vec3(e.x.add(k.x.mul(near)).div(b.r), 0, e.y.add(k.z.mul(near)).div(b.r));
          const ring = b.kind === 'dome' ? smoothstep(DOME.wall - 3.2, DOME.wall - 3, y).mul(0.12).add(0.94) : float(1);
          Nn.assign(select(hit, n, Nn)); T.assign(select(hit, near, T)); alb.assign(select(hit, vec3(0.34, 0.30, 0.25).mul(ring), alb)); glow.assign(select(hit, float(0), glow));
          if (b.kind === 'dome') { const w = o.sub(vec3(b.x, b.h, b.z)), B2 = dot(w, k), D2 = B2.mul(B2).sub(dot(w, w).sub(b.r * b.r)), n2 = B2.negate().sub(sqrt(D2.max(0))), y2 = o.y.add(k.y.mul(n2)), hit2 = D2.greaterThan(0).and(n2.greaterThan(0)).and(n2.lessThan(T)).and(y2.greaterThan(b.h));
            Nn.assign(select(hit2, w.add(k.mul(n2)).div(b.r), Nn)); T.assign(select(hit2, n2, T)); alb.assign(select(hit2, vec3(0.34, 0.30, 0.25), alb)); glow.assign(select(hit2, float(0), glow)); }
        }
      }
      const Q = P.add(r.mul(T.min(4000))), Nw = back(Nn), sun = shadow ? shadow.at(Q, Nw) : float(1);
      const seen = (kitLight ? kitLight.lit({ P: Q, N: Nw, alb, rough: float(0.95), shadow: sun }) : light.lit(alb, Nw, Q)).add(shadow ? shadow.lampsOn(Q, Nw, U).mul(alb) : vec3(0)).add(vec3(1, 0.62, 0.3).mul(glow).mul(smoothstep(0.35, 0.8, U.night)).mul(1.2));
      mirror = mix(mirror, light.fog(seen, Q), step(T, FAR - 1));
    }
    const deep = vec3(...colour).mul(vec3(U.oAmb).mul(sky2.y).mul(1.3).add(vec3(U.sunCol).mul(U.oSun).mul(sky2.x).mul(vec3(U.toSun).y.max(0)).mul(0.6)));
    return light.fog(mix(deep, mirror, face), P); })();
  return m;
}

// water running down steps: a skin a hand over each tread and just off each riser, clear where it slides and white where it lands
export function fallingWater({ THREE, TSL, light }, f) {
  const { Fn, float, vec3, uv, positionWorld, normalWorld, normalize, mix, smoothstep, mx_noise_float, time } = TSL, U = light.U, line = [[f.z0, f.top + 0.1]];
  for (let i = 0; i < f.n; i++) { const z = f.z1 + f.step * i, y = f.top - f.drop * i; line.push([z + 0.05, y + 0.1], [z + 0.2, y - f.drop + 0.1]); } line.push([f.z2, f.low + 0.1]);
  const p = [], n = [], t = [], idx = []; let run = 0;
  for (let i = 0; i + 1 < line.length; i++) { const [z0, y0] = line[i], [z1, y1] = line[i + 1], L = Math.hypot(z1 - z0, y1 - y0), drop = i % 2, k = p.length / 3, ny = (z1 - z0) / L, nz = (y0 - y1) / L;
    for (const [z, y, r] of [[z0, y0, run], [z1, y1, run + L]]) for (const x of [-f.w / 2, f.w / 2]) { p.push(x, y, z); n.push(0, ny, nz); t.push(x, r); }
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); run += L + (drop ? 0 : 0); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geometry.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); geometry.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); geometry.setIndex(idx);
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, side: THREE.DoubleSide }); material.name = 'plant-fall'; material.userData.flows = { as: 'steps', speed: 1.5 }; material.setupEnvironment = () => null;
  const foam = Fn(() => { const q = uv(), N = normalize(normalWorld), s = q.y.sub(time.mul(1.5)), strands = mx_noise_float(vec3(q.x.mul(2.2), s.mul(0.55), 1)).add(mx_noise_float(vec3(q.x.mul(7), s.mul(1.6), 5)).mul(0.6)), falls = smoothstep(0.9, 0.35, N.y); return smoothstep(-0.15, 0.9, strands.add(falls.mul(0.3))).mul(mix(float(0.55), float(1), falls)); });
  material.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = foam(); return light.fog(mix(light.lit(vec3(0.07, 0.13, 0.12), N, P).add(light.skyOf(vec3(0, 1, 0)).mul(0.12)), light.lit(vec3(0.5, 0.53, 0.53), normalize(N.add(vec3(0, 0.8, 0))), P), k), P); })();
  material.opacityNode = Fn(() => foam().mul(0.45).add(0.5))();
  return { geometry, material, dispose() { geometry.dispose(); material.dispose(); } };
}
