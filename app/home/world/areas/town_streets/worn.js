// app/home/world/areas/town_streets/worn.js: WHAT AN OLD FRONT WEARS, close by only: brick with soot, a mend and a patch where a sign hung; paint gone thin; panes that mirror the street with a room
// drawn behind them; pavement and kerb; marks on the tar. All of it is drawn on the surface, no shape is added. For dress() (../stops/parts.js), as its `more`.
//   WORN                       { name: { make(light, S) -> material, cast } }
//   tag(w, wears, g, k)        puts g down with these: every point keeps where it is on its front (x, y, z in the frame one is in) and k, in the shape's colour. k is a number, or 'wall': 1 on what
//                              looks to the street, 2 on what is cut into the wall
//   what k says:  oldbrick 1 the front, 2 a reveal, 0 any other wall      oldpaint the paint, PAINTS      oldwalk 0 slabs, 1 the kerb
//   FRONT                      where the windows upstairs are and what hangs over: soot and shadow lines are drawn from it, so saloon.js builds from the same numbers
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../../noise_short.js';

export const FRONT = { up: [-4.125, -1.375, 1.375, 4.125], wide: 1.15, sill: 5.4, head: 7.65, over: [[8.95, 0.8], [4.55, 0.24]], ledge: [5.24, 0.17], half: 5.5, room: { x: 5.1, floor: 0.3, top: 4.1, back: -6.5 } };   // m; over: [its underside, how far it stands out]
export const PAINTS = { trim: 0, sash: 1, varnish: 2, cream: 3, dark: 4, gold: 5 };
const COLOURS = [[0.15, 0.045, 0.03], [0.22, 0.036, 0.024], [0.31, 0.135, 0.045], [0.56, 0.47, 0.33], [0.035, 0.04, 0.036], [0.56, 0.36, 0.09]];

export function tag(w, wears, g, k = 0) { return w.work(() => {
  if (g.index) g = g.toNonIndexed(); const at = g.attributes.position.array.slice(), n = g.attributes.normal.array.slice(); w.put(wears, g); const list = w.of.get(wears), c = list[list.length - 1].attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZW(i, at[i * 3], at[i * 3 + 1], at[i * 3 + 2], k === 'wall' ? (n[i * 3 + 2] > 0.9 ? 1 : 2) : k); }); }

const { Fn, float, vec2, vec3, vec4, uv, attribute, floor, fract, mod, step, smoothstep, mix, hash, abs, sin, exp, pow, min, max, length, dot, cross, normalize, reflect, positionWorld, normalWorld, cameraPosition } = TSL;
const basic = (name, more) => { const m = new THREE.MeshBasicNodeMaterial(more); m.name = `town-${name}`; m.setupEnvironment = () => null; return m; };
const place = () => attribute('color', 'vec4'), UP = vec3(0, 1, 0), within = (v, a, b) => step(a, v).mul(step(v, b)), soft = (v, a, b, e) => smoothstep(a - e, a + e, v).mul(smoothstep(b + e, b - e, v)), noise = (x, y, z = 0) => mx_noise_float(vec3(x, y, z));
const sunDir = (light) => vec3(light.U.toSun), sunlight = (light) => vec3(light.U.sunCol).mul(light.U.oSun), dusk = (light) => smoothstep(0.35, 0.8, light.U.night);
// the shadow line of what stands out over a wall: sharper than the shadow map can draw it. 1 lit
const lineUnder = (y, low, out, drop) => float(1).sub(step(y, low).mul(smoothstep(-0.02, 0.02, y.sub(low).add(drop.mul(out)))));

