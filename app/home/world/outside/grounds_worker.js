// app/home/world/outside/grounds_worker.js: reads the desert floor's map beside the page: it is twelve million numbers, an eighth of a second in which the page would stand still.
//   the file's address -> { all } the picture's three layers, or { wrong }
import { plain, unpack, bushes } from './grounds_map.js';
self.onmessage = async ({ data }) => { try {
  const r = await fetch(data); if (!r.ok) throw new Error(`the grounds: grounds.bin answered ${r.status}`);
  let b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const all = plain(); unpack(b, all); bushes(all); self.postMessage({ all }, [all.buffer]); } catch (e) { self.postMessage({ wrong: String(e && e.message || e) }); } };
