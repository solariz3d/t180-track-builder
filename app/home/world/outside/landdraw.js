// app/home/world/outside/landdraw.js: THE LAND AS IT IS DRAWN: the tiles near and far, the rock's shadow by the clock, the roads on it, the lake, and the rooms
// behind the mouths in the rock. land.js holds the heights, desert.js the light and the colours, and it calls this once.
//
//   makeShade(land, casters)        { tex, of(P) -> vec2(sun 0..1, open sky 0..1), setSun(dir, { now, dark }), step(renderer), cast(list), dispose }
//   drawTiles({ land, mat, mouthMat, mouths })   { group, look(eye), dispose }
//   drawRoads({ land, roads, mat }), drawLake({ mat, lake, dam }), drawRoom({ mouth, mat })   meshes
//   mouthsOf(areas)                 the plan's openings as sums: { local(P) nodes, inside(x, z), hole(P), sun(P, toSun), ... }
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import * as LAND from './land.js';
import { makeShadeWork, ROWS } from './shade.js';
import { AREAS, toLocal, toWorld, archAt } from '../areas/plan.js';
const { Fn, float, vec2, vec3, length, smoothstep, texture, abs, max, min, sqrt, select, attribute, positionLocal, cameraPosition, modelWorldMatrix, vec4 } = TSL;

