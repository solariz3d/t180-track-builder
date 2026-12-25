// tools/hub-lake.cjs: makes app/home/world/outside/lake_shore.js, the outline of the sheet the lake behind the dam is drawn with. Run it again (node
// tools/hub-lake.cjs, some seconds) whenever tools/hub-land.cjs has made a new land or the plan's LAKE or dam has moved; app/test/hub-lake.test.js says when.
//
// The water is what the lake's level can reach from the lake itself, with the dam shut, on the land as it is drawn near and far (every point, every second,
// every fourth). The sheet covers all of that and runs on under the rock for UNDER metres, but never to other low ground, which lies dry.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), WORLD = path.join(__dirname, '../app/home/world');
const L = require(path.join(WORLD, 'outside/land.js')), { LAKE, AREAS, toLocal } = require(path.join(WORLD, 'areas/plan.js'));
const { HALVES } = require(path.join(WORLD, 'outside/landfile.js')), f = zlib.gunzipSync(Buffer.concat(HALVES.map((n) => fs.readFileSync(path.join(WORLD, 'outside', n))))), land = L.parseLand(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
const C = 2.5, UNDER = 25, OFF = 12, REACH = 700, dam = AREAS.dam;   // m: the grid; how far under the rock; how far the outline may be straightened; the ground looked at round the arms

const ends = LAKE.arms.flatMap((a) => a.p.map(([x, z]) => [x, z])), R = Math.max(...LAKE.arms.map((a) => a.w)) + REACH, snap = (v) => Math.round(v / 20) * 20;
const X0 = snap(Math.min(...ends.map((p) => p[0])) - R), Z0 = snap(Math.min(...ends.map((p) => p[1])) - R), W = (snap(Math.max(...ends.map((p) => p[0])) + R) - X0) / C + 1, H = (snap(Math.max(...ends.map((p) => p[1])) + R) - Z0) / C + 1;
const N = W * H, X = (q) => X0 + (q % W) * C, Z = (q) => Z0 + Math.floor(q / W) * C;
const behind = new Uint8Array(N); for (let q = 0; q < N; q++) { const [s, o] = toLocal(dam, X(q), Z(q)); behind[q] = o > -70 && Math.hypot(s, o - dam.arch.zc) < dam.arch.r - 1 ? 1 : 0; }   // the dam's dry side, as desert.js cuts it

// the heights with every k-th point of a tile drawn (tiles of 20 m are always drawn whole)
function heights(every) {
  const h = new Float32Array(N), T = L.TILE_N, V = T + 1;
  for (const t of land.tiles) { const k = t.step >= 20 ? 1 : every, s = t.step * k, n = T / k, i0 = (t.x0 - X0) / C, j0 = (t.z0 - Z0) / C, m = t.size / C;
    for (let j = Math.max(0, j0); j <= Math.min(H - 1, j0 + m); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i0 + m); i++) {
      const px = (i - i0) * C / s, pz = (j - j0) * C / s, a = Math.min(n - 1, Math.floor(px)), b = Math.min(n - 1, Math.floor(pz)), u = px - a, w = pz - b, g = (p, q) => t.h[(q * V + p) * k];
      h[j * W + i] = u + w <= 1 ? g(a, b) * (1 - u - w) + g(a + 1, b) * u + g(a, b + 1) * w : g(a + 1, b + 1) * (u + w - 1) + g(a, b + 1) * (1 - u) + g(a + 1, b) * (1 - w); } }
  return h;
}
const at = (x, z) => Math.round((z - Z0) / C) * W + Math.round((x - X0) / C), start = at(...LAKE.arms[0].p[1]);
const wet = new Uint8Array(N), dry = new Uint8Array(N);   // reached by the lake at any detail; low, and never reached at that detail
for (const every of [1, 2, 4]) {
  const h = heights(every), low = (q) => h[q] < LAKE.level && !behind[q], seen = new Uint8Array(N), todo = [start]; if (!low(start)) throw new Error('hub-lake: the lake has no water where its arms meet');
  seen[start] = 1; while (todo.length) { const q = todo.pop(), i = q % W; if (!i || i === W - 1 || q < W || q >= N - W) throw new Error('hub-lake: the lake runs out of its canyons'); for (const o of [q - 1, q + 1, q - W, q + W]) if (!seen[o] && low(o)) { seen[o] = 1; todo.push(o); } }
  for (let q = 0; q < N; q++) if (seen[q]) wet[q] = 1; else if (low(q)) dry[q] = 1;
}
// a point that is the lake's at one detail and a pit at another is the lake's
for (let q = 0; q < N; q++) if (wet[q]) dry[q] = 0;
const grow = (from, r) => { const out = Uint8Array.from(from), n = Math.ceil(r / C), disc = []; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (Math.hypot(i, j) * C <= r) disc.push(j * W + i);
  for (let q = n * W + n; q < N - n * W - n; q++) if (from[q] && !(from[q - 1] && from[q + 1] && from[q - W] && from[q + W])) for (const d of disc) out[q + d] = 1; return out; };
