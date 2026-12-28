// worldyard.js: A PLACE'S YARD, ONE SURFACE WITH THE ROAD IT LIES AT, IN THE GAME AS IN THE HUB. The hub lays a yard as a sheet of its own over the road's edge (app/home/world/hub/roads_yards.js); the game shows two sheets at one
// height by turns, and a place's see-through sheet has no floor. So the yards are taken out of their places and handed over as lengths of road: worldjoins.js makes them one surface with the roads, and what is driven on is what is seen.
//
//   IS, atRoad(mesh)   the materials that are a yard, and whether a mesh is one that lies at a road. Such a mesh is no piece of its place any more (worldplace.js drawsOf)
//   yardsOf(places, land)    [{ name, group }], and the land they lie on (none: as they are) -> [{ name, earth, length }]: every yard that hangs in a place, as worldjoins.js wants a length: tar over the road, trodden earth up to its edge.
//                      Its aLift says how much of a road's lift a point has: all of it by the road, none within, where the place's own things stand on it
//                      A place says where its courts lie (group.userData.courts, [{ x, z, w, d }] in its own metres): the tar under one, and OUT m round it, takes no lift, or the raised tar would lie over the paving
//                      The written land cuts a square along either diagonal (worldland.js thinned), the hub's always along the same: a yard is laid over the higher of the two
//   skinOf(yard)       { colour, mask }: the yard from above, DOTS to a metre, in the colours of hub/roads_surface.js, and the sand of the ground it lies in; mask: red its own grain, green the sand's
//   uvAt(yard, x, z)   where a point of the world lies on that picture
'use strict';
const IS = /^yard-(tar|earth)$/, DOTS = 8, MOST = 2048, LAST = 1e6, BLEED = 6;   // LAST: painted after every road; BLEED: dots
const DOWN = 1.4, RAISE = 0.045;   // m: roads_yards.js SPILL and RAISE: past its outline a yard goes down to the land over so far, or a wheel would meet its edge
const OUT = 0.9, BACK = 3;         // m: round a court its concrete runs out to the tar (areas/stores/places.js); over so far the lift comes back
const KEPT = 0.59;                 // how well kept a road with lines is (worldroads.js tarOf, `fresh`): a yard is so where it leaves the road

const clamp = (t) => Math.min(1, Math.max(0, t)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));

// the height of the land at a place, whichever way its square is cut in two
function highest({ tiles }) { let t = null; return (x, z) => { const on = (q) => x >= q.x0 && x <= q.x0 + q.size && z >= q.z0 && z <= q.z0 + q.size; if (!t || !on(t)) t = tiles.find(on); if (!t) return -Infinity; const n = Math.round(t.size / t.step), px = (x - t.x0) / t.step, pz = (z - t.z0) / t.step, i = Math.min(n - 1, Math.floor(px)), j = Math.min(n - 1, Math.floor(pz)), u = px - i, v = pz - j, k = j * (n + 1) + i, a = t.h[k], b = t.h[k + 1], c = t.h[k + n + 1], d = t.h[k + n + 2];
  return Math.max(u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d), u > v ? a + u * (b - a) + v * (d - b) : a + v * (c - a) + u * (d - c)); }; }
