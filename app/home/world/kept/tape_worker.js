// app/home/world/kept/tape_worker.js: THE DISK'S SIDE OF kept/tape.js, off the page's thread. It works out what a tape must have been made from (key.js), reads one that is just that, and writes new ones.
//   { files: [URL] }                 first of all: what every tape's sums may read beside their code
//   { id, open: name, code: [URL] }  -> { id, key, parts: [{ run, shapes, values }] or null }      { id, write: name, key }, { id, part: name, q }, { id, done: name }, { id, drop: name } -> { id, ok }
//   anything that fails              -> { id, fault: message }, and the page works it out itself
import { pack, unpack } from './pack.js';
import { openStore } from './store.js';
import { keyOf } from './key.js';

const store = openStore(), open = new Map(), read = new Map(); let files = [], data = null;
// each file is fetched once, whichever tapes were made from it
const get = (url) => { if (!read.has(url)) read.set(url, fetch(url).then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : null))); return read.get(url); };
const fileOf = (name) => `tape-${name}`;
const whole = async (url) => { const b = await get(url); if (!b) throw new Error(`${url.split('/').pop()} could not be read`); return b; };
const does = {
  open: async ({ open: name, code }) => { data = data || Promise.all(files.map(async (u, i) => [`file ${i}`, await whole(u)])); const key = await keyOf({ code: [...code, import.meta.url], data: await data, more: name, get }), kept = await store.read(fileOf(name), key, false); if (!kept) return [{ key, parts: null }];
    let parts; try { parts = (await Promise.all(Array.from({ length: kept.count }, (_, i) => kept.part(i)))).map(unpack); } catch (e) { console.warn(`${name} is worked out again: ${e && e.message || e}`); return [{ key, parts: null }]; }
    return [{ key, parts: parts.map((q) => q.value) }, parts.flatMap((q) => q.buffers)]; },
  write: async ({ write: name, key }) => { const to = await store.write(fileOf(name), key); if (!to) return [{ fault: 'no room' }]; open.set(name, to); return [{ ok: true }]; },
  part: async ({ part: name, q }) => { const to = open.get(name); if (!to || !await to.add(pack(q))) throw new Error('it could not be written'); return [{ ok: true }]; },
  done: async ({ done: name }) => { const to = open.get(name); open.delete(name); return [{ ok: !!to && await to.done() }]; },
  drop: async ({ drop: name }) => { await store.drop(fileOf(name)); return [{ ok: true }]; } };
self.onmessage = async ({ data: q }) => { if (q.files) { files = q.files; return; } const what = Object.keys(does).find((k) => k in q);
  try { const [a, move = []] = await does[what](q); self.postMessage({ id: q.id, ...a }, move); } catch (e) { self.postMessage({ id: q.id, fault: (e && e.message) || String(e) }); } };
