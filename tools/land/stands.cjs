'use strict';
// tools/land/stands.cjs: DOES ANYTHING HANG? Asked of two lands, the one before a change and the one after: every road, bridge foot, building and thing whose ground has gone from under it, or come
// up over it. clear.cjs asks one land whether tar lies under it; what is left in the air it does not see, and a road on a rim is left so when the wall under it is moved.
//   stands(before, after)   -> [{ what, way, from, to, x, z, moved, points, of }], the most moved first; empty when all stands as it stood. before, after: (x, z) -> the land's height, both AS DRAWN
//                           (land.js parseLand's `at`). moved: m the ground went at the worst place, under nought when it went from under; x, z: that place; from, to: m along the way (a place
//                           of its own has none); points, of: how many of the places looked at there moved, and how many there are
//   seen()                  { kind: how many points }, so that a kind that has gone empty is seen
//   KINDS                   [{ what, room, places() -> [{ way, metre, x, z, y }] }]     room: m the ground may move before it counts. y: the height of what lies there, or null for what is set down on
//                           the land as it comes: that goes along with the land, and is named because it now lies on other ground
//   landOf(from)            a folder with the land's files, a checkout, or a commit of this one -> (x, z) => height
//   node tools/land/stands.cjs <before> [<after>]      each one a folder, a checkout or a commit; after left out: this checkout's land. Ends with 1 when anything is named
// WHAT IT CANNOT KNOW: a place's own things are not known one by one. Every gentle piece of its ground is looked at, and the steep rock only where the place is built into it (ROCK). And it
// compares: what hung before hangs on unseen.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), at = '../../app/home/world/';
const NET = require(at + 'outside/network.js'), P = require(at + 'areas/plan.js'), LINKS = require(at + 'areas/links.js'), WAY = require(at + 'areas/rim_bridges/way.js'), HID = require(at + 'outside/hidden_line.js'), TAR = require('./clear.cjs');
const SHOULDER = 2, BRIDGED = 3, STEEP = 0.7, GAP = 15;   // m past the tar's edge, where posts and rails stand; m of air under a road that something else already carries; the slope nothing is set down on; m between two places of one stretch
const NONE = ['lines', 'circuit', 'hidden'];   // rows of the plan that are no piece of ground: their things are looked at as pylons, as the lap, and by `hidden`
const BY = 18, END = { pool: 13, shed: 30, dish: 24 };   // the hidden canyon: m past a road's edge where its fences, pegs and machines stand, and how far each end reaches (areas/hidden_canyon)
const ROCK = ['cave', 'cliffs', 'dam', 'rim_notch', 'rim_gap', 'loop_bridge', 'circuit_bridge', 'circuit_needle', 'lookout', 'listening', 'north_arch'];   // places built into the rock or standing on its edge

