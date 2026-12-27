// app/home/world/hub/garden_wild.js: THE DESERT'S OWN PLANTS AND STONES, drawn: creosote, bursage and dry grass in stands with bare ground between, a few
// Joshua trees, stones in drifts and the fallen blocks at the walls' feet. Their places and shapes are garden_wild_grow.js's.
//
//   wildPlants({ seed, keep, list, stands, land, yAt, light, basic, group, tiles, geos, owned, stones })
//     stones    what openStones() gave, or nothing: then every stone is one made here
//     list      outside/scatter.js's lists      stands(x, z)  may something grow here      land.normalAt, yAt(x, z)  the ground
//     light     { U, lit(albedo, normal, P), fog(colour, P), shadeOf(P), skin(P, normal, cover) }, the desert's own            basic()  a node material without an environment
//     group     takes every mesh; tiles takes the far tiles ({ im, idx }), which the desert culls and clears under what is built; geos and owned take what to dispose
//
//   -> { look(camera), counts, ... }   look: before a camera draws the scene, which patches have anything to show it
//
//   openStones()   the stones' masters as made in Blender (assets/stones/), or null where there are none
//
// THE STONES ARE COPIES OF A FEW MASTERS, each good to see on four of its sides, and outside/rocks.js says which master lies which way where, so that none looks like
// its neighbours. A master has three versions: the stone, a lighter one for a small stone, and a far one. One list to a master holds every far copy of it in the
// world, however it lies: a way to lie is a turn in the copy's own matrix and costs no draw.
// NEAR AND FAR. Every plant and stone stands in the far tiles. A STONE there is its master's far version, a small one a plain chip; within NEAR metres of the eye it
// folds away and a full one stands in its place, out of one mesh to a master that is filled again as the eye moves, and over the last BLEND metres it
// comes in over the far one, which goes after. A PLANT is one shape at
// every distance, every triangle of it a leaf that the kit's one rule thins (kit/green.js, kit/thin.js): all of them to 160 m, then fewer and larger. Its far tile
// draws the same shape with only as many leaves as the rule leaves at GREEN metres, and past GREEN the rule shows no others, so where the tile takes over from the
// plant's own mesh the two are the same picture and nothing fades or steps. The near ones also throw shade on the sand, a small plant's fading out toward GREEN, the
// large ones as far as SHADE. Pebbles are drawn near only.
// WHAT THE CARD IS HANDED. A plant the camera cannot see still costs its corners, so the near lists hold what lies ahead of the eye first, square by square (needOf), and each
// camera draws a list only as far as it can see round (sideOf): right for any camera at any time, and shortest for one that looks the way the list was gathered. A far tile
// draws the leaves of the nearest plant it really draws, and no more. FROM OUTSIDE THE HUB a camera sees most tiles at once, and each is a draw: there a shape's tiles of one ring are
// drawn as one list instead, the same plants with the same leaves. Which of the two is asked for each camera (WORTH).
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { rng, tilesOf } from '../outside/scatter.js';
import { rocksOf, laysOf, SMALL } from '../outside/rocks.js';
import { matrixOf } from '../kit/list.js';
import { grainOf } from '../kit/surface.js';
import { leafed, plantsOf, thinLeaves, blownLeaves, leavesAt, FULL } from '../kit/green.js';
import { blows } from '../kit/wind.js';
import { sites, atlas, scrubShape, joshuaShape, rockShape } from './garden_wild_grow.js';
const { Fn, float, vec2, vec3, uv, texture, attribute, positionWorld, positionLocal, positionGeometry, cameraPosition, normalWorld, normalLocal, normalWorldGeometry, transformNormal, referenceAttribute, normalize, dot, abs, length, smoothstep, mix, pow, select } = TSL;

export const NEAR = 175, BLEND = 22, STEP = 12, CELL = 48, SHADE = 480;   // m: the full plants' reach; how long the change takes; how far the eye goes before they are gathered again; the side of the squares they are looked up by; how far off a large one still has its shade, without which it would float
export const GREEN = 300;   // m: how far a plant has a mesh of its own with every leaf to hand; past it its far tile draws what the rule leaves of it
export const RINGS = 500;   // m from the hub: where the far tiles of plants are cut into an inner and an outer ring
export const WORTH = 2500;   // triangles a camera may be handed more for each draw that a ring's one list saves it. From the hub the tiles are the cheaper, from out on the land the lists
export const TURNED = 0.35, RESTED = 200;   // rad, ms: a camera that has turned this far from the way the near lists were gathered, and then held still this long, has them gathered again
export const SANDSTONE = { size: 2.5, mean: [0.1946, 0.0869, 0.0379] };   // its row in assets/kit/surfaces.json
export const MASTERS = 5;   // how many master stones the desert is dealt from at the least: stones made here fill up to it
// WHICH MASTERS ARE DRAWN. Of the stones in assets/stones/ only the scanned ones, SCANS. A stone of rocks.js's SMALL metres and over is one of the GREAT ones alone:
// they read as boulders on each of their sides at any size. A small stone may be any of the scans
export const SCANS = ['R1', 'R2', 'R3', 'R4', 'R5'], GREAT = ['R2', 'R3'];
export const SKIRT = 0.45;   // m: how high the sand gathers at a stone's foot, at most
export const HEAP = 0.6, LIE = 0.85;   // HEAP: the share of that height that is sand heaped to the stone, lit as the ground is. LIE: the share of a stone's box that its shade is as long and as wide as

