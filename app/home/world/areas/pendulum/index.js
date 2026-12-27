// app/home/world/areas/pendulum/index.js: THE PENDULUM. The surveyor's tripod that stands small at the foot of the tower of rock (first_line/), here ninety metres tall, over a bowl of sand; and
// what hangs in it swings. It keeps its line and the ground turns under it, so it draws a fan in the sand, slowly, by the world's own clock (sums.js). An old stroke is softened by the wind. The
// stakes round the bowl stand an hour apart. By night the bob carries a lantern, whose light goes over the sand with it.
//   sand     the bowl, the bank round it and the way up, in the land's own skin; its strokes, the bob's shadow and its light are worked out in the shader (sandOf)
//   bob      moves every frame, and nothing else does: it is marked userData.swings (areas/index.js MOVES)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../../noise_short.js';
import { mergeGeometries } from '../../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { raise, rnd, under } from '../../props/index.js';
import { stand } from '../../props/made.js';
import { tuft } from '../../props/dry.js';
import { sheet, sandy } from '../old_race/sand.js';
import { LAT } from '../../outside/stars.js';
import { LINE, REACH, BOWL, CREST, FEET, HEAD, WAY, LEGS, HOURS, TOP, SIDE, CLIMB, WIDE, SWING, PERIOD, at, bank, drawn, BASE } from './sums.js';

const SET = { file: 'props_between/between.glb', sheet: 'props_between/between', at: 60 }, one = (w, node, o) => { const was = w.foot; w.foot = -1e4; stand(w, SET, node, o); w.foot = was; };   // the clamps, boots, footings and stakes, made in Blender; no sand is blown on what hangs in the air
const PI = Math.PI, TAU = 2 * PI, V = (a) => new THREE.Vector3(...a);
const { Fn, float, vec2, vec3, uniform, positionWorld, cameraPosition, normalWorld, normalize, dot, cross, length, smoothstep, mix, atan, fract, floor, hash, sin, cos, exp, dFdx, dFdy, reflect, pow } = TSL;

// ---- the tripod ----
// a mast of three pipes with a zigzag between them, from a to b
const thinOf = (wide, t) => wide * (0.55 + 0.45 * Math.sin(PI * Math.min(1, Math.max(0, t))));   // m: a pipe from the mast's middle, t of the way along
function mast(w, a, b, wide, pipe, bay = 3.2) { const A = V(a), B = V(b), d = B.clone().sub(A), L = d.length(); d.normalize(); const u = new THREE.Vector3(0, 1, 0).cross(d).normalize(), v = d.clone().cross(u), n = Math.max(2, Math.round(L / bay));
  const p = (k, t) => { const q = k * TAU / 3 + 0.5, thin = thinOf(wide, t); return A.clone().addScaledVector(d, t * L).addScaledVector(u, thin * Math.cos(q)).addScaledVector(v, thin * Math.sin(q)).toArray(); };
  for (let k = 0; k < 3; k++) { const pts = Array.from({ length: 9 }, (_, i) => p(k, i / 8)); w.tube('rusted', pts, pipe, 7); for (let i = 0; i < n; i++) { const j = (k + 1) % 3; w.tube('rusted', [p(i % 2 ? j : k, i / n), p(i % 2 ? k : j, (i + 1) / n)], pipe * 0.42, 5); w.fine(() => w.tube('rusted', [p(k, i / n), p(j, i / n)], pipe * 0.36, 5)); } } }
