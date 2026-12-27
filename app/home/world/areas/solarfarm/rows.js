// app/home/world/areas/solarfarm/rows.js: THE TRACKER ROWS. Every table stands in exactly one of six versions, picked again as the eye moves: whole (each module's frame,
// boxes, leads and rail), plain (one plate, its tube and piles), slab and piles, slab, or the sheet that glass.js draws for rows seen from high up and far. Where the whole
// farm is far off (far.js) the slab gives way to one with nothing in it but what shows: its glass, its back and one long edge, eight triangles.
//
//   await makeRows({ ctx, stuff, shapes, lamps, covers }) -> { group, tick(camera, far), dispose, stats, tableOf(o), mats }
//     shapes   tracker.glb's parts; lamps: the light of the lamps at the gate at a point (kit/shadow.js lampsOn), or nothing
//     covers   [{ x, z, r, sun(P) }]: what else throws a shade over the rows, where (own metres), and the sun it leaves a point
//   tableOf(o)   the canopy and the rows by the road use it too: { glass, metal } geometries of one tracker. mats: what they wear
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { pace } from '../aqueduct/mesh.js';
import { TABLES, TABLE, MODULE, A, WAYS, LANES } from './layout.js';
import { KIND, LIFT, STATE } from './glass.js';

const WHOLE = 58, PLAIN = 230, PILES = 700;   // m from the eye to a table's nearest point

