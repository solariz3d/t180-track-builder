// texmaker-files.test.js: node --test app/test/texmaker-files.test.js. The texture that is open and its file (app/texmaker/files.js), and what the tools do to it (tools.js).
// Stated first: what is saved opens again the same; "not saved" is true of the layers, never of a selection, and goes away when the change is taken back; a name that is
// taken, or no name, is refused and nothing is written; a tool dragged past the edge paints at the other side; one drag is one step back.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sameBytes, sameThing, otherThing } = require('../../test/same.js');
const zlib = require('zlib');
const F = require('../texmaker/files.js');
const L = require('../../src/layers/index.js');
const { createTools } = require('../texmaker/tools.js');

const pack = async (b) => new Uint8Array(zlib.deflateSync(b));
function session() {
  const files = new Map(), store = { list: async () => [...files.keys()].map((name) => ({ name })), read: async (n) => files.get(n), save: async (n, b, r) => { if (files.has(n) && !r) throw new Error('already exists'); files.set(n, b); }, rename: async (a, b) => { files.set(b, files.get(a)); files.delete(a); } };
  return { files, s: F.createSession({ store, pack }) };
}
const px = (d, x, y) => [...L.pixelsOf(d, { x0: x, y0: y, x1: x + 1, y1: y + 1 })];

test('saved and opened again it is the same picture, under its name', async () => {
  const { s } = session(); s.fresh('Kerb', 'blank', 256); s.ed.fill('L2', { colour: '#c8102e' }); const was = L.save(L.createDoc({ ...s.ed.doc, name: 'Kerb' })); assert.equal(await s.save(), 'Kerb'); s.close(); await s.open('Kerb'); sameBytes(L.save(s.ed.doc), was); assert.equal(s.dirty(), false);
});
test('not saved: after a change, not after a selection, and no longer once the change is taken back', async () => {
  const { s } = session(); s.fresh('A', 'blank', 256); assert.equal(s.dirty(), false); s.ed.selectShape({ shape: 'rect', w: 20, h: 20 }); assert.equal(s.dirty(), false, 'a selection');
  s.ed.fill('L2', { colour: '#ffffff' }); assert.equal(s.dirty(), true); s.ed.undo(); assert.equal(s.dirty(), false); s.ed.redo(); await s.save(); assert.equal(s.dirty(), false);
});
test('a change made while the file is being written is still not saved', async () => {
  const { s } = session(); s.fresh('A', 'blank', 256); s.ed.fill('L2', { colour: '#ffffff' }); const p = s.save(); s.ed.fill('L2', { colour: '#000000' }); await p; assert.equal(s.dirty(), true);
});
test('a new texture never goes over one that has its name; its own file it does', async () => {
  const { s, files } = session(); s.fresh('A', 'blank', 256); await s.save(); const first = files.get('A'); s.ed.fill('L2'); await s.save(); otherThing(files.get('A'), first, 'the file');
  const now = files.get('A'); s.fresh('A', 'blank', 256); await assert.rejects(s.save(), /already exists/); sameThing(files.get('A'), now, 'the file'); assert.equal(s.name, null);
});
test('a name with a path in it, or none, is refused before anything is written', async () => {
  const { s, files } = session(); s.fresh('A', 'blank', 256); for (const n of ['', '../a', 'a/b', '.a', 'x'.repeat(65)]) await assert.rejects(s.save(n), /A name is/); assert.equal(files.size, 0);
});
test('every texture to begin from opens in its layers and wraps', () => { const { s } = session(); for (const k of ['blank', 'asphalt', 'rainbow', 'lanes', 'neon-night']) { s.fresh('A', k, 256); assert.equal(s.ed.doc.wrap, true); assert.ok(s.ed.doc.layers.length >= 2, k); } });
test('a free name: the name itself, or the first number after it, whatever its letters\' size', () => { assert.equal(F.freeName('A', ['B']), 'A'); assert.equal(F.freeName('A', ['a', 'A 2']), 'A 3'); });

