// app/test/world-solids.test.js: WHAT STANDS IN THE WORLD, as real triangles in node, so a test can ask how near a camera comes to it. The nine areas and the hub are
// built by their own builders (areas/<name>/index.js, hub/*.js) with a renderer that draws nothing, so the answer follows the buildings when they change.
//
//   const W = await openSolids()                       the land and the area builders (under a second)
//   await W.area(name, N)  -> a list of pieces          an area (or 'lines', the power lines) as it stands near to, its far versions left out; .mid and .swap: its middle, and how near a
//                                                      camera must be to be shown it so (areas/index.js); .built: what the area's build() returned
//                                                      N: how many cars the hub is for (14 if not given); the round place behind it moves with them
//   await W.hub(N)         -> a list of pieces          the hub for N cars: walls, columns, roof, roads, plants. No cars
//   await W.wild()         -> a list of pieces          the bushes, trees and stones of the open desert; .built: what buildDesert() returned
//   nearest(pieces, points, reach) -> [{ d, what }]   for each [x, y, z]: metres to the nearest face within reach (Infinity: none), and whose it is
//   within(pieces, points) -> [what or null]           the solid thing a point stands inside of: nearly every way it looks, the first face it meets is a back
//   within(pieces, points, thick)                      the same for what is drawn from both sides, whose faces are wound either way (the hub's concrete): nearly every way it
//                                                      looks it meets something within `thick` metres
//   W.beside(points)       the names of the places (plan.js, all of them and not the nine alone) that reach to within 60 m of a point
//   W.land                 the ground: at(x, z), floorAt(x, z)
'use strict';
const fs = require('node:fs'), { fileURLToPath } = require('node:url');

// a page's Worker, by node's own threads: the file is loaded there as a page's worker would be, with the same fetch for its own files. What is sent before it has loaded waits for it
const THREAD = `const { parentPort: port, workerData } = require('node:worker_threads'), fs = require('node:fs'), { fileURLToPath } = require('node:url'), real = globalThis.fetch, early = []; let up = false;
globalThis.self = globalThis; globalThis.postMessage = (d, t) => port.postMessage(d, Array.isArray(t) ? t : t && t.transfer);
globalThis.fetch = async (u, o) => { const s = String(u); if (!s.startsWith('file:')) return real(u, o); const f = fileURLToPath(s); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 }); };
port.on('message', (d) => { if (up) globalThis.onmessage({ data: d }); else early.push(d); });
import(workerData).then(() => { up = true; for (const d of early) globalThis.onmessage({ data: d }); });`;
class PageWorker {
  constructor(url) { const w = this.w = new (require('node:worker_threads').Worker)(THREAD, { eval: true, workerData: String(url) }); w.unref(); this.onmessage = this.onerror = null;
    w.on('message', (data) => { if (this.onmessage) this.onmessage({ data }); }); w.on('error', (e) => { if (this.onerror) this.onerror(e); else throw e; }); }
  postMessage(d, t) { this.w.ref(); this.w.postMessage(d, Array.isArray(t) ? t : t && t.transfer); }
  terminate() { this.w.terminate(); }
}

// what node lacks and the builders ask for: a page's fetch for their own files, its workers, and frames
function shims() {
  if (!globalThis.Worker) globalThis.Worker = PageWorker;
  globalThis.self = globalThis; if (!globalThis.requestAnimationFrame) globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 0);
  globalThis.T180WorldDds = globalThis.T180WorldDds || require('../home/world/ddstex.js'); globalThis.T180Daylight = globalThis.T180Daylight || require('../home/world/themes/daylight.js');
  const real = globalThis.fetch; if (real.forFiles) return;
  globalThis.fetch = Object.assign(async (u, o) => { const s = String(u); if (!s.startsWith('file:')) return real(u, o); const f = fileURLToPath(s); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response(null, { status: 404 }); }, { forFiles: true });
}

