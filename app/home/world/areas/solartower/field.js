// app/home/world/areas/solartower/field.js: THE MIRRORS: some ten thousand, each turned so the sun it takes goes to the receiver, face up when the sun is down.
//
//   makeField({ ctx, kit, shapes, places }) -> { near, far, shade, setSun(sunOwn, el), tick(eyeOwn), dispose, stats }
//     shapes   heliostat.glb's parts        places   layout.js mirrors()
//     near     tiles, each with its own three versions by distance (real frames, plain frames, a slab), 
//     shade    what every mirror lays on the ground, in one draw, for both
//     far      all of them in one draw, slabs only, for the view from the hub
//     sunOwn   toward the sun, in the area's own frame
import { Lod } from '../../kit/place.js';
import { MIRROR, normalOf, STOW } from './layout.js';

const TILE = 130, FULL = 230, PLAIN = 560;   // m: a tile's side; how far the real frames and the plain ones are drawn

export function makeField({ ctx, kit, shapes, places }) {
  const { THREE, TSL } = ctx, { light } = ctx, { Fn, float, vec2, vec3, uniform, positionWorld, positionLocal, positionGeometry, normalGeometry, normalWorld, cameraPosition, normalize, reflect, dot, pow, mix, smoothstep, select, floor, fract, abs, max, hash, length, mx_noise_float, instanceIndex } = TSL;
  const U = light.U, C = (k) => vec3(U[k]), toSun = vec3(U.toSun), n = places.length, mats = [], geos = [];

  // THE GLASS. It shows what stands where it looks: the sky, the sun's own disc, the canyon's wall low down, the sand below. Every facet is set a hair off its
  // neighbours, so the picture breaks along the joints. Dust lies in a film, thicker low on each facet, and old drops have run down it
  const glass = Fn(([Ng, P, uvM, id]) => {
    const cell = vec2(uvM.x.div(MIRROR.w).add(0.5).mul(7), uvM.y.div(MIRROR.h).add(0.5).mul(5)), f = floor(cell), q = fract(cell), h = hash(f.x.add(f.y.mul(7)).add(id.mul(35))), h2 = hash(f.x.mul(3).add(f.y.mul(11)).add(id.mul(29)).add(5));
    const N = normalize(Ng.add(vec3(h.sub(0.5), h2.sub(0.5), h.mul(7).fract().sub(0.5)).mul(0.012))), V = normalize(P.sub(cameraPosition)), R = reflect(V, N);
    const sand = light.lit(vec3(0.6, 0.34, 0.2), vec3(0, 1, 0), P), rock = mix(light.lit(vec3(0.46, 0.2, 0.12), normalize(vec3(R.x.negate(), 0.15, R.z.negate())), P), C('hor'), 0.42);
    const sky = light.skyOf(vec3(R.x, R.y.max(0.02), R.z)), seen = mix(sand, mix(rock, sky, smoothstep(0.055, 0.085, R.y.add(mx_noise_float(vec3(R.x.mul(9), 0, R.z.mul(9))).mul(0.02)))), smoothstep(-0.012, 0.004, R.y));
    const s = dot(R, toSun).max(0), sun = C('sunCol').mul(U.oSun).mul(pow(s, float(9000)).mul(260).add(pow(s, float(260)).mul(2.2)));
    const film = mx_noise_float(vec3(uvM.mul(0.6), id)).mul(0.5).add(0.5).mul(0.09).add(smoothstep(0.35, 0, q.y).mul(0.10)).add(smoothstep(0.55, 0.9, mx_noise_float(vec3(uvM.x.mul(7), uvM.y.mul(0.5), id.mul(1.7)))).mul(0.10)).add(0.03);
    const joint = smoothstep(0.012, 0.028, q.x.min(float(1).sub(q.x))).mul(smoothstep(0.009, 0.02, q.y.min(float(1).sub(q.y))));
    return mix(seen.mul(0.88).add(sun), light.lit(vec3(0.62, 0.44, 0.31), N, P), film).mul(joint.mul(0.75).add(0.25)); });
  const mirror = (plain) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = plain ? 'heliostat-slab' : 'heliostat-glass'; m.setupEnvironment = () => null; mats.push(m);
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), p = positionGeometry;
      // behind: grey-coated steel, and on the slab the trusses that a far one has no shape for
      let back = vec3(0.30, 0.30, 0.29); if (plain) { const x = abs(p.x), bars = smoothstep(0.24, 0.08, abs(x.sub(3.7))).add(smoothstep(0.24, 0.08, abs(x.sub(2.2)))).add(smoothstep(0.24, 0.08, x)).add(smoothstep(0.45, 0.25, abs(p.y)).mul(1.3)).min(1); back = mix(vec3(0.135, 0.13, 0.125), vec3(0.42, 0.42, 0.40), bars); }
      return light.fog(select(normalGeometry.z.greaterThan(0.5), glass(N, P, p.xy, float(instanceIndex)), light.lit(back, N, P)), P); })();
    return m; };
  const glassMat = mirror(false), slabMat = mirror(true), frame = { painted: { tint: [0.78, 0.8, 0.8], metal: 0.45, rust: 0, dust: 0.3, low: [0, 0], streak: 0.1 } }, foot = { painted: { tint: [0.8, 0.8, 0.78], metal: 0.35, rust: 0.04, streak: 0.45, low: [0.9, 0.6] } };
  const dress = (wear, far) => (name) => (name === 'mirror' ? glassMat : kit.surface(name, { ...wear[name], ...(far ? { far: true } : {}) }));
  const slab = new THREE.BoxGeometry(MIRROR.w, MIRROR.h, 0.2).translate(0, 0, 0.52); geos.push(slab);

  // ---- where they stand: sorted into tiles, so a tile is a run of neighbours ----
  const by = new Map(); places.forEach((p) => { const k = `${Math.floor(p[0] / TILE)},${Math.floor(p[1] / TILE)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
  const near = new THREE.Group(), tiles = [], order = []; near.name = 'heliostats';
  const inst = (g, m, count) => { const im = new THREE.InstancedMesh(g, m, count); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return im; };
  const M = new THREE.Matrix4(), all = inst(slab, slabMat, n); all.name = 'heliostats-far'; all.frustumCulled = false;
  for (const list of by.values()) { const c = [0, 0]; for (const p of list) { c[0] += p[0] / list.length; c[1] += p[1] / list.length; }
    const l = new Lod(), heads = [], level = (parts, far, useSlab) => { const g = new THREE.Group();
      for (const { part, wear, turns } of parts) for (const q of part.prims) { const im = inst(q.geometry, dress(wear, far)(q.surface), list.length); if (turns) heads.push(im); else { list.forEach((p, i) => im.setMatrixAt(i, M.makeRotationY(p[2]).setPosition(p[0] - c[0], 0, p[1] - c[1]))); } g.add(im); }
      if (useSlab) { const im = inst(slab, slabMat, list.length); heads.push(im); g.add(im); } return g; };
    l.addLevel(level([{ part: shapes.head, wear: frame, turns: true }, { part: shapes.post, wear: foot }], false), 0);
    l.addLevel(level([{ part: shapes.head_mid, wear: frame, turns: true }, { part: shapes.post_mid, wear: foot }], true), FULL, 0.05);
    l.addLevel(level([{ part: shapes.post_mid, wear: foot }], true, true), PLAIN, 0.05);
    const ball = new THREE.Sphere(new THREE.Vector3(0, 6, 0), Math.max(...list.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + 9); l.traverse((o) => { if (o.isInstancedMesh) o.boundingSphere = ball; });
    l.position.set(c[0], 0, c[1]); near.add(l); tiles.push({ c, heads, from: order.length, count: list.length }); order.push(...list); }

  // ---- the shade on the ground: each mirror laid flat along the sun. It never overlaps itself (the same height everywhere, and only the first is kept) ----
  const uS = uniform(new THREE.Vector3(0, 1, 0)), uShade = uniform(0), sheet = new THREE.PlaneGeometry(MIRROR.w, MIRROR.h).translate(0, 0, 0.6), sm = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); geos.push(sheet); mats.push(sm);
  sm.name = 'heliostat-shade'; sm.setupEnvironment = () => null; sm.depthFunc = THREE.LessDepth; const away = (p) => length(p.sub(vec3(uEye))), uEye = uniform(new THREE.Vector3());
  sm.positionNode = Fn(() => { const p = positionLocal, f = p.sub(uS.mul(p.y.div(uS.y.max(0.05)))), d = away(f); return vec3(f.x, d.mul(0.0012).min(2.4).add(0.04), f.z); })();
  // what the ground keeps when its sun is taken: its sky light over all its light. Laid on by multiplying, so the ground's own grain stays
  sm.colorNode = Fn(() => { const P = positionWorld, amb = C('oAmb').mul(0.85), all = C('oAmb').add(C('sunCol').mul(U.oSun).mul(toSun.y.max(0))); return mix(vec3(1), amb.div(all.max(1e-4)), light.sunAt(P).mul(uShade).mul(float(1).sub(light.haze(P)))); })();
  const shade = new THREE.InstancedMesh(sheet, sm, n); shade.instanceMatrix = all.instanceMatrix; shade.frustumCulled = false; shade.name = 'heliostats-shade'; shade.renderOrder = 1;

  // dry grass where the wash water runs off the glass
  const tufts = []; places.forEach((p, i) => { for (let k = 0; k < 2; k++) { const h = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, a = h * 40 + k, r = 0.8 + 5 * h * h; if (h > 0.62) continue; tufts.push({ x: p[0] + r * Math.cos(a), y: 0, z: p[1] + r * Math.sin(a), yaw: a, scale: 0.7 + h * 1.6 }); } });
  near.add(kit.many(shapes.tuft, tufts, { far: shapes.tuft_far, farAt: 90, tile: 110, wear: { painted: { tint: [0.86, 0.66, 0.36], rust: 0, wear: 0, dust: 0, streak: 0, low: [0, 0], twoSided: true, vary: 0.3 } } }));

  const N = [0, 1, 0];
  const setSun = (s, el) => { const A = all.instanceMatrix.array;
    for (const t of tiles) { for (let i = 0; i < t.count; i++) { const p = order[t.from + i]; normalOf(p[0], p[1], s, N);
        let xx = N[2], xz = -N[0], l = Math.hypot(xx, xz); if (l < 1e-4) { xx = Math.cos(p[2]); xz = -Math.sin(p[2]); l = 1; } xx /= l; xz /= l;      // the width stays level; only the face tilts
        const yx = N[1] * xz, yy = N[2] * xx - N[0] * xz, yz = -N[1] * xx, j = (t.from + i) * 16;
        A[j] = xx; A[j + 1] = 0; A[j + 2] = xz; A[j + 3] = 0; A[j + 4] = yx; A[j + 5] = yy; A[j + 6] = yz; A[j + 7] = 0; A[j + 8] = N[0]; A[j + 9] = N[1]; A[j + 10] = N[2]; A[j + 11] = 0; A[j + 12] = p[0]; A[j + 13] = MIRROR.pivot; A[j + 14] = p[1]; A[j + 15] = 1; }
      for (const im of t.heads) { const B = im.instanceMatrix.array; B.set(A.subarray(t.from * 16, (t.from + t.count) * 16)); for (let i = 0; i < t.count; i++) { B[i * 16 + 12] -= t.c[0]; B[i * 16 + 14] -= t.c[1]; } im.instanceMatrix.needsUpdate = true; } }
    all.instanceMatrix.needsUpdate = true; uS.value.set(s.x, s.y, s.z); uShade.value = Math.max(0, Math.min(1, (el - 2.5) / 3)); };
  const dispose = () => { near.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); all.dispose(); mats.forEach((m) => m.dispose()); geos.forEach((g) => g.dispose()); };
  return { near, far: all, shade, setSun, tick: (eye) => { uEye.value.copy(eye); shade.visible = uShade.value > 0 && (eye.y > 40 || Math.hypot(eye.x, eye.z) < 1900); }, dispose, stats: { mirrors: n, tiles: tiles.length, headTris: shapes.head.tris, slabTris: n * 12 } };
}
