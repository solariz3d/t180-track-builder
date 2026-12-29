// app/home/paint/worker.js: the Paint mode's work off the page's thread (job.js), and the saving of a skin (src/paint/skin). Made when the mode is entered, ended when it is left.
//   in:  { id, do, args }              one of job.js's own, or save: { car, from, title, preview }; what `answers` an ask is { answer, ok, out }
//   out: { id, ok, out } | { id, ok: false, message }      { ask, what: 'invoke' | 'files', cmd, args | head, files }: the native side is the page's     { told }: how far a save is, 0 to 1
'use strict';
self.window = self;   // app/lib/cjs.js publishes loadCjs on `window`; a worker has none
importScripts('../../lib/cjs.js');
const get = (p) => fetch(new URL(`../../../${p}`, self.location.href)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r.text(); });
const load = (p) => loadCjs(p, get), jobs = load('app/home/paint/job.js').then((m) => m.createJob());
jobs.catch(() => {});   // said to whoever asks first
const asks = new Map(); let asked = 0;
const ask = (m, give = []) => new Promise((res, rej) => { const n = ++asked; asks.set(n, { res, rej }); self.postMessage({ ...m, ask: n }, give); });
const buffersOf = (x, out = new Set()) => { if (ArrayBuffer.isView(x)) out.add(x.buffer); else if (Array.isArray(x)) for (const v of x) buffersOf(v, out); else if (x && typeof x === 'object') for (const v of Object.values(x)) buffersOf(v, out); return out; };
let skins = null;
async function save(job, { car, from, title, preview }) {
  skins = skins || load('app/export/node-shim.js').then((N) => { const shim = N.createShim(); return loadCjs('src/paint/skin/index.js', get, { builtins: shim.builtins, globals: { Buffer: shim.Buffer } }); }).then((S) => S.createSkins({ invoke: (cmd, args) => ask({ what: 'invoke', cmd, args }), sendFiles: (_, cmd, head, files) => ask({ what: 'files', cmd, head, files }, [...buffersOf(files.map((f) => (f.bytes = f.bytes.slice())))]) }));
  const S = await skins, { folder } = await S.save({ car, from, title, preview, ...job.pack() }, { told: (share) => self.postMessage({ told: share }) });
  return { folder, ...job.saved() };
}
let line = Promise.resolve();   // one after another, in the order they were asked
self.onmessage = (e) => {
  const m = e.data; if (m.answer) { const a = asks.get(m.answer); asks.delete(m.answer); if (a) (m.ok ? a.res(m.out) : a.rej(new Error(m.out))); return; }
  line = line.then(async () => {
    try { const job = await jobs; if (m.do !== 'save' && typeof job[m.do] !== 'function') throw new Error(`the painter has no ${m.do}`); const out = m.do === 'save' ? await save(job, ...m.args) : job[m.do](...m.args); self.postMessage({ id: m.id, ok: true, out }, [...buffersOf((out && [out.pieces, out.stickers, out.base]) || [])].filter((b) => b.byteLength)); }
    catch (err) { self.postMessage({ id: m.id, ok: false, message: String((err && err.message) || err) }); }
  });
};