// every mesh of a group in the world's metres, one entry an instance, with a sphere round it. Far versions and what is only light or vapour are left out
const VAPOUR = /glow|beam|halo|steam|smoke|haze|mist|spray|jet|white|flare|pool-?light|shaft/i;
function piecesOf(THREE, group, owner) {
  const out = [], M = new THREE.Matrix4(), V = new THREE.Vector3(); group.updateMatrixWorld(true);
  const walk = (o, name) => {
    if (o.isLOD) { walk(o.levels[0].object, o.name || name); return; }
    const n = o.name || name;
    if (o.isMesh && o.geometry.attributes.position && !VAPOUR.test(o.name) && !(o.material && !Array.isArray(o.material) && o.material.blending === THREE.AdditiveBlending)) {
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        const m = o.matrixWorld.clone(); if (o.isInstancedMesh) { o.getMatrixAt(i, M); m.multiply(M); }
        const c = V.copy(g.boundingSphere.center).applyMatrix4(m), r = g.boundingSphere.radius * m.getMaxScaleOnAxis(); if (r > 0 && Number.isFinite(r)) out.push({ g, m, x: c.x, y: c.y, z: c.z, r, what: `${owner}: ${n || 'a piece'}` });
      } }
    for (const c of o.children) walk(c, n); };
  walk(group, ''); return out;
}

// Asked for a few thousand points among half a million leaves, so both the pieces and the triangles of the big ones are sorted by the ground they stand over
function makeNearest(THREE) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Vector3(), T = new THREE.Triangle(A, B, C), CELL = 4, key = (i, j) => i * 100003 + j, cell = (v) => Math.floor(v / CELL), TWO = 2, two = (v) => Math.floor(v / TWO), TINY = 1.6, key3 = (i, j, k) => (i * 16381 + j) * 16381 + k;
  const put = (map, k, v) => { const l = map.get(k); if (l) l.push(v); else map.set(k, [v]); }, grids = new WeakMap(), shapes = new WeakMap();
  const gridOf = (pieces) => { let g = grids.get(pieces); if (g) return g; g = { big: [], cells: new Map(), tiny: [], metres: new Map() }; grids.set(pieces, g); for (const q of pieces) if (q.r <= TINY) { g.tiny.push(q); put(g.metres, key3(two(q.x), two(q.y), two(q.z)), q); } else if (q.r > CELL / 2) g.big.push(q); else put(g.cells, key(cell(q.x), cell(q.z)), q); return g; };
  // a piece's points in the world and, if it is big, its triangles by cell; one that lies over very many cells is asked every time
  const shapeOf = (q) => { let s = shapes.get(q); if (s) return s; const pos = q.g.attributes.position, idx = q.g.index, n = idx ? idx.count : pos.count, w = new Float64Array(pos.count * 3), at = (t) => 3 * (idx ? idx.getX(t) : t);
    for (let i = 0; i < pos.count; i++) { A.fromBufferAttribute(pos, i).applyMatrix4(q.m); w[3 * i] = A.x; w[3 * i + 1] = A.y; w[3 * i + 2] = A.z; }
    s = { w, at, always: [], cells: new Map() }; shapes.set(q, s);
    for (let t = 0; t + 2 < n; t += 3) { if (q.r <= CELL / 2 || n < 300) { s.always.push(t); continue; } const [a, b, c] = [at(t), at(t + 1), at(t + 2)], [i0, i1, j0, j1] = [cell(Math.min(w[a], w[b], w[c])), cell(Math.max(w[a], w[b], w[c])), cell(Math.min(w[a + 2], w[b + 2], w[c + 2])), cell(Math.max(w[a + 2], w[b + 2], w[c + 2]))];
      if ((i1 - i0 + 1) * (j1 - j0 + 1) > 200) s.always.push(t); else for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) put(s.cells, key(i, j), t); }
    return s; };
  const NONE = [];
  // many points of one list: the triangles of all its big pieces in one box of 2 m cells
  const boxOf = (g) => { if (g.box) return g.box; const cells = new Map(), always = []; for (const q of g.big) { const { w, at } = shapeOf(q), n = q.g.index ? q.g.index.count : q.g.attributes.position.count;
    for (let t = 0; t + 2 < n; t += 3) { const v = [at(t), at(t + 1), at(t + 2)], r = [0, 1, 2].map((k) => [two(Math.min(w[v[0] + k], w[v[1] + k], w[v[2] + k])), two(Math.max(w[v[0] + k], w[v[1] + k], w[v[2] + k]))]), one = [q, t]; if (r.reduce((s, [a, b]) => s * (b - a + 1), 1) > 2000) { always.push(one); continue; }
      for (let i = r[0][0]; i <= r[0][1]; i++) for (let j = r[1][0]; j <= r[1][1]; j++) for (let k = r[2][0]; k <= r[2][1]; k++) put(cells, key3(i, j, k), one); } } return (g.box = { cells, always }); };
  return (pieces, points, reach) => { const g = gridOf(pieces), span = Math.ceil(reach / CELL), box = points.length > 300 && reach <= 2 ? boxOf(g) : null;
    return points.map((p) => { const best = { d: Infinity, what: null }, ci = cell(p[0]), cj = cell(p[2]); P.set(...p);
      const ask = (q, s, list) => { const { w, at } = s; for (const t of list) { const a = at(t), b = at(t + 1), c = at(t + 2), lim = Math.min(reach, best.d); let off = 0;
        for (let k = 0; k < 3 && off <= lim * lim; k++) { const lo = Math.min(w[a + k], w[b + k], w[c + k]), hi = Math.max(w[a + k], w[b + k], w[c + k]), e = p[k] < lo ? lo - p[k] : p[k] > hi ? p[k] - hi : 0; off += e * e; }
        if (off > lim * lim) continue; A.set(w[a], w[a + 1], w[a + 2]); B.set(w[b], w[b + 1], w[b + 2]); C.set(w[c], w[c + 1], w[c + 2]); T.closestPointToPoint(P, Q); const d = Q.distanceTo(P); if (d < lim) { best.d = d; best.what = q.what; } } };
      const look = (q) => { if (Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) >= q.r + Math.min(reach, best.d)) return; const s = shapeOf(q); ask(q, s, s.always); if (s.cells.size) for (let u = -span; u <= span; u++) for (let v = -span; v <= span; v++) ask(q, s, s.cells.get(key(ci + u, cj + v)) || NONE); };
      if (box) { const s = Math.ceil(reach / TWO), [a, b, c] = p.map(two), each = ([q, t]) => ask(q, shapeOf(q), [t]); box.always.forEach(each); for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++) for (let k = -s; k <= s; k++) (box.cells.get(key3(a + i, b + j, c + k)) || NONE).forEach(each); } else for (const q of g.big) look(q);
      for (let u = -span - 1; u <= span + 1; u++) for (let v = -span - 1; v <= span + 1; v++) for (const q of g.cells.get(key(ci + u, cj + v)) || NONE) look(q);
      const s = Math.ceil((reach + TINY) / TWO), [a, b, c] = p.map(two); if (s > 4) g.tiny.forEach(look); else for (let i = -s; i <= s; i++) for (let j = -s; j <= s; j++) for (let k = -s; k <= s; k++) for (const q of g.metres.get(key3(a + i, b + j, c + k)) || NONE) look(q);   // leaves
      return best; }); };
}

