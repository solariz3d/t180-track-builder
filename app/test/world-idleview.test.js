// node --test app/test/world-idleview.test.js: the idle cameras looked through one by one (app/home/world/idleview.js)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const shot = (name, family, more = {}) => ({ name, family, dur: 2, ev: 0, evNight: 0, ...more });
const SHOTS = [shot('a', 'car'), shot('b', 'car'), shot('c', 'hub', { out: true, ev: -1 }), shot('no such place', 'world', { needs: ['gone'] }), shot('d', 'world', { needs: ['dam'] })];
async function made(over = {}) {
  const { createIdleView } = await import('../home/world/idleview.js'), said = { shown: [], dropped: 0, near: true, land: true };
  const stage = { has: (n) => n !== 'gone', make() {}, ready: (p) => !p.needs.length || said.near, landIn: () => said.land, show: (p) => said.shown.push(p && p.shot.name), drop: () => { said.dropped++; } };
  const view = createIdleView({ shots: SHOTS, place: { measuresOf: (i) => i, poseOf: (s, u) => ({ pos: [u, 0, 0], dir: [1, 0, 0], fov: 30, name: s.name }) }, room: () => ({}), cars: { chosen: () => 3, others: () => [0], at: () => ({ bay: 0 }) }, stage, sun: () => 0, night: () => false, ...over });
  return { view, said };
}
test('closed, it takes no key and no camera', async () => { const { view } = await made(); assert.equal(view.key('ArrowRight'), false); assert.equal(view.frame(0.1), null); assert.equal(view.line(), ''); });
test('a shot goes round until a key moves on, and no other key does', async () => {
  const { view } = await made(); view.open(1); assert.equal(view.frame(0).name, 'a'); for (let k = 0; k < 50; k++) assert.equal(view.frame(0.1).name, 'a');
  assert.equal(view.key('PrintScreen'), false); assert.equal(view.key('MetaLeft'), false); assert.equal(view.frame(0.1).name, 'a'); assert.equal(view.key('ArrowRight'), true); assert.equal(view.frame(0.1).name, 'b'); });
test('a shot of a place this world has not got is passed over, both ways round the end', async () => {
  const { view } = await made(); view.open(1); view.frame(0); view.key('ArrowLeft'); assert.equal(view.frame(0).name, 'd'); view.key('ArrowLeft'); assert.equal(view.frame(0).name, 'c'); view.key('ArrowDown'); assert.equal(view.frame(0).name, 'a', 'the world family begins with the one it has not got'); });
test('one that is not ready is waited for with the last one still on, and said', async () => {
  const { view, said } = await made(); said.land = false; view.open(1); view.frame(0); view.key('ArrowDown'); assert.equal(view.frame(0.1).name, 'a'); assert.match(view.line(), /1 of 5 · a .*getting ready: 3 · c/); said.land = true; assert.equal(view.frame(0.1).name, 'c'); });
test('space holds the frame, and again lets it go', async () => { const { view } = await made(); view.open(1); view.frame(0); view.frame(0.5); view.key('Space'); assert.equal(view.frame(0.5).pos[0], 0.25); assert.match(view.line(), /held/); view.key('Space'); assert.equal(view.frame(0.5).pos[0], 0.5); });
test('closing gives the hub its exposure and its stage back, and opening goes on where he was', async () => {
  const { view, said } = await made(); view.open(0.8); view.frame(0); view.key('ArrowDown'); assert.equal(view.frame(0).exposure, 0.4); assert.equal(view.key('Escape'), 'close'); assert.equal(view.close(), 0.8); assert.equal(said.shown.at(-1), null); assert.equal(view.frame(0.1), null); view.open(0.8); assert.equal(view.frame(0).name, 'c'); });
test('a place that comes in while its shot is waited for is still asked for its close version', async () => {
  let there = false, near = false; const stage = { has: () => true, make() { if (there) near = true; }, ready: (p) => !p.shot.out || near, landIn: () => true, show() {}, drop() {} };
  const { view } = await made({ stage }); view.open(1); view.frame(0); view.key('ArrowDown'); view.frame(0.1); there = true;
  let name = ''; for (let k = 0; k < 30; k++) name = view.frame(0.1).name; assert.equal(name, 'c'); });
test('a shot out on the land is dark, and stands on its first frame, until all it is to show is there; a second at most', async () => {
  let whole = false; const far = shot('far', 'world', { out: true, dip: true }), stage = { has: () => true, make() {}, ready: () => true, landIn: () => true, show() {}, drop() {}, whole: () => whole };
  const { view } = await made({ stage, shots: [far] }); view.open(1); for (let k = 0; k < 8; k++) { const p = view.frame(0.02); assert.deepEqual([p.exposure, p.pos[0]], [0, 0]); }
  whole = true; assert.equal(view.frame(0.02).exposure, 1); assert.ok(view.frame(0.02).pos[0] > 0);
  whole = false; const { view: slow } = await made({ stage, shots: [far] }); slow.open(1); let t = 0; while (slow.frame(0.1).exposure === 0 && t < 5) t += 0.1; assert.ok(t > 0.8 && t < 1.2, `${t} s`); });
