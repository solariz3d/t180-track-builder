// app/home/world/outside/desert.js: THE HIGH DESERT, the world round the hub. Every prop is sized from the ruler (sizes.js, in car lengths) and stands
// where scatter.js puts it; this file draws them. three.js WebGPU, one group added to the scene, node materials that do their own light (the sun as a
// Lambert term, the sky as an ambient), as the car park room's outside materials do.
//
//   buildDesert({ scene, toSun, seed, keep, sky })
//     scene    the world's scene: the group is added to it, and (with sky, the default) its backgroundNode becomes this sky and its far ranges
//     toSun    a THREE.Vector3 toward the sun (unit); its height sets the light (sky.js skyAt: night, dusk and noon blended)
//     seed     the scatter's seed (51); keep: m clear round the hub (90)
//     land     the baked land's ArrayBuffer, opened; without it the files beside this one are fetched, all at once, and opened (landfile.js)
//     world    the hub's own record of its world (world.js W: inPass, drawnWhole, camera), or the builder's (app/preview/worldview.js: with busy and rush); without it the page's <t180-world> is asked
//     made     made_ask.js askMade's, where whoever opens the desert has asked for it already; left out, it is asked for here
//     areas    false leaves the nine areas (areas/index.js) out
//     hubSun   hubSun(P, N): the share of the sun the hub's own building lets through at a point (a node). Given, the ground near the hub takes the building's true
//              shadow from it; left out, a plain round one stands in
//     hubLight hubLight(P, N): what the hub's own lamps lay on the land round it (a node, hub/sun.js spillOn); left out, none
//     hubAir   hubAir(dust): told of the dust over the land (dust.js), so the building stands in it too (hub/sun.js takeDust)
//     hubEdge  how far out the hub's own wall and gate reach, m: the pool round its foot keeps off it
//     hubBack  the angle its way out at the back lies on (hub/sizes.js back): the bridge there follows it (areas/protos)
//   returns { group, info, setSun(toSun, moon), dispose, sunAt(P), areas, takesHubSun }      sunAt: the share of the sun the rock lets through at a point (a node); areas: the loader; areas.come() waits until every far version stands; areas.need({ eye, heading, speed, road }) says where somebody flies who needs all of them, so they come in his order (areas/need.js); breathe() and compile(object): a frame let through and shaders built, for whoever builds beside the places once they have begun
//     setSun   moves the sun: the sky, the fog and the light follow, and every mirror is re-aimed (call it when the room's clock moves its sun). setSun(toSun, moon, true), for a
//              step of the running clock: the light now, and what is worked out from it (the mirrors, the areas, the areas' shadows) a piece a frame after it
//
// What is in it, near to far: THE LAND (land.js: level where the hub stands, then gentle ground with dry washes, free-standing buttes, and from 1.5 km the
// canyon's walls in ledges, with gaps to wide floors behind; one surface, one material: sand where it lies flat, banded rock where it is steep, and the
// track from the gate to the gap), creosote, boulders and Joshua trees in groves, fallen rock at the walls' feet; the power plant (a tower with a glowing receiver, its heliostat field in rings, each mirror aimed half way between the sun
// and the receiver, stowed face up when the sun is down, and the plant's fence); the far ranges and the sky painted past them.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import * as S from './sizes.js';
import { rng, tilesOf } from './scatter.js';
import { createBehind } from './behind.js';   // what the rock hides from every eye in the hub
import { createShotSees, roomOf } from './shotsees.js';   // what an idle shot never sees
import { makeShade, drawTiles, roadsKept, joinRoads, roadLift, drawLake, drawRoom, raggedAt } from './landdraw.js';
import { firstOf, roadsHere } from './made.js';
import { askMade, SEED, KEEP } from './made_ask.js';
import { groundOf, mouthsHere } from './ground.js';
import { openRoads } from '../hub/roads_joins.js';
import { openRoadside } from '../roadside/index.js';
import { openCasts } from '../roadside/castshade.js';
import { openStreet } from '../roadside/street.js';
import { openYard } from './yard.js';
import * as roadSkins from '../roadside/skins.js';
import { openRing } from '../roadside/ring/index.js';
import { keptAt, paintOn, comesIn, lightOn, GLOW } from '../roadside/ring/kept.js';
import { linesOn, gives } from '../roadside/ring/ranks.js';
import { drawRiver, riverLook } from './riverwater.js';
import { fallen } from './rivergate.js';
import { AREAS, BESIDE, LAKE } from '../areas/plan.js';
import { loadAreas, ORDER, MODULES } from '../areas/index.js';
import { createNeed, createByView } from '../areas/need.js';
import { protosPlan } from '../areas/protos/plan.js';
import { markOf } from './seen.js';
import { createArrivals } from '../areas/arrive.js';
import { createVeil } from '../areas/veil.js';
import { shot } from '../shotnow.js';
import { createNext } from '../areas/whatnext.js';
import { tellPlace } from '../areas/tell.js';
import { STOPS, ORDER as STOP_ORDER, MODULES as STOP_MODULES } from '../areas/stops/index.js';
import { freeze } from '../still.js';   // still things left alone: three's walk of places passes them by
import { shaderLine } from '../shaderline.js';
import { eyeFor } from '../choosing.js';
import { TODS, skyAt, airNodes } from './sky.js';
import * as LAND from './land.js';
import { openLand, HALVES } from './landfile.js';
import { openPictures, makeSkin, drawnNormal } from './landskin.js';
import { PLANT, plantAt } from './plant.js';
import { wildPlants, openStones } from '../hub/garden_wild.js';
import { openStars } from './stars_draw.js';
import { smallSheet, smallTiles, smallEdge } from './landsmall.js';
import { createTurns, createStep, roomLeft } from './turns.js';
import { afterThis } from '../pageturn.js';
import { eyeRest, holdShaders, nextOf, SHARE } from './shaderhold.js';
import { SHORT, mx_noise_float } from '../noise_short.js';
import { openClearing } from './clearing.js';
import { openTapes } from '../kept/tape.js';
import { openDust } from './dust.js';
import { openBeyond, clearAir, cloudShade, groundOutside } from './beyond.js';
export { TODS, skyAt };
const { Fn, float, vec2, vec3, uniform, positionWorld, positionWorldDirection, cameraPosition, normalize, normalWorld, normalLocal, normalGeometry, positionGeometry, dot, abs, floor, length,
  smoothstep, mix, pow, sin, sign, texture, hash, atan, exp, max, select, attribute, step, reflect } = TSL;

// the sun's travel for a height, on the room's old bearing (in through the -z side and a little the -x): for stills at a set time
export function sunTravel(el) { const h = Math.hypot(0.41, 0.89), e = el * Math.PI / 180; return new THREE.Vector3(0.41 / h * Math.cos(e), -Math.sin(e), 0.89 / h * Math.cos(e)); }
export const HAZE_H = 620, HAZE = 0.52;   // m: how fast the haze thins with height; and how much of the sky table's own there is (dry air: three kilometres still show)
export const HUB_NEAR = 170, HUB_FAR = 210;   // m
export const STOW_EL = 1;   // deg: under this sun height the mirrors lie face up

export { PLANT, plantAt };

