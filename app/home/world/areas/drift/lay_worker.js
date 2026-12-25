// app/home/world/areas/drift/lay_worker.js: works the drift track's tar out once, beside the page and not in it. Started and read by index.js, which says about which point.
import { shapes } from './ribbon.js';
self.onmessage = (e) => { const all = shapes(e.data); self.postMessage(all, all.flatMap((q) => [q.pos, q.nor, q.lap, q.wear, q.side, q.index].map((a) => a.buffer))); };
