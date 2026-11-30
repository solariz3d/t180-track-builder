// edgeworker.js: the WEB WORKER the preview's EDGE is built in (D680: the apron's top, its join and the underside skin, by the export's own functions; his biggest
// track's took about 5 s on 0ba1da9, too long for the page's thread). It loads app/preview/edgejob.js through the app's own CommonJS loader (app/lib/cjs.js, with the
// exporter's in-memory node shim, as app/core/overlapworker.js does) and answers ONE kind of message:
//   in:  { id, doc, textures }                    the document on screen (plain data) and the page's texture set, packed (edgerunner.js packTextures), or null
//   out: { id, ok: true, result, timing }         edgejob.runJob's result ({ chunks, materials, lane, ms }), its arrays TRANSFERRED (edgejob.transferOf); timing { loadMs, waitedMs, jobMs }
//        { id, ok: false, error }                 the reason, when the export's functions refused the track or the worker failed
// The page terminates the worker to cancel (app/preview/edgerunner.js). The worker holds ONE lane cache (edgejob.js createLaneCache): the pit lane's check runs again only
// when an input it reads changed; a fresh worker starts with none, which costs one check, never a stale lane.
'use strict';

self.window = self;   // app/lib/cjs.js publishes loadCjs on `window`; a worker has none
importScripts('../lib/cjs.js');
// served files are fetched relative to this script (app/preview/): the served root, which mirrors the repository, is two levels up
const get = (p) => fetch(new URL(`../../${p}`, self.location.href)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r.text(); });
const t0 = performance.now();
let loadMs = null, laneCache = null;
const ready = (async () => {
  const shim = (await loadCjs('app/export/node-shim.js', get)).createShim();
  const J = await loadCjs('app/preview/edgejob.js', get, { builtins: shim.builtins, globals: { Buffer: shim.Buffer } });
  loadMs = performance.now() - t0; laneCache = J.createLaneCache(); return J;
})();
self.onmessage = async (e) => {
  const m = e.data || {}, got = performance.now();
  try {
    const J = await ready, start = performance.now(), result = J.runJob({ doc: m.doc, textures: m.textures || null }, { laneCache });
    self.postMessage({ id: m.id, ok: true, result, timing: { loadMs: Math.round(loadMs), waitedMs: Math.round(start - got), jobMs: Math.round(performance.now() - start) } }, J.transferOf(result));
  } catch (err) { self.postMessage({ id: m.id, ok: false, error: String((err && err.message) || err) }); }
};
