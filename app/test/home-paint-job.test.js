'use strict';
// app/home/paint/job.js: what the Paint mode does with a car, off the page. The car is a box made here: its two long sides on one picture, its front on a second,
// a wheel cover whose picture runs from dark to light. node --test app/test/home-paint-job.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const { createJob, tinted, fullOf } = require('../home/paint/job.js'), { encodePng } = require('../../src/texture/png.js'), { deflateRaw } = require('../../src/texture/deflate.js');
const { sameBytes } = require('../../test/same.js');
const { createHomeController } = require('../home/controller.js');

const zlibOf = (raw) => { const b = deflateRaw(raw), o = new Uint8Array(b.length + 6); let s = 1, t = 0; for (const v of raw) { s = (s + v) % 65521; t = (t + s) % 65521; } o.set([0x78, 1]); o.set(b, 2); new DataView(o.buffer).setUint32(o.length - 4, ((t << 16) | s) >>> 0); return o; };
const png = (w, h, f) => { const rgba = new Uint8Array(4 * w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) rgba.set(f(x, y), 4 * (y * w + x)); return encodePng({ width: w, height: h, rgba }, zlibOf); };
const S = 512, OWN = [90, 100, 110, 77], RED = '#ff0000', MASK = 77;
const quad = (a, b, c, d, n, [u0, v0, u1, v1]) => ({ positions: Float32Array.from([...a, ...b, ...c, ...d]), normals: Float32Array.from([...n, ...n, ...n, ...n]), uvs: Float32Array.from([u0, v1, u1, v1, u1, v0, u0, v0]), indices: Uint16Array.from([0, 1, 2, 0, 2, 3]) });
const LEFT = [0.02, 0.02, 0.48, 0.2];
/** no layout: every corner on one point */
function car({ layout = true } = {}) {
  const at = (r) => (layout ? r : [0.5, 0.5, 0.5, 0.5]), props = [{ name: 'useDetail', a: [0] }, { name: 'detailUVMultiplier', a: [1] }], mat = (name, shader, texture) => ({ name, shader, alphaBlend: 0, props, samplers: [{ name: 'txDiffuse', texture }] }), mesh = (name, material, q) => ({ name, material, visible: true, transparent: false, ...q });
  return { dummies: [], textures: [{ name: 'One.dds', bytes: png(S, S, () => OWN) }, { name: 'two.dds', bytes: png(S, S, () => [10, 20, 30, 255]) }, { name: 'cover.dds', bytes: png(16, 16, (x) => [x * 10, x * 10, x * 10, 9]) }],
    materials: [mat('paint_a', 'ksPerPixelMultiMap', 'One.dds'), mat('paint_b', 'ksPerPixelMultiMap', 'two.dds'), mat('wheel', 'ksPerPixel', 'cover.dds'), mat('wheel_2', 'ksPerPixel', 'cover.dds')],
    meshes: [mesh('left', 0, quad([-1.5, 0, -2], [-1.5, 0, 2], [-1.5, 1.2, 2], [-1.5, 1.2, -2], [-1, 0, 0], at(LEFT))), mesh('right', 0, quad([1.5, 0, 2], [1.5, 0, -2], [1.5, 1.2, -2], [1.5, 1.2, 2], [1, 0, 0], at([0.52, 0.02, 0.98, 0.2]))),
      mesh('front', 1, quad([-1.5, 0, 2], [1.5, 0, 2], [1.5, 1.2, 2], [-1.5, 1.2, 2], [0, 0, 1], at([0.1, 0.1, 0.9, 0.42]))), mesh('cover', 2, quad([-1.6, 2, -2], [-1.6, 2, -1], [-1.6, 3, -1], [-1.6, 3, -2], [-1, 0, 0], [0, 0, 1, 1])), mesh('cover_2', 3, quad([-1.6, 2, 1], [-1.6, 2, 2], [-1.6, 3, 2], [-1.6, 3, 1], [-1, 0, 0], [0, 0, 1, 1]))] };
}
/** the keys of the looks that wear a picture */
const on = (r, picture) => r.parts.flatMap((p) => p.looks).filter((l) => l.picture.toLowerCase() === picture).map((l) => l.key);
const opened = (o, more) => { const J = createJob(), r = J.open({ read: car(o), ...more }); return { J, r }; };
const VIEW = { eye: [-6, 0.6, 0], right: [0, 0, 1], up: [0, 1, 0], forward: [1, 0, 0] }, plain = (c = [255, 0, 0, 255]) => ({ width: 32, height: 32, rgba: new Uint8Array(4 * 32 * 32).map((_, i) => c[i % 4]) });
const put = (J, more = {}) => J.put({ design: plain(), spec: { kind: 'shape', design: 'block', colour: RED }, view: VIEW, hit: J.hit(VIEW.eye, VIEW.forward), w: 1, h: 0.5, ...more });
// the middle of the left side in its picture, and a spot of that side the design does not reach
const dot = (x, y) => 4 * (Math.floor((LEFT[3] - y * (LEFT[3] - LEFT[1])) * S) * S + Math.floor((LEFT[0] + x * (LEFT[2] - LEFT[0])) * S)), HIT = dot(0.5, 0.5), BESIDE = dot(0.1, 0.5);
const picture = (J, name) => J.pack().pictures.find((p) => p.name === name), points = (p, i) => [...p.rgba.subarray(i, i + 4)];

