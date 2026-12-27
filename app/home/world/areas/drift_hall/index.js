// app/home/world/areas/drift_hall/index.js: THE HALL AND THE SPIRE, the two things of the drift track one remembers. The track's big sweep runs through a hall cut in the foot of the cliff, open to the bowl by
// arches, and round a needle of rock in the skid circle. Their shape, and in what measures: ./shape.js. The ground under them is the drift track's own (tools/land/drift.cjs).
// The area's frame: the origin is the sweep's middle at the world's height 0, not turned.
//
// Both are the canyon's own rock (outside/landskin.js, and the caves' roof on what looks down), so they do not part from the cliff they stand in. Inside, a point has the sky it sees through the arches, the light
// that comes back from the lit ground outside, and by night the lamps along the foot of the back wall: worked out once for each point, with what stands in its way. The floor and its tar are others' and know
// nothing of a roof: two sheets laid on them take the sky, the sun's light where the rock stands before it, and give the lamps' by night.
// NEAR AND FAR: the far version is there from the start, without the sun's shadow; nothing of either is drawn past SEEN.
import { HALL, WAYS } from '../../outside/drift_line.js';
import { openStone } from '../cave/stone.js';
import { landPatch } from '../../kit/shadow.js';
import { geo as dressed } from '../../kit/place.js';
import { groundFor, lampsOf, BAYS, WIDE, SPIRE } from './shape.js';

