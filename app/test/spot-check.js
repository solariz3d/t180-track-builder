// app/test/spot-check.js: WHETHER A CAR CAN BE PUT DOWN AT A SPOT, asked of the land and of all that stands there as it is built: level, on its floor, clear, out of the road, its nose free, a way out to a road.
// For the table of places (hub-spots.test.js) and the game's pits (hub-pits.test.js). What stands is built as in world-solids.test.js, so a wall that is moved on to a spot turns them red.
//   node app/test/spot-check.js --picture <file.png> [ids]   every place, or those named with a comma between, from above as the check sees it, 60 m across, with a car drawn at each pit: green, or red where something is wrong; white its nose
//   open()   { W, P, N, T, places, PADS, faults(p) -> [what is wrong, in words], tar(x, z), CARS }: p is a place, or a car at one: its id, x, y, z and heading
'use strict';
const { openSolids } = require('./world-solids.test.js');
const CARS = 14, HALF = [1.1, 2.7], C = 0.25, REACH = 125, LOW = 0.35, HIGH = 1.6;   // half a car, across and along; the squares; how far round a spot is looked at; m over the ground at which a thing is in the way
const FROM = { circuit: ['circuit_pits'], drift: ['drift_paddock'], longhaul: ['gaswest'], lastgas: ['gastown'], halo: ['gaseast'], visitors: ['visitors'], workshop: ['hidden'] };   // the places that build what stands there
let W, P, N, T, SIZES, LAYOUT, places, PADS;
async function open() {
  W = await openSolids(); P = await import('../home/world/areas/plan.js'); N = await import('../home/world/outside/network.js'); T = await import('../home/world/spots.js'); SIZES = await import('../home/world/hub/sizes.js'); LAYOUT = await import('../home/world/areas/circuit_pits/layout.js');
  const S = await import('../home/world/areas/stops/index.js'), { MODULES } = await import('../home/world/areas/index.js'); for (const k of S.ORDER) { P.BESIDE[k] = { name: k, ...S.STOPS[k] }; MODULES[k] = S.MODULES[k]; }   // the stops come in as a second list
  places = T.placesOf(CARS); PADS = T.PADS;
  return { W, P, N, T, places, PADS, faults, tar, round, reach, CARS };
}
const dir = (h) => [Math.cos(h * Math.PI / 180), Math.sin(h * Math.PI / 180)], apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// metres from a place to the nearest tar of a road, less than 0 on it
function tar(x, z, skip = () => false) { let d = Infinity, road = null; for (const r of N.ROADS) { if (skip(r.name)) continue; for (let i = 1; i < r.p.length; i++) { const [a, b] = [r.p[i - 1], r.p[i]], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l)), q = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[1] + (b[1] - a[1]) * t - z) - r.w / 2; if (q < d) { d = q; road = r.name; } } } return { d, road }; }

