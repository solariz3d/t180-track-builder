// app/home/world/farcars_worker.js: the gathering of a car for far off (farcars_cut.js), off the page's thread. { id, car, how } -> { id, ok, shape } | { id, ok: false, message }
import { farShape } from './farcars_cut.js';
self.onmessage = (e) => {
  const { id, car, how } = e.data;
  try { const s = farShape(car, how); self.postMessage({ id, ok: true, shape: s }, [s.position, s.normal, s.color, s.surface, s.index].map((a) => a.buffer)); }
  catch (err) { self.postMessage({ id, ok: false, message: (err && err.message) || String(err) }); }
};
