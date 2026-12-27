// worldpits.js: THE GAME'S PITS AND STARTS OF THE WORLD as markers, stood on what a car is held up by in the file itself, and the check that a car can stand at each.
//
//   placed(pits, { hits, at })     pits (app/home/world/pits.js) -> [dummy AC_PIT_n], HIGH over the floor under each. hits: the meshes of what is hit; at(x, z): the land. No floor where the table says one is: an error, by its place
//   gridOf(onDrive, n)             -> [dummy AC_START_0..n-1]: four abreast on the drive, pole foremost
//   pitFaults(dummies, meshes)     -> [what is wrong, in words]: a car at each AC_PIT_n is on a floor on all four corners, in no wall and on no other car. meshes: any with a name, positions and indices, so it reads a
//                                  scene and a file that is read back alike
//   surfaces()                     the start of data/surfaces.ini: a script of the track, and an app, may move and fill a car
//   pageOf(spots)                  ui/ui_track.json, its number of pits counted from the markers
'use strict';
const { surfacesIni, uiTrack } = require('./trackfiles.js');
const HIGH = 1.5, CAR = { w: 2.67, l: 6.67 }, LEVEL = 0.35, LOWER = 1.25, WALL = [0.35, 1.6];   // m: a floor may lie this much over the table's or, where a store is not built yet, under it; how high over the floor a thing is in the way
const GRID = { first: 337, row: 8, across: [-5.1, -1.7, 1.7, 5.1] };   // m from the hub's middle; the drive is 14 m wide, straight and level from 233 to 345
const drivable = (name) => /^\d+(?!WALL)[A-Za-z]/i.test(name), solid = (name) => /^\d+WALL/i.test(name);
const dummy = (name, x, y, z, ux, uz) => ({ type: 'dummy', name, matrix: [uz, 0, -ux, 0, 0, 1, 0, 0, ux, 0, uz, 0, x, y, z, 1], children: [] });

const boxes = new WeakMap(), boxOf = (m) => { let b = boxes.get(m); if (!b) { const P = m.positions; b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i += 3) { b[0] = Math.min(b[0], P[i]); b[1] = Math.min(b[1], P[i + 2]); b[2] = Math.max(b[2], P[i]); b[3] = Math.max(b[3], P[i + 2]); } boxes.set(m, b); } return b; };
/** The triangles of these meshes with any part inside r metres of (x, z), seen from above: [[a, b, c]]. */
function near(meshes, x, z, r) {
  const out = []; for (const m of meshes) { const b = boxOf(m); if (b[0] > x + r || b[2] < x - r || b[1] > z + r || b[3] < z - r) continue; const P = m.positions, I = m.indices;
    for (let t = 0; t < I.length; t += 3) { const a = 3 * I[t], c = 3 * I[t + 1], d = 3 * I[t + 2]; if (Math.min(P[a], P[c], P[d]) > x + r || Math.max(P[a], P[c], P[d]) < x - r || Math.min(P[a + 2], P[c + 2], P[d + 2]) > z + r || Math.max(P[a + 2], P[c + 2], P[d + 2]) < z - r) continue; out.push([a, c, d].map((k) => [P[k], P[k + 1], P[k + 2]])); } }
  return out;
}
/** The heights of the triangles right over and under a point. */
function heights(tris, x, z) {
  const out = []; for (const [a, b, c] of tris) { const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (!d) continue; const s = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, t = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1 + 1e-4) out.push(a[1] + s * (b[1] - a[1]) + t * (c[1] - a[1])); } return out;
}

function placed(pits, { hits, at }) {
  const floors = hits.filter((m) => drivable(m.name));
  const bare = [], out = pits.map((p) => { const under = [...heights(near(floors, p.x, p.z, 0.01), p.x, p.z), at(p.x, p.z)].filter((y) => y < p.y + LEVEL && y > p.y - LOWER); if (!under.length) bare.push(`pit ${p.n}, at ${p.place}, has no floor under it near ${p.y.toFixed(2)} m`);
    const a = p.heading * Math.PI / 180; return dummy(`AC_PIT_${p.n}`, p.x, Math.max(...under) + HIGH, p.z, Math.cos(a), Math.sin(a)); });
  if (bare.length) throw new Error(`worldpits: ${bare.join('; ')}`); return out;
}
const gridOf = (onDrive, n) => Array.from({ length: n }, (_, i) => { const q = onDrive(GRID.first - GRID.row * Math.floor(i / GRID.across.length)), side = GRID.across[i % GRID.across.length]; return dummy(`AC_START_${i}`, q.x + side * q.uz, q.y + HIGH, q.z - side * q.ux, q.ux, q.uz); });

