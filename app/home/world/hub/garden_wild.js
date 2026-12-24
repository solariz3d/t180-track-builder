// app/home/world/hub/garden_wild.js: THE DESERT'S OWN PLANTS AND STONES, drawn: creosote, bursage and dry grass in stands with bare ground between, a few
// Joshua trees, stones in drifts and the fallen blocks at the walls' feet. Their places and shapes are garden_wild_grow.js's.
//
//   wildPlants({ seed, keep, list, stands, land, yAt, light, basic, group, tiles, geos, owned })
//     list      outside/scatter.js's lists      stands(x, z)  may something grow here      land.normalAt, yAt(x, z)  the ground
//     light     { U, lit(albedo, normal, P), fog(colour, P), shadeOf(P), skin(P, normal, cover) }, the desert's own            basic()  a node material without an environment
//     group     takes every mesh; tiles takes the far tiles ({ im, idx }), which the desert culls and clears under what is built; geos and owned take what to dispose
//
// NEAR AND FAR. Every plant and stone stands in the far tiles. A STONE there is a plain block; within NEAR metres of the eye it folds away and a full one stands in
// its place, out of one mesh to a kind that is filled again as the eye moves, and over the last BLEND metres the two fade through each other. A PLANT is one shape at
// every distance, every triangle of it a leaf that the kit's one rule thins (kit/green.js, kit/thin.js): all of them to 160 m, then fewer and larger. Its far tile
// draws the same shape with only as many leaves as the rule leaves at GREEN metres, and past GREEN the rule shows no others, so where the tile takes over from the
// plant's own mesh the two are the same picture and nothing fades or steps. The near ones also throw shade on the sand, a small plant's fading out toward GREEN, the
// large ones as far as SHADE. Pebbles are drawn near only.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { rng, tilesOf } from '../outside/scatter.js';
import { grainOf } from '../kit/surface.js';
import { leafed, plantsOf, thinLeaves, leavesAt, FULL } from '../kit/green.js';
import { sites, atlas, scrubShape, joshuaShape, rockShape } from './garden_wild_grow.js';
const { Fn, float, vec2, vec3, uv, texture, attribute, positionWorld, positionLocal, positionGeometry, cameraPosition, normalWorld, normalLocal, normalWorldGeometry, transformNormal, referenceAttribute, normalize, dot, abs, length, smoothstep, mix, pow, select } = TSL;

export const NEAR = 175, BLEND = 22, STEP = 12, CELL = 48, SHADE = 480;   // m: the full plants' reach; how long the change takes; how far the eye goes before they are gathered again; the side of the squares they are looked up by; how far off a large one still has its shade, without which it would float
export const GREEN = 300;   // m: how far a plant has a mesh of its own with every leaf to hand; past it its far tile draws what the rule leaves of it
export const SANDSTONE = { size: 2.5, mean: [0.1946, 0.0869, 0.0379] };   // its row in assets/kit/surfaces.json