export async function makeRows({ ctx, stuff, shapes, lamps = null, covers = [] }) {
  const { THREE } = ctx, group = new THREE.Group(), geos = [], rest = pace(ctx.breathe); group.name = 'tracker-rows';

  // ---- shapes made ready: aPart written, moved into place ----
  const M = new THREE.Matrix4(), fit = (g, turns, kind, m) => { const c = g.clone(); if (m) c.applyMatrix4(m); const n = c.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[2 * i] = turns; a[2 * i + 1] = kind; } c.setAttribute('aPart', new THREE.BufferAttribute(a, 2)); if (!c.index) c.setIndex([...Array(n).keys()]);
    if (!c.attributes.color) c.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(n * 4).fill(255), 4, true)); if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); return c; };
  const kindOf = (name, s) => (s === 'asphalt' ? KIND.black : s === 'painted' ? (name === 'module' ? KIND.aluminium : KIND.painted) : KIND.galvanised);
  const put = (out, name, turns, x, y = 0, turn = 0) => { for (const p of shapes[name].prims) out.push(fit(p.geometry, turns, kindOf(name, p.surface), M.makeRotationY(turn).setPosition(x, y, 0))); };
  const box = (w, h, d, x, y, z, turns, kind) => fit(new THREE.BoxGeometry(w, h, d), turns, kind, M.makeTranslation(x, y, z));
  // a round tube along the row with points along it
  const pipe = (r, x0, x1, sides, turns = 1) => fit(new THREE.CylinderGeometry(r, r, x1 - x0, sides, 1, true).rotateZ(-Math.PI / 2), turns, KIND.galvanised, M.makeTranslation((x0 + x1) / 2, 0, 0));
  const merge = (list) => { const g = mergeGeometries(list); if (!g) throw new Error('solarfarm: a table did not merge'); list.forEach((x) => x.dispose()); geos.push(g); return g; };
  // a level plate; up 1 looks up. uv: metres along the half table and up the module
  const plate = (x0, x1, z0, z1, y, up, id, kind) => { const g = new THREE.BufferGeometry(), c = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; g.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([x, z]) => [x, y, z]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.flatMap(() => [0, up, 0]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(c.flatMap(([x, z]) => [x - x0, z - z0]), 2)); g.setIndex(up > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); return fit(g, 1, kind === undefined ? id : kind); };

  // o: { n modules, gap, high: modules across (1 or 2), detail 2, 1 or 0, or -1 for the one from afar, posts: [x along the row], foot: metres from the axis down, tube: its radius }
  const tableOf = async ({ n = TABLE.n, gap = TABLE.gap, high = 1, detail, posts, foot, tube = 0.062, sides = KIND.aluminium, box: cable = false }) => {
    const glass = [], metal = [], half = n / 2 * MODULE.step, T = MODULE.t, wide = high * MODULE.l + (high - 1) * 0.06; let id = 0;
    // from afar the glass keeps its two halves, since each has a film of dust of its own; the back is one plate, and of the edges the west one stays, where the hub is
    if (detail < 0) for (const s of [-1, 1]) for (let r = 0; r < high; r++) { const l = half + gap / 2 - 0.006, x0 = s < 0 ? -gap / 2 - half : gap / 2, z0 = -wide / 2 + r * (MODULE.l + 0.06), z1 = z0 + MODULE.l; glass.push(plate(x0 + 0.006, x0 + half - 0.006, z0, z1, LIFT, 1, id++)); if (s > 0) continue;
      metal.push(plate(-l, l, z0, z1, LIFT - T, -1, 0, KIND.back)); const b = new THREE.BoxGeometry(2 * l, T, MODULE.l); b.setIndex([...b.index.array].slice(24, 30)); metal.push(fit(b, 1, sides, M.makeTranslation(0, LIFT - T / 2 - 0.0005, (z0 + z1) / 2))); } else
    for (const s of [-1, 1]) for (let r = 0; r < high; r++) { await rest(); const x0 = s < 0 ? -gap / 2 - half : gap / 2, z0 = -wide / 2 + r * (MODULE.l + 0.06), z1 = z0 + MODULE.l; glass.push(plate(x0 + 0.006, x0 + half - 0.006, z0, z1, LIFT - (detail === 2 ? 0.006 : 0), 1, id++));   // (between its frame and the cells' back, clear of both: at two millimetres the two showed by turns)
      metal.push(plate(x0 + 0.006, x0 + half - 0.006, z0, z1, LIFT - (detail === 2 ? 0.0145 : T), -1, 0, KIND.back));
      if (detail === 2) for (let i = 0; i < n / 2; i++) { if (i % 4 === 3) await rest(); for (const p of shapes.module.prims) metal.push(fit(p.geometry, 1, kindOf('module', p.surface), M.makeTranslation(x0 + (i + 0.5) * MODULE.step, 0, (z0 + z1) / 2))); }
      else { const b = new THREE.BoxGeometry(half - 0.012, T, MODULE.l), ix = [...b.index.array]; b.setIndex([...ix.slice(0, 12), ...ix.slice(24)]); metal.push(fit(b, 1, sides, M.makeTranslation(x0 + half / 2, LIFT - T / 2 - 0.0005, (z0 + z1) / 2))); } }   // the plate's four sides; its top and bottom are drawn above
    const L = half + gap / 2;
    if (detail > 0) metal.push(pipe(tube, -L - 0.12, L + 0.12, detail === 2 ? 16 : 6));
    for (const x of posts) { if (detail === 2 && tube < 0.1) { if (x === 0) put(metal, 'drive', 0, 0); else put(metal, 'post', 0, x); } else { const g = new THREE.BoxGeometry(tube < 0.1 ? 0.09 : 0.2, foot, tube < 0.1 ? 0.15 : 0.3), ix = [...g.index.array]; g.setIndex([...ix.slice(0, 12), ...ix.slice(24)]); metal.push(fit(g, 0, KIND.galvanised, M.makeTranslation(x, -foot / 2 - (detail ? 0.1 : 0.2), 0))); } }
    if (cable) { const x = posts[posts.length - 1]; if (detail === 2) put(metal, 'box', 0, x); else metal.push(box(0.6, 0.6, 0.2, x, -0.58, 0.2, 0, KIND.painted)); }   // the cable box on the last pile
    await rest(); const g = merge(glass); await rest(); return { glass: g, metal: merge(metal), half: L };
  };
  // the piles, the drive's in the middle
  const span = TABLE.length - 1.8, posts = Array.from({ length: TABLE.posts }, (_, i) => (i / (TABLE.posts - 1) - 0.5) * span);
  const table = { chord: TABLE.chord, pitch: TABLE.pitch, axis: TABLE.axis, long: TABLE.length, full: TABLE.n * MODULE.w / TABLE.length, lamps };
  await rest(); const whole = await tableOf({ detail: 2, posts, foot: 2, box: true }); await rest(); const plain = await tableOf({ detail: 1, posts, foot: 1.6, box: true }), slab = await tableOf({ detail: 0, posts: [], foot: 1, sides: KIND.edge }), piles = await tableOf({ detail: 0, posts, foot: 1.4, sides: KIND.edge }), afar = await tableOf({ detail: -1, posts: [], foot: 1, sides: KIND.edge });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); geos.push(flat);
  // under a table close by: straw, and grey-green where it drips, in clumps along the two edges; a few in the aisle
  await rest(); const weeds = merge(await weedsOf(THREE, fit, rest));

  // ---- how dusty a table is. The ways throw it up; the water truck does one block after another, so each has the dust of its own weeks, and in some a run of rows has just
  // been washed ----
  const draw = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const dirtOf = (t) => { const pair = Math.sign(t.col) * Math.ceil(Math.abs(t.col) / 2), lane = LANES.filter((l) => l > t.k).length, age = draw(pair, lane), first = LANES[lane] + 4 + Math.floor(draw(pair, lane + 20) * 14), washed = draw(pair + 9, lane) < 0.4 && t.k >= first && t.k < first + 5 + Math.floor(age * 8);
    if (washed || t.state === 1) return 0.02; const lies = 0.04 + age * age * 0.72 + draw(t.k, t.col) * 0.07; let d = 99; for (const w of WAYS) { const [[ax, az], [bx, bz]] = w.p, l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l; for (const e of [-26, 0, 26]) { const x = t.x + e * A[0] - ax, z = t.z + e * A[1] - az, s = x * tx + z * tz; if (s < 0 || s > l) continue; d = Math.min(d, Math.abs(x * tz - z * tx)); } } return Math.min(0.96, Math.exp(-Math.max(0, d - 6) / 11) * 0.12 + lies); }, dirt = []; for (const t of TABLES) { if (!(dirt.length & 63)) await rest(); dirt.push(dirtOf(t)); }
  const N = TABLES.length, mats = { glass: stuff.glass(table), metal: stuff.metal(table), shade: stuff.shade(table), sheet: stuff.sheet(table), weeds: weedStuff(ctx, stuff, table, covers) };
  const level = (name, parts, order = 0) => { const data = new Float32Array(N * 4), at = new THREE.InstancedBufferAttribute(data, 4);   // not marked as changing (DynamicDrawUsage): three would send all of it every frame. send() says when it changed, and how much of it
    const meshes = parts.map(([g, m]) => { const i = new THREE.InstancedBufferGeometry(); i.setIndex(g.index); for (const k in g.attributes) i.setAttribute(k, g.attributes[k]); i.setAttribute('aTab', at); i.instanceCount = 1; geos.push(i); const o = new THREE.Mesh(i, m); o.frustumCulled = false; o.name = `tracker-${name}`; o.renderOrder = order; group.add(o); return o; });
    return { name, data, at, meshes, n: 0, tris: parts.reduce((s, [g]) => s + g.index.count / 3, 0), sum: -1 }; };
  const levels = [level('whole', [[whole.glass, mats.glass], [whole.metal, mats.metal]]), level('plain', [[plain.glass, mats.glass], [plain.metal, mats.metal]]), level('piles', [[piles.glass, mats.glass], [piles.metal, mats.metal]]), level('slab', [[slab.glass, mats.glass], [slab.metal, mats.metal]]), level('sheet', [[flat, mats.sheet]], 1.2), level('far', [[afar.glass, mats.glass], [afar.metal, mats.metal]])];
  // the shade of the rows by the canopies knows the canopies' own; the rest of the field does not pay for asking
  const near = covers.map((c) => stuff.shade(table, [c.sun])), under = [mats.shade, ...near].map((m) => level('shade', [[flat, m]], 1)), underOf = (t) => 1 + covers.findIndex((c) => Math.hypot(Math.max(0, Math.abs(t.x - c.x) - TABLE.length / 2 - 24), t.z - c.z) < c.r), grass = level('weeds', [[weeds, mats.weeds]]);
  const write = (l, i) => { const t = TABLES[i], o = 4 * l.n++; l.data[o] = t.x; l.data[o + 1] = TABLE.axis; l.data[o + 2] = t.z; l.data[o + 3] = i + dirt[i] + STATE * t.state; };
  const send = (l) => { for (const m of l.meshes) { m.geometry.instanceCount = l.n; m.visible = l.n > 0; } if (l.n) { l.at.clearUpdateRanges(); l.at.addUpdateRange(0, l.n * 4); l.at.needsUpdate = true; } };
  for (const l of [...levels, grass]) { write(l, 0); l.at.needsUpdate = true; } TABLES.forEach((t, i) => write(under[underOf(t)], i)); under.forEach(send);

  // ---- which version each table wears now. Only when the eye has moved a step or turned; what lies behind it is left out of the two dear ones ----
  const eye = new THREE.Vector3(), was = new THREE.Vector3(1e9, 0, 0), look = new THREE.Vector3(), lookWas = new THREE.Vector3(), ball = new THREE.Sphere(new THREE.Vector3(), 0), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), half = TABLE.length / 2; let fovWas = 0, farWas = false;
  // camera: the eye the versions are chosen by; seen: the one that draws, for what lies outside its picture (areas/index.js)
  const from = new THREE.Vector3();
  const tick = (camera, far = false, seen = camera) => {
    group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)); group.worldToLocal(from.setFromMatrixPosition(seen.matrixWorld)); seen.getWorldDirection(look); const d2 = from.distanceToSquared(was), step = Math.max(1.5, Math.hypot(Math.max(0, Math.abs(eye.x) - 800), Math.max(0, Math.abs(eye.z) - 600)) * 0.02);
    if (far === farWas && d2 < step * step && (far || look.dot(lookWas) > 0.9995) && Math.abs(camera.fov - fovWas) < 0.5) return; farWas = far; was.copy(from); lookWas.copy(look); fovWas = camera.fov;
    fr.setFromProjectionMatrix(pv.multiplyMatrices(seen.projectionMatrix, seen.matrixWorldInverse).multiply(group.matrixWorld), seen.coordinateSystem, seen.reversedDepth === true);
    for (const l of levels) l.n = 0; grass.n = 0; const K = 1000 / (2 * Math.tan(camera.fov * Math.PI / 360)), up = eye.y - TABLE.axis;
    for (let i = 0; i < N; i++) { const t = TABLES[i], dx = eye.x - t.x, dz = eye.z - t.z, u = dx * A[0] + dz * A[1], v = dz * A[0] - dx * A[1], du = Math.max(0, Math.abs(u) - half), flatD = Math.hypot(du, v), d = Math.hypot(flatD, up);
      if (!far && d < PLAIN) { ball.center.set(t.x, TABLE.axis, t.z); ball.radius = half + 8; if (!fr.intersectsSphere(ball)) continue; }
      if (!far && d < 90) write(grass, i);
      if (!far && d < WHOLE) { write(levels[0], i); continue; }
      if (up > 0.09 * d) { const c = Math.hypot(u, v), px = TABLE.pitch * K / d * Math.hypot(u / c, up / d * v / c); if (px < 5) { write(levels[4], i); continue; } }
      write(levels[far ? 5 : d < PLAIN ? 1 : d < PILES ? 2 : 3], i); }
    levels.forEach(send); send(grass); };
  const stats = () => ({ tables: N, modules: N * TABLE.n, now: Object.fromEntries(levels.map((l) => [l.name, l.n])), tris: Math.round(levels.reduce((s, l) => s + l.n * l.tris, 0) + N * 2 + grass.n * grass.tris), each: Object.fromEntries(levels.map((l) => [l.name, l.tris])) });
  return { group, tick, stats, tableOf, mats, dispose: () => { geos.forEach((g) => g.dispose()); } };
}

