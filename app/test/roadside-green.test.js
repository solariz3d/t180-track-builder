// roadside-green.test.js: node --test app/test/roadside-green.test.js
// THE GREEN ALONG THE DRIVE AND ROUND THE HUB (app/home/world/roadside/ring/beds.js, round_hub.js), on the finished land. The rule returns what is wrong, so a fault
// can be planted and seen named.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const W = path.join(__dirname, '../home/world'), N = require('../home/world/outside/network.js'), { JOINS } = require('../home/world/hub/roads_joins.js'), { AREAS } = require('../home/world/areas/plan.js');
const Beds = require('../home/world/roadside/ring/beds.js'), Hub = require('../home/world/roadside/ring/round_hub.js');
const land = require('./landfile.js').openedLand(), TALL = ['palm', 'tree'];

// the pools with their walls, by the drive's own frame: a round one, two long ones, and the one round the hub's foot (from pools.js where it is in the tree)
const file = path.join(W, 'roadside/ring/pools.js'), P = fs.existsSync(file) ? require(file).PLAN : { at: 190, r: 34, wall: 1.1, step: 0.4, long: { v0: 8.8, v1: 16.4, wall: 0.6, from: 243.6, to: 299 }, foot: { r1: 66.5, wall: 0.5 } };
const pools = (d, v) => Math.min(Math.hypot(d - P.at, v) - P.r - P.wall - P.step, Math.hypot(d, v) < P.foot.r1 + P.foot.wall ? Math.hypot(d, v) - P.foot.r1 - P.foot.wall : Infinity, Math.max(P.long.v0 - P.long.wall - Math.abs(v), Math.abs(v) - P.long.v1 - P.long.wall, P.long.from - P.long.wall - d, d - P.long.to - P.long.wall));
const tar = (x, z) => { let best = Infinity; for (const r of [...N.ROADS, ...JOINS]) for (let i = 1; i < r.p.length; i++) { const [a, b] = r.p[i - 1], [c, d] = r.p[i], l = (c - a) ** 2 + (d - b) ** 2 || 1, u = Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / l)); best = Math.min(best, Math.hypot(x - a - (c - a) * u, z - b - (d - b) * u) - r.w / 2); } return best; };
function wrong(places) {
  const bad = []; for (const [kind, list] of Object.entries(places)) for (const p of list) { const [d, v] = Beds.frame.local(p.x, p.z), at = `${kind} at ${d.toFixed(1)} m out, ${v.toFixed(1)} across`, room = kind === 'palm' || kind === 'tree' ? 1 : 0.5;
    if (Math.abs(p.y - land.at(p.x, p.z)) > 0.05) bad.push(`${at}: ${(p.y - land.at(p.x, p.z)).toFixed(2)} m off the ground`); if (tar(p.x, p.z) < room) bad.push(`${at}: over a road`); if (pools(d, v) < room) bad.push(`${at}: over a pool`); }
  return bad;
}
const beds = Beds.bedPlaces({ land }), hub = Hub.roundHubPlaces({ land });

test('no plant stands off the ground or over a road or a pool, and one moved on to the drive is found', (t) => {
  for (const [name, p] of Object.entries({ beds, hub })) { t.diagnostic(`${name}: ${Object.entries(p).map(([k, l]) => `${l.length} ${k}`).join(', ')}`); assert.ok(p.shrub.length > 50 && p.palm.length > 2); const bad = wrong(p); assert.deepEqual(bad.slice(0, 6), [], `${bad.length} plants`); }
  const [x, z] = Beds.frame.place(120, 5); assert.equal(wrong({ palm: [{ ...beds.palm[0], x, z, y: land.at(x, z) }] }).length, 1);
});

test('from the gate no tall plant stands before the fountain or the dam, and the drive is open to its end', () => {
  const dam = Beds.frame.local(AREAS.dam.x, AREAS.dam.z), dir = (d, v) => Math.atan2(v, d - 56) * 180 / Math.PI;
  for (const p of [beds, hub]) for (const [kind, list] of Object.entries(p)) for (const q of list) { const [d, v] = Beds.frame.local(q.x, q.z), at = `${kind} at ${d.toFixed(0)}, ${v.toFixed(0)}`; if (d < 400 && d > 56) assert.ok(Math.abs(v) > 17, at); if (!TALL.includes(kind) || d < 56) continue; if (d < 190) assert.ok(Math.abs(dir(d, v)) > 13.8, at); assert.ok(Math.abs(dir(d, v) - dir(...dam)) > 7, at); }
});