const offCourt = (courts, x, z) => courts.reduce((k, c) => Math.min(k, ss(OUT, OUT + BACK, Math.max(Math.abs(x - c.x) - c.w / 2, Math.abs(z - c.z) - c.d / 2))), 1);
function yardOf(place, o, top, courts = []) {
  const g = o.geometry, a = g.attributes, n = a.position.count, e = o.matrixWorld.elements, P = new Float32Array(3 * n), flat = new Float32Array(2 * n), read = (k, w) => { if (!a[k] || a[k].itemSize !== w) throw new Error(`worldyard: the yard of ${place} no longer says its ${k}`); return Float32Array.from(a[k].array); };
  const road = read('aRoad', 4), wear = read('aWear', 2), lift = read('aLift', 1), normal = read('normal', 3), box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) { const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), past = Math.abs(road[4 * i]) - road[4 * i + 2]; for (let k = 0; k < 3; k++) P[3 * i + k] = e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k];
    P[3 * i + 1] = Math.max(P[3 * i + 1], top(P[3 * i], P[3 * i + 2]) + RAISE); if (past > 0) P[3 * i + 1] -= RAISE * clamp(past / DOWN); flat.set([x, z], 2 * i); lift[i] *= offCourt(courts, x, z); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z); }
  const width = 4 * Math.ceil((box[2] - box[0]) * DOTS / 4), height = 4 * Math.ceil((box[3] - box[1]) * DOTS / 4); if (!(width <= MOST && height <= MOST)) throw new Error(`worldyard: the yard of ${place} is too wide for one picture`);
  // from the world back to the place's own metres: it is turned about the upright and moved, no more
  const yard = { name: place, earth: o.material.name === 'yard-earth', box, width, height, flat, road, wear, index: Uint32Array.from(g.index.array), back: [e[0], e[2], e[8], e[10], e[12], e[14]] }; let pic = null; yard.skin = () => pic || (pic = skinOf(yard));
  yard.length = { name: `yard ${place}`, order: LAST, data: { road: `the yard of ${place}`, yard }, attributes: { position: [P, 3], normal: [normal, 3], aRoad: [road, 4], aLift: [lift, 1] }, index: yard.index }; return yard;
}
// a yard as large as life: the little land in the well has the same yards, a hand wide, and those are a part of the well
const atRoad = (o) => o.isMesh && IS.test(o.material.name || '') && o.matrixWorld.getMaxScaleOnAxis() > 0.5;

function yardsOf(places, land = null) { const out = [], top = land ? highest(land) : () => -Infinity; for (const { name, group } of places) { group.updateMatrixWorld(true); group.traverse((o) => { if (atRoad(o)) out.push(yardOf(name, o, top, group.userData.courts)); }); } return out; }
const uvAt = ({ box, width, height, back: [a, b, c, d, x0, z0] }, x, z) => { const u = x - x0, v = z - z0; return [((a * u + b * v) - box[0]) * DOTS / width, 1 - ((c * u + d * v) - box[1]) * DOTS / height]; };

