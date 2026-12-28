// smallworker.js: opens the builder's small map and the land beside the page (smallfile.js), so that no frame waits for it. Told { small, land }: the addresses of the small map's folder and of the land's parts. Answers { made } or { wrong }.
import { openSmall, heightsOf } from './smallfile.js';
import { openLand } from '../home/world/outside/landfile.js';
import { parseLand } from '../home/world/outside/land.js';

const get = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u.split('/').pop()} is not here (${r.status})`); return r; };
self.onmessage = async ({ data: { small, land } }) => {
  try {
    const { files } = await (await get(new URL('small.json', small).href)).json(), ground = Promise.all(land.map(get)).then(openLand); ground.catch(() => {});
    const parts = await Promise.all(files.map(async (f) => (await get(new URL(f, small).href)).arrayBuffer())), s = openSmall(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    const buffer = await ground, { heights, tiles } = heightsOf(parseLand(buffer), s), { head, chunks, vertices, index, lines, ground: picture } = s, made = { head, chunks, vertices, index, lines, picture, heights, tiles, land: buffer };
    self.postMessage({ made }, [vertices.buffer, index.buffer, lines.buffer, picture.buffer, heights.buffer, buffer]);
  } catch (e) { self.postMessage({ wrong: String((e && e.message) || e) }); }
};
