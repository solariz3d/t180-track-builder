// hub-dam.test.js: node --test app/test/hub-dam.test.js. The dam as it is built (app/home/world/areas/dam/index.js): what its far version holds, and that it takes the near one's
// place and gives it back. Its shape and sizes on their own: hub-dam-shape.test.js.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), { openSolids } = require('./world-solids.test.js');
let THREE, near, far, swap, pickSide;
test.before(async () => { const W = await openSolids(), a = await W.area('dam'); ({ THREE } = W); ({ near, far, swap } = a.built); ({ pickSide } = await import('../home/world/areas/index.js')); });

const meshes = (root, re) => { const out = []; root.traverse((o) => { if (o.isMesh && re.test(o.name)) out.push(o); }); return out; };
// a set of meshes' own box, in the area's metres, whatever they hang in
const boxOf = (list) => list.reduce((b, m) => { m.geometry.computeBoundingBox(); return b.union(m.geometry.boundingBox); }, new THREE.Box3());
const trisOf = (list) => list.reduce((s, m) => s + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
// where two outlines part by more than `most` metres
const apart = (a, b, most) => ['min.x', 'max.x', 'max.y', 'min.z'].filter((k) => { const [e, c] = k.split('.'); return !(Math.abs(a[e][c] - b[e][c]) <= most); });
const NEAR = /^dam-(wall|crest|spillway|galleries|towers|hall)-/, FAR = /^dam-far-/;

test('from afar the wall, its crest and its towers reach as far as near to', () => { assert.deepEqual(apart(boxOf(meshes(near, NEAR)), boxOf(meshes(far, FAR)), 1), []); });
test('a far dam that has lost its towers is told by that measure', () => { const cut = boxOf(meshes(far, FAR)); cut.max.y -= 17; assert.deepEqual(apart(boxOf(meshes(near, NEAR)), cut, 1), ['max.y']); });
test('from afar it is one piece a material and under fifteen thousand triangles', () => { const l = meshes(far, FAR), t = trisOf(l); assert.ok(l.length >= 5 && l.length <= 7, `${l.length} pieces`); assert.ok(t > 9000 && t < 15000, `${t} triangles`); });
test('the far concrete and glass are the near ones, so the sun and the lamps change both alike', () => { const of = (root, re) => new Set(meshes(root, re).map((m) => m.material)), n = of(near, /^dam-/); for (const s of ['face', 'concrete', 'low', 'glass']) for (const m of of(far, new RegExp(`^dam-far-${s}$`))) assert.ok(n.has(m), `${s} is a material of its own`); });
test('coming in it turns near, going out it turns far, and on the line it stays as it was', () => { let side = 'far'; const seen = [swap * 1.5, swap * 1.02, swap * 0.9, swap * 1.02, swap * 1.5].map((d) => (side = pickSide(d, swap, side))); assert.deepEqual(seen, ['far', 'far', 'near', 'near', 'far']); });

// the card has the picture before the tape has written it down: what is let go of then must not be what goes to the disk
test('the picture on the face is read back whole at the next opening, though the page let it go', async () => {
  const W = await openSolids(), { openTapes } = await import('../home/world/kept/tape.js'), disk = new Map();
  const ask = () => { const open = new Map(), port = { terminate() {}, postMessage(q, move = []) { const d = structuredClone(q, { transfer: move }); if (d.files) return; let a = { ok: true };
    if (d.open) a = { key: 'a', parts: disk.get(d.open) || null }; else if (d.write) open.set(d.write, []); else if (d.part) open.get(d.part).push(d.q); else if (d.done) disk.set(d.done, open.get(d.done)); else if (d.drop) disk.delete(d.drop);
    setImmediate(() => port.onmessage({ data: { id: d.id, ...a } })); } }; return port; };
  const seen = [], send = async (pics) => { for (const t of pics.filter(Boolean)) { if (t.image.width === 4096) seen.push(t.image.data.slice()); t.image.data = new Uint8Array(0); } };
  const open = async () => { const tapes = openTapes({ ask: ask() }); await W.build('dam', 14, { ctx: { tapes }, kit: { send } }); }, written = async () => { for (let i = 0; i < 500 && !disk.has('dam'); i++) await new Promise((r) => setTimeout(r, 10)); assert.ok(disk.has('dam'), 'it is written down'); };
  await open(); await written(); await open(); assert.equal(seen.length, 2); assert.ok(seen[0].length > 1e6); assert.ok(Buffer.from(seen[0]).equals(Buffer.from(seen[1])), 'the same picture');
});