// THE STONES' MASTERS FROM BLENDER: lays.json says how each can lie, and <id>.glb holds the stone, its lighter <id>_mid and its far <id>_far. Only their shapes are
// used: the skin is the desert's own, so they match the walls they fell from. Where the folder is not there the answer is null and every stone is one made here
export async function openStones(base = new URL('../assets/stones/', import.meta.url)) {
  const res = await fetch(new URL('lays.json', base)); if (res.status === 404) return null; if (!res.ok) throw new Error(`the desert's stones: lays.json answered ${res.status}`);
  const lays = await res.json(), ids = SCANS.filter((id) => lays[id]); if (!ids.length) return null;
  const { readShapes } = await import('../kit/place.js'), out = { lays: {}, shapes: {} };
  await Promise.all(ids.map(async (id) => { const r = await fetch(new URL(`${id}.glb`, base)); if (!r.ok) throw new Error(`the desert's stones: ${id}.glb answered ${r.status}`);
    const parts = await readShapes(await r.arrayBuffer(), `${id}.glb`), take = (n) => { if (!parts[n]) throw new Error(`the desert's stones: ${id}.glb holds no ${n}`); const g = parts[n].prims[0].geometry; g.deleteAttribute('uv'); g.deleteAttribute('color'); return g; };
    out.shapes[id] = { near: take(id), mid: take(`${id}_mid`), far: take(`${id}_far`) }; }));
  for (const id of ids) out.lays[id] = lays[id];   // in SCANS' order, whichever .glb came first
  return out;
}
// a stone made here, for a place no master from Blender fills: today's split block, drawn out to a slab, a block, a long one, and centred on its box. Its three
// versions come from one seed, so they are one stone. It lies as made, on its back, on its side or on its face
const OWN = [[1.7, 0.72, 1.25], [1.15, 1.0, 0.95], [2.2, 0.6, 1.1], [1.35, 0.85, 1.6], [1.0, 1.15, 1.3]], HALF = Math.SQRT1_2, TURNS = [[0, 0, 0, 1], [HALF, 0, 0, HALF], [0, 0, HALF, HALF], [-HALF, 0, 0, HALF]];
function ownStone(seed, s) {
  const [a, b, c] = OWN[s % OWN.length], make = (detail) => { const g = rockShape(rng(seed + 410 + s), detail); g.scale(a, b, c); g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-m.x, -m.y, -m.z); g.computeVertexNormals(); return g; }, near = make(9);
  return { id: `own${s}`, near, mid: make(3), far: make(2), lays: laysOf(near.attributes.position.array, TURNS) };
}

// how far to each side of straight ahead a camera sees over the ground, rad: PI when it sees straight up or down, or is no perspective camera. A camera's corners bound it, whichever way it is tipped
export function sideOf(camera) {
  if (!camera || !camera.isPerspectiveCamera) return Math.PI;
  const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements, tx = (1 + Math.abs(p[8])) / p[0], ty = (1 + Math.abs(p[9])) / p[5], up = Math.abs(m[9]);   // m: right 0-2, up 4-6, back 8-10
  if (Math.abs(m[1]) <= up * tx && Math.abs(m[5]) <= up * ty) return Math.PI;
  const fx = -m[8], fz = -m[10]; let most = 0;
  for (const a of [-tx, tx]) for (const b of [-ty, ty]) { const x = fx + a * m[0] + b * m[4], z = fz + a * m[2] + b * m[6]; most = Math.max(most, Math.abs(Math.atan2(fx * z - fz * x, fx * x + fz * z))); }
  return most;
}
export const aheadOf = (camera) => Math.atan2(-camera.matrixWorld.elements[10], -camera.matrixWorld.elements[8]);
export const between = (a, b) => { const d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; };
// the least a camera must see to that side for anything of a square to be in its picture: the square's middle stands at (dx, dz) from where the list was gathered, and
// the eye may since have gone STEP from there. ROUND: half the square's diagonal, that step, and the reach of the widest plant
const ROUND = CELL * Math.SQRT1_2 + STEP + 6;
export const needOf = (dx, dz, ahead) => { const d = Math.hypot(dx, dz); return d <= ROUND ? 0 : Math.max(0, between(Math.atan2(dz, dx), ahead) - Math.asin(ROUND / d)); };