// ---- the strip that drinks what drips: fine blades in clumps along both edges with bare ground between, a few in the aisle, one set for every table, its half hidden by
// the table's number ----
async function weedsOf(THREE, fit, rest) {
  let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, out = [];
  const spots = Array.from({ length: 17 }, () => (R() - 0.5) * (TABLE.length - 3));
  for (let i = 0; i < 170; i++) { if (!(i & 7)) await rest(); const edge = R() < 0.85, x = edge ? spots[Math.floor(R() * spots.length)] + (R() + R() + R() - 1.5) * 1.1 : (R() - 0.5) * (TABLE.length - 1), z = edge ? (R() < 0.6 ? 1 : -1) * (TABLE.chord / 2 + (R() - 0.35) * 0.45) : 1.5 + R() * 1.6, tall = (edge ? 0.07 : 0.05) + R() * R() * 0.24, n = 8 + Math.floor(R() * 5), pos = [], nor = [], up = [];
    for (let k = 0; k < n; k++) { const a = R() * 6.283, r = 0.03 + R() * 0.05, lean = 0.4 + R() * 0.9, h = tall * (0.6 + R() * 0.5), w = 0.003 + R() * 0.004, cx = Math.cos(a), cz = Math.sin(a), bx = x + cx * r, bz = z + cz * r;
      const P = [[bx - cz * w, 0, bz + cx * w], [bx + cz * w, 0, bz - cx * w], [bx + cx * lean * h, h, bz + cz * lean * h]]; for (const p of P) { pos.push(p[0], p[1] - TABLE.axis, p[2]); nor.push(cx * 0.4, 0.9, cz * 0.4); up.push(p[1] ? 1 : 0, i); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(up, 2)); out.push(fit(g, 0, edge ? 1 : 0)); }
  return out;
}
function weedStuff(ctx, stuff, table, covers) {
  const { THREE, TSL } = ctx, { Fn, float, vec3, attribute, uv, varying, positionGeometry, positionWorld, hash, floor, mix, step } = TSL, m = stuff.basic('weeds', { side: THREE.DoubleSide }), tab = attribute('aTab', 'vec4'), part = attribute('aPart', 'vec2');
  const base = stuff.placeStill(), on = step(0.42, hash(floor(tab.w.abs()).mul(97).add(uv().y))), t = varying(hash(floor(tab.w.abs()).mul(31).add(uv().y.mul(3))));
  m.positionNode = Fn(() => { const p = positionGeometry, up = p.y.add(TABLE.axis).mul(on).mul(hash(floor(tab.w.abs()).add(uv().y.mul(5))).mul(0.9).add(0.5)); return base(p.x, up, p.z); })();
  const green = varying(part.y), h = varying(uv().x);
  // the sun a blade gets past the rows and the canopies; its lowest hand's width stands under the sheets that shade the ground, and they shade it too
  m.colorNode = Fn(() => { const P = positionWorld, tall = P.y.sub(ctx.place.y), sun = mix(float(1), covers.reduce((v, c) => v.mul(c.sun(P)), stuff.sunBy(table, P, tall)).mul(0.85).add(0.15), TSL.smoothstep(0.05, 0.075, tall)), alb = mix(mix(vec3(0.42, 0.34, 0.18), vec3(0.50, 0.40, 0.22), t), mix(vec3(0.36, 0.35, 0.22), vec3(0.52, 0.45, 0.27), t), green).mul(h.mul(0.45).add(0.65)); return ctx.light.fog(ctx.light.lit(alb, vec3(0, 1, 0), P, ctx.light.shadeOf(P).mul(TSL.vec2(sun, 1))), P); })();
  return m;
}
