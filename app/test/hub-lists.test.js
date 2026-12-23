// app/test/hub-lists.test.js: THE LISTS THAT ARE FILLED AGAIN AS THE EYE MOVES (the desert's near plants, the mirror field, the tracker rows) go to the graphics card when
// they have changed and at no other time. three sends a list when its version has gone up, and one marked DynamicDrawUsage every frame whatever it holds.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
let W, THREE;
test.before(async () => { W = await openSolids(); ({ THREE } = W); });

// every list drawn once an instance, under the name of a mesh that wears it
const listsOf = (root) => { const m = new Map(); root.traverse((o) => { if (!o.isMesh) return; if (o.isInstancedMesh) m.set(o.instanceMatrix, `${o.name}.matrix`); for (const [k, a] of Object.entries(o.geometry.attributes)) { if (a.isInstancedBufferAttribute) m.set(a, `${o.name}.${k}`); else if (a.isInterleavedBufferAttribute && a.data.isInstancedInterleavedBuffer) m.set(a.data, `${o.name}.${k}`); } }); return m; };
const look = (root) => new Map([...listsOf(root)].map(([a, name]) => [a, { name, version: a.version, held: a.array.slice() }]));
const goes = (a, was) => a.usage === THREE.DynamicDrawUsage || a.version > was.version, changed = (a, was) => a.array.some((v, i) => v !== was.held[i]);
const eyeAt = (x, y, z, to = [x + 100, y, z]) => { const c = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 20000); c.position.set(x, y, z); c.lookAt(...to); c.updateMatrixWorld(true); return c; };

// each thing: its group, a place to stand, one a flight's step further, and how it is told where the eye is
const things = {
  'the desert\'s near plants': async () => { const { group } = (await W.wild()).built, first = group.getObjectByName('wild-near-creosote'); return { group, from: [-95, 8, 99], to: [-95, 8, 59], see: (c) => first.onBeforeRender(null, null, c) }; },
  'the mirror field': async () => { const a = await W.area('solartower'), [x, y, z] = a.mid; return { group: a.built.group, from: [x + 200, y + 14, z], to: [x + 230, y + 14, z], see: (c) => a.built.tick(0.016, { camera: c }) }; },
  'the tracker rows': async () => { const a = await W.area('solarfarm'), [x, y, z] = a.mid; return { group: a.built.group, from: [x, y + 9, z], to: [x + 30, y + 9, z], see: (c) => { for (let i = 0; i < 7; i++) a.built.tick(0.016, { camera: c }); } }; },
};
for (const [name, open] of Object.entries(things)) {
  test(`${name}: while the eye stands still nothing is sent that did not change`, async () => { const t = await open(), c = eyeAt(...t.from); t.see(c); const was = look(t.group); t.see(c); assert.deepEqual([...was].filter(([a, w]) => goes(a, w) && !changed(a, w)).map(([, w]) => w.name), []); });
  test(`${name}: every list that a step of the eye changes is sent`, async () => { const t = await open(); t.see(eyeAt(...t.from)); const was = look(t.group); t.see(eyeAt(...t.to)); const moved = [...was].filter(([a, w]) => changed(a, w)); assert.ok(moved.length > 2, `only ${moved.length} lists changed: the step shows nothing`); assert.deepEqual(moved.filter(([a, w]) => !goes(a, w)).map(([, w]) => w.name), []); });
}
test('the mirror field: when the sun moves, every list it turns is sent', async () => { const a = await W.area('solartower'), was = look(a.built.group); a.built.setSun({ dir: new THREE.Vector3(-0.6, 0.5, 0.2).normalize(), el: 30, night: 0 }); const moved = [...was].filter(([l, w]) => changed(l, w)); assert.ok(moved.length >= 2); assert.deepEqual(moved.filter(([l, w]) => !goes(l, w)).map(([, w]) => w.name), []); });