export function wildPlants({ seed = 51, keep = 90, list, stands, land, yAt, light, basic, group, tiles, geos, owned }) {
  const { U, lit, fog, shadeOf, skin } = light, C = (k) => vec3(U[k]), toSun = vec3(U.toSun), at = sites({ seed, list, keep, stands }), R = rng(seed + 402);
  const cut = atlas(), pic = new THREE.DataTexture(cut.data, cut.size, cut.size, THREE.RGBAFormat, THREE.UnsignedByteType); pic.mipmaps = cut.mips; pic.generateMipmaps = false; pic.magFilter = THREE.LinearFilter; pic.minFilter = THREE.LinearMipmapLinearFilter; pic.anisotropy = 4; pic.needsUpdate = true; owned.push(pic);
  const grain = grainOf({ base: new URL('../assets/kit/', import.meta.url), table: { sandstone: SANDSTONE }, name: 'sandstone' }); owned.push(grain); grain.ready.catch((e) => console.error(`the desert's stones keep a plain colour: ${e.message}`));

  // aSeat: where the plant stands, and its own tone. What it is asked: how far off, from the eye that draws
  const seat = attribute('aSeat', 'vec4'), off = length(seat.xyz.sub(cameraPosition)), nearK = smoothstep(NEAR, NEAR - BLEND, off);
  const dress = (m, near) => { m.alphaToCoverage = true; if (!near) m.positionNode = Fn(() => select(off.lessThan(NEAR - BLEND), vec3(0, -1e5, 0), positionLocal))(); return near ? nearK : float(1).sub(nearK); };
  // a plant: thinned by the rule in both; inside GREEN the tile's one folds away, outside it the plant's own does. Never both, never neither, and no fade
  // One shader for every tile (not for the near ones, see below). three counts the names of a shape's attributes, not its buffers, and a leafed shape has more than the seven it allows: it then writes
  // the count of each mesh's matrices into a shader of that mesh's own, some 120 of them, built and compiled one by one. So the matrices are taken here, as three
  // itself takes them for a shape with fewer names, each mesh's own list read as an attribute. A leafed shape with them is four buffers and fifteen attributes
  // The near ones are left to three: a dozen meshes, whose lists are sent anew every few metres the eye moves. Taken this way too, frames of 50 to 80 ms came back
  // each time one flew low past a place; why the card minds is not known, only that it does
  const stood = (m) => { const rest = m.setupPosition; m.setupPosition = (builder) => { const M = referenceAttribute('instanceMatrix', 'mat4'); positionLocal.assign(M.mul(positionLocal).xyz); normalLocal.assign(transformNormal(normalLocal, M)); return rest.call(m, { object: {}, geometry: builder.geometry }); }; };
  const grown = (m, near) => { if (!near) stood(m); m.alphaToCoverage = true; m.positionNode = Fn(() => select(near ? off.greaterThanEqual(GREEN) : off.lessThan(GREEN), vec3(0, -1e5, 0), thinLeaves()))(); return float(1); };

  // ---- leaf, twig and blade: cut from the picture, lit as one round bush, darker inside, warm where the sun comes through ----
  const leafMat = (near) => { const m = basic(), k = grown(m, near), q = uv(), solid = q.x.lessThan(0); m.side = THREE.DoubleSide; m.name = near ? 'wild-green-near' : 'wild-green-far';
    const t4 = texture(pic, q.max(0)); m.opacityNode = Fn(() => select(solid, float(1), t4.a).mul(k))();
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorldGeometry), t = seat.w, B = attribute('aBark', 'vec4'), L = attribute('aLeaf', 'vec3');
      const aged = mix(mix(vec3(0.84, 0.86, 0.72), vec3(1.14, 1.0, 0.86), smoothstep(0, 0.7, t)), vec3(1.75, 1.38, 1.02), smoothstep(0.72, 0.95, t).mul(select(solid.or(q.x.greaterThan(0.5).and(q.y.greaterThan(0.5))), float(0.1), float(1)))),   // one is green, the next olive, one in five gone to straw (a tree never)
      own = select(solid, L, mix(B.xyz, L, t4.r).mul(t4.g.mul(0.75).add(0.42))).mul(aged), dusty = mix(own, vec3(0.5, 0.33, 0.21), smoothstep(0.2, 0.0, positionGeometry.y).mul(0.18));
      const through = pow(dot(normalize(P.sub(cameraPosition)), toSun).max(0), float(3)).mul(t4.r).mul(select(solid, float(0), float(0.4)));
      return fog(lit(dusty, normalize(N.add(toSun.mul(0.45)))).mul(B.w.mul(0.72).add(0.34)).add(lit(own.mul(vec3(1.3, 1.15, 0.6)), toSun).mul(through)).add(own.mul(C('oAmb')).mul(vec3(1.12, 0.98, 0.74)).mul(shadeOf(P).y).mul(0.95)), P); })(); return m; };   // (+ the sky from every side: a bush is mostly air, so in shade it is not black)
  // ---- stone: fallen from the walls, so it wears their own skin on its sides and the kit's sandstone on its top, which no wall has.
  // Dark crust on top, sand gathered at its foot ----
  const stoneMat = (near) => { const m = basic(), k = dress(m, near); m.name = near ? 'wild-stone-near' : 'wild-stone-far'; m.opacityNode = k;
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), t = seat.w, w0 = pow(abs(N), vec3(4)), w = w0.div(w0.x.add(w0.y).add(w0.z)), g = near ? grain.at(P.zy).mul(w.x).add(grain.at(P.xz).mul(w.y)).add(grain.at(P.xy).mul(w.z)) : vec3(1);
      const n = mx_noise_float(P.mul(2.3)), fine = near ? mx_noise_float(P.mul(9)) : float(0), bed = mx_noise_float(vec3(3, P.y.mul(7).add(n.mul(0.6)), t.mul(40)));
      const wall = skin(P, normalize(vec3(N.x, N.y.clamp(-0.4, 0.4), N.z)), vec2(0, 0)), crack = smoothstep(0.05, 0.0, abs(mx_noise_float(vec3(P.x.mul(0.55), P.y.mul(0.9).add(n.mul(0.3)), P.z.mul(0.55).add(t.mul(30)))))), up = smoothstep(0.55, 0.85, N.y);
      let alb = mix(vec3(0.40, 0.155, 0.085), vec3(0.58, 0.265, 0.15), t).mul(g).mul(n.mul(0.16).add(bed.mul(0.08)).add(1)); alb = mix(wall.alb.mul(wall.ao).mul(t.mul(0.35).add(0.82)), alb, up.mul(0.8)).mul(float(1).sub(crack.mul(0.5))); alb = mix(alb, vec3(0.20, 0.10, 0.075), smoothstep(-0.1, 0.5, n.add(fine.mul(0.3))).mul(smoothstep(-0.3, 0.5, N.y)).mul(0.5));
      alb = mix(alb, vec3(0.60, 0.33, 0.20), smoothstep(0.3, 0.02, positionGeometry.y.add(n.mul(0.12))).mul(0.75)); alb = mix(alb, vec3(0.62, 0.36, 0.22), smoothstep(0.8, 1.0, N.y).mul(smoothstep(0, 0.4, fine.sub(n))).mul(0.5));
      const thrown = alb.mul(vec3(0.5, 0.27, 0.16)).mul(C('sunCol')).mul(U.oSun).mul(toSun.y.max(0)).mul(shadeOf(P).x).mul(N.y.negate().mul(0.5).add(0.5)).mul(0.45);   // the sunlit sand lights what faces it
      return fog(thrown.add(lit(alb, normalize(mix(wall.N, N.add(vec3(fine, 0, n).mul(0.16)), up)))).mul(smoothstep(-0.05, 0.35, positionGeometry.y).mul(0.35).add(0.65)), P); })(); return m; };
  const green = [leafMat(false), leafMat(true)], stone = [stoneMat(false), stoneMat(true)];

  const kinds = [
    { name: 'creosote', rows: at.creosote, mat: green, far: scrubShape('creosote', R, 7), near: [0, 1, 2].map(() => scrubShape('creosote', R, 26)), sink: 0.03, shade: 0.62 },
    { name: 'bursage', rows: at.bursage, mat: green, far: scrubShape('bursage', R, 5), near: [0, 1, 2].map(() => scrubShape('bursage', R, 30)), sink: 0.03, shade: 0.85 },
    { name: 'grass', rows: at.grass, mat: green, far: scrubShape('grass', R, 3), near: [0, 1].map(() => scrubShape('grass', R, 8)), sink: 0.02, shade: 0.4 },
    { name: 'joshua', rows: at.joshua, mat: green, far: joshuaShape(R, false), near: null, sink: 0.05, shade: 0.75, thin: 0.55 },
    { name: 'stone', rows: [...at.boulder, ...at.rubble.map((r) => ({ ...r, deep: true }))], mat: stone, far: rockShape(R, 2), near: [0, 1, 2, 3].map(() => rockShape(R, 9)), sink: 0, shade: 1 },
    { name: 'pebble', rows: at.pebble, mat: stone, far: null, near: [0, 1].map(() => rockShape(R, 3)), sink: 0, shade: 0.9 },
  ];
  // four trees, each from a seed of its own
  { const j = kinds[3], seeds = [seed + 500, seed + 501, seed + 502, seed + 503]; j.near = seeds.map((s) => joshuaShape(rng(s), true)); }
  // A PLANT IS ITS NEAR SHAPE AT EVERY DISTANCE, each triangle a leaf of its own, a tree's wood left whole. The far shapes above are still grown and then let
  // go, so the dice fall as they did and every bush is the bush it was
  for (const k of kinds) if (k.mat === green) { if (k.far) k.far.dispose(); k.far = null; k.green = true; k.near = k.near.map((g, s) => { const l = leafed(g, { seed: 31 + s, wood: g.userData.wood || 0 }); g.dispose(); return l; }); }
  const sharing = (shape) => { const g = new THREE.BufferGeometry(); for (const [n, q] of Object.entries(shape.attributes)) g.setAttribute(n, q); if (shape.index) g.setIndex(shape.index); Object.assign(g.userData, shape.userData); return g; }, EYE = new THREE.Vector3();

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), P0 = new THREE.Vector3(), S0 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), N0 = new THREE.Vector3();
  const near = [], cells = new Map(), key = (i, j) => i * 100003 + j;
  const seatOf = (r) => { const y = yAt(r.x, r.z) - (r.deep ? r.h * 0.12 : 0); r.y = y; return y; };
  for (const k of kinds) { k.rows.forEach((r) => { const y = seatOf(r); N0.set(...land.normalAt(r.x, r.z)); r.gx = -N0.x / N0.y; r.gz = -N0.z / N0.y; Q.setFromAxisAngle(UP, r.yaw); if (k.mat === stone) Q.premultiply(T.setFromUnitVectors(UP, N0)); r.m = M.compose(P0.set(r.x, y - k.sink, r.z), Q, S0.set(r.w, r.h, r.d)).clone(); });
    // the far tiles, in as many shapes as the near ones where they must match
    const shapes = k.green ? k.near : k.far ? [k.far] : [];
    shapes.forEach((shape, s) => { const rows = shapes.length > 1 ? k.rows.filter((_, i) => i % shapes.length === s) : k.rows; geos.push(shape); if (!rows.length) return;
      tilesOf(rows.map((r) => [r.x, r.z])).forEach((idx, t) => { const g = sharing(shape), a = new Float32Array(idx.length * 4), plants = k.green ? plantsOf(idx.length) : null; if (plants) plants.on(g); geos.push(g);
        const im = new THREE.InstancedMesh(g, k.mat[0], idx.length); idx.forEach((i, j) => { const r = rows[i]; im.setMatrixAt(j, r.m); if (plants) plants.put(j, r.m.elements); a.set([r.x, r.y, r.z, r.tone], j * 4); r.im = im; r.j = j; }); g.setAttribute('aSeat', new THREE.InstancedBufferAttribute(a, 4)); im.name = `wild-${k.name}-${s}-${t}`; group.add(im); tiles.push({ im, idx });
        // a tile of plants draws no more leaves than the rule leaves its nearest one, and never more than it leaves at GREEN, asked anew by each camera
        if (k.green) { const most = leavesAt(shape, GREEN); im.onBeforeRender = (_r, _s, camera) => { if (!im.boundingSphere) im.computeBoundingSphere(); g.setDrawRange(0, 3 * Math.min(most, leavesAt(shape, EYE.setFromMatrixPosition(camera.matrixWorld).distanceTo(im.boundingSphere.center) - im.boundingSphere.radius))); }; } }); });
    // the near ones: a mesh to a shape, as large as the fullest place could need
    k.near.forEach((shape, s) => { const e = { k, shape, rows: k.rows.filter((_, i) => i % k.near.length === s), by: new Map(), reach: (k.green ? GREEN : NEAR) + STEP }; e.span = Math.ceil(e.reach / CELL); e.rows.forEach((r) => { const c = key(Math.floor(r.x / CELL), Math.floor(r.z / CELL)); if (!e.by.has(c)) e.by.set(c, []); e.by.get(c).push(r); }); near.push(e); }); }
  for (const e of near) { let most = 1; const { span } = e, full = [...e.by].map(([c, l]) => [Math.round(c / 100003), c - 100003 * Math.round(c / 100003), l.length]), n = new Map(full.map(([i, j, q]) => [key(i, j), q]));
    for (const [i, j] of full) { let q = 0; for (let a = -span; a <= span; a++) for (let b = -span; b <= span; b++) q += n.get(key(i + a, j + b)) || 0; most = Math.max(most, q); }
    const g = e.k.green ? sharing(e.shape) : e.shape; geos.push(g); e.cap = most; e.seat = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4); g.setAttribute('aSeat', e.seat); if (e.k.green) { e.plants = plantsOf(most); e.plants.on(g); }
    e.im = new THREE.InstancedMesh(g, e.k.mat[1], most); e.im.instanceMatrix.array.fill(0); e.im.count = 1; e.im.frustumCulled = false; e.im.name = `wild-near-${e.k.name}`; group.add(e.im); }

  // ---- their shade on the sand: a sheet from each foot away from the sun, ragged as the bush is, laid on by multiplying so the sand's own grain stays ----
  const large = (e, r) => r.h > 0.7 && (e.k.mat === stone || e.k.name === 'creosote'), total = near.reduce((n, e) => n + e.cap + e.rows.filter((r) => large(e, r)).length, 0), sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), size = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), lean = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), foot = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); geos.push(sheet);
  for (const [n, a] of [['aSeat', foot], ['aSize', size], ['aLean', lean]]) sheet.setAttribute(n, a);   // aSize: width, height, how dark, which kind (1 stone, 0 plant, and 2 more for one whose shade is seen from far); aLean: the ground's slope in x and z, a random, and how far out the ground stays under the sheet, m
  const sm = basic(); Object.assign(sm, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, name: 'wild-shade' });
  const Z = attribute('aSize', 'vec4'), G = attribute('aLean', 'vec4'), flat = length(toSun.xz).max(1e-3), isStone = Z.w.mod(2).greaterThan(0.5), seenK = select(Z.w.greaterThan(1.5), smoothstep(SHADE, SHADE * 0.7, off), select(isStone, nearK, smoothstep(GREEN, FULL, off))), run = Z.y.mul(flat.div(toSun.y.max(0.02))).min(Z.y.mul(6)), long = run.add(Z.x).min(G.w.add(Z.x.mul(0.5))), q0 = positionGeometry.xz.add(0.5);   // q0.x across, q0.y from the sunny side to the far one
  sm.positionNode = Fn(() => { const d = toSun.xz.div(flat).negate(), s = vec2(d.y.negate(), d.x), h = s.mul(q0.x.sub(0.5).mul(Z.x).mul(1.3)).add(d.mul(q0.y.mul(long).sub(Z.x.mul(0.5)))); return vec3(seat.x.add(h.x), seat.y.add(h.x.mul(G.x)).add(h.y.mul(G.y)).add(off.mul(0.0014)).add(0.025), seat.z.add(h.y)); })();
  sm.colorNode = Fn(() => { const P = positionWorld, along = q0.y.mul(long), side = q0.x.sub(0.5).mul(2.6), half = Z.x.mul(0.5), e = max0(along.sub(half)).sub(max0(along.sub(half).sub(run))), past = along.sub(half).sub(e).div(half), body = length(vec2(side, past)), far = e.div(run.max(0.01));
    const holes = mx_noise_float(vec3(P.xz.mul(9), G.z.mul(50))).mul(0.5).add(mx_noise_float(vec3(P.xz.mul(23), 3)).mul(0.35)), soft = mix(float(0.12), float(0.5), far), edge = select(isStone, body, body.add(holes.mul(0.75)));
    const k = smoothstep(float(1).add(soft.mul(0.4)), float(1).sub(soft), edge).mul(Z.z).mul(mix(float(1), float(0.6), far)).mul(smoothstep(G.w, G.w.mul(0.7), along.sub(half))).mul(smoothstep(0.01, 0.07, toSun.y)), under = smoothstep(0.75, 0.1, length(vec2(side, along.sub(half).div(half)))).mul(0.3).mul(Z.z);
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
  const SPEND = 0.5, EARLY = 4;   // ms of gathering in a frame; m before the last gathering runs out that the next is begun
  // the sheet lies flat on the slope its foot has. On a rounded top or by an edge the ground falls away from under it, and it would hang in the air: so far out and no further, whichever way the sun stands
  const airOf = (r) => { if (r.air === undefined) { r.air = 6 * r.h + Math.max(r.w, r.d); if (r.h > 0.25) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); for (let d = 0.8; d < r.air; d *= 1.3) if (r.y + d * (c * r.gx + s * r.gz) - yAt(r.x + c * d, r.z + s * d) > 0.15 + 0.03 * d) { r.air = d; break; } } } return r.air; };
  const put = (e, r, n) => { const o = n * 4, F = foot.array, Z = size.array, L = lean.array; F[o] = r.x; F[o + 1] = r.y; F[o + 2] = r.z; F[o + 3] = r.tone;
    Z[o] = Math.max(r.w, r.d) * (e.k.thin || 0.95); Z[o + 1] = r.h; Z[o + 2] = e.k.shade; Z[o + 3] = (e.k.mat === stone ? 1 : 0) + (large(e, r) ? 2 : 0); L[o] = r.gx; L[o + 1] = r.gz; L[o + 2] = r.tone; L[o + 3] = airOf(r); };
  const gone = (r) => r.im && r.im.instanceMatrix.array[r.j * 16 + 5] === 0 && r.im.instanceMatrix.array[r.j * 16] === 0, wide = Math.ceil(SHADE / CELL);   // cleared under something built
  const sent = (a, n) => { a.addUpdateRange(0, n); a.needsUpdate = true; };
  // one gathering, for an eye at (x, z): it hands back after each row of squares, and after each kind's lists are marked to go
  function* gathering(x, z) { let n = 0; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
    for (const e of near) { let c = 0; const A = e.im.instanceMatrix.array, B = e.seat.array, { span, reach } = e;
      for (let i = ci - span; i <= ci + span; i++) { for (let j = cj - span; j <= cj + span; j++) for (const r of e.by.get(key(i, j)) || []) { if (Math.hypot(r.x - x, r.z - z) > reach || c >= e.cap) continue;
          if (gone(r)) continue;
          if (e.plants) e.plants.put(c, r.m.elements); A.set(r.m.elements, c * 16); B[c * 4] = r.x; B[c * 4 + 1] = r.y; B[c * 4 + 2] = r.z; B[c * 4 + 3] = r.tone; c++;
          put(e, r, n++); } yield; }
      if (e.k.mat === stone || e.k.name === 'creosote') for (let i = ci - wide; i <= ci + wide; i++) { for (let j = cj - wide; j <= cj + wide; j++) for (const r of e.by.get(key(i, j)) || []) { if (!large(e, r)) continue; const d = Math.hypot(r.x - x, r.z - z); if (d > reach && d < SHADE + STEP && !gone(r)) put(e, r, n++); } yield; }
      const m = Math.max(1, c); e.im.count = m; if (!c) { A.fill(0, 0, 16); if (e.plants) e.plants.data.array.fill(0, 0, 12); } sent(e.im.instanceMatrix, m * 16); sent(e.seat, m * 4); if (e.plants) sent(e.plants.data, m * 12); yield; }
    const m = Math.max(1, n); if (!n) size.array.fill(0, 0, 4); shade.count = m; sent(foot, m * 4); sent(size, m * 4); sent(lean, m * 4); }
  // job: the gathering under way; last: where it was begun (or the last whole one, with none under way); held: where the one before it was, while the card still draws that one
  let job = null, last = null, held = null;
  const work = (whole) => { const t0 = performance.now(); while (!job.next().done) if (!whole && performance.now() - t0 > SPEND) return; job = null; };
  const seen = (camera) => { if (!camera || !camera.isPerspectiveCamera || (camera.parent && camera.parent.isCubeCamera)) return; const e = camera.matrixWorld.elements, x = e[12], z = e[14], d = last ? Math.hypot(x - last[0], z - last[1]) : Infinity;
    if (job && d < STEP) { work(!held || Math.hypot(x - held[0], z - held[1]) >= STEP); return; }   // on with it: in pieces while the one before still holds
    if (!job && d < STEP - EARLY) return;
    const early = !job && d < STEP; held = early ? last : null; last = [x, z]; job = gathering(x, z); work(!early); };   // (one left behind unfinished is begun again from here, whole)
  near[0].im.onBeforeRender = (_r, _s, camera) => seen(camera); job = gathering(0, 0); work(true); last = null;
  const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return { counts: Object.fromEntries(Object.entries(at).map(([k, l]) => [k, l.length])), farTris: Math.round(kinds.reduce((n, k) => n + (k.green ? k.near : k.far ? [k.far] : []).reduce((m, g, _, a) => m + (k.green ? leavesAt(g, GREEN) : tri(g)) * k.rows.length / a.length, 0), 0)), nearTris: Math.round(near.reduce((n, e) => n + tri(e.shape) * e.cap, 0)) };
}