test('a design put on the car is in the picture that is saved, and what it does not reach is as the maker painted it', () => {
  const { J } = opened(); put(J); const p = picture(J, 'One.dds'); assert.deepEqual(points(p, HIT), [255, 0, 0, MASK]); assert.deepEqual(points(p, BESIDE), OWN);
});
test("the picture's own alpha is the game's mask and comes through every colour", () => {
  const { J } = opened(); J.base('#00ff00'); put(J); const p = picture(J, 'One.dds'); for (let i = 3; i < p.rgba.length; i += 4) assert.equal(p.rgba[i], MASK);
});
test('the card gets the design in every smaller copy too, its colour times its alpha', () => {
  const { J } = opened(), r = put(J, { design: plain([200, 100, 0, 128]) }), whole = r.pieces.filter((p) => p.level === 0), x = (HIT / 4) % S, y = Math.floor(HIT / 4 / S), q = whole.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h);
  assert.deepEqual([...q.data.subarray(4 * ((y - q.y) * q.w + x - q.x), 4 * ((y - q.y) * q.w + x - q.x) + 4)], [100, 50, 0, 128]);
  assert.equal(new Set(r.pieces.map((p) => p.level)).size, 10);   // 512 down to 1
});
test('undo takes a design off the card as well, and what stands is then as it was opened: nothing to save', () => {
  const { J } = opened(); assert.equal(put(J).state.dirty, true); const r = J.undo(); assert.equal(r.state.dirty, false); assert.equal(r.state.layers.length, 0); assert.ok(r.pieces.length > 0); assert.ok(r.pieces.every((p) => p.data.every((v) => v === 0)));
  assert.equal(J.redo().state.layers.length, 1);
});
test('a layer lifted into the hand is out of the picture and no step back', () => {
  const { J } = opened(), { id } = put(J), r = J.lift(id); assert.ok(r.pieces.length > 0 && r.pieces.every((p) => p.data.every((v) => v === 0))); assert.equal(r.state.layers[0].visible, true);
  const back = J.lift(null); assert.ok(back.pieces.some((p) => p.data.some((v) => v))); assert.equal(J.undo().state.layers.length, 0);
});
test('a design moved is laid again as a whole: nothing of it stays where it was', () => {
  const { J } = opened(), { id } = put(J), l = J.state().layers[0], eye = [-6, 0.6, 1.4], hit = J.hit(eye, [1, 0, 0]), p = J.placed(l.data.placement, 'moved', { view: { ...VIEW, eye }, hit });
  J.put({ design: plain(), spec: { kind: 'shape' }, placement: p, id }); const q = picture(J, 'One.dds'); assert.deepEqual(points(q, HIT), OWN); assert.deepEqual(points(q, dot(0.85, 0.5)), [255, 0, 0, MASK]); assert.equal(J.state().layers.length, 1);
});
test('a design that meets no paint leaves nothing behind: no layer, nothing to undo', () => {
  const { J } = opened(), r = put(J, { hit: { ...J.hit(VIEW.eye, VIEW.forward), at: [-1.5, 6, 0] }, view: { ...VIEW, eye: [-6, 6, 0] } }); assert.equal(r.area, 0); assert.equal(r.id, null); assert.deepEqual(r.state.layers, []); assert.equal(r.state.undo, false);
});
test('a design on the front goes into the second picture and leaves the first alone', () => {
  const { J } = opened(), eye = [0, 0.6, 8], view = { eye, right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] }; put(J, { view, hit: J.hit(eye, view.forward) }); const p = J.pack(), two = picture(J, 'two.dds');
  assert.deepEqual(points(two, 4 * (Math.floor(0.26 * S) * S + S / 2)), [255, 0, 0, 255]); assert.deepEqual(points(two, 0), [10, 20, 30, 255]); const one = p.pictures.find((q) => q.name === 'One.dds'); if (one) for (let i = 0; i < one.rgba.length; i += 4) assert.equal(one.rgba[i], OWN[0]);
});
test('kept layers are refused when the body is laid out in another size now', () => {
  const a = opened().J; put(a); const other = car(); other.textures[0].bytes = png(1024, 1024, () => OWN); assert.throws(() => opened({}, { read: other, layers: a.pack().layers }), /another size/);
});
test('on the other side too is told truly: both sides from a flank, once for a word across the middle', () => {
  const { J } = opened(), { id } = put(J), l = J.state().layers[0], p = l.data.placement; assert.equal(J.put({ design: plain(), spec: { kind: 'text' }, placement: p, id, mirror: true, reads: true }).sides, 2);
  const eye = [0, 0.6, 8], view = { eye, right: [1, 0, 0], up: [0, 1, 0], forward: [0, 0, -1] }; assert.equal(put(J, { view, hit: J.hit(eye, view.forward), mirror: true, reads: true }).sides, 1);
});
test('a second stroke of the brush joins the first on one layer', () => {
  const { J } = opened(), a = put(J, { spec: { kind: 'brush' } }), hit = J.hit([-6, 0.6, 1.4], [1, 0, 0]); J.put({ design: plain([0, 0, 255, 255]), spec: { kind: 'brush' }, view: { ...VIEW, eye: [-6, 0.6, 1.4] }, hit, w: 0.5, h: 0.5, onto: a.id });
  const q = picture(J, 'One.dds'); assert.equal(J.state().layers.length, 1); assert.deepEqual(points(q, HIT), [255, 0, 0, MASK]); assert.deepEqual(points(q, dot(0.85, 0.5)), [0, 0, 255, MASK]);
});
test('where a stroke is clear the one under it stays', () => {
  const { J } = opened(), a = put(J, { spec: { kind: 'brush' } }), ring = { width: 32, height: 32, rgba: new Uint8Array(4 * 32 * 32).map((_, i) => ((i >> 2) % 32 > 7 && (i >> 2) % 32 < 24 ? [0, 0, 0, 0] : [0, 0, 255, 255])[i % 4]) }; put(J, { design: ring, spec: { kind: 'brush' }, onto: a.id });
  const q = picture(J, 'One.dds'); assert.deepEqual(points(q, HIT), [255, 0, 0, MASK]); assert.deepEqual(points(q, dot(0.6, 0.5)), [0, 0, 255, MASK]);
});
test('a click finds the design that is seen there, and none beside it', () => {
  const { J } = opened(), a = put(J), b = put(J, { w: 0.3, h: 0.3 }); assert.equal(J.pick(VIEW.eye, VIEW.forward), b.id); assert.equal(J.pick([-6, 0.6, 0.4], [1, 0, 0]), a.id); assert.equal(J.pick([-6, 0.6, 1.8], [1, 0, 0]), null);
});
test('both pictures of a body with two take the body colour, in one step back', () => {
  const { J } = opened(), r = J.base('#0000ff'); assert.equal(r.state.base, '#0000ff'); assert.deepEqual(points(picture(J, 'One.dds'), BESIDE).slice(0, 3), [0, 0, 255]); assert.deepEqual(points(picture(J, 'two.dds'), 0).slice(0, 3), [0, 0, 255]); assert.equal(J.undo().state.base, null);
});
test("a part's colour keeps the part's own light and dark, and all who wear one picture in one colour have it in the picture itself", () => {
  const { J, r } = opened(), cover = on(r, 'cover.dds'); assert.equal(cover.length, 2); assert.ok(r.parts.every((p) => !p.body || p.looks.every((l) => !cover.includes(l.key)))); J.part(cover, { colour: '#ff8000', finish: 'chrome' });
  const p = picture(J, 'cover.dds'), at = (x) => points(p, 4 * x); assert.deepEqual(at(0), [0, 0, 0, 9]); assert.deepEqual(at(15), [255, 128, 0, 9]); assert.ok(at(8)[0] > at(4)[0] && at(8)[0] < 255); assert.deepEqual(J.pack().finish, { wheel: 'chrome', wheel_2: 'chrome' });
});
test('a finish alone changes no picture', () => { const { J, r } = opened(); J.part([...on(r, 'one.dds'), ...on(r, 'two.dds')], { finish: 'matte' }); const p = J.pack(); assert.equal(p.pictures.length, 0); assert.deepEqual(p.finish, { paint_a: 'matte', paint_b: 'matte' }); assert.equal(J.undo().state.dirty, false); });
test('an unknown finish is refused', () => { const { J, r } = opened(); assert.throws(() => J.part(on(r, 'cover.dds'), { finish: 'wet' }), /no finish wet/); assert.throws(() => J.part('no such part', { finish: 'matte' }), /has no part/); });

