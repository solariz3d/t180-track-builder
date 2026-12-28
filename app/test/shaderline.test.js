// app/home/world/shaderline.js: how many shaders are built at once. No GPU: the device here is a list of what was asked of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shaderLine, whileOpen } from '../home/world/shaderline.js';

const card = () => { const asked = []; return { asked, own: null, createRenderPipelineAsync(d) { return new Promise((yes, no) => asked.push({ d: { ...d }, yes: () => yes(`made ${d.label}`), no })); } }; };
const rest = () => new Promise((r) => setTimeout(r, 0));
const ask = (device, n) => Array.from({ length: n }, (_, i) => device.createRenderPipelineAsync({ label: String(i) }));

test('no more than most() are with the browser, and one done lets the next go at once', async () => {
  const device = card(); shaderLine(device, () => 2); const made = ask(device, 5);
  assert.equal(device.asked.length, 2); device.asked[1].yes(); await rest();
  assert.deepEqual(device.asked.map((a) => a.d.label), ['0', '1', '2']); assert.equal(await made[1], 'made 1');
});

test('when most() grows, go() lets all that wait go', () => {
  const device = card(); let most = 1; const line = shaderLine(device, () => most); ask(device, 6); assert.equal(device.asked.length, 1);
  most = Infinity; line.go(); assert.equal(device.asked.length, 6); assert.equal(line.info().waiting, 0);
});

test('what waits is built from what was asked, though the caller empties its descriptor after the call', () => {
  const device = card(); let most = 1; const line = shaderLine(device, () => most), d = { label: 'a', multisample: { count: 4 } }; ask(device, 1);
  device.createRenderPipelineAsync(d); d.label = ''; d.multisample.count = 1; most = 2; line.go();
  assert.equal(device.asked[1].d.label, 'a'); assert.equal(device.asked[1].d.multisample.count, 4);
});

test('one that fails is told to whoever asked, and the line goes on', async () => {
  const device = card(); shaderLine(device, () => 1); const [bad, good] = ask(device, 2);
  device.asked[0].no(new Error('no such look')); await assert.rejects(bad, /no such look/); device.asked[1].yes(); assert.equal(await good, 'made 1');
});

test('a call the browser refuses outright does not stop the line', async () => {
  const device = card(), own = device.createRenderPipelineAsync; let n = 0; device.createRenderPipelineAsync = function (d) { if (n++ === 0) throw new TypeError('not a descriptor'); return own.call(this, d); };
  shaderLine(device, () => 1); const [bad, good] = ask(device, 2); await assert.rejects(bad, /not a descriptor/); await rest(); device.asked[0].yes(); assert.equal(await good, 'made 1');
});

test('closed, it gives the call back and holds nothing', () => {
  const device = card(), own = device.createRenderPipelineAsync, line = shaderLine(device, () => 1); ask(device, 4); line.close();
  assert.equal(device.createRenderPipelineAsync, own); assert.equal(device.asked.length, 4);
});

test('it says what it needs', () => {
  assert.throws(() => shaderLine(null, () => 1), /needs a GPUDevice/); assert.throws(() => shaderLine(card()), /needs most/);
});

test('with none allowed just now all wait, and go() lets them go once some are', () => {
  const device = card(); let most = 0; const line = shaderLine(device, () => most); ask(device, 3); line.go();
  assert.equal(device.asked.length, 0); most = 2; line.go(); assert.equal(device.asked.length, 2);
});

test('while the world stands a shader that fails is told; once it is let go it is no fault, and none is begun', async () => {
  const device = card(); let gone = false; whileOpen(device, () => gone); const [bad, late] = ask(device, 2);
  device.asked[0].no(new Error('no such look')); await assert.rejects(bad, /no such look/);
  gone = true; device.asked[1].no(new Error('the device was destroyed')); assert.equal(await late, null);
  assert.equal(await ask(device, 1)[0], null); assert.equal(device.asked.length, 2);
});

test('let go, what waited in the line is answered and not built', async () => {
  const device = card(); let gone = false; whileOpen(device, () => gone); const line = shaderLine(device, () => 1), made = ask(device, 3); gone = true; line.close(); device.asked[0].no(new Error('destroyed'));
  assert.deepEqual(await Promise.all(made), [null, null, null]); assert.equal(device.asked.length, 1);
});
