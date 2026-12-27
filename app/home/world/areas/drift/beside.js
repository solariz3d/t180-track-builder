// app/home/world/areas/drift/beside.js: WHAT STANDS BESIDE THE DRIFT TRACK'S TAR, DRAWN. Where each thing stands: where.js. Started by index.js here.
//   await besideOf(ctx, kit)   ->  { group, footprints, tar, tick(eye), dispose(), stats }    group in the world's metres; tar: the lamps' light for the tar to wear, or null. Past REACH nothing is drawn, so from the hub none of it is
// COPIES as at the race circuit: one shape stood many times by the kit in squares of ground, each square with a near and a far version. A table throws its shade as one flat piece on the land, moved by the sun.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { freeze } from '../../still.js';
import { Mesher } from '../aqueduct/mesh.js';
import { partIn as partOf, paintOf } from '../../props/made.js';
import { SPANS } from '../circuit_pits/made.js';
import { SHAPES } from '../circuit/parts.js';
import { WEAR } from '../circuit/beside.js';
import { lightsOf } from '../circuit/lights.js';
import { Works, dress } from '../circuit_pits/hands.js';
import { WAYS } from '../../outside/drift_line.js';
import { placesOf, TABLE, TOWER, HUTS } from './where.js';
const { Fn, float, vec3, attribute, positionWorld, positionLocal, smoothstep, length, cameraPosition } = TSL;

const REACH = 1800;   // m: past this from every one of its squares nothing is drawn
const KINDS = { block: { tile: 160, far: 200, reach: 1200 }, rail: { tile: 160, far: 200, reach: 1200 }, tyres: { tile: 80, far: 100, reach: 1200 }, mast: { tile: 800, far: 500, reach: 1400 }, table: { tile: 130, far: 170, reach: REACH }, tower: { tile: 400, far: 160, reach: REACH } };   // m, as ../circuit/beside.js
const PAINT = { colour: [0.44, 0.035, 0.028], as: 'painted', rust: 0, wear: 0.3, wearCol: [0.05, 0.05, 0.052], streak: 0.1, relief: 0.3 };
const PANEL = { ...WEAR, glass: { as: 'painted', colour: [0.018, 0.034, 0.075], rust: 0, wear: 0, streak: 0, dust: 0.12, low: [0, 0], relief: 0.05, rough: -0.42, metal: 0.25 }, back: { as: 'painted', colour: [0.13, 0.14, 0.16], rust: 0, wear: 0.05, low: [0, 0], dust: 0.05, streak: 0 }, frame: { as: 'painted', colour: [0.42, 0.43, 0.44], rust: 0, wear: 0.05, low: [0, 0], dust: 0.1, streak: 0 } };

// a table in its own frame: +x along it, its low edge at -z, the ground's middle its zero. Two posts and a beam carry the plate; the plate's pale seams are what makes it read as panels from the road
function table(m, lite) {
  const L = TABLE.long / 2, W = TABLE.wide / 2, y = (z) => TABLE.low + (TABLE.high - TABLE.low) * (z + W) / (2 * W), q = (name, x0, x1, z0, z1, up, flip) => { const c = [[x0, y(z0) + up, z0], [x0, y(z1) + up, z1], [x1, y(z1) + up, z1], [x1, y(z0) + up, z0]]; m.quad(name, ...(flip ? c.reverse() : c)); };
  q('glass', -L, L, -W, W, 0.09, false); q('back', -L, L, -W, W, 0, true);
  if (lite) return;
  for (const s of [-1, 1]) { const z = s * W, h = y(z); m.quad('frame', [-L * s, h, z], [L * s, h, z], [L * s, h + 0.09, z], [-L * s, h + 0.09, z]); }   // its two long edges
  for (let k = 0; k <= 6; k++) { const x = -L + 0.03 + k * (TABLE.long - 0.06) / 6; q('frame', x - 0.03, x + 0.03, -W, W, 0.1, false); } for (const z of [-W + 0.03, 0, W - 0.03]) q('frame', -L, L, z - 0.03, z + 0.03, 0.1, false);
  for (const x of [-4, 4]) m.box('zinc', [x, (y(0) - 1.6) / 2, 0], [0.16, y(0) + 1.6, 0.16], { skip: 'b' }); m.box('zinc', [0, y(0) - 0.08, 0], [TABLE.long - 0.6, 0.12, 0.12]);
}