// the tar of one kind as clear.cjs has it, and a shoulder each side: its points come in rows across the way
function withShoulders(list) {
  const out = [], rows = new Map(); for (const q of list) { out.push(q); if (q.v === undefined) continue; const k = `${q.way}|${q.metre}`; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(q); }
  for (const r of rows.values()) { const a = r[0], b = r[r.length - 1], l = Math.hypot(b.x - a.x, b.z - a.z); if (!l) continue; const u = (b.x - a.x) / l * SHOULDER, w = (b.z - a.z) / l * SHOULDER; out.push({ ...a, x: a.x - u, z: a.z - w }, { ...b, x: b.x + u, z: b.z + w }); }
  return out;
}
function feet() {
  const out = [], put = (way, x, z, y) => out.push({ way, x, z, y });
  for (const B of NET.BRIDGES) { const R = NET.ROADS.find((r) => r.name === B.road), s = NET.runs(R.p); for (const [end, m] of [['first end', B.from], ['far end', B.to]]) for (const on of [-6, -3, 0, 3, 6]) { const d = Math.min(s[s.length - 1], Math.max(0, m + on)); let i = 0; while (i + 2 < s.length && s[i + 1] < d) i++;
    const a = R.p[i], b = R.p[i + 1], l = s[i + 1] - s[i], t = (d - s[i]) / l; for (const v of [-R.w / 2, 0, R.w / 2]) put(`${B.road} over the ${B.over}, ${end}`, a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * v, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * v, null); } }
  if (WAY.STAND) for (const [name, W, seats] of [['the bridge over the notch', WAY.NOTCH, WAY.SEATS], ['the bridge over the gap', WAY.GAP, WAY.GAP_SEATS]]) { const L = WAY.straight(W.A, W.B, W.y, W.w, W.y1);
    for (const q of seats) for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const f = L.at(q.s[0] + (q.s[1] - q.s[0]) * i / 4), v = q.v[0] + (q.v[1] - q.v[0]) * j / 4; put(`${name}, ${q.of}`, f.x + f.n[0] * v, f.z + f.n[1] * v, q.y); } }
  return out;
}
function grounds() {
  const out = []; for (const [name, A] of [...Object.entries(P.AREAS), ...Object.entries(P.BESIDE)]) { if (NONE.includes(name)) continue; const shapes = [A.footprint, ...(A.shelf ? [{ w: A.shelf.w, d: A.shelf.d, cz: -A.shelf.d / 2 }] : [])];
    for (const f of shapes) { const w = f.r || f.w / 2, d = f.r || f.d / 2, n = Math.max(2, Math.ceil(2 * w / (w > 200 ? 10 : 5))), m = Math.max(2, Math.ceil(2 * d / (d > 200 ? 10 : 5)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = (2 * i / n - 1) * w, v = (2 * j / m - 1) * d; if (f.r && Math.hypot(u, v) > f.r) continue; const [x, z] = P.toWorld(A, (f.cx || 0) + u, (f.cz || 0) + v); out.push({ way: name, x, z, y: null, rock: ROCK.includes(name) }); } } }
  return out;
}
// the hidden canyon is a circle of bare rock with a few things in it: its staked lots, its three ends, and what stands beside its roads
function hidden() {
  const out = [], put = (way, x, z) => out.push({ way: `hidden, ${way}`, x, z, y: null }), disc = (way, c, r) => { for (let u = -r; u <= r; u += 3) for (let v = -r; v <= r; v += 3) if (Math.hypot(u, v) <= r) put(way, c.x + u, c.z + v); };
  for (const q of HID.LOTS) disc(`lot ${q.n}`, q, Math.hypot(q.w, q.d) / 2); for (const [n, q] of Object.entries(HID.ENDS)) { if (!END[n]) throw new Error(`stands: how far does the hidden canyon's ${n} reach?`); disc(`the ${n}`, q, END[n]); }
  for (const r of HID.HIDDEN) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i], b = r.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 5)); if (!l) continue;
    for (let k = 0; k <= n; k++) for (const side of [-1, 1]) for (let o = r.w / 2 + 3; o <= r.w / 2 + BY; o += 3) put(`beside ${r.name}`, a[0] + (b[0] - a[0]) * k / n - (b[1] - a[1]) / l * o * side, a[1] + (b[1] - a[1]) * k / n + (b[0] - a[0]) / l * o * side); }
  return out;
}
const line = (way, p) => { const out = []; let s = 0; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], x = (q) => q[0], z = (q) => q[q.length - 1], l = Math.hypot(x(b) - x(a), z(b) - z(a)), n = Math.max(1, Math.ceil(l / 5)); for (let k = 0; k <= n; k++) out.push({ way, metre: s + l * k / n, x: x(a) + (x(b) - x(a)) * k / n, z: z(a) + (z(b) - z(a)) * k / n, y: null }); s += l; } return out; };

const KINDS = [
  ...TAR.KINDS.map((k) => ({ what: k.what, room: 0.3, places: () => withShoulders(k.places()) })),
  { what: 'bridge foot', room: 0.3, places: feet },
  { what: 'place', room: 0.5, places: () => [...grounds(), ...hidden()] },
  { what: 'pylon', room: 1, places: () => LINKS.LINES.flatMap((L) => LINKS.pylons(L, { at: () => 0 }).flatMap((q, i) => [[0, 0], [5, 5], [5, -5], [-5, 5], [-5, -5]].map(([u, v]) => ({ way: `${L.name}, number ${i + 1}`, x: q.x + u, z: q.z + v, y: null })))) },
  { what: 'water', room: 0.5, places: () => [...line('the pipe', LINKS.PIPE.p), ...['head', 'rock', 'slot', 'rib', 'p'].flatMap((k) => line(`the aqueduct, ${k}`, LINKS.AQUEDUCT[k]))] },
];
let known = null; const all = () => (known ||= KINDS.map((k) => ({ ...k, list: k.places() })).map((k) => { if (!k.list.length) throw new Error(`stands: no ${k.what} was found to look at`); return k; }));
const seen = () => Object.fromEntries(all().map((k) => [k.what, k.list.length]));