// ---- brick ----
function oldbrick(light, S) { const m = basic('oldbrick'); m.colorNode = Fn(() => {
  const P = positionWorld, N = normalize(normalWorld), T = normalize(cross(UP, N)), L = place().toVar(), q = uv().toVar(), front = within(L.w, 0.5, 1.5).toVar(), cut = step(1.5, L.w);
  // a course of headers after every five of stretchers; each brick's edge a little off
  const row = floor(q.y.div(0.078)), long = mix(float(0.235), float(0.1175), step(mod(row, 6), 0.5)), c = vec2(q.x.add(noise(q.x.mul(22), q.y.mul(22), 1).mul(0.004)).div(long).add(mod(row, 2).mul(0.5)), q.y.add(noise(q.x.mul(9), q.y.mul(30), 4).mul(0.003)).div(0.078)).toVar(), id = floor(c), f = fract(c).toVar();
  const px = TSL.fwidth(q.y).div(0.078), near = smoothstep(0.8, 0.2, px).toVar(), h = hash(id.x.add(id.y.mul(131)).add(4000)).toVar(), h2 = hash(id.x.mul(3).add(id.y.mul(77)).add(900)).toVar();
  const joint = smoothstep(0.0, 0.05, f.x).mul(smoothstep(1, 0.95, f.x)).mul(smoothstep(0.0, 0.13, f.y)).mul(smoothstep(1, 0.87, f.y)).toVar();
  const x = L.x, y = L.y, bx = x.sub(f.x.sub(0.5).mul(long)), by = y.sub(f.y.sub(0.5).mul(0.078));   // (the brick's own middle: a mend follows the bricks)
  const mend = front.mul(step(abs(bx.sub(2.72)).div(0.56).max(abs(by.sub(6.35)).div(0.85)).add(h2.mul(0.35)), 1)).toVar();
  const old = mix(vec3(0.19, 0.056, 0.032), vec3(0.40, 0.15, 0.078), h).mul(mix(float(1), float(0.45), step(0.93, h2))), fresh = mix(vec3(0.42, 0.19, 0.10), vec3(0.50, 0.25, 0.14), h);
  const mortar = mix(vec3(0.33, 0.27, 0.21), vec3(0.50, 0.46, 0.39), mend).mul(mix(float(0.55), float(1), smoothstep(0.98, 0.86, f.y))), body = mix(old, fresh, mend);
  const alb = mix(mix(vec3(0.28, 0.105, 0.062), vec3(0.45, 0.24, 0.15), mend), mix(mortar, body, joint), near).toVar();
  alb.mulAssign(noise(q.x.mul(0.6), q.y.mul(0.6), 2).mul(0.2).add(1)); alb.mulAssign(noise(q.x.mul(60), q.y.mul(60), 9).mul(0.16).mul(near).add(1));
  // rain has run down it, blackest under the cornice; soot under each sill; salt and splashed dirt at its foot
  const run = smoothstep(-0.25, 0.6, noise(q.x.mul(3.4), q.y.mul(0.22), 5).add(noise(q.x.mul(11), q.y.mul(0.5), 6).mul(0.45))).toVar();
  let soot = run.mul(mix(float(0.16), float(0.6), smoothstep(7.4, 9, y).mul(front)));
  for (const u of FRONT.up) soot = soot.max(front.mul(smoothstep(0.84, 0.5, abs(x.sub(u)))).mul(smoothstep(4.65, 5.24, y)).mul(step(y, 5.3)).mul(run.mul(0.45).add(0.35)));
  soot = soot.max(front.mul(smoothstep(0.24, 0.05, abs(x.sub(5.2)))).mul(0.45));   // behind the rain pipe
  alb.mulAssign(float(1).sub(soot)); const foot = smoothstep(1.5, 0.15, y);
  alb.assign(mix(alb, vec3(0.45, 0.38, 0.31), foot.mul(smoothstep(-0.05, 0.55, noise(q.x.mul(1.9), q.y.mul(2.6), 8))).mul(0.5))); alb.assign(mix(alb, vec3(0.21, 0.135, 0.09), smoothstep(0.55, 0.16, y).mul(0.55)));
  // where a sign hung between the middle windows: cleaner, a dark edge, four bolt holes and what ran out of them
  const sx = abs(x).div(0.6), sy = abs(y.sub(6.55)).div(0.82), box = sx.max(sy), sign = front.mul(smoothstep(1.02, 0.97, box)).toVar(), hole = length(vec2(abs(x).sub(0.48), abs(y.sub(6.55)).sub(0.68)));
  alb.assign(mix(alb, alb.mul(1.3).add(vec3(0.055, 0.045, 0.035)), sign.mul(0.75))); alb.mulAssign(float(1).sub(front.mul(smoothstep(0.045, 0, abs(box.sub(1)))).mul(0.3))); alb.mulAssign(float(1).sub(front.mul(smoothstep(0.03, 0.018, hole)).mul(0.85)));
  alb.assign(mix(alb, vec3(0.2, 0.075, 0.03), front.mul(smoothstep(0.035, 0.0, abs(abs(x).sub(0.48)))).mul(smoothstep(5.35, 5.87, y).mul(step(y, 5.87)).add(smoothstep(6.65, 7.23, y).mul(step(y, 7.23)))).mul(0.55)));
  // every brick has rounded edges and lies a hair askew: what makes light along a wall catch on it
  const bend = T.mul(smoothstep(0.93, 1, f.x).sub(smoothstep(0.07, 0, f.x)).mul(0.5).add(h.sub(0.5).mul(0.12))).add(UP.mul(smoothstep(0.82, 1, f.y).sub(smoothstep(0.18, 0, f.y)).mul(0.5).add(h2.sub(0.5).mul(0.12)))), Nb = normalize(N.add(bend.mul(near)));
  const sun = sunDir(light), drop = sun.y.div(dot(sun, N).max(0.03)); let shade = float(1); for (const [low, out] of FRONT.over) shade = shade.mul(lineUnder(y, low, out, drop)); let ledge = float(0); for (const u of FRONT.up) ledge = ledge.max(smoothstep(0.78, 0.74, abs(x.sub(u)))); shade = shade.mul(mix(float(1), lineUnder(y, ...FRONT.ledge, drop), ledge));
  const shadow = S.at(P, N).mul(mix(float(1), shade, front)), ao = mix(float(1), smoothstep(-0.75, 0, L.z).mul(0.6).add(0.4), cut).mul(mix(float(0.75), float(1), joint.max(near.oneMinus())));
  return light.fog(light.lit({ P, N: Nb, alb, rough: float(0.93), ao, shadow }).add(S.lampsOn(P, Nb, light.U).mul(alb)), P); })(); return m; }

