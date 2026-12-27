// app/home/world/areas/cinema/index.js: MOONRISE, the drive-in cinema where the south loop meets the rim road, on the level ground cut for it (outside/network.js FLATS, 'drive-in'). The film still
// runs every night, for five cars that have not moved in years and for the one who lives in the caravan and changes the reels.
// Own +z looks at the hub: the screen's lit face is turned the other way, to the road, so that whoever drives up the loop has it before them. The painter had its back.
// Three rows of low banks lift the cars' noses to it. In and out by one way that parts behind its mouth at the rim road (hub/roads_yards.js); between the rows and along the edges the ground is free.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { raise, put, stand, painting, word, rnd, under, mark, prints } from '../../props/index.js';
import { sheet, sandy } from '../old_race/sand.js';
import { ROADS } from '../../outside/network.js';
import { YARDS, yardSoon, yardMesh } from '../../hub/roads_yards.js';

const RAD = Math.PI / 180, PI = Math.PI;
export const SCREEN = { z: 46, w: 24, h: 11, foot: 4.4 }, ROWS = [[40, 33], [57, 30], [74, 24]];   // the rows: metres from the screen, and how far they reach to each side of it, degrees
// how high a row's bank lies over the land: across it v 0 to 1 from the screen's side, along it u
const rise = (u, v) => { const k = Math.min(1, (1 - Math.abs(u * 2 - 1)) * 7), s = v < 0.3 ? v / 0.3 : (1 - v) / 0.7; return -0.12 + 0.62 * k * Math.sin(Math.max(0, s) * PI / 2) ** 1.5; };
const heaped = (x, z) => { const a = Math.atan2(x, SCREEN.z - z) / RAD, b = Math.hypot(x, SCREEN.z - z); for (const [R, far] of ROWS) { const v = (b - R + 1.5) / 9; if (v > 0 && v < 1 && Math.abs(a) < far + 4) return Math.max(0, rise((a / (far + 4) + 1) / 2, v)); } return 0; };
const spot = (a, r) => [r * Math.sin(a * RAD), SCREEN.z - r * Math.cos(a * RAD)], STEP = 6.6;

// what is made in Blender after photographs (tools/blender/props_cinema/cinema.py)
const SET = { file: 'props_cinema/cinema.glb', sheet: 'props_cinema/cinema', at: 70 }, one = (w, node, o) => stand(w, SET, node, o);
const aloft = (w, fn) => { const was = w.foot; w.foot = -1e4; fn(); w.foot = was; };   // what hangs in the air: no sand is blown on it from its own foot up (kit/baked.js)