function stands(before, after) {
  const high = (land, q, which) => { const h = land(q.x, q.z); if (!Number.isFinite(h)) throw new Error(`stands: the land ${which} has no height at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} (${q.way})`); return h; }, out = [];
  const steep = (x, z) => Math.hypot(before(x + 2, z) - before(x - 2, z), before(x, z + 2) - before(x, z - 2)) / 4 > STEEP;
  for (const k of all()) { const ways = new Map();
    for (const q of k.list) { if (!ways.has(q.way)) ways.set(q.way, { of: 0, hit: [] }); const W = ways.get(q.way), was = high(before, q, 'before'), is = high(after, q, 'after'), moved = is - was; W.of++;
      if (Math.abs(moved) <= k.room) continue;
      if (typeof q.y === 'number' && k.what !== 'bridge foot') { if (moved < 0 ? q.y - was > BRIDGED || q.y - is <= k.room : is - q.y <= k.room) continue; }   // carried already, or still on its ground; risen, and still under the tar
      if (k.what === 'place' && !q.rock && steep(q.x, q.z)) continue;
      W.hit.push({ ...q, moved }); }
    for (const [way, W] of ways) { if (!W.hit.length) continue; const along = W.hit[0].metre !== undefined && ['road', 'road on the land', 'drift track', 'race circuit', 'water'].includes(k.what), runs = [];
      if (along) { W.hit.sort((a, b) => a.metre - b.metre); for (const q of W.hit) { const r = runs[runs.length - 1]; if (r && q.metre - r[r.length - 1].metre <= GAP) r.push(q); else runs.push([q]); } } else runs.push(W.hit);
      for (const r of runs) { const w = r.reduce((a, b) => (Math.abs(b.moved) > Math.abs(a.moved) ? b : a)); out.push({ what: k.what, way, ...(along ? { from: r[0].metre, to: r[r.length - 1].metre } : {}), x: w.x, z: w.z, moved: w.moved, points: r.length, of: W.of }); } } }
  return out.sort((a, b) => Math.abs(b.moved) - Math.abs(a.moved));
}

const WHERE = 'app/home/world/outside', isLand = (n) => /^land_\d+\.bin$/.test(n), byNumber = (a, b) => parseInt(a.slice(5), 10) - parseInt(b.slice(5), 10);
function landOf(from) {
  const git = (...a) => require('child_process').execFileSync('git', a, { cwd: path.join(__dirname, '../..'), maxBuffer: 1 << 28, windowsHide: true }); let parts;
  if (fs.existsSync(from)) { const dir = fs.existsSync(path.join(from, WHERE)) ? path.join(from, WHERE) : from; parts = fs.readdirSync(dir).filter(isLand).sort(byNumber).map((n) => fs.readFileSync(path.join(dir, n))); }
  else parts = git('ls-tree', '--name-only', from, `${WHERE}/`).toString().split(/\r?\n/).map((n) => path.posix.basename(n)).filter(isLand).sort(byNumber).map((n) => git('show', `${from}:${WHERE}/${n}`));
  if (!parts.length) throw new Error(`stands: no land_1.bin in ${from}`);
  const b = zlib.gunzipSync(Buffer.concat(parts)), land = require(at + 'outside/land.js').parseLand(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); return (x, z) => land.at(x, z);
}
const told = (r) => `${r.what}, ${r.way}${r.from === undefined ? '' : `, ${Math.round(r.from)} to ${Math.round(r.to)} m along`}: the ground ${r.moved < 0 ? 'went down' : 'came up'} ${Math.abs(r.moved).toFixed(1)} m at ${Math.round(r.x)}, ${Math.round(r.z)} (${r.points} of ${r.of} points)`;
module.exports = { stands, seen, KINDS, landOf, told };

if (require.main === module) {
  const [before, after = path.join(__dirname, '../..')] = process.argv.slice(2); if (!before) { console.error('node tools/land/stands.cjs <before> [<after>]: each a folder with land_1.bin, a checkout, or a commit'); process.exit(2); }
  const found = stands(landOf(before), landOf(after)); console.log(`looked at: ${Object.entries(seen()).map(([k, n]) => `${k} ${n}`).join(', ')}`); for (const r of found) console.log(told(r)); console.log(found.length ? `${found.length} to look at` : 'all stands as it stood'); process.exitCode = found.length ? 1 : 0;
}
