// app/home/world/outside/made_ask.js: THE PAGE'S SIDE OF made_worker.js.
//   askMade({ seed, keep }) -> { first, sides(rest), stop(), info() }, or null where there are no workers or it cannot be started
//     first         a promise of { land (its bytes, opened), river, list, tiles, roads }        sides(rest)   asked once, a promise of what stands beside the roads, its bags with it. They come a part at a time, rest() awaited before each: a frame let through
//     info()        { first, sides }: 'kept' or 'made', null before it is told                 stop()        ends the worker, and with it whatever was still to come
// Where nothing is kept the worker asks for a second one of itself, and the page starts it and ends it (made_worker.js `beside`). Asked for as early as can be: it works beside the page while the hub's own building goes up. What fails is told by the promise it fails, and the page does those sums itself
import { HALVES } from './landfile.js';
export const SEED = 51, KEEP = 90;   // the desert's own: its scatter's dice, and m clear round the hub

export function askMade({ seed = SEED, keep = KEEP } = {}) {
  if (typeof Worker === 'undefined') return null;
  const start = () => new Worker(new URL('./made_worker.js', import.meta.url), { type: 'module' }); let w, second = null; try { w = start(); } catch (e) { console.error(`the desert's worker did not start: ${e && e.message || e}`); return null; }
  const info = { first: null, sides: null }, waits = {}, promise = (name) => { const p = new Promise((yes, no) => { waits[name] = { yes, no }; }); p.catch(() => {}); return p; };
  const endSecond = () => { if (second) second.terminate(); second = null; };
  const startSecond = (port) => { const failed = (e) => { endSecond(); if (!over) w.postMessage({ alone: e && e.message || 'it did not start' }); }; try { second = start(); second.onerror = failed; second.postMessage({ half: port }, [port]); } catch (e) { failed(e); } };
  let over = false; const end = (e) => { if (over) return; over = true; w.terminate(); endSecond(); for (const k in waits) waits[k].no(e); };
  const first = promise('first'), head = promise('sides');
  w.onmessage = ({ data }) => { if (over) return; if (data.beside) startSecond(data.beside); else if (data.fault) end(new Error(data.fault)); else if (data.first) { endSecond(); info.first = data.from; waits.first.yes(data.first); } else if (data.sides) { info.sides = data.from; waits.sides.yes(data); } else waits.next.yes(data.bags); };
  w.onerror = (e) => end(new Error(e.message || 'the worker did not start'));
  w.postMessage({ ask: { seed, keep }, land: HALVES.map((n) => new URL(`./${n}`, import.meta.url).href) });
  const sides = async (rest = async () => {}) => { const { sides: got, more } = await head, bags = []; for (let i = 0; i < more; i++) { await rest(); if (over) throw new Error('closed'); const p = promise('next'); w.postMessage({ next: true }); bags.push(...await p); } end(new Error('done')); return { ...got, bags }; };
  return { first, sides, stop: () => end(new Error('closed')), info: () => ({ ...info }) };
}