export function wildPlants({ seed = 51, keep = 90, list, stands, land, yAt, light, basic, group, tiles, geos, owned, stones = null }) {
  const { U, lit, fog, shadeOf, skin } = light, C = (k) => vec3(U[k]), toSun = vec3(U.toSun), at = sites({ seed, list, keep, stands }), R = rng(seed + 402);
  const cut = atlas(), pic = new THREE.DataTexture(cut.data, cut.size, cut.size, THREE.RGBAFormat, THREE.UnsignedByteType); pic.mipmaps = cut.mips; pic.generateMipmaps = false; pic.magFilter = THREE.LinearFilter; pic.minFilter = THREE.LinearMipmapLinearFilter; pic.anisotropy = 4; pic.needsUpdate = true; owned.push(pic);
  const grain = grainOf({ base: new URL('../assets/kit/', import.meta.url), table: { sandstone: SANDSTONE }, name: 'sandstone' }); owned.push(grain); grain.ready.catch((e) => console.error(`the desert's stones keep a plain colour: ${e.message}`));

  // aSeat: where the plant stands, and its own tone. What it is asked: how far off, from the eye that draws
  const seat = attribute('aSeat', 'vec4'), off = length(seat.xyz.sub(cameraPosition)), both = NEAR - BLEND * 0.6, nearK = smoothstep(NEAR, both, off), farK = smoothstep(NEAR - BLEND, both, off);
  // The full stone comes in while the far one still stands whole, and only then does the far one go (both: where the two are whole). A share of a point is kept in its four samples, and two
  // shapes with half a point each are given the same half: faded one against the other, every stone turned half to glass on the way, a quarter at a time
  const dress = (m, near) => { m.alphaToCoverage = true; if (!near) m.positionNode = Fn(() => select(off.lessThan(NEAR - BLEND), vec3(0, -1e5, 0), positionLocal))(); return near ? nearK : farK; };
  // a plant: thinned by the rule in both; inside GREEN the tile's one folds away, outside it the plant's own does. Never both, never neither, and no fade
  // One shader for every tile (not for the near ones, see below). three counts the names of a shape's attributes, not its buffers, and a leafed shape has more than the seven it allows: it then writes
  // the count of each mesh's matrices into a shader of that mesh's own, some 120 of them, built and compiled one by one. So the matrices are taken here, as three
  // itself takes them for a shape with fewer names, each mesh's own list read as an attribute. A leafed shape with them is four buffers and fifteen attributes
  // The near ones are left to three: a dozen meshes, whose lists are sent anew every few metres the eye moves. Taken this way too, frames of 50 to 80 ms came back
  // each time one flew low past a place; why the card minds is not known, only that it does
  const stood = (m) => { const rest = m.setupPosition; m.setupPosition = (builder) => { const M = referenceAttribute('instanceMatrix', 'mat4'); positionLocal.assign(M.mul(positionLocal).xyz); normalLocal.assign(transformNormal(normalLocal, M)); return rest.call(m, { object: {}, geometry: builder.geometry }); }; };
  const grown = (m, near) => { if (!near) stood(m); m.alphaToCoverage = true; m.positionNode = Fn(() => select(near ? off.greaterThanEqual(GREEN) : off.lessThan(GREEN), vec3(0, -1e5, 0), near ? blownLeaves(1, { far: GREEN * 0.9 }) : thinLeaves()))(); return float(1); };   // (the near ones go with the wind, and have come to rest before their tile takes over)

  // ---- leaf, twig and blade: cut from the picture, lit as one round bush, darker inside, warm where the sun comes through ----
  const leafMat = (near) => { const m = basic(), k = grown(m, near), q = uv(), solid = q.x.lessThan(0); m.side = THREE.DoubleSide; m.name = near ? 'wild-green-near' : 'wild-green-far';
    const t4 = texture(pic, q.max(0)); m.opacityNode = Fn(() => select(solid, float(1), t4.a).mul(k))();
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorldGeometry), t = seat.w, B = attribute('aBark', 'vec4'), L = attribute('aLeaf', 'vec3');
      const aged = mix(mix(vec3(0.84, 0.86, 0.72), vec3(1.14, 1.0, 0.86), smoothstep(0, 0.7, t)), vec3(1.75, 1.38, 1.02), smoothstep(0.72, 0.95, t).mul(select(solid.or(q.x.greaterThan(0.5).and(q.y.greaterThan(0.5))), float(0.1), float(1)))),   // one is green, the next olive, one in five gone to straw (a tree never)
      own = select(solid, L, mix(B.xyz, L, t4.r).mul(t4.g.mul(0.75).add(0.42))).mul(aged), dusty = mix(own, vec3(0.5, 0.33, 0.21), smoothstep(0.2, 0.0, positionGeometry.y).mul(0.18));
      const through = pow(dot(normalize(P.sub(cameraPosition)), toSun).max(0), float(3)).mul(t4.r).mul(select(solid, float(0), float(0.4)));
      return fog(lit(dusty, normalize(N.add(toSun.mul(0.45)))).mul(B.w.mul(0.72).add(0.34)).add(lit(own.mul(vec3(1.3, 1.15, 0.6)), toSun).mul(through)).add(own.mul(C('oAmb')).mul(vec3(1.12, 0.98, 0.74)).mul(shadeOf(P).y).mul(0.95)), P); })(); return m; };   // (+ the sky from every side: a bush is mostly air, so in shade it is not black)
  // ---- stone: fallen from the walls, so it wears their own skin on its sides and the kit's sandstone on its top, which no wall has.
  // Dark crust on top, sand gathered at its foot. THE FOOT IS WHERE THE GROUND IS, not the model's own underside: aFoot is the height of its seat, the seat's slope
  // in x and z, and the stone's height, so a stone laid on its side keeps its sand at the bottom. The sand reaches a third of a stone's height and never over SKIRT
  // metres: a great block has a skirt of sand, not a wall of it. `hy` is how high a point stands over the seat, in such sand heights. What shows from well under
  // the seat (the ground fell away there) is rock again, not sand ----
  const stoneMat = (near) => { const m = basic(), k = dress(m, near); m.name = near ? 'wild-stone-near' : 'wild-stone-far'; m.opacityNode = k;
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = seat.w, F = attribute('aFoot', 'vec4'), hy = P.y.sub(F.x.add(P.x.sub(seat.x).mul(F.y)).add(P.z.sub(seat.z).mul(F.z))).div(F.w.mul(0.3).clamp(0.01, SKIRT)), w0 = pow(abs(N), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), g = near ? grain.at(P.zy).mul(w.x).add(grain.at(P.xz).mul(w.y)).add(grain.at(P.xy).mul(w.z)) : vec3(1);
      const n = mx_noise_float(P.mul(2.3)), fine = near ? mx_noise_float(P.mul(9)) : float(0), bed = mx_noise_float(vec3(3, P.y.mul(7).add(n.mul(0.6)), t.mul(40)));
      const wall = skin(P, normalize(vec3(N.x, N.y.clamp(-0.4, 0.4), N.z)), vec2(0, 0)), crack = smoothstep(0.05, 0.0, abs(mx_noise_float(vec3(P.x.mul(0.55), P.y.mul(0.9).add(n.mul(0.3)), P.z.mul(0.55).add(t.mul(30)))))), up = smoothstep(0.55, 0.85, N.y);
      let alb = mix(vec3(0.40, 0.155, 0.085), vec3(0.58, 0.265, 0.15), t).mul(g).mul(n.mul(0.16).add(bed.mul(0.08)).add(1)); alb = mix(wall.alb.mul(wall.ao).mul(t.mul(0.35).add(0.82)), alb, up.mul(0.8)).mul(float(1).sub(crack.mul(0.5))); alb = mix(alb, vec3(0.20, 0.10, 0.075), smoothstep(-0.1, 0.5, n.add(fine.mul(0.3))).mul(smoothstep(-0.3, 0.5, N.y)).mul(0.5));
      // THE SAND HEAPED TO IT: the lowest of a stone is sand lying at its own slope, lit as the ground beside it is, whatever the rock under it does. A stone turns in
      // at its foot, and lit as rock that underside was a dark line between rock and sand on the side the sun is on
      const heap = smoothstep(HEAP, 0.05, hy.add(n.mul(0.15))).mul(smoothstep(-4, -1.5, hy)), away = vec2(N.x, N.z), heapN = normalize(vec3(F.y.negate(), 1, F.z.negate()).add(vec3(away.x, 0, away.y).div(length(away).max(0.2)).mul(0.12)));
      alb = mix(mix(alb, vec3(0.60, 0.33, 0.20), smoothstep(1, 0.07, hy.add(n.mul(0.4))).mul(smoothstep(-4, -1.5, hy)).mul(0.75)), vec3(0.46, 0.27, 0.17), heap); alb = mix(alb, vec3(0.62, 0.36, 0.22), smoothstep(0.8, 1.0, N.y).mul(smoothstep(0, 0.4, fine.sub(n))).mul(0.5));
      const thrown = alb.mul(vec3(0.5, 0.27, 0.16)).mul(C('sunCol')).mul(U.oSun).mul(toSun.y.max(0)).mul(shadeOf(P).x).mul(N.y.negate().mul(0.5).add(0.5)).mul(0.45);   // the sunlit sand lights what faces it
      return fog(thrown.mul(float(1).sub(heap)).add(lit(alb, normalize(mix(normalize(mix(wall.N, N.add(vec3(fine, 0, n).mul(0.16)), up)), heapN, heap)))).mul(mix(smoothstep(-0.17, 1.17, hy).mul(0.35).add(0.65), float(1), heap)), P); })(); return m; };
  const green = [leafMat(false), leafMat(true)], stone = [stoneMat(false), stoneMat(true)];

  // ---- the stones: the masters, and every stone dealt one of them lying one way (rocks.js). A row then has its own matrix, and its box as it lies ----
  const masters = stones ? Object.keys(stones.lays).map((id) => ({ id, ...stones.shapes[id], lays: stones.lays[id] })) : []; for (let s = 0; masters.length < MASTERS; s++) masters.push(ownStone(seed, s));
  for (const m of masters) geos.push(m.near, m.mid, m.far);
  const scans = masters.filter((m) => GREAT.includes(m.id)), great = scans.length ? scans : masters, chip = new THREE.IcosahedronGeometry(0.5, 0); chip.deleteAttribute('uv');   // great: the masters of the large stones (all, where none of GREAT was loaded). The chip: what a small stone is from afar, in its master's box
  const asked = [...at.boulder, ...at.rubble.map((r) => ({ ...r, deep: true })), ...at.pebble.map((r) => ({ ...r, chip: true }))];
  const dealt = rocksOf({ rows: asked, lays: Object.fromEntries(masters.map((m) => [m.id, m.lays])), seed, normalAt: land.normalAt, yAt, large: great.map((m) => m.id) });
  if (dealt.breaks) console.warn(`the desert's stones: ${dealt.breaks} of ${asked.length} found no look that a neighbour had not taken`);
  const laid = dealt.rows.map((q, i) => { const r = asked[i], m = new THREE.Matrix4().fromArray(matrixOf(q)), small = r.h < SMALL;
    // y is where its shade is laid: a fallen block's a little under the ground, as it always was, for on a slope that bends a flat sheet of shade would stand out of the land
    return { x: r.x, z: r.z, y: q.ground - (r.deep ? q.h * 0.12 : 0), g: q.ground, gx: q.gx, gz: q.gz, h: q.h, w: q.w, d: q.d, yaw: q.yaw, tone: r.tone, master: q.master, small, chip: !!r.chip, m, mf: small && !r.chip ? m.clone().scale(new THREE.Vector3(...masters[q.master].lays.size)) : null }; });
  const kinds = [
    { name: 'creosote', rows: at.creosote, mat: green, far: scrubShape('creosote', R, 7), near: [0, 1, 2].map(() => scrubShape('creosote', R, 26)), sink: 0.03, shade: 0.62 },
    { name: 'bursage', rows: at.bursage, mat: green, far: scrubShape('bursage', R, 5), near: [0, 1, 2].map(() => scrubShape('bursage', R, 30)), sink: 0.03, shade: 0.85 },
    { name: 'grass', rows: at.grass, mat: green, far: scrubShape('grass', R, 3), near: [0, 1].map(() => scrubShape('grass', R, 8)), sink: 0.02, shade: 0.4 },
    { name: 'joshua', rows: at.joshua, mat: green, far: joshuaShape(R, false), near: null, sink: 0.05, shade: 0.75, thin: 0.55 },
    { name: 'stone', rows: laid.filter((r) => !r.small), mat: stone, far: great.map((m) => m.far), near: great.map((m) => m.near), pick: (r) => great.indexOf(masters[r.master]), laid: true, shade: 1 },
    { name: 'pebble', rows: laid.filter((r) => r.small), mat: stone, far: [chip], farRows: (r) => !r.chip, near: masters.map((m) => m.mid), pick: (r) => r.master, laid: true, shade: 0.9 },   // pebbles are drawn near only
  ];
  // four trees, each from a seed of its own
  { const j = kinds[3], seeds = [seed + 500, seed + 501, seed + 502, seed + 503]; j.near = seeds.map((s) => joshuaShape(rng(s), true)); }
  // A PLANT IS ITS NEAR SHAPE AT EVERY DISTANCE, each triangle a leaf of its own, a tree's wood left whole. The far shapes above are still grown and then let
  // go, so the dice fall as they did and every bush is the bush it was
  for (const k of kinds) if (k.mat === green) { if (k.far) k.far.dispose(); k.far = null; k.green = true; k.near = k.near.map((g, s) => { const l = leafed(g, { seed: 31 + s, wood: g.userData.wood || 0 }); g.dispose(); return l; }); }
  const sharing = (shape) => { const g = new THREE.BufferGeometry(); for (const [n, q] of Object.entries(shape.attributes)) g.setAttribute(n, q); if (shape.index) g.setIndex(shape.index); Object.assign(g.userData, shape.userData); return g; }, EYE = new THREE.Vector3(), patches = [], rings = [];   // patches: the far tiles of plants, { im, count: how much of it a camera is shown, drawn: whether it has been, shown: whether this camera is shown any, plants, out: of the outer ring }. rings: ringOf's

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N0 = new THREE.Vector3();
  const ASK = 2 /* m */, WAYS = 48, SLACK = Math.PI / WAYS + 0.05 /* rad: half a way, and a plant's own width with the eye's ASK, at GREEN or farther; straight above one side is all round */, near = [], cells = new Map(), key = (i, j) => i * 100003 + j;
  const footOf = (r) => [r.g, r.gx, r.gz, r.h], part = (k, n, s) => (r, i) => (k.pick ? k.pick(r) : i % n) === s;   // footOf: a stone's aFoot. part: is this row drawn by shape s of n: a stone by its master, a plant by its number
  // the tiles `of` one ring as one list, end to end. The tiles stay the masters: what is cleared out of one is taken over when the list is next drawn (follow). Its first draw, which hands
  // it to the card, shows nothing: look() has them come one at a time, long before a camera wants them
  const ringOf = (of, shape, mat, name) => { const n = of.reduce((s, p) => s + p.im.count, 0), g = sharing(shape), plants = plantsOf(n), seats = new Float32Array(n * 4), im = new THREE.InstancedMesh(g, mat, n), l = { im, of, n, drawn: false }, from = []; let at = 0;
    for (const p of of) { from.push(at); plants.data.array.set(p.plants.data.array, at * 12); seats.set(p.im.geometry.attributes.aSeat.array, at * 4); at += p.im.count; }
    const had = of.map(() => -1); l.follow = () => of.forEach((p, i) => { const m = p.im.instanceMatrix; if (m.version === had[i]) return; had[i] = m.version; im.instanceMatrix.array.set(m.array, from[i] * 16); im.instanceMatrix.needsUpdate = true; }); l.follow();
    plants.on(g); g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(seats, 4)); geos.push(g); im.name = name; im.frustumCulled = false; im.visible = false; group.add(im); rings.push(l);
    im.onBeforeRender = (_r, _s, camera) => { let most = 0; if (l.drawn) for (const p of of) if (p.count(camera)) most = Math.max(most, p.im.geometry.drawRange.count); g.setDrawRange(0, most); l.drawn = true; }; };
  for (const k of kinds) { if (!k.laid) k.rows.forEach((r) => { const y = r.y = yAt(r.x, r.z); N0.set(...land.normalAt(r.x, r.z)); r.gx = -N0.x / N0.y; r.gz = -N0.z / N0.y; r.m = M.compose(P0.set(r.x, y - k.sink, r.z), Q.setFromAxisAngle(UP, r.yaw), S0.set(r.w, r.h, r.d)).clone(); });
    // the far tiles, in as many shapes as the near ones where they must match. A master's far copies are one list, not cut into tiles: it is drawn whole or not at all
    const shapes = k.green ? k.near : k.far || [], fars = k.farRows ? k.rows.filter(k.farRows) : k.rows;
    shapes.forEach((shape, s) => { const rows = shapes.length > 1 ? fars.filter(part(k, shapes.length, s)) : fars; geos.push(shape); if (!rows.length) return; const cut = [];
      (k.laid ? [rows.map((_, i) => i)] : tilesOf(rows.map((r) => [r.x, r.z]), undefined, RINGS)).forEach((idx, t) => { const g = sharing(shape), a = new Float32Array(idx.length * 4), plants = k.green ? plantsOf(idx.length) : null; if (plants) plants.on(g); geos.push(g);
        const im = new THREE.InstancedMesh(g, k.mat[0], idx.length); idx.forEach((i, j) => { const r = rows[i]; im.setMatrixAt(j, r.mf || r.m); if (plants) plants.put(j, r.m.elements); a.set([r.x, r.y, r.z, r.tone], j * 4); r.im = im; r.j = j; }); g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(a, 4)); if (k.mat === stone) { const f = new Float32Array(idx.length * 4); idx.forEach((i, j) => f.set(footOf(rows[i]), j * 4)); g.setAttribute('aFoot', new THREE.InstancedBufferAttribute(f, 4)); } im.name = `wild-${k.name}-${s}-${t}`; group.add(im); tiles.push({ im, idx });
        // a tile of plants draws no more leaves than the rule leaves the nearest one it draws, and none when it draws none: those inside GREEN are folded away here, and those
        // off to the side are not in the picture. nearest: how near the nearest one stands in each of WAYS directions round the eye, asked again when an eye has moved ASK m
        if (k.green) { const tall = idx.reduce((m, i) => Math.max(m, rows[i].h, rows[i].w), 0) * 1.5 + ASK, asked = new THREE.Vector3(Infinity, 0, 0), nearest = new Float32Array(WAYS);
          const count = (camera) => { EYE.setFromMatrixPosition(camera.matrixWorld); if (!(asked.distanceToSquared(EYE) < ASK * ASK)) { asked.copy(EYE); nearest.fill(Infinity);
            for (let j = 0; j < a.length; j += 4) { const x = a[j] - EYE.x, y = a[j + 1] - EYE.y, z = a[j + 2] - EYE.z, q = Math.sqrt(x * x + y * y + z * z); if (q < GREEN - ASK) continue; const w = Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * WAYS) % WAYS; if (q < nearest[w]) nearest[w] = q; } }
            const side = sideOf(camera) + SLACK, ahead = aheadOf(camera); let d = Infinity; for (let w = 0; w < WAYS; w++) if (nearest[w] < d && between((w + 0.5) * 2 * Math.PI / WAYS, ahead) < side) d = nearest[w];
            g.setDrawRange(0, d === Infinity ? 0 : 3 * leavesAt(shape, Math.max(1, d - tall))); return d < Infinity; }, p = { im, count, drawn: false, shown: false, plants, out: Math.hypot(a[0], a[2]) >= RINGS }; patches.push(p); cut.push(p); im.onBeforeRender = (_r, _s, camera) => { p.drawn = true; count(camera); }; } });
      for (const out of [false, true]) { const of = cut.filter((p) => p.out === out); if (of.length > 1) ringOf(of, shape, k.mat[0], `wild-${k.name}-${s}-${out ? 'outer' : 'inner'}`); } });
    // the near ones: a mesh to a shape, as large as the fullest place could need
    k.near.forEach((shape, s) => { const e = { k, shape, rows: k.rows.filter(part(k, k.near.length, s)), by: new Map(), reach: (k.green ? GREEN : NEAR) + STEP }; e.span = Math.ceil(e.reach / CELL); e.rows.forEach((r) => { const c = key(Math.floor(r.x / CELL), Math.floor(r.z / CELL)); if (!e.by.has(c)) e.by.set(c, []); e.by.get(c).push(r); }); near.push(e); }); }
  for (const e of near) { let most = 1; const { span } = e, full = [...e.by].map(([c, l]) => [Math.round(c / 100003), c - 100003 * Math.round(c / 100003), l.length]), n = new Map(full.map(([i, j, q]) => [key(i, j), q]));
    for (const [i, j] of full) { let q = 0; for (let a = -span; a <= span; a++) for (let b = -span; b <= span; b++) q += n.get(key(i + a, j + b)) || 0; most = Math.max(most, q); }
    const g = e.k.green ? sharing(e.shape) : e.shape; geos.push(g); e.cap = most; e.seat = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute('aSeat', e.seat); if (e.k.green) { e.plants = plantsOf(most); e.plants.on(g); } if (e.k.mat === stone) { e.lie = new THREE.InstancedBufferAttribute(new Float32Array(most * 4).fill(1), 4); g.setAttribute('aFoot', e.lie); }
    e.im = new THREE.InstancedMesh(g, e.k.mat[1], most); e.im.instanceMatrix.array.fill(0); e.next = new Float32Array(most * 16); e.im.count = 1; e.im.frustumCulled = false; e.im.name = `wild-near-${e.k.name}`; if (e.k.green) e.im.userData.blows = blows(() => e.seat.array.subarray(0, e.im.count * 4), { far: GREEN * 0.9 }); group.add(e.im); }

  // ---- their shade on the sand: a sheet from each foot away from the sun, ragged as the bush is, laid on by multiplying so the sand's own grain stays ----
  const large = (e, r) => r.h > 0.7 && (e.k.mat === stone || e.k.name === 'creosote'), total = near.reduce((n, e) => n + e.cap + e.rows.filter((r) => large(e, r)).length, 0), sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), size = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), lean = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), foot = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), spread = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); geos.push(sheet);
  for (const [n, a] of [['aSeat', foot], ['aSize', size], ['aLean', lean], ['aSpread', spread]]) sheet.setAttribute(n, a);   // aSize: width, height, how dark, which kind (1 stone, 0 plant, and 2 more for one whose shade is seen from far); aLean: the ground's slope in x and z, a random, and how far out the ground stays under the sheet, m
  // aSpread: WHAT THROWS THE SHADE, seen from above: half its length along its own x and its own z, and the cosine and sine of its yaw. A plant is round. A stone is as
  // long and as wide as it lies, LIE of its box: a round shade as wide as its longest side lay on the sand before its short sides, a dark band at the foot of the side the sun is on
  const sm = basic(); Object.assign(sm, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, name: 'wild-shade' });
  const Z = attribute('aSize', 'vec4'), G = attribute('aLean', 'vec4'), Sp = attribute('aSpread', 'vec4'), flat = length(toSun.xz).max(1e-3), isStone = Z.w.mod(2).greaterThan(0.5), seenK = select(Z.w.greaterThan(1.5), smoothstep(SHADE, SHADE * 0.7, off), select(isStone, nearK, smoothstep(GREEN, FULL, off))), run = Z.y.mul(flat.div(toSun.y.max(0.02))).min(Z.y.mul(6)), long = run.add(Z.x).min(G.w.add(Z.x.mul(0.5))), q0 = positionGeometry.xz.add(0.5);   // q0.x across, q0.y from the sunny side to the far one
  sm.positionNode = Fn(() => { const d = toSun.xz.div(flat).negate(), s = vec2(d.y.negate(), d.x), h = s.mul(q0.x.sub(0.5).mul(Z.x).mul(1.3)).add(d.mul(q0.y.mul(long).sub(Z.x.mul(0.5)))); return vec3(seat.x.add(h.x), seat.y.add(h.x.mul(G.x)).add(h.y.mul(G.y)).add(off.mul(0.0014)).add(0.025), seat.z.add(h.y)); })();
  sm.colorNode = Fn(() => { const P = positionWorld, along = q0.y.mul(long), half = Z.x.mul(0.5), across = q0.x.sub(0.5).mul(Z.x).mul(1.3), e = max0(along.sub(half)).sub(max0(along.sub(half).sub(run))), far = e.div(run.max(0.01));
    // how far out a point lies, 1 at the rim of what throws the shade: `m` metres from its middle away from the sun, in its own frame (aSpread). The shade is that shape drawn out along the sun's way
    const d = toSun.xz.div(flat).negate(), s = vec2(d.y.negate(), d.x), outOf = (m) => { const w = s.mul(across).add(d.mul(m)); return length(vec2(w.x.mul(Sp.z).sub(w.y.mul(Sp.w)).div(Sp.x), w.x.mul(Sp.w).add(w.y.mul(Sp.z)).div(Sp.y))); }, body = outOf(along.sub(half).sub(e));
    const holes = mx_noise_float(vec3(P.xz.mul(9), G.z.mul(50))).mul(0.5).add(mx_noise_float(vec3(P.xz.mul(23), 3)).mul(0.35)), soft = mix(float(0.12), float(0.5), far), edge = select(isStone, body, body.add(holes.mul(0.75)));
    const k = smoothstep(float(1).add(soft.mul(0.4)), float(1).sub(soft), edge).mul(Z.z).mul(mix(float(1), float(0.6), far)).mul(smoothstep(G.w, G.w.mul(0.7), along.sub(half))).mul(smoothstep(0.01, 0.07, toSun.y)), under = smoothstep(0.75, 0.1, outOf(along.sub(half))).mul(0.3).mul(Z.z);
    const all = lit(vec3(1), vec3(0, 1, 0), P), amb = C('oAmb').mul(shadeOf(P).y).mul(0.95);   // the light left over the light there: under the rock or the building, where the sun is gone already, nothing is taken twice
    return mix(vec3(1), amb.div(all.max(1e-4)).min(1), k.mul(seenK)).mul(float(1).sub(under.mul(seenK))); })();
  function max0(x) { return x.max(0); }
  const shade = new THREE.InstancedMesh(sheet, sm, total); shade.frustumCulled = false; shade.count = 1; shade.name = 'wild-shade'; shade.renderOrder = 1; group.add(shade);

  // ---- the near set follows the eye. Asked by the shade's own draw, whichever camera draws it; a small picture's camera (a mirror's, a shadow's) is not followed ----
  // None of its lists is marked as changing (DynamicDrawUsage): three sends a marked list again every frame, changed or not. A list goes when it has been gathered
  // (needsUpdate), and only as far as it is filled (addUpdateRange): what lies past its count is never drawn
  // GATHERED IN PIECES. A gathering is a few squares of one kind in a frame, SPEND ms of it: each kind's lists are sent as that kind is done, the shade's last. It is
  // begun EARLY metres before the last one runs out, so on foot it is whole by then; until a list is sent the card draws the one before, which still holds for where
  // the eye is. An eye that is already past the last one (the first frame, a camera's cut, a flight) has all of it done at once, as it always was
  // THE MATRICES ARE GATHERED APART (next) and copied over when the list is sent: three hands the card a short list of them as it stands at every draw, marked or not, while the seats
  // go only when marked. Gathered in place, a bush had one plant's matrix and another's seat until the list was whole, and stood for a picture where none grows
  const SPEND = 0.5, EARLY = 4;   // ms of gathering in a frame; m before the last gathering runs out that the next is begun
  // the sheet lies flat on the slope its foot has. On a rounded top or by an edge the ground falls away from under it, and it would hang in the air: so far out and no further, whichever way the sun stands
  const airOf = (r) => { if (r.air === undefined) { r.air = 6 * r.h + Math.max(r.w, r.d); if (r.h > 0.25) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); for (let d = 0.8; d < r.air; d *= 1.3) if (r.y + d * (c * r.gx + s * r.gz) - yAt(r.x + c * d, r.z + s * d) > 0.15 + 0.03 * d) { r.air = d; break; } } } return r.air; };
  const put = (e, r, n) => { const o = n * 4, F = foot.array, Z = size.array, L = lean.array; F[o] = r.x; F[o + 1] = r.y; F[o + 2] = r.z; F[o + 3] = r.tone;
    Z[o] = Math.max(r.w, r.d) * (e.k.thin || 0.95); Z[o + 1] = r.h; Z[o + 2] = e.k.shade; Z[o + 3] = (e.k.mat === stone ? 1 : 0) + (large(e, r) ? 2 : 0); L[o] = r.gx; L[o + 1] = r.gz; L[o + 2] = r.tone; L[o + 3] = airOf(r);
    const S = spread.array; if (e.k.laid) { S[o] = r.w * LIE / 2; S[o + 1] = r.d * LIE / 2; S[o + 2] = Math.cos(r.yaw); S[o + 3] = Math.sin(r.yaw); } else { S[o] = S[o + 1] = Z[o] / 2; S[o + 2] = 1; S[o + 3] = 0; } };
  const gone = (r) => { if (!r.im) return false; const A = r.im.instanceMatrix.array, o = r.j * 16; return A[o] === 0 && A[o + 1] === 0 && A[o + 2] === 0; }, wide = Math.ceil(SHADE / CELL);   // cleared under something built: its matrix has no first column (a stone on its side can have a 0 in any one place)
  const sent = (a, n) => { a.addUpdateRange(0, n); a.needsUpdate = true; };
  // one gathering, for an eye at (x, z) that looks the way `ahead`: it hands back after every few squares, and after each kind's lists are marked to go
  function* gathering(x, z, ahead) { let n = 0; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), needs = new Map(), need = (i, j) => { const k = key(i, j); if (!needs.has(k)) needs.set(k, needOf((i + 0.5) * CELL - x, (j + 0.5) * CELL - z, ahead)); return needs.get(k); };
    for (const e of near) { let c = 0; const A = e.next, B = e.seat.array, { span, reach } = e;
      const squares = [], ends = []; for (let i = ci - span; i <= ci + span; i++) for (let j = cj - span; j <= cj + span; j++) { const l = e.by.get(key(i, j)); if (l) squares.push([need(i, j), l]); } squares.sort((p, q) => p[0] - q[0]);   // ends: [need, how long the list is with this square in it]
      for (let s = 0; s < squares.length; s++) { for (const r of squares[s][1]) { if (Math.hypot(r.x - x, r.z - z) > reach || c >= e.cap) continue;
          if (gone(r)) continue;
          if (e.plants) e.plants.put(c, r.m.elements); A.set(r.m.elements, c * 16); B[c * 4] = r.x; B[c * 4 + 1] = r.y; B[c * 4 + 2] = r.z; B[c * 4 + 3] = r.tone; if (e.lie) e.lie.array.set(footOf(r), c * 4); c++;
          put(e, r, n++); } ends.push([squares[s][0], c]); if (s % 8 === 7) yield; }
      if (e.k.mat === stone || e.k.name === 'creosote') for (let i = ci - wide; i <= ci + wide; i++) { for (let j = cj - wide; j <= cj + wide; j++) for (const r of e.by.get(key(i, j)) || []) { if (!large(e, r)) continue; const d = Math.hypot(r.x - x, r.z - z); if (d > reach && d < SHADE + STEP && !gone(r)) put(e, r, n++); } yield; }
      const m = Math.max(1, c); e.im.count = m; e.ahead = ahead; e.ends = ends; if (!c) { A.fill(0, 0, 16); if (e.plants) e.plants.data.array.fill(0, 0, 12); } e.im.instanceMatrix.array.set(A.subarray(0, m * 16)); sent(e.im.instanceMatrix, m * 16); sent(e.seat, m * 4); if (e.lie) sent(e.lie, m * 4); if (e.plants) sent(e.plants.data, m * 12); yield; }
    const m = Math.max(1, n); if (!n) { size.array.fill(0, 0, 4); spread.array.set([1, 1, 1, 0], 0); } shade.count = m; sent(foot, m * 4); sent(size, m * 4); sent(lean, m * 4); sent(spread, m * 4); }
  // job: the gathering under way; last: where it was begun (or the last whole one, with none under way); held: where the one before it was, while the card still draws that one
  let job = null, last = null, held = null, way = 0, turned = 0, looked = 0;   // way: which way the last one was gathered for; looked: which way the eye last looked, since when (turned)
  // what is built later clears the plants under it out of the far tiles (outside/desert.js clearUnder). The near lists hold copies, so they are gathered again once the clearing has
  // rested, or a bush stands in a pool until the eye moves. lists: how often the far tiles' lists have been changed; had: that number when the last gathering began; heard: the last one seen, since when (told)
  const own = tiles.filter((t) => t.im.name.startsWith('wild-')), lists = () => { let n = 0; for (const t of own) n += t.im.instanceMatrix.version; return n; }; let had = lists(), heard = had, told = 0;
  const work = (whole) => { const t0 = performance.now(); while (!job.next().done) if (!whole && performance.now() - t0 > SPEND) return; job = null; };
  const seen = (camera) => { if (!camera || !camera.isPerspectiveCamera || (camera.parent && camera.parent.isCubeCamera)) return; const e = camera.matrixWorld.elements, x = e[12], z = e[14], d = last ? Math.hypot(x - last[0], z - last[1]) : Infinity;
    if (job && d < STEP) { work(!held || Math.hypot(x - held[0], z - held[1]) >= STEP); return; }   // on with it: in pieces while the one before still holds
    const ahead = aheadOf(camera), now = performance.now(); if (between(ahead, looked) > 0.01) { looked = ahead; turned = now; }
    const v = lists(); if (v !== heard) { heard = v; told = now; }
    if (!job && d < STEP - EARLY && !(between(ahead, way) > TURNED && now - turned > RESTED) && !(v !== had && now - told > RESTED)) return;
    const early = !job && d < STEP; held = early ? last : null; last = [x, z]; way = ahead; had = v; job = gathering(x, z, ahead); work(!early); };   // (one left behind unfinished is begun again from here, whole)
  // a list as far as this camera sees round: its squares stand in the order of what each needs
  const upTo = (e, camera) => { const all = sideOf(camera), side = all < Math.PI ? all + between(aheadOf(camera), e.ahead) : all; let n = 0; for (const [need, end] of e.ends) { if (need > side) break; n = end; } e.im.count = Math.max(1, n); };
  for (const e of near) e.im.onBeforeRender = (_r, _s, camera) => { if (e === near[0]) seen(camera); upTo(e, camera); }; job = gathering(0, 0, 0); work(true); last = null;
  // A PATCH WITH NOTHING TO SHOW IS NOT DRAWN. Every plant of it may stand inside GREEN, where the near ones are drawn, or off to the side: then its leaves are none, and three sends
  // the draw all the same, with all the work of one. Asked before the camera's own look at what is in its picture (scene.onBeforeRender), for each camera anew. One not drawn yet is
  // left in, so that what three makes at a thing's first draw is made when it always was. Then, ring by ring, whether its one list is drawn in place of its tiles
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4();
  const look = (camera) => { frustum.setFromProjectionMatrix(PV.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    for (const p of patches) { const { im } = p, off = im.frustumCulled && !frustum.intersectsObject(im), some = !off && p.count(camera); p.shown = some; im.visible = off || some || !p.drawn; }
    let first = true; for (const l of rings) { if (!l.drawn) { l.im.visible = first; first = false; continue; } let draws = 0, leaves = 0, most = 0; for (const { shown, im } of l.of) if (shown) { const n = im.geometry.drawRange.count / 3; draws++; leaves += n * im.count; most = Math.max(most, n); }
      l.im.visible = draws > 1 && most * l.n - leaves <= WORTH * (draws - 1); if (l.im.visible) { l.follow(); for (const { im } of l.of) im.visible = false; } } };
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return { look, counts: Object.fromEntries(Object.entries(at).map(([k, l]) => [k, l.length])), farTris: Math.round(kinds.reduce((n, k) => n + (k.green ? k.near : k.far || []).reduce((m, g, _, a) => m + (k.green ? leavesAt(g, GREEN) : tri(g)) * (k.farRows ? k.rows.filter(k.farRows) : k.rows).length / a.length, 0), 0)), nearTris: Math.round(near.reduce((n, e) => n + tri(e.shape) * e.cap, 0)),
    stones: { masters: masters.map((m) => m.id), breaks: dealt.breaks, draws: group.children.filter((o) => o.material === stone[0] || o.material === stone[1]).length } };
}
