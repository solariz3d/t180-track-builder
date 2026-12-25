// app/home/world/roadside/gather_worker.js: EVERY ROAD'S PIECES WORKED OUT OFF THE PAGE'S THREAD (index.js gather, some seconds of plain sums), joined square by square, and handed
// over a little at a time: all of it at once, 335 MB in tens of thousands of arrays, held the page up for half a second.
//   { buf }        the baked land's bytes, handed over (land.js parseLand) -> { got: { halos, dress, casts }, more: how many parts follow }
//   { next: true } -> { bags }, the next part            anything that fails -> { fault: message }
// The roads are read here from the same files the page reads, for a road carries functions and cannot be sent.
import { parseLand } from '../outside/land.js';
import { ROADS } from '../outside/network.js';
import { JOINS } from '../hub/roads_joins.js';
import { gather, join } from './index.js';
import { whole } from './lay.js';
import { markOf } from './skins.js';
const PART = 4e6;   // bytes in one part, and one bag at the least
let parts = [];
const bytes = (m) => Object.values(m).reduce((s, a) => s + a.byteLength, 0), buffers = (os) => [...new Set(os.flatMap((o) => Object.values(o).map((a) => a.buffer)))];
self.onmessage = (e) => {
  try {
    if (e.data.next) { const bags = parts.shift(); self.postMessage({ bags }, buffers(bags.map((b) => b.list[0]))); return; }
    const { bags, dress, ...rest } = whole(gather({ land: parseLand(e.data.buf), roads: [...ROADS, ...JOINS], mark: markOf })); let part = [], size = 0;
    for (const b of bags) { b.list = [join(b.list)]; b.joined = true; part.push(b); size += bytes(b.list[0]); if (size >= PART) { parts.push(part); part = []; size = 0; } } if (part.length) parts.push(part);
    self.postMessage({ got: { ...rest, dress }, more: parts.length }, [...new Set([...dress.values()].map((a) => a.buffer))]);
  } catch (err) { self.postMessage({ fault: (err && err.message) || String(err) }); }
};
