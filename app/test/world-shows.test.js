'use strict';
// world-shows.test.js: node --test app/test/world-shows.test.js. No idle shot shows a place that its row in app/home/world/areas/shows.json lacks: such a place would not be loaded for it, and be missing in the picture.
// The table is the card's own answer (tools/shows.cjs). This asks the same without the card, by the land alone: a place that stands in the middle of the picture, large enough and with no rock before it, has to be in the row.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), W = path.join(__dirname, '../home/world');
const FILE = path.join(W, 'areas/shows.json'), skip = !fs.existsSync(FILE) && 'not measured', read = (f) => JSON.parse(fs.readFileSync(path.join(W, f), 'utf8'));
const ends = (it) => { for (;;) { const s = it.next(); if (s.done) return s.value; } }, { SHOTS } = require('../home/world/idleshots.js');
let land, places, names, mark;
test.before(async () => { globalThis.self = globalThis; land = require('./landfile.js').openedLand(); const { AREAS, BESIDE } = await import('../home/world/areas/plan.js'), stops = await import('../home/world/areas/stops/index.js'), { ORDER } = await import('../home/world/areas/index.js'), { markOf } = await import('../home/world/outside/seen.js');
  mark = ends(markOf(land.at)); names = new Set([...ORDER, ...stops.ORDER]); const all = { ...AREAS, ...BESIDE, ...stops.STOPS };
  // (a place whose middle is only what its distance is told from stands nowhere: the lines and the circuit's own tar)
  places = Object.entries(all).filter(([n, p]) => names.has(n) && Math.hypot(p.x, p.z) > 200).map(([name, p]) => ({ name, x: p.x, z: p.z, r: Math.min(60, (p.footprint.r || Math.min(p.footprint.w, p.footprint.d) / 2) * 0.4) })); });

const UP = 4, OVER = 1.5, LARGE = 0.012, INNER = 0.8;   // m a place stands over its ground at least, and a line of sight over the rock; how large it is in the picture, of its height; how far from the picture's middle still counts, of the way to its edge
const HUB = { r: 62, top: 22 };
function clear(e, q) { const d = Math.hypot(q[0] - e[0], q[2] - e[2]), n = Math.ceil(d / 15); for (let i = 1; i < n; i++) { const t = i / n, x = e[0] + (q[0] - e[0]) * t, y = e[1] + (q[1] - e[1]) * t, z = e[2] + (q[2] - e[2]) * t; if (Math.hypot(x, z) < HUB.r && y < HUB.top) return false; if (y < land.at(x, z) + OVER) return false; } return true; }
// the places that must show in a shot, by its way: [x, y, z, dx, dy, dz] a step
function mustShow({ way, fov }) { const out = new Set(), tall = Math.tan(fov * Math.PI / 360) * INNER, wide = tall * 16 / 9;
  for (const [x, y, z, dx, dy, dz] of way) { if (Math.hypot(x, z) < HUB.r && y < HUB.top) continue; const l = Math.hypot(dx, dz), rx = -dz / l, rz = dx / l, ux = -dx * dy / l, uy = l, uz = -dz * dy / l;
    for (const p of places) { if (out.has(p.name)) continue; const seen = ([a, b]) => { const X = p.x + a * p.r, Z = p.z + b * p.r, q = [X, land.at(X, Z) + UP, Z], v = [q[0] - x, q[1] - y, q[2] - z], f = v[0] * dx + v[1] * dy + v[2] * dz; if (f < 30) return false;
        return Math.abs(v[0] * rx + v[2] * rz) < f * wide && Math.abs(v[0] * ux + v[1] * uy + v[2] * uz) < f * tall && p.r / f > LARGE * tall && clear([x, y, z], q); };
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(seen)) out.add(p.name); } }
  return out; }
// THE ROOF'S OWN ROW. The idle shots look through the hub's arches or over a rise, so the land alone vouches for next to nothing in them. From the roof's edge it does: a step outward all the way round, looking out and to
// either side
const roofWay = () => { const { deckY } = require('../home/world/hub/sizes.js').hubSizes(14), r = HUB.r + 1, way = []; for (let i = 0; i < 48; i++) for (const t of [-0.7, 0, 0.7]) { const a = i * Math.PI / 24; way.push([r * Math.cos(a), deckY + 1.75, r * Math.sin(a), Math.cos(a + t), 0, Math.sin(a + t)]); } return { way, fov: 50 }; };
const lacking = (table, ways) => { const out = []; let asked = 0; for (const [n, s] of Object.entries(ways.shots)) for (const p of mustShow(s)) { asked++; if (!table.shots[n].includes(p)) out.push(`${n}: ${p}`); } return { out, asked }; };

test('no shot shows a place its row lacks, over its whole way', { skip }, () => { assert.deepEqual(lacking(read('areas/shows.json'), read('outside/shotsees.json')).out, []); });
test('the roof shows no place its row lacks', { skip }, () => { const t = read('areas/shows.json'), seen = [...mustShow(roofWay())]; assert.ok(seen.length >= 5, `only ${seen.length} places were asked after`); assert.deepEqual(seen.filter((p) => !t.roof.includes(p) && !t.hub.includes(p)), []); });
// (the land alone vouches for the large things in mid-picture, 70 of the 393 places in the rows; the mark tools/shows.cjs set under the card's answer vouches for all of them)
const sumOf = (t) => require('crypto').createHash('sha256').update(JSON.stringify([t.land, t.hub, t.roof, t.protos, Object.entries(t.shots)])).digest('hex').slice(0, 16);
test('the table is as it was measured, no place taken out or put in since', { skip }, () => { const t = read('areas/shows.json'); assert.equal(sumOf(t), t.sum, 'measure again, or write it with tools/shows.cjs'); });
test('a place put out of a row by hand is missed', { skip }, () => { const t = read('areas/shows.json'), ways = read('outside/shotsees.json'); let put = 0; ways.shots = { ...ways.shots, roof: roofWay() }; t.shots.roof = [...t.hub, ...t.roof]; for (const [n, s] of Object.entries(ways.shots)) for (const p of mustShow(s)) { put++; const less = { shots: { ...t.shots, [n]: t.shots[n].filter((q) => q !== p) } }; assert.deepEqual(lacking(less, { shots: { [n]: s } }).out, [`${n}: ${p}`]); if (put > 12) return; } assert.ok(put >= 5, `${put}`); });
test('the table is of the land that ships, has a row for every shot that is not about one car, and names only places there are', { skip }, () => { const t = read('areas/shows.json'); assert.equal(t.land, mark, 'after a bake it is measured again: tools/shows.cjs');
  for (const s of SHOTS) if (s.family !== 'car') assert.ok(Array.isArray(t.shots[s.name]), `no row for "${s.name}"`); for (const n of Object.keys(t.shots)) assert.ok(SHOTS.some((s) => s.name === n), `${n} is no shot any more`);
  for (const row of [t.hub, t.roof, t.protos, ...Object.values(t.shots)]) for (const p of row) assert.ok(names.has(p), `"${p}" is no place`); });
test('what a shot inside the hub shows is what the hub\'s own rows hold', { skip }, () => { const t = read('areas/shows.json'), own = new Set([...t.hub, ...t.roof]); for (const s of SHOTS) if (!s.out && t.shots[s.name]) assert.deepEqual(t.shots[s.name].filter((p) => !own.has(p)), [], s.name); });