// ---- the shade: for each point of a 10 m grid the height the rock's shadow reaches (red) and how much sky it leaves (green). A thing is in the sun where it stands
// above the shadow, whatever it is: sand, a pylon's top, an arch. Worked out at once the first time and after a jump; as the clock moves, a little a frame (shade.js) ----
const CELL = 10;
export function makeShade(land, hub = []) {
  const g = land.grid(CELL), N = g.N, data = new Uint16Array(N * N * 2), half = THREE.DataUtils.toHalfFloat, k = CELL / LAND.SKY_CELL;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * k, z = j * k, a = Math.min(LAND.SKY_N - 2, x | 0), b = Math.min(LAND.SKY_N - 2, z | 0), u = x - a, w = z - b, q = b * LAND.SKY_N + a, s = land.sky; data[2 * (j * N + i) + 1] = half(((s[q] * (1 - u) + s[q + 1] * u) * (1 - w) + (s[q + LAND.SKY_N] * (1 - u) + s[q + LAND.SKY_N + 1] * u) * w) / 255); }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const FLOOR = 7;   // m: where nothing shades a place the shadow is held this little under the ground, so an edge between two points is a slope and not a saw
  const write = (j0, j1, S) => { for (let i = j0 * N; i < j1 * N; i++) data[2 * i] = half(Math.max(g.H[i] - FLOOR, S[i])); };
  // a new shade goes to the card some rows a frame, into a picture nobody reads; whole, the card copies it over the one the land reads (the same one always, so
  // no material is touched)
  let band = null, back = null, card = null; const box = new THREE.Box2(), to = new THREE.Vector2();
  const pic = (d, rows) => { const t = new THREE.DataTexture(d, N, rows, THREE.RGFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  const send = (j0, j1) => { if (!band) { band = pic(new Uint16Array(N * ROWS * 2), ROWS); back = pic(null, N); back.source.dataReady = false; } band.image.data.set(data.subarray(2 * j0 * N, 2 * j1 * N)); band.needsUpdate = true;
    box.min.set(0, 0); box.max.set(N, j1 - j0); card.copyTextureToTexture(band, back, box, to.set(0, j0)); };
  const show = () => card.copyTextureToTexture(back, tex);
  const work = makeShadeWork({ grid: g, write, send, show, casters: hub });
  const setSun = (d, how) => { if (work.set(d, how)) tex.needsUpdate = true; };
  const step = (renderer) => { card = renderer; work.step(); }, cast = work.cast;
  const of = Fn(([P]) => { const q = P.xz.add(LAND.HALF).div(CELL).add(0.5), tap = (x, z) => texture(tex, q.add(vec2(x, z)).div(N)).level(0), a = tap(0.42, 0.14), b = tap(-0.14, 0.42), c = tap(-0.42, -0.14), d = tap(0.14, -0.42);
    const on = (s) => smoothstep(-2.6, 1.4, P.y.sub(s.x)), k = smoothstep(LAND.HALF - 60, LAND.HALF - 500, max(abs(P.x), abs(P.z)));   // past the land's own square nothing is known: full sun, met gently
    return TSL.mix(vec2(1, 1), vec2(on(a).add(on(b)).add(on(c)).add(on(d)).mul(0.25), a.y.add(c.y).mul(0.5)), k); });
  return { tex, of, busy: work.busy, setSun, step, cast, dispose: () => { tex.dispose(); if (band) { band.dispose(); back.dispose(); } } };
}

// ---- the tiles: each drawn with all its points, every second or every fourth, by how far the eye is. All of a tile's versions share its points ----
export const LAND_ORDER = 0.1;   // the land's place in the order of drawing
const NEAR_K = [[1, 1500], [2, 3600], [4, Infinity]];   // every k-th point inside this many metres of a 5 m tile; others by the size of their own step
export function drawTiles({ land, mat, mouthMat, mouths }) {
  const group = new THREE.Group(), idx = NEAR_K.map(([k]) => new THREE.BufferAttribute(LAND.indexFor(k), 1)), geos = [], list = [];
  group.name = 'desert-land';
  // drawn after the solid things (LAND_ORDER), the land must also yield where the two are equally far: a rock's foot, a wall's base. A tie went to what was
  // drawn later, which was the solid thing when the land came first; drawn last, the land asks to be strictly nearer, and the picture is as it was
  for (const m of new Set([mat, mouthMat])) m.depthFunc = THREE.LessDepth;
  for (const t of land.tiles) {
    const m = land.meshOf(t), pos = new THREE.BufferAttribute(m.position, 3), nor = new THREE.BufferAttribute(m.normal, 4, true), cov = new THREE.BufferAttribute(m.cover, 4, true);
    const box = new THREE.Box3(new THREE.Vector3(0, m.lo, 0), new THREE.Vector3(t.size, m.hi, t.size)), ball = box.getBoundingSphere(new THREE.Sphere()), open = mouths.some((o) => o.touches(t));
    const meshes = idx.map((ix, n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('aNor', nor); g.setAttribute('aCover', cov); g.setIndex(ix); g.boundingBox = box; g.boundingSphere = ball; geos.push(g);
      // drawn after every solid thing that stands on it (those are 0): ground a building hides is then never worked out. What lies on the land is see-through and
      // comes in the later pass whatever this is; keep it under 0.3, the lowest of those
      const o = new THREE.Mesh(g, open ? mouthMat : mat); o.position.set(t.x0, 0, t.z0); o.renderOrder = LAND_ORDER; o.name = `desert-land-${t.x0}_${t.z0}-${n}`; o.visible = false; group.add(o);
      // a ray (the stills' and the camera's) reads the heights themselves
      o.raycast = function (ray, hits) { if (!this.visible || ray.ray.direction.y > -0.999) return; const p = ray.ray.origin, x = p.x, z = p.z; if (x < t.x0 || x >= t.x0 + t.size || z < t.z0 || z >= t.z0 + t.size) return; const y = land.at(x, z); if (y <= p.y) hits.push({ distance: p.y - y, point: new THREE.Vector3(x, y, z), object: this }); };
      return o; });
    list.push({ t, meshes, at: -1, open });
  }
  const look = (eye) => { for (const l of list) { const { t } = l, dx = Math.max(t.x0 - eye.x, 0, eye.x - t.x0 - t.size), dz = Math.max(t.z0 - eye.z, 0, eye.z - t.z0 - t.size), d = Math.hypot(dx, dz, Math.max(0, eye.y - t.hi)) * (5 / t.step);
      let n = l.open || t.step >= 20 ? 0 : NEAR_K.findIndex(([, far]) => d < (l.at >= 0 ? far * 1.04 : far)); if (n > l.at && l.at >= 0 && d < NEAR_K[l.at][1] * 1.08) n = l.at;
      if (n !== l.at) { if (l.at >= 0) l.meshes[l.at].visible = false; l.meshes[n].visible = true; l.at = n; } } };
  look(new THREE.Vector3(0, 2, 0));
  return { group, look, dispose: () => geos.forEach((g) => g.dispose()), tris: () => list.reduce((s, l) => s + idx[l.at].count / 3, 0) };
}

// ---- the roads: a strip laid on the ground cut for it, a little over the land the farther it is, so the two never flicker. aRoad: metres from the middle, metres
// along, half its width, 1 where it is paved. Where the land would stand over it between its own points, the points round there are raised by as much ----
export function drawRoads({ land, roads, mat }) {
  const group = new THREE.Group(); group.name = 'desert-roads'; const cols = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1], EDGE = 2.2, IN = [1 / 6, 1 / 2, 5 / 6], WITHIN = IN.flatMap((u) => IN.map((v) => (u + v <= 1 ? [1 - u - v, u, v, 0] : [0, 1 - v, 1 - u, u + v - 1])));   // nine places in a quad, as shares of its corners
  roads.forEach((R, n) => {
    const p = [], step = 2.5; for (let i = 0; i + 1 < R.p.length; i++) { const a = R.p[i], b = R.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(l / step)); for (let k = 0; k < m; k++) p.push([a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m]); } p.push(R.p[R.p.length - 1]);
    const nc = cols.length, pos = new Float32Array(p.length * nc * 3), nor = new Float32Array(p.length * nc * 3), road = new Float32Array(p.length * nc * 4), half = R.w / 2 + EDGE; let s = 0;
    p.forEach(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l; if (i) s += Math.hypot(x - p[i - 1][0], z - p[i - 1][1]);
      cols.forEach((c, q) => { const o = i * nc + q, X = x - tz * c * half, Z = z + tx * c * half; pos.set([X, land.at(X, Z), Z], 3 * o); nor.set(land.normalAt(X, Z, 4), 3 * o); road.set([c * half, s, R.w / 2, R.kind === 'paved' ? 1 : 0], 4 * o); }); });
    const up = new Float32Array(p.length * nc); for (let i = 0; i + 1 < p.length; i++) for (let q = 0; q + 1 < nc; q++) { const a = 3 * (i * nc + q), b = a + 3, c = a + 3 * nc, d = c + 3; let most = 0;
      for (const [s, t, u, v] of WITHIN) most = Math.max(most, land.at(s * pos[a] + t * pos[b] + u * pos[c] + v * pos[d], s * pos[a + 2] + t * pos[b + 2] + u * pos[c + 2] + v * pos[d + 2]) - s * pos[a + 1] - t * pos[b + 1] - u * pos[c + 1] - v * pos[d + 1]);
      for (const o of [a, b, c, d]) up[o / 3] = Math.max(up[o / 3], most); }
    for (let o = 0; o < up.length; o++) pos[3 * o + 1] += up[o];
    // in lengths, so what is behind the eye is not drawn
    const CUT = 180; for (let i0 = 0; i0 + 1 < p.length; i0 += CUT) { const i1 = Math.min(p.length - 1, i0 + CUT), ix = [], g = new THREE.BufferGeometry(); for (let i = i0; i < i1; i++) for (let q = 0; q + 1 < nc; q++) { const a = (i - i0) * nc + q, b = a + 1, c = a + nc, d = c + 1; ix.push(a, b, c, b, d, c); }
      const sub = (A, k) => new THREE.BufferAttribute(A.slice(i0 * nc * k, (i1 + 1) * nc * k), k); g.setAttribute('position', sub(pos, 3)); g.setAttribute('normal', sub(nor, 3)); g.setAttribute('aRoad', sub(road, 4)); g.setIndex(ix); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.renderOrder = -0.9 + n * 0.01; m.name = `desert-road-${n}`; group.add(m); } });
  return group;
}
// a road's points lifted toward the eye with distance: a hand's breadth close to, a metre two kilometres off
export const roadLift = () => { const w = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz; return positionLocal.add(vec3(0, length(w.sub(cameraPosition)).mul(0.0006).add(0.04), 0)); };