// what stands round a spot, in squares: `floor` the height one stands on in each, `wall` whether a car would run into something there
const near = new Map();
async function round(p) {
  if (near.has(p.id)) return near.get(p.id); const pad = !!PADS[p.id], roof = p.id === 'hub', pieces = roof ? await W.hub(CARS) : [...(await W.wild()), ...(await Promise.all((FROM[p.id] || W.beside([[p.x, p.y, p.z]])).map((n) => W.area(n)))).flat()];
  const n = Math.ceil(2 * REACH / C), x0 = p.x - REACH, z0 = p.z - REACH, floor = new Float32Array(n * n).fill(-1e6), wall = new Uint8Array(n * n), [A, B, D] = [0, 1, 2].map(() => new W.THREE.Vector3()), U = new W.THREE.Vector3(), V = new W.THREE.Vector3(), own = new Map(), tris = [];
  const land = (x, z) => (roof ? -1e6 : W.land.at(x, z)), ground = (i, j) => { const k = j * n + i; let y = own.get(k); if (y === undefined) own.set(k, y = land(x0 + (i + 0.5) * C, z0 + (j + 0.5) * C)); return y; };
  // a floor or a wall can be one triangle a kilometre long: it is halved until each part is small, and the parts out of sight are dropped
  const long = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), cut = (up, a, b, d) => { for (const [k, o] of [[0, x0], [2, z0]]) if (Math.min(a[k], b[k], d[k]) > o + 2 * REACH || Math.max(a[k], b[k], d[k]) < o) return; const [l, e, f, g] = [[long(a, b), a, b, d], [long(b, d), b, d, a], [long(d, a), d, a, b]].sort((p, q) => q[0] - p[0])[0]; if (l < 30) { tris.push(up, ...a, ...b, ...d); return; } const m = e.map((v, k) => (v + f[k]) / 2); cut(up, e, m, g); cut(up, m, f, g); };
  for (const q of pieces) { if (Math.abs(q.x - p.x) - q.r > REACH || Math.abs(q.z - p.z) - q.r > REACH) continue; if (pad && /^the desert/.test(q.what)) continue;   // (a store's own ground is cleared when it is built)
    const a = q.g.attributes.position, ix = q.g.index, m = ix ? ix.count : a.count; for (let t = 0; t + 2 < m; t += 3) { [A, B, D].forEach((v, k) => v.fromBufferAttribute(a, ix ? ix.getX(t + k) : t + k).applyMatrix4(q.m)); if (Math.min(A.y, B.y, D.y) > p.y + 4 || Math.max(A.y, B.y, D.y) < p.y - 4) continue;
      const up = Math.abs(U.subVectors(B, A).cross(V.subVectors(D, A)).normalize().y) > 0.95; cut(up, [A.x, A.y, A.z], [B.x, B.y, B.z], [D.x, D.y, D.z]); } }
  const each = (k, f) => { const [, ax, ay, az, bx, by, bz, dx, dy, dz] = tris.slice(k, k + 10), s = Math.max(1, Math.ceil(Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(dx - ax, dz - az), Math.hypot(dx - bx, dz - bz), Math.max(ay, by, dy) - Math.min(ay, by, dy)) / (0.8 * C))); for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) { const u = i / s, v = j / s, w = 1 - u - v, X = Math.floor((ax * w + bx * u + dx * v - x0) / C), Z = Math.floor((az * w + bz * u + dz * v - z0) / C); if (X >= 0 && Z >= 0 && X < n && Z < n) f(X, Z, ay * w + by * u + dy * v); } };
  // first the floors, no more than a kerb over the ground or the spot's own level; then what stands over them
  for (let k = 0; k < tris.length; k += 10) if (tris[k]) each(k, (i, j, y) => { if (y < (roof ? p.y : Math.max(ground(i, j), Math.min(p.y, ground(i, j) + 2.5))) + LOW && y > floor[j * n + i]) floor[j * n + i] = y; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const g = ground(i, j); if (g > floor[j * n + i]) floor[j * n + i] = g; if (floor[j * n + i] < -1e5) wall[j * n + i] = 1; }   // no floor at all: the roof's edge and its opening
  if (pad) { const f = PADS[p.id]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [x, z] = P.toLocal(f, x0 + (i + 0.5) * C, z0 + (j + 0.5) * C); if (Math.abs(x) <= f.w / 2 && Math.abs(z) <= f.d / 2) floor[j * n + i] = Math.max(f.y, floor[j * n + i]); } }
  for (let k = 0; k < tris.length; k += 10) each(k, (i, j, y) => { const o = y - floor[j * n + i]; if (o > LOW && o < HIGH) wall[j * n + i] = 1; });
  // how far each square is from the nearest thing, by two sweeps
  const far = Float32Array.from(wall, (v) => (v ? 0 : 1e6)), g = (i, j) => (i < 0 || j < 0 || i >= n || j >= n ? 1e6 : far[j * n + i]); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) far[j * n + i] = Math.min(far[j * n + i], g(i - 1, j) + 1, g(i, j - 1) + 1, g(i - 1, j - 1) + 1.414, g(i + 1, j - 1) + 1.414); for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) far[j * n + i] = Math.min(far[j * n + i], g(i + 1, j) + 1, g(i, j + 1) + 1, g(i + 1, j + 1) + 1.414, g(i - 1, j + 1) + 1.414);
  const at = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; }, r = { n, x0, z0, at, floorAt: (x, z) => floor[at(x, z)], clearAt: (x, z) => far[at(x, z)] * C }; near.set(p.id, r); return r;
}
// a point the way out must come to: a road's tar, and in the two that have none by them the lane off the roof and the pit lane's exit
function goals(p) { if (p.id === 'hub') { const l = SIZES.hubSizes(CARS).spiral.landing; return [l.point(Math.PI * 0.75, 0)]; } if (p.id === 'circuit') return [P.toWorld(P.BESIDE.circuit_pits, LAYOUT.LANE.exit, 20)];
  return N.ROADS.flatMap((r) => r.p.flatMap((b, i) => { if (!i) return [b]; const a = r.p[i - 1], k = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); return Array.from({ length: k }, (_, j) => [a[0] + (b[0] - a[0]) * (j + 1) / k, a[1] + (b[1] - a[1]) * (j + 1) / k]); })).filter((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < REACH - 3); }