const LOOKS = [[1, 0.13, 0.21], [-1, 0.17, -0.11], [0.19, 0.11, 1], [-0.23, 0.07, -1], [0.12, 1, 0.09], [0.7, 0.4, -0.7], [-0.6, 0.5, 0.7]];
function makeWithin(THREE) {
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), H = new THREE.Vector3(), I = new THREE.Matrix4(), ray = new THREE.Ray(), world = new THREE.Ray(), S = new THREE.Sphere();
  return (pieces, points, thick = 0) => points.map((p) => { let backs = 0, what = null;
    for (const l of LOOKS) { world.origin.set(...p); world.direction.set(...l).normalize(); let best = Infinity, back = false, of = null;
      for (const q of pieces) { S.center.set(q.x, q.y, q.z); S.radius = q.r; if (Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z) - q.r > best || !world.intersectsSphere(S)) continue;
        const pos = q.g.attributes.position, idx = q.g.index, n = idx ? idx.count : pos.count, turned = q.m.determinant() < 0; ray.copy(world).applyMatrix4(I.copy(q.m).invert());
        for (let t = 0; t + 2 < n; t += 3) { A.fromBufferAttribute(pos, idx ? idx.getX(t) : t); B.fromBufferAttribute(pos, idx ? idx.getX(t + 1) : t + 1); C.fromBufferAttribute(pos, idx ? idx.getX(t + 2) : t + 2); if (!ray.intersectTriangle(A, B, C, false, H)) continue;
          const front = !!ray.intersectTriangle(A, B, C, true, H), d = H.applyMatrix4(q.m).distanceTo(world.origin); if (d < best) { best = d; back = front === turned; of = q.what; } } }
      if (thick ? best < thick : back) { backs++; what = of; } }
    return backs >= LOOKS.length - 1 ? what : null; });
}

