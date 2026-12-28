// app/home/world/outside/landdraw.js: THE LAND AS IT IS DRAWN: the tiles near and far, the rock's shadow by the clock, the roads on it, the lake, and the rooms
// behind the mouths in the rock. land.js holds the heights, desert.js the light and the colours, and it calls this once.
//
//   makeShade(land, casters)        { tex, of(P) -> vec2(sun 0..1, open sky 0..1), setSun(dir, now), step(), cast(list), dispose }
//   tileShapes({ land, mouths })    all that drawTiles draws, as numbers: { tiles, blocks }. Pure, and the same at every opening (made.js)
//   drawTiles({ land, mat, mouthMat, mouths, shapes })   { group, look(eye), nearing(eye), whole(), dispose }       look: SOME tiles a frame, all of them once the eye has gone FAR; in an idle shot by its lens too. whole: none of a shot's is still to come. shapes: tileShapes', or it asks for them
//   roadBed(road, { land })                      { rows, height(s, v), ... }: a road's height as it is drawn, its bridges with it
//   joinRoads(groups)               drawRoads' groups, all their lengths in a few pieces: { steps(): makes a little at a time, dispose }   roadPieces(lengths): which goes where, pure
//   roadsToKeep(group), roadsKept(kept, mat)   drawRoads' group as numbers, and the group again: { beds: a Map, a road's name to its rows; lengths }
//   drawRoads({ land, roads, mat, dress }), drawLake({ mat, lake, dam }), drawRoom({ mouth, mat })   meshes
//   mouthsOf(areas)                 the plan's openings as sums: { local(P) nodes, inside(x, z), hole(P), sun(P, toSun), ... }
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../noise_short.js';
import * as LAND from './land.js';
import { ROADS, BRIDGES } from './network.js';
import { fallAt } from './roadline.js';
import { MOUTHS, meetsAt, mouthOf } from '../hub/roads_joins.js';
import { MEETS, meetAt, meetOf, meetMesh } from '../hub/roads_meets.js';
import { AREAS, toLocal, toWorld, archAt } from '../areas/plan.js';
import { SHORE, HOLES } from './lake_shore.js';
import { heldEye } from '../choosing.js';
import { shot } from '../shotnow.js';
const { Fn, float, vec2, vec3, length, smoothstep, texture, abs, max, min, sqrt, select, attribute, positionLocal, cameraPosition, modelWorldMatrix, vec4 } = TSL;

// ---- the shade: for each point of a 10 m grid the height the rock's shadow reaches (red) and how much sky it leaves (green). A thing is in the sun where it stands
// above the shadow, whatever it is: sand, a pylon's top, an arch. Worked out at once the first time and after a jump; as the clock moves, a little a frame, by the
// time it takes (BUDGET): first the heights, LINES of the walk between two looks at the clock, then the rows of the picture, ROWS between two looks. The rows done
// in a frame go to the card in that frame and alone, MOST at the most: the whole is 19 MB, and sent at once it holds the frame up. Nor as fast as the frames come: the browser takes some
// 7 MB in a fifth of a second and then holds the page until the card has caught up, 10 to 20 ms a frame. So they are spread evenly over SPREAD, by the clock and not by the frame.
// IT CREEPS AND NEVER STEPS: the picture holds two of these heights, the shadow shown and the next (red and blue). The next is written where nobody reads it, and once it is all
// in, what is read runs from the one to the other over RAMP. So an edge moves a little every frame, and neither the step of the clock nor the rows being sent are ever seen ----
const CELL = 10, BUDGET = 0.6 /* ms a frame for a shadow under way */, LINES = 8, ROWS = 4, MOST = 32;   // (32 rows: 393 KB)
const SPREAD = 2000;   // ms for all the rows of a new shadow. With RAMP it has to stay under the time between two steps of the clock
const RAMP = 7000;   // ms from one shadow to the next: less than the time between two steps of the clock (hub/sun.js), or the next would wait
export function makeShade(land, hub = []) {
  const g = land.grid(CELL), N = g.N, S = new Float32Array(N * N), data = new Uint16Array(N * N * 4), half = THREE.DataUtils.toHalfFloat, k = CELL / LAND.SKY_CELL;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * k, z = j * k, a = Math.min(LAND.SKY_N - 2, x | 0), b = Math.min(LAND.SKY_N - 2, z | 0), u = x - a, w = z - b, q = b * LAND.SKY_N + a, s = land.sky; data[4 * (j * N + i) + 1] = half(((s[q] * (1 - u) + s[q + 1] * u) * (1 - w) + (s[q + LAND.SKY_N] * (1 - u) + s[q + LAND.SKY_N + 1] * u) * w) / 255); }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  let job = null, shown = null;   // job: { it: the walk, at: the next row to send, -1 while the heights are worked out, from: when the first was sent, whole: the card could not take rows }
  let side = 0, since = null;   // which of the two is shown, red 0 or blue 1; when the run to the other began, null while there is none
  const way = TSL.uniform(0).setGroup(TSL.renderGroup);   // 0: red alone, 1: blue alone
  // the ground with the casters standing on it, raised once as each comes, by shadowField's own rule for them: given a list it copies the whole grid (6.6 MB) before
  // its first line, every time it is asked
  const top = { H: g.H.slice(), N, cell: CELL };
  const raise = (list) => { const at = (v) => (v + LAND.HALF) / CELL, lo = (v) => Math.max(0, Math.ceil(at(v))), hi = (v) => Math.min(N - 1, Math.floor(at(v)));
    for (const c of list) { let any = false; for (let j = lo(c.z - c.r); j <= hi(c.z + c.r); j++) for (let i = lo(c.x - c.r); i <= hi(c.x + c.r); i++) if (Math.hypot(i * CELL - LAND.HALF - c.x, j * CELL - LAND.HALF - c.z) <= c.r) { top.H[j * N + i] = Math.max(top.H[j * N + i], c.top); any = true; }
      if (!any) { const q = Math.round(at(c.z)) * N + Math.round(at(c.x)); if (q >= 0 && q < top.H.length) top.H[q] = Math.max(top.H[q], c.top); } } };
  raise(hub);
  const FLOOR = 7;   // m: where nothing shades a place the shadow is held this little under the ground, so an edge between two points is a slope and not a saw
  const put = (i, blue) => { data[4 * i + (blue ? 2 : 0)] = half(Math.max(g.H[i] - FLOOR, S[i])); };
  const write = () => { since = null; way.value = side; for (let i = 0; i < S.length; i++) { put(i, 0); put(i, 1); } tex.needsUpdate = true; };
  const setSun = (d, now = false) => { const dir = [d.x, Math.max(d.y, 0.004), d.z], jump = !shown || shown[0] * dir[0] + shown[1] * dir[1] + shown[2] * dir[2] < Math.cos(2 * Math.PI / 180); shown = dir;
    if (jump || now) { job = null; LAND.shadowField(top, dir, S).next(); write(); } else start(); };   // (with no number of lines given, the one next() is the whole walk)
  const start = () => { job = { it: LAND.shadowField(top, shown, S, LINES), at: -1, from: null, whole: false }; };   // in the place of one under way: that one's rows on the card are all sent over again
  // rows [from, to) into the card's own texture, as upload.js sends its bands: three's version of the picture is left alone, so it sends nothing itself. `data` always
  // holds what was sent, so if three has still to send the whole of an earlier one, that is right too. False: no texture there to write to (none yet, or WebGL 2)
  const into = { texture: null, origin: { x: 0, y: 0, z: 0 } }, lay = { offset: 0, bytesPerRow: N * 8, rowsPerImage: 0 }, size = { width: N, height: 0, depthOrArrayLayers: 1 };
  const send = (renderer, from, to) => { const b = renderer && renderer.backend, d = b && b.isWebGPUBackend ? b.get(tex) : null; if (!d || !d.initialized || !d.texture) return false;
    into.texture = d.texture; into.origin.y = from; lay.rowsPerImage = size.height = to - from; b.device.queue.writeTexture(into, data.subarray(from * N * 4, to * N * 4), lay, size); return true; };
  // once a frame. Where rows cannot be sent the whole goes by three, in a frame with nothing else of this in it
  const step = (renderer) => { const t0 = performance.now();
    if (since !== null) { const u = Math.min(1, (t0 - since) / RAMP); way.value = side ? 1 - u : u; if (u === 1) { side = 1 - side; since = null; } }
    if (!job) return;
    if (job.at < 0) { while (!job.it.next().done) if (performance.now() - t0 >= BUDGET) return; job.at = 0; return; }
    if (since !== null) return;   // both are being read: the next waits
    if (job.at === N) { tex.needsUpdate = true; job = null; since = t0; return; }
    if (job.from === null) job.from = t0;
    const from = job.at, most = Math.min(N, from + MOST, ROWS * Math.ceil((t0 - job.from) / SPREAD * N / ROWS)); if (most <= from) return; do { const to = Math.min(most, job.at + ROWS); for (let i = job.at * N; i < to * N; i++) put(i, !side); job.at = to; } while (job.at < most && performance.now() - t0 < BUDGET);
    if (!job.whole) job.whole = !send(renderer, from, job.at); if (job.at === N && !job.whole) { job = null; since = t0; } };
  const cast = (list) => { raise(list); if (shown) start(); };
  const of = Fn(([P]) => { const q = P.xz.add(LAND.HALF).div(CELL).add(0.5), tap = (x, z) => texture(tex, q.add(vec2(x, z)).div(N)).level(0), a = tap(0.42, 0.14), b = tap(-0.14, 0.42), c = tap(-0.42, -0.14), d = tap(0.14, -0.42);
    const on = (s) => smoothstep(-2.6, 1.4, P.y.sub(TSL.mix(s.x, s.z, way))), k = smoothstep(LAND.HALF - 60, LAND.HALF - 500, max(abs(P.x), abs(P.z)));   // past the land's own square nothing is known: full sun, met gently
    return TSL.mix(vec2(1, 1), vec2(on(a).add(on(b)).add(on(c)).add(on(d)).mul(0.25), a.y.add(c.y).mul(0.5)), k); });
  return { tex, of, setSun, step, cast, way: () => way.value, dispose: () => { job = into.texture = null; tex.dispose(); } };
}

