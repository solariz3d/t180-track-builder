// world-rest.test.js: node --test app/test/world-rest.test.js. The large groups that hold no mover (app/home/world/rest.js): left alone by the walk of places, what is added to them
// later stands right, and one that turns out to move is found, put right, told of and given back.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
let THREE, S, R;
test.before(async () => { THREE = await import('../vendor/three/build/three.core.js'); S = await import('../home/world/still.js'); R = await import('../home/world/rest.js'); });

const at = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]].map((x) => +x.toFixed(6)); };
const box = (x) => { const m = new THREE.Mesh(); m.position.x = x; return m; };
// a scene with the desert's group, and in it a land of n tiles and a car beside it
const world = (n = 5) => { const scene = new THREE.Scene(), desert = new THREE.Group(), land = new THREE.Group(), car = box(1); desert.name = 'desert'; land.name = 'land'; for (let k = 0; k < n; k++) land.add(box(k)); desert.add(land); scene.add(desert, car); return { scene, desert, land, car }; };
const made = (scene, said = []) => R.createRest({ scene, names: ['land', 'farms'], say: (t) => said.push(t) });
const frames = (rest, scene, n) => { for (let k = 0; k < n; k++) { rest.step(); scene.updateMatrixWorld(); } };

test('nothing is left alone before the load is whole, and after it the named group is, and no other', () => {
  const { scene, land, desert, car } = world(), rest = made(scene); frames(rest, scene, 3); assert.ok(!S.frozen(land));
  rest.begin(); frames(rest, scene, 1); assert.ok(S.frozen(land)); assert.ok(!S.frozen(desert) && !S.frozen(car)); assert.deepEqual(at(land.children[3]), [3, 0, 0]);
  car.position.y = 2; frames(rest, scene, 1); assert.deepEqual(at(car), [1, 2, 0]);
});

test('a group that comes in later is found and left alone too', () => {
  const { scene, desert } = world(), rest = made(scene); rest.begin(); frames(rest, scene, 5);
  const farms = new THREE.Group(); farms.name = 'farms'; farms.position.z = 7; farms.add(box(2)); desert.add(farms); frames(rest, scene, R.LOOK + 1);
  assert.ok(S.frozen(farms)); assert.deepEqual(at(farms.children[0]), [2, 0, 7]);
});

test('a tile added to a group at rest stands right in the frame it is first drawn', () => {
  const { scene, land } = world(), rest = made(scene); rest.begin(); frames(rest, scene, 2);
  const late = box(9); land.add(late); frames(rest, scene, 1); assert.deepEqual(at(late), [9, 0, 0]);
});

test('a thing deep in a group at rest that moves is found, put right, told of once, and its group goes back to the walk', () => {
  const said = [], { scene, land } = world(200), rest = made(scene, said), deep = box(4); land.children[150].add(deep); rest.begin(); frames(rest, scene, 2);
  deep.position.y = 3; frames(rest, scene, Math.ceil(202 / R.EACH) + 2); assert.deepEqual(at(deep), [154, 3, 0]); assert.equal(said.length, 1); assert.match(said[0], /land/); assert.ok(!S.frozen(land));
  deep.position.y = 5; frames(rest, scene, 1); assert.deepEqual(at(deep), [154, 5, 0]); frames(rest, scene, R.LOOK + 2); assert.ok(!S.frozen(land), 'it is not taken again'); assert.equal(said.length, 1);
});

test('things that only turn or grow are found as well, and a place set by its matrix alone is taken as it is', () => {
  for (const move of [(o) => { o.rotation.y = 0.4; }, (o) => { o.scale.z = 2; }]) { const said = [], { scene, land } = world(), rest = made(scene, said); rest.begin(); frames(rest, scene, 2); move(land.children[2]); frames(rest, scene, 3); assert.equal(said.length, 1); }
  const said = [], { scene, land } = world(), fixed = box(0); fixed.matrixAutoUpdate = false; fixed.matrix.makeTranslation(6, 6, 6); land.add(fixed); const rest = made(scene, said); rest.begin(); frames(rest, scene, 6); assert.deepEqual(at(fixed), [6, 6, 6]); assert.equal(said.length, 0);
});

test('a group taken out of the world is let go, and the switch gives all back and takes it again', () => {
  const { scene, desert, land } = world(), rest = made(scene); rest.begin(); frames(rest, scene, 2);
  rest.on(false); assert.ok(!S.frozen(land)); frames(rest, scene, R.LOOK + 1); assert.ok(!S.frozen(land)); rest.on(true); frames(rest, scene, 1); assert.ok(S.frozen(land));
  desert.remove(land); assert.doesNotThrow(() => frames(rest, scene, 3)); assert.deepEqual(rest.state().at, []);
});