// ---- the lake: one flat sheet over its canyons, wider than the water so the rock itself draws the shore, and none in front of the dam ----
export function drawLake({ lake, mat }) {
  const pos = [], disc = (x, z, r) => { for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * Math.PI, b = (k + 1) / 28 * 2 * Math.PI; pos.push(x, 0, z, x + r * Math.cos(b), 0, z + r * Math.sin(b), x + r * Math.cos(a), 0, z + r * Math.sin(a)); } };
  for (const a of lake.arms) { const r = a.w + 230; a.p.forEach(([x, z], i) => { disc(x, z, r); if (!i) return; const [u, v] = a.p[i - 1], l = Math.hypot(x - u, z - v), nx = -(z - v) / l * r, nz = (x - u) / l * r; pos.push(u + nx, 0, v + nz, x + nx, 0, z + nz, u - nx, 0, v - nz, x + nx, 0, z + nz, x - nx, 0, z - nz, u - nx, 0, v - nz); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.position.y = lake.level; m.name = 'desert-lake'; return m;
}

// ---- the mouths in the rock. A height file cannot hold a roof over a floor, so the land's own face is left undrawn inside the arch (hole), and a room stands
// behind it: floor, sides, roof and back in one surface, with the shaft's sides where there is one ----
const D2R = Math.PI / 180;
export function mouthsOf(areas = AREAS) {
  return Object.values(areas).filter((p) => p.opening).map((p) => {
    const o = p.opening, h = p.heading * D2R, c = Math.cos(h), s = Math.sin(h), sh = p.shaft, big = !!sh;
    const local = (P) => { const dx = P.x.sub(p.x), dz = P.z.sub(p.z); return vec3(dx.mul(s).sub(dz.mul(c)), P.y.sub(p.y), dx.mul(c).add(dz.mul(s))); };
    const turn = (d) => vec3(d.x.mul(s).sub(d.z.mul(c)), d.y, d.x.mul(c).add(d.z.mul(s)));
    const arch = (x) => { const t = abs(x).div(o.w / 2), k = max(t.sub(1 - o.arch), 0).div(o.arch); return sqrt(max(float(1).sub(k.mul(k)), 0)).mul(o.h); };
    const ragged = (P) => TSL.mx_noise_float(P.mul(0.075)).mul(0.13).add(TSL.mx_noise_float(P.mul(0.31)).mul(0.035)).add(0.89).min(0.995);   // the arch's own edge, broken, always inside the room behind it
    const hole = (P) => { const q = local(P); let on = q.y.greaterThan(0.25).and(q.z.lessThan(4)).and(q.z.greaterThan(-14)).and(q.y.lessThan(arch(q.x.div(ragged(P.zxy).mul(0.5).add(0.5))).mul(ragged(P))));
      if (sh) on = on.or(length(vec2(q.x.sub(sh.x), q.z.sub(sh.z))).lessThan(sh.r).and(q.y.greaterThan(8))); return on; };
    // the room's size at a depth t (0 the mouth, 1 the back): a cave opens out behind its mouth, an alcove closes down to its back
    const size = (t) => { const end = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1; return big ? [o.w * (1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05))) * end, o.h * (1 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * (0.25 + 0.75 * end)] : [o.w * (1 - 0.12 * t * t) * (0.55 + 0.45 * end), o.h * (1 - 0.62 * t * t) * (0.3 + 0.7 * end)]; };
    const inside = (x, z) => { const [lx, lz] = toLocal(p, x, z); if (lz > 0 || lz < -o.depth) return false; return Math.abs(lx) < size(-lz / o.depth)[0] / 2; };
    // how much sun comes in at the mouth or down the shaft: follow the ray to the opening's plane and see whether it passes
    const sun = (P, toSun) => { const q = local(P), d = turn(toSun), t = q.z.negate().div(d.z.max(1e-3)), X = q.x.add(d.x.mul(t)), Y = q.y.add(d.y.mul(t));
      let on = select(d.z.greaterThan(1e-3), smoothstep(-0.8, 0.8, arch(X).sub(Y)), float(0)); on = select(q.z.greaterThan(-0.5), float(1), on);
      if (sh) { const u = float(sh.top - p.y).sub(q.y).div(d.y.max(0.02)), r = length(vec2(q.x.add(d.x.mul(u)).sub(sh.x), q.z.add(d.z.mul(u)).sub(sh.z))); on = max(on, smoothstep(sh.r + 0.8, sh.r - 0.8, r).mul(smoothstep(0.02, 0.06, d.y))); }
      return on; };
    // the sky a point in the room still sees
    const sky = (P) => { const q = local(P); let k = float(1).div(float(1).add(q.z.negate().max(0).div(o.h * 0.55).pow(2))); if (sh) k = max(k, float(0.55).div(float(1).add(length(vec2(q.x.sub(sh.x), q.z.sub(sh.z))).div(sh.r * 1.1).pow(2)))); return k.mul(0.9).add(0.05); };
    const touches = (t) => { const R = o.w / 2 + 30; return p.x + R > t.x0 && p.x - R < t.x0 + t.size && p.z + R > t.z0 && p.z - R < t.z0 + t.size || (sh && (([x, z]) => x + 30 > t.x0 && x - 30 < t.x0 + t.size && z + 30 > t.z0 && z - 30 < t.z0 + t.size)(toWorld(p, sh.x, sh.z))); };
    return { place: p, y: p.y, hole, size, inside, sun, sky, touches, local, arch: (x) => archAt(o, x) };
  });
}
export function drawRoom({ mouth, mat }) {
  const p = mouth.place, o = p.opening, NR = 40, NF = 14, ND = 44, n = NR + NF, pos = new Float32Array((n + 1) * (ND + 1) * 3), ix = [];
  const wob = (a, b, c) => Math.sin(a * 0.21 + b * 0.13) * Math.cos(b * 0.17 - c * 0.11) + 0.5 * Math.sin(a * 0.47 + c * 0.39) * Math.cos(b * 0.41 + a * 0.1);
  for (let j = 0; j <= ND; j++) { const t = Math.pow(j / ND, 1.15), z = -0.8 - t * (o.depth - 0.8), [W, H] = mouth.size(t), one = { w: W, h: H, arch: o.arch + (1 - o.arch) * t };
    for (let i = 0; i <= n; i++) { let x, y; if (i <= NR) { const a = i / NR * Math.PI; x = Math.cos(a) * W / 2 * Math.min(1, 1 / Math.max(0.55, Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)) * 0.9))); x = Math.max(-W / 2, Math.min(W / 2, x)); y = archAt(one, x) * (i === 0 || i === NR ? 0 : 1); } else { x = -W / 2 + W * (i - NR) / NF; y = 0; }
      const k = Math.min(1, j / 5) * (i > NR || i === 0 || i === NR ? 0 : 1), v = wob(x, y, z) * k; pos.set([x * (1 + 0.012 * v), y > 0 ? y + 0.9 * v : 0, z + 0.8 * v], 3 * (j * (n + 1) + i)); }
    // the room's front edge lies just behind the land's own leaning face (tools/hub-land.cjs: z 0 at the sill, -7 at the shelf's top)
    if (j < 7) for (let i = 0; i <= n; i++) { const o = 3 * (j * (n + 1) + i) + 2, f = Math.min(1, pos[o - 1] / (p.shelf.top - p.y)); let a = 0, b = 1; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (m * m * (3 - 2 * m) < f) a = m; else b = m; } pos[o] -= (7 * a + (pos[o - 1] > 0 ? 0.7 : 0)) * (1 - j / 7); }
    if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.name = `desert-room-${p.name}`; const group = new THREE.Group(); group.name = m.name; group.add(m);
  if (p.shaft) { const s = p.shaft, y1 = s.top - p.y + 3, y0 = o.h * 1.12, c = new THREE.CylinderGeometry(s.r + 0.6, s.r + 2.5, y1 - y0, 40, 6, true); c.translate(s.x, (y0 + y1) / 2, s.z); c.index.array.reverse(); const q = c.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); group.add(new THREE.Mesh(c, mat)); }
  group.position.set(p.x, p.y, p.z); group.rotation.y = (90 - p.heading) * D2R; return group;
}