test('a kept paint job opens again to the same picture, with its layers, and the maker\'s paint under it', () => {
  const { J: one, r: r1 } = opened(); one.base('#00ff00'); put(one); one.part(on(r1, 'cover.dds'), { colour: '#ff8000' }); const was = one.pack(), baked = was.pictures.map((p) => ({ name: p.name, bytes: encodePng(p, zlibOf) }));
  const { J, r } = opened({}, { own: baked, layers: was.layers }), now = J.pack(); assert.equal(r.state.dirty, false); assert.deepEqual(r.state.layers.map((l) => l.name), ['Design']); assert.ok(r.state.layers[0].data.placement);
  for (const p of was.pictures) sameBytes(now.pictures.find((q) => q.name === p.name).rgba, p.rgba, p.name);
  J.base(null); J.remove(r.state.layers[0].id); J.part(on(r, 'cover.dds'), { colour: null }); const bare = J.pack().pictures; assert.deepEqual(bare.map((p) => p.name), ['One.dds', 'two.dds', 'cover.dds']); assert.deepEqual(points(bare[0], BESIDE), OWN); assert.equal(points(bare[2], 4 * 8)[0], 80);   // the coloured ones in the old skin's folder would come along otherwise const ground = r.base.find((b) => b.name === 'one.dds'); assert.deepEqual([...ground.rgba.subarray(BESIDE, BESIDE + 4)], OWN);
  const cover = r.base.find((b) => b.name === 'cover.dds'); assert.equal(cover.rgba[4 * 8], 80);   // the model's own again, not the orange one
});
test('kept layers of a car whose body is laid out otherwise now are refused, not laid somewhere', () => { const a = opened().J; put(a); assert.throws(() => opened({ layout: false }, { layers: a.pack().layers }).J.put({ design: plain(), spec: {}, view: VIEW, hit: {}, w: 1, h: 1 }), /no layout|has changed/); });
test('a car with no layout takes colour and finish and refuses a design', () => {
  const { J, r } = opened({ layout: false }); assert.equal(r.takes, false); assert.equal(J.hit(VIEW.eye, VIEW.forward).paint, false); assert.ok(r.parts.find((p) => p.body).looks.some((l) => l.picture === 'One.dds')); J.base('#ff0000'); assert.ok(J.pack().pictures.length >= 1); assert.throws(() => put(J), /no layout/);
});
test('a picture only the card can read is asked for by name, and the car opens once it is given', () => {
  const dds = new Uint8Array(148 + 16), v = new DataView(dds.buffer); dds.set([0x44, 0x44, 0x53, 0x20]); v.setUint32(4, 124, true); v.setUint32(12, 4, true); v.setUint32(16, 4, true); v.setUint32(80, 4, true); dds.set([0x44, 0x58, 0x31, 0x30], 84); v.setUint32(128, 98, true); v.setUint32(132, 3, true); v.setUint32(140, 1, true);
  const { J, r } = opened({}, { own: [{ name: 'ONE.dds', bytes: dds }] }); assert.deepEqual(r.need.map((n) => [n.name, n.width, n.height, n.blocks.length]), [['One.dds', 4, 4, 16]]);
  const again = J.open({ decoded: [{ name: 'One.dds', width: S, height: S, rgba: new Uint8Array(4 * S * S).fill(50) }] }); assert.equal(again.takes, true);
});
test('a dark part takes a light colour whole at its brightest', () => { const p = { width: 4, height: 1, rgba: new Uint8Array([20, 20, 20, 1, 20, 20, 20, 1, 20, 20, 20, 1, 10, 10, 10, 1]) }, full = fullOf(p); assert.equal(full, 20); assert.deepEqual([...tinted(p, '#ffffff', full).rgba], [255, 255, 255, 1, 255, 255, 255, 1, 255, 255, 255, 1, 128, 128, 128, 1]); });

