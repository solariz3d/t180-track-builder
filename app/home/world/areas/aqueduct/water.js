// app/home/world/areas/aqueduct/water.js: WATER THAT MOVES, AND WHAT GROWS BY IT: materials of the dam and the farms in the desert's own light.
//   whiteWater(ctx, { speed, along })   falling or rushing water: white threads over grey-green, torn at its edges (uv.x across 0..1, uv.y metres along)
//   jet(ctx, from, to, { r0, r1, rise })   a thrown jet as a mesh, thin and glassy where it leaves, white and wide where it lands
//   leaf(ctx, { shadow })   a crop or hedge strip: colour from the vertex colour, broken into leaves by a noise that also cuts its edge
export function whiteWater({ THREE, TSL, light }, { speed = 6, soft = true, shadow = null, amount = 1 } = {}) {
  const { Fn, vec2, vec3, float, uv, positionWorld, normalWorld, normalize, smoothstep, mix, mx_noise_float, time } = TSL, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }); m.setupEnvironment = () => null;
  const run = () => { const u = uv(), y = u.y.sub(time.mul(speed)), a = mx_noise_float(vec3(u.x.mul(9), y.mul(0.16), 1)), b = mx_noise_float(vec3(u.x.mul(27), y.mul(0.5), 4)); return a.mul(0.6).add(b.mul(0.5)).add(0.5); };
  m.colorNode = Fn(() => { const P = positionWorld, k = run().clamp(0, 1), alb = mix(vec3(0.30, 0.36, 0.36), vec3(0.86, 0.90, 0.92), smoothstep(0.25, 0.7, k)); return light.fog(light.lit(alb, normalize(normalWorld.add(vec3(0, 0.8, 0))), P), P); })();
  m.opacityNode = Fn(() => { const u = uv(), k = run(), e = soft ? smoothstep(0, 0.22, u.x).mul(smoothstep(1, 0.78, u.x)) : float(1); return smoothstep(0.12, 0.62, k.add(e.mul(0.35)).sub(0.12)).mul(e).mul(amount); })(); return m; }

export function jet(ctx, from, to, { r0 = 1.1, r1 = 5, rise = 14, n = 44, sides = 18 } = {}) {
  const { THREE, TSL, light } = ctx, { Fn, vec3, float, uv, positionWorld, normalize, normalWorld, cameraPosition, smoothstep, mix, mx_noise_float, time, dot, abs } = TSL, pos = [], nor = [], tex = [], ix = [], at = (t) => from.map((v, k) => v + (to[k] - v) * t + (k === 1 ? 4 * rise * t * (1 - t) : 0));
  for (let i = 0; i <= n; i++) { const t = i / n, p = at(t), a = at(Math.min(1, t + 0.01)), b = at(Math.max(0, t - 0.01)), d = new THREE.Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d).normalize(), u = d.clone().cross(s), r = r0 + (r1 - r0) * Math.pow(t, 1.4); for (let k = 0; k <= sides; k++) { const f = k / sides * 2 * Math.PI, c = Math.cos(f), q = Math.sin(f); const N = s.clone().multiplyScalar(c).addScaledVector(u, q); pos.push(p[0] + N.x * r, p[1] + N.y * r, p[2] + N.z * r); nor.push(N.x, N.y, N.z); tex.push(k / sides, t); if (i && k) { const o = i * (sides + 1) + k; ix.push(o, o - 1, o - sides - 1, o - 1, o - sides - 2, o - sides - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.setIndex(ix);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld; return light.fog(light.lit(vec3(0.84, 0.88, 0.90), normalize(normalWorld.mul(0.6).add(vec3(0, 0.6, 0))), P), P); })();
  m.opacityNode = Fn(() => { const P = positionWorld, u = uv(), V = normalize(cameraPosition.sub(P)), face = abs(dot(normalize(normalWorld), V)), s = time.mul(2.1), ring = u.x.mul(2 * Math.PI), cx = TSL.cos(ring), cy = TSL.sin(ring), k = mx_noise_float(vec3(cx.mul(2.6), cy.mul(2.6), u.y.mul(6).sub(s.mul(0.9)))).mul(0.45).add(mx_noise_float(vec3(cx.mul(7), cy.mul(7), u.y.mul(19).sub(s.mul(2.6)))).mul(0.4)).add(mx_noise_float(P.mul(1.9).sub(vec3(0, 0, s.mul(6)))).mul(0.2)).add(0.56);
    return smoothstep(0.05, 0.75, face.mul(mix(float(1.5), float(0.95), u.y))).mul(smoothstep(u.y.mul(0.34).sub(0.12), u.y.mul(0.34).add(0.62), k)).mul(mix(float(0.95), float(0.62), u.y)); })();
  const o = new THREE.Mesh(g, m); o.userData.noShadow = true; o.renderOrder = 3; return o; }

export function leaf({ THREE, TSL, light }, { shadow = null, ragged = 0.5, far = 260 } = {}) {
  const { Fn, vec3, float, attribute, positionWorld, normalWorld, normalize, cameraPosition, length, smoothstep, mx_noise_float, uv, mix } = TSL, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, c = attribute('color', 'vec4'), d = length(P.sub(cameraPosition)), near = smoothstep(far, far * 0.25, d), a = mx_noise_float(P.mul(vec3(2.3, 3.1, 2.3))), b = mx_noise_float(P.mul(7.3)), k = a.mul(0.6).add(b.mul(0.5).mul(near));
    TSL.Discard(k.add(0.62).lessThan(uv().y.mul(ragged).mul(near).add(uv().y.mul(0.12))));   // uv.y: 0 at the root, 1 at the top edge
    const alb = c.xyz.mul(k.mul(0.75).add(1)).mul(mix(float(0.5), float(1.15), uv().y)), N = normalize(normalWorld.add(vec3(a.mul(0.5), 0.35, b.mul(0.5))));
    const s = light.shadeOf(P), lit = shadow ? shadow.at(P, vec3(0, 1, 0)) : float(1); return light.fog(light.lit(alb, N, P, TSL.vec2(s.x.mul(lit), s.y)), P); })(); return m; }