// a triangle cut to a car's own box, x across, y over the floor, z along: is anything of it left?
function inBox(tri, lo, hi) { let p = tri; for (let k = 0; k < 3 && p.length; k++) for (const [s, e] of [[1, lo[k]], [-1, -hi[k]]]) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = s * a[k] - e, v = s * b[k] - e; if (u >= 0) q.push(a); if ((u >= 0) !== (v >= 0)) q.push(a.map((w, j) => w + (b[j] - w) * u / (u - v))); } p = q; } return p.length > 0; }
function pitFaults(dummies, meshes) {
  const pits = dummies.map((d) => ({ d, m: /^AC_PIT_(\d+)$/.exec(d.name) })).filter((q) => q.m).map(({ d, m }) => { const M = d.matrix, l = Math.hypot(M[8], M[10]) || 1; return { name: d.name, n: +m[1], x: M[12], y: M[13] - HIGH, z: M[14], ux: M[8] / l, uz: M[10] / l }; }).sort((a, b) => a.n - b.n);
  const out = [], floors = meshes.filter((m) => drivable(m.name)), walls = meshes.filter((m) => solid(m.name)), R = Math.hypot(CAR.w, CAR.l) / 2, corners = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [p.x + j * CAR.l / 2 * p.ux + i * CAR.w / 2 * p.uz, p.z + j * CAR.l / 2 * p.uz - i * CAR.w / 2 * p.ux]);
  if (!pits.length) out.push('there are no pits'); pits.forEach((p, i) => { if (p.n !== i) out.push(`${p.name} stands where AC_PIT_${i} belongs`); });
  for (const p of pits) {
    const by = near(floors, p.x, p.z, R + 0.1); for (const [x, z] of [[p.x, p.z], ...corners(p)]) { const y = heights(by, x, z).filter((v) => v < p.y + LEVEL); if (!y.length || Math.max(...y) < p.y - LEVEL) { out.push(`${p.name} has no floor under a part of its car (${y.length ? `${(p.y - Math.max(...y)).toFixed(2)} m down` : 'none at all'})`); break; } }
    const local = (v) => { const dx = v[0] - p.x, dz = v[2] - p.z; return [dx * p.uz - dz * p.ux, v[1] - p.y, dx * p.ux + dz * p.uz]; }; if (near(walls, p.x, p.z, R).some((t) => inBox(t.map(local), [-CAR.w / 2, WALL[0], -CAR.l / 2], [CAR.w / 2, WALL[1], CAR.l / 2]))) out.push(`${p.name} stands in a wall`);
  }
  // two cars apart: seen along one of the four sides there is a gap between them
  const gap = (a, b) => { const A = corners(a), B = corners(b); let most = -Infinity; for (const q of [a, b]) for (const [u, v] of [[q.ux, q.uz], [q.uz, -q.ux]]) { const s = (l) => l.map(([x, z]) => x * u + z * v), [i, j] = [s(A), s(B)]; most = Math.max(most, Math.min(...j) - Math.max(...i), Math.min(...i) - Math.max(...j)); } return most; };
  for (let i = 0; i < pits.length; i++) for (let j = i + 1; j < pits.length; j++) if (Math.abs(pits[i].y - pits[j].y) < 3 && Math.hypot(pits[i].x - pits[j].x, pits[i].z - pits[j].z) < 3 * R && gap(pits[i], pits[j]) < 0.9) out.push(`${pits[i].name} and ${pits[j].name} stand ${gap(pits[i], pits[j]).toFixed(2)} m from one another`);
  return out;
}
// with one of the two lines missing the game refuses the script without a word: extended physics is on in the first surface, the right lies in a block of its own
const surfaces = () => `${surfacesIni({ softCollision: false })}\n[_SCRIPTING_PHYSICS]\nALLOW_APPS=1\nALLOW_TRACK_SCRIPTS=1\n`;
const pageOf = (spots) => uiTrack({ root: { type: 'dummy', name: 'spots', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: spots } }, { name: 'All of the world', description: 'The land, the hub, the roads and every place, in their own look.', length: 60, width: 8, author: 't180-track-builder' });
module.exports = { placed, gridOf, pitFaults, surfaces, pageOf, HIGH, CAR };
