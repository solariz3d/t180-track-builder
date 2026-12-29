'use strict';
// app/home/paint/library.js: the graphics kept for any car, over a made native side (its real one is src-tauri/src/designs.rs). node --test app/test/home-paint-library.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const { createLibrary } = require('../home/paint/library.js');

function disk() {
  const files = new Map(); let t = 0; const invoke = async (cmd, a, o) => {
    if (cmd === 'designs_list') return [...files].map(([id, f]) => { const text = new TextDecoder().decode(f.bytes), cut = text.indexOf('\n'); return cut < 0 ? { id, saved_at: f.at, head: '', trouble: 'it is cut short' } : { id, saved_at: f.at, head: text.slice(0, cut + 1), trouble: '' }; });
    if (cmd === 'design_read') { if (!files.has(a.id)) throw new Error('no such design'); return files.get(a.id).bytes.slice().buffer; } if (cmd === 'design_remove') { files.delete(a.id); return null; }
    const id = o.headers['T180-Id']; if (files.has(id) && o.headers['T180-Replace'] !== '1') throw new Error('already exists'); files.set(id, { bytes: a.slice(), at: ++t }); return null; };
  return { files, lib: createLibrary({ invoke }) };
}
const star = { kind: 'shape', name: 'x', design: 'star', text: '', colour: '#ff0000', src: null, w: 0.4, h: 0.3, finish: 'chrome' }, brushed = { ...star, kind: 'brush', design: '', src: 'data:image/png;base64,AAAA', box: [0, 0.25, 0.5, 1] };
const place = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, mirror: false }, badge = { kind: 'group', name: 'x', w: 1, h: 1, finish: null, layers: [{ x: 0.1, y: -0.2, turn: 0.3, sx: 1, sy: 2, mirror: true, design: star }, { ...place, design: brushed }] }, THUMB = 'data:image/png;base64,iVBO';

test('a saved design is read back as it was, by the name it was given, with its small picture in the list', async () => {
  const { lib } = disk(), { id } = await lib.save({ design: badge, name: '  My   badge ', thumb: THUMB }); assert.deepEqual(await lib.read(id), { ...badge, name: 'My badge' }); assert.deepEqual((await lib.list()).map((d) => [d.id, d.name, d.thumb, d.trouble]), [[id, 'My badge', THUMB, '']]);
});
test('where it lay on a car is not kept, though it is handed in', async () => {
  const { lib, files } = disk(); await lib.save({ design: { ...star, lie: { at: [1, 2, 3] }, laid: { parts: [] } }, name: 'A' }); assert.doesNotMatch(new TextDecoder().decode([...files.values()][0].bytes), /"lie"|"laid"|"at"/);
});
test('two of one name are two designs, and a name of no letters has a file too', async () => {
  const { lib } = disk(), ids = []; for (const name of ['Star', 'star', '日本', 'CON']) ids.push((await lib.save({ design: star, name })).id); assert.equal(new Set(ids).size, 4); assert.ok(ids.every((i) => /^[a-z0-9_]+$/.test(i) && i !== 'con')); assert.deepEqual((await lib.list()).map((d) => d.name).sort(), ['CON', 'Star', 'star', '日本'].sort());
});
test('a file that cannot be read is said by its own row and costs no other', async () => {
  const { lib, files } = disk(), { id } = await lib.save({ design: star, name: 'Good' }), put = (n, s) => files.set(n, { at: 99, bytes: new TextEncoder().encode(s) }); put('cut', '{"t180design":1'); put('newer', '{"t180design":9,"name":"N","thumb":null}\n{}'); put('noise', '{"t180design":1,"name":"Noise","thumb":null}\n{{{'); put('odd', '{"t180design":1,"name":"Odd","thumb":null}\n{"kind":"car"}');
  const l = await lib.list(); assert.equal(l.find((d) => d.id === id).trouble, ''); assert.match(l.find((d) => d.id === 'cut').trouble, /cut short/); assert.match(l.find((d) => d.id === 'newer').trouble, /newer T-180 HUB/); for (const bad of ['cut', 'newer', 'noise', 'odd']) await assert.rejects(lib.read(bad), /cannot be read/); assert.equal((await lib.read(id)).design, 'star');
});
test('renamed it is the same design; a rename of a broken file changes nothing', async () => {
  const { lib, files } = disk(), { id } = await lib.save({ design: badge, name: 'A', thumb: THUMB }); await lib.rename(id, 'B'); assert.deepEqual(await lib.read(id), { ...badge, name: 'B' }); assert.equal((await lib.list())[0].thumb, THUMB); const broken = new TextEncoder().encode('{"t180'); files.set('z', { at: 1, bytes: broken }); await assert.rejects(lib.rename('z', 'C')); assert.deepEqual(files.get('z').bytes, broken);
});
test('what is no design is refused before anything is written', async () => {
  const { lib, files } = disk(); for (const [bad, why] of [[{ design: star, name: ' ' }, /needs a name/], [{ design: { ...star, w: NaN }, name: 'A' }, /size/], [{ design: null, name: 'A' }, /no design/], [{ design: { ...brushed, box: [0, 0, 2, 1] }, name: 'A' }, /piece of itself/], [{ design: star, name: 'A', thumb: 'http://x' }, /small picture/]]) await assert.rejects(lib.save(bad), why); assert.equal(files.size, 0);
});