// ---- paint on wood and iron: six colours in one draw ----
function oldpaint(light, S) { const m = basic('oldpaint'); m.colorNode = Fn(() => {
  const P = positionWorld, N = normalize(normalWorld), L = place().toVar(), k = L.w; let colour = vec3(...COLOURS[0]); for (let i = 1; i < COLOURS.length; i++) colour = mix(colour, vec3(...COLOURS[i]), step(i - 0.5, k)); const wood = within(k, 1.5, 2.5).toVar(), gold = step(4.5, k).toVar(), dark = within(k, 3.5, 4.5);
  const near = smoothstep(0.03, 0.006, TSL.fwidth(L.x).add(TSL.fwidth(L.y))), grain = noise(L.x.add(L.z).mul(46), L.y.mul(1.7), 3).mul(near).toVar(), patch = mx_noise_float(L.xyz.mul(4.3)).toVar(), fine = mx_noise_float(L.xyz.mul(27)).mul(near);
  const up = N.y.max(0), worst = smoothstep(1.3, 0.2, L.y).mul(0.3).add(up.mul(0.35)), chip = smoothstep(0.52, 0.6, patch.mul(0.62).add(fine.mul(0.4)).add(worst)).mul(float(1).sub(gold.mul(0.6))).mul(float(1).sub(dark.mul(0.7))).toVar();
  const alb = colour.mul(patch.mul(0.16).add(1)).mul(mix(float(1), grain.mul(0.42).add(1), wood)).toVar(), bare = mix(vec3(0.30, 0.235, 0.17).mul(grain.mul(0.4).add(1)), vec3(0.15, 0.06, 0.032), dark);
  alb.assign(mix(alb, alb.mul(0.72).add(vec3(0.075, 0.06, 0.05)), smoothstep(-0.2, 0.7, noise(L.x.mul(1.3), L.y.mul(0.8), 7)).mul(0.55))); alb.assign(mix(alb, bare, chip.mul(0.9)));   // sun has taken some of it, the rest has come off
  alb.assign(mix(alb, vec3(0.40, 0.265, 0.175), up.mul(0.45).add(smoothstep(0.75, 0.15, L.y).mul(0.35)).mul(smoothstep(-0.5, 0.5, patch))));   // dust
  const ao = smoothstep(-1.1, 0.05, L.z).mul(0.65).add(0.35).mul(mix(float(1), float(0.6), step(N.y, -0.5))), sun = sunDir(light), drop = sun.y.div(dot(sun, N).max(0.03)), shade = lineUnder(L.y, ...FRONT.over[0], drop);
  return light.fog(light.lit({ P, N, alb, rough: mix(float(0.62), float(0.34), gold).add(chip.mul(0.25)), ao, metal: gold.mul(0.35), shadow: S.at(P, N).mul(mix(shade, float(1), step(0.12, L.z))) }).add(S.lampsOn(P, N, light.U).mul(alb)), P); })(); return m; }