// the screen's tower: seven trestles raked back, boards behind for the painter, a side wall at each end, the black border, a walk under the painting and lamps over it. Its lit face at z 0 of its own frame
function tower(w) { const { w: W, h: H, foot: F, z: Z } = SCREEN, low = F - 0.7, wide = W + 1.6, bay = wide / 7; w.at(0, 0, Z, PI, () => {
  for (let i = 0; i < 7; i++) one(w, 'bent', { x: -11.4 + i * 3.8, z: -0.25, seen: 'timber' });
  aloft(w, () => { for (let i = 0; i < 7; i++) { one(w, 'clad', { x: (i - 3) * bay, y: low, z: -1.29, turn: PI, size: [bay / 3.84, 1, 1], paint: 'old cream', seen: 'timber' }); one(w, 'walk', { x: (i - 3) * bay, y: low + 0.08, z: -1.3, turn: PI, size: [bay / 3.84, 1, 1], seen: 'timber' }); }
  for (const s of [1, -1]) one(w, 'end', { x: s * (wide / 2 - 0.08), y: low, z: -0.66, turn: s > 0 ? 0 : PI, seen: 'timber' });
  w.box('black', wide - 0.06, H + 1.36, 0.07, 0, low + 0.02, -0.06); w.box('timber', wide - 0.1, 0.05, 1.2, 0, low + 0.01, -0.67); w.box('zinc', wide + 0.1, 0.04, 1.36, 0, F + H + 0.69, -0.66);
  for (let i = 0; i < 12; i++) { one(w, 'rim', { x: -11 + i * 2, y: F + H, z: 0.05 }); one(w, 'rim', { x: -11 + i * 2, y: F - 0.52, z: 0.05 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) one(w, 'rim', { x: s * W / 2, y: F + 0.92 + i * 1.84 - 0.02, z: 0.05, turn: { rz: -s * PI / 2 }, size: [0.92, 1, 1] });
  for (const x of [-8, 0, 8]) one(w, 'flood', { x, y: F + H + 0.42, z: -1.33, turn: PI, seen: 'teal' }); });
  painting(w, 'screen', 0, F + H / 2, -1.345, PI, 22); }); for (let i = 0; i < 7; i++) for (const z of [Z + 0.25, Z + 3.35]) under(w, -11.4 + i * 3.8, z, 0, 0.7, 0.7); }

function post(w, x, z, y, turn, r) { w.at(x, y, z, { ry: turn, rz: (r() - 0.5) * 0.14, rx: (r() - 0.5) * 0.1 }, () => { one(w, 'speakerpost', { seen: 'cream' }); for (const s of [-1, 1]) if (r() > 0.14) aloft(w, () => one(w, 'speaker', { x: s * 0.15, y: 1.0, z: 0.07, turn: (r() - 0.5) * 0.3, seen: 'grey' })); }); }

// where one buys something to eat, and over it the room the film comes out of
function hut(w) { under(w, 0, -50.5, 0, 13.2, 8.4); w.at(0, 0, -51, 0, () => { one(w, 'hut', { seen: 'cream' }); w.box('bulb', 0.3, 0.2, 0.02, -0.7, 4.76, 1.625); w.afar(() => { w.box('coral', 13.9, 0.3, 8.7, 0, 3.12, 0.5); w.box('teal', 12.05, 1, 6.05, 0, 0.14, 0); w.box('black', 6.4, 1.2, 0.05, -1.9, 1.2, 3.02); }); });
  put(w, 'table', -9.5, -44.5, 0.3); put(w, 'chair', -10.6, -43.6, 2.4, { paint: 'coral' }); put(w, 'bin', 5.2, -45.4, 0.2, { paint: 'coral' }); put(w, 'barrel', 7.4, -48.6, 0, { paint: 'coral', open: true }); put(w, 'crate', 7.6, -52, 0.2); put(w, 'crate', 7.7, -53.1, 1.7, { open: true }); put(w, 'bench', -9.6, -48.6, PI / 2, { paint: 'teal' }); }

// the sign by the road: its name in tubes of light toward the road, painted on its other side
function board(w, x, z, ground) { w.at(x, ground(x, z), z, PI, () => { one(w, 'sign', { paint: '', seen: 'cream' }); w.sign('cream', 'tubegold', 'MOONRISE', 1.08, 0, 7.06, 0.185); one(w, 'letter_m', { x: 2.0, y: 0.05, z: 0.9, turn: { rx: -1.5, rz: 0.4 } }); w.afar(() => w.box('teal', 9.5, 2.1, 0.42, 0, 6.55, 0)); }); for (const s of [-3.6, 3.6]) under(w, x + s, z, 0, 0.9, 0.9); (w.stood ||= []).push({ x, z, r: 5 }); }

// the board fence along a line of points: bays of 2.4 m, each square to the ground it stands on; some have gone
function boards(w, pts, { gone, seed, paint }) { const r = rnd(seed), G = w.ground; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], L = Math.hypot(c - a, d - b), n = Math.round(L / 2.4), at = (t) => [a + (c - a) * t, b + (d - b) * t];
  for (let k = 0; k < n; k++) { const lost = r() < gone, [x, z] = at((k + 0.5) / n), [x0, z0] = at(k / n), [x1, z1] = at((k + 1) / n), y0 = G(x0, z0), y1 = G(x1, z1), ry = -Math.atan2(d - b, c - a); (w.stood ||= []).push({ x, z, r: 0.9 }); if (lost) { if (r() < 0.75) one(w, 'fence_b', { x: x + 0.5, y: (y0 + y1) / 2 + 0.05, z: z + 0.4, turn: { ry: ry + (r() - 0.5) * 0.3, rx: -1.5, rz: 0 }, size: [L / n / 2.4, 1, 1], paint, seen: 'teal' }); continue; } one(w, r() < 0.62 ? 'fence_a' : 'fence_b', { x, y: (y0 + y1) / 2, z, turn: { ry, rz: Math.atan2(y1 - y0, L / n), rx: (r() - 0.5) * 0.05 }, size: [L / n / 2.4, 1, 1], paint, seen: 'teal' }); under(w, x, z, ry, L / n, 0.05, 0.6);
    if (r() < 0.5) { const [u, v] = at((k + r()) / n); tuft(w, u, v, 0.8 + r() * 0.7, r() * 6.28); } } } }