test('a saved skin joins its car\'s one list once, and is not chosen by that', async () => {
  const home = createHomeController({ invoke: async (cmd) => (cmd === 'home_scan' ? { ac_root: 'C:\\ac', cars: [{ id: 't180_a', skins: ['x'] }, { id: 't180_a_active', skins: ['y'] }, { id: 'p', proto: true, skins: ['z'] }], tracks: [] } : {}) }); await home.scan();
  for (const id of ['t180_a', 't180_a_active', 'p']) { home.addSkin(id, { id: 'my_skin_1', name: 'My skin 1' }); home.addSkin(id, { id: 'my_skin_1', name: 'My skin 1' }); }
  assert.deepEqual(home.findCar('t180_a').skins.map((s) => s.name), ['x', 'My skin 1']); assert.deepEqual(home.findCar('t180_a_active').skins.map((s) => s.id), ['y', 'my_skin_1']); assert.deepEqual(home.state.protos[0].skins.map((s) => s.id), ['z', 'my_skin_1']); assert.equal(home.state.choice.skin, 'x');
});

// ---- one picture on several parts, and skins saved before a part had a colour of its own ----
/** the box again: its wheel covers' picture, and one material of theirs, are on the seat too */
function shared({ rgba = () => [60, 60, 60, 255] } = {}) {
  const c = car(), seat = { ...c.meshes[3], name: 'Seat.001', positions: c.meshes[3].positions.map((v, i) => (i % 3 ? v : v + 1)) }; c.textures[2].bytes = png(16, 16, rgba); c.meshes[3].name = 'rim_LF'; c.meshes[4].name = 'rim_RF'; c.meshes.push(seat); return c;
}
const lookOf = (r, piece) => r.parts.flatMap((p) => p.looks).find((l) => l.pieces.includes(piece)), { withSections, readSections } = require('../../src/paint/skin/sections.js');
const inFile = (q, base = '') => readSections(withSections(base, q.sections));

