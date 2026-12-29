// parts.js: WHAT EACH PIECE OF A CAR IS, in words a person uses, the same words in the same order on every car.
//
//   carParts(car) -> [{ key, word, body, looks: [{ key, thing, thingWord, material, picture, pieces: [mesh name], alone, aloneMaterial }] }]      car: kn5car.js readCar's
//       a part the car has not got is not in the list. A THING is what somebody painting the car would want in another colour than
//       what is beside it (the pipes, the turbine): thing its key, thingWord its word; the four corners are one thing, and the things stand in one order. A LOOK is one
//       material with one picture inside one thing, its key part|thing|material|picture; alone: no other part wears that picture;
//       aloneMaterial: no other part wears that material. picture '' where a material shows none. Inside a thing the looks are in the order of what is painted
//       most: the body's first look is the paint. Every shown piece is in one look.
//   PARTS -> [[key, word]]          the eleven, in their order
//
// No car is known by name. A piece is told by the first of these that says something:
//   1 where it hangs in the car's own tree: under the steering wheel's dummy, a wheel's, a corner's (the names the game itself moves them by);
//   2 its own name, then the names above it, in the makers' words (English, and the Spanish and shorthand they mix in);
//   3 what its material is called;
//   4 where it lies and what it matches: round the steering wheel, over a lamp, along the windscreen's edge; and for what is only called a cube or a cylinder,
//     in a corner, across an axle, or in the long bundle behind the seat.
// What nothing tells is Trim.
'use strict';
const { PaintError } = require('./errors.js');
const { assemblyOf, shownPictures } = require('../../app/home/world/kn5car.js');

