// rooms.js: A ROOM BEHIND AN OPEN DOOR, lit after dusk, for the game. The hub works out on one flat sheet in the doorway where the eye's line meets the room behind it (app/home/world/areas/farms/night.js); the game gets the room itself:
// floor, roof and three walls that look inward, with the same shelves, jars and tools painted on them in the light of its bulb. One draw for all of them, ten triangles a room, and it shifts as one walks past, as a room does.
//
//   roomsOf(mesh, { THREE })  -> [{ at, ex, ez, on }]    out of the hub's own sheets: where a room stands, which way its x and z go in the world, and how much of a light is on in it, 0 for none
//   openRooms(look).pieces(name, rooms) -> pieces as fx.js gives them: the lit ones and the dark ones
'use strict';
const { srgb, glowOf, GLOW } = require('./rules.js'), { noise, ss } = require('./fxpictures.js'), { encodeDds } = require('../../texture/dds.js');
const ROOM = { lo: [-1.2, 0.02, -1.65], hi: [1.2, 2.05, 1.78], bulb: [-0.3, 1.62, -0.35] }, LAMP = [1, 0.58, 0.25], PIC = 'look_room.dds', DOTS = 256, MOST = 1.2;   // night.js. MOST: the light the picture's white stands for
const chance = (n) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5453; return s - Math.floor(s); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), step = (a, x) => (x >= a ? 1 : 0), fract = (v) => v - Math.floor(v);
// the five faces: which way it lies, its corner, its two ways and the way it looks. Its picture is a sixth of the sheet
const FACES = [
  { n: [0, 0, 1], at: (a, b) => [a, b, ROOM.lo[2]], u: 0, v: 1 }, { n: [1, 0, 0], at: (a, b) => [ROOM.lo[0], b, a], u: 2, v: 1 }, { n: [-1, 0, 0], at: (a, b) => [ROOM.hi[0], b, a], u: 2, v: 1 },
  { n: [0, 1, 0], at: (a, b) => [a, ROOM.lo[1], b], u: 0, v: 2 }, { n: [0, -1, 0], at: (a, b) => [a, ROOM.hi[1], b], u: 0, v: 2 },
];
const ACROSS = 3, DOWN = 2, between = (k, t) => ROOM.lo[k] + (ROOM.hi[k] - ROOM.lo[k]) * t;
// night.js rooms(): plaster, a dirt floor, poles under the roof, two shelves with what is kept on them, tools hung between; and the bulb's light on it
function seen(p, n) {
  const [nx, ny, nz] = n.map(Math.abs), along = nz ? p[0] : p[2], grain = 1 + 0.22 * noise(fract(p[0] / 8 + p[2] / 5), fract(p[1] / 8), 40, 32, 3) + 0.25 * noise(fract(p[0] / 8 + 0.3), fract((p[1] + p[2]) / 8), 10, 10, 5);
  const flat = n[1] > 0 ? [0.20, 0.135, 0.09] : mix([0.05, 0.036, 0.026], [0.17, 0.125, 0.085], step(0.45, fract(p[2] * 1.75))), wall = mix([0.36, 0.235, 0.15], [0.26, 0.17, 0.11], ss(0.7, 0.1, p[1])); let c = (ny ? flat : wall).map((v) => v * grain);
  if (!ny) { for (const y of [0.62, 1.22]) { const id = Math.floor(along * 5.3), i = chance(id + 20 + y * 31), top = (0.05 + i * 0.24) * step(0.25, i), x = Math.abs(fract(along * 5.3) - 0.5), thing = p[1] >= y && p[1] <= y + top && x <= 0.26 + i * 0.18, board = p[1] >= y - 0.035 && p[1] <= y; if (thing || board) c = mix([0.10, 0.065, 0.04], [0.22, 0.16, 0.10], chance(i * 97)); }
    if (nx) { const id = Math.floor(along * 3.1), x = Math.abs(fract(along * 3.1) - 0.5), foot = chance(id + 7) * 0.1; if (chance(id + 3) > 0.45 && p[1] > 1.48 + foot && p[1] < 1.86 && x < (p[1] < 1.55 + foot ? 0.22 : 0.05)) c = [0.05, 0.035, 0.025]; } }
  const L = ROOM.bulb.map((v, k) => v - p[k]), r2 = L.reduce((s, v) => s + v * v, 0), lit = Math.max(0, L.reduce((s, v, k) => s + v * n[k], 0) / Math.sqrt(r2) * 0.9 + 0.1) / (r2 * 1.3 + 0.30); return c.map((v, k) => v * lit * 1.7 * LAMP[k]);
}
let kept = null;
function picture() {
  if (kept) return kept; const W = ACROSS * DOTS, H = DOWN * DOTS, rgba = new Uint8Array(4 * W * H); for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
  FACES.forEach((f, k) => { const x0 = k % ACROSS * DOTS, y0 = Math.floor(k / ACROSS) * DOTS; for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) rgba.set(seen(f.at(between(f.u, (x + 0.5) / DOTS), between(f.v, 1 - (y + 0.5) / DOTS)), f.n).map((v) => srgb(v / MOST)), 4 * ((y0 + y) * W + x0 + x)); });
  return kept = { name: PIC, data: Buffer.from(encodeDds({ width: W, height: H, rgba })) };
}
function roomsOf(o, { THREE }) {
  const g = o.geometry, P = g.attributes.position, R = g.attributes.room, T = g.attributes.turn; if (!P || !R || !T) throw new Error('rooms: the farms\' rooms no longer say where they are (areas/farms/night.js)'); const out = [], v = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 4) { const c = T.getX(i), n = T.getY(i), on = T.getZ(i), r = [R.getX(i), R.getY(i), R.getZ(i)]; v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const ex = [c, 0, -n], ez = [n, 0, c], at = [v.x, v.y, v.z].map((q, k) => q - ex[k] * r[0] - (k === 1 ? r[1] : 0) - ez[k] * r[2]); if (!out.some((q) => Math.hypot(...q.at.map((a, k) => a - at[k])) < 0.05)) out.push({ at, ex, ez, on }); }   // (a door and a window of one shed are one room)
  return out;
}
function openRooms(look) {
  const { make, say, need } = look.own;
  const pieces = (name, rooms) => [true, false].flatMap((lit) => { const own = rooms.filter((r) => (r.on > 0) === lit); if (!own.length) return []; const p = [], n = [], u = [], ix = [], material = `look_room_${lit ? 'lit' : 'dark'}`;
    make(material, 'ksPerPixel', 0.35, {}, [['txDiffuse', need(picture())[0]]]); if (lit) { const by = +glowOf(MOST, GLOW.night).toFixed(3); say(material, `[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${material}\nKEY_0 = ksEmissive\nVALUE_0 = ${by}, ${by}, ${by}\nCONDITION = NIGHT_SMOOTH\n`); }
    for (const { at, ex, ez } of own) { const into = (q, from) => [0, 1, 2].map((k) => from[k] + ex[k] * q[0] + (k === 1 ? q[1] : 0) + ez[k] * q[2]); FACES.forEach((f, k) => { const o = p.length / 3; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(...into(f.at(between(f.u, a), between(f.v, b)), at)); n.push(...into(f.n, [0, 0, 0])); u.push((k % ACROSS + a) / ACROSS, 1 - (Math.floor(k / ACROSS) + 1 - b) / DOWN); }
      const [A, B, C] = [0, 1, 2].map((q) => p.slice(3 * (o + q), 3 * (o + q) + 3)), e = B.map((q, j) => q - A[j]), g = C.map((q, j) => q - A[j]), c = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], inward = c.reduce((s, q, j) => s + q * n[3 * o + j], 0) > 0; ix.push(...(inward ? [o, o + 1, o + 2, o, o + 2, o + 3] : [o, o + 2, o + 1, o, o + 3, o + 2])); }); }
    return [{ name: `${name}_${lit ? 'LIT' : 'DARK'}`, positions: new Float32Array(p), normals: new Float32Array(n), uvs: new Float32Array(u), indices: Uint32Array.from(ix), material }]; });
  return { pieces };
}
module.exports = { roomsOf, openRooms, picture, ROOM };
