// world-walk-record.test.js: node --test app/test/world-walk-record.test.js. How the hub ran, written down (app/home/world/walk/record.js), on a clock of its own.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
let R;
test.before(async () => { R = await import('../home/world/walk/record.js'); });

// a hub whose frames come when told. next(ms, o): one frame, stamped by the browser `ms` after the last and begun then, or as soon as the page is free; o: { tick, render, shot, x, y, z,
// shaders, places, blank (nothing drawn), busy (ms the page is held after it), during() } of the frame it starts
function hub({ step = 1000 / 360, every, write } = {}) {
  let clock = 1000, t = 1000; const texts = [], jobs = [], errors = [], f = { shaders: 0, places: true, x: 0, y: 0, z: 0 };
  const rec = R.createRecord({ write: write || ((s) => { texts.push(s); return Promise.resolve(); }), now: () => clock, schedule: (g) => jobs.push(g), stamp: () => 'then', onError: (e) => errors.push(e), ...(every ? { every } : {}) });
  const next = (ms = step, o = {}) => { t += ms; clock = Math.max(clock, t); rec.beat(t); if (o.blank) return;
    Object.assign(f, { tick: 0.5, render: 1, shot: false }, o); if (o.during) o.during((d) => { clock += d; }); clock += f.tick + f.render; rec.drawn(f); clock += o.busy || 0; };
  const run = (n, ms, o) => { for (let k = 0; k < n; k++) next(ms, o); };
  const tell = async () => { while (jobs.length) jobs.shift()(); await new Promise((r) => setImmediate(r)); return texts.join('').split('\n').filter(Boolean).map((l) => JSON.parse(l)); };
  return { rec, next, run, tell, errors, texts, jobs, spend: (d) => { clock += d; }, step };
}
const lineOf = async (H) => { H.rec.end(); const l = await H.tell(); return l[l.length - 1]; };