const PARTS = [['body', 'Body'], ['wheels', 'Wheels'], ['tyres', 'Tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['steering wheel', 'Steering wheel'], ['cockpit', 'Seat and cockpit'], ['glass', 'Glass'], ['lamps', 'Lamps'], ['engine', 'Engine'], ['trim', 'Trim']];

// the things of each part, in their order; the first is what a piece is when nothing says more
const THINGS = { body: ['Body', 'Second colour', 'Wings and fins'], wheels: ['Rims', 'Wheel caps'], tyres: ['Tyres'], brakes: ['Discs', 'Calipers'], suspension: ['Wheel covers', 'Arms', 'Struts'], 'steering wheel': ['Wheel', 'Buttons', 'Display', 'Column'],
  cockpit: ['Tub', 'Seat', 'Dash', 'Switches', 'Mirrors'], glass: ['Windshield'], lamps: ['Front lamps', 'Rear lamps', 'Lamp housings'], engine: ['Turbine', 'Pipes', 'Exhaust'], trim: ['Trim', 'Windshield frame', 'Intakes', 'Grilles', 'Floor'] };

// a name in plain words: "TaillightRim_SUB0" -> "taillight rim"; the corner, the number and the exporter's tail are no words
const words = (s) => String(s || '').replace(/_SUB\d+/gi, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[^a-zA-Z]+/g, ' ').replace(/ (LF|RF|LR|RR|L|R)(?= |$)/g, '').trim().toLowerCase();
const LAMP = /lights?\b|\blamp|bulb|reflector|\bled\b|\bfaros?\b|brake ?glass/, BRAKE = /brakes?\b|\bcall?iper|\bdis[ck]s?\b|\bfrenos?\b/, TYRE = /tyre|\btires?\b|neumatico/, RIM = /\brims?\b|\bllantas?\b/;
const COCKPIT = /cockpit|\bseats?\b|couch|headrest|cushion|\bdash|gauge|\bmirror|\bswitch|\bbuttons?\b|\bboton|\blabels?\b|\bscreen|display|\binterior|\bdriver\b|\bsteer|quick ?save|\bpedal|\bbelts?\b|harness/;
const SUSPENSION = /\bsusp|\barms?\b|\bshocks?\b|\bstruts?\b|damper|wishbone|\bhubs?\b|\baxle|drive ?shaft|\bjack\b/, ENGINE = /turbin|engine|motor|exhaust|escape|thruster|nozzle|silencer|afterburn|\bpip(e|es|ing)\b|mechanic|heat ?shield/;
const CLEAR = /glass|windshield|windscreen|\bvisor|canopy|cristal/, FABRIC = /fabric|leather|cuero|\btela\b/, WING = /\b(wings?|fins?|skirts?|cowls?|fenders?|bonnet|bumper)\b/;
const SHAPE = /^(cilindro|cubo|plano|esfera|circulo|varios|cylinder|cube|plane|sphere|circle|empty|obje[ck]?to?| )*$/;   // a name that says only what the maker began with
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
  for (const q of shown) { q.name = words(q.m.name); q.stuff = words(q.mat.name); q.all = [q.name, ...q.above.map(words)]; q.clear = CLEAR.test(q.stuff) || !!q.m.transparent; q.plain = q.all.every((s) => SHAPE.test(s)); }
  const isPaint = paintOf(shown), helm = shown.filter((q) => steers(q)), wheel = helm.length ? join(helm) : null;
  // the tyre is what stands farthest from its axle, whatever it is called: of a corner's own pieces those that reach the farthest one's edge
  const far = [0, 0, 0, 0]; for (const q of shown) if (q.tag >= 1 && q.tag <= 4) far[q.tag - 1] = Math.max(far[q.tag - 1], q.size[1]);
  // what the tree and the names say
  const told = (q) => {
    if (steers(q)) return 'steering wheel';
    if (q.tag >= 1 && q.tag <= 4) return BRAKE.test(q.stuff) || BRAKE.test(q.name) ? 'brakes' : TYRE.test(q.stuff) || q.size[1] > 0.97 * far[q.tag - 1] ? 'tyres' : 'wheels';
    if (q.tag > 4 || q.above.some((s) => /^SUSP_(LF|RF|LR|RR)$/i.test(s))) return q.all.some((s) => BRAKE.test(s)) || BRAKE.test(q.stuff) ? 'brakes' : RIM.test(q.name) ? 'wheels' : 'suspension';
    for (const s of q.all) { const p = named(s, q.clear); if (p) return p === 'lamps' && (inCockpit(q) || q.all.some((t) => /cockpit/.test(t))) ? 'cockpit' : p; if (CLEAR.test(s) && !q.clear) return named(q.stuff, false) || 'trim'; }   // (a windscreen's frame, unless its material says more)
    const p = named(q.stuff, q.clear); return p === 'cockpit' && q.size[0] > 0.9 ? null : p;
  };
  const inCockpit = (q) => !!wheel && [0.45, 0.4, 0.55].every((r, a) => q.lo[a] >= wheel.mid[a] - r && q.hi[a] <= wheel.mid[a] + r);
  for (const q of shown) q.part = told(q);
  // a glass that lies over a lamp and not before the driver is the lamp's
  const lamps = shown.filter((q) => q.part === 'lamps'); if (wheel) for (const q of shown) if (q.part === 'glass' && (q.lo[2] > wheel.mid[2] + 0.3 || q.hi[2] < wheel.mid[2] - 0.3) && lamps.some((l) => [0, 1, 2].every((a) => q.lo[a] <= l.hi[a] + 0.02 && q.hi[a] >= l.lo[a] - 0.02))) q.part = 'lamps';
  // what the names leave open: where it lies
  const like = (q, list, d) => list.some((o) => [0, 1, 2].every((a) => Math.abs(q.lo[a] - o.lo[a]) < d && Math.abs(q.hi[a] - o.hi[a]) < d)), within = (q, o, slack) => [0, 1, 2].every((a) => q.lo[a] >= o.lo[a] - slack[a] && q.hi[a] <= o.hi[a] + slack[a]);
  const lit = shown.filter((q) => q.part === 'lamps'), panes = shown.filter((q) => q.part === 'glass'), painted = new Map(); for (const q of shown) painted.set(q.mat, (painted.get(q.mat) || 0) + q.area);
  const tubs = wheel ? shown.filter((q) => !q.tag && !isPaint(q.mat, q.picture) && q.size[0] < 0.9 && q.size[1] > 0.3 && q.size[2] > 0.9 && [0, 1, 2].every((a) => q.lo[a] < wheel.mid[a] && q.hi[a] > wheel.mid[a])) : [];
  const middle = (q) => Math.abs(q.mid[0]) < 0.05, axles = wheels.map((w) => w.o[2]), back = Math.min(...axles), front = Math.max(...axles);
  const corner = (q) => wheels.some((w) => Math.abs(q.mid[0] - w.o[0]) < 0.45 && Math.abs(q.mid[2] - w.o[2]) < 0.35 && q.size[0] < 0.8 && q.size[2] < 0.8) || (middle(q) && q.size[0] > 0.8 && ((q.size[2] < 0.6 && q.size[1] > 0.1 && axles.some((z) => Math.abs(q.mid[2] - z) < 0.1)) || (Math.abs(q.lo[2] - back) < 0.3 && Math.abs(q.hi[2] - front) < 0.3)));
  const bundle = shown.filter((q) => !q.part && q.plain && wheel && middle(q) && !isPaint(q.mat, q.picture) && q.mid[2] < wheel.mid[2] - 0.9 && q.hi[2] > wheel.mid[2] - 1.5 && q.size[0] < 1.35 && q.size[1] > 0.15 && q.size[2] > 0.8), pack = bundle.length ? join(bundle) : null;
  const placed = (q) => {
    const paint = isPaint(q.mat, q.picture);
    if (q.plain && corner(q) && (!paint || q.area < 0.1 * painted.get(q.mat))) return 'suspension';
    if (paint || q.all.some((s) => WING.test(s)) && !/_SUB\d+$/i.test(q.m.name)) return 'body';
    if (q.plain && pack && within(q, pack, [0.02, 0.02, 0.35])) return 'engine';
    if (like(q, lit, 0.16)) return 'lamps'; if (q.size[2] > 0.5 && like(q, panes, 0.2)) return 'trim';
    if (inCockpit(q) || tubs.some((t) => within(q, t, [0.02, 0.02, 0.1])) || (FABRIC.test(q.stuff) && q.size[0] < 0.9)) return 'cockpit';
    return 'trim';
  };
  for (const q of shown) if (!q.part) q.part = placed(q);
  for (const q of shown) q.thing = thingOf(q);

  const by = new Map(PARTS.map(([key]) => [key, new Map()]));
  for (const q of shown) {
    const part = q.part, key = `${part}|${q.thing.toLowerCase()}|${q.mat.name.toLowerCase()}|${q.picture.toLowerCase()}`, looks = by.get(part);
    if (!looks.has(key)) looks.set(key, { key, thing: q.thing.toLowerCase(), thingWord: q.thing, material: q.mat.name, picture: q.picture, pieces: [], area: 0 }); const l = looks.get(key); l.pieces.push(q.m.name); l.area += q.area;
  }
  const wearers = (of) => { const w = new Map(); for (const [part, looks] of by) for (const l of looks.values()) { const k = l[of].toLowerCase(); if (!w.has(k)) w.set(k, new Set()); w.get(k).add(part); } return w; }, pictures = wearers('picture'), materials = wearers('material');
  return PARTS.filter(([key]) => by.get(key).size).map(([key, word]) => ({ key, word, body: key === 'body', looks: [...by.get(key).values()].sort((a, b) => THINGS[key].indexOf(a.thingWord) - THINGS[key].indexOf(b.thingWord) || b.area - a.area)
    .map(({ area, ...l }) => ({ ...l, alone: !!l.picture && pictures.get(l.picture.toLowerCase()).size === 1, aloneMaterial: materials.get(l.material.toLowerCase()).size === 1 })) }));
}
/** the thing a piece is, inside its part: by its name, the names above it, then its material */
function thingOf(q) {
  const say = [q.name, ...q.all.slice(1), q.stuff], is = (re) => say.some((s) => re.test(s));
  switch (q.part) {
    case 'body': return WING.test(q.name) ? 'Wings and fins' : 'Body';
    case 'wheels': return is(/\bcaps?\b|center ?lock/) ? 'Wheel caps' : 'Rims';
    case 'brakes': return is(/call?iper/) ? 'Calipers' : 'Discs';
    case 'suspension': return is(/\barms?\b|wishbone|\baxle|drive ?shaft/) ? 'Arms' : is(/\bshocks?\b|\bstruts?\b|damper|spring/) ? 'Struts' : 'Wheel covers';
    case 'steering wheel': return is(/button|\bboton|switch/) ? 'Buttons' : is(/display|screen/) ? 'Display' : is(/column/) ? 'Column' : 'Wheel';
    case 'cockpit': return is(/\bmirror/) ? 'Mirrors' : is(/\bseats?\b|couch|headrest|cushion|\bbelts?\b|harness/) ? 'Seat' : is(/switch|button|\bboton|quick ?save|lights ?high/) ? 'Switches' : is(/\bdash|gauge|display|\bscreen|\blabels?\b/) ? 'Dash' : 'Tub';
    case 'lamps': return is(/shroud|\brim\b|housing|\bbase\b/) ? 'Lamp housings' : q.mid[2] > 0 ? 'Front lamps' : 'Rear lamps';
    case 'engine': return is(/exhaust|escape|silencer|nozzle|afterburn/) ? 'Exhaust' : is(/\bpip(e|es|ing)\b/) ? 'Pipes' : 'Turbine';
    case 'trim': return is(/intake/) ? 'Intakes' : is(/grill/) ? 'Grilles' : is(/floor|under ?body/) ? 'Floor' : is(/windshield|windscreen/) ? 'Windshield frame' : 'Trim';
    default: return THINGS[q.part][0];
  }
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
