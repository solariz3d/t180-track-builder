'use strict';
// hub-walk.test.js: node --test app/test/hub-walk.test.js. The body that walks round the hub (app/home/world/walk/walker.js) and its clock (clock.js).
// The tapes (hub-walk-*.json, made by tools/hub-walk-tape.cjs) are recorded runs: boxes to stand on, the keys tick by tick, and where the body was after
// each tick. The same keys over the same boxes must take this body the same way to 2 cm. Never widen NEAR to make a tape pass.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const at = (f) => import(pathToFileURL(path.join(__dirname, '../home/world/walk', f)).href);

const NEAR = 0.02;   // metres
const box = ([x0, y0, z0, x1, y1, z1]) => ({ kind: 'box', x: (x0 + x1) / 2, z: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, a: 0, y0, y1 });
const keys = (wx, wz, k = '') => ({ wx, wz, forward: k.includes('f'), jump: k.includes('j'), crouch: k.includes('c'), sprint: k.includes('s') });
const tape = (name) => {
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, `hub-walk-${name}.json`), 'utf8'));
  return { solids: t.boxes.map(box), input: t.input.flatMap(([n, wx, wz, k]) => Array(n).fill(keys(wx, wz, k))), path: t.x.map((x, i) => [x / 1000, t.y[i] / 1000, t.z[i] / 1000]), start: t.start };
};
const spawned = async (solids, p, o) => { const { createWalker } = await at('walker.js'); const w = createWalker(solids, o); w.spawn({ x: p[0], y: p[1], z: p[2] }); return w; };
const off = (s, p) => Math.hypot(s.x - p[0], s.y - p[1], s.z - p[2]);
const FLOOR = box([-100, -1, -100, 100, 0, 100]);
const run = (w, n, k, each = () => {}) => { for (let i = 0; i < n; i++) { w.tick(k); each(w.state(), i); } return w.state(); };
const fast = (s) => Math.hypot(s.vx, s.vz);
const AHEAD = keys(0, 1, 'f'), JOG = keys(0, 1, 'fs'), SLIDE = keys(0, 1, 'fsc'), STILL = keys(0, 0);

for (const name of ['flat', 'dead_end', 'slide_120', 'edge']) test(`the tape ${name}: the same way, tick by tick`, async () => {
  const t = tape(name), w = await spawned(t.solids, t.start);
  let worst = 0, when = 0;
  t.input.forEach((k, i) => { w.tick(k); const d = off(w.state(), t.path[i]); if (d > worst) { worst = d; when = i + 1; } });
  assert.ok(worst <= NEAR, `${(worst * 100).toFixed(2)} cm apart at tick ${when}`);
});

test('the tape stairs: up twelve steps and down again, at the top and at the end where the tape is, when the tape is', async () => {
  const t = tape('stairs'), w = await spawned(t.solids, t.start), way = t.input.map((k) => { w.tick(k); return w.state(); });
  const last = way.length - 1, high = Math.max(...t.path.map((p) => p[1])), top = (y) => y > high - 0.01;
  assert.ok(off(way[last], t.path[last]) <= NEAR, `the end: ${(off(way[last], t.path[last]) * 100).toFixed(2)} cm apart`);
  const mine = way.findIndex((s) => top(s.y)), its = t.path.findIndex((p) => top(p[1]));
  assert.ok(Math.abs(mine - its) <= 2, `the top at tick ${mine + 1}, the tape's at ${its + 1}`);
});

test('the same way at 60 and at 360 frames a second', async () => {
  const { createClock } = await at('clock.js'), t = tape('flat');
  const drawn = async (fps) => {   // the keys are read by the number of the tick, so only the clock can make a difference
    const w = await spawned(t.solids, t.start), way = [], seen = [];
    const c = createClock({ state: w.state, tick: () => { w.tick(t.input[way.length] ?? STILL); way.push(w.state()); } });
    for (let f = 1; f <= fps * 9; f++) seen.push(c.frame(1 / fps, null));
    return { way, seen };
  };
  const a = await drawn(60), b = await drawn(360);
  assert.equal(a.way.length, 9 * 240); assert.deepEqual(b.way, a.way);
  // each frame of the 60 is drawn where the 360 draws it, and the 360 moves on every frame, not every other
  a.seen.forEach((s, i) => assert.ok(off(b.seen[6 * i + 5], [s.x, s.y, s.z]) < 1e-6, `frame ${i}`));
  for (let i = 361; i < 720; i++) assert.ok(b.seen[i].z > b.seen[i - 1].z, `the 360's frame ${i} stands still`);
});

test('walk 3 m/s, jog 7 only forward, crouch 1.8', async () => {
  const pace = async (k) => { let most = 0; const s = run(await spawned([FLOOR], [0, 0, 0]), 720, k, (q) => { most = Math.max(most, fast(q)); }); assert.ok(most <= fast(s) + 1e-3); return fast(s); };
  for (const [k, v] of [[AHEAD, 3], [JOG, 7], [keys(0, -1, 's'), 3], [keys(0, 1, 'fc'), 1.8]]) assert.ok(Math.abs(await pace(k) - v) < 1e-3, `${JSON.stringify(k)}: ${await pace(k)}`);
});

