// app/home/world/roadside/castshade.js: THE SHADOWS OF POSTS, RAILS, LAMPS AND SIGNS on the road and the sand, and under water on its bed. Each is a short line with a width, laid along the sun onto the ground
// as it is, and only those near the eye: one mesh, one draw, a slot for each line. What is new or stale is worked out a few lines a frame, so the sun may move and so may the eye.
//
//   castsOf(line, made, lamps) -> [numbers]    pure. made: what rail.js and signs.js handed on, { strips, copies } each. ONE CAST is SIZE numbers:
//       0-8    three points of the line itself, [x, y, z] each      9, 10    half its thickness; half its height, if it is a band that stands upright (a beam, a plate)
//       11-18  the road beside it: a point on the tar's near edge, the way across it (x, z), its width, how much higher its far edge is, and its rise a metre along
//       19     1 where street lamps stand by that road: under them the moon's shadow is hardly there
//       casting(...)    the same in steps, as lay.js has them
//   layCast(C, o, sun, ground, out) -> out      pure: six points on the ground, [x, y, z, across (-1 to 1), how hard its edge is, how dark] each
//   openCasts({ land, casts, mat, sun })  -> { mesh, look(eye), dispose }
//   castMat({ basic, light }) -> a material, MULTIPLIED on what is there, as a bridge's shadow is (bridgeshade.js)
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { LAMP } from './place.js';
import { whole } from './lay.js';

export const SIZE = 20, SEEN = 170, SLOTS = 800;            // SEEN, m: no shadow further from the eye than this. SLOTS: the most lines at once; past that the furthest go without
const LONG = 46, LOW = 0.05, DISC = 0.00465, LIFT = 0.05, HANGS = 0.3;   // m: a longer shadow has faded out; the sun's height under which nothing throws one; half the sun's own width; over the ground; how far over it a shadow may stand between two of its points
const MOVED = 8, TURNED = Math.cos(0.1 * Math.PI / 180), EACH = 24, CELL = 60;   // m the eye goes before the list is asked again; how far the sun turns before a shadow is stale; lines a frame; m, a square of the list