// ---- the tiles: each drawn with all its points, every second or every fourth, by how far the eye is. All of a tile's versions share its points ----
export const LAND_ORDER = 0.1;   // the land's place in the order of drawing
const NEAR_K = [[1, 1500], [2, 3600], [4, Infinity]];   // every k-th point inside this many metres of a 5 m tile; others by the size of their own step
// THE LENS. Those distances are for the hub's own lens. A longer one brings a wall as much nearer as it is longer, so in an idle shot out on the land (OUT m from the hub or more) a tile that
// lies in the picture is taken to be as near as it looks. What lies outside the picture goes by the distance alone: all round, a 135 mm lens would have 700 tiles' points made, and in the
// picture it is some 80. lensOf(cam): { of(lo, hi, t): the share of its distance a tile counts for }, or null where the lens changes nothing
const HUB_LENS = Math.tan(15 * Math.PI / 180), OUT = 100, ROUND = 0.1;   // half the hub's 30 degrees; m; rad round the picture, for the way the shot moves and turns
export function lensOf(cam) {
  if (!cam) return null; const half = Math.tan(cam.fov * Math.PI / 360), k = half / HUB_LENS, e = cam.matrixWorld.elements, [x, y, z] = [e[12], e[13], e[14]]; if (!(k < 1) || Math.hypot(x, z) < OUT) return null;
  const wide = Math.atan(half * Math.hypot(1, cam.aspect)) + ROUND;
  return { of: (lo, hi, t) => { const h = t.size / 2, a = t.x0 + h - x, b = (lo + hi) / 2 - y, c = t.z0 + h - z, d = Math.hypot(a, b, c), r = Math.hypot(h, h, (hi - lo) / 2); return d <= r || Math.acos(Math.max(-1, Math.min(1, -(a * e[8] + b * e[9] + c * e[10]) / d))) - Math.asin(r / d) < wide ? k : 1; } };
}
// a shelf cut in a cliff is gone when most of its points are: the fine tiles under a road with a wall keep all of theirs to WHOLE metres, where two of them are a dot apart on
// the screen, and every second one beyond; the ground is never more than 0.1 m over the tar then
const WHOLE = 1500;
const under = (t, r) => { const w = r.w / 2 + 2.2; return r.p.some(([x, z]) => x > t.x0 - w && x < t.x0 + t.size + w && z > t.z0 - w && z < t.z0 + t.size + w); };
// THE FINE TILES AFAR, several to a draw: those of up to JOIN m a point that lie in one square of BLOCK m are one draw while every one of them is at its coarsest. The block holds
// just the points they are drawn with there, and a tile's own coarsest version is drawn from those too: when a block comes apart only short lists of triangles go to the card, and
// a tile's own points are made (0.9 ms) when the eye first comes near enough to need them, and until then nobody holds them. MOST_POINTS: so that 16 bits still name every point, which the road's own view of the land
// asks for (app/preview/worldview.js, which finds a block by its name as it does a tile)
// a ray (the stills' and the camera's) reads the heights themselves. Made out here: a function made beside a tile's points would hold on to them for good, drawn or not
const rayOn = (land, t) => function (ray, hits) { if (!this.visible || ray.ray.direction.y > -0.999) return; const p = ray.ray.origin, x = p.x, z = p.z; if (x < t.x0 || x >= t.x0 + t.size || z < t.z0 || z >= t.z0 + t.size) return; const y = land.at(x, z); if (y <= p.y) hits.push({ distance: p.y - y, point: new THREE.Vector3(x, y, z), object: this }); };
const rayOnAll = (list) => function (ray, hits) { if (this.visible) for (const l of list) { const q = l.meshes[l.last]; q.visible = true; q.raycast(ray, hits); q.visible = false; } };
// A BLOCK THAT CAME APART is not drawn tile by tile either: its tiles stand in an order that keeps neighbours together, so those still at their coarsest that follow on each other
// are one draw, a run: a span of the block's own triangles. Before, one near tile left the sixty others of its block a draw each
const JOIN = 5, BLOCK = 1280 /* m */, MOST_POINTS = 65536, NONE = new THREE.BufferGeometry();   // NONE: what a mesh holds till its block gives it a shape
// the points one version is drawn with, and its triangles by their places among those: the same for every tile
const few = NEAR_K.map(() => null), fewOf = (n) => { if (few[n]) return few[n]; const a = LAND.indexFor(NEAR_K[n][0]), to = new Map(), ix = new Uint16Array(a.length); a.forEach((q, i) => { if (!to.has(q)) to.set(q, to.size); ix[i] = to.get(q); }); return (few[n] = { from: [...to.keys()], ix }); };
// tiles: for each of the land's, { lo, hi, open, whole, walled, last, shape }: its lowest and highest; open: a mouth is in it; last: its coarsest version; shape: meshOf's points, or null where a block holds them.
// blocks: { list, x0, z0, P, N, C, index, spans }: the tiles in it by number, its corner, its points and triangles, and which of those are each tile's
export function tileShapes({ land, mouths }) {
  const blocks = new Map(), every = [];   // every: all the blocks there are; blocks: of each square the one that is being filled
  const tiles = land.tiles.map((t, i) => { const { position, normal, cover, lo, hi } = land.meshOf(t), open = mouths.some((o) => o.touches(t)), whole = open || t.step >= 20 || (t.step < 5 && ROADS.some((r) => r.wall && under(t, r))), walled = whole && !open && t.step < 5, last = whole ? (walled ? 1 : 0) : NEAR_K.length - 1;
    if (!open && last && t.step <= JOIN) { const k = `${Math.floor(t.x0 / BLOCK)} ${Math.floor(t.z0 / BLOCK)}`, n = fewOf(last).from.length; let b = blocks.get(k); if (!b || b.points + n > MOST_POINTS) { b = { list: [], points: 0 }; blocks.set(k, b); every.push(b); } b.points += n; b.list.push(i); }
    return { lo, hi, open, whole, walled, last, shape: { position, normal, cover } }; });
  return { tiles, blocks: every.filter((b) => b.list.length > 1).map(({ list, points }) => {
    const parts = list.map((i) => fewOf(tiles[i].last)), x0 = Math.min(...list.map((i) => land.tiles[i].x0)), z0 = Math.min(...list.map((i) => land.tiles[i].z0)), P = new Float32Array(3 * points), N = new Int8Array(4 * points), C = new Uint8Array(4 * points), index = new Uint16Array(parts.reduce((n, p) => n + p.ix.length, 0)), spans = [];
    let v = 0, o = 0; parts.forEach(({ from, ix }, k) => { const t = land.tiles[list[k]], m = tiles[list[k]].shape, dx = t.x0 - x0, dz = t.z0 - z0; tiles[list[k]].shape = null;
      from.forEach((q, j) => { const w = v + j; P[3 * w] = m.position[3 * q] + dx; P[3 * w + 1] = m.position[3 * q + 1]; P[3 * w + 2] = m.position[3 * q + 2] + dz; for (let a = 0; a < 4; a++) { N[4 * w + a] = m.normal[4 * q + a]; C[4 * w + a] = m.cover[4 * q + a]; } });
      for (let j = 0; j < ix.length; j++) index[o + j] = ix[j] + v; spans.push([o, ix.length]); v += from.length; o += ix.length; });
    return { list, x0, z0, P, N, C, index, spans }; }) };
}
export function drawTiles({ land, mat, mouthMat, mouths, shapes = tileShapes({ land, mouths }) }) {
  const group = new THREE.Group(), idx = NEAR_K.map(([k]) => new THREE.BufferAttribute(LAND.indexFor(k), 1)), geos = new Set(), list = [], every = [];   // every: the blocks
  group.name = 'desert-land'; if (shapes.tiles.length !== land.tiles.length) throw new Error(`the land has ${land.tiles.length} tiles, and shapes for ${shapes.tiles.length}`);
  // drawn after the solid things (LAND_ORDER), the land must also yield where the two are equally far: a rock's foot, a wall's base. A tie went to what was
  // drawn later, which was the solid thing when the land came first; drawn last, the land asks to be strictly nearer, and the picture is as it was
  for (const m of new Set([mat, mouthMat])) m.depthFunc = THREE.LessDepth;
  const dressed = (P, N, C, box, ball = box.getBoundingSphere(new THREE.Sphere())) => { const pos = new THREE.BufferAttribute(P, 3), nor = new THREE.BufferAttribute(N, 4, true), cov = new THREE.BufferAttribute(C, 4, true); return (ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('aNor', nor); g.setAttribute('aCover', cov); g.setIndex(ix); g.boundingBox = box; g.boundingSphere = ball; geos.add(g); return g; }; };
  const boxOf = (t, { lo, hi }) => new THREE.Box3(new THREE.Vector3(0, lo, 0), new THREE.Vector3(t.size, hi, t.size));
  land.tiles.forEach((t, i) => { const own = shapes.tiles[i], { open, whole, walled, last, shape } = own, made = shape && dressed(shape.position, shape.normal, shape.cover, boxOf(t, own));
    const meshes = idx.map((ix, n) => {
      // drawn after every solid thing that stands on it (those are 0): ground a building hides is then never worked out. What lies on the land is see-through and
      // comes in the later pass whatever this is; keep it under 0.3, the lowest of those
      const o = new THREE.Mesh(made ? made(ix) : NONE, open ? mouthMat : mat); o.position.set(t.x0, 0, t.z0); o.renderOrder = LAND_ORDER; o.name = `desert-land-${t.x0}_${t.z0}-${n}`; o.userData.lies = [t.x0, t.z0, t.x0 + t.size, t.z0 + t.size]; o.visible = false; group.add(o);
      o.raycast = rayOn(land, t);
      return o; });
    list.push({ t, meshes, at: -1, whole, walled, last, lo: own.lo, hi: own.hi, block: null }); });
  for (const { list: of, x0, z0, P, N, C, index, spans } of shapes.blocks) {
    const b = { list: of.map((i) => list[i]), mesh: null, on: false, stale: false, spans, boxes: null, runs: [] }, all = new THREE.Box3(), boxes = b.list.map((l, i) => { const at = boxOf(l.t, shapes.tiles[of[i]]).translate(new THREE.Vector3(l.t.x0 - x0, 0, l.t.z0 - z0)); all.union(at); return at; }); b.boxes = boxes; every.push(b);
    const pos = new THREE.BufferAttribute(P, 3), nor = new THREE.BufferAttribute(N, 4, true), cov = new THREE.BufferAttribute(C, 4, true), dress = (q, box, tris) => { q.setAttribute('position', pos); q.setAttribute('aNor', nor); q.setAttribute('aCover', cov); q.setIndex(new THREE.BufferAttribute(tris, 1)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); geos.add(q); return q; };
    b.list.forEach((l, i) => { const o = l.meshes[l.last]; o.geometry = dress(new THREE.BufferGeometry(), boxes[i], index.subarray(spans[i][0], spans[i][0] + spans[i][1])); o.position.set(x0, 0, z0); l.block = b; l.bare = true; for (const q of l.meshes) q.geometry = o.geometry; });   // (stand-ins, never shown: bring)
    const far = b.mesh = new THREE.Mesh(dress(new THREE.BufferGeometry(), all, index), mat); far.position.set(x0, 0, z0); far.renderOrder = LAND_ORDER; far.name = `desert-land-far-${x0}_${z0}-${NEAR_K.length - 1}`; far.userData.lies = [x0 + all.min.x, z0 + all.min.z, x0 + all.max.x, z0 + all.max.z];   // lies: the square of the ground a piece is, in the world. Its shape does not tell: a joined tile wears a stand-in in its block's own metres (outside/behind.js)
    far.visible = false; group.add(far);
    far.raycast = rayOnAll(b.list); }
  // a joined tile's own points, for its finer versions
  const bring = (l) => { l.bare = false; const m = land.meshOf(l.t), made = dressed(m.position, m.normal, m.cover, boxOf(l.t, m)); for (let n = 0; n < l.last; n++) l.meshes[n].geometry = made(idx[n]); };
  // the runs' meshes are kept and used again: a run is only its span and its bounds, and no shape or triangle goes to the card for it
  const runOf = (b) => { const { geometry: from, position } = b.mesh, g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(from.attributes)) g.setAttribute(k, a); g.setIndex(from.index); g.boundingBox = new THREE.Box3(); g.boundingSphere = new THREE.Sphere(); geos.add(g);
    const o = new THREE.Mesh(g, mat); o.position.copy(position); o.renderOrder = LAND_ORDER; o.name = `desert-land-run-${position.x}_${position.z}`; o.userData.lies = b.mesh.userData.lies; group.add(o); o.updateMatrixWorld(true); return o; };
  let single = false;
  const joinRuns = (b) => { let n = 0, from = -1; const { list: of, spans, boxes, runs } = b;
    const end = (to) => { if (from >= 0 && to - from > 1) { const o = runs[n] || (runs[n] = runOf(b)), g = o.geometry, part = of.slice(from, to); n++; g.setDrawRange(spans[from][0], spans[to - 1][0] + spans[to - 1][1] - spans[from][0]);
        g.boundingBox.makeEmpty(); for (let i = from; i < to; i++) g.boundingBox.union(boxes[i]); g.boundingBox.getBoundingSphere(g.boundingSphere); o.raycast = rayOnAll(part); o.visible = true; for (const l of part) l.meshes[l.at].visible = false; } from = -1; };
    if (!b.on && !single) of.forEach((l, i) => { if (l.at !== l.last) end(i); else if (from < 0) from = i; }); end(of.length);
    for (; n < runs.length; n++) runs[n].visible = false; };
  const join = () => { for (const b of every) { if (!b.stale) continue; b.stale = false; b.on = b.mesh.visible = b.list.every((l) => l.at === l.last); for (const l of b.list) l.meshes[l.at].visible = !b.on; joinRuns(b); } };
  // for a page that takes the tiles it was shown one by one (app/preview/worldview.js): no runs from here on
  group.userData.singly = () => { single = true; for (const b of every) b.stale = true; join(); };
  // most: so many tiles may have their points made before it stops; returns the tile it came to
  let lens = null;
  const choose = (eye, from, to, most = Infinity) => { let i = from; for (; i < to && most > 0; i++) { const l = list[i], { t } = l, dx = Math.max(t.x0 - eye.x, 0, eye.x - t.x0 - t.size), dz = Math.max(t.z0 - eye.z, 0, eye.z - t.z0 - t.size), d = Math.hypot(dx, dz, Math.max(0, eye.y - t.hi)) * (5 / t.step) * (lens ? lens.of(l.lo, l.hi, t) : 1);
      let n = l.whole ? (l.walled && d * t.step / 5 > WHOLE * (l.at === 0 ? 1.04 : 1) ? 1 : 0) : NEAR_K.findIndex(([, far]) => d < (l.at >= 0 ? far * 1.04 : far)); if (!l.whole && n > l.at && l.at >= 0 && d < NEAR_K[l.at][1] * 1.08) n = l.at;
      if (n !== l.at) { if (l.bare && n !== l.last) { bring(l); most--; } if (l.at >= 0) l.meshes[l.at].visible = false; l.meshes[n].visible = true; l.at = n; if (l.block) l.block.stale = true; } } join(); return i; };
  // SOME of them a frame, round and round, for an eye that walks. Once it is FAR from where the round began (a flight, a cut to another camera) all of them at once, so none
  // is left as it was for a place the eye has gone from. An eye that stands still is asked about once
  const SOME = 24, FAR = 20 /* m */, begun = new THREE.Vector3(0, 2, 0); let next = 0;
  // AN IDLE SHOT'S CUT. Its tiles are chosen once, from where the shot's eye is held, and stand as they are till the next cut. By distance and all at once, as after any cut; then, where the
  // lens asks for more, MADE of them a frame while the shot is still dark (whole)
  const MADE = 6; let cut = 0, to = Infinity;   // cut: the shot these were chosen for; to: the next tile to choose by the lens
  const look = (eye) => { const n = shot.on ? shot.n : 0; if (n !== cut) { cut = n; lens = null; const by = lensOf(shot.on ? heldEye() : null), still = by && begun.equals(eye); begun.copy(eye); next = 0; if (!still) choose(eye, 0, list.length); lens = by; to = by ? 0 : Infinity; return; }
    if (shot.on) { if (to < list.length) to = choose(eye, to, list.length, MADE); return; }
    if (begun.distanceToSquared(eye) > FAR * FAR) { begun.copy(eye); next = 0; choose(eye, 0, list.length); return; }
    if (next === 0) { if (begun.equals(eye)) return; begun.copy(eye); }
    next = choose(eye, next, Math.min(list.length, next + SOME), 1); if (next === list.length) next = 0; };
  // BEFORE A FAR EYE'S FIRST PICTURE: the same choice, MADE of them a call, while nothing is drawn; true once all are there. look() then goes over all of them again and finds them made
  let ahead = 0; const nearing = (eye) => { lens = null; cut = -1; ahead = choose(eye, ahead, list.length, MADE); if (ahead < list.length) return false; ahead = 0; return true; };
  shapes = null;   // (what is kept below for later would keep all of these numbers too, long after the card has them)
  choose(begun, 0, list.length);
  return { group, look, nearing, whole: () => !shot.on || (cut === shot.n && to >= list.length), dispose: () => geos.forEach((g) => g.dispose()), tris: () => list.reduce((s, l) => s + idx[l.at].count / 3, 0) };
}

