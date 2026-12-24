// app/home/world/roadside/ring/cars_find.js: WHICH OF THE PLAYER'S CARS STAND IN THE LOOP. Three are wanted; each is looked for in the hub's own car list by its folder and by
// its shown name. A car that is not installed is null, and whoever asks draws the plain one (cars_plain.js) in its place. Pure: no imports, reads nothing else.
//
//   WANT              the three keys, in the order they are looked for
//   findCars(list)    { mach6, typea, grx: each { id, by } or null, log: [string] }. list: the hub's cars, { id: the folder, name: the shown name, ... }; by: 'folder', 'name' or 'contains'
export const WANT = ['mach6', 'typea', 'grx'];

const FAMILY = 't180', plain = (v) => (typeof v === 'string' ? v.toLowerCase().replace(/[\s_-]+/g, '') : '');
const RULES = [   // the earliest that fits wins
  ['folder', (c, key) => c.folder.endsWith(FAMILY + key)],
  ['name', (c, key) => c.name === key || c.name === FAMILY + key],
  ['contains', (c, key) => c.folder.includes(key) || c.name.includes(key)],
];

export function findCars(list) {
  if (!Array.isArray(list)) throw new TypeError('findCars needs the list of cars');
  // only the list's own entries: an active version folded into its car (`active`) is never looked at. In plain order of the folder, so the outcome does not hang on the list's order
  const cars = list.filter((c) => c && typeof c.id === 'string' && c.id.trim()).map((c) => ({ id: c.id, folder: plain(c.id), name: plain(c.name) })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const found = Object.fromEntries(WANT.map((key) => [key, null])), taken = new Set(), log = [];
  // a rule is tried for all three before the next one is, so a loose fit for one key never takes the car that is an exact fit for another
  for (const [by, fits] of RULES) for (const key of WANT) { if (found[key]) continue; const c = cars.find((x) => !taken.has(x) && fits(x, key)); if (c) { found[key] = { id: c.id, by }; taken.add(c); } }
  for (const key of WANT) { const n = cars.filter((c) => RULES.some(([, fits]) => fits(c, key))).length, f = found[key];
    if (!f) log.push(n ? `${key}: none left, the ${n} that matched stand for another` : `${key}: none installed`);
    else if (n > 1) log.push(`${key}: chose ${f.id} by ${f.by}, ${n} matched`); }
  return { ...found, log };
}
