// app/home/world/areas/circuit/beside.js: WHAT STANDS BESIDE THE RACE CIRCUIT'S TAR, DRAWN: walls of concrete and of rail, tyres before them where a car would hit, braking boards, marshal posts, beds of
// gravel, and the service road behind the wall. Where each stands: edge.js. What each is: parts.js. Started by index.js here, which is the tar's.
//
//   await besideOf(ctx, kit, Q)   ctx as an area's build() gets it (../index.js), the kit, and the lap as outside/circuit_line.js's layCircuit returns it
//     -> { group, footprints, tick(eye), dispose(), stats, tar }
//        tar          the lamps' light (lights.js) for the tar to wear, or null where the lamps could not be made: then everything here stands unlit and one error says why
//        group        in the world's metres, as the tar is: add it where nothing turns or moves it
//        footprints   edge.js's own, handed on
//        tick(eye)    each frame, with where the eye is ({ x, y, z }): what lies further off than REACH is put away, a square of ground or a sheet at a time; from the hub the whole of it, in one test
//        stats        { tris, draws, near, far, sheets: { tris, draws }, copies, shown }. near and far: every copy in its near version, in its far one. tris and draws: the most there can be, all of it
//                     near. shown: how many squares and sheets the last tick left on
//
// COPIES. A thing is one shape made in code, stood many times by the kit (kit.many) in squares of ground, each square with a near and a far version. A square turns far by its middle, not by its nearest
// copy, so `far` below is how near the full shape must still be seen, plus the square's own reach. The walls stand in squares of 250 m; the tyres, many-sided and close-set, in smaller ones; boards and
// posts, a few dozen in all, in large ones, so they are few draws.
// SHEETS. Gravel and the service road lie on the land as edge.js draped them, in the kit's own gravel, lifted a little and more with the distance, as the tar is: far land is drawn in fewer points.
// NOTHING HERE MOVES, so after its first tick three's walk passes it by (still.js). It throws no shadow of its own: a shadow has a radius, and the lap is twelve kilometres.
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { wornAs } from '../../kit/worn.js';
import { geo } from '../../kit/index.js';
import { freeze } from '../../still.js';
import { Mesher, pace } from '../aqueduct/mesh.js';
import { partIn as partOf, paintOf } from '../../props/made.js';
import { SPANS } from '../circuit_pits/made.js';
import { edgeOf } from './edge.js';
import { SHAPES, BOARDS } from './parts.js';
import { lampsOf, lightsOf } from './lights.js';
const { vec3, vec4, length, positionLocal, modelWorldMatrix, cameraPosition } = TSL;

