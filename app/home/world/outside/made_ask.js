// app/home/world/outside/made_ask.js: THE PAGE'S SIDE OF made_worker.js.
//   askMade({ seed, keep }) -> { first, sides(rest), stop(), info() }, or null where there are no workers or it cannot be started
//     first         a promise of { land (its bytes, opened), river, list, tiles, roads }        sides(rest)   asked once, a promise of what stands beside the roads, its bags with it. They come a part at a time, rest() awaited before each: a frame let through
//     info()        { first, sides }: 'kept' or 'made', null before it is told                 stop()        ends the worker, and with it whatever was still to come
// Where nothing is kept the worker asks for a second one of itself, and the page starts it and ends it (made_worker.js `beside`). Asked for as early as can be: it works beside the page while the hub's own building goes up. What fails is told by the promise it fails, and the page does those sums itself
import { HALVES } from './landfile.js';
import { openStore } from '../kept/store.js';
import { unpack } from '../kept/pack.js';
const SIDES = 'desert-sides';   // the name made_worker.js keeps them under
export const SEED = 51, KEEP = 90;   // the desert's own: its scatter's dice, and m clear round the hub

export function askMade({ seed = SEED, keep = KEEP } = {}) {
  if (typeof Worker === 'undefined') return null;
  const start = () => new Worker(new URL('./made_worker.js', import.meta.url), { type: 'module' }); let w, second = null; try { w = start(); } catch (e) { console.error(`the desert's worker did not start: ${e && e.message || e}`); return null; }
  const info = { first: null, sides: null }, waits = {}, promise = (name) => { const p = new Promise((yes, no) => { waits[name] = { yes, no }; }); p.catch(() => {}); return p; };
  const endSecond = () => { if (second) second.terminate(); second = null; };
  const startSecond = (port) => { const failed = (e) => { endSecond(); if (!over) w.postMessage({ alone: e && e.message || 'it did not start' }); }; try { second = start(); second.onerror = failed; second.postMessage({ half: port }, [port]); } catch (e) { failed(e); } };
  let over = false; const end = (e) => { if (over) return; over = true; w.terminate(); endSecond(); for (const k in waits) waits[k].no(e); };
  const first = promise('first'), head = promise('sides');
  w.onmessage = ({ data }) => { if (over) return; if (data.beside) startSecond(data.beside); else if (data.fault) end(new Error(data.fault)); else if (data.first) { endSecond(); info.first = data.from; waits.first.yes(data.first); } else if (data.sides) { info.sides = data.from; waits.sides.yes(data); } else waits.next.yes(data); };
  w.onerror = (e) => end(new Error(e.message || 'the worker did not start'));
  w.postMessage({ ask: { seed, keep }, land: HALVES.map((n) => new URL(`./${n}`, import.meta.url).href) });
  // kept: true for a page that reads what is seen from close by from this PC's disk as the eye comes near (roadside/index.js), and holds none of it before: got.later is then { list, read(i) }.
  // Where nothing could be kept, or for a page that does not ask, all of it is among the bags
  const sides = async (rest = async () => {}, { kept = false } = {}) => { const { sides: got, now, later, key } = await head, bags = [], take = async (what, left) => { while (left) { await rest(); if (over) throw new Error('closed'); const p = promise('next'); w.postMessage({ next: what }); const some = await p; left = some.left; for (const b of some.bags) bags.push(b); } };
    await take('now', now); const read = kept && later.length ? await openKept({ key, from: 1 + now, count: later.length, again: () => remade({ seed, keep }, later.length) }) : null; if (over) throw new Error('closed'); if (!read) await take('later', later.length); end(new Error('done')); return { ...got, bags, later: read ? { list: later, read } : null }; };
  return { first, sides, stop: () => end(new Error('closed')), info: () => ({ ...info }) };
}

// THE COPY ON THE DISK, READ A PIECE AT A TIME. A piece is checked as it is read (kept/store.js). One that cannot be read is asked for once more from the file opened anew. Then all of it is worked out again by a worker,
// as at a first opening, and from there on the pieces come out of the page's own memory: whatever became of the disk, what stands beside the roads comes. Only if that fails too does read(i) throw
export async function openKept({ key, from, count, again, store = openStore() }) {
  let file = await store.read(SIDES, key, false), making = null; if (!file || file.count !== from + count) return null;
  const piece = async (i) => unpack(await file.part(from + i)).value.bags[0].list[0], anew = async () => { const f = await store.read(SIDES, key, false); if (!f) throw new Error('the copy is gone'); file = f; };
  return async (i) => { if (making) return { ...(await making)[i] }; try { return await piece(i); } catch (e) { console.warn(`a piece beside the roads is read again: ${e && e.message || e}`); }
    try { await anew(); return await piece(i); } catch (e) { console.warn(`what stands beside the roads is worked out again: ${e && e.message || e}`); } return { ...(await (making ||= again()))[i] }; };
}
// the pieces themselves, in their order: they come after all that is needed at once
const remade = async (ask, count) => { const m = askMade(ask); if (!m) throw new Error('no worker'); try { await m.first; const { bags } = await m.sides(); return bags.slice(bags.length - count).map((b) => b.list[0]); } finally { m.stop(); } };
