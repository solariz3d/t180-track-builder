// start-ground.test.js: node --test app/test/start-ground.test.js. THE GROUND UNDER A CLICK (app/core/worldground.js) on the baked land itself, and the arrow's own sums
// (app/core/startarrow.js), without a page.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { openedLand } = require('./landfile.js');
const SA = require('../core/startarrow.js');
const D = require('../../src/core/document.js');

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a}, not ${b}`);
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
let G, land, W, P;
test.before(async () => { land = openedLand(); W = await import('../core/worldground.js'); P = await import('../home/world/areas/plan.js'); G = W.groundOf(land); });
const from = (eye, to) => ({ origin: eye, dir: unit(to.map((v, k) => v - eye[k])) });

test('a ray straight down meets the land at its own height, wherever it falls', () => {
  for (const [x, z] of [[600, 300], [-2200, 900], [3000, -4000], [-5000, 5200], [7000, 7000]]) { const h = G.hit({ origin: [x, 2500, z], dir: [0, -1, 0] }); near(h.pos[1], land.at(x, z), 0.01, `${x}, ${z}`); near(h.pos[0], x, 1e-9, 'x'); assert.equal(h.kind, 'land'); }
});
test('a slanting ray meets the first ground in its way, not ground behind it', () => {
  let n = 0;
  for (let k = 0; k < 40; k++) {
    const a = k * 0.7, eye = [900 * Math.cos(a), land.at(900 * Math.cos(a), 900 * Math.sin(a)) + 60, 900 * Math.sin(a)], r = { origin: eye, dir: unit([Math.sin(a * 3), -0.03, Math.cos(a * 3)]) }, h = G.hit(r); if (!h) continue;
    n++; const far = Math.hypot(...h.pos.map((v, i) => v - eye[i]));
    for (let t = 0; t < far - 6; t += 0.5) { const p = eye.map((v, i) => v + r.dir[i] * t), u = G.under(...p); assert.ok(p[1] > u.y - 0.8, `ray ${k}: under the ground ${(far - t).toFixed(1)} m before the hit`); }
  }
  assert.ok(n > 20, `${n} rays met ground`);
});
test('the hub\'s floor is 0, and the sky, the land\'s edge and a ray from under the ground meet nothing', () => {
  assert.deepEqual(G.hit({ origin: [20, 50, 10], dir: [0, -1, 0] }), { pos: [20, 0, 10], kind: 'hub' });
  assert.equal(G.hit({ origin: [0, 50, 0], dir: [0, 1, 0] }), null);
  assert.equal(G.hit({ origin: [7000, 2500, 0], dir: unit([1, -0.1, 0]) }), null);
  assert.equal(G.hit({ origin: [600, land.at(600, 300) - 5, 300], dir: unit([1, 0.01, 0]) }), null);
});
test('a click on the lake is on the water, and beside it on the land', () => {
  const [x, z] = P.LAKE.arms[0].p[1], h = G.hit({ origin: [x, 900, z], dir: [0, -1, 0] });
  assert.equal(h.kind, 'water'); assert.equal(h.pos[1], P.LAKE.level); assert.ok(land.at(x, z) < P.LAKE.level);
});
test('a click into a mouth in the rock is on its floor, and from above on the rock over it', () => {
  for (const p of Object.values(P.AREAS).filter((q) => q.opening)) {
    const [fx, fz] = P.toWorld(p, 0, 40), [tx, tz] = P.toWorld(p, 0, -Math.min(30, p.opening.depth * 0.6)), h = G.hit(from([fx, p.y + 12, fz], [tx, p.y, tz]));
    assert.equal(h.kind, 'floor', p.name); near(h.pos[1], p.y, 0.01, p.name); near(h.pos[0], tx, 1, p.name); near(h.pos[2], tz, 1, p.name);
    const top = G.hit({ origin: [tx, 2500, tz], dir: [0, -1, 0] }); near(top.pos[1], land.at(tx, tz), 0.01, `${p.name} from above`); assert.ok(top.pos[1] > p.y + 10);
  }
});
test('with the river laid before, and told as a worker tells it, the ground is the same, and it is not laid again', async () => {
  const [{ layRiver }, { through }] = await Promise.all([import('../home/world/outside/riverwater.js'), import('../home/world/outside/rivergate.js')]), rows = structuredClone(layRiver(land, through())).rows;
  let asked = 0; const T = W.groundOf({ ...land, at: (x, z) => { asked++; return land.at(x, z); }, floorAt: (x, z) => { asked++; return land.floorAt(x, z); } }, rows); assert.equal(asked, 0, 'the land was asked before anybody clicked');
  let wet = 0; for (let k = 0; k < rows.length; k += 7) for (const v of [0, 6, 25]) { const r = rows[k], p = [r.x - r.tz * v, 1e4, r.z + r.tx * v], g = G.under(...p); assert.deepEqual(T.under(...p), g); if (g.kind === 'water') wet++; }
  assert.ok(wet > 50, `${wet} on the water`);
});
test('a start is laid over the higher side of a slope, and never up a wall', () => {
  let leaned = 0;
  for (let k = 0; k < 300; k++) { const x = -3000 + (k % 20) * 300, z = -3000 + Math.floor(k / 20) * 400, g = G.under(x, 1e4, z).y, y = G.stand(x, g, z, k); assert.ok(y >= g + W.LIFT - 1e-9 && y <= g + W.LEAN + W.LIFT + 1e-9); if (y > g + W.LIFT + 0.5) leaned++; }
  assert.ok(leaned > 10, `${leaned} on a slope`);
});

test('a track has begun once it has a start of its own or a road', () => {
  const d = D.createDoc('t', { world: 'desert' }); assert.equal(SA.begun(d), false); assert.equal(SA.begun(D.setStart(d, { pos: [1, 0, 0] })), true); assert.equal(SA.begun(D.setStart(d, { heading: 1 })), true);
  assert.equal(SA.waiting(d), true); assert.equal(SA.waiting(D.setStart(d, { heading: 1 })), false); assert.equal(SA.waiting(D.createDoc('plain')), false, 'a track with no world waits for no click');
  assert.match(SA.lineFor(d), /\nRight-drag to look, hold W to fly\b.*\bShift\b/); assert.notEqual(SA.lineFor(D.setStart(d, { heading: 1 })), SA.lineFor(d));
});
test('the arrow turns to the pointer, over the horizon too, and keeps its heading on the spot', () => {
  const foot = [10, 5, 20], ray = (to) => from([10, 60, -40], to);
  near(SA.aim(foot, ray([60, 5, 20]), 0), Math.PI / 2, 1e-9, 'to +x'); near(SA.aim(foot, ray([10, 5, -20]), 0), Math.PI, 1e-9, 'behind');
  near(SA.aim(foot, { origin: [0, 60, 0], dir: unit([1, 0.2, 0]) }, 0), Math.PI / 2, 1e-9, 'the sky to +x'); assert.equal(SA.aim(foot, ray(foot), 0.7), 0.7);
});
test('the line of a road that is moved is the road the document then lays', () => {
  const { buildPath } = require('../../src/geom/path.js'), AD = require('../../src/core/adapter.js'), E = require('../../src/core/extend.js');
  let d = E.extend(D.createDoc('t', { start: { pos: [3, 4, 5], heading: 0.4 } }), { length: 120 }); d = E.extend(d, { length: 200, targets: { kh: 0.004, kv: 0.0005 } });
  const e = D.setStart(d, { pos: [700, 90, -300], heading: 2.5 }), pts = (x) => AD.toPath(x).path.samples.map((m) => m.pos), was = SA.moved(pts(d), d.start, e.start), is = pts(e);
  assert.equal(was.length, is.length); is.forEach((p, i) => p.forEach((v, k) => near(was[i][k], v, 1e-3, `station ${i}`)));
});
