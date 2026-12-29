'use strict';
// app/home/paint/job.js and laid.js: graphics that lie on the car as layers of their own: put, merged, taken apart, put in order, kept and opened again. The car is a box made here; what lays a graphic
// is a stand-in that puts one rectangle for each on the box, for the job keeps what it is given and lays nothing. node --test app/test/home-paint-stickers.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const { createJob } = require('../home/paint/job.js'), layersFile = require('../../src/layers/index.js');

const face = (name, a, b, c, d, n) => ({ name, path: name, material: 0, visible: true, transparent: false, castShadows: true, renderable: true, positions: Float32Array.from([...a, ...b, ...c, ...d]), normals: Float32Array.from([...n, ...n, ...n, ...n]), uvs: new Float32Array(8).fill(0.5), indices: Uint16Array.from([0, 1, 2, 0, 2, 3]) });
/** a box 3 m wide, 1.2 high and 4 long; no layout, as some cars are */
const car = () => ({ dummies: [{ path: '/x/WHEEL_LF', m: [] }], textures: [], materials: [{ name: 'paint', shader: 'ksPerPixel', alphaBlend: 0, props: [], samplers: [] }], meshes: [
  face('left', [-1.5, 0, -2], [-1.5, 0, 2], [-1.5, 1.2, 2], [-1.5, 1.2, -2], [-1, 0, 0]), face('right', [1.5, 0, 2], [1.5, 0, -2], [1.5, 1.2, -2], [1.5, 1.2, 2], [1, 0, 0]), face('top', [-1.5, 1.2, -2], [-1.5, 1.2, 2], [1.5, 1.2, 2], [1.5, 1.2, -2], [0, 1, 0])] });
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** the stand-in for the laying: corners of each single design, on the plane it lies on */
function layOn(design, lie) {
  const parts = [], pictures = {}, r = cross(lie.up, lie.n);
  const go = (d, path, place) => {
    if (d.kind === 'group') { d.layers.forEach((l, i) => go(l.design, [...path, i], ([x, y]) => { const [a, b] = turned([x * l.sx * (l.mirror ? -1 : 1), y * l.sy], l.turn); return place([a + l.x, b + l.y]); })); return; }
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => place([i * d.w / 2, j * d.h / 2])), pos = c.flatMap(([x, y]) => [0, 1, 2].map((k) => lie.at[k] + r[k] * x + lie.up[k] * y + 0.002 * lie.n[k])), pic = d.src ? `p${path.join('_')}` : null; if (pic) pictures[pic] = { width: 2, height: 2, rgba: new Uint8Array(16).map((_, i) => i * 7 + path.length) };
    parts.push({ layer: path, level: parts.length, finish: d.finish, colour: pic ? null : d.colour, picture: pic, positions: Float32Array.from(pos), normals: Float32Array.from([...lie.n, ...lie.n, ...lie.n, ...lie.n]), uvs: Float32Array.from([0, 1, 1, 1, 1, 0, 0, 0]), indices: Uint16Array.from([0, 1, 2, 0, 2, 3]) });
  };
  go(design, [], ([x, y]) => turned([x * lie.sx, y * lie.sy], lie.turn)); return { parts, pictures, off: 0, worst: 0, twice: 0 };
}
const LEFT = { at: [-1.5, 0.6, 0], n: [-1, 0, 0], up: [0, 1, 0], turn: 0, sx: 1, sy: 1, mirror: false, edge: 'over', way: 'laid', eye: null }, TOP = { ...LEFT, at: [0, 1.2, 0], n: [0, 1, 0], up: [0, 0, 1] };
const star = (more) => ({ kind: 'shape', name: 'Star', design: 'star', text: '', colour: '#ff0000', src: null, w: 0.4, h: 0.4, finish: null, ...more }), photo = (more) => star({ kind: 'picture', name: 'Photo', design: '', colour: null, src: `data:image/png;base64,${'A'.repeat(2e6)}`, ...more });
const opened = (layers) => { const J = createJob(), r = J.open({ read: car(), layers }); return { J, r }; }, put = (J, design = star(), lie = LEFT, more) => J.put({ design, lie: { ...lie, ...more }, laid: layOn(design, { ...lie, ...more }) });
const near = (a, b, by = 1e-4) => { assert.equal(a.length, b.length); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${i}: ${v} and ${b[i]}`)); };
/** the card's side: what the answers add up to */
const card = () => { const has = new Map(); return { has, take(r) { for (const s of r.stickers) if (s.gone) has.delete(s.id); else has.set(s.id, s); return r; }, ids: () => [...has.values()].sort((a, b) => a.order - b.order).map((s) => s.id), plain: () => [...has.values()].sort((a, b) => a.order - b.order).map(({ id: _i, order: _o, ...s }) => s) }; };

test('a graphic can lie on a car that has no layout, and is told once to the card', () => {
  const { J } = opened(), r = put(J); assert.deepEqual(r.stickers.map((s) => s.id), [r.id]); assert.equal(r.state.layers[0].kind, 'sticker'); assert.deepEqual(J.base('#00ff00').stickers, []);
});
test('one graphic more or less, or one put elsewhere in the order, sends no other again', () => {
  const { J } = opened(), C = card(), id = [0, 1, 2, 3].map((i) => C.take(put(J, star(), LEFT, { at: [-1.5, 0.6, i / 4] })).id); assert.deepEqual(C.ids(), id);
  let r = C.take(J.order(id[3], id[0])); assert.deepEqual(r.stickers.map((s) => s.id), [id[3]]); assert.deepEqual(C.ids(), [id[0], id[3], id[1], id[2]]);
  r = C.take(J.remove(id[0])); assert.deepEqual(r.stickers, [{ id: id[0], gone: true }]); r = C.take(J.undo()); assert.equal(r.stickers.length, 1); assert.deepEqual(C.ids(), [id[0], id[3], id[1], id[2]]); C.take(J.order(id[2], null)); assert.equal(C.ids()[0], id[2]);
});
test('a finish or a colour changes the graphic and leaves its triangles; a photograph keeps its points', () => {
  const { J } = opened(), a = put(J), b = put(J, photo()), r = J.change([a.id, b.id], { finish: 'chrome', colour: '#0000ff' }); const [p, q] = r.stickers;
  assert.deepEqual([p.parts[0].finish, p.parts[0].colour], ['chrome', '#0000ff']); assert.deepEqual([q.parts[0].finish, q.parts[0].colour, q.parts[0].picture !== null], ['chrome', null, true]); assert.deepEqual(p.parts[0].positions, a.stickers[0].parts[0].positions);
});
test('merging changes nothing on the car, is one step, and taking apart gives each back', () => {
  const { J } = opened(), a = put(J, star({ finish: 'matte' }), LEFT, { at: [-1.5, 0.6, -0.3], turn: 0.5 }), b = put(J, star({ finish: 'gloss' }), LEFT, { at: [-1.5, 0.7, 0.4] }), before = J.state().layers, m = J.merge([a.id, b.id], 'Two');
  assert.deepEqual(m.stickers, []); assert.equal(m.state.layers.length, 1); assert.deepEqual([m.state.layers[0].kind, m.state.layers[0].name, m.state.layers[0].keep.ok], ['group', 'Two', true]);
  const back = J.apart(m.id); assert.deepEqual(back.stickers, []); assert.deepEqual(back.state.layers, before); J.undo(); J.undo(); assert.deepEqual(J.state().layers, before);
});
test('the flat design of merged graphics, laid where they lie, is what they were', () => {
  const { J } = opened(), a = put(J, star(), LEFT, { at: [-1.5, 0.5, -0.3], turn: 0.5, sx: 1.5 }), b = put(J, star({ w: 0.2 }), LEFT, { at: [-1.5, 0.7, 0.4], turn: -1, sx: -1, sy: 2 }), g = J.merge([a.id, b.id]).state.layers[0];
  const again = layOn(g.design, g.lie).parts; near(again[0].positions, a.stickers[0].parts[0].positions); near(again[1].positions, b.stickers[0].parts[0].positions);
});
test('a merged graphic moved, turned, stretched and flipped as one comes apart into just what was seen, each with its own place', () => {
  const { J } = opened(), C = card(), a = C.take(put(J, star(), LEFT, { at: [-1.5, 0.5, -0.3], turn: 0.5 })), b = C.take(put(J, star({ w: 0.2 }), LEFT, { at: [-1.5, 0.7, 0.4] })), m = J.merge([a.id, b.id]), g = m.state.layers[0], lie = { ...g.lie, at: [-1.5, 0.6, 0.2], turn: 0.3, sx: -1.2, sy: 1.2 };
  C.take(J.change(m.id, { lie, laid: layOn(g.design, lie) })); const seen = C.plain(), r = C.take(J.apart(m.id)); assert.deepEqual(C.plain(), seen);
  for (const l of r.state.layers) near(layOn(l.design, l.lie).parts[0].positions, C.has.get(l.id).parts[0].positions, 2e-3);
});
test('graphics on sides that face different ways merge, have no place of their own, and say why they cannot be kept', () => {
  const { J } = opened(), a = put(J), b = put(J, star(), TOP), g = J.merge([a.id, b.id]).state.layers[0]; assert.equal(g.lie, null); assert.equal(g.keep.ok, false); assert.match(g.keep.why, /face different ways/); assert.throws(() => J.flat(g.id), /face different ways/); assert.throws(() => J.change(g.id, { lie: LEFT, laid: layOn(star(), LEFT) }), /face different ways/);
  assert.equal(J.apart(g.id).state.layers.length, 2);
});
test('flattened it is one picture, and one step back brings the merged one again', () => {
  const { J } = opened(), C = card(), a = C.take(put(J)), b = C.take(put(J, star(), LEFT, { at: [-1.5, 0.7, 0.4] })), m = J.merge([a.id, b.id]), g = m.state.layers[0], d = photo({ w: g.design.w, h: g.design.h, src: 'data:image/png;base64,AAAA' }); const r = C.take(J.flatten(g.id, { design: d, laid: layOn(d, g.lie) }));
  assert.equal(r.state.layers.length, 1); assert.equal(r.state.layers[0].kind, 'sticker'); assert.deepEqual(C.ids(), [r.id]); C.take(J.undo()); assert.deepEqual(C.ids(), [a.id, b.id]);
});
test('a design from the library, merged ones in it too, comes onto another car as the layers it is made of', () => {
  const { J } = opened(), a = put(J, photo(), LEFT, { at: [-1.5, 0.5, -0.3] }), b = put(J, star({ finish: 'chrome' }), LEFT, { at: [-1.5, 0.7, 0.4] }), one = J.merge([a.id, b.id], 'Pair'), c = put(J, star(), LEFT, { at: [-1.5, 0.3, 0.2] }), all = J.merge([one.id, c.id], 'Badge'), d = J.flat(all.id);
  assert.doesNotMatch(JSON.stringify({ ...d, layers: 0 }), /"(at|n|up|lie|eye)"/); const K = opened().J, C = card(), r = C.take(put(K, JSON.parse(JSON.stringify(d)), TOP)); assert.equal(C.has.size, 3); assert.deepEqual([r.state.layers.length, r.state.layers[0].name, r.state.layers[0].layers.length], [1, 'Badge', 2]);
  assert.deepEqual(K.flat(r.id), d); assert.equal(C.plain().filter((s) => s.parts[0].finish === 'chrome').length, 1);
});
test('kept and opened again, each graphic is to the number what it was, with its merges, and nothing is left to save', () => {
  const { J } = opened(), C = card(), a = C.take(put(J, photo())), b = C.take(put(J, star({ finish: 'pearl' }), LEFT, { at: [-1.5, 0.7, 0.4] })); C.take(put(J, star(), TOP)); C.take(J.merge([a.id, b.id], 'Two')); J.base('#123456'); const bytes = J.pack().layers;
  const K = card(), { J: Q, r } = opened(bytes); K.take(r); assert.deepEqual(K.plain(), C.plain()); assert.deepEqual(r.state.layers, J.state().layers); assert.equal(r.state.dirty, false); assert.deepEqual(Q.pack().layers, bytes);
});
test('a job with graphics is refused by a hub from before, one without is still of its version', () => {
  const { J } = opened(), v = () => { const b = J.pack().layers; return new DataView(b.buffer, b.byteOffset).getUint32(8, true); }; assert.equal(v(), 201); put(J); assert.equal(v(), 302); assert.throws(() => layersFile.open(J.pack().layers), /newer version \(302/);
});
test('a slider drawn is one step, and what is in the hand is off the card and no step', () => {
  const { J } = opened(), a = put(J), lie = (z) => ({ ...LEFT, at: [-1.5, 0.6, z] }); for (const z of [0.1, 0.2, 0.3]) J.change(a.id, { lie: lie(z), laid: layOn(star(), lie(z)) }, 'drag'); assert.deepEqual(J.lift(a.id).stickers, [{ id: a.id, gone: true }]); const r = J.undo(); assert.deepEqual(r.state.layers[0].lie.at, [-1.5, 0.6, 0]); assert.equal(r.stickers.length, 1);
});
test('saved while a graphic is in the hand, it is in the skin; a hidden one is not, and stays in the kept job', () => {
  const { J } = opened(), a = put(J), b = put(J, star(), TOP); J.lift(a.id); assert.equal(J.pack().stickers.length, 2); J.lift(null); J.change(b.id, { shown: false }); const p = J.pack(); assert.equal(p.stickers.length, 1);
  assert.equal(opened(p.layers).r.state.layers.length, 2); const none = createJob(); none.open({ read: { ...car(), dummies: [] } }); put(none); assert.throws(() => none.pack(), /no left front wheel/);
});
test('what is not whole is refused in words and leaves everything as it was', () => {
  const { J } = opened(); put(J); const was = J.state(), laid = layOn(star(), LEFT), bad = [[{ design: star({ w: 0 }) }, /size in metres/], [{ design: star({ finish: 'wet' }) }, /no finish/], [{ lie: { ...LEFT, at: [0, NaN, 0] } }, /place/], [{ laid: { parts: [{ ...laid.parts[0], indices: Uint16Array.from([0, 1, 9]) }] } }, /point it has not got/], [{ laid: { parts: [{ ...laid.parts[0], picture: 'x' }] } }, /picture it has not got/], [{ laid: { parts: [{ ...laid.parts[0], positions: laid.parts[0].positions.map(() => NaN) }] } }, /not all numbers/], [{ design: photo({ src: 'https://x.example/a.png' }) }, /no picture in it/]];
  for (const [more, why] of bad) assert.throws(() => J.put({ design: star(), lie: LEFT, laid, ...more }), why); assert.deepEqual(J.state(), was); assert.equal(put(J, star(), LEFT).state.layers.length, 2); assert.equal(J.put({ design: star(), lie: LEFT, laid: { parts: [] } }).area, 0); assert.equal(J.state().layers.length, 2);
});