function tripod(w, ground, base) {
  const top = base + HEAD;
  for (const a of LEGS) { const c = Math.cos(a), s = Math.sin(a), g = ground(FEET * c, FEET * s), leg = (t, off = 0) => { const r = 3.4 + (FEET - 3.4) * t; return [c * r - s * off, top + (g - top) * t, s * r + c * off]; };
    // two masts side by side from the head to the clamp, and one from between them to the ground: the small one's legs, that slide
    for (const k of [-1, 1]) mast(w, leg(0, 3 * k), leg(0.6, 1.7 * k), 0.8, 0.2); mast(w, leg(0.42), leg(0.975), 0.95, 0.24);
    // the clamps lie square to the leg and are deeper than its masts, so every pipe goes in at one end and out at the other, and none through a side; the bolts are heads on the faces, for the pipes fill the inside
    const lean = -Math.atan2(FEET - 3.4, top - g), DEEP = 2.5;
    for (const t of [0.44, 0.585]) { const [x, y, z] = leg(t); w.at(x, y, z, { ry: -a + PI / 2, rx: lean }, () => { one(w, 'pclamp', { seen: 'mustard' }); w.ball('bulb', 0.3, 0, 0, DEEP / 2 + 0.25, 1); }); }
    // small lights up each leg, so that it can be found by night from up on the rim, each on something: on the clamps (above), on a bar between the upper masts, on a pipe of the lower one
    // by(t, off, u, v): from the leg's line, off to the side, then u and v as mast() lays its pipes (v is out and up)
    const run = -Math.sin(lean), fall = Math.cos(lean), by = (t, off, u, v) => { const [x, y, z] = leg(t, off); return [x + s * u + c * fall * v, y + run * v, z - c * u + s * fall * v]; }, [U0, V0, U1, V1] = [Math.cos(0.5), Math.sin(0.5), Math.cos(TAU / 3 + 0.5), Math.sin(TAU / 3 + 0.5)];
    for (const t of [0.12, 0.27]) { const q = thinOf(0.8, t / 0.6), off = 3 - 1.3 * t / 0.6; w.tube('rusted', [by(t, off, U0 * q, V0 * q), by(t, -off, U1 * q, V1 * q)], 0.1, 6); w.ball('bulb', 0.3, ...by(t, 0, 0, (V0 + V1) / 2 * q + 0.35), 1); }
    { const q = thinOf(0.95, (0.78 - 0.42) / 0.555); w.ball('bulb', 0.3, ...by(0.78, 0, U0 * q, V0 * q + 0.48), 1); }
    const tip = leg(0.965), toe = leg(1.004); w.at((tip[0] + toe[0]) / 2, (tip[1] + toe[1]) / 2, (tip[2] + toe[2]) / 2, { ry: -a + PI / 2, rx: lean }, () => one(w, 'pboot', { size: [1, Math.hypot(...tip.map((v, i) => v - toe[i])) / 4.3, 1], seen: 'mustard' })); one(w, 'ppad', { x: c * FEET, y: g - 1.2, z: s * FEET, turn: -a, seen: 'grey' }); if (w.ground) { under(w, c * FEET, s * FEET, 0, 7.4, 7.4, 0.7); for (let i = 0; i < 7; i++) { const q = i * 0.9 + a, d = 4.3 + 0.5 * Math.abs(Math.sin(i * 7)); tuft(w, c * FEET + d * Math.cos(q), s * FEET + d * Math.sin(q), 0.9 + 0.6 * Math.abs(Math.sin(i * 3)), q); } } w.stood.push({ x: c * FEET, z: s * FEET, r: 5 }); }
  // the head: a plate, a ring under it, what the line hangs from, and a knob on top with a red light
  w.cyl('rusted', 5.4, 5.4, 1.1, 0, top - 0.4, 0, { seg: 30 }); w.cyl('mustard', 3.6, 3.1, 0.9, 0, top + 0.7, 0, { seg: 26 }); w.cyl('mustard', 0.9, 0.7, 2.2, 0, top + 1.6, 0, { seg: 16 }); w.ring('mustard', 5.45, 0.24, 0, top + 0.15, 0, { rx: PI / 2, seg: 36 });
  w.cyl('mustard', 0.5, 1.5, HEAD - LINE - 0.4, 0, base + LINE, 0, { seg: 14 }); w.ball('tubecoral', 0.9, 0, top + 4.5, 0, 1);
}
// a stake for each hour, on the bowl's edge: those of the small one, white heads and all
function hours(w, base) { const r = rnd(34); for (let i = 0; i < HOURS; i++) { const a = WAY + (i + 0.5) * TAU / HOURS, R = BOWL + 0.9; w.at(R * Math.cos(a), base + bank(R, a), R * Math.sin(a), { ry: -a, rx: (r() - 0.5) * 0.07, rz: (r() - 0.5) * 0.07 }, () => one(w, 'stake', { seen: 'timber' })); } }