for (const [name, after] of [['the browser stamps the next frame a step later and hands it over late', 1], ['the browser stamps the next frame when it can be begun', 8]]) test(`a stall of 20 ms in one frame is the longest wait, by its cause, when ${name}`, async () => {
  for (const [where, why] of [['tick', 'tick'], ['render', 'render'], ['busy', 'the page, between frames']]) {
    const H = hub(); H.run(400); H.next(H.step, { [where]: 20 }); H.next(after * H.step); H.run(7 - after + 1); H.run(400);
    const l = await lineOf(H); assert.equal(l.long.length, 1, JSON.stringify(l.long)); assert.ok(l.longest >= 20 && l.longest < 23, String(l.longest)); assert.equal(l.long[0].ms, l.longest); if (where !== 'busy' || after === 1) assert.equal(l.long[0].why, why); if (where !== 'busy') assert.ok(l.long[0][where] >= 20);
  }
});
test('a long wait in which the page did nothing long is said to be not the page', async () => {
  const H = hub(); H.run(300); H.next(20); H.run(10); assert.equal((await lineOf(H)).long[0].why, 'not the page');
});
test('what the page did in a long wait is named, with its size and the car; what it did before and after is not', async () => {
  const H = hub(); H.run(300); H.rec.event('asked', 0, 0, 2); H.next(); H.next(H.step, { during: (spend) => { spend(15); H.rec.event('sent', 15, 67.1, 4); } }); H.next(18); H.rec.event('let go', 0.4, 0, 9); H.run(50);
  const [x] = (await lineOf(H)).long; assert.equal(x.why, 'sent car 4'); assert.deepEqual(x.did, ['sent car 4 67.1 MB 15 ms']);
});
test('the longest thirty are kept, longest first', async () => {
  const H = hub(); H.run(300); for (let k = 0; k < 60; k++) { H.next(10 + ((k * 37) % 60)); H.next(); }
  const { long } = await lineOf(H); assert.deepEqual(long.map((x) => x.ms), Array.from({ length: 30 }, (_, k) => 69 - k));
});
test('the frames are counted by the steps of the screen they are on', async () => {
  const H = hub(); H.run(1000); H.run(30, 2 * H.step); H.run(4, 3 * H.step); H.next(9 * H.step);
  const l = await lineOf(H); assert.ok(Math.abs(l.step - 2.78) < 0.06, String(l.step)); assert.deepEqual(l.steps, [999, 30, 4, 0, 0, 1]); assert.equal(l.n, 1034);
});
test('late is what a frame takes over two steps, summed for each 10 s, and more than 50 ms of it is not smooth', async () => {
  const H = hub({ step: 1000 / 60 }), s = H.step; H.run(620); H.run(4, 3 * s); assert.deepEqual([(await lineOf(H)).late.map(Math.round), 4 * s > 50], [[0, 67], true]);
  const bad = hub({ step: s }); bad.run(200); bad.run(4, 3 * s); assert.equal((await lineOf(bad)).smooth, false);
  const good = hub({ step: s }); good.run(200); good.run(2, 3 * s); assert.equal((await lineOf(good)).smooth, true);
});
test('one frame over five steps is not smooth', async () => {
  const H = hub(); H.run(300); H.next(5.4 * H.step); assert.equal((await lineOf(H)).smooth, false);
});
test('the same wait is late on a quick screen and not on a slow one, and each screen is a line of its own', async () => {
  const H = hub(); H.rec.screen('left'); H.run(300); H.next(16.7); H.run(5); H.rec.screen('main'); H.run(400, 16.7);
  H.rec.end(); const [a, b] = await H.tell(); assert.deepEqual([a.screen, a.long.length, b.screen, b.long.length], ['left', 1, 'main', 0]); assert.ok(Math.abs(b.step - 16.7) < 0.1, String(b.step));
});
test('the step is learned from frames that drew nothing, so a hub that never makes one step still knows it', async () => {
  const H = hub(); H.run(600, H.step, { blank: true }); H.run(300, 3 * H.step); const l = await lineOf(H); assert.ok(Math.abs(l.step - 2.78) < 0.06, String(l.step)); assert.equal(l.steps[2], 299);
});
test('a line ends when the focus, the walk or an idle shot changes, and each says which it was', async () => {
  const H = hub(); H.run(200); H.rec.front(false); H.run(50); H.rec.front(true); H.run(50); H.rec.foot(true); H.run(50); H.rec.foot(false); H.run(50); H.run(50, H.step, { shot: true }); H.rec.end();
  assert.deepEqual((await H.tell()).map((l) => [l.front, l.foot, l.shot, l.n]), [[true, false, false, 199], [false, false, false, 50], [true, false, false, 50], [true, true, false, 50], [true, false, false, 50], [true, false, true, 50]]);
});
test('each idle shot has a line of its own by its name, and the hub between them has none', async () => {
  const H = hub(), shot = (name) => ({ shot: true, name }); H.run(50, H.step, { name: 'left over' }); H.run(50, H.step, shot('the needle')); H.run(40, H.step, shot('the cinema')); H.run(30, H.step, { shot: false }); H.rec.end();
  assert.deepEqual((await H.tell()).map((l) => [l.shot, l.name, l.n]), [[false, undefined, 49], [true, 'the needle', 50], [true, 'the cinema', 40], [false, undefined, 30]]);
});
test('a line says how many draws and triangles its frames had, the mean and the most', async () => {
  const H = hub(); H.run(1); H.run(30, H.step, { draws: 600, tris: 1000 }); H.run(10, H.step, { draws: 1000, tris: 5000 });
  const l = await lineOf(H); assert.deepEqual([l.draws, l.drawsMost, l.tris, l.trisMost], [700, 1000, 2000, 5000]);
});
test('a shot\'s line keeps its ten longest frames, for there are many such lines', async () => {
  const H = hub(), o = { shot: true, name: 'the needle' }; H.run(300, H.step, o); for (let k = 0; k < 20; k++) { H.next(20 + k, o); H.next(H.step, o); }
  assert.deepEqual((await lineOf(H)).long.map((x) => x.ms), Array.from({ length: 10 }, (_, k) => 39 - k));
});
test('while nothing changes a line comes at most every 60 s', async () => {
  const H = hub({ step: 10 }); H.run(12500); const l = await H.tell(); assert.equal(l.length, 2); assert.ok(l.every((x) => x.s >= 59.9 && x.s <= 60.1), JSON.stringify(l.map((x) => x.s))); assert.equal(l[0].late.length, 6);
});
test('a pause ends the line, and the wait until the next frame is no frame', async () => {
  const H = hub(); H.run(300); H.rec.pause(); H.next(5000); H.run(20); H.rec.end(); const l = await H.tell(); assert.deepEqual(l.map((x) => x.n), [299, 20]); assert.ok(l[1].longest < 3);
});
test('frames that drew nothing between two drawn ones are not a long frame', async () => {
  const H = hub(); H.run(300); H.run(100, H.step, { blank: true }); H.run(20); const l = await lineOf(H); assert.equal(l.long.length, 0); assert.ok(l.longest < 3);
});
test('on foot, an eye that jumps in a frame of ordinary length is written down; steady walking, a slow frame and the way in are not', async () => {
  const H = hub(); let x = 0; const v = 4 / 1000, go = (ms, more = 0) => { x += v * ms + more; H.next(ms, { x }); };
  H.run(300, H.step, { x: 50 }); H.rec.foot(true); for (let k = 0; k < 200; k++) go(H.step); go(20); for (let k = 0; k < 20; k++) go(H.step); go(H.step, 0.3); go(H.step);
  const l = await lineOf(H); assert.deepEqual(l.jumps.map((j) => j.cm), [30]); assert.ok(l.long[0].walked > 0.5 && l.long[0].walked < 0.7, JSON.stringify(l.long[0]));
});
test('shaders built in a long wait are counted, and a place still loading is said', async () => {
  const H = hub(); H.run(300, H.step, { shaders: 40 }); H.next(25, { shaders: 43, places: false }); const [x] = (await lineOf(H)).long; assert.equal(x.shaders, 3); assert.equal(x.places, 'loading');
});
test('nothing is written in a frame: the line is put together and sent after it', async () => {
  const H = hub(); H.run(200); H.rec.front(false); H.next(); assert.equal(H.texts.length, 0); assert.equal(H.jobs.length, 1); assert.equal((await H.tell()).length, 1);
});
test('a write that fails is reported, and the next line is written all the same', async () => {
  let n = 0; const got = [], H = hub({ write: (s) => { if (!n++) throw new Error('no file'); got.push(s); return Promise.resolve(); } });
  H.run(200); H.rec.front(false); H.run(5); await H.tell(); H.rec.front(true); H.run(5); await H.tell(); assert.match(H.errors[0].message, /no file/); assert.equal(got.length, 1);
});
test('two lines ended before the page came round are both written, in order', async () => {
  const H = hub(); H.run(200); H.rec.front(false); H.run(3); H.rec.front(true); H.run(4); H.rec.end(); assert.deepEqual((await H.tell()).map((l) => l.n), [199, 3, 4]);
});
test('no frames, no line; and nothing after the end', async () => {
  const H = hub(); H.rec.pause(); H.rec.front(false); H.rec.end(); H.run(50); H.rec.end(); assert.deepEqual(await H.tell(), []);
});
test('what it needs and was not given is refused by name', () => {
  assert.throws(() => R.createRecord({ now: () => 0 }), /needs write\(\) and now\(\)/); assert.throws(() => R.createRecord({ write() {}, now: () => 0, every: 0 }), /every above 0/); assert.throws(() => hub().rec.event('sung'), /no kind 'sung'/);
});