// ---- the roads: a strip laid on the ground cut for it, a little over the land the farther it is, so the two never flicker. aRoad: metres from the middle, metres
// along, half its width, 1 where it is paved. Where the land would stand over it between its own points, the points round there are raised by as much ----
const COLS = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1], MID = 3, EDGE = 2.2, EASE = 20, LEVEL = 5, STONES = 0.1;   // places across, as shares of half the strip; m: the strip past the tar's edge; how long a road takes to rise to a deck; how long before it the strip outside the tar is level with it; how much more than its tar the stones beside a leaning road fall for each metre outward: more, and they would go under the bed cut for them
const IN = [1 / 6, 1 / 2, 5 / 6], WITHIN = IN.flatMap((u) => IN.map((v) => (u + v <= 1 ? [1 - u - v, u, v, 0] : [0, 1 - v, 1 - u, u + v - 1])));   // nine places in a quad, as shares of its corners

// THE ROAD'S HEIGHT, in one place: what is drawn and what stands beside it both ask here. It lies on the land; a road with heights of its own (y) is level across
// its tar at them and comes down to the land beyond; on a bridge it is the deck (its own y where it has one), and a road on the land eases up to that before it.
// It eases to one line, level across, that runs as the land under its middle does: the bank may fall away under one side before the deck begins.
//   rows          [{ s, x, z, tx, tz, y }]: 2 to 3 m apart, closer in a bend (rounded), and CLOSE over the first and last ENDS of an open road; s metres along road.p, (tx, tz) the way it runs, y at its middle
//   height(s, v)  at v metres across, + to the side (-tz, tx): the triangles that are drawn, without the lift toward the eye. Throws off the strip (half)
//   pos, nor      three numbers a point, cols.length points a row; cols: metres across
// On a deck the strip ends at the tar's edge: past it there is only air. A closed road's last row is its first. Where a road ends on another's tar (roads: all there are)
// and one of the two has heights of its own, it comes to that road's height over EASE and lies on it. That road is crowned, and rows 2.5 m apart would cut straight
// through its crown, a centimetre off: hence the close ones, set between the others on the same straight pieces, so no line moves. Where
// each ends on the other, the one without heights of its own does.
// Where a road names the one it runs into (into), the two are one road there: neither eases on to the other, and over its last EASE metres the first goes level across, as the
// second begins, so the grade runs through the joint.
// A road with a lean (roadline.js) has its points where its shape turns: the middle, both edges of the tar, both edges of the stones. The tar leans or is crowned, the
// stones fall outward from its plane on either side, and from their edge the strip runs down to the land. Its normals are read off those points
const BESIDE = 0.4, BESIDE_TO = 3;   // m: how far under the tar the strip beside it may lie at a square end, and for how far along
const ENDS = 8, CLOSE = 0.4;   // m
// a line's pieces in runs of RUN, each with a circle round it, so a run that lies whole beyond the farthest the nearest can be is passed by. Kept for a line that is asked again and again (a bed's)
const RUN = 32, runsOf = (rows) => { const out = []; for (let i = 0; i + 1 < rows.length; i += RUN) { const to = Math.min(rows.length - 1, i + RUN), m = rows[(i + to) >> 1]; let r = 0; for (let k = i; k <= to; k++) r = Math.max(r, Math.hypot(rows[k].x - m.x, rows[k].z - m.z)); out.push({ i, to, x: m.x, z: m.z, r: r + 1e-6 }); } return out; }, kept = new WeakMap(), runsKept = (rows) => { if (!kept.has(rows)) kept.set(rows, runsOf(rows)); return kept.get(rows); };
const nearest = (rows, x, z, runs = runsOf(rows)) => { let best = null, most = Infinity; for (const run of runs) most = Math.min(most, Math.hypot(x - run.x, z - run.z) + run.r); for (const run of runs) { if (Math.hypot(x - run.x, z - run.z) - run.r > most) continue; for (let i = run.i; i < run.to; i++) { const a = rows[i], b = rows[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l, d = Math.min(l, Math.max(0, (x - a.x) * ux + (z - a.z) * uz)), off = Math.hypot(x - a.x - ux * d, z - a.z - uz * d); if (!best || off < best.off) best = { off, s: a.s + (b.s - a.s) * d / l, v: (z - a.z) * ux - (x - a.x) * uz }; } } return best; };
const offLine = (p, [x, z]) => { let s = 0; return nearest(p.map((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); return { s, x: q[0], z: q[1] }; }), x, z).off; };
// the same where it is less than `most`, and Infinity for a line whose own square lies farther off: nearly every road there is
const offWithin = (p, at, most) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } return at[0] < x0 - most || at[0] > x1 + most || at[1] < z0 - most || at[1] > z1 + most ? Infinity : offLine(p, at); };
// a road's line from point to point. Its points are some 4 m apart, and drawn straight between them a bend of 16 m radius had a corner of 13 degrees at each: its painted lines
// showed every one. Here each piece runs round, by the bend the points themselves make, through all of them; and it is cut into as many rows as leave no joint with more than
// TURN. Where nothing bends it is the straight it was, in as many rows. t: 0 to 1 along a piece, in even steps
const TURN = 2.4 * Math.PI / 180;
function rounded(p, shut, step) {
  const n = p.length - 1, l = [], u = []; for (let i = 0; i < n; i++) { const x = p[i + 1][0] - p[i][0], z = p[i + 1][1] - p[i][1]; l.push(Math.hypot(x, z)); u.push([x / (l[i] || 1), z / (l[i] || 1)]); }
  // the way the road runs at a point: that of the circle through it and its two neighbours. At an open end the bend runs on, for another road may go on from there
  const way = p.map((_, i) => { const a = i ? i - 1 : shut ? n - 1 : 0, b = i < n ? i : shut ? 0 : n - 1, x = u[a][0] * l[b] + u[b][0] * l[a], z = u[a][1] * l[b] + u[b][1] * l[a], e = Math.hypot(x, z); return e > 1e-9 ? [x / e, z / e] : u[b]; }), on = (a, w) => { const d = 2 * (a[0] * w[0] + a[1] * w[1]); return [d * a[0] - w[0], d * a[1] - w[1]]; }, turn = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  if (!shut && n > 1) { way[0] = on(u[0], way[1]); way[n] = on(u[n - 1], way[n - 1]); }
  return l.map((d, i) => { const a = p[i], b = p[i + 1], A = turn(way[i], u[i]) + turn(u[i], way[i + 1]), m = Math.max(1, Math.round(d / step), Math.ceil(A / TURN)), r = d / Math.cos(A / 4) ** 2;
    return { m, at: (t) => { if (A < 1e-9) return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; const q = t * t * (3 - 2 * t), v = t * (1 - t) * (1 - t) * r, w = t * t * (t - 1) * r; return [0, 1].map((k) => a[k] + (b[k] - a[k]) * q + way[i][k] * v + way[i + 1][k] * w); } }; });
}
// plain: the beds of the roads others run into, by name, for whoever makes many on one land: each is made once
export function roadBed(road, { land, bridges = BRIDGES, roads = ROADS, plain = new Map() }) {
  const alone = (r) => { if (!plain.has(r.name)) plain.set(r.name, roadBed(r, { land, bridges, roads: [] })); return plain.get(r.name); };
  const p = [], S = [], pieces = rounded(road.p, !!road.closed, 2.5), own = road.y, Y = []; let s = 0; if (own && own.length !== road.p.length) throw new Error(`road ${road.name}: ${own.length} heights for ${road.p.length} points`);
  for (let i = 0; i + 1 < road.p.length; i++) { const a = road.p[i], b = road.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), { m, at } = pieces[i]; for (let k = 0; k < m; k++) { p.push(k ? at(k / m) : [a[0], a[1]]); S.push(s + l * k / m); if (own) Y.push(own[i] + (own[i + 1] - own[i]) * k / m); } s += l; }
  p.push(road.p[road.p.length - 1]); S.push(s); if (own) Y.push(own[own.length - 1]);
  let last = p.length - 1; const shut = !!road.closed; if (shut && Math.hypot(p[last][0] - p[0][0], p[last][1] - p[0][1]) > 1e-6) throw new Error(`road ${road.name}: closed, but its last point is not its first`);
  const before = (i) => (i ? i - 1 : shut ? last - 1 : 0), after = (i) => (i < last ? i + 1 : shut ? 1 : last);
  const half = road.w / 2 + EDGE, tar = road.w / 2 / half, shares = own ? COLS.map((c) => (Math.abs(c) === 0.62 ? Math.sign(c) * tar : c)) : COLS, h = road.w / 2, lean = road.lean && [], tilt = own && road.tilt && [], g = road.gravel || 0, cols = lean ? [-half, -h - g, -h, 0, h, h + g, half] : shares.map((c) => c * half), nc = cols.length;
  if (lean) { if (!own || road.lean.length !== road.p.length || !(g > 0 && g < EDGE)) throw new Error(`road ${road.name}: a lean needs a height and a lean for each point, and stones less than ${EDGE} m wide`); pieces.forEach(({ m }, i) => { for (let k = 0; k < m; k++) lean.push(road.lean[i] + (road.lean[i + 1] - road.lean[i]) * k / m); }); lean.push(road.lean[road.lean.length - 1]); }
  if (tilt) { pieces.forEach(({ m }, i) => { for (let k = 0; k < m; k++) tilt.push(road.tilt[i] + (road.tilt[i + 1] - road.tilt[i]) * k / m); }); tilt.push(road.tilt[road.tilt.length - 1]); }   // an end that lies in the slope of the road it meets: its tar lies as its bed was cut
  const over = (i, v) => { const t = Math.max(-h, Math.min(h, v)); return (fallAt(lean[i], v) - STONES * Math.abs(v - t)) * (road.into ? THREE.MathUtils.smoothstep(s - rows[i].s, 0, EASE) : 1); };   // a leaning road's surface against its middle
  const rows = p.map(([x, z], i) => { const a = p[before(i)], b = p[after(i)], c = Math.hypot(x - a[0], z - a[1]) || 1, d = Math.hypot(b[0] - x, b[1] - z) || 1, tx = (x - a[0]) * d / c + (b[0] - x) * c / d, tz = (z - a[1]) * d / c + (b[1] - z) * c / d, l = Math.hypot(tx, tz); return { s: S[i], x, z, tx: tx / l, tz: tz / l }; });   // the way it runs: the circle's through a row and its neighbours, however far each is
  if (!shut) { for (let i = last; i > 0; i--) { const a = rows[i - 1], b = rows[i], m = Math.ceil((b.s - a.s) / CLOSE - 1e-6); if (a.s > ENDS && b.s < s - ENDS) continue; const parts = Array.from({ length: Math.max(0, m - 1) }, (_, k) => (k + 1) / m), of = (u, v) => parts.map((t) => u + (v - u) * t);
    rows.splice(i, 0, ...parts.map((t) => { const at = (k) => a[k] + (b[k] - a[k]) * t, l = Math.hypot(at('tx'), at('tz')); return { s: at('s'), x: at('x'), z: at('z'), tx: at('tx') / l, tz: at('tz') / l }; })); for (const q of [own && Y, lean, tilt]) if (q) q.splice(i, 0, ...of(q[i - 1], q[i])); } last = rows.length - 1; }
  const length = s, find = (d) => { let a = 0, b = rows.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (rows[m].s <= d) a = m; else b = m - 1; } return a; };
  // the land across the road at any place along it
  const across = (d) => { const i = find(d), a = rows[i], b = rows[i + 1], t = (d - a.s) / (b.s - a.s), at = (k) => a[k] + (b[k] - a[k]) * t; return cols.map((v) => land.at(at('x') - at('tz') * v, at('z') + at('tx') * v)); };
  const decks = bridges.filter((b) => b.road === road.name).map((b) => ({ ...b, rise: own ? null : [b.from, b.to].map((d) => b.deck - across(d)[MID]) }));
  const comes = (r) => !r.y && !r.closed && [r.p[0], r.p[r.p.length - 1]].some((e) => offWithin(road.p, e, road.w / 2) < road.w / 2);
  const joins = !shut ? [0, last].flatMap((i) => { const on = roads.filter((r) => r.name !== road.name && r.name !== road.into && r.into !== road.name && (own ? !comes(r) : r.y)).map((r) => ({ r, off: offWithin(r.p, [rows[i].x, rows[i].z], r.w / 2) })).filter((q) => q.off < q.r.w / 2).sort((a, b) => a.off - b.off)[0]; return on ? [{ s: rows[i].s, tar: on.r.w / 2, bed: alone(on.r) }] : []; }) : [];
  const ledge = (d) => !!road.square && ((road.square[0] && d < BESIDE_TO) || (road.square[1] && s - d < BESIDE_TO));   // by an end cut square the ground falls to the foot of a bridge's wall: the strip beside the tar stays up, or the shelf under it would stand through it and lift the tar's edge
  const pos = new Float32Array(rows.length * nc * 3), nor = new Float32Array(rows.length * nc * 3), made = [];   // made: how far each row is the road's own shape and not the land's, 0 to 1
  rows.forEach((r, i) => { let near = null, w = 0; for (const b of decks) { const off = Math.max(b.from - r.s, r.s - b.to, 0) / EASE, k = off < 1 ? 1 - off * off * (3 - 2 * off) : 0; if (k > w) { w = k; near = b; } } made.push(w);
    r.deck = w === 1; cols.forEach((c, q) => { const v = r.deck ? Math.max(-road.w / 2, Math.min(road.w / 2, c)) : c, X = r.x - r.tz * v, Z = r.z + r.tx * v, g = land.at(X, Z); let y = g;
      if (own) { const up = (lean ? Y[i] + over(i, v) : Y[i]) + (tilt ? tilt[i] * Math.max(-h, Math.min(h, v)) : 0); y = q === 0 || q === nc - 1 ? Math.max(g + (up - g) * w, ledge(r.s) ? up - BESIDE : -Infinity) : up; }
      else if (w === 1) y = near.deck; else if (near) { const off = Math.max(near.from - r.s, r.s - near.to), to = land.at(r.x, r.z) + near.rise[r.s < near.from ? 0 : 1]; y = g + (to - g) * (q === 0 || q === nc - 1 ? 1 - THREE.MathUtils.smoothstep(off, LEVEL, EASE) : w); }
      // (a track that leaves a broad road slantwise may be 60 m along before it is off its tar)
      for (const j of joins) { if (r.deck || Math.abs(r.s - j.s) > (own ? 3 : 5) * EASE) continue; const n = nearest(j.bed.rows, X, Z, runsKept(j.bed.rows)), k = 1 - THREE.MathUtils.smoothstep(n.off - j.tar, 0, EASE); if (k) { y += (j.bed.height(n.s, Math.max(-j.tar, Math.min(j.tar, n.v))) - y) * k; made[i] = Math.max(made[i], k); } }
      pos.set([X, y, Z], 3 * (i * nc + q)); }); });
  const mid = (i) => pos[3 * (i * nc + MID) + 1];
  // how the drawn row rises toward its right: over the middle the mean of both halves, at the tar's edge the tar's own, on the stones theirs
  const slant = (i, q) => { const [a, b] = q === MID ? [MID - 1, MID + 1] : q < MID ? [q, q + 1] : [q - 1, q], u = 3 * (i * nc + a), w = 3 * (i * nc + b), l = Math.hypot(pos[w] - pos[u], pos[w + 2] - pos[u + 2]); return l > 1e-3 ? (pos[w + 1] - pos[u + 1]) / l : slant(i, q < MID ? q + 1 : q - 1); };
  rows.forEach((r, i) => { const a = before(i), b = after(i), up = (mid(b) - mid(a)) / (rows[b].s - rows[a].s + (b > a ? 0 : length)); cols.forEach((_, q) => { const o = 3 * (i * nc + q), k = own && q > 0 && q < nc - 1 ? 1 : made[i], n = land.normalAt(pos[o], pos[o + 2], 4);
    if (k) { const c = lean || tilt ? slant(i, q) : 0, m = lean || tilt ? [c * r.tz - up * r.tx, 1, -c * r.tx - up * r.tz] : [-up * r.tx, 1, -up * r.tz], e = Math.hypot(...m); for (let j = 0; j < 3; j++) n[j] += (m[j] / e - n[j]) * k; const l = Math.hypot(...n); for (let j = 0; j < 3; j++) n[j] /= l; } nor.set(n, o); }); });
  // where the ground falls away close beside a road with heights of its own, the strip out to it would dip under the shelf the tar stands on, and lying over that, below, would take the tar's edge up with it. So first its outer line alone goes up, no higher than the line it hangs from
  if (own) for (const [out, by] of [[0, 1], [nc - 1, nc - 2]]) { const up = new Float32Array(rows.length); for (let i = 0; i + 1 < rows.length; i++) { const p = 3 * (i * nc + out), q = 3 * (i * nc + by), r = p + 3 * nc, t = q + 3 * nc; let most = 0;
    for (const [k0, k1, k2, k3] of WITHIN) { const at = (k) => k0 * pos[p + k] + k1 * pos[q + k] + k2 * pos[r + k] + k3 * pos[t + k]; most = Math.max(most, (land.at(at(0), at(2)) - at(1)) / (k0 + k2)); } up[i] = Math.max(up[i], most); up[i + 1] = Math.max(up[i + 1], most); }
    if (shut) up[0] = up[last] = Math.max(up[0], up[last]); up.forEach((v, i) => { const p = 3 * (i * nc + out) + 1; pos[p] += Math.min(v, Math.max(0, pos[3 * (i * nc + by) + 1] - pos[p])); }); }
  const lift = new Float32Array(rows.length * nc); for (let i = 0; i + 1 < rows.length; i++) for (let q = 0; q + 1 < nc; q++) { const a = 3 * (i * nc + q), b = a + 3, c = a + 3 * nc, d = c + 3; let most = 0;
    for (const [s, t, u, v] of WITHIN) most = Math.max(most, land.at(s * pos[a] + t * pos[b] + u * pos[c] + v * pos[d], s * pos[a + 2] + t * pos[b + 2] + u * pos[c + 2] + v * pos[d + 2]) - s * pos[a + 1] - t * pos[b + 1] - u * pos[c + 1] - v * pos[d + 1]);
    for (const o of [a, b, c, d]) lift[o / 3] = Math.max(lift[o / 3], most); }
  if (shut) for (let q = 0; q < nc; q++) { const e = last * nc + q; lift[q] = lift[e] = Math.max(lift[q], lift[e]); }
  for (let o = 0; o < lift.length; o++) pos[3 * o + 1] += lift[o];
  rows.forEach((r, i) => { r.y = mid(i); });
  const height = (d, v) => { if (!(d >= -1e-6 && d <= length + 1e-6 && Math.abs(v) <= half + 1e-6)) throw new Error(`road ${road.name}: nothing at ${d} m along, ${v} m across`);
    const i = find(d), u = (d - rows[i].s) / (rows[i + 1].s - rows[i].s); let q = 0; while (q < nc - 2 && cols[q + 1] <= v) q++; const w = (v - cols[q]) / (cols[q + 1] - cols[q]), at = (r, c) => pos[3 * ((i + r) * nc + q + c) + 1];
    return u + w <= 1 ? at(0, 0) + (at(0, 1) - at(0, 0)) * w + (at(1, 0) - at(0, 0)) * u : at(1, 1) + (at(1, 0) - at(1, 1)) * (1 - w) + (at(0, 1) - at(1, 1)) * (1 - u); };
  return { rows, cols, half, length, pos, nor, height };
}

