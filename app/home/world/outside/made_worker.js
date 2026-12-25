// app/home/world/outside/made_worker.js: THE DESERT'S SUMS OFF THE PAGE'S THREAD, AND KEPT. What was worked out at an earlier opening is read from this PC's disk (kept/store.js) if it was made from just these
// sources and this land (kept/key.js); else it is worked out here, handed over, and kept for the next. The page is told the same either way. made_ask.js asks:
//   { ask: { seed, keep }, land: [URL] }    land: the files of the baked land   -> { first: { land, river, list, tiles, roads }, from: 'kept' | 'made' }     land: its bytes, opened; the rest: made.js firstOf
//                                                                               -> { sides: { halos, dress, casts }, more, from }     when it has them; more: how many parts of the bags follow
//   { next: true }                          -> { bags }, the next part: all of it at once, over 300 MB in tens of thousands of arrays, held the page up for half a second
//   anything that fails                     -> { fault: message }, and the page does its own sums
// By the time `sides` is told, all there is to keep is on the disk: the page may end this at any time after
import { pack, unpack } from '../kept/pack.js';
import { openStore } from '../kept/store.js';
import { keyOf } from '../kept/key.js';
import { openLand } from './landfile.js';
const PART = 4e6;   // bytes of the bags in one part, and one bag at the least
const FIRST = 'desert-first', SIDES = 'desert-sides';
const tell = (what, bytes) => { const { value, buffers } = unpack(bytes); self.postMessage({ ...what, ...value }, buffers); };
const read = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${String(url).split('/').pop()} answered ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
let parts = null, next = 0;   // parts(i): the i-th part's bytes

async function open({ ask, land: files }) {
  const pressed = await Promise.all(files.map(read)), store = openStore(), key = await keyOf({ code: [import.meta.url], data: pressed.map((b, i) => [`land ${i}`, b]), more: ask });
  // the sums' own code is only read in where it is needed: a second opening does without
  let made = null, land = null, beds = null; const sums = async (buf) => { made = made || await import('./made.js'); if (!land) { const { parseLand } = await import('./land.js'); land = parseLand(buf || await openLand(pressed), (await import('./ground.js')).mouthsHere()); } };
  const keptFirst = await store.read(FIRST, key, false), bytes = keptFirst && await keptFirst.part(0).catch((e) => { console.warn(`the desert is worked out again: ${e && e.message || e}`); return null; });
  if (bytes) tell({ from: 'kept' }, bytes);
  else { const buf = await openLand(pressed); await sums(buf); const got = made.firstOf({ land, ...ask }), out = pack({ first: { land: new Uint8Array(buf), ...got.kept } }); beds = got.beds; tell({ from: 'made' }, out); await keep(store, FIRST, key, [out]); }

  const keptSides = await store.read(SIDES, key);
  if (keptSides) { parts = (i) => keptSides.part(i + 1); tell({ from: 'kept', more: keptSides.count - 1 }, await keptSides.part(0)); return; }
  await sums(); const { bags, ...sides } = made.sidesOf({ land, beds }), all = [pack({ sides })]; let some = [], size = 0; const put = () => { if (some.length) all.push(pack({ bags: some })); some = []; size = 0; };
  for (let i = 0; i < bags.length; i++) { const b = bags[i]; bags[i] = null; some.push(b); size += Object.values(b.list[0]).reduce((s, a) => s + a.byteLength, 0); if (size >= PART) put(); } put();
  await keep(store, SIDES, key, all); parts = async (i) => { const b = all[i + 1]; all[i + 1] = null; return b; }; tell({ from: 'made', more: all.length - 1 }, all[0]);
}
async function keep(store, name, key, all) { const to = await store.write(name, key); if (!to) return; for (const b of all) if (!await to.add(b)) return; await to.done(); }

self.onmessage = async ({ data }) => { try { if (data.next) tell({}, await parts(next++)); else await open(data); } catch (e) { self.postMessage({ fault: (e && e.message) || String(e) }); } };