// ---- glass ----
// what a pane mirrors: the fronts over the street, the road before them, the sky over them. d: the mirrored way in the front's own frame, [right, up, out]
function street(light, p, d, r, N) { const t = float(24.8).div(d.z.max(0.02)), x = p.x.add(d.x.mul(t)), y = p.y.add(d.y.mul(t)), lot = floor(x.div(9.5)), h = hash(lot.add(500)), top = h.mul(4).add(5.4), u = fract(x.div(2.4)), paint = mix(mix(vec3(0.5, 0.4, 0.28), vec3(0.28, 0.12, 0.075), step(0.4, h)), vec3(0.3, 0.42, 0.36), step(0.78, h));
  const hollow = soft(u, 0.26, 0.74, 0.04).mul(soft(fract(y.div(3.7)), 0.24, 0.8, 0.03)), sky = light.skyOf(normalize(vec3(r.x, abs(r.y).add(0.02), r.z))), lights = light.skyOf(UP).mul(0.75).add(sunlight(light).mul(dot(sunDir(light), N).negate().max(0)));
  const wall = paint.mul(hollow.mul(-0.75).add(1)).mul(lights), road = vec3(0.1, 0.095, 0.09).mul(light.skyOf(UP).add(sunlight(light).mul(sunDir(light).y.max(0)).mul(0.6))); return mix(mix(wall, sky, smoothstep(-0.12, 0.12, y.sub(top))), road, smoothstep(0.1, -0.1, y)); }
const bottle = (u, v, h) => step(abs(u.sub(0.5)), 0.3).mul(step(v, h.mul(0.06).add(0.19))).max(step(abs(u.sub(0.5)), 0.1).mul(step(v, h.mul(0.05).add(0.29)))).mul(step(0, v)), brew = (h) => mix(mix(vec3(0.03, 0.12, 0.045), vec3(0.28, 0.11, 0.025), step(0.42, h)), vec3(0.4, 0.4, 0.34), step(0.84, h));