const SEEN = 3200, LAMP = [1, 0.66, 0.36], NIGHT = [0.35, 0.8], REACH = 172;   // m; the lamps' colour; from how dark to how dark they come on (as the kit's lamps); how far from the middle the shadow goes
const work = (url, ask, send = []) => new Promise((done, fail) => { const w = new Worker(new URL(url, import.meta.url), { type: 'module' }), end = (f, v) => { w.terminate(); f(v); }; w.onmessage = (e) => (e.data.error ? end(fail, new Error(`the Hall was not worked out: ${e.data.error}`)) : end(done, e.data)); w.onerror = (e) => end(fail, new Error(`the Hall was not worked out: ${e.message || 'its worker did not start'}`)); w.postMessage(ask, send); });

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the Hall needs the kit');
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, attribute, positionWorld, positionLocal, normalWorld, normalize, cameraPosition, length, smoothstep, mix, exp, fract, atan } = TSL, own = [], group = new THREE.Group(), stats = { tris: 0, draws: 0 }, L = ctx.light;
  if (Math.hypot(place.x - HALL.x, place.z - HALL.z) > 0.01 || place.y) throw new Error('the plan has the Hall somewhere else than the drift track has its sweep');
  const nothing = { group, footprints: [], tick: null, dispose() { own.forEach((o) => o.dispose()); }, stats };
  group.position.set(place.x, 0, place.z); group.updateMatrixWorld(true);
  const stone = await openStone({ ctx, kit, mouth: { place, local: (P) => P.sub(vec3(place.x, 0, place.z)) } }); own.push(stone); if (!ctx.alive()) return nothing;
  const solid = (made) => { const g = new THREE.BufferGeometry(); for (const [name, a] of [['position', made.position], ['normal', made.normal], ['aRoom', made.room]]) g.setAttribute(name, new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(made.index, 1)); g.computeBoundingSphere(); own.push(g); return g; };
  const shapes = async (lite) => { const ground = groundFor(ctx.land.at); await ctx.breathe(); return work('./shape_worker.js', { lite, ground }, [ground.buffer]); };
  const on = smoothstep(...NIGHT, L.U.night), sun = () => vec3(L.U.sunCol).mul(L.U.oSun);

  // S: the place's own shadow, or null from afar, where a point has the sun if it sees much of the sky
  const rock = (S) => { const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.name = 'drift-hall-rock'; m.thinShadows = false; own.push(m);   // (with its own shadow its rock reads sixteen pictures already, as many as a material may, like the caves': roadside/castshade.js)
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = stone.rock(P, N), R = attribute('aRoom', 'vec3'), land = L.shadeOf(P), alb = k.alb.mul(k.ao).toVar(), open = R.x.mul(1.6).min(1);
      const back = sun().mul(L.U.toSun.y.max(0)).mul(vec3(0.62, 0.36, 0.22)).add(vec3(L.U.oAmb).mul(0.5)).mul(R.y.mul(0.34).add(open.oneMinus().mul(0.05))).mul(land.y);   // what the sunlit ground outside sends in, and what goes round inside
      const c = L.lit(alb, k.N, P, vec2(land.x.mul(S ? S.at(P, N) : smoothstep(0.3, 0.6, R.x)), land.y.mul(open))).add(alb.mul(back)).add(alb.mul(vec3(...LAMP)).mul(R.z).mul(on).mul(1.5)); return L.fog(c, P); })(); return m; };

  // ---- the floor: how much sky a place in the Hall has, and how much of the lamps. The same sums as the arches', in the sweep's own measures ----
  const roomAt = Fn(([P]) => { const dx = P.x.sub(HALL.x), dz = P.z.sub(HALL.z), v = length(vec2(dx, dz)).sub(HALL.r), s = atan(dz.negate(), dx.negate()).mul(180 / Math.PI).sub(HALL.from).mul(HALL.r * Math.PI / 180).toVar(), long = (HALL.to - HALL.from) * HALL.r * Math.PI / 180;
    const under = smoothstep(-20, 8, s).mul(smoothstep(long + 20, long - 8, s)).mul(smoothstep(-22, -13, v)).mul(smoothstep(WIDE + 5, WIDE + 2, v)).toVar(), m = fract(s.mul(BAYS / long)).sub(0.5).mul(long / BAYS), d = v.sub(WIDE - 1.5);
    const pool = exp(m.mul(m).mul(-0.028)).mul(0.75).add(0.4).mul(float(26).div(d.mul(d).add(34)).add(0.16)); return vec3(mix(float(1), mix(float(0.6), float(0.36), smoothstep(-14, WIDE, v)), under), pool.mul(smoothstep(0.1, 0.9, under)), smoothstep(0, 0.2, under)); });
  const sheets = (S, geos, name) => { const g = new THREE.Group(), lay = { transparent: true, depthWrite: false, polygonOffset: true }, bare = (o, n) => { const m = new THREE.MeshBasicNodeMaterial({ ...lay, ...o }); m.setupEnvironment = () => null; m.name = n; own.push(m); return m; };
    // aOn: 1 on the ground and 0 on the road's sheet; metres in from the tar's edge. In the Hall the ground's sheet leaves the road and its verge to the road's own, or the two show through each other in teeth
    const A = attribute('aOn', 'vec2'), here = () => mix(float(1), float(1).sub(smoothstep(7.7, 7.45, length(positionWorld.xz.sub(vec2(HALL.x, HALL.z))).sub(HALL.r).abs()).mul(roomAt(positionWorld).z)), A.x);
    // the tar goes up with the way to the eye (circuit/laid.js tarOf), and so does what lies on it
    const lift = Fn(() => { const p = positionLocal; return p.add(vec3(0, length(cameraPosition.sub(p).sub(vec3(place.x, 0, place.z))).sub(60).max(0).mul(0.0006).add(0.03), 0)); })();
    const shade = bare({ blending: THREE.MultiplyBlending, premultipliedAlpha: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, 'drift-hall-floor-shade'), glow = bare({ blending: THREE.AdditiveBlending, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }, 'drift-hall-floor-light'); shade.positionNode = glow.positionNode = lift;
    shade.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), land = L.shadeOf(P), k = roomAt(P).x, amb = vec3(L.U.oAmb).mul(land.y), s = sun().mul(TSL.dot(N, vec3(L.U.toSun)).max(0)).mul(land.x), edge = smoothstep(REACH, REACH * 0.86, length(P.xz.sub(vec2(HALL.x, HALL.z)))), cast = S ? mix(float(1), S.at(P, N), edge) : smoothstep(0.5, 1, k);
      const back = sun().mul(L.U.toSun.y.max(0)).mul(vec3(0.62, 0.36, 0.22)).mul(k.oneMinus()).mul(0.32); return mix(vec3(1), mix(amb.mul(k).add(s.mul(cast)).add(back).div(amb.add(s).max(0.0001)).min(1), vec3(1), L.haze(P)), here()); })();
    glow.colorNode = Fn(() => { const P = positionWorld; return vec3(...LAMP).mul(smoothstep(0.75, 0.92, normalize(normalWorld).y)).mul(here()).mul(mix(vec3(0.3, 0.18, 0.105), mix(vec3(0.03, 0.03, 0.031), vec3(0.42, 0.4, 0.37), smoothstep(0.08, 0.11, A.y).mul(smoothstep(0.27, 0.24, A.y))), smoothstep(-0.03, 0.03, A.y))).mul(roomAt(P).y).mul(on).mul(2.2).mul(float(1).sub(L.haze(P))); })();
    for (const q of geos) for (const [m, order] of [[shade, 1], [glow, 2]]) { if (m === glow && !q.hall) continue; const o = new THREE.Mesh(q.g, m); o.name = `${name}-${order === 1 ? 'shade' : 'light'}`; o.renderOrder = order; o.userData.noShadow = true; if (m === glow) lights.push(o); g.add(o); }
    return g; };
  const lights = []; let dark = false; const night = () => { for (const o of lights) o.visible = dark; };

  // ---- from afar ----
  const lite = await shapes(true); if (!ctx.alive()) return nothing; const far = new THREE.Group(); far.name = 'drift-hall-far';
  { const m = rock(null), a = new THREE.Mesh(solid(lite.hall), m), b = new THREE.Mesh(solid(lite.spire), m); a.name = 'drift-hall-rock-far'; b.name = 'drift-spire-far'; far.add(a, b); stats.tris = (lite.hall.index.length + lite.spire.index.length) / 3; stats.draws = 2; stats.far = { tris: stats.tris, draws: 2 }; } await ctx.breathe();

  const near = async () => {
    const made = await shapes(false); if (!ctx.alive()) return null; const g = new THREE.Group(), S = kit.shadow({ center: new THREE.Vector3(HALL.x - 20, 30, HALL.z), radius: 190, size: 2048 }); g.name = 'drift-hall-near'; g.visible = false; group.add(g);   // hidden, but standing in its place while its shadow is drawn; the loader takes it from here
    const m = rock(S), hall = new THREE.Mesh(solid(made.hall), m), spire = new THREE.Mesh(solid(made.spire), m); hall.name = 'drift-hall-rock'; spire.name = 'drift-spire'; g.add(hall, spire); await ctx.breathe(); if (!ctx.alive()) return null; S.add(hall); S.add(spire); await ctx.breathe();
    // what the shadow falls on: the ground, on the land's own points, and the tar as the drift track draws it
    const geos = [], put = (g, on, hall) => { g.setAttribute('aOn', new THREE.BufferAttribute(on, 2)); own.push(g); geos.push({ g, hall }); };
    { const p = landPatch(ctx.land.at, HALL.x, HALL.z, REACH, 2.5, 0.01); p.translate(-place.x, 0, -place.z); p.deleteAttribute('uv'); put(p, Float32Array.from({ length: 2 * p.attributes.position.count }, (_, i) => (i & 1 ? -1 : 1)), true); } await ctx.breathe(); if (!ctx.alive()) return null;
    const pieces = await work('../drift/lay_worker.js', [place.x, 0, place.z]); if (!ctx.alive()) return null;
    // the road's pieces joined, those in the Hall and the rest: the lamps light only the first
    for (const hall of [true, false]) { const some = pieces.filter((q) => { const far = Math.hypot(q.middle[0], q.middle[2]); return far - q.radius < REACH && (q.way === WAYS[0].name && far + q.radius > HALL.r - 15) === hall; }); if (!some.length) continue;
      const n = some.reduce((k, q) => k + q.pos.length / 3, 0), pos = new Float32Array(3 * n), nor = new Float32Array(3 * n), on = new Float32Array(2 * n), index = []; let o = 0; for (const q of some) { pos.set(q.pos, 3 * o); nor.set(q.nor, 3 * o); for (let i = 0; i < q.pos.length / 3; i++) on[2 * (o + i) + 1] = q.lap[4 * i + 2] - Math.abs(q.lap[4 * i]); for (const i of q.index) index.push(o + i); o += q.pos.length / 3; }
      const j = new THREE.BufferGeometry(); j.setAttribute('position', new THREE.BufferAttribute(pos, 3)); j.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); j.setIndex(index); j.computeBoundingSphere(); put(j, on, hall); }
    g.add(sheets(S, geos, 'drift-hall-floor')); night();
    // the lamps themselves: a low steel box at the wall's foot, its glass turned up
    { const all = lampsOf(), box = dressed(new THREE.BoxGeometry(1.7, 0.4, 0.55)), glass = new THREE.PlaneGeometry(1.5, 0.36).rotateX(-Math.PI / 2).translate(0, 0.21, 0), at = (l) => new THREE.Matrix4().makeTranslation(...l.at).multiply(new THREE.Matrix4().makeRotationY(l.yaw)); own.push(box, glass);
      for (const [geo, mat, name] of [[box, kit.surface('painted', { tint: [0.16, 0.15, 0.14] }), 'drift-hall-lamps'], [glass, kit.glow([1, 0.74, 0.46], { power: 5, night: true }), 'drift-hall-lamps-glass']]) { const o = new THREE.InstancedMesh(geo, mat, all.length); all.forEach((l, i) => o.setMatrixAt(i, at(l))); o.name = name; o.userData.noShadow = true; o.computeBoundingSphere(); g.add(o); own.push(o); } }
    await kit.ready(); if (!ctx.alive()) return null; stats.near = { tris: (made.hall.index.length + made.spire.index.length) / 3 + geos.reduce((n, q) => n + q.g.index.count / 3, 0), draws: 4 + geos.length + geos.filter((q) => q.hall).length }; Object.assign(stats, stats.near); return g; };

  const eye = new THREE.Vector3(), middle = new THREE.Vector3(HALL.x, 20, HALL.z);
  return { group, far, near, swap: place.swap, footprints: [{ x: SPIRE.x - place.x, z: SPIRE.z - place.z, r: SPIRE.foot }, ...lampsOf().map((l) => ({ x: l.at[0], z: l.at[2], r: 12 }))], stats, tick(dt, { camera }) { group.visible = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(middle) < SEEN; },
    setSun(s) { dark = s.night > NIGHT[0]; night(); }, dispose() { own.forEach((o) => o.dispose()); } };
}
