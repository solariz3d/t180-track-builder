// app/home/world/outside/grounds_ask.js: opens the desert floor's map (grounds.bin) beside the page, by grounds_worker.js, into the one picture of grounds.js.
// A file of its own: grounds.js is among the sources the kept desert is known by (kept-world.test.js), and those start no worker by its address, for what such a one does would not be seen there.
//   openGrounds() -> a promise: the picture is in
import { map } from './grounds.js';

export const openGrounds = () => new Promise((done, fail) => { const w = new Worker(new URL('./grounds_worker.js', import.meta.url), { type: 'module' }), end = (f, v) => { w.terminate(); f(v); };
  w.onmessage = ({ data }) => { if (data.wrong) return end(fail, new Error(data.wrong)); map.image.data = data.all; map.needsUpdate = true; end(done); };
  w.onerror = (e) => end(fail, new Error(`the grounds: the worker failed: ${e.message || 'it did not start'}`)); w.postMessage(new URL('./grounds.bin', import.meta.url).href); });
