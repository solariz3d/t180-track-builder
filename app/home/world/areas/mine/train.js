// app/home/world/areas/mine/train.js: THE LITTLE TRAIN that stopped one day and stayed: a small tank engine, its ore wagons, a van for the men. Each stands with the rails' top at 0 and runs toward +z.
//   engine(w)   wagon(w, { load, paint, seed, tipped })   van(w)      LONG: the metres of line each takes, buffer to buffer      cart(w, o)   a cart that was pushed by hand, on wheels of its own
import { word } from '../../props/index.js';
import { one } from './line.js';

const PI = Math.PI, sides = [-1, 1];
export const LONG = { engine: 5.9, wagon: 3.3, van: 5.6 };

// 5.4 m from beam to beam: a saddle tank over the boiler, four driven wheels, a cab open behind
export async function engine(w) { one(w, 'engine', { paint: 'old green', seen: 'black' }); w.afar(() => w.box('green', 1.4, 1, 2.3, 0, 1.3, 0.5)); }

// a steel tub on four small wheels. load: 0 empty to 1 heaped
export function wagon(w, { load = 0.8, paint = 'rusted', seed = 1, word: name = '' } = {}) { one(w, 'wagon', { paint, seen: 'tin' }); const at = 0.62 + 0.95 * (0.3 + 0.5 * load), half = 0.52 + 0.34 * (at - 0.62) / 0.95 - 0.02; if (load > 0) one(w, 'ore', { y: at, turn: seed % 2 ? PI : 0, size: [half, load, 1.27], seen: 'grey' });
  if (name) w.fine(() => { for (const k of sides) w.at(k * 0.735, 1.01, 0, k * PI / 2, () => w.at(0, 0, 0, { rx: 0.345 }, () => word(w, 'cream', name, 0.34, 0, 0, 0.012))); }); }

// the last of the train: a boarded van with a door at each end and a stove pipe
export async function van(w) { one(w, 'van', { paint: 'old mustard', seen: 'mustard' }); }

export function cart(w, { load = 0, paint = 'rusted' } = {}) { one(w, 'cart', { paint, seen: 'tin' }); if (load) one(w, 'ore', { y: 0.80, size: [0.36, 0.7 * load, 0.51], seen: 'grey' }); }
