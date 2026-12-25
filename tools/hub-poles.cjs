'use strict';
// tools/hub-poles.cjs: SETS OUT THE WOODEN POLES that carry the dam's power from the yard by the town to the town, the stops along the ring and the road lamps, and writes where each stands to
// app/home/world/areas/lines/poles_laid.js. Run it again when a road, a flat or the land near the ring has changed:   node tools/hub-poles.cjs   (--check: only says whether what is written still stands)
//
// Each run follows the ring a little way outside it, or a few points. At every station a pole may step aside or along; the cheapest row is taken whose poles keep off every road, the river, the
// ditches, the flats, the areas and the pylons, and whose wires keep OVER.road over a road and OVER.land over everything else.
const fs = require('fs'), path = require('path'), W = path.join(__dirname, '../app/home/world/'), OUT = path.join(W, 'areas/lines/poles_laid.js');
const { ROADS, RIVER, DITCHES, FLATS } = require(W + 'outside/network.js'), { ringAt } = require(W + 'outside/ring_line.js'), A = require(W + 'areas/plan.js'), { LINES, TOWN_YARD, SUBSTATION } = require(W + 'areas/links.js'), { route } = require(W + 'areas/lines/route.js'), { WIRES, SAG, OVER, hung } = require(W + 'areas/lines/poles.js');
const { openedLand } = require('../app/test/landfile.js'), land = openedLand();
const EVERY = 46, KEEP = 3.2, OUTSIDE = 15;   // m from pole to pole; from a pole to the edge of anything laid; from the ring's middle to the row