// the judges' tower is made in Blender with the huts (tools/blender/props_spans/spans.py track()); the code keeps the glass of its room
function built(at) { const w = new Works(); w.at(TOWER.x, at(TOWER.x, TOWER.z), TOWER.z, 0.35, () => w.box('glass', 5.56, 2.46, 5.56, 0, 9.32, 0)); return w; }

export async function besideOf(ctx, kit) {
  const at = ctx.land.at, E = placesOf(at), group = new THREE.Group(), own = [], things = [], stats = { near: { tris: 0, draws: 0 }, far: { tris: 0, draws: 0 }, tables: E.tables.length, left: E.left, shown: 0 }; group.name = 'drift-beside'; await ctx.breathe();
  const Q = { p: WAYS[0].p, y: WAYS[0].y, w: WAYS[0].half.map((h) => 2 * h) }, lights = await lightsOf(ctx, kit, { masts: E.masts, brackets: [], lamps: E.lamps }, { posts: [] }, Q).catch((e) => { console.error(`the drift track's light is left out: ${e && e.stack || e}`); return null; }), S = lights && lights.S;
  if (lights) group.add(lights.group);
  const spot = ({ x, y, z, yaw, rise = 0 }) => { if (![x, y, z, yaw, rise].every(Number.isFinite)) throw new Error('the drift track: something beside it has no finite place'); const c = Math.cos(yaw), s = Math.sin(yaw); return new THREE.Matrix4().set(c, 0, s, x, rise, 1, 0, y, -s, 0, c, z, 0, 0, 0, 1); };
  const stand = async (kind, name, make, places, wear) => { if (!places.length) return; const { tile, far: farAt, reach } = KINDS[kind], part = (lite) => { const m = new Mesher(); make(m, lite); return m.part(kit, `drift-${name}${lite ? '-far' : ''}`); }, near = part(false), far = part(true); own.push(...near.prims.map((p) => p.geometry), ...far.prims.map((p) => p.geometry));
    const root = kit.many(near, places.map(spot), { far, farAt, tile, wear, shadow: S, cast: false }), squares = root.children.length; root.traverse((o) => { o.userData.noShadow = true; }); group.add(root); for (const o of root.children) things.push({ o, x: o.position.x, y: o.position.y, z: o.position.z, r: tile, reach });
    for (const [k, p] of [['near', near], ['far', far]]) { stats[k].tris += p.tris * places.length; stats[k].draws += p.prims.length * squares; } await ctx.breathe(); };
  const made = await kit.load(SPANS.file), baked = async (kind, node, places, colour = null) => { if (!places.length) return; const { tile, far: at, reach } = KINDS[kind], near = partOf(made, node), far = partOf(made, `${node}_far`);
    const root = kit.baked(near, places.map((q) => { const m = spot(q); return { m, paint: paintOf(colour, 2, m) }; }), { sheet: SPANS.sheet, far, at, tile, many: 1, shadow: S, cast: false, name: `drift-${node}` }), squares = root.children.length; root.traverse((o) => { o.userData.noShadow = true; }); group.add(root); for (const o of root.children) things.push({ o, x: o.position.x, y: o.position.y, z: o.position.z, r: tile, reach });
    for (const [k, p] of [['near', near], ['far', far]]) { stats[k].tris += p.prims.reduce((t, q) => t + q.geometry.index.count / 3, 0) * places.length; stats[k].draws += p.prims.length * squares; } await ctx.breathe(); };
  await baked('block', 'wallblock', E.blocks); await stand('rail', 'rail', SHAPES.rail, E.rails, WEAR);
  await baked('tyres', 'tyrepack', E.tyres, PAINT.colour); await baked('tower', 'jtower', [{ ...TOWER, y: at(TOWER.x, TOWER.z), yaw: 0.35 }]); await baked('tower', 'dhut', HUTS.map((q) => ({ ...q, y: at(q.x, q.z), yaw: 0 }))); await stand('mast', 'mast', SHAPES.mast, E.masts, WEAR); await stand('table', 'panels', table, E.tables, PANEL);

  // the shade of the tables: each a sheet of its plate's own corners, sent down the sun's way on to the slope it stands on. Where the rock has the sun already it throws none
  const n = E.tables.length, pos = new Float32Array(12 * n), foot = new Float32Array(12 * n), slopes = new Float32Array(8 * n), ix = []; E.tables.forEach((q, i) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), slope = [q.rise * c + q.lean * s, -q.rise * s + q.lean * c]; [[-1, -1], [-1, 1], [1, 1], [1, -1]].forEach(([a, b], k) => { const u = a * TABLE.long / 2, v = b * TABLE.wide / 2; pos.set([q.x + u * c + v * s, q.y + q.rise * u + (b < 0 ? TABLE.low : TABLE.high), q.z - u * s + v * c], 12 * i + 3 * k); foot.set([q.x, q.y, q.z], 12 * i + 3 * k); slopes.set(slope, 8 * i + 2 * k); }); ix.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3); });
  if (n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aFoot', new THREE.BufferAttribute(foot, 3)); g.setAttribute('aSlope', new THREE.BufferAttribute(slopes, 2)); g.setIndex(ix); g.computeBoundingSphere(); g.boundingSphere.radius += 15;
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), { U } = kit.light, F = attribute('aFoot', 'vec3'), G = attribute('aSlope', 'vec2'); m.name = 'drift-panel-shade'; m.setupEnvironment = () => null;
    m.positionNode = Fn(() => { const p = positionLocal, sun = vec3(U.toSun), high = p.y.sub(F.y).sub(G.dot(p.xz.sub(F.xz))), run = sun.xz.div(sun.y.max(0.12)), k = high.div(float(1).sub(G.dot(run)).max(0.4)), to = p.xz.sub(run.mul(k)); return vec3(to.x, F.y.add(G.dot(to.sub(F.xz))).add(length(p.sub(cameraPosition)).mul(0.0006).add(0.05)), to.y); })();
    m.colorNode = vec3(0.03, 0.025, 0.03); m.opacityNode = Fn(() => ctx.light.sunAt(positionWorld).mul(smoothstep(0.05, 0.3, vec3(U.toSun).y)).mul(0.6).mul(float(1).sub(kit.light.haze(positionWorld))))();
    const o = new THREE.Mesh(g, m); o.name = 'drift-panel-shade'; o.renderOrder = 1; o.userData.noShadow = true; own.push(g, m); group.add(o); const b = g.boundingSphere; things.push({ o, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, reach: 700 }); stats.near.tris += 2 * n; stats.near.draws++; }

  const w = built(at), d = dress(w, kit, null, { name: 'drift-tower' }); own.push(...d.own); d.group.traverse((o) => { o.userData.noShadow = true; }); group.add(d.group); things.push({ o: d.group, x: TOWER.x, y: 10, z: TOWER.z, r: 420, reach: 900 }); stats.near.tris += w.tris; stats.near.draws += w.of.size;
  const mid = [(Math.min(...things.map((t) => t.x)) + Math.max(...things.map((t) => t.x))) / 2, (Math.min(...things.map((t) => t.z)) + Math.max(...things.map((t) => t.z))) / 2], wide = Math.max(...things.map((t) => Math.hypot(t.x - mid[0], t.z - mid[1]) + t.r)); let still = false;
  return { group, stats, tar: lights && lights.tar, footprints: [...E.tables.map(({ x, z }) => ({ x, z, r: 6.5 })), ...E.masts.map(({ x, z }) => ({ x, z, r: 2 })), ...E.tyres.filter((_, i) => i % 3 === 0).map(({ x, z }) => ({ x, z, r: 4 })), { ...TOWER, r: 6 }, ...HUTS.map((q) => ({ ...q, r: 7 }))],
    tick(eye) { if (!still) { freeze(group); still = true; } const on = Math.hypot(eye.x - mid[0], eye.z - mid[1]) - wide < REACH; group.visible = on; stats.shown = 0; if (!on) return; if (lights) lights.tick(eye); for (const t of things) { t.o.visible = Math.hypot(eye.x - t.x, eye.y - t.y, eye.z - t.z) - t.r < t.reach; if (t.o.visible) stats.shown++; } },
    dispose() { group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const q of own) q.dispose(); if (lights) lights.dispose(); } };
}
