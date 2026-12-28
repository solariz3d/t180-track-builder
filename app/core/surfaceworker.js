// surfaceworker.js: the WEB WORKER the road's made surface is drawn in, so that the first piece of road does not hold the page while 1024 x 1024 points of asphalt are worked out
// (0.7 s; app/core/textures.js mount starts it as the builder opens). It loads src/texture/set.js through the app's own CommonJS loader, as app/core/overlapworker.js does.
//   in:  { text, size }                        the maker's text of one made texture, and its side in px
//   out: { ok: true, text, size, made }        set.js makeMade's answer: { img, dds }, for keepMade on the page
//        { ok: false, error }                  then the page makes it itself when it needs it, as it always did
'use strict';

self.window = self;   // app/lib/cjs.js publishes loadCjs on `window`; a worker has none
importScripts('../lib/cjs.js');
// served files are fetched relative to this script (app/core/): the served root, which mirrors the repository, is two levels up
const get = (p) => fetch(new URL(`../../${p}`, self.location.href)).then((r) => { if (!r.ok) throw new Error(`${r.status} ${p}`); return r.text(); });
const ready = (async () => {
  const shim = (await loadCjs('app/export/node-shim.js', get)).createShim();
  return loadCjs('src/texture/set.js', get, { builtins: shim.builtins, globals: { Buffer: shim.Buffer } });
})();
self.onmessage = async (e) => {
  const { text, size } = e.data || {};
  try { const made = (await ready).makeMade(text, size); self.postMessage({ ok: true, text, size, made }, [made.img.rgba.buffer, made.dds.buffer]); }
  catch (err) { self.postMessage({ ok: false, error: String((err && err.message) || err) }); }
};
