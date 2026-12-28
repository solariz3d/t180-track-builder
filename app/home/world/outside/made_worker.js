// app/home/world/outside/made_worker.js: THE DESERT'S SUMS OFF THE PAGE'S THREAD, AND KEPT. What was worked out at an earlier opening is read from this PC's disk (kept/store.js) if it was made from just these
// sources and this land (kept/key.js); else it is worked out here, handed over, and kept for the next. The page is told the same either way. made_ask.js asks:
//   { ask: { seed, keep }, land: [URL] }    land: the files of the baked land   -> { first: { land, river, list, tiles, roads }, from: 'kept' | 'made' }     land: its bytes, opened; the rest: made.js firstOf
//                                                                               -> { sides: { halos, dress, casts }, now, later, key, from }     when it has them. now: how many parts have the bags that are needed at once; later: made.js toldOf each of the others
//   { next: 'now' | 'later' }               -> { bags, left }, the next few of those: all at once, over 300 MB in tens of thousands of arrays, held the page up for half a second. left: how many parts there are still
// On the disk (SIDES, under `key`) lie the sides, the parts of `now`, and then each of `later` in a part of its own, so the page can read one when the eye comes near (made_ask.js)
//   anything that fails                     -> { fault: message }, and the page does its own sums
//   { half: port }                         a second worker of this same file (so all it reads is in the key already): on the port it is asked { ask, buf } -> { bytes }, made.js wildOf packed, or { fault }
// Where nothing is kept the first part is worked out by two, a half each. This worker says { beside: port } and the PAGE starts the second one and hands it the port: the built app does not answer a worker
// that asks for another worker's file (ERR_ABORTED; a fetch of the same file is answered). { alone: why } from the page: it did not start, and both halves are made here
// By the time `sides` is told, all there is to keep is on the disk: the page may end this at any time after
import { pack, unpack } from '../kept/pack.js';
import { openStore } from '../kept/store.js';
import { keyOf } from '../kept/key.js';
import { openLand } from './landfile.js';
import { firstFrom } from './halves.js';
const PART = 4e6;   // bytes of the bags in one part, and one bag at the least
const FIRST = 'desert-first', SIDES = 'desert-sides';   // (made_ask.js reads SIDES by its name)
// the first part, out of its two halves: [{ land, paved }, wildOf's], each as it is kept
const tellFirst = (from, halves) => { const [a, b] = halves.map(unpack), { land, paved } = a.value; self.postMessage({ first: { land, ...firstFrom(b.value, { paved }) }, from }, [...a.buffers, ...b.buffers]); };
const landOf = async (buf) => { const [{ parseLand }, { mouthsHere }] = await Promise.all([import('./land.js'), import('./ground.js')]); return parseLand(buf, mouthsHere()); };
const wildHere = async (land, ask) => pack((await import('./made.js')).wildOf({ land, ...ask }));
// called before the land is opened, so that the second one starts meanwhile: give(buf) sends it the land, bytes is a promise of its half
let alone = null; const callBeside = (ask) => { const { port1: line, port2 } = new MessageChannel(), bytes = new Promise((yes, no) => { alone = (why) => no(new Error(why)); line.onmessage = ({ data }) => { line.close(); if (data.fault) no(new Error(data.fault)); else yes(data.bytes); }; });
  self.postMessage({ beside: port2 }, [port2]); return { bytes, give: (buf) => { const own = buf.slice(0); line.postMessage({ ask, buf: own }, [own]); } }; };
const answerHalf = (line) => { line.onmessage = async ({ data: { ask, buf } }) => { try { const bytes = await wildHere(await landOf(buf), ask); line.postMessage({ bytes }, [bytes.buffer]); } catch (e) { line.postMessage({ fault: (e && e.message) || String(e) }); } }; };
const read = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${String(url).split('/').pop()} answered ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
let part = null, to = {};   // part(i): the i-th part's bytes; to: of 'now' and of 'later', [the next one, the one after the last]
const tellSides = (from, key, bytes, get) => { const { value, buffers } = unpack(bytes), { now, later } = value; part = get; to = { now: [1, 1 + now], later: [1 + now, 1 + now + later.length] }; self.postMessage({ ...value, key, from }, buffers); };
// as many of them as make PART bytes
const tellNext = async (what) => { const at = to[what], bags = [], buffers = []; let size = 0; while (at[0] < at[1] && size < PART) { const bytes = await part(at[0]++), got = unpack(bytes); size += bytes.length; for (const b of got.value.bags) bags.push(b); for (const b of got.buffers) buffers.push(b); } self.postMessage({ bags, left: at[1] - at[0] }, buffers); };

async function open({ ask, land: files }) {
  const pressed = await Promise.all(files.map(read)), store = openStore(), key = await keyOf({ code: [import.meta.url], data: pressed.map((b, i) => [`land ${i}`, b]), more: ask });
  // the sums' own code is only read in where it is needed: a second opening does without
  let made = null, land = null, beds = null; const sums = async (buf) => { made = made || await import('./made.js'); if (!land) land = await landOf(buf || await openLand(pressed)); };
  const keptFirst = await store.read(FIRST, key, false), halves = keptFirst && await Promise.all([0, 1].map((i) => keptFirst.part(i))).catch((e) => { console.warn(`the desert is worked out again: ${e && e.message || e}`); return null; });
  if (halves) tellFirst('kept', halves);
  else { const second = callBeside(ask), beside = second.bytes.catch((e) => { console.warn(`the desert is worked out by one thread, not two: ${e && e.message || e}`); return null; }), buf = await openLand(pressed); second.give(buf);
    await sums(buf); const got = made.tarOf({ land }), mine = pack({ land: new Uint8Array(buf), paved: got.paved }); beds = got.beds; const both = [mine, await beside || await wildHere(land, ask)]; tellFirst('made', both); await keep(store, FIRST, key, both); }

  const keptSides = await store.read(SIDES, key);
  if (keptSides) { tellSides('kept', key, await keptSides.part(0), keptSides.part); return; }
  await sums(); const { bags, ...sides } = made.sidesOf({ land, beds }), { now, later } = made.apart(bags), all = [null]; bags.length = 0; let some = [], size = 0; const put = () => { if (some.length) all.push(pack({ bags: some })); some = []; size = 0; };
  for (const b of now) { some.push(b); size += Object.values(b.list[0]).reduce((s, a) => s + ((a && a.byteLength) || 0), 0); if (size >= PART) put(); } put(); const n = all.length - 1, told = later.map(made.toldOf);
  for (let i = 0; i < later.length; i++) { all.push(pack({ bags: [later[i]] })); later[i] = null; } all[0] = pack({ sides, now: n, later: told });
  await keep(store, SIDES, key, all); tellSides('made', key, all[0], async (i) => { const b = all[i]; all[i] = null; return b; });
}
async function keep(store, name, key, all) { const to = await store.write(name, key); if (!to) return; for (const b of all) if (!await to.add(b)) return; await to.done(); }

self.onmessage = async ({ data }) => { try { if (data.half) answerHalf(data.half); else if (data.alone) alone(data.alone); else if (data.next) await tellNext(data.next); else await open(data); } catch (e) { self.postMessage({ fault: (e && e.message) || String(e) }); } };
