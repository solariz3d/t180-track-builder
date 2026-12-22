// hub-stand-base.test.js: node --test app/test/hub-stand-base.test.js. The grandstand and the hidden airfield (app/home/world/areas/grandstand, base): that both
// keep inside the plan, leave room for a track, hold the vaults open and stay under their caps. How they look is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const THREE = require('../vendor/three/build/three.core.js');
const P = require('../home/world/areas/plan.js'), L = require('../home/world/outside/land.js');
const FACE = require('../home/world/areas/base/face.js'), GROUND = require('../home/world/areas/base/ground.js'), LAY = require('../home/world/areas/base/layout.js'), STAND = require('../home/world/areas/grandstand/layout.js'), ROCK = require('../home/world/areas/grandstand/rock.js');

const file = fs.readFileSync(path.join(__dirname, '../home/world/outside/land.bin')), land = L.parseLand(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const floor = (name, x, z) => { const a = P.AREAS[name], q = P.toWorld(a, x, z); return land.floorAt(q[0], q[1]) - a.y; };
const everything = [['base', LAY.PLACES], ['grandstand', STAND.PLACES]].flatMap(([a, set]) => Object.entries(set).flatMap(([part, list]) => list.map((p) => ({ area: a, part, ...p }))));

test('every piece stands inside its own area', () => {
  for (const p of everything) assert.ok(P.outside(P.AREAS[p.area].footprint, p.x, p.z) < 0, `${p.area} ${p.part} at ${p.x}, ${p.z}`);
});

test('what stands on the ground touches it', () => {
  for (const p of everything) if (!p.up) { const y = floor(p.area, p.x, p.z); assert.ok(Math.abs(y - p.y) < 0.6, `${p.area} ${p.part} at ${p.x}, ${p.z}: set at ${p.y}, the ground is at ${y.toFixed(2)}`); }
});

test('each clear way named for a track has nothing standing in it', () => {
  for (const [area, ways, set] of [['base', LAY.CLEAR, LAY.PLACES], ['grandstand', STAND.CLEAR, STAND.PLACES]]) for (const w of ways) {
    assert.ok(w.w >= 14 || w.d >= 14, `${w.name} is wide enough`);
    for (const [part, list] of Object.entries(set)) if (!(w.over || []).includes(part)) for (const p of list) assert.ok(P.outside(w, p.x, p.z) > 0, `${area} ${part} at ${p.x}, ${p.z} stands in "${w.name}"`); }
});

test('the rock leaves every vault open and closes the wall between them', () => {
  // sheet() only reads the geometry classes; the material needs a drawing context, so the face is asked for its geometry alone
  const g = FACE.faceGeometry(THREE), mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = (x, y) => new THREE.Raycaster(new THREE.Vector3(x, y, -300), new THREE.Vector3(0, 0, -1)).intersectObject(mesh);
  for (const h of FACE.HANGARS) for (const [dx, y] of [[0, 3], [-30, 6], [30, 6], [0, 20]]) assert.equal(ray(h.x + dx, y).length, 0, `the vault at ${h.x} is open at ${dx}, ${y}`);
  for (const x of [-63, 183, -250, 380]) assert.ok(ray(x, 12).length > 0, `rock at ${x}`);
  for (const h of FACE.HANGARS) assert.ok(ray(h.x, 32).length > 0, `rock over the vault at ${h.x}`);
});

test('a sheet drops the quads it is told to skip, and only those', () => {
  const at = (i, j) => [i, j, 0], whole = ROCK.sheet(THREE, 4, 3, at), holed = ROCK.sheet(THREE, 4, 3, at, (i, j) => i === 1 && j === 1);
  assert.equal(whole.index.count, 4 * 3 * 6); assert.equal(holed.index.count, 4 * 3 * 6 - 6);
});

test('the runway and both strips lie on the level lake', () => {
  const R = GROUND.RUNWAY, pts = [[R.x0, R.z], [0, R.z], [R.x1, R.z]];
  for (const s of GROUND.STRIPS) for (const e of [-1, 1]) { const c = Math.cos(s.turn * Math.PI / 180), q = Math.sin(s.turn * Math.PI / 180); pts.push([s.x + e * c * s.len / 2, s.z + e * q * s.len / 2]); }
  for (const [x, z] of pts) assert.ok(Math.abs(floor('base', x, z)) < 0.05, `${x}, ${z}: ${floor('base', x, z).toFixed(2)} m`);
});

test('each area keeps to its cap of files, and every file has a licence row', () => {
  for (const a of ['grandstand', 'base']) { const dir = path.join(__dirname, '../home/world/assets', a), m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')), files = fs.readdirSync(dir).filter((f) => f !== 'manifest.json');
    assert.ok(files.length > 0); assert.ok(files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0) < 5e6, `${a} is under 5 MB`);
    const text = JSON.stringify(m); for (const f of files) assert.ok(text.includes(f), `${a}/${f} has a row`); }
});