// ---- what throws one ----
export const castsOf = (...a) => whole(casting(...a));
export function* casting(line, { rail, signs }, lamps) {
  const out = [], st = line.stations, half = line.half;
  const road = (s, side) => { const a = line.point(s, side, 0), b = line.point(s, -side, 0), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [...a, (b[0] - a[0]) / l, (b[2] - a[2]) / l, l, b[1] - a[1], line.at(s).grade, lamps.length ? 1 : 0]; };
  const put = (a, b, r, tall, beside) => out.push([...a, ...a.map((v, k) => (v + b[k]) / 2), ...b, r, tall, ...beside]);
  // the beam by its far rows (two points each, the lower lip and the upper), the posts up to its lower lip
  for (const e of rail.strips) if (e.name === 'rail, far') for (const m of e.parts) { const mid = (i) => [0, 1, 2].map((k) => (m.position[6 * i + k] + m.position[6 * i + 3 + k]) / 2), tall = (m.position[4] - m.position[1]) / 2, n = m.position.length / 6;
    for (let i = 0; i + 1 < n; i++) { if (i % 16 === 15) yield 'what throws a shadow'; put(mid(i), mid(i + 1), 0.02, Math.abs(tall), road((m.sv[4 * i] + m.sv[4 * i + 4]) / 2, e.side)); } }
  let at = 0; for (const c of rail.copies) if (c.name === 'rail post') for (const p of c.at) { if (out.length % 16 === 15) yield 'what throws a shadow'; const off = (q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2; let best = at; for (let k = Math.max(0, at - 6); k < Math.min(st.length, at + 7); k++) if (off(st[k]) < off(st[best])) best = k;
    if (off(st[best]) > (half + 6) ** 2) for (let k = 0; k < st.length; k++) if (off(st[k]) < off(st[best])) best = k; at = best; const q = st[at], side = (p.x - q.x) * q.n[0] + (p.z - q.z) * q.n[1] < 0 ? -1 : 1; if (p.tall > 0.6) put([p.x, p.y, p.z], [p.x, p.y + p.tall - 0.3, p.z], 0.057, 0, road(q.s, side)); }
  // markers, boards and signs: a plate from its first corner to the furthest from it, and what it stands on
  for (const e of signs.strips) { if (e.level !== 'near') continue; if (out.length % 16 === 15) yield 'what throws a shadow'; const P = e.position, beside = road(e.sv[0], e.sv[1] < 0 ? -1 : 1), foot = Math.min(...P.filter((_, i) => i % 3 === 1));
    if (e.part === 'marker') { let top = -Infinity; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]); put([e.at[0], foot, e.at[1]], [e.at[0], top, e.at[1]], 0.05, 0, beside); continue; }
    const y0 = P[1], y1 = P[7]; let far = 0, best = 0; for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - P[0], P[i + 2] - P[2]); if (d > best) { best = d; far = i; } }
    const along = (d, y) => [P[0] + (P[far] - P[0]) * d / best, y, P[2] + (P[far + 2] - P[2]) * d / best]; put(along(0, (y0 + y1) / 2), along(best, (y0 + y1) / 2), 0.012, (y1 - y0) / 2, beside);
    for (const d of best > 1.4 ? [0.35, best - 0.35] : [best / 2]) put(along(d, foot), along(d, y0), 0.033, 0, beside); }
  // a lamp: its pole in four pieces, for its shadow is long and the ground is not flat; its arm, and the head at the end of it
  for (const c of lamps) { yield 'what throws a shadow'; const beside = road(c.s, c.side), up = (k) => [c.x, c.y + (LAMP.height - 0.4) * k * c.tall, c.z], [hx, hy, hz] = c.head, back = (k) => [hx + (c.x - hx) * k, hy + 0.1, hz + (c.z - hz) * k];
    for (let i = 0; i < 4; i++) put(up(i / 4), up((i + 1) / 4), 0.09 - 0.01 * i, 0, beside); put(up(1), back(0.62), 0.045, 0, beside); put(back(0.62), back(0.14), 0.045, 0, beside); put(back(0.14), back(-0.14), 0.14, 0, beside); }
  return out;
}