// the saloon's room: boards, a papered wall, a pressed ceiling, shelves of bottles round a mirror, a bar with two men at it, tables, three lamps on cords. The sun falls in through the two windows
function saloon(light, S, p, d, P, N, T) { const R = FRONT.room, s = sunDir(light), sun = vec3(dot(s, T), s.y, dot(s, N)).toVar(), night = dusk(light), dir = vec3(d.x, d.y, d.z.min(-0.02)).toVar(), sky = light.skyOf(normalize(N.add(UP.mul(0.4)))).toVar(), on = S.at(P, N).toVar();
  const lamps = [[-3, 3.05, -3.2], [0, 3.05, -3.2], [3, 3.05, -3.2]], far = (a, lo, hi, v) => mix(float(lo), float(hi), step(0, a)).sub(v).div(mix(min(a, -0.0001), max(a, 0.0001), step(0, a)));
  const seen = (alb, h) => { let warm = float(0); for (const l of lamps) { const v = vec3(...l).sub(h); warm = warm.add(float(1).div(dot(v, v).mul(0.7).add(0.6))); }
    const back = h.z.negate().div(sun.z.max(0.02)), wx = abs(h.x.add(sun.x.mul(back))), wy = h.y.add(sun.y.mul(back)), patch = soft(wx, 1.75, 4.75, 0.05).mul(soft(wy, 0.95, 3.75, 0.05)).mul(smoothstep(0.04, 0.045, abs(wx.sub(3.25)))).mul(step(0.02, sun.z));
    return alb.mul(sky.mul(exp(h.z.mul(0.42)).mul(0.5).add(0.025)).add(sunlight(light).mul(patch).mul(on).mul(0.5)).add(vec3(1, 0.6, 0.27).mul(warm).mul(mix(float(0.22), float(1.15), night)))); };
  const tb = float(R.back).sub(p.z).div(dir.z), ty = far(dir.y, R.floor, R.top, p.y), tx = far(dir.x, -R.x, R.x, p.x), t = min(tb, min(ty, tx)).toVar(), h = p.add(dir.mul(t)).toVar(), isY = step(ty, min(tb, tx)), isX = step(tx, min(tb, ty)).mul(isY.oneMinus());
  const u = h.x.div(0.12), shelf = h.y.sub(1.62).div(0.46), v = fract(shelf).mul(0.46), kind = hash(floor(u).add(floor(shelf).mul(57)).add(300)), racks = within(h.y, 1.62, 3.0).mul(step(1.35, abs(h.x))).mul(step(abs(h.x), 4.3)), glass = within(h.y, 1.6, 3.1).mul(step(abs(h.x), 1.2));
  let wall = mix(vec3(0.10, 0.045, 0.022), vec3(0.2, 0.16, 0.09), step(3.3, h.y)); wall = mix(wall, brew(kind).mul(1.5), racks.mul(bottle(fract(u), v, kind))); wall = mix(wall, vec3(0.45, 0.43, 0.38), glass);
  const papered = mix(vec3(0.11, 0.05, 0.025), mix(vec3(0.13, 0.17, 0.10), vec3(0.2, 0.22, 0.13), step(0.5, fract(h.z.mul(3)))), step(1.5, h.y)), boards = vec3(0.17, 0.095, 0.05).mul(hash(floor(h.x.div(0.14)).add(60)).mul(0.5).add(0.7)), tin = vec3(0.36, 0.32, 0.24).mul(smoothstep(0.02, 0.1, abs(fract(h.x.div(0.6)).sub(0.5))).mul(smoothstep(0.02, 0.1, abs(fract(h.z.div(0.6)).sub(0.5)))).mul(0.4).add(0.6));
  const c = seen(mix(mix(wall, papered, isX), mix(boards, tin, step(0, dir.y)), isY), h).toVar(), sheet = (z) => { const k = float(z).sub(p.z).div(dir.z); return p.add(dir.mul(k)); }, lay = (q, alb, a) => c.assign(mix(c, seen(alb, q), a));
  { const q = sheet(-4.8).toVar(), bar = step(q.y, 1.42).mul(step(abs(q.x), 4.2)); lay(q, mix(vec3(0.15, 0.06, 0.028), vec3(0.5, 0.33, 0.1), within(q.y, 0.5, 0.54)).mul(smoothstep(0.02, 0.05, abs(fract(q.x.div(0.9)).sub(0.5))).mul(0.5).add(0.5)), bar); }
  { const q = sheet(-4.3).toVar(); for (const [x, shirt] of [[-2.6, [0.34, 0.33, 0.3]], [3.35, [0.09, 0.13, 0.2]]]) { const a = q.x.sub(x), body = step(abs(a), 0.23).mul(within(q.y, 1.25, 1.86)), legs = within(abs(a), 0.02, 0.17).mul(within(q.y, 0.3, 1.26)), head = step(length(vec2(a, q.y.sub(2.0))), 0.115), hat = step(abs(a), 0.2).mul(within(q.y, 2.05, 2.08)).max(step(abs(a), 0.115).mul(within(q.y, 2.07, 2.2)));
    lay(q, vec3(...shirt), body); lay(q, vec3(0.05, 0.055, 0.075), legs); lay(q, vec3(0.32, 0.18, 0.12), head); lay(q, vec3(0.12, 0.07, 0.04), hat); } }
  { const q = sheet(-3.2).toVar(), a = min(abs(q.x), abs(abs(q.x).sub(3))), o = length(vec2(a, q.y.sub(3.05))); c.assign(mix(c, vec3(0.02), step(a, 0.012).mul(step(3.2, q.y)))); c.addAssign(vec3(1, 0.62, 0.28).mul(smoothstep(0.7, 0.1, o)).mul(0.05)); c.assign(mix(c, vec3(1, 0.74, 0.42).mul(mix(float(0.9), float(1.7), night)), smoothstep(0.17, 0.15, o))); }
  { const q = sheet(-1.9).toVar(), a = abs(abs(q.x).sub(3.2)), table = step(a, 0.52).mul(within(q.y, 1.02, 1.08)).max(step(a, 0.04).mul(step(q.y, 1.03))), e = abs(a.sub(0.85)), chair = step(e, 0.2).mul(within(q.y, 0.72, 0.77).max(within(q.y, 1.16, 1.24))).max(within(e, 0.16, 0.2).mul(step(q.y, 1.2))).max(step(e, 0.17).mul(within(q.y, 0.77, 1.2)).mul(step(fract(e.div(0.075)), 0.35))); lay(q, vec3(0.16, 0.075, 0.035), table.max(chair)); }
  return { c, lay, sheet, sky, on, sun, night }; }