const must = grow(wet, C), no = grow(dry, C), sheet = grow(wet, UNDER);
for (let q = 0; q < N; q++) { if (no[q]) must[q] = wet[q]; if (wet[q]) no[q] = 0; else if (no[q]) sheet[q] = 0; }

// the outline of a set of points, as rings half way between the points in it and those out of it, the set on the left
function rings(set) {
  const next = new Map(), K = 2 * W + 3, key = (x, z) => (z + 1) * K + x + 1, add = (a, b, c, d) => { const k = key(a, b); if (!next.has(k)) next.set(k, []); next.get(k).push([c, d]); };
  for (let q = 0; q < N; q++) if (set[q]) { const x = 2 * (q % W), z = 2 * Math.floor(q / W); if (!set[q - W]) add(x - 1, z - 1, x + 1, z - 1); if (!set[q + 1]) add(x + 1, z - 1, x + 1, z + 1); if (!set[q + W]) add(x + 1, z + 1, x - 1, z + 1); if (!set[q - 1]) add(x - 1, z + 1, x - 1, z - 1); }
  const out = []; for (const [k, l] of next) while (l.length) { const x = k % K - 1, z = Math.floor(k / K) - 1, r = [[x, z]]; let p = l.pop(), from = [x, z];
    while (p[0] !== x || p[1] !== z) { r.push(p); const o = next.get(key(...p)), dx = p[0] - from[0], dz = p[1] - from[1]; let n = 0; if (o.length > 1) n = o.findIndex(([a, b]) => (a - p[0]) * dz - (b - p[1]) * dx < 0) ^ 1; from = p; p = o.splice(Math.max(0, n), 1)[0]; } out.push(r); }
  return out.map((r) => r.map(([x, z]) => [X0 + x * C / 2, Z0 + z * C / 2]));
}
const area = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const inside = (r, x, z) => { let on = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < (r[j][0] - r[i][0]) * (z - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) on = !on; return on; };
// straightened: as long a line as leaves every must on its side and every no on the other; a point on the line itself is on neither
const off = (p, a, b) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(p[0] - a[0] - t * u, p[1] - a[1] - t * v); };
const clean = (r, i, j, far) => { const a = r[i], b = r[j % r.length], poly = []; for (let k = i; k <= j; k++) { const p = r[k % r.length]; if (off(p, a, b) > far) return false; poly.push(p); }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  for (let z = Math.ceil((z0 - Z0) / C); Z0 + z * C <= z1; z++) for (let i2 = Math.ceil((x0 - X0) / C); X0 + i2 * C <= x1; i2++) { const q = z * W + i2; if ((must[q] || no[q]) && (inside(poly, X0 + i2 * C, Z0 + z * C) || off([X0 + i2 * C, Z0 + z * C], a, b) < 0.1)) return false; } return true; };
const straight = (r, far) => { const out = []; let i = 0; while (i < r.length) { out.push(r[i]); let j = i + 1, step = 32; while (step >= 1) { if (j + step <= r.length && clean(r, i, j + step, far)) j += step; else step >>= 1; } i = j; } return out; };

const all = rings(sheet), shore = all.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)), pits = [];
// an island is left out only where a dry pit lies in it; under the others the sheet runs on
for (const r of all) if (r !== shore && area(r) * area(shore) < 0) { let pit = false; for (let q = 0; q < N && !pit; q++) if (dry[q] && inside(r, X(q), Z(q))) pit = true; if (pit) pits.push(r); }
// a pit's ring keeps close to the pit, and the shore's lines keep clear of it, so the two never cross
const flat = (r) => { const p = straight(r, r === shore ? OFF : C); return `[${p.map(([x, z]) => `${+x.toFixed(2)},${+z.toFixed(2)}`).join(',')}]`; };
const HOLES = pits.map(flat); { const pit = new Uint8Array(N); for (const r of pits) for (let q = 0; q < N; q++) if (!pit[q] && inside(r, X(q), Z(q))) pit[q] = 1; const near = grow(pit, 3 * C); for (let q = 0; q < N; q++) if (near[q]) no[q] = 1; }
const text = `// app/home/world/outside/lake_shore.js: MADE BY tools/hub-lake.cjs, not by hand: the outline of the lake's sheet, x and z by turns in metres. It runs a little way
// under the rock all along the shore and never to low ground the lake cannot reach. \`holes\` are the dry pits inside it.
export const SHORE = ${flat(shore)};
export const HOLES = [${HOLES.join(',\n  ')}];
`;
fs.writeFileSync(path.join(WORLD, 'outside/lake_shore.js'), text);
console.log(`${(text.match(/,/g).length / 2) | 0} points, ${pits.length} pits, ${text.length} bytes`);
