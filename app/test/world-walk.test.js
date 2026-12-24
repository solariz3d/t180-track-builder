// world-walk.test.js: node --test app/test/world-walk.test.js. On foot round the hub (app/home/world/walk/walk.js, held by world.js as it holds the free camera).
// The world is a stand-in made as world.js makes its frame and its keys: each frame the hub places its camera and its lens, the orbit turns it, and the walk lays
// its pose over that; a key is heard by the walk first, and only a key it does not take reaches the arrows' glide. The hub's floor is the real one.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { createOrbit } = require('../home/world/orbit.js');
const load = Promise.all([import('../home/world/walk/walk.js'), import('../home/world/walk/feet.js'), import('../home/world/hub/sizes.js')]);
const FRAME = 1 / 60, FLOOR = [{ kind: 'disc', x: 0, z: 0, r: 60, y0: -1, y1: 0 }], HERE = { x: 0, y: 0, z: 0, face: 0 };

async function world(cars = 14) {
  const [{ createWalk }, F, { hubSizes }] = await load, S = hubSizes(cars), walk = createWalk(), orb = createOrbit(), solids = F.hubSolids(S); let chosen = 1; orb.drag(0.4);
  return { walk, S, chosen: () => chosen,
    start: () => walk.enter({ solids, at: F.standAt(S, chosen), bound: F.BOUND }),
    key(code) { if (walk.down(code)) return; if (code === 'ArrowRight') chosen++; },
    frame(dt = FRAME) { orb.step(dt); const a = orb.angle(), hub = { eye: [Math.cos(a) * 9, 1.4, Math.sin(a) * 9], target: [0, 0.8, 0], fov: 30 }; if (!walk.on()) return hub; const p = walk.frame(dt); return { eye: p.eye, target: p.target, fov: p.fov }; } };
}

test('in beside the chosen car, looking at it; keys held walk; Esc, and the next frame is the hub\'s own, lens and all, and no key reached the hub', async () => {
  const w = await world(), before = w.frame(); w.start();
  const first = w.frame(), a = w.S.bays[1], car = [w.S.rr * Math.cos(a), w.S.rr * Math.sin(a)], way = [first.target[0] - first.eye[0], first.target[2] - first.eye[2]], to = [car[0] - first.eye[0], car[1] - first.eye[2]], far = Math.hypot(...to);
  assert.ok(far > 4 && far < 7, `he stands ${far.toFixed(2)} m from the car's middle`); assert.ok((way[0] * to[0] + way[1] * to[1]) / far > 0.99, 'and looks at it');
  assert.ok(first.fov > 60, 'by his own lens');
  w.key('KeyS'); w.key('ShiftLeft'); w.key('ArrowRight'); let p; for (let i = 0; i < 40; i++) p = w.frame();
  assert.ok(Math.hypot(p.eye[0] - first.eye[0], p.eye[2] - first.eye[2]) > 0.5, 'he walked');
  assert.equal(w.chosen(), 1); w.key('Escape'); assert.equal(w.walk.on(), false);
  assert.deepEqual(w.frame(), before); w.key('ArrowRight'); assert.equal(w.chosen(), 2, 'and the arrow is the hub\'s again');
});

test('a tap that falls between two steps of the body is not lost, and one key let go is let go', async () => {
  const [{ createWalk }] = await load, walk = createWalk(); walk.enter({ solids: FLOOR, at: HERE }); for (let i = 0; i < 10; i++) walk.frame(FRAME);
  let p = walk.frame(0.0001); assert.equal(p.ticks, 0, 'a frame that runs none (else this proves nothing)');
  walk.down('Space'); walk.up('Space'); walk.frame(0.0001); for (let i = 0; i < 4; i++) walk.frame(FRAME);
  assert.equal(walk.state().jumps, 1, 'he jumped');
  for (let i = 0; i < 90; i++) walk.frame(FRAME); assert.equal(walk.state().jumps, 1, 'once');
  walk.down('KeyW'); for (let i = 0; i < 30; i++) walk.frame(FRAME); walk.up('KeyW'); for (let i = 0; i < 60; i++) p = walk.frame(FRAME);
  assert.ok(p.eye[0] > 0.5, 'W is forward'); assert.ok(Math.hypot(walk.state().vx, walk.state().vz) < 0.01, 'and he stands when it is let go');
});

test('the way he looks is the way he walks: a mouse moved right turns him right; the eye comes down for a crouch', async () => {
  const [{ createWalk, EYE, LOOK_RAD_PER_PX }] = await load, walk = createWalk(); walk.enter({ solids: FLOOR, at: HERE });
  walk.look(Math.PI / 2 / LOOK_RAD_PER_PX, 0); walk.down('KeyW'); let p; for (let i = 0; i < 30; i++) p = walk.frame(FRAME);
  assert.ok(p.eye[2] > 0.5 && Math.abs(p.eye[0]) < 0.01, `he went ${p.eye}`);   // facing +x, his right is +z
  walk.up('KeyW'); assert.ok(Math.abs(p.eye[1] - EYE.stand) < 0.01); walk.down('KeyC'); for (let i = 0; i < 60; i++) p = walk.frame(FRAME);
  assert.ok(Math.abs(p.eye[1] - EYE.crouch) < 0.01, `eye ${p.eye[1]}`);
  walk.letGo(); for (let i = 0; i < 60; i++) p = walk.frame(FRAME); assert.ok(Math.abs(p.eye[1] - EYE.stand) < 0.01, 'and up again');
});

test('a lost key-up does not leave him walking; Alt and Meta are never his', async () => {
  const [{ createWalk, HELD_NET_MS }] = await load, walk = createWalk(); walk.enter({ solids: FLOOR, at: HERE }); walk.down('KeyW');
  for (let i = 0; i < (HELD_NET_MS / 1000 + 1) / FRAME; i++) walk.frame(FRAME);
  assert.ok(Math.hypot(walk.state().vx, walk.state().vz) < 0.01);
  assert.equal(walk.down('Tab', { alt: true }), false); assert.equal(walk.down('KeyW', { meta: true }), false);
  walk.exit(); assert.equal(walk.down('KeyW'), false); assert.equal(walk.frame(FRAME), null);
});

test('a world without feet has no walk, and Drive\'s button is there only when a world says it can be walked', () => {
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'home', f), 'utf8'), W = read('world/world.js'), L = read('drive/layer.js');
  assert.match(W, /this\.walk = \(\) => \{ if \(!theme\.feet\) return;/);
  assert.match(L, /data-k="walk"[^>]* hidden>/); assert.match(L, /\$\('walk'\)\.hidden = !walker/);
});