const UP = new THREE.Vector3(0, 1, 0), ZF = new THREE.Vector3(0, 0, 1);
const elOf = (v) => Math.asin(Math.max(-1, Math.min(1, v.y))) * 180 / Math.PI;
export async function buildDesert({ scene, toSun: toSunV, seed = SEED, keep = KEEP, sky: ownSky = true, land: landBuf = null, made = null, world = null, areas: wantAreas = true, hubSun = null, hubLight = null, hubAir = null, hubEdge = 0, hubBack = null } = {}) {
  if (!scene || !scene.isScene) throw new Error('desert: needs the scene');
  if (!toSunV || ![toSunV.x, toSunV.y, toSunV.z].every(Number.isFinite)) throw new Error('desert: needs toSun, a finite vector');
  const t0 = performance.now(), R = rng(seed + 7), group = new THREE.Group(); group.name = 'desert';
  // THE LAND AND ALL THAT COMES OUT OF IT THE SAME EVERY TIME: the tiles, the roads, the river, where what stands. A worker has it, from this PC's disk where an earlier opening left it (made_worker.js); given the
  // land's bytes, or where the worker fails, it is worked out here. The stones' masters come beside it; if they cannot be read the desert makes its stones itself, and says so
  const asked = landBuf ? null : made || askMade({ seed, keep }), given = asked && asked.first.catch((e) => { console.error(`the desert is worked out on the page: ${e && e.message || e}`); return null; });
  const [told, pics, stones] = await Promise.all([given, openPictures(), openStones().catch((e) => { console.error(`the desert makes its own stones: ${e && e.message}`); return null; })]);
  const buf = told ? told.land.buffer : landBuf || await Promise.all(HALVES.map(async (n) => { const r = await fetch(new URL(`./${n}`, import.meta.url)); if (!r.ok) throw new Error(`desert: ${n} answered ${r.status}`); return r; })).then(openLand);
  const mouths = mouthsHere(), land = LAND.parseLand(buf, mouths), plant = plantAt(), owned = [], { river, list, tiles: shapes, roads: strips } = told || firstOf({ land, seed, keep, mouths }).kept; if (told) told.land = told.tiles = told.roads = null;   // (the asking is remembered for as long as the desert stands, and its answer with it)
  // nothing wild grows on a road, on ground that was levelled for something, or in a mouth in the rock
  const { taken } = groundOf({ river });
  const yAt = (x, z) => land.at(x, z);

  // THE LIGHT AS UNIFORMS: setSun writes them from skyAt, so the world follows the clock without a rebuild
  const col = () => uniform(new THREE.Color());
  const U = { toSun: uniform(new THREE.Vector3(0, 1, 0)), toSky: uniform(new THREE.Vector3(0, 1, 0)), sunCol: col(), zen: col(), hor: col(), horSun: col(), glow: col(), oAmb: col(), cLit: col(), cShade: col(),
    disc: uniform(0), fogK: uniform(0), oSun: uniform(0), night: uniform(0), sunEl: uniform(0) };
  const C = (k) => vec3(U[k]), toSun = vec3(U.toSun), toSky = vec3(U.toSky), nK = smoothstep(0.6, 1, U.night);

  // THE SKY: zenith to horizon, warmer toward the sun, its glow and disc; a thin cloud dome; by night the stars and the Milky Way (stars_draw.js)
  const air = airNodes(TSL, U), horOf = air.hor;   // the horizon with the sun's glow in it: sky, ranges and haze all fade to the one colour
  const coverOf = (n, el) => smoothstep(0.38, 0.62, n).mul(smoothstep(0.01, 0.12, el)).mul(0.85);
  const thinOf = (d) => { const q = vec2(d.x, d.z).div(d.y.max(0.0).add(0.09)).mul(0.55); return mx_noise_float(vec3(q.mul(1.1), 1.7)).mul(0.55).add(mx_noise_float(vec3(q.mul(2.7), 4.1)).mul(0.3)).add(mx_noise_float(vec3(q.mul(6.3), 8.3)).mul(0.15)); };
  const stars = await openStars({ bodyAt: toSun, clearOf: (d) => float(1).sub(coverOf(thinOf(d), d.y)).mul(nK) }); owned.push(stars);
  const skyWith = (lights) => Fn(([d]) => {
    const el = d.y, cs = dot(d, toSky).max(0);
    let c = mix(air.plain(d), C('zen'), pow(smoothstep(0.0, 0.55, el), float(0.7)));
    c = c.add(air.glow(d)).add(C('glow').mul(smoothstep(0.99975, 0.9999, cs).mul(U.disc)));
    const n = thinOf(d), cover = coverOf(n, el), edge = smoothstep(0.5, 0.2, n).mul(pow(cs, float(3)));
    const clDay = mix(C('cShade'), C('cLit'), cs.mul(0.6).add(0.4)).add(C('glow').mul(edge).mul(0.8)), clNight = vec3(0.012, 0.016, 0.026);
    c = mix(c, mix(clDay, clNight, nK), cover);
    const clear = float(1).sub(cover).mul(nK);
    return c.add(lights(d).mul(smoothstep(0.02, 0.3, el)).mul(clear));
  });
  const skyOf = skyWith(stars.soft), skyBehind = skyWith(stars.milky);   // the sky as water and glass mirror it, its stars soft; and the sky itself, whose stars are drawn over it
  // the far ranges, painted on the horizon in two layers, the far one paler
  const farBand = Fn(([d, c]) => {
    const el = d.y, a = atan(d.z, d.x);
    const r1 = mx_noise_float(vec3(a.mul(3.1), 2.0, 0)).mul(0.5).add(0.5).mul(0.045).add(mx_noise_float(vec3(a.mul(11), 5.0, 0)).mul(0.008)).add(0.004);
    const r2 = mx_noise_float(vec3(a.mul(5.3), 9.0, 0)).mul(0.5).add(0.5).mul(0.028).add(mx_noise_float(vec3(a.mul(19), 3.0, 0)).mul(0.005)).sub(0.002);
    const h = horOf(d), foot = smoothstep(0.045, 0.0, el).mul(0.6), far = mix(mix(h, C('zen'), 0.25).mul(mix(float(0.86), float(0.72), nK)), h, foot), near = mix(mix(mix(h, vec3(0.32, 0.2, 0.15).mul(U.oSun.mul(0.25).add(0.15)), 0.45), h.mul(0.55), nK), h, foot);   // by night the near one is dark against the far one, and has no colour of its own
    // as the eye climbs to the rim they give way to the mountains that stand out there (beyond.js), in the same metres of height; under the horizon there is only haze
    const low = float(1).sub(clearAir(TSL, cameraPosition.y)), ranged = select(el.lessThan(r2), near, select(el.lessThan(r1), far, c));
    return mix(mix(c, h, smoothstep(0.012, 0.0, el)), ranged, low);
  });
  const dust = openDust({ U, pics }); if (hubAir) hubAir(dust);   // low over the ground; the building stands in the same (hub/sun.js)
  const prevBg = scene.backgroundNode;
  if (ownSky) scene.backgroundNode = Fn(() => { const d = normalize(positionWorldDirection); return dust.sky(farBand(d, skyBehind(d)), d); })();

  // THE FOG: toward the horizon's colour in the eye's direction, the air's own thickness summed from the eye to the point (it thins with height); THE LIGHT: the sun as a Lambert term, the sky as an ambient
  // an eye that has climbed to the rim sees on, as over a high desert: the air near it is thinner, and past CLEAR_FROM m the way counts for an eighth, or all that lies out there (beyond.js) would be one grey
  const CLEAR_FROM = 4000, highUp = clearAir(TSL, cameraPosition.y);
  const hazeOnly = (P) => { const way = length(P.sub(cameraPosition)), dist = way.sub(way.mul(0.4).add(way.sub(CLEAR_FROM).max(0).mul(0.48)).mul(highUp)), y0 = cameraPosition.y.max(0).div(HAZE_H), y1 = P.y.max(0).div(HAZE_H), dy = y1.sub(y0), hK = select(abs(dy).lessThan(0.01), exp(y0.negate()), exp(y0.negate()).sub(exp(y1.negate())).div(select(abs(dy).lessThan(0.01), float(1), dy))).mul(HAZE).mul(dust.plain);
    return float(1).sub(exp(dist.mul(U.fogK.negate()).mul(hK))); };
  const haze = (P) => float(1).sub(float(1).sub(hazeOnly(P)).mul(float(1).sub(dust.share(P))));   // for whoever asks how much is hidden
  const fog = (c, P) => dust.over(mix(c, horOf(normalize(P.sub(cameraPosition))), hazeOnly(P)), P);
  // the land's own shade (landdraw.js): the rock's shadow for this sun, and how much sky a place sees. The hub throws its own on the ground round it
  const shade = makeShade(land, hubSun ? [] : [{ x: 0, z: 0, r: 52, top: 13 }]), ring = openRing({ land, hubEdge, hubBack }), clouds = cloudShade(pics), underAll = ring.over(shade.of, U), thrown = openCasts({ sun: U.toSun.value, night: U.night }), shadeOf = (P) => { const s = underAll(P); return vec2(s.x.mul(clouds(P)).mul(thrown.at(P)), s.y); }; owned.push(thrown);   // the loop over the drive throws its own shadow (roadside/ring/), and the clouds theirs
  // the building's own shadow, asked of the building: whole to HUB_NEAR, gone by HUB_FAR
  const underHub = (P, N) => (hubSun ? mix(hubSun(P, N), float(1), smoothstep(HUB_NEAR, HUB_FAR, length(P.xz))) : float(1));
  const street = openStreet({ U }); owned.push(street);   // the street lamps, for whatever lies near one
  const yard = openYard({ U }); owned.push(yard);   // the places' own lamps, for the land and what is part of it
  const litBy = (dim, lamps) => (alb, N, P = positionWorld, s = shadeOf(P)) => {
    return alb.mul(air.amb(N, s).mul(dim(P)).add(C('sunCol').mul(U.oSun).mul(dot(N, toSun).max(0)).mul(s.x).mul(underHub(P, N))).add(hubLight ? hubLight(P, N) : vec3(0)).add(lamps ? street.on(P, N) : vec3(0))); };
  const lit = litBy(ring.dim, true), litBare = litBy(() => float(1), false);   // the second for the Ring itself: its own points keep how dark they are, and its green its nearest lamp
  const onLand = (alb, N, P = positionWorld, s = shadeOf(P)) => lit(alb, N, P, s).add(alb.mul(yard.on(P, N)));
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; owned.push(m); return m; };
  const tone = () => hash(attribute('aIdx', 'uint').add(seed * 131));   // one random per instance, in [0, 1], by its index in its whole set

  // ---- the land: sand, rubble and bedded rock from scans (landskin.js) ----
  const landAlb = makeSkin({ pics }), pastWall = groundOutside(pics);
  // A light from high up hardly touches a ripple's slopes. The winter sun stands at 22 deg and draws them; a full moon stands at 65 and leaves the sand one flat tone. So by night
  // what lies flat is shaded as steep as it would look under a moon no higher than 29 deg (RAKE its height over its distance); level sand keeps its light, and the walls theirs
  const RAKE = 0.55, raked = (N, Ng) => { const k = mix(float(1), toSun.y.div(length(toSun.xz).max(0.05)).div(RAKE).clamp(1, 4), nK.mul(smoothstep(0.72, 0.93, Ng.y))); return normalize(vec3(N.x.mul(k), N.y, N.z.mul(k))); };
  const cover = attribute('aCover', 'vec4').xy, landColour = () => { const P = positionWorld, Ng = drawnNormal(normalize(attribute('aNor', 'vec4').xyz), attribute('aNor', 'vec4').w), k = landAlb(P, Ng, cover); const alb = pastWall(k.alb.mul(k.ao), P, Ng).toVar(); return fog(lit(alb, raked(k.N, Ng), P).add(alb.mul(yard.on(P, k.N))), P); };
  const landMat = basic(); landMat.colorNode = Fn(() => landColour())();
  const mouthMat = basic(); mouthMat.colorNode = Fn(() => { const P = positionWorld; const ragged = raggedAt(P); for (const m of mouths) TSL.Discard(m.hole(P, ragged)); return landColour(); })();
  // THE LAND ONCE MORE, SMALL, for the place that keeps it (areas/well/): at (x, y, z) in the world, k of its size, cut off at `reach` metres of the large one from the middle and open inside `open`. Its colours are
  // worked out where the large one lies and as from as much farther off; its rocks' shadows are the large ones', for it is the same sun over the same shape; and over both lies the light of the place it is in
  const small = async ({ at, k, reach, open = 0, space, geometry }) => { const mid = vec3(...at), far = (P) => P.sub(mid).div(k), eye = far(cameraPosition), m = basic();
    m.colorNode = Fn(() => { const P = positionWorld, B = TSL.positionLocal.add(far(TSL.modelWorldMatrix.mul(TSL.vec4(0, 0, 0, 1)).xyz)).toVar(), r = length(B.xz); TSL.Discard(r.greaterThan(reach).or(r.lessThan(open)));
      const Ng = drawnNormal(normalize(attribute('aNor', 'vec4').xyz), attribute('aNor', 'vec4').w), q = landAlb(B, Ng, cover, false, eye); return fog(lit(q.alb.mul(q.ao), raked(q.N, Ng), P, shadeOf(P).mul(shade.of(B))), P); })();
    const from = new THREE.Vector3(...at), e = new THREE.Vector3(), geo = await smallSheet({ land, mat: m, reach, space, geometry, breathe: frame }), edge = smallEdge({ land, mat: m, reach }); geos.push(geo.geometry, edge.geometry);
    return { sheet: geo, edge, tiles: () => smallTiles({ land, mat: m, reach, breathe: frame }), eyeOf: (camera) => e.setFromMatrixPosition(camera.matrixWorld).sub(from).divideScalar(k), eye, large: far, shadeOf: (P, B) => shadeOf(P).mul(shade.of(B)), roads: () => allRoads.map((R) => ({ rows: bedRows.get(R.name), half: R.w / 2, paved: R.kind === 'paved' })).filter((r) => r.rows), read: () => bedRows.clear() }; };
  const drawn = drawTiles({ land, mat: landMat, mouthMat, mouths, shapes }), geos = [], ground = drawn.group; group.add(ground);
  // past the tiles the desert runs on to the mountains (beyond.js); seen from the rim only, so its shader is built with the areas' (startAreas)
  const beyond = openBeyond({ land, basic, skin: landAlb, pics, clouds, ground: pastWall, light: { U, lit, haze, hor: horOf, shadeOf, raked, nK } });

  // ---- the roads: old tar and packed earth, in the surface every road here has (hub/roads_surface.js). See-through where sand lies on them, so the land shows ----
  const allRoads = roadsHere(), beside = openRoadside({ land, roads: allRoads, basic, light: { U, lit, fog, haze, shadeOf, skyOf, skin: landAlb }, landMat, pics, skins: roadSkins, hubEdge, thrown });   // what stands beside them, and its lamps' light on them; made once the hub is drawn (startAreas)
  const bedRows = new Map();   // the rows each road is drawn by, kept till the small desert has read them (small, above)
  const roadLook = openRoads(), roads = new THREE.Group(); roads.name = 'desert-roads'; group.add(roads); owned.push(roadLook);
  for (const paved of [false, true]) { const m = basic(); m.positionNode = roadLift(); m.transparent = true; m.depthWrite = false;
    m.colorNode = Fn(() => { const P = positionWorld, R = attribute('aRoad', 'vec4'), K = paved ? keptAt(P) : null, D = attribute('aDress', 'vec4'), rank = paved ? attribute('aRank', 'vec4') : null, own = K && paintOn(K, hubEdge), lines = K && linesOn(R, D.x, rank).mul(float(1).sub(K.kept)), k = roadLook.look({ P, N: normalize(normalWorld), v: R.x, s: R.y, half: R.z, paved, end: smoothstep(5, 0, R.w), ...(K ? { drive: K.kept, kept: max(K.kept, rank.x), sand: rank.y.mul(float(1).sub(K.kept)), gravel: attribute('aSide', 'vec2').y, paint: max(own.xy, lines.xy), middle: mix(lines.z, own.z, step(0.001, own.x)) } : {}) }); if (K) k.alpha = k.alpha.mul(gives(rank)).mul(comesIn(K.d, hubEdge).max(step(8, abs(K.v))).max(step(K.d, 0)));   // the drive's tar comes in over the hub's own lane between the gate's piers
      const c = onLand(k.alb, k.N, P); return TSL.vec4(fog(K ? c.add(k.alb.mul(vec3(...GLOW).mul(lightOn(K)).mul(smoothstep(0.35, 0.8, U.night)))) : c, P), k.alpha); })();
    const { group: some, rows } = roadsKept(strips[paved ? 1 : 0], m); for (const [name, r] of rows) bedRows.set(name, r); some.children.forEach((o) => { geos.push(o.geometry); o.renderOrder = 0.95 + 0.5 * (o.renderOrder - 0.05); }); roads.add(some); }   // over an area's scanned ground (0), under its shadows (1)

  // ---- water: this sky in it, broken by small ripples that flatten out far off, over its own colour. For the lake here and for the areas' pools and channels ----
  const wave = TSL.time.mul(0.35);
  // what water shows along v from the eye, its surface turned to N: how much of it is mirror, what stands in the mirror, and its own colour
  const mirror = (P, v, N, sh, colour) => { const r = reflect(v, N), up = vec3(r.x, r.y.abs(), r.z), face = float(0.02).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.98));
    // low in the mirror stands the shore, not the sky: as much of it as the place's own sky is hidden
    const wall = lit(vec3(0.42, 0.18, 0.10), normalize(vec3(r.x.negate(), 0.2, r.z.negate())), P.add(vec3(0, 60, 0))), low = smoothstep(float(1).sub(sh.y).mul(1.5).add(0.02), 0.0, up.y).mul(smoothstep(0.985, 0.85, sh.y));
    return { face, mirror: mix(skyOf(up), wall.mul(0.5), low.mul(0.55)).add(C('sunCol').mul(U.oSun).mul(pow(dot(up, toSun).max(0), float(420))).mul(5).mul(sh.x)), deep: colour.mul(C('oAmb').mul(sh.y).mul(1.3).add(C('sunCol').mul(U.oSun).mul(sh.x).mul(toSun.y.max(0)).mul(0.6))) }; };
  const water = ({ colour = [0.035, 0.095, 0.085], ripple = 1, clip = null } = {}) => { const m = basic(), own = uniform(new THREE.Vector4(...colour, ripple));   // its colour and its ripple are handed over and not written in: one shader for every water that is not cut
    m.colorNode = Fn(() => { const P = positionWorld, V = P.sub(cameraPosition), d = length(V), v = V.div(d), q = P.xz; if (clip) TSL.Discard(clip(P));
      const a = own.w.mul(float(0.055).div(float(1).add(d.mul(0.0035)))), nx = mx_noise_float(vec3(q.mul(0.33), wave)).add(mx_noise_float(vec3(q.mul(1.3), wave.mul(1.7))).mul(0.5)), nz = mx_noise_float(vec3(q.mul(0.33).add(31), wave)).add(mx_noise_float(vec3(q.mul(1.3).add(17), wave.mul(1.7))).mul(0.5));
      const N = normalize(vec3(nx.mul(a), 1, nz.mul(a))), w = mirror(P, v, N, shadeOf(P), own.xyz);
      return fog(mix(w.deep, w.mirror, w.face), P); })(); return m; };
  const damPlace = AREAS.dam, damFace = (P) => { const h = damPlace.heading * Math.PI / 180, x = P.x.sub(damPlace.x), z = P.z.sub(damPlace.z), out = x.mul(Math.cos(h)).add(z.mul(Math.sin(h))), side = x.mul(Math.sin(h)).sub(z.mul(Math.cos(h)));
    return out.greaterThan(damPlace.arch.zc - damPlace.arch.r - 8).and(length(vec2(side, out.sub(damPlace.arch.zc))).lessThan(damPlace.arch.r - 1)); };   // it ends at the dam's own face
  const lake = drawLake({ lake: LAKE, mat: water({ clip: damFace }) }); geos.push(lake.geometry); group.add(lake);
  // the river: the same water with a current in it, see-through over its shallows, under the roads that cross it (riverwater.js)
  const riverSheet = drawRiver({ laid: river, mat: (() => { const m = basic(); m.positionNode = roadLift(); m.transparent = true; m.depthWrite = false; m.colorNode = Fn(() => { const w = riverLook({ mirror, fog, lit, shadeOf, night: U.night }); return TSL.vec4(w.colour, w.alpha); })(); return m; })() }); riverSheet.children.forEach((q) => geos.push(q.geometry)); group.add(riverSheet);

  // ---- the rooms behind the mouths: the land's own rock, lit by what comes in at the mouth or down the shaft ----
  const rooms = {}; for (const m of mouths) { const mat = basic(); mat.side = THREE.DoubleSide;
    mat.colorNode = Fn(() => { const P = positionWorld, N0 = normalize(normalWorld), k = landAlb(P, N0, vec2(0, 0)); TSL.Discard(m.place.shaft ? m.local(P).y.greaterThan(12).and(length(vec2(m.local(P).x.sub(m.place.shaft.x), m.local(P).z.sub(m.place.shaft.z))).lessThan(m.place.shaft.r)) : float(0).greaterThan(1));
      const inSun = m.sun(P, toSun), open = m.sky(P), bounce = vec3(0.30, 0.15, 0.08).mul(mix(vec3(1), C('sunCol'), U.night)).mul(U.oSun).mul(open).mul(0.55);
      return fog(k.alb.mul(C('oAmb').mul(open).add(bounce).add(C('sunCol').mul(U.oSun).mul(dot(k.N, toSun).max(0)).mul(inSun))), P); })();
    const g = drawRoom({ mouth: m, mat }); g.traverse((o) => { if (o.isMesh) geos.push(o.geometry); }); group.add(g); rooms[m.place.name] = g; }
  { const mat = basic(), g = fallen(); mat.colorNode = Fn(() => { const P = positionWorld, k = landAlb(P, normalize(normalWorld), vec2(0, 0)); return fog(lit(k.alb.mul(k.ao), k.N, P), P); })(); geos.push(g); group.add(rooms['fallen rocks'] = new THREE.Mesh(g, mat)); rooms['fallen rocks'].name = 'desert-fallen-rocks'; }   // before the river's mouth (rivergate.js); they come in with the rooms

  // THE MOUTHS OPEN LATE. The nearest is 1.8 km from the hub, and their shaders and their rooms' are among the longest to build, so the hub opens with plain rock
  // in them; startAreas builds the shaders off the frame and then opens them
  const mouthTiles = []; ground.traverse((o) => { if (o.material === mouthMat) mouthTiles.push(o); });
  for (const o of mouthTiles) o.material = landMat; for (const n in rooms) rooms[n].removeFromParent();
  const openMouths = async (compile) => { const t = new THREE.Group(); for (const o of mouthTiles) { const c = new THREE.Mesh(o.geometry, mouthMat); c.position.copy(o.position); t.add(c); } const all = [t, ...Object.values(rooms)].map((o) => () => { o.updateMatrixWorld(true); return compile(o); }); if (rushing()) await Promise.all(all.map((f) => f())); else for (const f of all) await f(); if (gone) return;   // out of the scene while they build, as the areas are
    for (const o of mouthTiles) o.material = mouthMat; for (const n in rooms) group.add(rooms[n]); };

  // ---- instancing: each set split into polar tiles round the hub (scatter.js tilesOf), one InstancedMesh per tile, culled by its own bounds, so
  // the sectors outside the camera's view are not drawn. Each tile's geometry shares its shape's buffers and adds aIdx, every instance's index in
  // its whole set, so its tone is the same in any tile. All the tiles of a material share one shader and pipeline; three's compileAsync culls as
  // a frame does, so the smallest tile of each material is never culled (tiles, below), and the hub's compile builds every material's pipeline
  // whichever way its camera faces at the open ----
  const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), E = new THREE.Euler(), Pv = new THREE.Vector3(), Sv = new THREE.Vector3();
  const tiles = [];
  const fill = (set, { im, idx }) => { for (let j = 0; j < idx.length; j++) { set(idx[j]); im.setMatrixAt(j, M4.compose(Pv, Qn, Sv)); }
    im.instanceMatrix.needsUpdate = true; im.boundingSphere = null; im.boundingBox = null; };   // the bounds follow the matrices
  const instanced = (geo, mat, pts, set, name) => {
    if (!geos.includes(geo)) geos.push(geo);
    return tilesOf(pts).map((idx, t) => {
      const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); if (geo.index) g.setIndex(geo.index);
      g.setAttribute('aIdx', new THREE.InstancedBufferAttribute(Uint32Array.from(idx), 1)); geos.push(g);
      const tile = { im: new THREE.InstancedMesh(g, mat, idx.length), idx }; fill(set, tile);
      tile.im.name = `${name}-${t}`; group.add(tile.im); tiles.push(tile); return tile;
    });
  };
  const yawOnly = (y) => Qn.setFromEuler(E.set(0, y, 0));
  const y0 = plant.y;   // the plant's level ground; everything else stands on the land's own height

  // ---- the wild plants, the stones and the fallen rock (hub/garden_wild.js) ----
  const inFence = (x, z) => Math.hypot(x - plant.x, z - plant.z) < plant.r + 27, stands = (x, z) => !inFence(x, z) && (Math.hypot(x, z) > LAND.PATH.r1 || Math.abs(LAND.pathOff(x, z)) > LAND.PATH.half + 1.5) && land.normalAt(x, z)[1] > 0.9 && !taken(x, z);
  const wild = wildPlants({ seed, keep, list, stands, land, yAt, light: { U, lit, fog, shadeOf, skin: landAlb }, basic, group, tiles, geos, owned, stones });

  // ---- the plant: the tower, the receiver near its top (bright while the sun is up), a red light over it by night ----
  const [towerH] = S.m('tower', 'h'), [recH] = S.m('tower', 'receiver'), [footR] = S.m('tower', 'foot'), [topR] = S.m('tower', 'top');
  const recTop = towerH - 4, recBot = recTop - recH;
  const towerMat = basic();
  towerMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), y = P.y.sub(y0);
    const conc = vec3(0.45, 0.43, 0.4).mul(float(0.9).add(mx_noise_float(P.mul(0.07)).mul(0.08)));
    const rec = smoothstep(recBot - 1, recBot + 1, y).mul(step(y, recTop)), hot = vec3(4.0, 3.4, 2.4).mul(mix(float(0.08), float(1.4), smoothstep(0, 0.3, U.oSun).mul(float(1).sub(nK))));
    const beacon = step(towerH - 1.5, y).mul(step(0.3, U.night));
    return fog(lit(conc, N).add(hot.mul(rec)).add(vec3(3, 0.15, 0.08).mul(beacon)), P); })();
  const towerGeo = new THREE.CylinderGeometry(topR, footR, towerH, 24, 1).translate(0, towerH / 2, 0); geos.push(towerGeo);
  const tower = new THREE.Mesh(towerGeo, towerMat); tower.position.set(plant.x, y0, plant.z); tower.name = 'desert-tower'; group.add(tower);
  const oldPlant = [tower];

  // ---- the heliostats: each mirror's normal half way between the sun and the receiver (face up when the sun is down), on its post ----
  const [mW] = S.m('heliostat', 'w'), [mH] = S.m('heliostat', 'h'), [pivot] = S.m('heliostat', 'pivot'), [postD] = S.m('heliostat', 'post');
  const aim = new THREE.Vector3(), sunV = new THREE.Vector3(), Nm = new THREE.Vector3(), recY = y0 + (recBot + recTop) / 2;
  const Xm = new THREE.Vector3(), Ym = new THREE.Vector3(), Mb = new THREE.Matrix4();
  // an azimuth-elevation mount: the mirror's width stays level and only its face tilts (setFromUnitVectors alone rolls it into a diamond)
  const mountTo = (n) => { Xm.crossVectors(UP, n); if (Xm.lengthSq() < 1e-8) return Qn.setFromUnitVectors(ZF, n);
    Xm.normalize(); Ym.crossVectors(n, Xm); return Qn.setFromRotationMatrix(Mb.makeBasis(Xm, Ym, n)); };
  const mirrorMat = basic();
  mirrorMat.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), V = normalize(P.sub(cameraPosition)), Rv = reflect(V, N);
    const glass = skyOf(vec3(Rv.x, Rv.y.abs(), Rv.z)).mul(0.85).add(C('sunCol').mul(pow(dot(Rv, toSun).max(0), float(60)).mul(U.oSun).mul(2.3)));
    return fog(select(normalLocal.z.greaterThan(0.5), glass, lit(vec3(0.3, 0.3, 0.32), N)), P); })();
  const mirrorGeo = new THREE.BoxGeometry(1, 1, 1), MIRROR_D = 0.15;   // its face is +z; the panel and its frame 0.15 m deep
  const aimMirror = (i) => { const [x, z] = list.field[i];
    if (elOf(sunV) < STOW_EL) Nm.copy(UP); else { aim.set(plant.x - x, recY - (y0 + pivot), plant.z - z).normalize(); Nm.copy(aim).add(sunV).normalize(); }
    mountTo(Nm); Pv.set(x, y0 + pivot, z); Sv.set(mW, mH, MIRROR_D); };
  sunV.copy(toSunV).normalize();
  const mirrors = instanced(mirrorGeo, mirrorMat, list.field, aimMirror, 'desert-heliostats'); let oldShown = true;
  const steelMat = basic();
  steelMat.colorNode = Fn(() => fog(lit(vec3(0.42, 0.42, 0.44), normalize(normalWorld)), positionWorld))();
  const postGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1).translate(0, 0.5, 0);
  instanced(postGeo, steelMat, list.field, (i) => { const [x, z] = list.field[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(postD, pivot, postD); }, 'desert-posts').forEach((t) => oldPlant.push(t.im)); mirrors.forEach((t) => oldPlant.push(t.im));
  // the plant's fence: its posts (the wire is left out: a strand a few mm thick would only flicker at these distances)
  const fenceGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1).translate(0, 0.5, 0), [fpH] = S.m('fencePost', 'h');
  instanced(fenceGeo, steelMat, list.fence, (i) => { const [x, z] = list.fence[i]; Pv.set(x, y0, z); Qn.identity(); Sv.set(0.1, fpH, 0.1); }, 'desert-fence').forEach((t) => oldPlant.push(t.im));
  // the solar tower's area calls this when its own stands: the plain tower, its mirrors and its fence go
  const dropPlant = () => { oldShown = false; oldPlant.forEach((o) => { o.visible = false; }); };

  // the never-culled tile of each material (instancing, above): its smallest
  const least = new Map(); for (const t of tiles) { const b = least.get(t.im.material); if (!b || t.idx.length < b.idx.length) least.set(t.im.material, t); }
  for (const t of tiles) t.im.frustumCulled = least.get(t.im.material) !== t;

  // ---- the sun: the uniforms from skyAt, the mirrors re-aimed ----
  let lastEl = null, loader = null, need = null, cued = null, kit = null, askAt = 0, heldAt = null;
  const sunNow = () => ({ dir: sunV.clone(), el: lastEl ?? elOf(sunV), night: U.night.value });
  // the one light that throws shadows: the sun, and after dark the moon if it is given ({ dir: [x, y, z], col: [r, g, b], full }, its light on a face square to it, and how full and high it is).
  // It is handed on in the sun's own uniforms, so the land, the kit's pieces and their shadows all take it; the mirrors and trackers keep the sun
  const keyV = new THREE.Vector3();
  let toAim = [], kitWaits = false;   // of a step of the clock: the plain mirrors still to be aimed, and whether the kit's shadows are still to follow
  const setSun = (v, moon = null, soon = false) => {
    if (moon && !(Array.isArray(moon.dir) && Array.isArray(moon.col) && [...moon.dir, ...moon.col].every(Number.isFinite) && Math.hypot(...moon.dir) > 0)) throw new Error('desert: the moon needs a finite dir and col');
    if (!v || ![v.x, v.y, v.z].every(Number.isFinite) || v.lengthSq() === 0) throw new Error('desert: setSun needs a finite, non-zero vector');
    sunV.copy(v).normalize(); const el = elOf(sunV), k = skyAt(el, moon && Number.isFinite(moon.full) ? moon.full : 1);
    const lum = moon ? Math.max(...moon.col) : 0, byMoon = lum > 0; if (byMoon) keyV.set(...moon.dir).normalize(); else keyV.copy(sunV);
    shade.setSun(keyV); U.sunEl.value = el; askAt = 0;
    U.toSun.value.copy(keyV); U.toSky.value.copy(sunV); U.sunCol.value.setRGB(...(byMoon ? moon.col.map((c) => c / lum) : k.sunCol));
    for (const f of ['zen', 'hor', 'horSun', 'glow', 'oAmb', 'cLit', 'cShade']) U[f].value.setRGB(...k[f]);
    for (const f of ['disc', 'fogK', 'oSun', 'night']) U[f].value = k[f];
    toAim = soon && oldShown ? [...mirrors] : []; if (oldShown && !soon) mirrors.forEach((t) => fill(aimMirror, t)); lastEl = el; if (byMoon) U.oSun.value = lum;
    if (loader) loader.setSun(sunNow(), soon); kitWaits = soon; if (kit && !soon) kit.setSun(keyV);
    return +el.toFixed(2);
  };
  // the rest of a step, a piece a frame; the kit's shadows last, once all that throws one is turned
  const follow = () => { if (toAim.length) { const t = toAim.pop(); if (oldShown) fill(aimMirror, t); return; } if (kitWaits && !(loader && loader.turning())) { kitWaits = false; if (kit) kit.setSun(keyV); } };
  setSun(toSunV);
  // the stars turn by the hub's clock, which is the PC's unless it is held at a date (W.solar.clock): asked once a second, and at once when the light changes
  const turnStars = (now) => {
    if (now >= askAt) { askAt = now + 1000; const W = host(), t = W && W.solar && W.solar.sky ? Date.parse(W.solar.sky().clock) : NaN; heldAt = Number.isFinite(t) && Math.abs(t - Date.now()) > 5000 ? t : null; }
    stars.show(U.night.value > 0.6); if (stars.mesh.visible) stars.turnTo(new Date(heldAt ?? Date.now())); };

  if (ownSky) group.add(stars.mesh);
  scene.add(group);
  // STILL THINGS (still.js): what the desert itself stands on the land never moves (found in flight, with the clock run through a day), so three's
  // walk of places passes it by: the roads, the lake, the tower, the tiles of plants and stones. Left to the walk: the land, whose tiles come and go
  // with the eye, the plants kept near the eye, the rooms in the rock (an area may aim a thing in one), and the areas, which the loader settles one by one
  const stays = (o) => o !== ground && !/^wild-near-/.test(o.name || '');
  for (const o of group.children) if (stays(o)) freeze(o);

  // ---- each frame: the land's detail by where the eye is, a slice of the shadow if the clock moved; and, once the hub is drawing, the nine areas (areas/index.js) ----
  let gone = false, last = 0, lastF = -1; const was = scene.onBeforeRender, host = () => world || (typeof document !== 'undefined' && (document.querySelector('t180-world') || {}).W) || null, eyeNow = new THREE.Vector3();
  const nextFrame = () => new Promise((r) => (document.visibilityState === 'visible' ? requestAnimationFrame(() => r()) : setTimeout(r, 30)));
  // FLAT OUT. As a rule each step of the work out here waits for a frame of its own, and most of the time the places take to come in is that waiting. Where nobody needs the frames yet
  // (W.rush: the builder, until its world stands) the steps run on, RUSH ms together, and between two such runs the page gets its turn: it draws and hears his hand, and no frame is waited for
  const RUSH = 12, rushing = () => { const W = host(); return !!(W && ((W.rush && W.rush()) || (W.covered && W.covered()))); }; let ranFrom = 0;   // (covered: the hub's intro still lies over it all)
  const turnOfPage = () => new Promise((r) => afterThis(() => { ranFrom = performance.now(); r(); }));
  // the page's turn alone does not bring a picture for as long as there is work: every SEEN ms one is waited for, so he sees the places come and can be heard;
  // and after any one step longer than LONG, or two of them on end would be one stop
  const SEEN = 120, LONG = 50; let seenAt = 0; const aPicture = () => nextFrame().then(() => { seenAt = ranFrom = performance.now(); });
  // ONE LINE FOR ALL THAT IS MADE OUT HERE (turns.js): its pieces go one at a time, after the drawing, until ROOM ms of the frame are used
  // The hub's car turns on its table the whole time, and it is what one looks at: while it does (W.turning) the room is what the drawing leaves until the screen's next step (roomLeft), the pieces are short, and a frame
  // that leaves nothing is let go by, MISSES of them on end. The far places take longer for it
  const MISSES = 1, turning = () => { const W = host(); return !!(W && W.turning && W.turning()); }, pulse = createStep();
  const ROOM = 5, PIECE = 2, LEAST = 1.5;   // ms of a frame, from its beginning, in which the next piece may still begin; how long one piece may take while the eye rests; and the work a frame does then even where the drawing has used up ROOM
  const turns = createTurns({ now: () => performance.now(), room: (used) => (turning() ? roomLeft(used, pulse.ms()) : ROOM), least: () => (resting() && !turning() ? LEAST : 0), misses: () => (turning() ? MISSES : 0), after: afterThis,
    frame: (f) => { const W = host(), ask = () => (document.visibilityState === 'visible' ? requestAnimationFrame((t) => { pulse.saw(t); f(t); }) : setTimeout(() => f(performance.now()), 30)); const go = () => { const stop = (W && (W.away || W.flight || W.carFirst)) || null; if (stop) stop.then(go, go); else ask(); }; go(); } });   // (away: a race has the card, and nothing more is made until it is over; flight: the camera is on its way to a car, below; carFirst: the car he picked is made ready, and nothing else is begun)
  // WHILE THE CAMERA FLIES (W.flight: null, or a promise that is done when it lands) nothing is made: the line above stands, no compile begins, the one under way rests between two stages, and no shader that waits goes to the card
  const flight = () => { const W = host(); return (W && W.flight) || null; }, held = () => { const W = host(); return (W && (W.flight || W.carFirst)) || null; }, landed = async () => { while (held() && !gone) await held().catch(() => {}); };
  const frame = () => (!rushing() ? turns.next() : performance.now() - ranFrom < RUSH ? Promise.resolve() : performance.now() - seenAt > SEEN || performance.now() - ranFrom > LONG ? aPicture() : turnOfPage());
  // how long a piece of a place's own work may take before it asks for a frame, ms: short while the eye moves or turns, when a late frame is seen; PIECE once it has RESTED
  const RESTED = 500 /* ms */, eyeWas = new THREE.Matrix4(); const eye = eyeRest({ long: RESTED }), resting = () => { const W = host(); return eye.still() && !(W && W.busy && W.busy()); }; frame.spell = () => (rushing() ? RUSH : resting() && !turning() ? PIECE : 1);   // busy: a page whose hand is at work while its eye stands still (the builder)
  // A PLACE'S SHADERS ARE BUILT A FEW AT A TIME (shaderline.js): each takes a processor of the PC while it is built, and a frame is late when none is left. FEW while nothing moves, one fewer while
  // the eye does. Three itself asks for sixteen, and even twice FEW stopped the page for up to 0.4 s with nobody moving. And the next place is made while the last one's shaders are built (ahead),
  // unless it is he who moves the eye, and not the idle cameras: on a drive as the places came in that gave two to four times the late frames, and no place sooner
  // SEVERAL PLACES WAIT AT ONCE, SIDE of them while nobody moves the eye, their things a compile together (compileLine): one at a time each waited for its own slowest shader, and of the FEW that may be
  // built side by side hardly two were
  const wanted = () => { const W = host(); return W && W.asked && W.asked() ? 'protos' : null; };   // the place whose shaders go before all others
  const FEW = Math.max(1, Math.min(4, Math.floor(((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) / 4))); let shaders = null;
  const MANY = Math.max(FEW, Math.min(16, Math.floor(((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4) / 2)));   // flat out: half the PC's processors, and no more than three asks for
  const idling = () => { const W = host(); return !!(W && ((W.idle && W.idle.state().state === 'run') || (W.looking && W.looking()))); }, atOnce = () => (flight() ? 0 : rushing() ? MANY : turning() && !awaited() ? 1 : resting() ? FEW : Math.max(1, FEW - 1));
  // ONE WHILE SOMETHING TURNS BEFORE THE EYE. A shader being built holds up the browser's own threads, with nothing of the page's to show for it: on a busy PC a frame over 25 ms came fourteen times as often beside one as with none.
  // Side by side they come no more often but longer (over 50 ms: 14 with FEW, 5 with one, in as many seconds), and each takes nearly twice as long. But a place he has asked to be taken to is waited for, and so is a car that is still made ready there (W.asked, where the world has it)
  const awaited = () => { const W = host(); return !!(W && W.asked && W.asked()) || (bound !== null && !!loader && !loader.stands(bound)); };
  // SHADERS TOGETHER. One compile runs at a time (three keeps its state in one field), and each waits for its slowest shader. Flat out, what is asked for while one runs goes into the next as one
  // compile, SIDE things of it, so the slow ones of many places are built side by side. If such a one fails, each is tried alone, so only the place at fault is left out
  const besides = () => rushing() || resting() || idling();   // whether work out here may run beside other work: not while it is he who moves
  const SIDE = 6;   // things in one compile: all of them are shown only when the slowest is done, so with many more he would see nothing for half a minute and then everything
  // WHAT STANDS BEFORE THE HUB GOES FIRST: the roads' sides and the Ring (alongRoads) are asked for ahead of every place that waits, by themselves, and until they stand a compile takes FIRST things
  // of the places and no more, for they wait out the one under way each time they ask
  const FIRST = 2; let before = true;
  let card = null, hold = null; const line = []; let compiling = false;
  const compileThese = (objs) => { const W = host(), eye = (W && W.camera) || camNow, cull = []; let all = objs[0]; for (const obj of objs) obj.traverse((o) => { if (o.frustumCulled) { cull.push(o); o.frustumCulled = false; } });
    if (objs.length > 1) { all = new THREE.Group(); all.matrixWorldAutoUpdate = false; all.children = objs; }   // (a list for the compile to walk: none of them changes its parent)
    const run = () => { if (objs.length > 1) for (const o of objs) o.updateMatrixWorld(); return card.compileAsync(all, eye, scene); }, go = () => (W && W.inPass ? W.inPass(run) : run()); return (hold ? hold.during(go) : go()).finally(() => cull.forEach((o) => { o.frustumCulled = true; })); };
  const compileLine = async () => { compiling = true; try { while (line.length) { await landed(); const some = nextOf(line, { most: (before || wanted()) && !rushing() ? FIRST : SIDE, side: SIDE, wanted: wanted() }); try { await compileThese(some.map((q) => q.obj)); some.forEach((q) => q.yes()); } catch (e) { if (some.length === 1) some[0].no(e); else for (const q of some) await compileThese([q.obj]).then(q.yes, q.no); } } } finally { compiling = false; } };
  const compile = (obj, first = false, name = null) => (!rushing() && !compiling && !held() ? compileThese([obj]) : new Promise((yes, no) => { const at = first ? line.findIndex((q) => !q.first) : -1; line.splice(at < 0 ? line.length : at, 0, { obj, yes, no, first, name }); if (!compiling) compileLine(); })), compileFirst = (obj) => compile(obj, true), compilePlace = (obj, name) => compile(obj, false, name);
  const startAreas = async (renderer) => { const W = host(); card = renderer; hold = holdShaders({ renderer, stop: () => !!flight(), moving: () => !rushing() && (turning() || !resting()), share: () => (resting() ? SHARE / 10 : SHARE) });   // (the car alone turns: a much shorter wait, or the far places would take minutes)   // (shaderhold.js)
    // the first call comes from a render inside the hub's own opening, before the world has made drawnWhole: wait for that too, or the areas load on top of it
    if (W && W.steps) { while (!W.drawnWhole && !gone) await nextFrame(); await W.drawnWhole; } else for (let k = 0; k < 40; k++) await frame();
    if (gone) return; const device = renderer.backend && renderer.backend.isWebGPUBackend ? renderer.backend.device : null; if (device) shaders = shaderLine(device, atOnce);
    // the shared kit, where the hub has one
    try { const K = await import('../kit/index.js'); kit = await K.openKit({ renderer, toSun: keyV, uniforms: U, shadeOf, haze, fog, lamps: street.on, yard, breathe: frame }); } catch (e) { kit = null; console.error(`the areas' kit did not open: ${e && e.message}`); }
    if (gone) { if (kit) kit.dispose(); return; }
    let atWork = 0;   // how much of what was shown is not done yet: plants taken away, lamps sent
    // where the page keeps no camera of the world's own (the builder), nobody can say what is seen: there each is shown as it is ready
    if (W && W.camera && !(W.rush && W.rush())) {
      // what is not there when the hall shows comes in softly for an eye by the hub (areas/veil.js)
      try { if (device && hubEdge > 0 && W.pictureDepth) veil = createVeil({ device, canvas: renderer.domElement, depth: W.pictureDepth, edge: hubEdge }); } catch (e) { console.warn(`what comes in on the land does not come in softly: ${e && e.message}`); }
      arrive = createArrivals({ soft: veil, within: (x, y, z) => shot.on || Math.hypot(x, z) < hubEdge, covered: () => !!(W.covered && W.covered()), settled: () => atWork === 0 && beside.whole() }); }
    const unseen = arrive ? ({ name = '', ...ball }, show) => new Promise((yes) => { const at = () => performance.now() / 1000, ready = at(); arrive.wait({ ...ball, show: (how) => { if (name && !gone) tellPlace({ name, begun: ready, ready, shown: at(), how }); atWork++; Promise.resolve(gone ? null : show()).catch((e) => { if (!gone) console.error(`not all of it came in: ${e && e.stack || e}`); }).finally(() => { atWork--; yes(); }); } }); }) : undefined;
    // the roads' sides, and the Ring, whose green takes their lamps: before the places, or beside them. The Ring's loop is what the hub's own camera shows and needs nothing of the roads, so it is made beside them
    let lampsKnown; const heads = new Promise((r) => { lampsKnown = r; });
    const besideRoads = async () => {
    try { await beside.build({ breathe: frame, compile: compileFirst, tar: roads.children, unseen, told: lampsKnown, lit: (l) => street.fill(l), ...(kit ? { send: kit.send } : {}), ...(asked ? { gathered: asked.sides(() => (rushing() ? nextFrame() : turns.next()), { kept: !!(W && W.camera) }) } : {}) }); } catch (e) { if (!gone) console.error(`the roads stay bare: ${e && e.stack || e}`); }
    // from here on nothing is written on the roads, so they go in a few pieces
    try { if (!gone) { afar = joinRoads(roads.children); for (const _ of afar.steps()) { await frame(); if (gone) return; } } } catch (e) { if (!gone) console.error(`the roads stay in their lengths: ${e && e.stack || e}`); }
    };
    group.add(beside.group);
    const alongRoads = async () => { const sides = besideRoads().finally(() => lampsKnown(beside.heads)); if (!besides()) await heads; if (gone) return;
    // the Ring's three cars are the player's own, handed out by the world where it has them (world.js W.carShape); what became of each is left on W.ringCars
    const cars = W && typeof W.carShape === 'function' && typeof W.carList === 'function' ? { list: W.carList(), shape: W.carShape, note: (o) => { W.ringCars = o; } } : null;
    try { if (!gone) await ring.build({ kit, heads, light: { U, lit: litBare, fog, shadeOf: shade.of, skyOf }, compile: compileFirst, breathe: frame, clear: clearUnder, parent: group, cars, unseen }); } catch (e) { if (!gone) console.error(`the Ring is not whole: ${e && e.stack || e}`); }
    await sides; };
    const along = alongRoads().finally(() => { before = false; }); if (!besides()) await along;
    if (gone) { if (kit) kit.dispose(); return; }
    const farLand = async () => {
    try { await compile(beyond.mesh); if (!gone) ground.add(beyond.mesh); } catch (e) { if (!gone) console.error(`the desert past the land is not drawn: ${e && e.stack || e}`); }
    if (gone) return;
    try { await openMouths(compile); } catch (e) { console.error(`the mouths in the rock stay closed: ${e && e.stack || e}`); }
    };
    const farther = farLand(); if (!besides()) await farther;
    if (gone) { if (kit) kit.dispose(); return; }
    tapes = openTapes({ files: HALVES.map((n) => new URL(`./${n}`, import.meta.url).href), code: ['./land.js', './ground.js'].map((n) => new URL(n, import.meta.url).href) });   // what the places work out is kept (kept/tape.js)
    const ctx = { tapes, THREE, TSL: SHORT, renderer, scene, land: { at: land.at, normalAt: land.normalAt, floorAt: land.floorAt, local: (p) => { const h = p.heading * Math.PI / 180, c = Math.cos(h), n = Math.sin(h); return (x, z) => land.floorAt(p.x + x * n + z * c, p.z - x * c + z * n) - p.y; } },
      light: { lit, onLand, yard, fog, haze, U, skyOf, shadeOf, skin: landAlb, sunAt: (P) => shadeOf(P).x, mouth: (name) => mouths.find((m) => m.place.name === name) || null }, water, sun: sunNow, breathe: frame, together: rushing, ahead: () => besides() && !trickles(), between: () => (trickles() ? new Promise((r) => setTimeout(r, BETWEEN)).then(landed) : null), side: () => (besides() && !trickles() ? SIDE : 1), alive: () => !gone, others: {}, making: (name) => { if (W) W.making = name; }, rooms, dropPlant, cast: shade.cast, small, hubEdge, hubBack };
    // only what somebody is about to see is loaded (areas/need.js), by a table of the land it was made for. Where the page keeps no camera of the world's own nobody can say what that is: all of it
    const P = hubEdge && hubBack != null ? protosPlan({ edge: hubEdge, back: hubBack }) : null;
    const plan = { ...AREAS, ...BESIDE, ...STOPS }, next = createNext({ at: land.at, plan, stands: P ? { protos: { x: P.c * Math.cos(P.a), z: P.c * Math.sin(P.a), r: P.floorR } } : {} }); await next.learn([...ORDER, ...STOP_ORDER], frame); if (gone) return;
    let table = null, mark = ''; if (W && W.camera) try { const r = await fetch(new URL('../areas/shows.json', import.meta.url)); if (!r.ok) throw new Error(`shows.json answered ${r.status}`); table = await r.json(); const it = markOf(land.at); let s, t0 = performance.now(); while (!(s = it.next()).done) if (performance.now() - t0 > 1) { await frame(); if (gone) return; t0 = performance.now(); } mark = s.value; } catch (e) { table = null; console.error(`every place is loaded, whether it shows or not: ${e && e.message}`); }
    need = createNeed({ table, mark, all: [ORDER, STOP_ORDER], back: P && { a: P.a, r: P.c }, coming: (n) => (W && W.coming ? W.coming(n) : []) });
    // whenever nothing more is needed: what of it all the rock hides from the hub is not drawn for an eye in there, and what a shot can not see not in that shot. First all that stands, then each place that came since
    Promise.all([along, farther]).then(() => { sidesIn = true; });   // (the Ring, the roads' sides and the land's far edge are in no row of the table: every shot waits for them)
    const news = []; let hiding = Promise.resolve(); const hide = async () => { await along; await farther; if (gone || !(W && W.camera)) return; const later = !!behind; if (!later) openHiding(); else { for (const g of news.splice(0)) { await behind.more(frame, g); if (gone) return; await sees.more(frame, g); if (gone) return; } return; }
      news.length = 0; await behind.find(frame); if (!gone) await sees.find(frame); };
    loader = loadAreas({ ctx, parent: group, compile: compilePlace, kit, plan, order: [...ORDER, ...STOP_ORDER], modules: { ...MODULES, ...STOP_MODULES }, arrive, next: (names) => (byView.told() ? byView.pick(names) : next.pick(names, W && W.camera)), close: (name) => byView.told() && byView.close(name), byHub: () => !!(W && W.camera) && !allAsked && !byView.told(), told: W && W.camera ? tellPlace : null, onArea: async (rec) => { news.push(rec.r.group); await clearUnder(rec); },
      wanted: () => [...(bound ? [[bound]] : []), ...need.groups({ at: whereNow(), shot: cued })], onRest: () => { hiding = hiding.then(hide).catch((e) => { if (!gone) console.error(`what does not show is drawn all the same: ${e && e.stack || e}`); }); } });
    await loader.done; await along; await farther; };
  // ONE PLACE AFTER ANOTHER while they come by the shots' list: the next is begun BETWEEN ms after the last one stands, so the work never piles up under a turning car. Nobody waits for them. Whoever is out in the land does
  const BETWEEN = 500, trickles = () => !rushing() && !!need && need.known && whereNow() !== 'out';
  // where the eye is, for what is needed: an idle camera's own way is known ahead and counts as the hub, a flight to the protos as there
  const whereNow = () => { const W = host(), c = W && W.camera; if (allAsked || byView.told() || !c) return 'out'; if (idling()) return 'hub'; if (W.trip && W.trip.state().at !== 'hub') return 'protos'; const e = c.matrixWorld.elements; return need.where({ x: e[12], y: e[13], z: e[14] }); };
  let allAsked = false, sidesIn = false, bound = null; const byView = createByView({ plan: { ...AREAS, ...BESIDE, ...STOPS } });
  const openHiding = () => { const W = host(); behind = createBehind({ at: land.at, camera: W.camera, root: group, table: async () => { const r = await fetch(new URL('./seen_from.json', import.meta.url)); if (!r.ok) throw new Error(`seen_from.json answered ${r.status}`); return r.json(); } });
    sees = createShotSees({ at: land.at, camera: W.camera, root: scene, room: () => roomOf(W.solar.info()), first: () => behind.after(), table: async () => { const r = await fetch(new URL('./shotsees.json', import.meta.url)); if (!r.ok) throw new Error(`shotsees.json answered ${r.status}`); return r.json(); } }); };
  // what an area built on is cleared of bushes and stones: CLEAR_MS of looking in a frame, and only in the tiles it can reach (clearing.js). A tile that lost any is
  // sent to the card again whole: once a frame has CLEAR_BYTES of them to send, the rest waits for the next
  const CLEAR_MS = 1, CLEAR_BYTES = 256e3, under = openClearing();
  const clearUnder = async ({ place, r }) => { if (!r.footprints || !r.footprints.length) return; const o = new THREE.Matrix4().makeScale(0, 0, 0); let t0 = performance.now(), sent = 0;
    const rest = async () => { await frame(); t0 = performance.now(); sent = 0; };
    for (const t of tiles) { if (oldPlant.includes(t.im)) continue; let hit = false; const m = t.im.instanceMatrix.array, isUnder = under(place, r.footprints, m, t.im.count); if (!isUnder) continue;
      for (let j = 0; j < t.im.count; j++) { if (j % 64 === 0 && performance.now() - t0 > CLEAR_MS) { await rest(); if (gone) return; }
        if (isUnder(j)) { t.im.setMatrixAt(j, o); hit = true; } }
      if (hit) { t.im.instanceMatrix.needsUpdate = true; sent += m.byteLength; if (sent >= CLEAR_BYTES) { await rest(); if (gone) return; } } } };
  const WAKE = 500; let wokenAt = 0;   // ms between two looks whether more is needed: the coming shots move on, the eye goes out
  let arrive = null, veil = null, tapes = null, camNow = null, areasDone = null, afar = null, behind = null, sees = null;
  const beat = function (renderer, sc, camera, ...rest) { if (typeof was === 'function') was.call(this, renderer, sc, camera, ...rest); if (gone) return; if (camera.layers.mask & 1) wild.look(camera); const W = host(), main = W && W.camera; if (main && camera !== main) return; camNow = camera; dust.tick(performance.now() / 1000);
    // once a frame, by the core's own count of frames where it keeps one: a test by time skipped every second frame once a frame took under 4 ms
    const now = performance.now(), f = W ? W.frames : undefined; if (f === undefined ? now - last < 4 : f === lastF) return; lastF = f; const dt = Math.min(0.1, (now - last) / 1000); last = now; if (!eyeWas.equals(camera.matrixWorld)) { eyeWas.copy(camera.matrixWorld); eye.saw(true, !!(W && W.asked && W.asked())); }
    const by = eyeFor(camera); drawn.look(eyeNow.setFromMatrixPosition(by.matrixWorld)); beside.look(eyeNow); if (beside.stood) thrown.look(eyeNow, renderer); ring.look(eyeNow); beyond.look(eyeNow); shade.step(renderer); turnStars(now); follow(); if (shaders) shaders.go(); if (arrive && main) arrive.look(camera); if (loader) { loader.tick(dt, by, camera); if (now - wokenAt > WAKE) { wokenAt = now; loader.wake(); } }
    if (wantAreas && !areasDone) areasDone = startAreas(renderer).catch((e) => console.error(`the areas could not be loaded: ${e && e.stack || e}`)); };
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) { beat.call(this, renderer, sc, camera, ...rest); if (!behind) return; const W = host(); if (W && camera === W.camera) { if (!(sees && sees.before())) behind.before(); } else if (camera.layers.mask & 1) { behind.after(); if (sees) sees.after(); } };   // (last, once everything is chosen)
  const come = async () => { allAsked = true; while (!areasDone && !gone) await frame(); if (loader) { loader.whole(); loader.wake(); } await areasDone; if (loader) await loader.done; };   // (whoever waits for the places waits for all of them: a bench, a picture)
  // how many places there are, and how many stand or were left out
  const count = () => { const i = loader && loader.info(), n = i ? Object.keys(i.areas).length + Object.keys(i.failed).length : 0; return { in: n, of: isIn() ? n : ORDER.length + STOP_ORDER.length }; };
  // nothing that is needed now is still to come. stands(shot): all that this idle shot shows is in; null where that is not known. cue(shot): it is cut to next, or looked at
  const isIn = () => sidesIn && !!loader && loader.resting(), standsFor = (shot) => { const l = need && need.of(shot); return l ? sidesIn && l.every((n) => loader && loader.stands(n)) : null; }, cue = (shot) => { if (cued === shot) return; cued = shot; if (loader) loader.wake(); };
  // first(name): somebody wants to go to this place: if it is not in yet it is made next. bring(name): he is on his way, it is shown. few(shot): it shows few places, or nobody knows how many
  const FEW_PLACES = 4, first = (name) => { if (bound === name) return; bound = name; if (loader) loader.wake(); }, bring = (name) => !!loader && loader.bring(name), few = (shot) => { const l = need && need.of(shot); return !l || l.length <= FEW_PLACES; };
  const some = (l, i) => (i ? { failed: Object.fromEntries(Object.entries(i.failed).filter(([n]) => l.includes(n))), areas: Object.fromEntries(Object.entries(i.areas).filter(([n]) => l.includes(n))) } : null);
  // flies(view): where somebody flies who needs all the places. null: he has gone, and the hub's own list says again what is needed
  const flies = (view) => { byView.tell(view); if (view !== null && loader) loader.whole(); if (view === null) { allAsked = false; if (loader) loader.wake(); } };
  const areas = { get done() { return areasDone; }, first, bring, few, rewritten: () => { if (loader) loader.wake(); }, come, need: flies, count, isIn, stands: standsFor, cue, settled: async () => { await come(); if (loader) await loader.settled(); if (arrive) arrive.all(); }, info: () => some(ORDER, loader && loader.info()), stops: () => some(STOP_ORDER, loader && loader.info()), near: (name, ask) => (loader ? loader.near(name, ask) : null), nearAt: (eye, ask) => !loader || loader.nearAt(eye, ask), whole: () => beside.whole() && thrown.whole() && drawn.whole(), get kit() { return kit; } };
  let tris = 0; group.traverse((o) => { if (!o.isMesh) return; const g = o.geometry, t = (g.index ? g.index.count : g.attributes.position.count) / 3; tris += t * (o.isInstancedMesh ? o.count : 1); });
  const info = { seed, keep, CL: S.CL, creosote: list.creosote.length, joshua: list.joshua.length, boulders: list.boulder.length, rubble: list.rubble.length, fence: list.fence.length,
    heliostats: list.field.length, towerM: +towerH.toFixed(1), mirrorM: [+mW.toFixed(1), +mH.toFixed(1)], tris: Math.round(tris),
    plant: { x: Math.round(plant.x), z: Math.round(plant.z), r: Math.round(plant.r) }, ms: +(performance.now() - t0).toFixed(1) };
  const dispose = () => { gone = true; if (hold) hold.close(); if (veil) veil.dispose(); if (tapes) tapes.close(); if (asked) asked.stop(); if (shaders) shaders.close(); if (loader) loader.dispose(); if (kit) kit.dispose(); beside.dispose(); if (afar) afar.dispose(); ring.dispose(); if (sees) sees.dispose(); if (behind) behind.dispose(); scene.onBeforeRender = was; drawn.dispose(); beyond.dispose(); shade.dispose(); pics.dispose(); group.removeFromParent(); geos.forEach((g) => g.dispose()); owned.forEach((m) => m.dispose()); if (ownSky) scene.backgroundNode = prevBg || null; };
  // the land for a small picture from inside the hub (the paint's reflection): without the stars, whose dots are sized for the window, and without the roads, what stands beside them and the river, which cannot be made out in it, so their shaders are not built
  // a second time for that. Returns what puts them back
  const plain = () => { roads.visible = riverSheet.visible = beside.group.visible = ring.group.visible = false; stars.mesh.removeFromParent(); return () => { roads.visible = riverSheet.visible = beside.group.visible = ring.group.visible = true; if (ownSky) group.add(stars.mesh); }; };

  // what plain() leaves out and the frame draws from the first, and of it what takes the card longest: for whoever has their shaders made before the rest
  const slow = () => [riverSheet, roads, ...ground.children.filter((o) => o.visible && o.geometry.attributes.position && o.geometry.attributes.position.count).slice(0, 1), ...mirrors.slice(0, 1).map((t) => t.im)];   // (one of the land's tiles and one of the plain mirrors': the rest wear the same)
  return { group, areas, land, rows: river.rows, nearing: drawn.nearing, plain, slow, get behind() { return behind; }, get sees() { return sees; }, made: () => (asked ? asked.info() : null), breathe: frame, compile, takesHubSun: !!hubSun, sunAt: (P) => shadeOf(P).x, info: () => ({ ...info, landTris: drawn.tris(), sunEl: lastEl === null ? null : +lastEl.toFixed(2) }), setSun, dispose };
}