const REACH = 2600;   // m: the gravel and the service road, which are seen as patches from a rim road; the copies have a shorter reach of their own (KINDS)
// tile: the square's side. far: past this the far version. reach: past this nothing of it is drawn; a rail is a metre high, and from 1600 m that is under a pixel
const KINDS = { block: { tile: 250, far: 330, reach: 1600 }, rail: { tile: 250, far: 330, reach: 1600 }, tyres: { tile: 80, far: 100, reach: 1600 }, board: { tile: 800, far: 700, reach: 1000 }, post: { tile: 800, far: 700, reach: 1400 }, gate: { tile: 800, far: 700, reach: 1400 }, mast: { tile: 800, far: 700, reach: 1600 }, bracket: { tile: 800, far: 700, reach: 1000 } };   // m
const EACH = 400, LIFT = 0.04, RISE = 0.0005;   // m: a sheet is cut into such lengths; it lies so far over the land, and so much more for each metre past 60 from the eye
// the kerbs' own red and cream (laid.js), so the tyres belong to the same place
const RED = [0.44, 0.035, 0.028], CREAM = [0.62, 0.57, 0.46], paint = (colour) => ({ as: 'painted', colour, rust: 0, wear: 0.3, wearCol: [0.05, 0.05, 0.052], streak: 0.1, relief: 0.3 });
export const WEAR = {
  concrete: { low: [0.5, 0.5], streak: 0.35 },
  zinc: { as: 'painted', metal: 0.5, rust: 0.12 },
  rubber: { as: 'painted', colour: [0.028, 0.028, 0.03], rust: 0, wear: 0.12, wearCol: [0.09, 0.085, 0.08], streak: 0, relief: 0.3, rough: 0.3 },
  white: { as: 'painted', colour: [0.62, 0.61, 0.58], rust: 0.04, wear: 0.15 },
  black: { as: 'painted', colour: [0.02, 0.02, 0.021], rust: 0, wear: 0.05, low: [0, 0], dust: 0.1, streak: 0 },
  hut: { as: 'painted', colour: [0.4, 0.44, 0.4], rust: 0.1, wear: 0.3 },
  orange: { as: 'painted', colour: [0.85, 0.24, 0.03], rust: 0, wear: 0.08, low: [0, 0], dust: 0.1, streak: 0.1 },
  red: { as: 'painted', colour: [0.5, 0.03, 0.025], rust: 0, wear: 0.06, low: [0, 0], dust: 0.1, streak: 0 },
  yellow: { as: 'painted', colour: [0.8, 0.52, 0.03], rust: 0, wear: 0.05, low: [0, 0], dust: 0.1, streak: 0 },
  dark: { as: 'painted', colour: [0.03, 0.03, 0.035], rust: 0, wear: 0.1, low: [0, 0] },
};
const GRAVEL = { colour: [0.36, 0.3, 0.24], dust: 0.2, relief: 1 }, ROAD = { colour: [0.4, 0.245, 0.16], dust: 0.2, relief: 0.5 }, TAR = { colour: [0.115, 0.108, 0.10], dust: 0.2, relief: 0.4, rough: 0.1 };   // grey-brown stone, darker and duller than the sand, so a bed reads as stones and not as a slab; beaten earth, a shade darker than the desert
const fail = (why) => { throw new Error(`what stands beside the race circuit: ${why}`); };