const eyeWay = (P, N, T) => { const v = normalize(P.sub(cameraPosition)); return { v, d: vec3(dot(v, T), v.y, dot(v, N)) }; };
// old glass is not flat: each pane bends what it mirrors a little
const wavy = (N, T, L) => normalize(N.add(T.mul(noise(L.x.mul(1.7), L.y.mul(1.1), 11).mul(0.014))).add(UP.mul(noise(L.x.mul(1.3), L.y.mul(1.9), 17).mul(0.014))));
function glazed(light, S, P, N, T, L, v, behind) { const G = wavy(N, T, L), r = reflect(v, G), f = pow(float(1).sub(dot(v.negate(), G).max(0)), float(5)).mul(0.9).add(0.085), grime = smoothstep(-0.2, 0.8, noise(L.x.mul(2.1), L.y.mul(1.4), 21)).mul(0.05).add(0.02).toVar();
  return mix(mix(behind, street(light, L.xyz, vec3(dot(r, T), r.y, dot(r, N)), r, N), f), light.lit({ P, N, alb: vec3(0.42, 0.33, 0.25), rough: float(1), shadow: S.at(P, N) }), grime); }
function shoppane(light, S) { const m = basic('shoppane'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), T = normalize(cross(UP, N)), L = place().toVar(), { v, d } = eyeWay(P, N, T), k = saloon(light, S, L.xyz, d, P, N, T);
  // in the right window bottles stand on the sill; in the left one a cloth hangs on a brass rail, drawn a hand's width open
  { const q = k.sheet(-0.55).toVar(), u = q.x.div(0.15), h = hash(floor(u).add(800)); k.lay(q, brew(h).mul(1.5), bottle(fract(u), q.y.sub(0.95).mul(0.8), h).mul(step(0.5, hash(floor(u).add(77)))).mul(within(q.x, 1.8, 4.7))); }
  { const q = k.sheet(-0.42).toVar(), fold = sin(q.x.mul(34).add(noise(q.x.mul(3), q.y, 2).mul(2.5))), cloth = within(q.x, -4.8, -1.7).mul(within(q.y, 0.9, 1.92)).mul(step(0.07, abs(q.x.add(3.05)).add(q.y.mul(0.03)))); const lit = k.sky.mul(0.42).add(sunlight(light).mul(k.sun.z.max(0)).mul(k.on).mul(0.8)).add(vec3(1, 0.6, 0.27).mul(k.night).mul(0.42)); k.c.assign(mix(k.c, vec3(0.50, 0.43, 0.32).mul(fold.mul(0.2).add(0.8)).mul(lit), cloth)); k.c.assign(mix(k.c, vec3(0.5, 0.34, 0.12).mul(lit), within(q.x, -4.8, -1.7).mul(within(q.y, 1.92, 1.945)))); }
  const foot = smoothstep(1.35, 0.9, L.y).mul(0.12); return light.fog(mix(glazed(light, S, P, N, T, L, v, k.c), light.lit({ P, N, alb: vec3(0.42, 0.31, 0.22), rough: float(1), shadow: S.at(P, N) }), foot), P); })(); return m; }
