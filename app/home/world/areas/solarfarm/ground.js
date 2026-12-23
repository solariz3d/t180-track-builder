// app/home/world/areas/solarfarm/ground.js: THE GROUND OF THE SOLAR FARM: the ways worn between the blocks, the gravel of the yard and the court, the fence with what the
// wind left against it, the shade of what stands alone, and the lamps' light at the huts.
//
//   makeGround({ ctx, kit, stuff }) -> { group, raise(eye in own metres), dispose }
// Flat things are lifted a little with the eye's distance: far off the depth picture cannot tell a hand's breadth from nothing.
import { geo } from '../../kit/index.js';
import { WAYS, FENCE, YARD, COURT, FORECOURT, CANOPY, HUTS, HUT, LAMPS, APPROACH } from './layout.js';

export function makeGround({ ctx, kit, stuff }) {
  const { THREE, TSL, light } = ctx, { Fn, float, vec2, vec3, attribute, varying, positionGeometry, positionWorld, normalWorld, normalize, smoothstep, mix, abs, max, min, fract, length, fwidth, exp, uv, cos, sin, step } = TSL;
  const group = new THREE.Group(), floor = new THREE.Group(), geos = [], keep = (g) => { geos.push(g); return g; }, U = light.U, C = (k) => vec3(U[k]), nz = stuff.nz; group.name = 'solarfarm-ground'; group.add(floor);
  // the desert's own drifting sand (outside/desert.js), for what is made of it
  const sandOf = (P) => mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), TSL.mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5));

  // ---- the ways: packed earth, two darker wheel lines each side of a paler crown; the main way broader and stonier. On the wash truck's rounds the tyres' print and the
  // wet it left. aWay: metres from the middle, metres along, half the width, 1 on the main way ----
  const wayMat = stuff.basic('way', { transparent: true, depthWrite: false }), w = attribute('aWay', 'vec4');
  wayMat.positionNode = Fn(() => { const p = positionGeometry; return vec3(p.x, stuff.eyeLift(p, 1.0).add(p.y), p.z); })();
  wayMat.colorNode = Fn(() => { const P = positionWorld, x = w.x, s = w.y, near = smoothstep(0.25, 0.04, fwidth(x)), wob = nz(vec2(s.mul(0.006), 0.3)).r.sub(0.5).mul(1.1), rut = (at, wide) => smoothstep(wide, wide * 0.3, abs(abs(x.sub(wob)).sub(at)));
    const worn = max(rut(1.05, 0.5), rut(3.1, 0.55).mul(0.65).mul(step(5, w.z))).mul(nz(vec2(x.mul(0.2), s.mul(0.02))).g.mul(0.5).add(0.6)), stones = nz(P.xz.mul(1.1)).b, fine = nz(P.xz.mul(4.3)).b;
    let alb = mix(vec3(0.60, 0.40, 0.27), vec3(0.47, 0.30, 0.195), worn.mul(0.8)).mul(stones.mul(0.16).add(0.92)).mul(mix(float(1), fine.mul(0.3).add(0.85), near));
    alb = mix(alb, vec3(0.53, 0.43, 0.335).mul(stones.mul(0.3).add(0.85)), w.w.mul(float(0.75).sub(worn.mul(0.5))));
    const tread = step(0.5, fract(s.mul(6.2).add(abs(x.sub(wob)).mul(5)))).mul(rut(1.05, 0.22)).mul(smoothstep(0.05, 0.012, fwidth(s))), wet = smoothstep(0.56, 0.72, nz(vec2(x.mul(0.07), s.mul(0.013))).r).mul(0.22);
    return light.fog(light.lit(alb.mul(float(1).sub(tread.mul(0.10)).sub(wet)), vec3(0, 1, 0), P), P); })();
  wayMat.opacityNode = Fn(() => smoothstep(1.0, 0.76, abs(w.x).div(w.z).add(nz(vec2(w.x.mul(0.05), w.y.mul(0.021))).b.sub(0.5).mul(0.34))).mul(0.94))();
  { const pos = [], at = [], ix = []; for (const q of WAYS) { if (q.h || q.name === 'yard loop') continue; const [[ax, az], [bx, bz]] = q.p, l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, half = q.w / 2 + 0.9, n = Math.max(1, Math.round(l / 40));
      for (let i = 0; i <= n; i++) for (const c of [-1, 0, 1]) { pos.push(ax + tx * l * i / n - tz * c * half, 0.045, az + tz * l * i / n + tx * c * half); at.push(c * half, l * i / n, half, q.kind === 'main' ? 1 : 0); if (i && c < 1) { const o = pos.length / 3 - 1; ix.push(o - 3, o - 2, o, o - 2, o + 1, o); } } }
    // the way up to the gate follows the land
    { const land = ctx.land.local(ctx.place), half = APPROACH.w / 2 + 0.9, C = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]; let s = 0, first = true; APPROACH.p.forEach(([x, z], i) => { if (!i) return; const [u, v] = APPROACH.p[i - 1], l = Math.hypot(x - u, z - v), tx = (x - u) / l, tz = (z - v) / l, n = Math.ceil(l / 1.5); for (let k = first ? 0 : 1; k <= n; k++) { const px = u + (x - u) * k / n, pz = v + (z - v) * k / n; C.forEach((c, j) => { const X = px - tz * c * half, Z = pz + tx * c * half; pos.push(X, Math.max(land(X, Z), land(X, Z + 0.8), land(X, Z - 0.8)) + 0.07, Z); at.push(c * half, s + l * k / n, half, 0); if (!(first && !k) && j) { const o = pos.length / 3 - 1; ix.push(o - 10, o - 9, o - 1, o - 9, o, o - 1); } }); } first = false; s += l; }); }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(at, 4)); g.setIndex(ix); wayMat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, wayMat); m.name = 'solarfarm-ways'; m.renderOrder = 0.3; m.frustumCulled = false; group.add(m); }

  // ---- gravel, in real stones: the yard's pale, the court's warmer ----
  const bed = (r, tint, y) => { const g = keep(geo(new THREE.PlaneGeometry(r.w, r.d, Math.ceil(r.w / 12), Math.ceil(r.d / 12)).rotateX(-Math.PI / 2).translate(r.x, 0, r.z), { box: true })), m = new THREE.Mesh(g, kit.surface('gravel', { tint, dust: 0.15 })); m.position.y = y; m.name = 'solarfarm-gravel'; floor.add(m); };
  bed(YARD, [1.12, 1.45, 1.85], 0.03); bed(COURT, [1.05, 1.22, 1.4], 0.03); for (const c of CANOPY.all) bed({ x: 0, z: c.z, w: 25.6, d: c.d + (c.z > 400 ? 0 : 6) }, [1.1, 1.35, 1.6], 0.035); bed(FORECOURT, [1.0, 1.12, 1.25], 0.03);
  const kerb = keep(geo(new THREE.BoxGeometry(0.25, 0.3, 1), { box: true })), K = new THREE.Matrix4(), rims = []; for (const r of [YARD, COURT]) { for (const s of [-1, 1]) { rims.push([r.x + s * r.w / 2, r.z, 0, r.d + 0.25]); rims.push([r.x, r.z + s * r.d / 2, Math.PI / 2, r.w + 0.25]); } }
  const edge = new THREE.InstancedMesh(kerb, kit.surface('concrete', { low: [0.1, 0.4] }), rims.length); rims.forEach(([x, z, a, l], i) => edge.setMatrixAt(i, K.makeRotationY(a).multiply(new THREE.Matrix4().makeScale(1, 1, l)).setPosition(x, -0.05, z))); edge.name = 'solarfarm-kerbs'; group.add(edge);

  // ---- the fence's mesh: woven wire, each pixel given the share of it that is wire; finer mesh along the foot, three barbed strands over the top leaning out ----
  const mesh = stuff.basic('mesh', { transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const wire = (a, p, t) => { const f = max(fwidth(a), 1e-4), d = abs(fract(a.div(p)).sub(0.5)).mul(p), c = float(t / 2).add(f.mul(0.5)).sub(d).div(f).clamp(0, 1).mul(float(t).div(f).min(1)); return mix(c, float(t / p), smoothstep(0.35 * p, 0.8 * p, f)); };
  mesh.opacityNode = Fn(() => { const q = uv(), a = q.x.add(q.y).mul(0.7071), b = q.x.sub(q.y).mul(0.7071), net = max(wire(a, 0.05, 0.0042), wire(b, 0.05, 0.0042)), foot = max(wire(q.x, 0.026, 0.0024), wire(q.y, 0.026, 0.0024)).mul(step(q.y, 0.6)), f = max(fwidth(q.y), 1e-4);
    const strand = (y) => float(0.004).add(f.mul(0.5)).sub(abs(q.y.sub(y))).div(f).clamp(0, 1).mul(float(0.008).div(f).min(1)); return max(max(net, foot).mul(step(q.y, 2.1)), max(strand(2.1), max(strand(2.22), max(strand(2.34), strand(2.46))))).mul(0.95); })();
  mesh.colorNode = Fn(() => light.fog(light.lit(vec3(0.36, 0.35, 0.335), vec3(0, 0.7, 0), positionWorld), positionWorld))();
  { const pos = [], q = [], ix = [], X = FENCE.x, Z = FENCE.z, G = FENCE.gate / 2; let s = 0; const run = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz1 = (bx - ax) / l, out = Math.sign(nx * (ax + bx) + nz1 * (az + bz)) || 1, n = Math.ceil(l / 60);
      for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; for (const [y, o] of [[0.02, 0], [2.1, 0], [2.46, 0.27]]) { pos.push(x + nx * out * o, y, z + nz1 * out * o); q.push(s + l * i / n, y); } if (i) { const b = pos.length / 3 - 6; for (const k of [0, 1]) ix.push(b + k, b + k + 3, b + k + 1, b + k + 1, b + k + 3, b + k + 4); } } s += l; };
    run(-X, -Z, X, -Z); run(X, -Z, X, Z); run(X, Z, G, Z); run(-G, Z, -X, Z); run(-X, Z, -X, -Z);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, mesh); m.name = 'solarfarm-fence'; m.frustumCulled = false; m.renderOrder = 1.6; group.add(m); }

  // ---- sand the west wind laid against the fence: long low drifts, steep on the lee side, none of them whole ----
  const sand = stuff.basic('drift'); sand.colorNode = Fn(() => { const P = positionWorld, n = nz(P.xz.mul(0.3)), rip = sin(P.x.mul(9).add(P.z.mul(4)).add(n.r.mul(9))).mul(0.05).mul(smoothstep(0.05, 0.01, fwidth(P.x))), N = normalize(normalWorld.add(vec3(rip, 0, rip))); return light.fog(light.lit(sandOf(P).mul(n.b.mul(0.12).add(0.96)), N, P), P); })();
  { const pos = [], ix = [], lump = (s, k) => Math.max(0, Math.sin(s * 0.031 + k) * 0.6 + Math.sin(s * 0.083 + 2 * k) * 0.35 + Math.sin(s * 0.21 + 3 * k) * 0.12 + 0.05);
    const run = (ax, az, bx, bz, k, most) => { const l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, n = Math.ceil(l / 2.5), c = 9; for (let i = 0; i <= n; i++) { const s = l * i / n, h = lump(s, k) * most * Math.min(1, s / 8, (l - s) / 8); for (let j = 0; j < c; j++) { const t = j / (c - 1) * 2 - 1, wide = 1.1 + h * 3.6, o = t * wide + 0.25 * Math.sin(s * 0.11), y = h * Math.pow(Math.max(0, 1 - t * t), 1.4) * (1 - 0.25 * t) - 0.06 + (Math.abs(t) === 1 ? -0.1 : 0); pos.push(ax + tx * s - tz * o, y, az + tz * s + tx * o); }
        if (i) for (let j = 0; j + 1 < c; j++) { const a = pos.length / 3 - 2 * c + j; ix.push(a, a + c, a + 1, a + 1, a + c, a + c + 1); } } };
    run(-FENCE.x, FENCE.z + 0.4, -FENCE.gate / 2 - 7, FENCE.z + 0.4, 1, 0.62); run(FENCE.gate / 2 + 7, FENCE.z + 0.4, FENCE.x, FENCE.z + 0.4, 4, 0.6); run(-FENCE.x + 0.3, FENCE.z, -FENCE.x + 0.3, -FENCE.z, 2, 0.45); run(FENCE.x, -FENCE.z, FENCE.x, FENCE.z, 5, 0.5);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(4) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, sand); m.name = 'solarfarm-drifts'; group.add(m); }

  // ---- the shade of what stands alone: for each a quad that covers it; at each point the ray to the sun is tried against the box. aAt: x, z, yaw, height; aSize: w, d ----
  const alone = [...HUTS.filter((h) => !h.court).map((h) => [h.x, h.z, h.yaw, HUT.h, HUT.w + 0.3, HUT.d + 0.5])], bs = stuff.basic('box-shade', { transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), aAt = attribute('aAt', 'vec4'), aSize = attribute('aSize', 'vec2');
  const yaw0 = Math.PI / 2 - ctx.place.heading * Math.PI / 180, sunOwn = Fn(() => { const s = vec3(U.toSun), c = Math.cos(yaw0), n = Math.sin(yaw0); return vec3(s.x.mul(c).sub(s.z.mul(n)), s.y.max(0.09), s.x.mul(n).add(s.z.mul(c))); })();
  bs.positionNode = Fn(() => { const p = positionGeometry, sh = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y).mul(aAt.w).negate(), size = float(16), q = vec2(aAt.x, aAt.y).add(sh.mul(0.5)).add(vec2(p.x, p.z).mul(size.add(length(sh)))); return vec3(q.x, stuff.eyeLift(vec3(q.x, 0, q.y), 1.1).add(0.05), q.y); })();
  const lp = varying(Fn(() => { const p = positionGeometry, sh = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y).mul(aAt.w).negate(), q = sh.mul(0.5).add(vec2(p.x, p.z).mul(float(16).add(length(sh)))), c = cos(aAt.z), n = sin(aAt.z); return vec2(q.x.mul(c).sub(q.y.mul(n)), q.x.mul(n).add(q.y.mul(c))); })()), sl = varying(Fn(() => { const c = cos(aAt.z), n = sin(aAt.z), k = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y); return vec2(k.x.mul(c).sub(k.y.mul(n)), k.x.mul(n).add(k.y.mul(c))); })()), hh = varying(aAt.w), ss = varying(aSize);
  bs.colorNode = Fn(() => { const slab = (o, k, h) => { const kk = TSL.select(abs(k).lessThan(1e-3), float(1e-3), k), a = h.negate().sub(o).div(kk), b = h.sub(o).div(kk); return vec2(min(a, b), max(a, b)); }, a = slab(lp.x, sl.x, ss.x.mul(0.5)), b = slab(lp.y, sl.y, ss.y.mul(0.5)), t0 = max(max(a.x, b.x), 0), t1 = min(min(a.y, b.y), hh), hit = smoothstep(-0.05, 0.25, t1.sub(t0));
    const land = light.shadeOf(positionWorld), amb = C('oAmb').mul(land.y), sunE = C('sunCol').mul(U.oSun).mul(land.x).mul(vec3(U.toSun).y.max(0)), e = vec2(abs(lp.x).sub(ss.x.mul(0.5)), abs(lp.y).sub(ss.y.mul(0.5))), foot = exp(length(max(e, vec2(0))).mul(-0.9)).mul(0.4);
    return mix(vec3(1), amb.div(amb.add(sunE).max(1e-4)).mul(hit).add(float(1).sub(hit)).mul(float(1).sub(foot)), float(1).sub(light.haze(positionWorld))); })();
  const spots = (list, mat, attrs, name, order) => { const g0 = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = keep(new THREE.InstancedBufferGeometry()); g.setIndex(g0.index); g.setAttribute('position', g0.attributes.position); g.setAttribute('uv', g0.attributes.uv); for (const [k, n, f] of attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), n)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.name = name; group.add(m); };
  spots(alone, bs, [['aAt', 4, (a) => a.slice(0, 4)], ['aSize', 2, (a) => a.slice(4)]], 'solarfarm-box-shade', 1);

  // ---- the lamps' light on the ground at the huts (the yard, the gate and the canopy have the kit's own) ----
  const pool = stuff.basic('pool', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), at2 = attribute('aAt', 'vec4'), here = varying(uv().sub(0.5).mul(2));
  pool.positionNode = Fn(() => { const p = positionGeometry, q = vec3(p.x.mul(26).add(at2.x), 0, p.z.mul(26).add(at2.y)); return vec3(q.x, stuff.eyeLift(q, 1).add(0.06), q.z); })();
  pool.colorNode = Fn(() => { const r = length(here), k = smoothstep(1, 0, r); return vec3(0.6, 0.33, 0.19).mul(vec3(1, 0.72, 0.42)).mul(k.mul(k).mul(0.62)).mul(smoothstep(0.35, 0.8, U.night)).mul(float(1).sub(light.haze(positionWorld))); })();
  spots(LAMPS.slice(0, HUTS.length), pool, [['aAt', 4, ([x, z]) => [x, z, 0, 0]]], 'solarfarm-pools', 2);

  const raise = (d) => { floor.position.y = Math.min(1.0, d * 0.0012, d * d * 5e-6); };
  return { group, raise, sandOf, dispose: () => { geos.forEach((g) => g.dispose()); edge.dispose(); } };
}
