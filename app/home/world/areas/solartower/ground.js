// app/home/world/areas/solartower/ground.js: THE GROUND OF THE SOLAR TOWER: the graded floor under the mirrors with the ways worn round and through it, and the
// power block's own floor: concrete at the tower's foot, gravel round it, the paved way in.
//
//   makeGround({ ctx, kit, shadow }) -> { group, tick(eyeOwn), dispose }
import { geo } from '../../kit/place.js';
import { SPOKES, RINGS, R_BLOCK, R_IN, FENCE } from './layout.js';

export function makeGround({ ctx, kit, shadow }) {
  const { THREE, TSL, light } = ctx, { Fn, float, vec2, vec3, attribute, positionWorld, positionLocal, modelWorldMatrix, vec4, cameraPosition, smoothstep, mix, abs, length, mx_noise_float } = TSL;
  const group = new THREE.Group(), own = [], keep = (x) => { own.push(x); return x; }; group.name = 'solartower-ground';

  // ---- the ways: strips laid on the graded floor, lifted a little with distance so they never flicker. aWay: metres from the middle, metres along, half width ----
  const wayOf = (paved) => { const way = keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })); way.name = paved ? 'solartower-road' : 'solartower-way'; way.setupEnvironment = () => null;
  way.positionNode = Fn(() => { const w = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz; return positionLocal.add(vec3(0, length(w.sub(cameraPosition)).mul(0.0009).add(0.03), 0)); })();
  const wA = attribute('aWay', 'vec3'), nz = (x, y, s) => mx_noise_float(vec3(x, y, s));
  way.colorNode = Fn(() => { const P = positionWorld, x = wA.x, s = wA.y, w = nz(s.mul(0.02), 0, 4).mul(0.35), rut = (at) => smoothstep(0.42, 0.12, abs(abs(x.sub(w)).sub(at)));
    const worn = rut(0.95).max(rut(2.9).mul(0.7)).mul(nz(x.mul(0.6), s.mul(0.07), 1).mul(0.3).add(0.8)), stones = nz(x.mul(5), s.mul(5), 2).mul(0.5).add(0.5);
    // paved: tar gone grey, darker where the tyres run, sand blown in from both edges
    const tar = mix(mix(vec3(0.17, 0.155, 0.14), vec3(0.115, 0.105, 0.097), worn), vec3(0.52, 0.33, 0.21), smoothstep(0.62, 0.98, abs(x).div(wA.z).add(nz(s.mul(0.11), x.mul(0.2), 9).mul(0.28))));
    const alb = (paved ? tar : mix(vec3(0.60, 0.385, 0.25), vec3(0.47, 0.285, 0.175), worn)).mul(stones.mul(0.22).add(0.88)).add(smoothstep(0.7, 1.0, abs(x).div(wA.z)).mul(vec3(0.05, 0.04, 0.03)));
    return light.fog(light.lit(alb, vec3(0, 1, 0), P), P); })();
  way.opacityNode = Fn(() => smoothstep(1, 0.72, abs(wA.x).div(wA.z).add(nz(wA.x.mul(0.35), wA.y.mul(0.09), 6).mul(0.2))).mul(paved ? 1 : 0.92))(); return way; }, way = wayOf(false), tar = wayOf(true);
  const strip = (pts, half, mat = way, closed = false) => { const pos = [], at = [], ix = []; let s = 0; pts.forEach(([x, z], i) => { const a = pts[closed ? (i - 1 + pts.length) % pts.length : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); for (const c of [-1, 0, 1]) { pos.push(x - tz * c * half, 0, z + tx * c * half); at.push(c * half, s, half); } if (i) for (let q = 0; q < 2; q++) { const o = (i - 1) * 3 + q; ix.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); } });
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.renderOrder = mat === way ? 0 : 0.5; group.add(m); return m; };
  const circle = (r, n = Math.ceil(r * 0.5)) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);
  for (const q of RINGS) strip(circle(q.r), q.half); 
  for (const s of SPOKES) if (!s.paved) strip(Array.from({ length: 80 }, (_, i) => { const r = R_BLOCK + (RINGS[2].r - R_BLOCK) * i / 79; return [r * Math.cos(s.a), r * Math.sin(s.a)]; }), s.half * 0.75);
  for (let r = 300, k = 0; r < 1350; r += 118, k++) if (Math.abs(r - 545) > 40) strip(circle(r), 2.6);   // where the wash truck goes between the rings
  strip(circle(FENCE + 5), 4);
  strip(Array.from({ length: 60 }, (_, i) => [0, R_BLOCK - 6 + (1470 - R_BLOCK + 6) * i / 59]), 5.2, tar);

  // ---- the power block's floor, real surfaces with the place's own shadow on them; raised as one with distance ----
  const floor = new THREE.Group(); floor.name = 'solartower-floor'; group.add(floor);
  const disc = (r0, r1, y, name, o, seg = 128) => { const g = keep(geo(new THREE.RingGeometry(r0, r1, seg, Math.max(1, Math.round((r1 - r0) / 12))).rotateX(-Math.PI / 2), { box: true })), m = new THREE.Mesh(g, kit.surface(name, { shadow, ...o })); m.position.y = y; floor.add(m); return m; };
  for (const [a, b] of [[0, R_BLOCK - 14], [R_BLOCK - 6, R_BLOCK + 5]]) disc(a, b, 0.04, 'gravel', { tint: [1.0, 1.14, 1.34], dust: 0.15 });
  disc(0, 24, 0.3, 'concrete', { low: [0, 0], dust: 0.6 });
  const rim = new THREE.Mesh(keep(geo(new THREE.CylinderGeometry(24, 24, 0.3, 128, 1, true).translate(0, 0.15, 0), { box: true })), kit.surface('concrete', { shadow, low: [0, 0] })); floor.add(rim);
  const road = (w, x, z0, z1, y = 0.17) => { const g = keep(geo(new THREE.PlaneGeometry(w, z1 - z0, 2, Math.ceil((z1 - z0) / 40)).rotateX(-Math.PI / 2).translate(x, 0, (z0 + z1) / 2), { box: true })), m = new THREE.Mesh(g, kit.surface('asphalt', { shadow, dust: 0.06, tint: [1.7, 1.6, 1.45] })); m.position.y = y; floor.add(m); };
  road(8, 0, 23, R_BLOCK - 5);
  const loop = disc(R_BLOCK - 14, R_BLOCK - 6, 0.1, 'asphalt', { dust: 0.06, tint: [1.7, 1.6, 1.45] }); loop.name = 'solartower-loop';

  const tick = (eye) => { const d = eye.length(); floor.position.y = Math.min(2.4, d * 0.0012); };
  return { group, tick, dispose: () => own.forEach((x) => x.dispose()) };
}