// dress(road, rows) -> Float32Array, four numbers a row, handed to the material as aDress on every point of the row (roadside/place.js dressOf makes them)
export function drawRoads({ land, roads, mat, bridges = BRIDGES, all = ROADS, dress = null }) {
  const group = new THREE.Group(), beds = new Map(), dressed = new Map(), plain = new Map(); group.name = 'desert-roads';
  // where two roads meet as one piece (hub/roads_meets.js), both leave out the rows it takes the place of
  const bedOf = (R) => { if (!beds.has(R.name)) beds.set(R.name, roadBed(R, { land, bridges, roads: all, plain })); return beds.get(R.name); }, by = (name) => roads.find((r) => r.name === name);
  const meets = MEETS.flatMap((spec) => { const road = by(spec.road), on = by(spec.on); return road && on ? [meetOf({ spec, road, rows: bedOf(road).rows, on, hostRows: bedOf(on).rows })] : []; }), out = (name, i) => meets.some((m) => (m.road.name === name && i >= m.ownCut[0] && i < m.ownCut[1]) || (m.on.name === name && i >= m.hostCut[0] && i < m.hostCut[1]));
  roads.forEach((R, n) => {
    const bed = bedOf(R), { rows, cols, pos, nor } = bed, nc = cols.length, road = new Float32Array(rows.length * nc * 4), worn = dress && dress(R, rows), aDress = worn && new Float32Array(rows.length * nc * 4);
    if (worn && worn.length !== rows.length * 4) throw new Error(`road ${R.name}: ${worn.length} numbers of dress for ${rows.length} rows`); beds.set(R.name, bed); dressed.set(R.name, worn);
    rows.forEach((r, i) => cols.forEach((v, q) => { const o = 4 * (i * nc + q); road.set([r.deck ? Math.max(-R.w / 2, Math.min(R.w / 2, v)) : v, r.s, R.w / 2, R.kind === 'paved' ? 1 : 0], o); if (worn) aDress.set(worn.subarray(4 * i, 4 * i + 4), o); }));
    // in lengths, so what is behind the eye is not drawn
    const CUT = 180; for (let i0 = 0; i0 + 1 < rows.length; i0 += CUT) { const i1 = Math.min(rows.length - 1, i0 + CUT), ix = [], g = new THREE.BufferGeometry(); for (let i = i0; i < i1; i++) for (let q = 0; q + 1 < nc && !out(R.name, i); q++) { const a = (i - i0) * nc + q, b = a + 1, c = a + nc, d = c + 1; ix.push(a, b, c, b, d, c); }
      const sub = (A, k) => new THREE.BufferAttribute(A.slice(i0 * nc * k, (i1 + 1) * nc * k), k); g.setAttribute('position', sub(pos, 3)); g.setAttribute('normal', sub(nor, 3)); g.setAttribute('aRoad', sub(road, 4)); if (worn) g.setAttribute('aDress', sub(aDress, 4)); g.setIndex(ix); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.renderOrder = -0.9 + n * 0.01; m.name = `desert-road-${n}`; m.userData = { road: R.name, row: i0, across: nc, bed }; group.add(m); } });   // bed: for what is built beside the road later (roadside/index.js), which lets go of it
  // the mouths, once every bed is there: each a piece of tar over both roads' edges, in the same material, so it is lifted and lit as they are
  for (const { road: name, r } of MOUTHS) { const R = roads.find((q) => q.name === name); if (!R) continue; const bed = beds.get(name), last = bed.rows.length - 1;
    for (const end of [0, last]) { const on = meetAt(name, end) ? null : meetsAt(R, end ? 1 : 0, all); if (!on) continue; const host = beds.get(on.name) || roadBed(on, { land, bridges, roads: all }), made = mouthOf({ road: R, bed, end, on, host, r, land, edge: EDGE }), n = made.v.length, g = new THREE.BufferGeometry(), a = new Float32Array(4 * n), worn = dressed.get(name);
      for (let i = 0; i < n; i++) a.set([made.v[i], made.s[i], R.w / 2, 1], 4 * i); g.setAttribute('position', new THREE.BufferAttribute(made.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(made.normal, 3)); g.setAttribute('aRoad', new THREE.BufferAttribute(a, 4));
      if (worn) { const d = new Float32Array(4 * n); for (let i = 0; i < n; i++) d.set(worn.subarray(4 * end, 4 * end + 4), 4 * i); g.setAttribute('aDress', new THREE.BufferAttribute(d, 4)); } g.setIndex(made.index); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.renderOrder = -0.9 + roads.length * 0.01; m.name = `desert-road-mouth-${name}-${end ? 'last' : 'first'}`; m.userData = { road: name, row: end, across: Infinity, mouth: { on: on.name, s: bed.rows[end].s, at: made.at, share: made.share } }; group.add(m); } }   // across: all its points are of the one row, for its lamps (roadside/index.js)
  for (const meet of meets) { const { road: R, on } = meet, made = meetMesh({ meet, bed: beds.get(R.name), host: beds.get(on.name), land, edge: EDGE }), n = made.middle.length, g = new THREE.BufferGeometry(), put = (k, a, size) => g.setAttribute(k, new THREE.BufferAttribute(a, size));
    put('position', made.position, 3); put('normal', made.normal, 3); put('aRoad', made.road, 4); put('aSide', made.side, 2); if (dress) { const d = new Float32Array(4 * n); dressMeet({ road: R.name, on: on.name, made }, (name) => dressed.get(name), d); put('aDress', d, 4); } g.setIndex(made.index); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.renderOrder = -0.9 + roads.length * 0.01; m.name = `desert-road-meeting-${R.name}`; m.userData = { road: R.name, row: 0, across: Infinity, mouth: { on: on.name, meet: made } }; group.add(m); }
  return group;
}
// THE SAME ROADS AS NUMBERS, for a group on which markEnds and rankRoads have been: made once and kept (made.js), and stood up again as they were but for the material
const ROW = ['s', 'x', 'z', 'tx', 'tz', 'y'];
export function roadsToKeep(group) {
  const beds = new Map(), lengths = group.children.map((o) => { const { bed, ...data } = o.userData, { attributes, index, boundingSphere: { center: c, radius } } = o.geometry;
    if (bed && !beds.has(data.road)) { const { rows } = bed; beds.set(data.road, { deck: Uint8Array.from(rows, (r) => (r.deck ? 1 : 0)), ...Object.fromEntries(ROW.map((k) => [k, Float64Array.from(rows, (r) => r[k])])) }); }
    return { name: o.name, order: o.renderOrder, data, attributes: Object.fromEntries(Object.entries(attributes).map(([k, a]) => { if (a.normalized) throw new Error(`road ${data.road}: its ${k} would not come back the same`); return [k, [a.array, a.itemSize]]; })), index: index.array, ball: [c.x, c.y, c.z, radius] }; });
  return { beds, lengths };
}
export function roadsKept({ beds, lengths }, mat) {
  const group = new THREE.Group(); group.name = 'desert-roads';
  for (const { name, order, data, attributes, index, ball: [x, y, z, r] } of lengths) { const g = new THREE.BufferGeometry(); for (const k in attributes) g.setAttribute(k, new THREE.BufferAttribute(...attributes[k])); g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
    const o = new THREE.Mesh(g, mat); o.name = name; o.renderOrder = order; o.userData = data; group.add(o); }
  return { group, rows: new Map([...beds].map(([name, c]) => [name, Array.from(c.s, (_, i) => ({ ...Object.fromEntries(ROW.map((k) => [k, c[k][i]])), deck: c.deck[i] === 1 }))])) };
}
// a meeting's points have the lamps of the road's row they lie by, and a middle line of their own where it says so. dress(name): four numbers a row of that road; into d, four a point
export function dressMeet({ road, on, made }, dress, d) { const list = [dress(road), dress(on)]; made.from.forEach(([k, row], i) => { d.set(list[k].subarray(4 * row, 4 * row + 4), 4 * i); if (made.middle[i] >= 0) d[4 * i] = made.middle[i]; }); }
// ---- the roads joined: a road is made in lengths, and each length was a draw. All lengths of one material (tar, or earth) go into a few pieces instead, and a piece draws the stretch of itself from the
// first of its lengths in the picture to the last, so what lies behind the eye costs little. A new road finds its own place. To be made when nothing more is written on a length: after
// markEnds, rankRoads and the lamps (roadside/index.js dressTar).
// WHO LIES OVER WHOM. Roads are seen through at their edges and lie on one another where they cross, and a length's renderOrder says who is painted last. Within a piece the triangles stand in that
// order, which the card keeps. A length goes into its material's newest piece as long as that is right, and begins another where it is not: when something else is painted between the two
// (BETWEEN), when it lies on a length of the other material whose piece comes after, or when the piece is full (16 bits name its points) ----
const BETWEEN = [0.5, 0.9, 0.95], FULL = 65535, SQUARE = 16 /* m */, RISE = 6 /* m: the most roadLift lifts a point out here */;   // the river (riverwater.js); the shade beside the roads and under what lies about (roadside/index.js, grandstand/floor.js); the Well's small roads
// groups' lengths, { order, group, points, position, index } each, into pieces, in steps: the last gives [{ group, order, list: numbers of the lengths }], in the order they are painted
export function* roadPieces(lengths) {
  const pieces = [], newest = new Map(), top = new Map(), sorted = lengths.map((_, i) => i).sort((a, b) => lengths[a].order - lengths[b].order || a - b);   // top: of each material, in each square, the last piece that lies there
  for (const i of sorted) { const { order, group, points, position: P, index: ix } = lengths[i], squares = new Set(); if (points > FULL) throw new Error(`a road's length of ${points} points`);
    for (let t = 0; t < ix.length; t += 3) { const a = 3 * ix[t], b = 3 * ix[t + 1], c = 3 * ix[t + 2], x1 = Math.floor(Math.max(P[a], P[b], P[c]) / SQUARE), z1 = Math.floor(Math.max(P[a + 2], P[b + 2], P[c + 2]) / SQUARE);
      for (let x = Math.floor(Math.min(P[a], P[b], P[c]) / SQUARE); x <= x1; x++) for (let z = Math.floor(Math.min(P[a + 2], P[b + 2], P[c + 2]) / SQUARE); z <= z1; z++) squares.add((x + 4096) * 8192 + z + 4096); }
    let least = -1; for (const [other, of] of top) if (other !== group) for (const q of squares) least = Math.max(least, of.has(q) ? of.get(q) : -1);
    const band = BETWEEN.filter((b) => order >= b).length; let p = newest.get(group);
    if (!p || p.band !== band || p.points + points > FULL || p.at < least) { p = { group, band, points: 0, at: pieces.length, order: order + pieces.length * 1e-6, list: [] }; pieces.push(p); newest.set(group, p); }   // (the millionths: two pieces that begin with one order are painted in their own)
    p.list.push(i); p.points += points; if (!top.has(group)) top.set(group, new Map()); for (const q of squares) top.get(group).set(q, p.at); yield; }
  return pieces;
}
export function joinRoads(groups) {
  const geos = [], seen = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere();
  // from the first length in this camera's picture to the last. balls: four numbers a length; spans: where its triangles begin, and where the last one's end
  const show = (g, balls, spans) => function (renderer, scene, camera) { seen.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    let from = -1, to = -1; for (let i = 0; i + 1 < spans.length; i++) { ball.center.fromArray(balls, 4 * i); ball.radius = balls[4 * i + 3]; if (seen.intersectsSphere(ball)) { if (from < 0) from = i; to = i + 1; } }
    if (from < 0) g.setDrawRange(0, 0); else g.setDrawRange(spans[from], spans[to] - spans[from]); };
  function* steps() {
    const all = groups.flatMap((group) => group.children.map((o) => ({ o, group, order: o.renderOrder, points: o.geometry.attributes.position.count, position: o.geometry.attributes.position.array, index: o.geometry.index.array })));
    const plan = roadPieces(all); let s, k = 0; while (!(s = plan.next()).done) if (++k % 32 === 0) yield 'who lies over whom';
    for (const [n, { group, order, points, list }] of s.value.entries()) { const some = list.map((i) => all[i].o), [first] = some, shapes = some.map((o) => o.geometry), index = new Uint16Array(shapes.reduce((c, q) => c + q.index.count, 0)), spans = [0], balls = new Float32Array(4 * some.length), g = new THREE.BufferGeometry();
      if (some.some((o) => o.material !== first.material)) throw new Error(`road ${first.userData.road}: not of its group's material`);
      for (const [k, { itemSize }] of Object.entries(first.geometry.attributes)) { const a = new Float32Array(points * itemSize); let o = 0; for (const q of shapes) { const b = q.attributes[k]; if (!b) throw new Error(`road ${first.userData.road}: a length beside it has no ${k}`); a.set(b.array, o); o += b.array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, itemSize)); yield k; }
      let v = 0, i = 0; shapes.forEach((q, j) => { const a = q.index.array; for (let t = 0; t < a.length; t++) index[i + t] = a[t] + v; i += a.length; v += q.attributes.position.count; spans.push(i); const { center: c, radius: r } = q.boundingSphere; balls.set([c.x, c.y, c.z, r + RISE], 4 * j); });
      g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += RISE; geos.push(g);
      const mesh = new THREE.Mesh(g, first.material); mesh.renderOrder = order; mesh.name = `desert-road-far-${n}`; mesh.userData = { lengths: some.length }; group.add(mesh); mesh.updateMatrixWorld(true);   // (-far-: world.js lets go of the page's copy of such a piece)
      // drawn for one frame wherever it lies: one piece a frame goes to the card, and none waits for the eye to turn to it
      for (const o of some) o.visible = false; mesh.frustumCulled = false; yield mesh.name; mesh.frustumCulled = true; mesh.onBeforeRender = show(g, balls, spans);
      // the lengths are gone, and their arrays emptied one by one: three lets go of a shape's attributes when it is freed but not of its own list of the same
      for (const o of some) { o.removeFromParent(); o.geometry.dispose(); for (const a of [...Object.values(o.geometry.attributes), o.geometry.index]) a.array = new a.array.constructor(0); } }
  }
  return { steps, dispose: () => geos.forEach((g) => g.dispose()) };
}
// a road's points lifted toward the eye with distance: a hand's breadth close to, a metre two kilometres off
export const roadLift = () => { const w = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz; return positionLocal.add(vec3(0, length(w.sub(cameraPosition)).mul(0.0006).add(0.04), 0)); };