async function openSolids() {
  shims();
  const THREE = await import('../vendor/three/build/three.webgpu.js'), TSL = await import('../vendor/three/build/three.tsl.js'), PLAN = await import('../home/world/areas/plan.js'), KIT = await import('../home/world/kit/index.js'), { MODULES } = await import('../home/world/areas/index.js');
  const { mouthsOf } = await import('../home/world/outside/landdraw.js'), mouths = mouthsOf(), { landBytes, openedLand } = require('./landfile.js'), land = openedLand(mouths);
  const { uniform, vec3, vec4, float } = TSL, col = () => uniform(new THREE.Color()), one = () => vec3(1, 1, 1), basic = () => new THREE.MeshBasicNodeMaterial(), noon = new THREE.Vector3(0.3, 0.8, -0.5).normalize();
  const U = { toSun: uniform(noon.clone()), toSky: uniform(noon.clone()), disc: uniform(0), fogK: uniform(0), oSun: uniform(0), night: uniform(0), sunEl: uniform(0) }; for (const k of ['sunCol', 'zen', 'hor', 'horSun', 'glow', 'oAmb', 'cLit', 'cShade']) U[k] = col();
  const light = { lit: one, fog: (c) => vec3(c), haze: () => float(0), U, skyOf: one, shadeOf: () => vec4(1, 1, 1, 1), skin: one, sunAt: () => float(1), mouth: (name) => mouths.find((m) => m.place.name === name) || null };
  const { hubSizes: sizesOf } = await import('../home/world/hub/sizes.js');
  const renderer = new Proxy({}, { get: () => () => null });   // draws nothing
  const kit = await KIT.openKit({ renderer, toSun: noon, uniforms: U, shadeOf: light.shadeOf, haze: light.haze }), nearest = makeNearest(THREE), within = makeWithin(THREE), areas = new Map(), hubs = new Map();
  const buildArea = async (name, N, more = {}) => { const S = sizesOf(N);   // the round place behind the hub follows its edge and the way out at its back
    const place = PLAN.AREAS[name] || PLAN.BESIDE[name], ctx = { THREE, TSL, renderer, scene: new THREE.Scene(), light, water: basic, hubEdge: S.gate.r1, hubBack: S.back.a, sun: () => ({ dir: noon.clone(), el: 50, night: 0 }), breathe: async () => {}, alive: () => true, others: {}, rooms: { [name]: new THREE.Group() }, dropPlant() {}, cast() {},
      land: { at: land.at, normalAt: land.normalAt, floorAt: land.floorAt, local: (p) => { const h = p.heading * Math.PI / 180, c = Math.cos(h), n = Math.sin(h); return (x, z) => land.floorAt(p.x + x * n + z * c, p.z - x * c + z * n) - p.y; } } };
    const r = await (await MODULES[name]()).build(Object.assign(ctx, more.ctx), place, { ...kit, ...more.kit }), g = r.group, near = typeof r.near === 'function' ? await r.near() : r.near;
    if (r.far) r.far.removeFromParent(); if (near && near !== g) g.add(near);
    g.position.set(place.x, place.y, place.z); g.rotation.set(0, PLAN.yawOf(place), 0); const f = place.footprint, mid = new THREE.Vector3(f.cx || 0, 0, f.cz || 0).applyMatrix4((g.updateMatrixWorld(true), g.matrixWorld));
    return Object.assign(piecesOf(THREE, g, name), { swap: r.swap || place.swap, mid: mid.toArray(), built: r }); };
  // the hub: its concrete, its roof, its roads and its green. The bays' own masts and lamps are told by ringlayout.js and are not here
  const buildHub = async (N) => {
    const S = (await import('../home/world/hub/sizes.js')).hubSizes(N), num = () => float(1), some = () => vec3(1, 1, 1), sun = new Proxy({ lightOf: (a) => vec3(a), haze: (c) => vec3(c), air: (c) => vec3(c), toSun: vec3(0, 1, 0), sunCol: vec3(1), uAmb: uniform(1), uDay: uniform(1), uFill: uniform(1), uSunUp: uniform(1) }, { get: (o, k) => (k in o ? o[k] : /vis|open|bounce|fill|share|at$/i.test(String(k)) ? num : some) });
    const mats = { ...Object.fromEntries(['mat', 'concreteMat', 'byFace', 'soilMat', 'barkMat', 'steelMat', 'basic'].map((k) => [k, basic])), concrete: some, formply: some, sun, toSun: sun.toSun, sunCol: sun.sunCol, uAmb: sun.uAmb, uDay: sun.uDay, uSunUp: sun.uSunUp, haze: sun.haze, sunAt: num, lightOf: sun.lightOf }, ctx = { THREE, TSL, N, scene: new THREE.Scene(), W: {} };
    const p = {}, out = [], all = (l) => { for (const q of l) out.push(q); }; for (const k of ['shell', 'roof', 'roads', 'speakers']) { p[k] = (await import(`../home/world/hub/${k}.js`)).build(ctx, S, mats); all(piecesOf(THREE, p[k].group, `the hub's ${k}`)); }
    const g = (await import('../home/world/hub/garden.js')).build(ctx, S, mats, [...p.shell.troughs, ...p.roof.troughs]); all(piecesOf(THREE, g.group, 'the hub\'s garden')); return Object.assign(out, { trees: g.info.edgeTrees }); };
  // what grows and lies on the open land, put there by the desert's own builder: every bush, tree and stone. The ground itself is `land`; the plain first tower and
  // its field go when the solar tower's area comes, so they are left out
  const buildWild = async () => { const { buildDesert } = await import('../home/world/outside/desert.js'), d = await buildDesert({ scene: new THREE.Scene(), toSun: noon.clone(), areas: false, hubSun: () => float(1), land: landBytes() }), wild = new THREE.Group();
    for (const o of [...d.group.children]) { let many = false; o.traverse((c) => { if (c.isInstancedMesh) many = true; }); if (many && !/^desert-(tower|heliostats|posts|fence)/.test(o.name)) wild.add(o); } return Object.assign(piecesOf(THREE, wild, 'the desert'), { built: { group: wild } }); };
  let wild = null;
  const besides = (points) => Object.entries({ ...PLAN.AREAS, ...PLAN.BESIDE }).filter(([n, p]) => { const f = p.footprint || {}, r = (f.r || Math.hypot(f.w || 0, f.d || 0) / 2) + Math.hypot(f.cx || 0, f.cz || 0) + 60; return MODULES[n] && points.some((q) => Math.hypot(q[0] - p.x, q[2] - p.z) < r); }).map(([n]) => n);
  return { THREE, land, nearest, within, beside: besides, names: PLAN.NAMES, wild: () => (wild = wild || buildWild()), hub: (N) => { if (!hubs.has(N)) hubs.set(N, buildHub(N)); return hubs.get(N); }, area: (name, N = 14) => { const k = name === 'protos' ? `${name} ${N}` : name; if (!areas.has(k)) areas.set(k, buildArea(name, N)); return areas.get(k); }, build: buildArea };
}
module.exports = { openSolids };