// the sand of the land there (worldskin.js sandAt), asked every GRID metres and drawn between
const GRID = 2;
function sandUnder({ box, back: [a, b, c, d, x0, z0] }) {
  const { sandAt } = require('./worldskin.js'), w = Math.ceil((box[2] - box[0]) / GRID) + 2, h = Math.ceil((box[3] - box[1]) / GRID) + 2, S = new Float32Array(3 * w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = box[0] + i * GRID, q = box[1] + j * GRID; S.set(sandAt(x0 + a * p + c * q, z0 + b * p + d * q, GRID), 3 * (j * w + i)); }
  return (px, pz) => { const u = (px - box[0]) / GRID, v = (pz - box[1]) / GRID, i = Math.min(w - 2, Math.floor(u)), j = Math.min(h - 2, Math.floor(v)), s = u - i, t = v - j, o = 3 * (j * w + i), n = o + 3 * w; return [0, 1, 2].map((k) => (S[o + k] * (1 - s) + S[o + 3 + k] * s) * (1 - t) + (S[n + k] * (1 - s) + S[n + 3 + k] * s) * t); };
}
function skinOf(yard) {
  const { earth, box, width: W, height: H, flat, road, wear, index } = yard, sandy = sandUnder(yard);
  // what the hub's shader is told at each dot: m off the middle it is drawn by, how well kept, how much sand
  const told = new Float32Array(3 * W * H).fill(NaN), at = (i) => [(flat[2 * i] - box[0]) * DOTS - 0.5, (flat[2 * i + 1] - box[1]) * DOTS - 0.5];
  for (let t = 0; t < index.length; t += 3) { const v = [index[t], index[t + 1], index[t + 2]], [a, b, c] = v.map(at), det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!det) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.floor(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0]))); x++) {
      const s = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / det, u = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / det; if (s < -1e-6 || u < -1e-6 || s + u > 1 + 1e-6) continue; const mixed = (l, w, k) => l[w * v[0] + k] * (1 - s - u) + l[w * v[1] + k] * s + l[w * v[2] + k] * u; told.set([mixed(road, 4, 0), mixed(wear, 2, 0), mixed(wear, 2, 1)], 3 * (y * W + x)); } }
  // the picture goes on a little past the yard, or its rim is mixed with what is not there
  for (let k = 0; k < BLEED; k++) { const was = told.slice(); for (let o = 0; o < W * H; o++) if (Number.isNaN(was[3 * o])) { const x = o % W, q = [x > 0 && o - 1, x + 1 < W && o + 1, o >= W && o - W, o + W < W * H && o + W].find((p) => p !== false && !Number.isNaN(was[3 * p])); if (q !== undefined) told.set(was.subarray(3 * q, 3 * q + 3), 3 * o); } }
  let old = Infinity, fresh = -Infinity; for (let i = 0; i < wear.length; i += 2) { old = Math.min(old, wear[i]); fresh = Math.max(fresh, wear[i]); } const half = road[2];
  const d = require('./worldskin.js').drift(), nz = (u, v, c) => { const x = ((u % 1) + 1) % 1 * 256, y = ((v % 1) + 1) % 1 * 256, i = x | 0, j = y | 0, a = x - i, b = y - j, q = (m, n) => d[4 * (((n & 255) << 8) + (m & 255)) + c] / 255; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  const OLD = [[0.19, 0.158, 0.128], [0.275, 0.228, 0.18]], FRESH = [0.098, 0.106, 0.126], DUST = [0.5, 0.315, 0.205], rgba = new Uint8Array(4 * W * H), sands = new Uint8Array(W * H).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W + x, off = told[3 * o], px = box[0] + (x + 0.5) / DOTS, pz = box[1] + (y + 0.5) / DOTS, lies = sandy(px, pz); if (Number.isNaN(off)) { rgba.set(lies.map(srgb), 4 * o); continue; }
    const av = Math.abs(off), big = nz(px / 41, pz / 45, 0), mid = nz(px / 12 + 0.3, pz / 15, 1), fine = nz(px / 3, pz / 3.5, 2); let c, sand;
    if (earth) { const rut = ss(0.5, 0.12, Math.abs(av - 0.86)); c = mix(mix([0.4, 0.225, 0.135], [0.55, 0.335, 0.21], rut * 0.75 + big * 0.25), [0.415, 0.245, 0.155], (1 - rut) * mid * 0.6); sand = ss(half * 0.8, half, av + (mid - 0.5) * 1.6); }
    else { const kept = KEPT + (fresh > old ? (told[3 * o + 1] - old) * (fresh - KEPT) / (fresh - old) : 0), blown = told[3 * o + 2]; c = mix(mix(mix(OLD[0], OLD[1], big * 0.6 + mid * 0.4), FRESH, kept), DUST, 0.05 + blown * 0.5 * ss(0.3, 0.8, mid * 0.65 + fine * 0.35)); sand = ss(half - 0.3, half + 0.1, av + (mid - 0.5) * 0.8 + (fine - 0.5) * 0.4); }
    rgba.set(mix(c, lies, sand).map(srgb), 4 * o); sands[o] = Math.round(255 * sand); }
  const w = W / 4, h = H / 4, mask = new Uint8Array(4 * w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += sands[(4 * y + b) * W + 4 * x + a]; s = Math.round(s / 16); mask.set([255 - s, s, 0, 0], 4 * (y * w + x)); }
  return { colour: { width: W, height: H, rgba }, mask: { width: w, height: h, rgba: mask } };
}

module.exports = { IS, atRoad, DOTS, yardsOf, skinOf, uvAt };