// ---- the sand ----
const ROWS = 170;   // strokes in half a turn: half a metre apart at the bowl's edge. The true ones, 18 s apart, lie too close to be told from one another
async function sandOf(ctx, base, ground, U) { const { light } = ctx, { lit, fog, skin, shadeOf } = light, own = [];
  // the heap in two pieces, the round of it and the way up, and past the round's edge only the way up is drawn. Every point is a hand's breadth over the land, and the last row dives under it;
  // but each is lit as the heap itself lies there, so where the sheet ends the light on it is the land's own
  const baked = ground(CREST[1], 0) > base + TOP - 1.2, h = (x, z) => base + drawn(x, z, ground(x, z) - base, baked), foot = CREST[1] + (TOP + 3.4) / SIDE, OVER = 0.07, DIVE = 0.3;
  const ring = (r0, r1, n, m, dive) => sheet(n, m, (u, v) => { const a = u * TAU, r = r0 + (r1 - r0) * v, x = r * Math.cos(a), z = r * Math.sin(a); return [x, h(x, z) + OVER * Math.min(1, Math.max(0, (r - REACH - 1) / 6)) - (dive && v === 1 ? DIVE : 0), z]; });
  const c = Math.cos(WAY), s = Math.sin(WAY), long = CREST[1] + (TOP + 2.6) / CLIMB, way = sheet(56, 28, (u, v) => { const l = foot - 3 + (long - foot + 3) * u, q = (v - 0.5) * 2 * (WIDE + 16), x = c * l - s * q, z = s * l + c * q; return [x, h(x, z) + (u === 0 ? -0.05 : OVER - 0.01) - (v === 0 || v === 1 || u === 1 ? DIVE : 0), z]; });
  await ctx.breathe(); const round = ring(0.01, BOWL, 144, 30); await ctx.breathe(); const rim = ring(BOWL, foot, 144, 34, true); await ctx.breathe();
  const g = mergeGeometries([round, rim, way]), pos = g.attributes.position, nor = g.attributes.normal, e = 0.4;
  for (let i = 0; i < pos.count; i++) { if (i % 1024 === 1023) await ctx.breathe(); const x = pos.getX(i), z = pos.getZ(i), n = V([h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)]).normalize(); nor.setXYZ(i, n.x, n.y, n.z); }
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'pendulum-sand'; m.setupEnvironment = () => null; m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -8; own.push(g, m);   // nearer than the sheets the kit lays on the land for shadows and lamps: this one has both itself
  m.colorNode = Fn(() => { const P = positionWorld, q = P.xz.sub(U.mid), r = length(q).toVar(), a = atan(q.y, q.x).toVar(), N0 = normalize(normalWorld), k = skin(P, N0, vec2(0, 0));
    // how long ago the line lay here: 0 now, 1 half a turn ago (some seventeen hours). The strokes stand side by side as ridges, closest in the middle, and the wind wears them down
    const ago = fract(U.line.sub(a).div(PI)).toVar(), inside = smoothstep(REACH + 0.35, REACH - 0.1, r).mul(smoothstep(0.3, 1.2, r)), worn = exp(ago.mul(-2.6)).mul(smoothstep(1, 0.985, ago)).mul(mx_noise_float(vec3(q.mul(0.16), 3)).mul(0.35).add(0.9)), rows = a.div(PI).mul(ROWS).toVar(), one = hash(floor(rows).add(900)), aside = vec2(sin(a).negate(), cos(a)), near = smoothstep(0.9, 0.3, dot(dFdx(q), aside).abs().add(dot(dFdy(q), aside).abs()).mul(ROWS / PI).div(r.max(1)));   // how many of them fall in a dot: too many, and only their colour is left
    const deep = inside.mul(worn).toVar(), side = vec3(sin(a).negate(), 0, cos(a)), slope = cos(fract(rows).mul(TAU)).mul(one.mul(0.7).add(0.45)).mul(near).mul(deep).mul(1.15);
    // at the end of each stroke a little sand is pushed up
    const lip = smoothstep(0.7, 0, r.sub(REACH + 0.35).abs()).mul(worn), out = vec3(cos(a), 0, sin(a)), N = normalize(k.N.sub(side.mul(slope)).add(out.mul(lip.mul(smoothstep(-0.5, 0.5, r.sub(REACH + 0.35)).sub(0.5)).mul(0.9)))).toVar();
    // turned sand is darker than what has lain in the sun
    const alb = k.alb.mul(k.ao).mul(mix(vec3(1), vec3(0.52, 0.44, 0.39), deep.mul(0.95))).mul(sin(fract(rows).mul(TAU)).mul(0.22).mul(near).mul(deep).add(1)).toVar();
    // the shadow of the bob and of its line, which no picture can hold, for it moves
    const sun = vec3(light.U.toSun), v = U.bob.sub(P), s1 = dot(v, sun), off = length(v.sub(sun.mul(s1))), ball = smoothstep(1.25, 2.0, off), n = cross(sun, U.along), thread = dot(U.pivot.sub(P), n).abs().div(length(n).max(0.001)), under = smoothstep(0, 1, dot(U.pivot.sub(P), sun)), line = mix(float(1), smoothstep(0.02, 0.22, thread).mul(0.45).add(0.55), under), sh = shadeOf(P), sunny = sh.x.mul(U.S.at(P, N0)).mul(mix(float(1), ball, smoothstep(0, 1, s1))).mul(line);
    // the lantern's light
    const l = U.lamp.sub(P), d = length(l), warm = vec3(1, 0.62, 0.3).mul(dot(N, l.div(d.max(0.01))).mul(0.85).add(0.15).max(0)).mul(float(5).div(d.mul(d).mul(0.022).add(1))).mul(smoothstep(46, 8, d)).mul(smoothstep(0.35, 0.8, light.U.night));
    // the lamps at the legs' feet, as the kit lays them on the land beside this
    const feet = U.S.lampsOn(P, N0, light.U, true).mul(vec3(0.6, 0.33, 0.19)).mul(float(1).sub(light.haze(P)));
    return fog(lit(alb, N, P, vec2(sunny, sh.y)).add(alb.mul(warm)), P).add(feet); })();
  const mesh = new THREE.Mesh(g, m); mesh.name = 'pendulum-sand'; mesh.userData.noShadow = true; return { mesh, own }; }

