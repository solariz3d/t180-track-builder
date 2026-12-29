// app/home/world/stickerworker.js: GRAPHICS LAID ON A CAR, off the page's thread (src/paint/sticker.js): the one in the hand many times a second, and the same sum when it is put down, so it lies where it was seen.
//   in:  { id, do: 'car', groups: [{ positions, normals, indices, parts: [{ name, i0, ni }] }] }   the car as it is drawn -> { sight }: what the page asks where the car is with (wrap.js looking)
//        { id, do: 'picture', key, bytes }     a picture's file, kept here by its key -> { width, height, rgba }
//        { id, do: 'lay', design, lie }        a picture in it is named by its key (src) -> what layOn gives; its pictures by those keys: { p0: key }
//   out: { id, ok, out } | { id, ok: false, message }
'use strict';
self.window = self;   // app/lib/cjs.js publishes loadCjs on `window`; a worker has none
importScripts('../../lib/cjs.js');
const url = (p) => new URL(`../../../${p}`, self.location.href), got = (r, p) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r; }, text = (p) => fetch(url(p)).then((r) => got(r, p).text());
const FACE = 'src/export/script/pictures/BarlowCondensed-Bold.ttf', SIDE = 2048;   // a picture's longer side at most, in dots
const code = Promise.all([loadCjs('src/paint/sticker.js', text), loadCjs('src/paint/wrap.js', text), loadCjs('src/layers/letters.js', text), fetch(url(FACE)).then((r) => got(r, FACE).arrayBuffer())]).then(([K, W, T, b]) => ({ ...K, ...W, font: T.readFont(b, 'the letters') }));
code.catch(() => {});   // said to whoever asks first
let S = null; const pictures = new Map([['sheet', { width: 1, height: 1, key: 'sheet' }]]);   // sheet: the clear one the brush paints on
const jobs = {
  car({ surface }, { groups }) { const meshes = []; for (const g of groups) for (const p of g.parts) meshes.push({ name: p.name, positions: g.positions, normals: g.normals, indices: g.indices.subarray(p.i0, p.i0 + p.ni) }); S = surface({ meshes }); return { sight: S.sight }; },
  async picture(_, { key, bytes }) {
    const i = await createImageBitmap(new Blob([bytes])), k = Math.min(1, SIDE / Math.max(i.width, i.height)), w = Math.max(1, Math.round(i.width * k)), h = Math.max(1, Math.round(i.height * k)), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, w, h); i.close(); const q = { width: w, height: h, rgba: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) }; pictures.set(key, { width: w, height: h, key }); return q;
  },
  lay({ layOn, font }, { design, lie }) { const t0 = performance.now(); if (!S) throw new Error('there is no car yet to lay it on'); const l = layOn(S, design, lie, { font, pictures }); for (const k in l.pictures) l.pictures[k] = l.pictures[k].key; l.took = performance.now() - t0; return l; },
};
let line = Promise.resolve();   // one after another, in the order they were asked
self.onmessage = (e) => { const m = e.data;
  line = line.then(async () => { try { const out = await jobs[m.do](await code, m), give = m.do === 'lay' ? out.parts.flatMap((p) => [p.positions.buffer, p.normals.buffer, p.uvs.buffer, p.indices.buffer]) : m.do === 'picture' ? [out.rgba.buffer] : []; self.postMessage({ id: m.id, ok: true, out }, give); }
    catch (err) { self.postMessage({ id: m.id, ok: false, message: String((err && err.message) || err) }); } }); };