function hand(tool, more = {}) {
  const { s } = session(); s.fresh('A', 'blank', 256); const state = { tool, layer: 'L2', on: 'pixels', fg: '#ff0000', bg: '#000000', brush: { size: 20, hardness: 1, opacity: 1, flow: 1 }, eraser: { size: 20, hardness: 1, opacity: 1, flow: 1 }, wand: { tolerance: 10, joined: true }, frame: 'rect', shape: 'rect', ...more }, said = [];
  const app = { state, ed: () => s.ed, say: (t) => said.push(t), pick: (id, on = 'pixels') => { state.layer = id; state.on = on; }, zoom: () => 1, colour: (c) => { state.fg = c; } }, t = createTools(app);
  return { ed: s.ed, state, said, t, drag: (a, b, k) => { t.down(a, k); t.move(b, k); t.up(b, k); } };
}
const RED = [255, 0, 0, 255];
test('brush: a drag past the edge comes in at the other side, and is one step back', () => { const h = hand('brush'); h.drag([240, 100], [270, 100]); assert.deepEqual(px(h.ed.doc, 8, 100), RED); assert.equal(h.ed.steps.length, 2); h.ed.undo(); assert.notDeepEqual(px(h.ed.doc, 8, 100), RED); });
test('brush: on a layer that takes no paint a new one is made above it', () => { const h = hand('brush', { layer: 'L1' }); h.drag([50, 50], [60, 50]); assert.deepEqual(h.ed.doc.layers.map((l) => l.id), ['L1', 'L3', 'L2']); assert.equal(h.state.layer, 'L3'); assert.equal(h.said.length, 1); });
test('brush: a hidden layer is not painted on', () => { const h = hand('brush'); h.ed.change('L2', { visible: false }); const was = h.ed.doc; h.drag([50, 50], [60, 50]); sameThing(h.ed.doc, was); });
test('brush on a mask: black hides', () => { const h = hand('brush', { fg: '#000000', on: 'mask' }); h.ed.fill('L2', { colour: '#00ff00' }); h.ed.addMask('L2'); h.drag([50, 50], [60, 50]); assert.deepEqual(px(h.ed.doc, 55, 50), [58, 58, 60, 255]); });
test('move: painted pixels go round the edge by whole pixels, all of the drag one step', () => { const h = hand('brush'); h.drag([128, 128], [128, 128]); h.state.tool = 'move'; const n = h.ed.steps.length; h.t.down([0, 0]); for (let i = 1; i <= 200; i += 20) h.t.move([i, 0]); h.t.move([200, 0]); h.t.up(); assert.deepEqual(px(h.ed.doc, 72, 128), RED); assert.equal(h.ed.steps.length, n + 1); });
test('shape: drawn where it was dragged, then moved, sized by a corner and turned just outside one', () => {
  const h = hand('shape'); h.drag([50, 50], [90, 70]); const id = h.state.layer, at = () => L.layerOf(h.ed.doc, id).place; assert.deepEqual([at().x, at().y], [70, 60]); h.state.tool = 'move';
  h.drag([70, 60], [100, 60]); assert.deepEqual([at().x, at().y], [100, 60]); h.drag([120, 70], [140, 80]); assert.ok(Math.abs(at().scaleX - 2) < 1e-9 && Math.abs(at().scaleY - 2) < 1e-9); h.drag([150, 85], [75, 110]); assert.ok(Math.abs(at().angle - 90) < 1, String(at().angle));
});
test('select, then fill: only the selected part; with nothing selected the like-coloured patch', () => {
  const h = hand('select'); h.drag([20, 20], [60, 60]); h.state.tool = 'fill'; h.t.down([200, 200]); assert.deepEqual(px(h.ed.doc, 40, 40), RED); assert.notDeepEqual(px(h.ed.doc, 200, 200), RED);
  h.ed.selectNone(); h.state.fg = '#0000ff'; h.t.down([40, 40]); assert.deepEqual(px(h.ed.doc, 40, 40), [0, 0, 255, 255]); sameThing(h.ed.doc.selection, null, 'the selection'); assert.notDeepEqual(px(h.ed.doc, 200, 200), [0, 0, 255, 255]);
});
test('a drag that is broken off leaves the picture as it was', () => { for (const tool of ['brush', 'erase', 'move', 'select', 'lasso', 'shape']) { const h = hand('brush'); h.drag([50, 50], [60, 50]); h.state.tool = tool; const was = L.pixelsOf(h.ed.doc); h.t.down([50, 50]); h.t.move([90, 90]); h.t.cancel(); sameBytes(L.pixelsOf(h.ed.doc), was, tool); assert.equal(h.t.draft, null); } });
test('the colour is taken from what shows, past the edge too', () => { const h = hand('brush'); h.drag([5, 5], [5, 5]); h.state.fg = '#000000'; h.state.tool = 'pick'; h.t.down([256 + 5, 5]); assert.equal(h.state.fg, '#ff0000'); });