// the doorway: the same room, no glass before it
function doorway(light, S) { const m = basic('doorway'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), T = normalize(cross(UP, N)), L = place().toVar(), { d } = eyeWay(P, N, T); return light.fog(saloon(light, S, L.xyz, d, P, N, T).c, P); })(); return m; }
// a window upstairs: a blind drawn down some way, curtains, a dark room with a papered wall; two of them have somebody in after dark
function roompane(light, S) { const m = basic('roompane'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), T = normalize(cross(UP, N)), L = place().toVar(), { v, d } = eyeWay(P, N, T), i = floor(L.x.div(2.75).add(2)), x0 = i.sub(1.5).mul(2.75), h = hash(i.add(41)), p = vec3(L.x.sub(x0), L.y, L.z).toVar(), dir = vec3(d.x, d.y, d.z.min(-0.02));
  const sky = light.skyOf(normalize(N.add(UP.mul(0.4)))).toVar(), night = dusk(light), sun = sunlight(light).mul(dot(N, sunDir(light)).max(0)).mul(S.at(P, N)).toVar(), home = within(i, 0.5, 1.5).add(step(2.5, i)), glow = vec3(1, 0.66, 0.34).mul(night).mul(home).toVar(), at = (z) => p.add(dir.mul(float(z).sub(p.z).div(dir.z)));
  const back = at(-4), high = float(8.2).sub(p.y).div(max(dir.y, 0.0001)), deep = float(-4).sub(p.z).div(dir.z), top = step(high, deep).mul(step(0.0001, dir.y)), c = mix(vec3(0.2, 0.17, 0.12).mul(step(0.5, fract(back.x.mul(2.5))).mul(0.25).add(0.75)), vec3(0.42, 0.4, 0.34), top).mul(sky.mul(0.13).add(glow.mul(0.5)).add(0.004)).toVar();
  const q = at(-0.46).toVar(), a = abs(q.x), drape = step(mix(float(0.3), float(0.52), smoothstep(7.3, 5.9, q.y).mul(smoothstep(5.0, 6.1, q.y))), a), cloth = mix(vec3(0.5, 0.45, 0.36), vec3(0.28, 0.07, 0.05), step(0.6, h)).mul(sin(q.x.mul(46)).mul(0.22).add(0.78)); c.assign(mix(c, cloth.mul(sky.mul(0.4).add(sun.mul(0.7)).add(glow.mul(0.3))), drape));
  const b = at(-0.38), low = mix(float(7.45), float(6.1), hash(i.add(9))), blind = step(low, b.y); c.assign(mix(c, vec3(0.50, 0.42, 0.28).mul(sky.mul(0.45).add(sun.mul(0.8)).add(glow.mul(0.45))).mul(smoothstep(0, 0.05, abs(b.y.sub(low.add(0.05)))).mul(0.4).add(0.6)), blind));
  return light.fog(glazed(light, S, P, N, T, L, v, c), P); })(); return m; }

// ---- the ground at the wall's foot ----
// a crack: where a wandering noise passes nought, broken off here and there
const crack = (x, z, seed, thin) => smoothstep(thin, thin * 0.35, abs(noise(x.mul(0.62), z.mul(0.62), seed).add(noise(x.mul(3.1), z.mul(3.1), seed + 3).mul(0.16)))).mul(smoothstep(-0.05, 0.12, noise(x.mul(0.45), z.mul(0.45), seed + 9)));
function oldwalk(light, S) { const m = basic('oldwalk'); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), L = place().toVar(), x = L.x, z = L.z, kerb = step(0.5, L.w).toVar(), near = smoothstep(0.05, 0.008, TSL.fwidth(x).add(TSL.fwidth(z))).toVar();
  const long = mix(float(1.55), float(2.4), kerb), a = x.div(long), slab = floor(a).add(step(1.55, z).mul(31)), gx = abs(fract(a).sub(0.5)).oneMinus().sub(0.5).mul(long), gz = mix(abs(z.sub(1.55)), float(1), kerb), gap = min(gx, gz), tone = hash(slab.add(210)), stain = noise(x.mul(1.1), z.mul(1.1), 31), grit = noise(x.mul(70), z.mul(70).add(L.y.mul(70)), 3).mul(near);
  const alb = vec3(0.36, 0.33, 0.285).mul(tone.mul(0.22).add(0.88)).mul(stain.mul(0.2).add(1)).mul(grit.mul(0.14).add(1)).toVar(); alb.mulAssign(float(1).sub(smoothstep(0.3, 0.75, noise(x.mul(2.3), z.mul(2.3), 14)).mul(0.4)));
  const spot = vec2(x, z).div(0.42), cell = floor(spot), hs = hash(cell.x.add(cell.y.mul(37)).add(700)), gum = step(0.72, hs).mul(smoothstep(0.07, 0.05, length(fract(spot).sub(vec2(0.5).add(hs.sub(0.86)))))); alb.mulAssign(float(1).sub(gum.mul(0.45).mul(kerb.oneMinus())));
  // the kerb was painted red, more than once; its edge has lost it to tyres and boots
  const edge = smoothstep(3.1, 3.2, z).mul(0.3).add(0.05), chip = smoothstep(0.38, 0.46, noise(x.mul(5), z.mul(9).add(L.y.mul(9)), 51).mul(0.5).add(noise(x.mul(19), z.mul(19).add(L.y.mul(19)), 52).mul(0.35)).add(edge)); alb.assign(mix(alb, mix(vec3(0.34, 0.062, 0.05), vec3(0.42, 0.13, 0.105), smoothstep(-0.3, 0.5, stain)).mul(grit.mul(0.12).add(1)), kerb.mul(chip.oneMinus())));
  alb.assign(mix(alb, vec3(0.05, 0.042, 0.035), smoothstep(0.014, 0.006, gap).mul(0.85))); alb.mulAssign(float(1).sub(crack(x, z, 60, 0.012).mul(0.7)));
  alb.assign(mix(alb, vec3(0.17, 0.12, 0.085), smoothstep(0.55, 0.0, z).mul(0.6).mul(kerb.oneMinus()))); alb.assign(mix(alb, vec3(0.42, 0.275, 0.18), smoothstep(0.05, 0.7, noise(x.mul(0.8), z.mul(1.6), 71)).mul(0.4)));   // dirt along the wall, sand blown over it
  alb.assign(mix(alb, vec3(0.2, 0.1, 0.05), smoothstep(0.3, 0.04, abs(x.sub(5.2)).add(noise(z.mul(3), x, 5).mul(0.08))).mul(smoothstep(2.6, 0.2, z)).mul(kerb.oneMinus()).mul(0.55)));   // out of the rain pipe
  const Nb = normalize(N.add(vec3(noise(x.mul(8), z.mul(8), 80), 0, noise(x.mul(8), z.mul(8), 90)).mul(0.05).mul(near))), ao = mix(smoothstep(-0.3, 0.6, z).mul(0.45).add(0.55), float(1), kerb); return light.fog(light.lit({ P, N: Nb, alb, rough: float(0.92), ao, shadow: S.at(P, N) }).add(S.lampsOn(P, N, light.U).mul(alb)), P); })(); return m; }
