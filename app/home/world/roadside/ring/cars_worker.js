// app/home/world/roadside/ring/cars_worker.js: THE CUTTING OF A CAR, off the page's thread (cars.js starts it, as a module). A car takes seconds to cut; here the one who
// walks never waits on it. Nothing of a car is kept here or written anywhere: it comes in, is cut, and goes back.
//   { id, shape, how }  ->  { id, ok: true, near, far, wheels, size, info }   (cars_cut.js cutCar(shape, how); every array handed over, not copied)
//   a failure answers { id, ok: false, message } and the worker goes on
import { cutCar } from './cars_cut.js';

self.onmessage = (e) => {
  const { id, shape, how } = e.data;
  try {
    const r = cutCar(shape, how);
    self.postMessage({ id, ok: true, ...r }, [r.near, r.far].flatMap((a) => [a.position.buffer, a.normal.buffer, a.extra.buffer, a.index.buffer]));
  } catch (err) {
    self.postMessage({ id, ok: false, message: (err && err.message) || String(err) });
  }
};
