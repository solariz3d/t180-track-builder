// app/home/world/roadside/gather_worker.js: EVERY ROAD'S PIECES WORKED OUT OFF THE PAGE'S THREAD (index.js gather, some seconds of plain sums). { buf } -> { ok, got } | { ok: false, message }
// buf: the baked land's bytes, handed over (land.js parseLand). The roads are read here from the same files the page reads, for a road carries functions and cannot be sent.
import { parseLand } from '../outside/land.js';
import { ROADS } from '../outside/network.js';
import { JOINS } from '../hub/roads_joins.js';
import { gather } from './index.js';
import { whole } from './lay.js';
import { markOf } from './skins.js';
self.onmessage = (e) => {
  try { const got = whole(gather({ land: parseLand(e.data.buf), roads: [...ROADS, ...JOINS], mark: markOf })), held = new Set(), views = (o) => { if (ArrayBuffer.isView(o)) held.add(o.buffer); else if (o instanceof Map) o.forEach(views); else if (o && typeof o === 'object') Object.values(o).forEach(views); };
    views(got.bags); views(got.dress); self.postMessage({ ok: true, got }, [...held]); }
  catch (err) { self.postMessage({ ok: false, message: (err && err.message) || String(err) }); }
};