test('a colour on one part of a shared picture names that part\'s pieces and no other, and leaves the picture alone', () => {
  const J = createJob(), r = J.open({ read: shared() }), seat = lookOf(r, 'Seat.001'); assert.notEqual(seat.key, lookOf(r, 'rim_LF').key); J.part(seat.key, { colour: '#ff8000', finish: 'chrome' });
  const q = J.pack(), [s, ...more] = inFile(q); assert.deepEqual(more, []); assert.deepEqual([s.pieces, s.finish], [['Seat.001'], 'chrome']); assert.ok(!q.pictures.some((p) => p.name === 'cover.dds')); assert.deepEqual(q.finish, {});
  const own = q.pictures.find((p) => p.name === s.picture); assert.deepEqual([own.width, own.height, ...points(own, 0)], [4, 4, 255, 128, 0, 255]);
});
test("a part's own light and dark, and its mask, go into its own small picture", () => {
  const J = createJob(), r = J.open({ read: shared({ rgba: (x) => [x * 10, x * 10, x * 10, 9] }) }); J.part(lookOf(r, 'Seat.001').key, { colour: '#ff8000' }); const q = J.pack(), p = q.pictures.find((z) => z.name === inFile(q)[0].picture);
  assert.deepEqual([p.width, points(p, 0), points(p, 4 * 15)], [16, [0, 0, 0, 9], [255, 128, 0, 9]]);
});
test('a skin with a part of its own opens again as it was, and a colour taken off is gone from the file', () => {
  const A = createJob(), r = A.open({ read: shared() }), key = lookOf(r, 'Seat.001').key; A.part(key, { colour: '#ff8000', finish: 'chrome' }); const was = A.pack(), ini = withSections('[X]\nA = 1\n', was.sections);
  const B = createJob(), s = B.open({ read: shared(), layers: was.layers }); assert.equal(s.state.dirty, false); assert.deepEqual(s.state.parts, { [key]: { colour: '#ff8000', finish: 'chrome' } }); assert.ok(!s.base.some((b) => b.name === 'cover.dds')); assert.deepEqual(B.pack().sections.put, was.sections.put);
  B.part(key, { colour: null, finish: null }); assert.equal(withSections(ini, B.pack().sections), '[X]\nA = 1\n');
});
test('from one colour for all who wear a picture to one for a single part: the picture goes back to its own', () => {
  const A = createJob(), r = A.open({ read: shared() }), all = on(r, 'cover.dds'); A.part(all, { colour: '#ff0000' }); const was = A.pack(); assert.deepEqual(was.sections.put, []); const red = was.pictures.find((p) => p.name === 'cover.dds'); assert.deepEqual(points(red, 0), [255, 0, 0, 255]);
  const B = createJob(); B.open({ read: shared(), own: [{ name: 'cover.dds', bytes: encodePng(red, zlibOf) }], layers: was.layers }); B.part(all.filter((k) => k !== lookOf(r, 'Seat.001').key), { colour: null });
  const q = B.pack(); assert.deepEqual(points(q.pictures.find((p) => p.name === 'cover.dds'), 0), [60, 60, 60, 255]); assert.deepEqual(inFile(q).map((s) => s.pieces), [['Seat.001']]);
});
test('a finish some of a material wears goes by pieces, and one the old file had by material leaves it', () => {
  const A = createJob(), r = A.open({ read: shared() }), of = r.parts.flatMap((p) => p.looks).filter((l) => l.material === 'wheel').map((l) => l.key); assert.equal(of.length, 2); A.part(of, { finish: 'chrome' }); const was = A.pack(); assert.deepEqual([was.finish, was.sections.put], [{ wheel: 'chrome' }, []]);
  const B = createJob(); B.open({ read: shared(), layers: was.layers }); B.part(lookOf(r, 'rim_LF').key, { finish: null }); const q = B.pack(); assert.deepEqual(q.finish, { wheel: null }); assert.deepEqual(inFile(q).map((s) => [s.pieces, s.finish]), [[['Seat.001'], 'chrome']]);
});
test('no piece is named twice: a colour on one of a material takes the finish of all of it along to the pieces', () => {
  const A = createJob(), r = A.open({ read: shared() }), of = r.parts.flatMap((p) => p.looks).filter((l) => l.material === 'wheel').map((l) => l.key); A.part(of, { finish: 'chrome' }); A.part(lookOf(r, 'Seat.001').key, { colour: '#ff8000' }); const q = A.pack();
  assert.deepEqual(q.finish, {}); assert.deepEqual(inFile(q).map((s) => [s.pieces.join(), !!s.picture, s.finish]).sort(), [['Seat.001', true, 'chrome'], ['rim_LF', false, 'chrome']]);
});
test("a look of the body keeps a colour of its own until the whole body is given one", () => {
  const { J, r } = opened(), two = on(r, 'two.dds')[0]; J.base('#0000ff'); J.part(two, { colour: '#00ff00' }); assert.deepEqual(points(picture(J, 'two.dds'), 0).slice(0, 3), [0, 255, 0]); assert.deepEqual(points(picture(J, 'One.dds'), BESIDE).slice(0, 3), [0, 0, 255]);
  J.base('#ffffff'); assert.deepEqual(points(picture(J, 'two.dds'), 0).slice(0, 3), [255, 255, 255]); assert.deepEqual(J.undo().state.parts, { [two]: { colour: '#00ff00' } });
});
test('the pointer says part, look and piece, on each of its triangles', () => {
  const J = createJob(), r = J.open({ read: shared() }), l = lookOf(r, 'rim_LF');
  for (const [y, z] of [[2.2, -1.2], [2.8, -1.8]]) { const h = J.hit([-6, y, z], [1, 0, 0]); assert.deepEqual([h.piece, h.look, h.part, h.thing], ['rim_LF', l.key, l.key.split('|')[0], l.thing]); assert.equal(J.hit([-6, y, z + 3], [1, 0, 0]).piece, 'rim_RF'); assert.equal(J.hit([-1, y, z], [1, 0, 0]).piece, 'Seat.001'); }
});