// one draped grid in lengths of some EACH metres, each a geometry in the world's metres with the kit's uv (metres on the ground). edge.js lays every sheet the same way round: the triangle
// (r, c), (r, c + 1), (r + 1, c) looks up. One that looks down is refused, not turned over: it would be a sheet laid on the wrong side of the lap
function lengthsOf(THREE, { cols, rows, pos }, who) {
  if (!(cols >= 2 && rows >= 2) || !pos || pos.length !== rows * cols * 3) fail(`${who} is no grid: ${rows} rows of ${cols} want ${rows * cols * 3} numbers, and it has ${pos ? pos.length : 'none'}`);
  for (let i = 0; i < pos.length; i++) if (!Number.isFinite(pos[i])) fail(`${who} has a number that is not finite, its ${i}th`);
  const at = (r, c) => 3 * (r * cols + c), d = (a, b, k) => pos[b + k] - pos[a + k], out = [];
  if (d(at(0, 0), at(0, 1), 2) * d(at(0, 0), at(1, 0), 0) - d(at(0, 0), at(0, 1), 0) * d(at(0, 0), at(1, 0), 2) < 0) fail(`${who} lies face down: its first square looks at the ground`);
  for (let r = 1, from = 0, run = 0; r < rows; r++) {
    run += Math.hypot(d(at(r - 1, 0), at(r, 0), 0), d(at(r - 1, 0), at(r, 0), 2)); if (r < rows - 1 && run < EACH && (r - from + 2) * cols < 65000) continue;
    const n = r - from + 1, p = Float32Array.from(pos.slice(at(from, 0), at(r, 0) + 3 * cols)), uv = new Float32Array(n * cols * 2), ix = []; for (let i = 0; i < n * cols; i++) { uv[2 * i] = p[3 * i]; uv[2 * i + 1] = -p[3 * i + 2]; }
    for (let j = 0; j + 1 < n; j++) for (let i = 0; i + 1 < cols; i++) { const a = j * cols + i, b = a + 1, c = a + cols, e = c + 1; ix.push(a, b, c, b, e, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); out.push(geo(g)); from = r; run = 0; }
  return out;
}

export async function besideOf(ctx, kit, Q) {
  if (!kit) fail('it needs the kit');
  const { THREE } = ctx, rest = pace(ctx.breathe), E = await edgeOf(Q, ctx.land.at, rest), group = new THREE.Group(), own = [], things = [], stats = { tris: 0, draws: 0, near: { tris: 0, draws: 0 }, far: { tris: 0, draws: 0 }, sheets: { tris: 0, draws: 0 }, copies: 0, shown: 0 }; group.name = 'circuit-beside';
  for (const k of ['blocks', 'rails', 'tyres', 'boards', 'posts', 'beds', 'gates', 'aprons']) if (!E || !Array.isArray(E[k])) fail(`edge.js gave no list of ${k}`);
  const odd = E.boards.find((b) => !BOARDS.includes(b.n)); if (odd) fail(`a braking board says ${odd.n}, and there are boards for ${BOARDS.join(', ')} only`);

  // the lamps first: everything after them is dressed in their light
  const L = await lampsOf(Q, E, ctx.land.at, rest).catch((e) => { console.error(`the race circuit's lamps are left out: ${e && e.stack || e}`); return { masts: [], brackets: [], lamps: [] }; }), lights = L.lamps.length ? await lightsOf(ctx, kit, L, E, Q, rest).catch((e) => { console.error(`the race circuit's light is left out: ${e && e.stack || e}`); return null; }) : null, S = lights && lights.S;
  if (lights) { group.add(lights.group); stats.lights = lights.stats; }

  // a place as a matrix: turned by its yaw, and rising along its own x by `rise` while its ends stay upright, as the kit's lists read that word
  const spot = (what) => ({ x, y, z, yaw = 0, rise = 0 }, i) => { if (![x, y, z, yaw, rise].every(Number.isFinite)) fail(`${what} ${i} has no finite place`); const c = Math.cos(yaw), s = Math.sin(yaw); return new THREE.Matrix4().set(c, 0, s, x, rise, 1, 0, y, -s, 0, c, z, 0, 0, 0, 1); };
  const stand = async (kind, name, places, wear, ...more) => { if (!places.length) return;
    const part = (lite) => { const m = new Mesher(); SHAPES[kind](m, lite, ...more); return m.part(kit, `circuit-${name}${lite ? '-far' : ''}`); }, near = part(false), far = part(true), { tile, far: farAt } = KINDS[kind];
    own.push(...near.prims.map((p) => p.geometry), ...far.prims.map((p) => p.geometry));
    const root = kit.many(near, places.map(spot(name)), { far, farAt, tile, wear, shadow: S, cast: false }), squares = root.children.length; root.traverse((o) => { o.userData.noShadow = true; }); group.add(root);
    for (const o of root.children) things.push({ o, x: o.position.x, y: o.position.y, z: o.position.z, r: tile, reach: KINDS[kind].reach });
    stats.copies += places.length; stats.near.tris += near.tris * places.length; stats.near.draws += near.prims.length * squares; stats.far.tris += far.tris * places.length; stats.far.draws += far.prims.length * squares;
    await ctx.breathe(); };
  // the wall and the tyres are made in Blender (tools/blender/props_spans/spans.py track()), in the frames of parts.js, whose own block and tyres say how large they are
  const made = E.blocks.length || E.tyres.length ? await kit.load(SPANS.file) : null, baked = async (kind, node, places, paints) => { if (!places.length) return; const { tile, far: farAt, reach } = KINDS[kind], at = spot(node), near = partOf(made, node), far = partOf(made, `${node}_far`);
    const root = kit.baked(near, places.map((q, i) => { const m = at(q, i); return { m, paint: paintOf(paints ? paints[i % paints.length] : null, 2, m) }; }), { sheet: SPANS.sheet, far, at: farAt, tile, many: 1, shadow: S, cast: false, name: `circuit-${node}` }), squares = root.children.length; root.traverse((o) => { o.userData.noShadow = true; }); group.add(root);
    for (const o of root.children) things.push({ o, x: o.position.x, y: o.position.y, z: o.position.z, r: tile, reach }); const n = (p) => p.prims.reduce((t, q) => t + q.geometry.index.count / 3, 0);
    stats.copies += places.length; for (const [k, p] of [['near', near], ['far', far]]) { stats[k].tris += n(p) * places.length; stats[k].draws += p.prims.length * squares; } await ctx.breathe(); };
  await baked('block', 'wallblock', E.blocks);
  await stand('rail', 'rail', E.rails, WEAR);
  // the packs take turns, red and cream, along the wall they stand before
  await baked('tyres', 'tyrepack', E.tyres, [RED, CREAM]);
  for (const n of BOARDS) await stand('board', `board-${n}`, E.boards.filter((b) => b.n === n), WEAR, n);
  await stand('post', 'marshal-post', E.posts, WEAR);
  await stand('gate', 'gate', E.gates, WEAR);
  await stand('mast', 'lamp-mast', L.masts, WEAR);
  await stand('bracket', 'lamp-bracket', L.brackets, WEAR);

  // the sheets: the kit's surface for the look, in a material of this file's own for the lift
  const lifted = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).sub(60).max(0).mul(RISE).add(LIFT), 0));
  const draped = (name, look, as) => { const m = new THREE.MeshBasicNodeMaterial(); m.name = `circuit-${name}`; m.setupEnvironment = () => null; const base = kit.surface(as, S ? { ...look, shadow: S } : look); m.colorNode = base.colorNode; wornAs(m, base); m.positionNode = lifted; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; own.push(m); return m; };
  const lay = async (name, sheets, look, as = 'gravel') => { if (!sheets.length) return; const material = draped(name, look, as);
    for (const [k, sheet] of sheets.entries()) { for (const g of lengthsOf(THREE, sheet, `${name} ${k}`)) { const o = new THREE.Mesh(g, material), b = g.boundingSphere; o.name = `circuit-${name}-${k}`; o.userData.noShadow = true; own.push(g); group.add(o);
        things.push({ o, x: b.center.x, y: b.center.y, z: b.center.z, r: b.radius, reach: REACH }); stats.sheets.tris += g.index.count / 3; stats.sheets.draws++; } await ctx.breathe(); } };
  await lay('gravel', E.beds, GRAVEL);
  await lay('service-road', [].concat(E.service || []), ROAD);
  await lay('gate-paving', E.aprons, TAR, 'asphalt');
  stats.tris = stats.near.tris + stats.sheets.tris; stats.draws = stats.near.draws + stats.sheets.draws;

  // the ball all of it lies in: one test from far off
  const all = { x: 0, y: 0, z: 0, r: 0 }, span = (k) => { let a = Infinity, b = -Infinity; for (const t of things) { a = Math.min(a, t[k]); b = Math.max(b, t[k]); } return (a + b) / 2; };
  if (things.length) { all.x = span('x'); all.y = span('y'); all.z = span('z'); for (const t of things) all.r = Math.max(all.r, Math.hypot(t.x - all.x, t.y - all.y, t.z - all.z) + t.r); }
  let still = false;
  return { group, footprints: E.footprints || [], stats, tar: lights && lights.tar,
    tick(eye) { if (!things.length) return; if (!still) { freeze(group); still = true; }
      if (Math.hypot(eye.x - all.x, eye.y - all.y, eye.z - all.z) - all.r > REACH) { if (group.visible) { group.visible = false; stats.shown = 0; } return; }
      group.visible = true; if (lights) lights.tick(eye); let n = 0; for (const t of things) { const on = Math.hypot(eye.x - t.x, eye.y - t.y, eye.z - t.z) - t.r < t.reach; if (t.o.visible !== on) t.o.visible = on; if (on) n++; } stats.shown = n; },
    dispose() { group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); for (const q of own) q.dispose(); if (lights) lights.dispose(); } };
}