const tuft = (w, x, z, s, turn) => w.fine(() => one(w, 'tuft', { x, y: w.ground(x, z) - 0.01, z, turn, size: s }));
const litter = (w, x, z, turn, s = 1) => w.fine(() => one(w, 'litter', { x, y: w.ground(x, z) + 0.005, z, turn, size: s }));

// THE FILM: a road by night from behind a bonnet, a car ahead of it that is never caught. Drawn here, in light alone; by day it is a white board that has seen some weather
function film(ctx) { const { TSL, light } = ctx, { Fn, float, vec3, uv, time, sin, abs, fract, floor, step, smoothstep, mix, hash, length, vec2, positionWorld, normalWorld, normalize, mx_noise_float } = TSL, m = new THREE.MeshBasicNodeMaterial(); m.name = 'cinema-film'; m.setupEnvironment = () => null;
  m.colorNode = Fn(() => { const P = positionWorld, q = uv(), t = time.mul(0.9), sky = float(0.5), jump = hash(floor(time.mul(16))).sub(0.5).mul(0.003), y = q.y.add(jump), d = sky.sub(y).max(0.0008), far = float(1).sub(d.div(sky)), turn = sin(t.mul(0.21)).mul(0.16).add(sin(t.mul(0.083)).mul(0.1));
    const mid = float(0.5).add(turn.mul(far.mul(far))), x = q.x.sub(mid), half = d.mul(0.72).add(0.006), run = float(0.11).div(d).add(t.mul(2.1));
    const ridge = sky.add(mx_noise_float(vec3(q.x.mul(2.6).add(turn.mul(1.4)), 3.1, 0)).mul(0.09).add(0.075)).add(mx_noise_float(vec3(q.x.mul(9).add(turn.mul(4)), 8.4, 0)).mul(0.02)), moon = length(vec2(q.x.sub(0.72).mul(2.18), q.y.sub(0.83))), up = mix(0.42, 0.13, smoothstep(0.5, 1, q.y)).add(smoothstep(0.062, 0.054, moon).mul(0.8)).add(smoothstep(0.3, 0.05, moon).mul(0.13));
    const above = mix(float(0.05), up, smoothstep(0, 0.006, q.y.sub(ridge))), beam = smoothstep(0.62, 0.0, abs(x).div(d.mul(1.6).add(0.05))).mul(smoothstep(0.02, 0.2, d)), sand = float(0.13).add(beam.mul(0.4)).mul(hash(floor(run.mul(5)).add(floor(x.div(half).mul(5)).mul(17)).add(900)).mul(0.25).add(0.85)), tar = float(0.05).add(beam.mul(0.13)), edge = smoothstep(0.045, 0.02, abs(abs(x).div(half).sub(0.9))).mul(0.55), dash = step(abs(x).div(half), 0.035).mul(step(fract(run), 0.5)).mul(0.85);
    const below = mix(sand, tar.add(edge.add(dash).mul(beam.mul(0.8).add(0.25))), step(abs(x).div(half), 1)), road = mix(below, above, step(sky, y));
    // the one ahead: a round tail, two wheels, two small lamps
    const cy = float(0.395), at = float(0.5).add(turn.mul(0.624)).add(sin(t.mul(0.6)).mul(0.012)), c = vec2(q.x.sub(at).mul(2.18), y.sub(cy).add(sin(t.mul(7)).mul(0.0012))), body = smoothstep(1.03, 0.97, length(vec2(c.x.div(0.047), c.y.sub(0.012).div(0.036)))), wheel = smoothstep(1.05, 0.95, length(vec2(abs(c.x).sub(0.062).div(0.012), c.y.add(0.008).div(0.026)))), lamp = smoothstep(0.0085, 0.004, length(vec2(abs(c.x).sub(0.026), c.y.sub(0.014))));
    const pic = mix(road, float(0.025), body.max(wheel)).add(lamp.mul(0.9)), worn = hash(floor(time.mul(16)).add(40)), line = smoothstep(0.0012, 0, abs(q.x.sub(hash(floor(time.mul(2.3))))) ).mul(step(0.55, worn)).mul(0.25), dim = smoothstep(0.78, 0.3, length(q.sub(0.5))).mul(0.35).add(0.65), shake = worn.mul(0.1).add(0.92);
    const N = normalize(normalWorld), board = vec3(0.66, 0.64, 0.59).mul(mx_noise_float(vec3(q.x.mul(34), q.y.mul(1.7), 2)).mul(0.07).add(0.97)).mul(mix(1, 0.9, step(fract(q.x.mul(8)), 0.012).max(step(fract(q.y.mul(4)), 0.012)))), night = smoothstep(0.35, 0.8, light.U.night);
    return light.fog(light.lit(board, N, P).add(vec3(1, 0.94, 0.82).mul(pic.mul(pic.mul(0.75).add(0.25)).add(line.mul(0.5))).mul(dim).mul(shake).mul(1.9).mul(night)), P); })();
  const { w, h, foot, z } = SCREEN, g = new THREE.PlaneGeometry(w, h).rotateY(PI).translate(0, foot + h / 2, z - 0.02), mesh = new THREE.Mesh(g, m); mesh.name = 'cinema-film'; mesh.userData.noShadow = true; return { mesh, own: [g, m] }; }