test('a jump is 1.2 m high, and goes off up to 29 ticks after an edge or before a landing, not 30', async () => {
  let high = 0; run(await spawned([FLOOR], [0, 0, 0]), 240, keys(0, 0, 'j'), (s) => { high = Math.max(high, s.y); });
  assert.ok(Math.abs(high - 1.2) < 0.005, `${high}`);
  const edge = async (late) => { const w = await spawned([box([-5, 0, -20, 5, 5, 0]), FLOOR], [0, 5, -4]); for (let n = 0, i = 0; i < 1200 && n <= late; i++) { w.tick(n === late ? keys(0, 1, 'fsj') : JOG); if (w.state().mode === 'air') n++; } return w.state().jumps; };
  assert.deepEqual([await edge(1), await edge(29), await edge(30)], [1, 1, 0]);
  const early = async (before) => {
    const flight = async (press) => { const w = await spawned([FLOOR], [0, 0, 0]); let land = 0; run(w, 300, STILL, () => {}); for (let i = 0; i < 400; i++) { w.tick(i < 90 || i === press ? keys(0, 0, 'j') : STILL); if (!land && w.state().landings) land = i + 1; } return { land, jumps: w.state().jumps }; };
    return (await flight((await flight(-1)).land - before)).jumps;
  };
  assert.deepEqual([await early(1), await early(29), await early(30)], [2, 2, 1]);
});

test('a slide starts 2 m/s faster, half that when soon again, and a jump keeps its speed', async () => {
  const w = await spawned([FLOOR], [0, 0, -90]); run(w, 360, JOG); w.tick(SLIDE);
  assert.equal(w.state().mode, 'slide'); assert.ok(Math.abs(fast(w.state()) - 9) < 0.02, `${fast(w.state())}`);
  run(w, 20, SLIDE); run(w, 349, JOG); const before = fast(w.state()); w.tick(SLIDE);
  assert.ok(Math.abs(fast(w.state()) - before - 1) < 0.03, `the second: ${fast(w.state()) - before}`);
  const v = fast(w.state()); run(w, 20, keys(0, 1, 'fsj'));
  assert.equal(w.state().mode, 'air'); assert.ok(Math.abs(fast(w.state()) - v) < 0.02);
});

test('a step of 0.4 m is walked up and down again on his feet, one of 0.45 stops him', async () => {
  const over = async (high) => { const w = await spawned([FLOOR, box([-5, 0, 2, 5, high, 4])], [0, 0, 0]); let air = 0, top = 0; const s = run(w, 720, AHEAD, (q) => { air += q.mode === 'air'; top = Math.max(top, q.y); }); return [s.z > 5, air, +top.toFixed(3)]; };
  assert.deepEqual(await over(0.4), [true, 0, 0.4]); assert.deepEqual(await over(0.45), [false, 0, 0]);
});

test('walls hold him, straight and round; nobody stands on a car; the lost are put back', async () => {
  const ring = { kind: 'ring', r0: 8, r1: 8.25, y0: 0, y1: 3 }, car = { kind: 'box', x: 0, z: 0, hx: 2.3, hz: 0.95, a: 0.7, y0: 0, y1: 3, stand: false };
  let far = 0; run(await spawned([FLOOR, ring], [0, 0, 0]), 1200, JOG, (s) => { far = Math.max(far, Math.hypot(s.x, s.z)); });
  assert.ok(far > 7.6 && far < 7.65, `${far}`);
  let step = 0, was = null; const down = run(await spawned([FLOOR, car], [0.2, 6, 0.1]), 480, STILL, (s) => { if (was) step = Math.max(step, Math.hypot(s.x - was.x, s.z - was.z)); was = s; });
  assert.ok(down.mode === 'ground' && down.y === 0 && step <= 0.05 + 1e-9, `${JSON.stringify(down)}, ${step} m in a tick`);
  // at the edge of what he may walk he comes to stand and is not put back; one who falls off the world is
  const edge = run(await spawned([FLOOR], [0, 0, 0], { back: { x: 1, y: 0, z: 2 }, bound: 30 }), 2400, JOG, (s) => assert.ok(Math.hypot(s.x, s.z) <= 30 && s.x !== 1)); assert.ok(Math.hypot(edge.x, edge.z) > 25 && fast(edge) < 0.2, JSON.stringify(edge));
  let back = false; run(await spawned([box([-3, -1, -3, 3, 0, 3])], [0, 0, 0], { back: { x: 1, y: 0, z: 2 } }), 2400, JOG, (s) => { back = back || (s.x === 1 && Math.abs(s.z - 2) < 0.1); }); assert.ok(back);
});