// ---- one laid on the ground ----
const spots = new Float64Array(12);
export function layCast(C, o, S, ground, out) {
  const [ex, ey, ez, nx, nz, wide, over, grade] = [C[o + 11], C[o + 12], C[o + 13], C[o + 14], C[o + 15], C[o + 16], C[o + 17], C[o + 18]];
  const on = (x, z) => { const y = ground(x, z), v = (x - ex) * nx + (z - ez) * nz; if (v < 0 || v > wide) return y; const s = (x - ex) * nz - (z - ez) * nx; return Math.abs(s) > 60 ? y : Math.max(y, ey + over * v / wide + grade * s); };   // the tar lies over the land there
  const cx = S.x / S.y, cz = S.z / S.y, cot = Math.hypot(cx, cz);
  const most = LONG / Math.max(cot, 1e-3), fall = (i, x, y, z) => { let h = Math.max(0, y - on(x, z));
    // down the ray to the ground: the drop is asked again where the last one came down
    for (let k = 0; k < 5; k++) h += 0.8 * (Math.min(most, Math.max(0, y - on(x - cx * h, z - cz * h))) - h);
    spots[4 * i] = x - cx * h; spots[4 * i + 1] = h; spots[4 * i + 2] = z - cz * h; };
  for (let i = 0; i < 3; i++) fall(i, C[o + 3 * i], C[o + 3 * i + 1], C[o + 3 * i + 2]);
  // at a brink one end comes down on the shoulder and the next far under it, and the shadow between them would hang in the air: it ends where the ground falls away, on the middle's side
  const hangs = (i, least) => { const a = 4 * i, x0 = spots[4], z0 = spots[6], y0 = on(x0, z0), x1 = spots[a], z1 = spots[a + 2], y1 = on(x1, z1); for (const t of [0.2, 0.4, 0.6, 0.8]) { const d = y0 + (y1 - y0) * t - on(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (d > HANGS || d < least) return true; } return false; };
  for (const i of [0, 2]) { if (!hangs(i, -Infinity)) continue; const at = (t) => { const p = (k) => C[o + 3 + k] + (C[o + 3 * i + k] - C[o + 3 + k]) * t; fall(i, p(0), p(1), p(2)); }; let a = 0, b = 1; for (let k = 0; k < 6; k++) { const t = (a + b) / 2; at(t); if (hangs(i, -HANGS)) b = t; else a = t; } at(a); }
  for (let i = 0; i < 3; i++) { const a = 4 * Math.max(0, i - 1), b = 4 * Math.min(2, i + 1), dx = spots[b] - spots[a], dz = spots[b + 2] - spots[a + 2], l = Math.hypot(dx, dz) || 1, px = -dz / l, pz = dx / l, h = spots[4 * i + 1];
    // a band that stands upright is as wide on the ground as the sun is low and beside it. The sun is no point: the further the ground, the softer
    const w = C[o + 9] + C[o + 10] * Math.abs(px * cx + pz * cz), soft = h * Math.hypot(cot, 1) * DISC, W = w + soft, dark = Math.min(1, w / (0.5 * W + 0.5 * w)) * Math.min(1, Math.max(0, (LONG - h * cot) / (0.4 * LONG)));
    for (let e = 0; e < 2; e++) { const q = 6 * (2 * i + e), k = e ? 1 : -1, x = spots[4 * i] + px * W * k, z = spots[4 * i + 2] + pz * W * k; out[q] = x; out[q + 1] = on(x, z) + LIFT; out[q + 2] = z; out[q + 3] = k; out[q + 4] = Math.max(0, (w - soft) / W); out[q + 5] = dark; } }
  return out;
}

// ---- the ones near the eye ----
export function openCasts({ land, casts, mat, sun, night = { value: 0 } }) {
  const n = casts.length, C = new Float32Array(n * SIZE), cells = new Map(), key = (i, j) => i * 4096 + j; casts.forEach((c, i) => { C.set(c, i * SIZE); const k = key(Math.floor(c[3] / CELL), Math.floor(c[5] / CELL)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const P = new Float32Array(SLOTS * 18), E = new Float32Array(SLOTS * 18), I = new Uint16Array(SLOTS * 12); for (let s = 0; s < SLOTS; s++) for (let i = 0; i < 2; i++) { const a = 6 * s + 2 * i; I.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], 12 * s + 6 * i); }
  const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(P, 3), edge = new THREE.BufferAttribute(E, 3); pos.setUsage(THREE.DynamicDrawUsage); edge.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('aEdge', edge); g.setIndex(new THREE.BufferAttribute(I, 1));
  const mesh = new THREE.Mesh(g, mat); mesh.name = 'roadside-shadows'; mesh.frustumCulled = false; mesh.renderOrder = 0.45;   // before the river (0.5): so thin a shadow shows through the shallows and is lost in deep water, never on its surface
  mesh.userData.noShadow = true; mesh.raycast = () => {};
  const holds = new Int32Array(SLOTS).fill(-1), slotOf = new Map(), fresh = new Uint8Array(SLOTS), six = new Float32Array(36), was = new THREE.Vector3(Infinity, 0, 0), S = new THREE.Vector3(0, 0, 0), ground = (x, z) => land.at(x, z);
  let low = SLOTS, high = -1, stale = 0, next = 0; const wrote = (s) => { if (s < low) low = s; if (s > high) high = s; };
  const list = (eye) => { const near = [], r = Math.ceil(SEEN / CELL), a = Math.floor(eye.x / CELL), b = Math.floor(eye.z / CELL);
    for (let i = a - r; i <= a + r; i++) for (let j = b - r; j <= b + r; j++) for (const c of cells.get(key(i, j)) || []) { const d = Math.hypot(C[c * SIZE + 3] - eye.x, C[c * SIZE + 5] - eye.z); if (d < SEEN) near.push([d, c]); }
    if (near.length > SLOTS) { near.sort((p, q) => p[0] - q[0]); near.length = SLOTS; } const want = new Set(near.map((q) => q[1]));
    for (let s = 0; s < SLOTS; s++) if (holds[s] >= 0 && !want.has(holds[s])) { slotOf.delete(holds[s]); holds[s] = -1; if (!fresh[s]) stale--; fresh[s] = 1; P.fill(0, 18 * s, 18 * s + 18); wrote(s); }
    let s = 0; for (const c of want) { if (slotOf.has(c)) continue; while (holds[s] >= 0) s++; holds[s] = c; slotOf.set(c, s); fresh[s] = 0; stale++; } };
  const look = (eye) => { if (sun.y < LOW) { mesh.visible = false; return; }
    if (Math.hypot(eye.x - was.x, eye.z - was.z) > MOVED) { was.copy(eye); list(eye); }
    if (S.dot(sun) < TURNED) { S.copy(sun).normalize(); stale = 0; for (let s = 0; s < SLOTS; s++) if (holds[s] >= 0) { fresh[s] = 0; stale++; } }
    for (let left = EACH, seen = 0; stale > 0 && left > 0 && seen < SLOTS; seen++) { const s = next; next = (next + 1) % SLOTS; if (holds[s] < 0 || fresh[s]) continue; layCast(C, holds[s] * SIZE, S, ground, six); for (let v = 0; v < 6; v++) for (let k = 0; k < 3; k++) { P[18 * s + 3 * v + k] = six[6 * v + k]; E[18 * s + 3 * v + k] = six[6 * v + 3 + k]; } fresh[s] = 1; const by = 1 - 0.9 * C[holds[s] * SIZE + 19] * night.value; for (let v = 0; v < 6; v++) E[18 * s + 3 * v + 2] *= by; stale--; left--; wrote(s); }
    if (high >= 0) { for (const a of [pos, edge]) { a.clearUpdateRanges(); a.addUpdateRange(18 * low, 18 * (high - low + 1)); a.needsUpdate = true; } low = SLOTS; high = -1; }
    mesh.visible = slotOf.size > 0; };
  return { mesh, look, whole: () => !mesh.visible || stale === 0, dispose: () => g.dispose() };
}

// ---- how it looks ----
export function castMat({ basic, light: { U, lit, haze, shadeOf } }) {
  const { Fn, float, vec2, vec3, attribute, positionLocal, positionWorld, cameraPosition, length, smoothstep, abs, mix } = TSL, m = basic();
  Object.assign(m, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  // up with the distance, a little more than the road is (landdraw.js roadLift), or the tar would hide it; and toward the eye along its own line of sight, which moves nothing in the picture
  m.positionNode = Fn(() => { const to = cameraPosition.sub(positionLocal), d = length(to).max(0.1); return positionLocal.add(vec3(0, d.mul(0.0011), 0)).add(to.div(d).mul(d.mul(0.012).add(0.05).min(d.mul(0.2)))); })();
  m.colorNode = Fn(() => { const P = positionWorld, e = attribute('aEdge', 'vec3'), up = vec3(0, 1, 0), k = smoothstep(1, e.y.min(0.98), abs(e.x)).mul(e.z).mul(smoothstep(SEEN, SEEN * 0.6, length(P.sub(cameraPosition)))), sh = shadeOf(P);
    const left = lit(vec3(1), up, P, vec2(sh.x.mul(float(1).sub(k)), sh.y)).div(lit(vec3(1), up, P, sh).max(1e-4)).clamp(0, 1); return mix(vec3(1), left, float(1).sub(haze(P))); })();
  return m;
}