export async function build(ctx, place, kit) { const banks = [];
  const r = await raise(ctx, place, kit, (w, ground) => { const q = rnd(23); tower(w); hut(w); board(w, 47, -68, ground);
    for (const [R, far] of ROWS) { banks.push(sheet(28, 8, (u, v) => { const a = (u * 2 - 1) * (far + 4), b = R - 1.5 + 9 * v, [x, z] = spot(a, b); return [x, ground(x, z) + rise(u, v), z]; }));
      const n = Math.round(2 * far * RAD * R / STEP); for (let i = 0; i <= n; i++) { if (q() < 0.1) continue; const a = -far + 2 * far * i / n, [x, z] = spot(a, R + 2.6); post(w, x, z, ground(x, z) + 0.4, -a * RAD, q); } }
    // who came: each between two posts, its nose up the bank
    const park = (row, k, name, o) => { const [R, far] = ROWS[row], n = Math.round(2 * far * RAD * R / STEP), a = -far + 2 * far * (k + 0.5) / n, back = o.back ? PI : 0, [x, z] = spot(a, R + 4.6), G = ground(x, z); (w.stood ||= []).push({ x, z, r: 3 }); w.at(x, G + 0.1, z, { ry: -a * RAD + back, rx: back ? 0.13 : -0.13 }, () => put({ __proto__: w, ground: null, stood: [] }, name, 0, 0, 0, { y: 0, seed: row * 7 + k, ...o }));
      const land = w.ground; w.ground = (X, Z) => ground(X, Z) + heaped(X, Z) - 0.05; under(w, x, z, -a * RAD, 2.0, 5.0); w.ground = land; return [x, z, a]; };   // the dark under it lies on the bank: 5 cm lower than on a yard, there is no floor here to clear
    park(0, 2, 'car', { kind: 'saloon', paint: 'mint' }); const [px, pz, pa] = park(0, 4, 'car', { kind: 'pickup', paint: 'coral', back: true }); park(1, 3, 'car', { kind: 'saloon', paint: 'mustard' }); park(1, 7, 'car', { kind: 'pickup', paint: 'sky' }); park(2, 1, 'car', { kind: 'saloon', paint: 'brown', wheels: false });
    const s = Math.sin(pa * RAD), c = Math.cos(pa * RAD); for (const k of [-0.6, 0.5]) put(w, 'chair', px - s * 3.6 + c * k, pz + c * 3.6 + s * k, -pa * RAD, { paint: k < 0 ? 'green' : 'mustard', up: 0.35, tilt: false });
    // the one who still runs it
    put(w, 'caravan', -55, 22, 2.3, { paint: 'coral', lit: true, awning: true }); put(w, 'table', -52.4, 17.4, 0.7); put(w, 'chair', -51, 18.4, 0.9, { paint: 'teal' }); put(w, 'barrel', -58.8, 19, 0, { paint: 'teal' }); put(w, 'barrel', -59.4, 19.8, 0, { paint: 'mustard' }); put(w, 'crate', -57.6, 26, 0.5); put(w, 'planks', -61, 25, 1.1);
    boards(w, [[-72, -8], [-71, 24], [-60, 46], [-40, 56]], { gone: 0.05, seed: 4, paint: 'old teal' }); boards(w, [[72, -8], [71, 24], [60, 46], [40, 56]], { gone: 0.09, seed: 9, paint: 'old teal' });
    // what the years of cars left: oil where an engine stood, on its bank; sand trodden before the hatch; grass and paper at the foot of whatever stops the wind
    w.ground = (X, Z) => ground(X, Z) + heaped(X, Z); for (const [R, far] of ROWS) { const n = Math.round(2 * far * RAD * R / STEP); for (let i = 0; i < n; i++) { if (q() < 0.35) continue; const [x, z] = spot(-far + 2 * far * (i + 0.5) / n + (q() - 0.5), R + 3.4 + q()); mark(w, q() < 0.6 ? 'drips' : 'oil', x, z, 0.9 + q() * 1.1, q() * 6.28, 0.5 + q() * 0.4); } } w.ground = ground;
    mark(w, 'oil', 8.8, -50.6, 1.9, 1.1, 0.8); mark(w, 'drips', -2.6, -45.6, 1.5, 0.4, 0.6); mark(w, 'drips', -0.4, -45.2, 1.2, 2.4, 0.5); prints(w, [[30, -62], [18, -54], [10, -43], [-2, -38], [-20, -36]], 0.7);
    for (const [x, z, t, s] of [[-7.3, -48.6, 0.4, 1], [6.7, -46.9, 2.1, 1.1], [3.6, -45.6, 4.4, 0.9], [-8.9, -45.2, 1.3, 1], [8.7, -52.4, 5.2, 1.1], [-0.6, -44.6, 3, 0.8]]) litter(w, x, z, t, s);
    for (let i = 0; i < 26; i++) { const side = i % 4, t = q(); const [x, z] = side === 0 ? [-6.75 - q() * 0.25, -54.6 + t * 8] : side === 1 ? [6.75 + q() * 0.25, -54.6 + t * 8] : side === 2 ? [-6.4 + t * 12.8, -54.85 - q() * 0.3] : [-12 + t * 24, SCREEN.z + 0.7 + q() * 2.6]; tuft(w, x, z, 0.7 + q() * 0.8, q() * 6.28); }
    return { heaped, lamps: [{ at: [0, 9, 33], power: 9, reach: 46, colour: [1, 0.94, 0.82] }, { at: [0, 6.5, 55], power: 9, reach: 24, colour: [1, 0.8, 0.55] }, { at: [-2, 2.8, -46], power: 4, reach: 13 }, { at: [-52.5, 2.1, 20], power: 2.4, reach: 9 }] }; }, { name: 'cinema', radius: 86, size: 1024, step: 1.5 });
  if (kit) { const f = film(ctx), s = sandy(ctx, banks, 'cinema'), yard = YARDS['drive-in'], laid = [], ground = yardMesh({ made: await yardSoon({ yard, place, road: ROADS.find((q) => q.name === yard.on), land: ctx.land }, ctx.breathe), light: ctx.light, own: laid, name: 'cinema-yard' }), off = r.dispose, n = (s.mesh.geometry.index.count + ground.geometry.index.count) / 3 + 2; r.group.add(f.mesh, ground, s.mesh); r.stats.tris += n; r.stats.farTris += n; r.dispose = () => { off(); [...f.own, ...s.own, ...laid].forEach((o) => o.dispose()); }; for (const [R, far] of ROWS) for (let a = -far; a <= far; a += 7) { const [x, z] = spot(a, R + 3); r.footprints.push({ x, z, r: 5.5 }); } }
  return r; }