const layersFile = require('../../src/layers/index.js');
/** a job as the first Paint kept it: colours and finishes by picture */
function kept1(data) { const J = createJob(); J.open({ read: shared({ rgba: () => [60, 60, 60, 255] }) }); const d = layersFile.open(unversioned(J.pack().layers)); return layersFile.save(layersFile.createDoc({ ...d, data: { kind: 't180-paint', v: 1, base: null, parts: {}, flat: {}, ...data } })); }
function unversioned(b) { const o = b.slice(), v = new DataView(o.buffer); v.setUint32(8, 1, true); v.setUint32(o.length - 4, require('../../src/texture/png.js').crc32(o, 0, o.length - 4), true); return o; }
test('a job of the first Paint opens with its colour on every look that wore the picture, and is saved in the picture as before', () => {
  const J = createJob(), r = J.open({ read: shared(), layers: kept1({ base: '#0000ff', parts: { 'cover.dds': { colour: '#ff0000', finish: 'chrome' } }, flat: { 'cover.dds': [60, 60, 60, 255] } }) });
  assert.equal(r.state.dirty, false); assert.equal(r.state.base, '#0000ff'); assert.deepEqual(Object.keys(r.state.parts).sort(), on(r, 'cover.dds').sort()); const q = J.pack(); assert.deepEqual(q.sections.put, []); assert.deepEqual(points(q.pictures.find((p) => p.name === 'cover.dds'), 0), [255, 0, 0, 255]); assert.deepEqual(q.finish, { wheel: 'chrome', wheel_2: 'chrome' });
});
test('a body without a layout, saved in a colour by the first Paint, has its maker\'s paint again when the colour is taken off', () => {
  const d = layersFile.createDoc({ width: 1, height: 1, name: 'Paint', data: { kind: 't180-paint', v: 1, base: '#0000ff', parts: {}, flat: {} } }), blue = png(S, S, () => [0, 0, 255, 77]), { J } = opened({ layout: false }, { layers: layersFile.save(d), own: [{ name: 'One.dds', bytes: blue }, { name: 'two.dds', bytes: blue }] });
  assert.deepEqual(points(picture(J, 'One.dds'), 0), [0, 0, 255, 77]); J.base(null); assert.deepEqual(points(picture(J, 'One.dds'), 0), OWN);
});
test('a black part takes a colour now; one the first Paint coloured, and that stayed black, stays black', () => {
  const black = () => [0, 0, 0, 25], J = createJob(), r = J.open({ read: shared({ rgba: black }) }), l = lookOf(r, 'Seat.001'); assert.equal(l.whole, true); J.part(l.key, { colour: '#ff8000' }); const q = J.pack(); assert.deepEqual(points(q.pictures.find((p) => p.name === inFile(q)[0].picture), 0), [255, 128, 0, 25]);
  const K = createJob(), s = K.open({ read: shared({ rgba: black }), layers: kept1({ parts: { 'cover.dds': { colour: '#ff0000', finish: 'matte' } } }) }); assert.deepEqual(Object.values(s.state.parts), [{ finish: 'matte' }, { finish: 'matte' }, { finish: 'matte' }].slice(0, Object.keys(s.state.parts).length)); assert.ok(!K.pack().pictures.some((p) => p.name === 'cover.dds'));
});
test('a hub from before says itself that the kept job is from a newer version; one from a newer hub than this is refused in words', () => {
  const b = opened().J.pack().layers; assert.throws(() => layersFile.open(b), /newer version/); const n = b.slice(); new DataView(n.buffer).setUint32(8, 401, true); assert.throws(() => opened({}, { layers: n }), /newer T-180 HUB/);
  const cut = b.slice(); cut[40] ^= 1; assert.throws(() => opened({}, { layers: cut }), /broken/);
});
test('pieces told apart otherwise since it was saved: each keeps the colour it had', () => {
  const A = createJob(), r = A.open({ read: shared() }), key = lookOf(r, 'Seat.001').key; A.part(key, { colour: '#ff8000' }); const d = layersFile.open(unversioned(A.pack().layers)), old = 'trim|old name|cover.dds', { [key]: pieces, ...looks } = d.data.looks;
  const J = createJob(), s = J.open({ read: shared(), layers: layersFile.save(layersFile.createDoc({ ...d, data: { ...d.data, looks: { ...looks, [old]: pieces }, parts: { [old]: { colour: '#ff8000' } } } })) }); assert.deepEqual(s.state.parts, { [key]: { colour: '#ff8000' } });
});