// ---- the lake: one flat sheet cut to its own shore (lake_shore.js): a little way under the rock all along, so the rock itself draws the water's edge, and never to
// other ground that lies as low, which is dry. In front of the dam the water's own material cuts it ----
export function drawLake({ lake, mat }) {
  const ring = (r) => Array.from({ length: r.length / 2 }, (_, i) => new THREE.Vector2(r[2 * i], r[2 * i + 1])), shore = ring(SHORE), holes = HOLES.map(ring), faces = THREE.ShapeUtils.triangulateShape(shore, holes), all = [shore, ...holes].flat(), pos = new Float32Array(all.length * 3), nor = new Float32Array(all.length * 3);
  all.forEach((p, i) => { pos.set([p.x, 0, p.y], 3 * i); nor[3 * i + 1] = 1; });
  // every face turned up, whichever way round its ring was given
  const ix = faces.flatMap(([a, b, c]) => { const p = all[a], q = all[b], r = all[c]; return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0 ? [a, b, c] : [a, c, b]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.position.y = lake.level; m.name = 'desert-lake'; return m;
}

// ---- the mouths in the rock. A height file cannot hold a roof over a floor, so the land's own face is left undrawn inside the arch (hole), and a room stands
// behind it: floor, sides, roof and back in one surface, with the shaft's sides where there is one ----
const D2R = Math.PI / 180;
// the arches' own edge, broken, always inside the room behind it: x how high, y how wide. One for all the mouths, for it asks only where the point lies: whoever asks several works it out once
const torn = (P) => mx_noise_float(P.mul(0.075)).mul(0.13).add(mx_noise_float(P.mul(0.31)).mul(0.035)).add(0.89).min(0.995);
export const raggedAt = (P) => vec2(torn(P), torn(P.zxy)).toVar();
export function mouthsOf(areas = AREAS) {
  return Object.values(areas).filter((p) => p.opening).map((p) => {
    const o = p.opening, h = p.heading * D2R, c = Math.cos(h), s = Math.sin(h), sh = p.shaft, big = !!sh;
    const local = (P) => { const dx = P.x.sub(p.x), dz = P.z.sub(p.z); return vec3(dx.mul(s).sub(dz.mul(c)), P.y.sub(p.y), dx.mul(c).add(dz.mul(s))); };
    const turn = (d) => vec3(d.x.mul(s).sub(d.z.mul(c)), d.y, d.x.mul(c).add(d.z.mul(s)));
    const arch = (x) => { const t = abs(x).div(o.w / 2), k = max(t.sub(1 - o.arch), 0).div(o.arch); return sqrt(max(float(1).sub(k.mul(k)), 0)).mul(o.h); };
    // behind the face the land lies high over the room, but where two of its tiles meet over it the skirts between them (land.js meshOf) hang down to the lowest ground within 80 m, through roof and floor:
    // from the face's own hole back to the room's end nothing of the land is drawn under `y`, which is over the roof and well under the land there. A bore is short and keeps to its hole
    const flaps = o.bored || o.through ? null : { x: o.w * (big ? 1.42 : 1) / 2 + 2, y: o.h * (big ? 1.36 : 1) + 4, from: -14, to: -o.depth - 8 };
    const hole = (P, ragged = raggedAt(P)) => { const q = local(P); let on = q.y.greaterThan(o.through ? select(q.z.lessThan(-0.8), float(0.25), float(0.62)) : 0.25).and(q.z.lessThan(4)).and(q.z.greaterThan(-14)).and(q.y.lessThan(arch(q.x.div(ragged.y.mul(0.5).add(0.5))).mul(ragged.x)));
      if (sh) on = on.or(length(vec2(q.x.sub(sh.x), q.z.sub(sh.z))).lessThan(sh.r).and(q.y.greaterThan(8))); if (flaps) on = on.or(abs(q.x).lessThan(flaps.x).and(q.y.lessThan(flaps.y)).and(q.z.lessThan(flaps.from)).and(q.z.greaterThan(flaps.to))); return on; };
    // the room's size at a depth t (0 the mouth, 1 the back): a cave opens out behind its mouth, an alcove closes down to its back
    const size = (t) => { const end = t > 0.8 ? Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 1; return o.bored ? [o.w, o.h] : big ? [o.w * (1 + 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.05))) * end, o.h * (1 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * (0.25 + 0.75 * end)] : [o.w * (1 - 0.12 * t * t) * (0.55 + 0.45 * end), o.h * (1 - 0.62 * t * t) * (0.3 + 0.7 * end)]; };
    const inside = (x, z) => { const [lx, lz] = toLocal(p, x, z); if (lz > 0 || lz < -o.depth) return false; return Math.abs(lx) < size(-lz / o.depth)[0] / 2; };
    // how much sun comes in at the mouth or down the shaft: follow the ray to the opening's plane and see whether it passes
    const sun = (P, toSun) => { const q = local(P), d = turn(toSun), t = q.z.negate().div(d.z.max(1e-3)), X = q.x.add(d.x.mul(t)), Y = q.y.add(d.y.mul(t));
      let on = select(d.z.greaterThan(1e-3), smoothstep(-0.8, 0.8, arch(X).sub(Y)), float(0)); on = select(q.z.greaterThan(-0.5), float(1), on);
      if (sh) { const u = float(sh.top - p.y).sub(q.y).div(d.y.max(0.02)), r = length(vec2(q.x.add(d.x.mul(u)).sub(sh.x), q.z.add(d.z.mul(u)).sub(sh.z))); on = max(on, smoothstep(sh.r + 0.8, sh.r - 0.8, r).mul(smoothstep(0.02, 0.06, d.y))); }
      return on; };
    // the sky a point in the room still sees
    const sky = (P) => { const q = local(P); let k = float(1).div(float(1).add(q.z.negate().max(0).div(o.h * 0.55).pow(2))); if (sh) k = max(k, float(0.55).div(float(1).add(length(vec2(q.x.sub(sh.x), q.z.sub(sh.z))).div(sh.r * 1.1).pow(2)))); return k.mul(0.9).add(0.05); };
    const touches = (t) => { const R = o.w / 2 + 30; return p.x + R > t.x0 && p.x - R < t.x0 + t.size && p.z + R > t.z0 && p.z - R < t.z0 + t.size || (sh && (([x, z]) => x + 30 > t.x0 && x - 30 < t.x0 + t.size && z + 30 > t.z0 && z - 30 < t.z0 + t.size)(toWorld(p, sh.x, sh.z))); };
    return { place: p, y: p.y, hole, flaps, size, inside, sun, sky, touches, local, arch: (x) => archAt(o, x) };
  });
}
export function drawRoom({ mouth, mat }) {
  const p = mouth.place, o = p.opening, NR = 40, NF = 14, ND = 44, n = NR + NF, pos = new Float32Array(((n + 1) * (ND + 1) + 1) * 3), ix = [];
  const wob = (a, b, c) => Math.sin(a * 0.21 + b * 0.13) * Math.cos(b * 0.17 - c * 0.11) + 0.5 * Math.sin(a * 0.47 + c * 0.39) * Math.cos(b * 0.41 + a * 0.1);
  for (let j = 0; j <= ND; j++) { const t = Math.pow(j / ND, 1.15), z = -0.8 - t * (o.depth - 0.8), [W, H] = mouth.size(t), one = { w: W, h: H, arch: o.bored ? o.arch : o.arch + (1 - o.arch) * t };
    for (let i = 0; i <= n; i++) { let x, y; if (i <= NR) { const a = i / NR * Math.PI; x = Math.cos(a) * W / 2 * Math.min(1, 1 / Math.max(0.55, Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)) * 0.9))); x = Math.max(-W / 2, Math.min(W / 2, x)); y = archAt(one, x) * (i === 0 || i === NR ? 0 : 1); } else { x = -W / 2 + W * (i - NR) / NF; y = 0; }
      const k = Math.min(1, j / 5, o.through ? (ND - j) / 5 : 1) * (i > NR || i === 0 || i === NR ? 0 : 1), v = wob(x, y, z) * k; pos.set([x * (1 + 0.012 * v), y > 0 ? y + 0.9 * v : 0, z + 0.8 * v], 3 * (j * (n + 1) + i)); }
    // the room's front edge lies just behind the land's own leaning face (tools/hub-land.cjs: z 0 at the sill, -7 at the shelf's top)
    if (!o.through && j < 7) for (let i = 0; i <= n; i++) { const o = 3 * (j * (n + 1) + i) + 2, f = Math.min(1, pos[o - 1] / (p.shelf.top - p.y)); let a = 0, b = 1; for (let k = 0; k < 14; k++) { const m = (a + b) / 2; if (m * m * (3 - 2 * m) < f) a = m; else b = m; } pos[o] -= (7 * a + (pos[o - 1] > 0 ? 0.7 : 0)) * (1 - j / 7); }
    // a bore that goes through is short: it runs evenly from just inside the rock's own face, as tools/land/bridges.cjs cuts it, to its middle, where the other half meets it
    else if (o.through) for (let i = 0; i <= n; i++) { const q = 3 * (j * (n + 1) + i), y = pos[q + 1], lip = 1.1 + (y < 3.5 ? y / 3.5 : 1 + (y - 3.5) / 7.5); pos[q + 2] = -lip - (o.depth - lip) * j / ND; }
    if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); } }
  if (!o.through) { const last = ND * (n + 1), mid = last + n + 1; pos.set([0, mouth.size(1)[1] * 0.4, -o.depth], 3 * mid); for (let i = 0; i < n; i++) ix.push(last + i, last + i + 1, mid); }   // its back wall, or the day comes in behind; a bore that goes through has none
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.name = `desert-room-${p.name}`; const group = new THREE.Group(); group.name = m.name; group.add(m);
  if (p.shaft) { const s = p.shaft, y1 = s.top - p.y + 3, y0 = o.h * 1.12, c = new THREE.CylinderGeometry(s.r + 0.6, s.r + 2.5, y1 - y0, 40, 6, true); c.translate(s.x, (y0 + y1) / 2, s.z); c.index.array.reverse(); const q = c.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); group.add(new THREE.Mesh(c, mat)); }
  group.position.set(p.x, p.y, p.z); group.rotation.y = (90 - p.heading) * D2R; return group;
}
