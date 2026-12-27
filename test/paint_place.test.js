'use strict';
// src/paint: a design comes out on the car where it was seen, and nowhere else. The car here is a box, 3 m wide (x), 1.2 m high, 4 m long (z), made for the test: every side an island of its
// own, the front in a second picture. Real cars are asked by a bench outside this repository, over the player's own files. node --test test/paint_place.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const P = require('../src/paint'), { shownPictures } = require('../app/home/world/kn5car.js');
const SIZE = 256, RED = [255, 0, 0, 255], GREEN = [0, 255, 0, 255], BLUE = [0, 0, 255, 255], BARE = [90, 90, 90];

const quad = (a, b, c, d, n, [u0, v0, u1, v1]) => ({ positions: Float32Array.from([...a, ...b, ...c, ...d]), normals: Float32Array.from([...n, ...n, ...n, ...n]), uvs: Float32Array.from([u0, v1, u1, v1, u1, v0, u0, v0]), indices: Uint16Array.from([0, 1, 2, 0, 2, 3]) });
// lower left, lower right, upper right, upper left as one looks at the side; the way it faces; its island: left, top, right, foot
const SIDES = {
  left: [[-1.5, 0, -2], [-1.5, 0, 2], [-1.5, 1.2, 2], [-1.5, 1.2, -2], [-1, 0, 0], [0.02, 0.02, 0.48, 0.2]],
  right: [[1.5, 0, 2], [1.5, 0, -2], [1.5, 1.2, -2], [1.5, 1.2, 2], [1, 0, 0], [0.52, 0.02, 0.98, 0.2]],
  top: [[-1.5, 1.2, 2], [1.5, 1.2, 2], [1.5, 1.2, -2], [-1.5, 1.2, -2], [0, 1, 0], [0.02, 0.3, 0.4, 0.8]],
  front: [[-1.5, 0, 2], [1.5, 0, 2], [1.5, 1.2, 2], [-1.5, 1.2, 2], [0, 0, 1], [0.1, 0.1, 0.9, 0.42]],
};
// both sides on one island: the right side wears the left's, back to front
const TWINS = { right: [0.48, 0.02, 0.02, 0.2] };
function boxCar({ slot = 'txDiffuse', shader = 'ksPerPixelMultiMap', more = [], uv = {}, without = [] } = {}) {
  const detail = slot === 'txDetail', props = [{ name: 'useDetail', a: [detail ? 1 : 0] }, { name: 'detailUVMultiplier', a: [1] }];
  const paint = (texture) => ({ name: texture, shader, alphaBlend: 0, props, samplers: [...(detail ? [{ name: 'txDiffuse', texture: 'shade.dds' }] : []), { name: slot, texture }] }), other = (name, alphaBlend) => ({ name, shader: 'ksPerPixel', alphaBlend, props: [], samplers: [{ name: 'txDiffuse', texture: name + '.dds' }] });
  const mesh = (name, material, q) => ({ name, material, visible: true, transparent: false, ...q });
  return { materials: [paint('one.dds'), paint('two.dds'), other('tin', 0), other('glass', 1)], meshes: [...Object.entries(SIDES).filter(([name]) => !without.includes(name)).map(([name, s]) => mesh(name, name === 'front' ? 1 : 0, quad(...s.slice(0, 5), uv[name] || s[5]))), ...more.map(([name, material, ...q]) => mesh(name, material, quad(...q)))] };
}
const setUp = (o) => { const L = P.layoutOf(boxCar(o), { shownPictures }); return { L, maps: L.pictures.map((q, k) => (q.takes ? P.mapOf(L, k, SIZE) : null)) }; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => a.map((v) => v / Math.hypot(...a));
function look(eye, at) { const forward = unit(at.map((v, k) => v - eye[k])), right = unit(cross(forward, Math.abs(forward[1]) > 0.99 ? [0, 0, -1] : [0, 1, 0])); return { eye, right, up: cross(right, forward), forward }; }
const halves = (a, b) => P.designOf({ width: 64, height: 32, rgba: new Uint8ClampedArray(64 * 32 * 4).map((_, i) => ((i >> 2) % 64 < 32 ? a : b)[i % 4]) }), plain = (c) => halves(c, c);
const point = ({ L }, view, o) => P.place(L, view, P.hitOf(L, view.eye, view.forward), o), lay = (car, ...rest) => P.lay(car.L, car.maps, ...rest);
function pictureOf({ L }, laid, name) { const k = L.pictures.findIndex((q) => q.name === name); return P.over(new Uint8ClampedArray(SIZE * SIZE * 4).fill(90), SIZE, SIZE, laid.patches.filter((q) => q.picture === k)); }
// what a spot of the car wears, x along the side and y up, 0..1: worked out here from the side's island, not by the module
function wears(car, laid, side, x, y, uv = SIDES[side][5]) { const [u0, v0, u1, v1] = uv, u = u0 + (u1 - u0) * x, v = v1 + (v0 - v1) * y, i = 4 * (Math.floor(v * SIZE) * SIZE + Math.floor(u * SIZE)); return [...pictureOf(car, laid, side === 'front' ? 'two.dds' : 'one.dds').slice(i, i + 3)]; }
const is = (car, laid, side, x, y, colour, uv) => assert.deepEqual(wears(car, laid, side, x, y, uv), colour.slice(0, 3), `${side} at ${x}, ${y}`);
const LEFT = look([-6, 0.6, 0], [-1.5, 0.6, 0]), ONE = { w: 1, h: 0.5 };

test('a design comes out at the spot of the car it was held before, the size it was asked for', () => {
  const car = setUp(), laid = lay(car, halves(RED, GREEN), point(car, LEFT, ONE));
  // the side is 4 m long and 1.2 m high: 1 x 0.5 m in its middle is 0.375..0.625 along and 0.29..0.71 up
  is(car, laid, 'left', 0.42, 0.5, RED); is(car, laid, 'left', 0.58, 0.5, GREEN);
  for (const [x, y] of [[0.33, 0.5], [0.67, 0.5], [0.5, 0.2], [0.5, 0.8]]) is(car, laid, 'left', x, y, BARE);
  assert.ok(Math.abs(laid.area - 0.5) < 0.05, `${laid.area} m2`); assert.equal(laid.twice, 0);
});
test('its upper edge is up on the car', () => {
  const car = setUp(), two = P.designOf({ width: 32, height: 32, rgba: new Uint8ClampedArray(32 * 32 * 4).map((_, i) => ((i >> 2) < 512 ? RED : GREEN)[i % 4]) }), laid = lay(car, two, point(car, LEFT, ONE)); is(car, laid, 'left', 0.5, 0.6, RED); is(car, laid, 'left', 0.5, 0.4, GREEN);
});
test('held before a side that runs away from the eye it covers what it covered on the screen', () => {
  // from (-4.5, 3) at 45 degrees onto the wall x = -1.5, 1.8 m wide where it is hit: the lines from the eye past its ends meet the wall at z = 1.05 and z = -1.61
  const car = setUp(), laid = lay(car, plain(RED), point(car, look([-4.5, 0.6, 3], [-1.5, 0.6, 0]), { w: 1.8, h: 0.5, reach: 3 })), at = (z) => (z + 2) / 4;
  is(car, laid, 'left', at(0.95), 0.5, RED); is(car, laid, 'left', at(1.16), 0.5, BARE); is(car, laid, 'left', at(-1.5), 0.5, RED); is(car, laid, 'left', at(-1.72), 0.5, BARE);
});
test('where both of a pair on one piece of the picture are seen, the one pointed at is right', () => {
  const half = [0.02, 0.3, 0.4, 0.8], y = 1.2, car = setUp({ without: ['top'], more: [['topright', 0, [0, y, 1], [1.5, y, 1], [1.5, y, -1], [0, y, -1], [0, 1, 0], half], ['topleft', 0, [-1.5, y, 1], [0, y, 1], [0, y, -1], [-1.5, y, -1], [0, 1, 0], [0.4, 0.3, 0.02, 0.8]]] });
  for (const [x, colour] of [[0.1, GREEN], [-0.1, RED]]) is(car, lay(car, halves(RED, GREEN), point(car, look([x, 6, 0], [x, y, 0]), { w: 1.6, h: 0.5 })), 'top', 0.2, 0.5, colour);
});
test('it never goes through to the far side', () => {
  const car = setUp(), all = pictureOf(car, lay(car, plain(RED), point(car, LEFT, { ...ONE, reach: 10 })), 'one.dds'); let n = 0;
  for (let y = 0; y < SIZE; y++) for (let x = SIZE / 2; x < SIZE; x++) if (all[4 * (y * SIZE + x)] !== 90) n++; assert.equal(n, 0);
});
test('what stands before the car keeps the design off what is behind it, and glass does so too', () => {
  for (const material of [2, 3]) {
    const board = ['board', material, [-1.8, 0, -0.1], [-1.8, 0, 0.6], [-1.8, 1.2, 0.6], [-1.8, 1.2, -0.1], [-1, 0, 0], [0, 0, 1, 1]], car = setUp({ more: [board] }), laid = lay(car, plain(RED), point(setUp(), LEFT, { w: 1.6, h: 0.5 }));
    is(car, laid, 'left', 0.55, 0.5, BARE); is(car, laid, 'left', 0.4, 0.5, RED);
  }
});
test('the reach is kept: a side seen beyond it stays bare', () => {
  const uv = [0.5, 0.82, 0.96, 0.98], fin = ['fin', 0, [-0.5, 1.2, -2], [-0.5, 1.2, 2], [-0.5, 2.4, 2], [-0.5, 2.4, -2], [-1, 0, 0], uv], car = setUp({ more: [fin] }), view = look([-6, 1.1, 0], [-1.5, 1.1, 0]);
  is(car, lay(car, plain(RED), point(car, view, { w: 1, h: 1, reach: 2 })), 'left', 0.5, 0.2, RED, uv); is(car, lay(car, plain(RED), point(car, view, { w: 1, h: 1, reach: 0.5 })), 'left', 0.5, 0.2, BARE, uv);
});
test('a side that is nearly edge on takes nothing', () => {
  const car = setUp(), laid = lay(car, plain(RED), point(car, look([-6, 1.3, 0], [-1.5, 1.1, 0]), { w: 1, h: 1, reach: 5 })); is(car, laid, 'top', 0.1, 0.5, BARE); is(car, laid, 'left', 0.5, 0.8, RED);
});
test('over an edge and from one picture to the next it goes on without a gap', () => {
  const car = setUp(), view = look([-6, 0.6, 6.5], [-1.5, 0.6, 2]), at = P.place(car.L, view, P.hitOf(car.L, view.eye, unit([4.5, 0, -4.6])), { w: 1.6, h: 0.5 }), laid = lay(car, plain(RED), at);
  assert.equal(new Set(laid.patches.map((p) => p.picture)).size, 2); is(car, laid, 'left', 0.995, 0.5, RED); is(car, laid, 'front', 0.005, 0.5, RED);
});
test('paint goes a little past an island and never into its neighbour', () => {
  // the right side's island begins two dots after the left side's ends
  const next = [0.4883, 0.02, 0.98, 0.2], car = setUp({ uv: { right: next } }), all = pictureOf(car, lay(car, plain(RED), point(car, look([-6, 0.6, 1.8], [-1.5, 0.6, 1.8]), { w: 1.6, h: 0.5 })), 'one.dds'), row = Math.round(0.11 * SIZE), red = (x) => all[4 * (row * SIZE + x)] === 255;
  const last = Math.floor(0.48 * SIZE - 0.5), first = Math.ceil(0.4883 * SIZE - 0.5); assert.ok(red(last) && red(last + 1), 'a dot past its edge'); for (let x = first; x < first + 20; x++) assert.ok(!red(x), `dot ${x} is the neighbour's`);
});
test('a strip of the car narrower than a dot of the picture is painted as well', () => {
  const v = 230.1 / SIZE, strip = ['strip', 0, [-1.51, 0.5, -2], [-1.51, 0.5, 2], [-1.51, 0.54, 2], [-1.51, 0.54, -2], [-1, 0, 0], [0.55, v, 0.95, v + 0.3 / SIZE]], car = setUp({ more: [strip] });
  const all = pictureOf(car, lay(car, plain(RED), point(car, look([-6, 0.52, 0], [-1.5, 0.52, 0]), ONE)), 'one.dds'), i = 4 * (230 * SIZE + Math.floor(0.75 * SIZE)); assert.deepEqual([...all.slice(i, i + 3)], [255, 0, 0]);
});
const sideways = (car, laid, name) => [0.42, 0.58].map((x) => wears(car, laid, name, x, 0.5)).map((c) => (c[0] === 255 ? 'red' : c[1] === 255 ? 'green' : 'bare')).join(' ');
test('mirrored, text reads the right way on both sides', () => {
  const car = setUp(), laid = lay(car, halves(RED, GREEN), point(car, LEFT, ONE), { mirror: true, reads: true }); assert.equal(sideways(car, laid, 'left'), 'red green'); assert.equal(sideways(car, laid, 'right'), 'red green'); assert.equal(laid.sides, 2);
});
test('mirrored, what is no text points the same way along the car on both sides', () => {
  const car = setUp(), at = point(car, LEFT, ONE), laid = lay(car, halves(RED, GREEN), at, { mirror: true }); assert.equal(sideways(car, laid, 'left'), 'red green'); assert.equal(sideways(car, laid, 'right'), 'green red'); assert.equal(sideways(car, lay(car, halves(RED, GREEN), at), 'right'), 'bare bare');
});
test('mirrored, a number on the middle of the car is there once and a picture meets itself on the middle line', () => {
  const car = setUp(), at = point(car, look([0, 6, 0], [0, 1.2, 0]), ONE), top = (laid, x) => wears(car, laid, 'top', x, 0.5), text = lay(car, halves(RED, GREEN), at, { mirror: true, reads: true }), flag = lay(car, halves(RED, GREEN), at, { mirror: true });
  assert.equal(text.sides, 1); assert.notDeepEqual(top(text, 0.42), top(text, 0.58)); assert.deepEqual(top(flag, 0.42), top(flag, 0.58)); assert.notDeepEqual(top(flag, 0.42), BARE);
});
test('where the maker laid both sides on one piece of the picture it says so, and the side pointed at is the one that is right', () => {
  const car = setUp({ uv: TWINS }), laid = lay(car, halves(RED, GREEN), point(car, LEFT, ONE), { mirror: true, reads: true }); assert.ok(laid.twice > 0.95, `${laid.twice}`); assert.equal(sideways(car, laid, 'left'), 'red green'); assert.match(P.ALSO, /shows there too/);
});
test('a car that wears its paint in the detail picture is painted there', () => {
  const car = setUp({ slot: 'txDetail' }); assert.deepEqual(car.L.pictures.filter((q) => q.takes).map((q) => [q.name, q.slot]), [['one.dds', 'txDetail'], ['two.dds', 'txDetail']]); is(car, lay(car, plain(BLUE), point(car, LEFT, ONE)), 'left', 0.5, 0.5, BLUE);
});
test('a picture that can take no design says why', () => {
  const said = (o) => { const q = P.layoutOf(boxCar(o), { shownPictures }).pictures.find((x) => x.name === 'one.dds'); return [q.takes, q.why]; }, all = (r) => ({ uv: { left: r, right: r, top: r } });
  assert.deepEqual(said({}), [true, '']); assert.deepEqual(said(all([0.5, 0.5, 0.5, 0.5])), [false, 'no layout']); assert.deepEqual(said(all([0, 0, 3, 3])), [false, 'laid over itself']); assert.deepEqual(said({ shader: 'ksPerPixel' }), [false, 'not paint']); assert.deepEqual(said({ uv: TWINS, without: ['top'] }), [false, 'both sides are one']); assert.deepEqual(P.layoutOf(boxCar({ without: ['front'] }), { shownPictures }).pictures.length, 1);
});
test('laid flat it lies square to the panel, whatever way it was looked at from', () => {
  const car = setUp(), at = point(car, look([-6, 0.6, 3.5], [-1.5, 0.6, 0]), { ...ONE, flat: true }), laid = lay(car, plain(RED), at); assert.equal(at.eye, null); assert.ok(Math.abs(at.toward[0] - 1) < 1e-6);
  is(car, laid, 'left', 0.39, 0.5, RED); is(car, laid, 'left', 0.61, 0.5, RED); is(car, laid, 'left', 0.35, 0.5, BARE); is(car, laid, 'left', 0.65, 0.5, BARE);
});
test('kept as text and opened again a placement gives the same paint', () => {
  const car = setUp(), at = P.turned(point(car, LEFT, { w: 0.9, h: 0.4 }), 0.3), a = lay(car, halves(RED, GREEN), at); assert.ok(a.patches.length); assert.deepEqual(lay(car, halves(RED, GREEN), JSON.parse(JSON.stringify(at))).patches, a.patches);
});
test('moved from another view it keeps its size and stays upright', () => {
  const car = setUp(), view = look([0, 0.6, 7], [0.5, 0.6, 2]), to = P.moved(car.L, point(car, LEFT, { w: 0.8, h: 0.4 }), view, P.hitOf(car.L, view.eye, view.forward)); assert.deepEqual([to.w, to.h], [0.8, 0.4]); assert.ok(to.up[1] > 0.99); assert.ok(Math.abs(to.at[2] - 2) < 1e-6);
});
test('turned and sized it changes in that alone', () => {
  const at = point(setUp(), LEFT, { w: 0.8, h: 0.4 }), q = P.turned(at, Math.PI / 2), s = P.sized(at, 1.2, 0.3); assert.ok(Math.abs(q.right[1] - 1) < 1e-9); assert.deepEqual([q.at, q.w, q.h], [at.at, 0.8, 0.4]); assert.deepEqual([s.w, s.h, s.at, s.right], [1.2, 0.3, at.at, at.right]);
});
test('a point of the car knows where on the design it lies, and the edge lies on the car', () => {
  const car = setUp(), at = point(car, LEFT, ONE), near = P.spotIn(at, [-1.5, 0.6, -0.25]); assert.ok(near && Math.abs(near[0] - 0.25) < 1e-6 && Math.abs(near[1] - 0.5) < 1e-6, `${near}`); assert.equal(P.spotIn(at, [-1.5, 0.6, 0.8]), null); assert.equal(P.spotIn(at, [1.5, 0.6, 0]), null);
  const edge = P.edgeOn(car.L, at, 2); assert.equal(edge.length, 8); assert.ok(edge.every((p) => p && Math.abs(p[0] + 1.5) < 1e-6));
});
test('the picture\'s own alpha stays as it was', () => {
  const patch = { picture: 0, x: 0, y: 0, w: 1, h: 1, data: Uint8ClampedArray.from([200, 100, 0, 255]) }; assert.deepEqual([...P.over(new Uint8ClampedArray(16).fill(40), 2, 2, [patch]).slice(0, 5)], [200, 100, 0, 40, 40]);
});
test('what is no car, no view, no design or no size is refused by name', () => {
  const { L } = setUp(), h = P.hitOf(L, LEFT.eye, LEFT.forward), refused = (code, f) => assert.throws(f, (e) => e.name === 'PaintError' && e.code === code, code);
  refused('NO_CAR', () => P.layoutOf(null, { shownPictures })); refused('NO_HIT', () => P.place(L, LEFT, null, ONE)); refused('BAD_SIZE', () => P.place(L, LEFT, h, { w: 0, h: 1 })); refused('BAD_SIZE', () => P.place(L, LEFT, h, { w: NaN, h: 1 })); refused('BAD_VIEW', () => P.place(L, { eye: [0, 0, 0] }, h, ONE));
  refused('BAD_VIEW', () => P.hitOf(L, [0, 0, 0], [0, 0, 0])); refused('BAD_DESIGN', () => P.designOf({ width: 2, height: 2, rgba: new Uint8Array(3) })); refused('BAD_SIZE', () => P.mapOf(L, 0, 0)); refused('NO_PICTURE', () => P.mapOf(L, 99, 64)); assert.equal(P.hitOf(L, LEFT.eye, [-1, 0, 0]), null);
});
