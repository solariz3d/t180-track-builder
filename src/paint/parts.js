// parts.js: WHAT EACH PIECE OF A CAR IS, in words a person uses, the same words in the same order on every car.
//
//   carParts(car) -> [{ key, word, body, looks: [{ key, material, picture, pieces: [mesh name], alone, aloneMaterial }] }]      car: kn5car.js readCar's
//       a part the car has not got is not in the list. A LOOK is one material with one picture inside one part; alone: no other part wears that picture;
//       aloneMaterial: no other part wears that material. picture '' where a material shows none. The body's looks are in the order of what is painted most:
//       the first is the paint, the second its second colour. Every shown piece is in one look.
//   PARTS -> [[key, word]]          the eleven, in their order
//
// No car is known by name. A piece is told by the first of these that says something:
//   1 where it hangs in the car's own tree: under the steering wheel's dummy, a wheel's, a corner's (the names the game itself moves them by);
//   2 its own name, then the names above it, in the makers' words (English, and the Spanish and shorthand they mix in);
//   3 what its material is called;
//   4 where it lies: in a corner, round the steering wheel, or behind the seat on the middle line.
// What nothing tells is Trim.
'use strict';
const { PaintError } = require('./errors.js');
const { assemblyOf, shownPictures } = require('../../app/home/world/kn5car.js');

const PARTS = [['body', 'Body'], ['wheels', 'Wheels'], ['tyres', 'Tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['steering wheel', 'Steering wheel'], ['cockpit', 'Seat and cockpit'], ['glass', 'Glass'], ['lamps', 'Lamps'], ['engine', 'Engine'], ['trim', 'Trim']];

// a name in plain words: "TaillightRim_SUB0" -> "taillight rim"; the corner, the number and the exporter's tail are no words
const words = (s) => String(s || '').replace(/_SUB\d+/gi, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[^a-zA-Z]+/g, ' ').replace(/ (LF|RF|LR|RR|L|R)(?= |$)/g, '').trim().toLowerCase();
const LAMP = /lights?\b|\blamp|bulb|reflector|\bled\b|\bfaros?\b|brake ?glass/, BRAKE = /brakes?\b|\bcall?iper|\bdis[ck]s?\b|\bfrenos?\b/, TYRE = /tyre|\btires?\b|neumatico/, RIM = /\brims?\b|\bllantas?\b/;
const COCKPIT = /cockpit|\bseats?\b|couch|headrest|cushion|\bdash|gauge|\bmirror|\bswitch|\bbuttons?\b|\bboton|\blabels?\b|\bscreen|display|\binterior|\bdriver\b|\bsteer|quick ?save|\bpedal|\bbelts?\b|harness/;
const SUSPENSION = /\bsusp|\barms?\b|\bshocks?\b|\bstruts?\b|damper|wishbone|\bhubs?\b|\baxle|drive ?shaft|\bjack\b/, ENGINE = /turbin|engine|motor|exhaust|escape|thruster|nozzle|silencer|afterburn|\bpip(e|es|ing)\b|mechanic|heat ?shield/;
const CLEAR = /glass|windshield|windscreen|\bvisor|canopy|cristal/, FABRIC = /fabric|leather|cuero|\btela\b/, BODYWORK = /\b(body|wings?|fins?|skirts?|cowls?|fender|bonnet|bumper)\b/;
const PAINTED = /paint|\bbody|livery|\bskin|carroceria/, BARE = /metal|chrome|carbon|glass|rubber|fabric|plastic|\bao\b/;

/** the first part one name speaks of, or null; clear: the piece can be seen through, or its material is called a glass */
function named(s, clear) {
  if (LAMP.test(s)) return 'lamps'; if (BRAKE.test(s)) return 'brakes'; if (COCKPIT.test(s)) return 'cockpit'; if (SUSPENSION.test(s)) return 'suspension'; if (ENGINE.test(s)) return 'engine';
  if (TYRE.test(s)) return 'tyres'; if (clear && CLEAR.test(s)) return 'glass'; return null;
}
function boxOf(m) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], p = m.positions; for (let i = 0; i < p.length; i++) { const a = i % 3; if (p[i] < lo[a]) lo[a] = p[i]; if (p[i] > hi[a]) hi[a] = p[i]; } return { lo, hi, mid: lo.map((v, a) => (v + hi[a]) / 2), size: lo.map((v, a) => hi[a] - v) }; }
function areaOf(m) { const p = m.positions, x = m.indices; let s = 0; for (let t = 0; t < x.length; t += 3) { const [a, b, c] = [3 * x[t], 3 * x[t + 1], 3 * x[t + 2]], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]; s += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return s; }
const pictureOf = (mat) => { const worn = shownPictures(mat), one = worn.find((s) => s.slot === 'txDetail') || worn.find((s) => s.slot === 'txDiffuse'); return one ? one.texture : ''; };