// its own check, run when this file is the one being tested and not when another test opens it
if (require.main === module) {
  const test = require('node:test'), assert = require('node:assert/strict'); let W, P;
  test.before(async () => { W = await openSolids(); P = await import('../home/world/areas/plan.js'); });
  test('the check knows a wall from the air beside it: a camera put inside a thing of each area is found, one beside it is not', async () => {
    const at = (n, x, y, z) => { const [a, b] = P.toWorld(P.AREAS[n], x, z); return [a, P.AREAS[n].y + y, b]; };
    for (const [n, inside, beside] of [['dam', [0, 60, -58], [0, 60, -30]], ['solartower', [0, 60, 0], [40, 60, 0]], ['nuclear', [0, 20, 0], [0, 90, 0]], ['base', [-214, 8, -292], [-214, 90, -292]]]) { const a = await W.area(n); assert.ok(W.within(a, [at(n, ...inside)])[0], `${n}: a point in its concrete is taken for air`); assert.equal(W.within(a, [at(n, ...beside)])[0], null, `${n}: open air is taken for concrete`); }
    // the hub's concrete is wound either way: a camera in a pier of the gate is found, one in the open gateway is not
    const { hubSizes } = await import('../home/world/hub/sizes.js'), S = hubSizes(14), G = S.gate, hub = await W.hub(14), pt = (r, x) => [r * Math.cos(G.a) - x * Math.sin(G.a), 2, r * Math.sin(G.a) + x * Math.cos(G.a)], mid = (G.r0 + G.r1 - 1.5) / 2;
    assert.ok(W.within(hub, [pt(mid, G.pierAt)], 4)[0], 'a point in a pier of the gate is taken for air'); assert.equal(W.within(hub, [pt(mid, 0)], 4)[0], null, 'the open gateway is taken for concrete');
    // and at the face of a thing in every area, whatever it is made of
    for (const n of W.names) { const a = await W.area(n), q = a.find((x) => x.g.attributes.position.count > 20 && x.r > 1), p = q.g.attributes.position, v = new W.THREE.Vector3().fromBufferAttribute(p, 0).applyMatrix4(q.m); assert.ok(W.nearest(a, [[v.x, v.y + 0.1, v.z]], 1)[0].d <= 0.1 + 1e-6, n); }
  });
}