const legs = [...ROADS.map((r) => ({ p: r.p, y: r.y, half: () => r.w / 2 })), { water: true, p: RIVER.p.map(([x, , z]) => [x, z]), half: (i) => RIVER.half[i] }, ...DITCHES.map((d) => ({ water: true, p: d.p.map(([x, , z]) => [x, z]), half: () => d.w / 2 }))].flatMap((r) => r.p.slice(1).map((b, i) => ({ a: r.p[i], b, half: r.half(i), y: r.y ? Math.max(r.y[i], r.y[i + 1]) : null, water: r.water })));
const off = (l, x, z) => { const dx = l.b[0] - l.a[0], dz = l.b[1] - l.a[1], t = Math.min(1, Math.max(0, ((x - l.a[0]) * dx + (z - l.a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - l.a[0] - dx * t, z - l.a[1] - dz * t) - l.half; };
const about = (x, z, r) => legs.filter((l) => off(l, x, z) < r), places = Object.entries({ ...A.AREAS, ...A.BESIDE }).filter(([n, p]) => !['lines', 'circuit', 'town_streets'].includes(n)).map(([, p]) => p), pylons = LINES.flatMap((l) => route(l, land).spots);
const badSpot = (x, z, near) => near.some((l) => off(l, x, z) < KEEP) || FLATS.some((f) => A.outside({ w: f.w, d: f.d }, ...A.toLocal(f, x, z)) < 1.5) || places.some((p) => A.outside(p.footprint, ...A.toLocal(p, x, z)) < 2) || pylons.some((p) => Math.hypot(p.x - x, p.z - z) < 15) || [TOWN_YARD, SUBSTATION].some((y) => A.outside({ w: y.w, d: y.d }, ...A.toLocal(y, x, z)) < 1);
const room = (a, b, near) => { let m = Infinity; for (const [x, y, z] of hung([a[0], land.at(...a) + WIRES[1][1], a[1]], [b[0], land.at(...b) + WIRES[1][1], b[1]], 12)) { const r = near.filter((l) => !l.water && off(l, x, z) < 1.2); m = Math.min(m, r.length ? y - Math.max(land.at(x, z), ...r.map((l) => l.y ?? -99)) - OVER.road : y - land.at(x, z) - OVER.land); } return m; };

// a run's stations: the middle of each, and the way along it there
const ring = (from, to, out = OUTSIDE) => { const p = []; for (let i = 0, n = Math.ceil(Math.abs(to - from) * 2); i <= n; i++) { const [x, z] = ringAt(from + (to - from) * i / n), r = Math.hypot(x, z); p.push([x * (r + out) / r, z * (r + out) / r]); } return p; };
const stations = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); const L = s[s.length - 1], n = Math.max(1, Math.round(L / EVERY)); return Array.from({ length: n + 1 }, (_, k) => { const u = L * k / n; let i = 1; while (i < p.length - 1 && s[i] < u) i++; const t = (u - s[i - 1]) / (s[i] - s[i - 1] || 1), d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1; return { x: p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, z: p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, dx: (p[i][0] - p[i - 1][0]) / d, dz: (p[i][1] - p[i - 1][1]) / d }; }); };
function lay(p, { fixed = null } = {}) {
  const rows = stations(p).map((q, i) => { if (!i && fixed) return [{ x: fixed[0], z: fixed[1], cost: 0, o: 0 }]; const near = about(q.x, q.z, 70), row = []; for (const o of [0, 4, -4, 8, -8, 13, -13, 19, -19, 26, -26]) for (const t of [0, 7, -7, 14, -14]) { const x = q.x - q.dz * o + q.dx * t, z = q.z + q.dx * o + q.dz * t; if (!badSpot(x, z, near)) row.push({ x, z, o, cost: Math.abs(o) + Math.abs(t) * 0.7 + Math.max(0, land.at(x, z) - 9) * 3 }); } return row; });
  let best = rows[0].map((q) => ({ cost: q.cost, back: null })); const trail = [best];
  for (let i = 1; i < rows.length; i++) { if (!rows[i].length) throw new Error(`no footing for pole ${i}`); best = rows[i].map((q) => { let win = { cost: Infinity, back: 0 }; const near = about(q.x, q.z, 90); rows[i - 1].forEach((o, j) => { const c = trail[i - 1][j].cost + q.cost + (q.o - o.o) ** 2 * 0.05; if (c >= win.cost) return; const r = room([o.x, o.z], [q.x, q.z], near); const all = c + (r < 0 ? 500 - r * 100 : 0); if (all < win.cost) win = { cost: all, back: j }; }); return win; }); trail.push(best); }
  let j = best.reduce((b, q, k) => (q.cost < best[b].cost ? k : b), 0); const out = []; for (let i = rows.length - 1; i >= 0; i--) { out.unshift([+rows[i][j].x.toFixed(1), +rows[i][j].z.toFixed(1)]); j = trail[i][j].back; } return out;
}
const problems = (runs) => { const out = []; for (const [name, p] of Object.entries(runs)) p.forEach(([x, z], i) => { if (badSpot(x, z, about(x, z, 10))) out.push(`${name}: pole ${i} at ${x}, ${z} stands on or beside something`); if (i) { const r = room(p[i - 1], [x, z], about(x, z, 90)); if (r < 0) out.push(`${name}: the wires before pole ${i} hang ${(-r).toFixed(1)} m too low`); } }); return out; };

if (process.argv.includes('--check')) { const { RUNS } = require(OUT), bad = problems(RUNS); console.log(bad.join('\n') || `${Object.values(RUNS).flat().length} poles stand clear`); process.exitCode = bad.length ? 1 : 0; }
else {
  const yard = (x, z) => A.toWorld(TOWN_YARD, x, z), sub = (x, z) => A.toWorld(SUBSTATION, x, z), out = {}, inside = (deg, r) => { const [x, z] = ringAt(deg), l = Math.hypot(x, z); return [x * (l + r) / l, z * (l + r) / l]; };
  out['to the west station'] = lay([yard(12, -25), ...ring(64, 20.2)], { fixed: yard(12, -25).map((v) => +v.toFixed(1)) });
  out['to the motel'] = lay([yard(-12, -25), ...ring(70, 114), inside(114.4, -17)], { fixed: yard(-12, -25).map((v) => +v.toFixed(1)) });
  const at = (run, deg) => out[run].reduce((b, q) => { const d = (p) => Math.abs(Math.atan2(p[1], p[0]) * 180 / Math.PI - deg); return d(q) < d(b) ? q : b; });
  { const t = at('to the motel', 89); out['into the town'] = lay([t, [6, 1372]], { fixed: t }); }
  { const t = at('to the motel', 113); out['to the east station'] = lay([t, ...ring(115.5, 162), inside(162.6, -17)], { fixed: t }); }
  { const t = sub(-52, 46).map((v) => +v.toFixed(1)); out['to the town station'] = lay([t, ...ring(-41, -52.4, -17)], { fixed: t }); }
  const bad = problems(out); fs.writeFileSync(OUT, `// app/home/world/areas/lines/poles_laid.js: WHERE THE WOODEN POLES STAND, x and z in the world's metres, run by run. Written by tools/hub-poles.cjs; do not edit it by hand.\nexport const RUNS = {\n${Object.entries(out).map(([n, p]) => `  '${n}': ${JSON.stringify(p)},`).join('\n')}\n};\n`);
  console.log(Object.entries(out).map(([n, p]) => `${n}: ${p.length}`).join('; '), '\n' + (bad.join('\n') || 'all stand clear'));
}