function carParts(car) {
  if (!car || !Array.isArray(car.meshes) || !Array.isArray(car.materials) || !Array.isArray(car.dummies)) throw new PaintError('NO_CAR', 'carParts: a car from readCar is needed');
  const { tagOf, corners } = assemblyOf(car), wheels = corners.filter((c) => c.wheel).map((c) => c.wheel);
  const shown = car.meshes.filter((m) => m.visible).map((m) => {
    const mat = car.materials[m.material]; if (!mat) throw new PaintError('NO_CAR', `the mesh ${m.name} has no material`);
    const above = String(m.path || '').split('/').filter((s) => s && !/\.fbx/i.test(s) && s !== m.name).reverse();
    return { m, mat, picture: pictureOf(mat), tag: tagOf(m), above, area: areaOf(m), ...boxOf(m) };
  });
  const isPaint = paintOf(shown), helm = shown.filter((q) => steers(q)), wheel = helm.length ? join(helm) : null;
  // the tyre is what stands farthest from its axle, whatever it is called: of a corner's own pieces those that reach the farthest one's edge
  const far = [0, 0, 0, 0]; for (const q of shown) if (q.tag >= 1 && q.tag <= 4) far[q.tag - 1] = Math.max(far[q.tag - 1], q.size[1]);
  const says = (q) => {
    const name = words(q.m.name), mat = words(q.mat.name), all = [name, ...q.above.map(words)], clear = CLEAR.test(mat) || !!q.m.transparent;
    if (steers(q)) return 'steering wheel';
    if (q.tag >= 1 && q.tag <= 4) return BRAKE.test(mat) || BRAKE.test(name) ? 'brakes' : TYRE.test(mat) || q.size[1] > 0.97 * far[q.tag - 1] ? 'tyres' : 'wheels';
    if (q.tag > 4 || q.above.some((s) => /^SUSP_(LF|RF|LR|RR)$/i.test(s))) return all.some((s) => BRAKE.test(s)) || BRAKE.test(mat) ? 'brakes' : RIM.test(name) ? 'wheels' : 'suspension';
    for (const s of all) { const p = named(s, clear); if (p) return p === 'lamps' && (inCockpit(q) || all.some((t) => /cockpit/.test(t))) ? 'cockpit' : p; }
    const p = named(mat, clear); if (p && p !== 'cockpit') return p;
    if (isPaint(q.mat, q.picture)) return 'body';
    if (all.some((s) => BODYWORK.test(s)) && !/_SUB\d+$/i.test(q.m.name)) return 'body';
    if (inCockpit(q)) return 'cockpit'; if (FABRIC.test(mat) && q.size[0] < 0.9) return 'cockpit'; if (p && q.size[0] < 0.9) return p;
    if (inCorner(q)) return 'suspension';
    return 'trim';
  };
  const inCockpit = (q) => !!wheel && [0.45, 0.4, 0.55].every((r, a) => q.lo[a] >= wheel.mid[a] - r && q.hi[a] <= wheel.mid[a] + r);
  const inCorner = (q) => wheels.some((w) => Math.abs(q.mid[0] - w.o[0]) < 0.35 && Math.abs(q.mid[2] - w.o[2]) < 0.35 && q.size[0] < 0.8 && q.size[2] < 0.8);

  const by = new Map(PARTS.map(([key]) => [key, new Map()]));
  for (const q of shown) {
    const part = says(q), key = `${part}|${q.mat.name.toLowerCase()}|${q.picture.toLowerCase()}`, looks = by.get(part);
    if (!looks.has(key)) looks.set(key, { key, material: q.mat.name, picture: q.picture, pieces: [], area: 0 }); const l = looks.get(key); l.pieces.push(q.m.name); l.area += q.area;
  }
  const wearers = (of) => { const w = new Map(); for (const [part, looks] of by) for (const l of looks.values()) { const k = l[of].toLowerCase(); if (!w.has(k)) w.set(k, new Set()); w.get(k).add(part); } return w; }, pictures = wearers('picture'), materials = wearers('material');
  return PARTS.filter(([key]) => by.get(key).size).map(([key, word]) => ({ key, word, body: key === 'body', looks: [...by.get(key).values()].sort((a, b) => b.area - a.area)
    .map(({ area, ...l }) => ({ ...l, alone: !!l.picture && pictures.get(l.picture.toLowerCase()).size === 1, aloneMaterial: materials.get(l.material.toLowerCase()).size === 1 })) }));
}
const steers = (q) => [q.m.name, ...q.above].some((s) => /^STEER_/i.test(s));
const join = (list) => { const lo = [0, 1, 2].map((a) => Math.min(...list.map((q) => q.lo[a]))), hi = [0, 1, 2].map((a) => Math.max(...list.map((q) => q.hi[a]))); return { lo, hi, mid: lo.map((v, a) => (v + hi[a]) / 2) }; };
/** which materials are the body's paint: what is called so, and what covers most of the car and is no metal, glass or cloth by its name */
function paintOf(shown) {
  const of = new Map(); for (const q of shown) if (!q.tag && !steers(q) && !q.m.transparent) of.set(q.mat, (of.get(q.mat) || 0) + q.area);
  const most = [...of].filter(([mat]) => !BARE.test(words(mat.name))).sort((a, b) => b[1] - a[1])[0];
  return (mat, picture) => (most && mat === most[0]) || (PAINTED.test(words(mat.name)) && !/^body (metal|chrome)/.test(words(mat.name))) || PAINTED.test(words(picture.replace(/\.\w+$/, ''))) || (mat.samplers.some((s) => s.name === 'txDetail' && s.texture === picture) && !BARE.test(words(mat.name)));
}

module.exports = { carParts, PARTS };