// ---- the bob: the small one's shape, turned from brass; its tip is in the sand. The origin is the pivot, so it swings by one turn ----
function bobOf(ctx, kit) { const { light } = ctx, own = [], group = new THREE.Group();
  const cut = [[0, 0], [0.1, 0.28], [0.22, 0.7], [1.0, 2.9], [1.5, 4.0], [1.66, 4.7], [1.66, 5.6], [1.5, 5.85], [1.5, 6.0], [1.25, 6.0]], cap = [[1.25, 7.1], [1.5, 7.1], [1.72, 7.2], [1.72, 7.5], [1.2, 7.95], [0.5, 8.3], [0.3, 8.9], [0.14, 9.3], [0, 9.3]];
  const g = mergeGeometries([cut, cap].map((l) => new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(r, y - LINE)), 40))), m = new THREE.MeshBasicNodeMaterial(); m.name = 'pendulum-brass'; m.setupEnvironment = () => null; own.push(g, m);
  m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), v = normalize(P.sub(cameraPosition)), R = reflect(v, N), brass = vec3(0.70, 0.40, 0.115), old = mx_noise_float(P.mul(vec3(0.9, 0.35, 0.9))).mul(0.18).add(0.8), skyward = light.skyOf(normalize(vec3(R.x, R.y.abs().add(0.02), R.z))), floorward = vec3(light.U.oAmb).mul(vec3(0.5, 0.33, 0.22)).add(vec3(light.U.sunCol).mul(light.U.oSun).mul(vec3(0.16, 0.10, 0.065))), seen = mix(floorward, skyward.mul(0.85), smoothstep(-0.1, 0.1, R.y)).mul(mix(float(0.22), float(1), smoothstep(0, 0.16, R.y.sub(0.02).abs()))), f = float(0.62).add(pow(float(1).sub(dot(v.negate(), N).max(0)), float(5)).mul(0.38));
    return light.fog(light.lit(brass.mul(0.2).mul(old), N, P).add(seen.mul(brass).mul(f).mul(old)), P); })();
  const body = new THREE.Mesh(g, m); body.name = 'pendulum-bob'; group.add(body);
  const lamp = new THREE.CylinderGeometry(1.3, 1.3, 1.1, 24, 1, true).translate(0, 6.55 - LINE, 0), glow = kit.glow([1, 0.66, 0.33], { power: 5 }), glass = new THREE.Mesh(lamp, glow); own.push(lamp); glass.name = 'pendulum-lantern'; group.add(glass);
  const bars = mergeGeometries(Array.from({ length: 8 }, (_, i) => new THREE.BoxGeometry(0.1, 1.12, 0.1).translate(1.42 * Math.cos(i * PI / 4), 6.55 - LINE, 1.42 * Math.sin(i * PI / 4)))), cage = new THREE.Mesh(bars, m); own.push(bars); group.add(cage);
  const cord = new THREE.CylinderGeometry(1, 1, LINE - 9.2, 6, 1, true).translate(0, -(LINE - 9.2) / 2, 0), dark = new THREE.MeshBasicNodeMaterial(); dark.name = 'pendulum-line'; dark.setupEnvironment = () => null; dark.colorNode = Fn(() => light.fog(light.lit(vec3(0.055, 0.05, 0.045), normalize(normalWorld), positionWorld), positionWorld))(); own.push(cord, dark);
  const line = new THREE.Mesh(cord, dark); line.name = 'pendulum-line'; group.add(line); group.traverse((o) => { o.userData.noShadow = true; o.frustumCulled = false; }); return { group, line, own }; }