// the way out: over ground that does not rise by more than a kerb from square to square, with half a car's width and a hand's breadth to spare on both sides. Walked from the goals inward, once for a place
const ways = new Map();
async function reach(p) {
  if (ways.has(p.id)) return ways.get(p.id); const R = await round(p), seen = new Uint8Array(R.n * R.n), q = [], free = (k) => k >= 0 && !seen[k]; for (const g of goals(p)) { const k = R.at(...g); if (free(k)) { seen[k] = 1; q.push(k); } }
  for (let h = 0; h < q.length; h++) { const i = q[h] % R.n, j = (q[h] - i) / R.n, x = R.x0 + (i + 0.5) * C, z = R.z0 + (j + 0.5) * C; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = R.at(x + u * C, z + v * C); if (!free(k) || R.clearAt(x + u * C, z + v * C) < HALF[0] + 0.15 || Math.abs(R.floorAt(x + u * C, z + v * C) - R.floorAt(x, z)) > 0.3) continue; seen[k] = 1; q.push(k); } }
  const r = { has: (x, z) => { const k = R.at(x, z); return k >= 0 && !!seen[k]; } }; ways.set(p.id, r); return r;
}
// everything that is wrong with a spot, in words. half: half the car, across and along; air: m that must be free round it
async function faults(p, half = HALF, air = 0.5) {
  const R = await round(p), out = [], [c, s] = dir(p.heading), pt = (along, across) => [p.x + c * along - s * across, p.z + s * along + c * across], under = []; let least = Infinity, road = { d: Infinity };
  for (let a = -half[1]; a <= half[1] + 1e-9; a += half[1] / 6) for (let b = -half[0]; b <= half[0] + 1e-9; b += half[0] / 3) { const q = pt(a, b); under.push(R.floorAt(...q)); if (p.id !== 'hub') { const t = tar(...q); if (t.d < road.d) road = t; } least = Math.min(least, R.clearAt(...q)); }
  const lo = Math.min(...under), hi = Math.max(...under); if (hi - lo > 0.2 * half[1] / HALF[1]) out.push(`not level: ${(hi - lo).toFixed(2)} m under one car`); if (Math.abs((hi + lo) / 2 - p.y) > 0.2) out.push(`not on the floor: y ${p.y.toFixed(2)}, the floor lies at ${((hi + lo) / 2).toFixed(2)}`);
  if (least < air) out.push(`not clear: something stands ${least.toFixed(2)} m from the car`);
  if (road.d < 0.1) out.push(`in the road: ${road.road} is ${road.d.toFixed(1)} m off`);
  for (let a = half[1]; a <= 12; a += 0.5) if (R.clearAt(...pt(a, 0)) < half[0] + 0.1) { out.push(`its nose looks at something ${a.toFixed(1)} m ahead`); break; }
  if (!(await reach(p)).has(p.x, p.z)) out.push('no way out to a road'); return out;
}

// ---- the picture: north up, four places to a row; dark: the floor, lighter the higher; ochre: a car would run into it; blue: no way out from there; grey: a road
async function picture(file, only) {
  const { encodePng } = require('../../src/export/trackfiles.js'), { placesOf } = await import('../home/world/spots.js'), { pitsOf, CAR } = await import('../home/world/pits.js'); await open(); const S = 60, D = 6, n = S * D, GAP = 6, COLS = 4, all = placesOf(CARS).filter((p) => !only || only.includes(p.id)), w = COLS * (n + GAP) - GAP, h = Math.ceil(all.length / COLS) * (n + GAP) - GAP, px = Buffer.alloc(w * h * 4, 255), cars = pitsOf(CARS);
  for (const [k, p] of all.entries()) {
    const own = cars.filter((c) => c.place === p.id), mx = own.reduce((t, c) => t + c.x, 0) / own.length, mz = own.reduce((t, c) => t + c.z, 0) / own.length, R = await round(p), W1 = await reach(p), ox = (k % COLS) * (n + GAP), oy = Math.floor(k / COLS) * (n + GAP), drawn = []; for (const c of own) drawn.push({ ...c, bad: (await faults({ ...c, id: p.id }, [CAR.w / 2, CAR.l / 2], 0.25)).length > 0, d: dir(c.heading) });
    const tars = new Map(), onTar = (x, z) => { const k = `${Math.floor(x)},${Math.floor(z)}`; if (!tars.has(k)) tars.set(k, tar(x, z).d < 0); return tars.get(k); };   // (a metre at a time: every road is asked)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = mx - S / 2 + (i + 0.5) / D, z = mz - S / 2 + (j + 0.5) / D, y = R.floorAt(x, z), clear = R.clearAt(x, z); let c = clear === 0 ? [205, 150, 60] : !W1.has(x, z) ? [70, 90, 130] : p.id !== 'hub' && onTar(x, z) ? [120, 120, 120] : [60, 60, 58].map((v) => v + Math.max(-30, Math.min(40, 25 * (y - p.y))));
      for (const q of drawn) { const u = (x - q.x) * q.d[0] + (z - q.z) * q.d[1], v = -(x - q.x) * q.d[1] + (z - q.z) * q.d[0]; if (Math.abs(u) < CAR.l / 2 && Math.abs(v) < CAR.w / 2) c = u > CAR.l / 2 - 1 ? [255, 255, 255] : q.bad ? [230, 40, 40] : [60, 200, 90]; } px.set(c, 4 * ((oy + j) * w + ox + i)); }
  }
  require('node:fs').writeFileSync(file, encodePng(w, h, px)); console.log(`${file}: ${all.map((p) => p.id).join(', ')}`);
}
module.exports = { open };
if (require.main === module) { const i = process.argv.indexOf('--picture'); if (i < 0 || !process.argv[i + 1]) { console.error('spot-check: --picture <file.png>'); process.exitCode = 1; } else picture(process.argv[i + 1], process.argv[i + 2] && process.argv[i + 2].split(',')).then(() => process.exit(0), (e) => { console.error(e); process.exit(1); }); }