// marks on the tar before it, lying over the road and its paint: a mended trench, seams run full, oil under where cars stand, sand along the kerb, paint worn through. Nothing where alpha is nought
function tarmarks(light, S) { const m = basic('tarmarks', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.colorNode = Fn(() => { const P = positionWorld, N = vec3(0, 1, 0), L = place().toVar(), x = L.x, z = L.z, grit = noise(x.mul(38), z.mul(38), 7);
  const wob = noise(x.mul(1.4), z.mul(1.4), 3).mul(0.05), px = abs(x.sub(1.1).add(wob)).sub(1.5), pz = abs(z.sub(5.9).add(wob)).sub(1.05), box = max(px, pz), trench = smoothstep(0.02, -0.02, box), rim = smoothstep(0.06, 0.03, abs(box)), seam = smoothstep(0.045, 0.02, abs(z.sub(8.1).add(noise(x.mul(0.8), float(2), 5).mul(0.35)))).max(crack(x, z, 90, 0.03)).max(rim);
  const oil = smoothstep(0.15, 0.7, noise(x.mul(1.3), z.mul(1.3), 44).add(smoothstep(1.4, 0.2, abs(z.sub(5.3))).mul(0.35)).sub(0.12)), worn = smoothstep(0.1, 0.3, grit.mul(0.6).add(noise(x.mul(3), z.mul(3), 12).mul(0.5))), sand = smoothstep(0.75, 0.0, z.sub(3.2).add(noise(x.mul(1.6), z, 25).mul(0.3))).mul(grit.mul(0.3).add(0.75));
  let alb = vec3(0.066, 0.064, 0.063), a = worn.mul(0.6); const over = (colour, k) => { alb = mix(alb, colour, k); a = max(a, k); }; over(vec3(0.045, 0.043, 0.042).mul(grit.mul(0.2).add(1)), trench.mul(0.8)); over(vec3(0.028, 0.026, 0.025), oil.mul(0.6)); over(vec3(0.018, 0.017, 0.017), seam.mul(0.85)); over(vec3(0.36, 0.23, 0.15), sand.mul(0.65));
  const ends = smoothstep(6.4, 5.7, abs(x)).mul(smoothstep(9.1, 8.6, z)); return vec4(light.fog(light.lit({ P, N, alb, rough: float(1), shadow: S.at(P, N) }).add(S.lampsOn(P, N, light.U).mul(alb)), P), a.clamp(0, 1).mul(ends)); })(); return m; }

export const WORN = { oldbrick: { make: oldbrick, cast: true }, oldpaint: { make: oldpaint, cast: true }, shoppane: { make: shoppane }, doorway: { make: doorway }, roompane: { make: roompane }, oldwalk: { make: oldwalk }, tarmarks: { make: tarmarks } };