export async function build(ctx, place, kit) {
  const base = BASE - place.y; let made = null, lamps = []; const throwers = [];
  const r = await raise(ctx, place, kit, (w, ground) => { w.stood = [{ x: 0, z: 0, r: CREST[1] + TOP / SIDE + 1 }]; tripod(w, ground, base); hours(w, base); made = ground;
    const c = Math.cos(WAY), s = Math.sin(WAY); for (let l = CREST[1]; l < 112; l += 6) w.stood.push({ x: c * l, z: s * l, r: 8 });
    // the way in from the loop, between stakes
    const chance = rnd(9); for (let l = 118; l < 318; l += 28) for (const k of [-1, 1]) { const q = k * 4.2, x = c * l - s * q, z = s * l + c * q; w.stood.push({ x, z, r: 0.6 }); w.at(x, ground(x, z), z, { ry: -WAY, rx: (chance() - 0.5) * 0.1, rz: (chance() - 0.5) * 0.1 }, () => { w.box('timber', 0.13, 1.6, 0.2, 0, -0.4, 0); w.box('white', 0.15, 0.32, 0.22, 0, 0.9, 0); w.box('sky', 0.155, 0.08, 0.225, 0, 0.78, 0); }); }
    return { lamps: (lamps = LEGS.map((a) => ({ at: [(FEET - 5) * Math.cos(a), ground(FEET * Math.cos(a), FEET * Math.sin(a)) + 5, (FEET - 5) * Math.sin(a)], power: 3.4, reach: 24, colour: [1, 0.7, 0.42] }))) }; }, { name: 'pendulum', radius: 76, size: 2048 });
  if (!kit) return r;
  const S = kit.shadow({ center: [place.x, place.y + base + 3, place.z], radius: 72, size: 2048, back: 190, lamps: lamps.map((l) => ({ ...l, at: [place.x + l.at[0], place.y + l.at[1], place.z + l.at[2]] })) }), U = { S, mid: vec2(place.x, place.z), line: uniform(0), bob: uniform(new THREE.Vector3()), lamp: uniform(new THREE.Vector3()), along: uniform(new THREE.Vector3(0, 1, 0)), pivot: vec3(place.x, place.y + base + LINE, place.z) };
  await ctx.breathe(); const sand = await sandOf(ctx, base, made, U); await ctx.breathe(); const bob = bobOf(ctx, kit), hang = new THREE.Group(); await ctx.breathe();
  // two wheels' tracks from the loop to the foot of the way up
  const c = Math.cos(WAY), s = Math.sin(WAY), UP = [-0.03, 0.02, 0.05, 0.03, 0.02, 0.03, 0.05, 0.02, -0.03], ruts = sandy(ctx, [-1, 1].map((k) => sheet(150, 8, (u, v) => { const l = 98 + 150 * u, q = k * 0.82 + (v - 0.5) * 0.62 + 2.2 * Math.sin(l * 0.021) * Math.sin(PI * u), x = c * l - s * q, z = s * l + c * q; return [x, made(x, z) + UP[Math.round(v * 8)] - (u > 0.985 || u < 0.015 ? 0.1 : 0), z]; })), 'pendulum-ruts');
  let asked = 0, held = 0;
  const clock = () => { const now = Date.now(); if (now >= asked) { asked = now + 1000; const W = typeof document === 'undefined' ? null : (document.querySelector('t180-world') || {}).W, t = W && W.solar && W.solar.sky ? Date.parse(W.solar.sky().clock) : NaN; held = Number.isFinite(t) && Math.abs(t - now) > 5000 ? t - now : 0; } return now + held; };   // the world's clock, as the stars have it (outside/desert.js turnStars): another hour if it is held at one
  hang.name = 'pendulum-hang'; hang.position.set(0, base + LINE, 0); hang.rotation.order = 'YXZ'; hang.add(bob.group); hang.traverse((o) => { o.userData.swings = true; }); { const { line } = at(clock(), LAT, Date.now()); hang.userData.moves = { axle: [-Math.sin(line), 0, Math.cos(line)], rate: TAU / PERIOD, sway: SWING }; bob.line.userData.thick = 0.1; } r.group.add(sand.mesh, ruts.mesh, hang);   // moves, thick: for whoever writes it down (src/export/worldfx.js)
  // THE SAND IS A DRAWING, AND THE TRIPOD THROWS NO SHADOW ON IT, by sun or by moon, nor on the desert beside it. What throws one is told here: the stakes, and the plates under the legs' feet, so that
  // those stand on the ground (never drawn themselves). The bob's and its line's are in sandOf. The sheet raise() lays on the land for the tripod's shadow is taken away as it comes
  { const stood = new THREE.Group(), post = (x, y, z, turn) => new THREE.BoxGeometry(0.13, 1.7, 0.2).rotateY(turn).translate(x, y + 0.45, z), all = [];
    for (let i = 0; i < HOURS; i++) { const a = WAY + (i + 0.5) * TAU / HOURS, R = BOWL + 0.9; all.push(post(R * Math.cos(a), base + bank(R, a), R * Math.sin(a), -a)); }
    for (const a of LEGS) all.push(new THREE.CylinderGeometry(3.7, 4.2, 1.9, 20).translate(FEET * Math.cos(a), made(FEET * Math.cos(a), FEET * Math.sin(a)) - 0.25, FEET * Math.sin(a)));
    const shape = mergeGeometries(all), plain = new THREE.MeshBasicNodeMaterial(); all.forEach((q) => q.dispose()); stood.position.set(place.x, place.y, place.z); stood.add(new THREE.Mesh(shape, plain)); stood.updateMatrixWorld(true); throwers.push(shape, plain); (S.later = S.later || []).push(stood); }
  const come = r.near; r.near = async () => { const g = await come(), off = []; g.traverse((o) => { if (o.name === 'kit-shadow-on-land') off.push(o); }); off.forEach((o) => o.removeFromParent()); return g; };
  const down = new THREE.Vector3(), q = new THREE.Vector3(), eye = new THREE.Vector3();
  r.tick = (dt, { camera }) => { const o = at(clock(), LAT, Date.now()); hang.rotation.set(0, -o.line, o.lean);   // turned to the line's bearing, then leaned along it
    down.set(Math.sin(o.lean) * Math.cos(o.line), -Math.cos(o.lean), Math.sin(o.lean) * Math.sin(o.line)); const top = place.y + base + LINE; q.copy(down).multiplyScalar(LINE - 5); U.bob.value.set(place.x + q.x, top + q.y, place.z + q.z); q.copy(down).multiplyScalar(LINE - 6.5); U.lamp.value.set(place.x + q.x, top + q.y, place.z + q.z); U.along.value.copy(down); U.line.value = o.line;
    eye.setFromMatrixPosition(camera.matrixWorld); const thick = Math.max(0.07, eye.distanceTo(U.bob.value) * 0.00055); bob.line.scale.set(thick, 1, thick); };   // never thinner than a pixel, or it flickers
  const off = r.dispose, more = sand.mesh.geometry.index.count / 3 + ruts.mesh.geometry.index.count / 3 + 1500; r.stats.tris += more; r.stats.farTris += more; r.dispose = () => { off(); for (const o of [...sand.own, ...bob.own, ...ruts.own, ...throwers]) o.dispose(); };
  return r; }
