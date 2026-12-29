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
// What nothing tells is Trim. What it is INSIDE its part, its thing, is told the same way (things() below): five tubes on a turbine are pipes, whatever they are called.
'use strict';
const { PaintError } = require('./errors.js');
const { assemblyOf, shownPictures } = require('../../app/home/world/kn5car.js');

const PARTS = [['body', 'Body'], ['wheels', 'Wheels'], ['tyres', 'Tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['steering wheel', 'Steering wheel'], ['cockpit', 'Seat and cockpit'], ['glass', 'Glass'], ['lamps', 'Lamps'], ['engine', 'Engine'], ['trim', 'Trim']];

// the things of each part, in their order
const THINGS = {
  body: ['Body', 'Second colour', 'Third colour', 'Nose', 'Front wing', 'Rear wing', 'Wings', 'Fins', 'Wing edges', 'Wing beams', 'Tail', 'Rear deck', 'Side intakes', 'Side panels', 'Skirts', 'Cowls', 'Louvres'],
  wheels: ['Rims', 'Wheel caps'], tyres: ['Tyres'], brakes: ['Discs', 'Calipers'],
  suspension: ['Wheel covers', 'Cover panels', 'Wheel rings', 'Hubs', 'Top plates', 'Top caps', 'Arms', 'Struts', 'Drive shafts', 'Jump jacks', 'Edges', 'Edge lines', 'Gems', 'Rivets'],
  'steering wheel': ['Wheel', 'Grips', 'Spokes', 'Centre', 'Lower bar', 'Buttons', 'Display', 'Lights', 'Column'],
  cockpit: ['Tub', 'Walls', 'Seat', 'Dash', 'Edges', 'Dials and screens', 'Switches', 'Mirrors'], glass: ['Windshield', 'Rear window', 'Windshield frame', 'Rear window frame'],
  lamps: ['Headlights', 'Headlight glass', 'Headlight housings', 'Nose light', 'Tail lights', 'Indicators', 'Tail light glass', 'Tail light housings', 'Lamps', 'Lamp glass', 'Lamp housings'],
  engine: ['Engine', 'Turbine', 'Turbine frame', 'Turbine core', 'Turbine glow', 'Nozzles', 'Exhausts', 'Pipes', 'Intake', 'Wires', 'Heat shield'],
  trim: ['Trim', 'Intakes', 'Side intakes', 'Grilles', 'Louvres', 'Floor', 'Diffuser', 'Nose', 'Wing details', 'Vents', 'Air ducts', 'Exhaust frame', 'Edges', 'Edge lines', 'Gems', 'Rivets', 'Lettering', 'Dark insides'],
};

// a name in plain words: "TaillightRim_SUB0" -> "taillight rim"; the corner, the number and the exporter's tail are no words
const words = (s) => String(s || '').replace(/_SUB\d+/gi, '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])([A-Z][a-z])/g, '$1 $2').replace(/[^a-zA-Z]+/g, ' ').replace(/ (LF|RF|LR|RR|L|R)(?= |$)/g, '').trim().toLowerCase();
const LAMP = /lights?\b|\blamp|bulb|reflector|\bled\b|\bfaros?\b|brake ?glass/, BRAKE = /brakes?\b|\bcall?iper|\bdis[ck]s?\b|\bfrenos?\b/, TYRE = /tyre|\btires?\b|neumatico/, RIM = /\brims?\b|\bllantas?\b/;
const COCKPIT = /cockpit|\bseats?\b|couch|headrest|cushion|\bdash|gauge|\bmirror|\bswitch|\bbuttons?\b|\bboton|\blabels?\b|\bscreen|display|\binterior|\bdriver\b|\bsteer|quick ?save|\bpedal|\bbelts?\b|harness/;
const SUSPENSION = /\bsusp|\barms?\b|\bshocks?\b|\bstruts?\b|damper|wishbone|\bhubs?\b|\baxle|drive ?shaft|\bjack\b/, ENGINE = /turbin|engine|motor|exhaust|escape|thruster|nozzle|silencer|afterburn|\bpip(e|es|ing)\b|mechanic|heat ?shield/;
const CLEAR = /glass|windshield|windscreen|\bvisor|canopy|cristal/, FABRIC = /fabric|leather|cuero|\btela\b/, WING = /\b(wings?|fins?|skirts?|cowls?|fenders?|bonnet|bumper)\b/;
const MIRROR = /mirror/, GEM = /diam[oa]n[dt]|jewel|\bgems?\b/;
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
    if (steers(q) || /\bsteer(ing)? ?(shaft|column|box)\b/.test(q.name)) return 'steering wheel';
    if (q.clear && /wind(shield|screen)/.test(q.name)) return 'glass';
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
  const mirrors = shown.filter((q) => q.part === 'cockpit' && (MIRROR.test(q.name) || MIRROR.test(q.stuff)));
  const placed = (q) => {
    const paint = isPaint(q.mat, q.picture);
    if (paint && q.plain && q.size[0] < 0.9 && (like(q, mirrors, 0.05) || tubs.some((t) => within(q, t, [0.02, 0.02, 0.02])))) return 'cockpit';
    if (q.plain && corner(q) && (!paint || q.area < 0.1 * painted.get(q.mat))) return 'suspension';
    if (paint || q.all.some((s) => WING.test(s)) && !/_SUB\d+$/i.test(q.m.name)) return 'body';
    if (q.plain && pack && within(q, pack, [0.02, 0.02, 0.35])) return 'engine';
    if (like(q, lit, 0.16)) return 'lamps'; if (q.size[2] > 0.5 && like(q, panes, 0.2)) return 'trim';
    if (inCockpit(q) || tubs.some((t) => within(q, t, [0.02, 0.02, 0.1])) || (FABRIC.test(q.stuff) && q.size[0] < 0.9)) return 'cockpit';
    return 'trim';
  };
  for (const q of shown) if (!q.part) q.part = placed(q);
  things(shown, { isPaint, wheel, front: axles.length ? front : 1.5, back: axles.length ? back : -1.5, like, within });

  const by = new Map(PARTS.map(([key]) => [key, new Map()]));
  for (const q of shown) {
    const part = q.part, key = `${part}|${q.thing.toLowerCase()}|${q.mat.name.toLowerCase()}|${q.picture.toLowerCase()}`, looks = by.get(part);
    if (!looks.has(key)) looks.set(key, { key, thing: q.thing.toLowerCase(), thingWord: q.thing, material: q.mat.name, picture: q.picture, pieces: [], area: 0 }); const l = looks.get(key); l.pieces.push(q.m.name); l.area += q.area;
  }
  const wearers = (of) => { const w = new Map(); for (const [part, looks] of by) for (const l of looks.values()) { const k = l[of].toLowerCase(); if (!w.has(k)) w.set(k, new Set()); w.get(k).add(part); } return w; }, pictures = wearers('picture'), materials = wearers('material');
  return PARTS.filter(([key]) => by.get(key).size).map(([key, word]) => ({ key, word, body: key === 'body', looks: [...by.get(key).values()].sort((a, b) => THINGS[key].indexOf(a.thingWord) - THINGS[key].indexOf(b.thingWord) || b.area - a.area)
    .map(({ area, ...l }) => ({ ...l, alone: !!l.picture && pictures.get(l.picture.toLowerCase()).size === 1, aloneMaterial: materials.get(l.material.toLowerCase()).size === 1 })) }));
}
/** what no name tells of a piece: fill, how much of its box it covers (an edge covers next to none); down and flat, the shares of it that look down and that look up or down; bodies, how many loose pieces the maker
 *  made one, and long, how many of them are tubes */
function shapeOf(q) {
  const p = q.m.positions, x = q.m.indices, ids = new Map(), id = new Int32Array(p.length / 3), up = []; let all = 0, down = 0, level = 0;
  for (let i = 0; i < id.length; i++) { const k = `${Math.round(p[3 * i] * 2e3)},${Math.round(p[3 * i + 1] * 2e3)},${Math.round(p[3 * i + 2] * 2e3)}`; if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); } id[i] = ids.get(k); }
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < x.length; t += 3) {
    const [a, b, c] = [3 * x[t], 3 * x[t + 1], 3 * x[t + 2]], u = [0, 1, 2].map((k) => p[b + k] - p[a + k]), v = [0, 1, 2].map((k) => p[c + k] - p[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n);
    all += l; if (n[1] < -0.7 * l) { down += l; level += l; } else if (n[1] > 0.7 * l) level += l; up[root(id[x[t]])] = root(id[x[t + 1]]); up[root(id[x[t + 1]])] = root(id[x[t + 2]]);
  }
  const box = new Map(); for (const i of x) { const r = root(id[i]); let o = box.get(r); if (!o) box.set(r, o = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }); for (let a = 0; a < 3; a++) { const v = p[3 * i + a]; if (v < o.lo[a]) o.lo[a] = v; if (v > o.hi[a]) o.hi[a] = v; } }
  const sizes = [...box.values()].map((o) => o.lo.map((v, a) => o.hi[a] - v).sort((a, b) => b - a)), [w, h, d] = q.size, skin = 2 * (w * h + h * d + w * d);
  return { fill: skin ? all / 2 / skin : 1, down: all ? down / all : 0, flat: all ? level / all : 0, bodies: sizes.length, large: sizes.filter((z) => z[0] > 0.12).length, long: sizes.filter((z) => z[0] > 0.3 && z[0] > 3 * z[1]).length };
}
/** the thing each piece is inside its part, q.thing: by its names where they say it, else by its shape and by where it lies among the others. What belongs to another part when seen as a thing moves there: a windscreen's
 *  frame to the glass, a floor in the body's colour to the trim, the plate the headlights sit in to the lamps. The lengths are metres and were chosen on real cars: a wheel's hub, a plate above it and a cap on it are
 *  told by where they stand to their tyre, a frame by the pane it goes round */
function things(shown, { isPaint, wheel, front, back, like, within }) {
  const of = (part) => shown.filter((q) => q.part === part), own = (q) => [q.name, ...q.all.slice(1)], is = (q, re) => own(q).some((s) => re.test(s)) || re.test(q.stuff), paint = (q) => isPaint(q.mat, q.picture);
  const most = (list) => { const m = new Map(); for (const q of list) m.set(q.mat, (m.get(q.mat) || 0) + q.area); return [...m].sort((a, b) => b[1] - a[1]).map(([mat]) => mat); };
  const tyres = of('tyres').map((q) => ({ ...q })), shape = (q) => q.shape || (q.shape = shapeOf(q)), mirrorOf = (list) => list.filter((q) => is(q, MIRROR)), wide = (q) => Math.abs(q.mid[0]) < 0.05 && q.size[0] > 0.3;

  // the body, and what is not the body's though painted like it
  const paints = most(of('body')), main = of('body').filter((q) => q.mat === paints[0]).sort((a, b) => b.area - a.area)[0];
  for (const q of of('body')) {
    const one = /_SUB\d+$/i.test(q.m.name), nth = paints.indexOf(q.mat), colour = nth === 1 ? 'Second colour' : nth > 1 ? 'Third colour' : 'Body', n = q.name, wing = WING.test(n) && !/skirt|cowl|bonnet|bumper|fender/.test(n);
    if (q === main || (one && nth > 0)) q.thing = q === main ? 'Body' : colour;
    else if (/intake/.test(n)) q.thing = 'Side intakes'; else if (/skirt/.test(n)) q.thing = 'Skirts'; else if (/cowl|bonnet|shroud/.test(n)) q.thing = 'Cowls'; else if (wing && /beam|brac/.test(n)) q.thing = 'Wing beams'; else if (/\bfins?\b/.test(n)) q.thing = 'Fins';
    else if (wing) q.thing = /front/.test(n) || q.mid[2] > front ? 'Front wing' : /rear/.test(n) || q.mid[2] < back + 0.5 ? 'Rear wing' : 'Wings';
    else if (shape(q).down > 0.6 && q.size[1] < 0.2) { q.part = 'trim'; q.thing = 'Floor'; }
    else if (q.size[2] > 0.7 * main.size[2]) q.thing = nth > 0 ? colour : q.area > 0.15 * main.area ? 'Second colour' : 'Body';
    else if (q.mid[2] > front - 0.1 && q.size[0] < 0.35) q.thing = 'Nose';
    else if (nth > 0 && shape(q).fill < 0.16 && q.size[0] > 1.2 && (q.mid[2] > front + 0.4 || q.mid[2] < back - 0.4)) q.thing = 'Wing edges';
    else if (q.mid[2] > front + 0.4 && q.size[0] > 1.1) q.thing = 'Front wing'; else if (q.mid[2] < back - 0.4 && q.mid[1] > 0.95) q.thing = 'Rear wing'; else if (q.mid[2] < back + 0.1) q.thing = q.mid[1] > 0.85 ? 'Rear deck' : 'Tail';
    else if (shape(q).bodies >= 8) q.thing = 'Louvres'; else q.thing = q.size[0] > 1.2 && q.mid[2] > 0 ? 'Side intakes' : wide(q) && q.size[0] < 0.6 ? 'Body' : 'Side panels';
  }
  const wings = of('body').filter((q) => /wing|Fins/.test(q.thing));

  const far = (q) => Math.max(...tyres.filter((t) => Math.sign(t.mid[2]) === Math.sign(q.mid[2])).map((t) => t.size[1]));
  const spun = of('wheels').some((q) => q.tag >= 1 && q.tag <= 4 && q.size[1] > 0.4 * far(q)); for (const q of of('wheels')) q.thing = is(q, /\bcaps?\b|center ?lock|knock ?off/) || Math.max(q.size[1], q.size[2]) < 0.3 * far(q) || (q.tag > 4 && spun) ? 'Wheel caps' : 'Rims';
  for (const q of of('tyres')) q.thing = 'Tyres';
  for (const q of of('brakes')) q.thing = is(q, /call?iper/) || Math.min(q.size[1], q.size[2]) < 0.6 * Math.max(q.size[1], q.size[2]) ? 'Calipers' : 'Discs';

  // the suspension: by where a piece stands to its tyre
  const ground = most(of('suspension'))[0], edge = (q) => { q.edge = true; return 'Edges'; };
  for (const q of of('suspension')) {
    const x = wide(q) ? q.hi[0] : Math.abs(q.mid[0]), t = tyres.map((o) => ({ o, d: Math.hypot(Math.abs(o.mid[0]) - x, o.mid[2] - q.mid[2]) })).sort((a, b) => a.d - b.d)[0]?.o;
    if (GEM.test(q.stuff) || GEM.test(q.name)) { q.thing = 'Gems'; continue; } if (/\bjack\b/.test(q.name)) { q.thing = 'Jump jacks'; continue; } if (!t) { q.thing = 'Arms'; continue; }
    const [w, h, d] = q.size, dy = Math.abs(q.mid[1] - t.mid[1]), dz = Math.abs(q.mid[2] - t.mid[2]), side = Math.abs(x - Math.abs(t.mid[0])), over = dz < 0.2 && (wide(q) ? q.hi[0] > Math.abs(t.mid[0]) - 0.05 : side < 0.2), other = q.mat !== ground, told = is(q, /\barms?\b|bolt|shock|strut|suspension|\bhub/);
    const cap = over && q.mid[1] > t.hi[1] && !wide(q) && !(w > 0.42 && d > 0.35), hub = over && ((dy < 0.1 && d <= 0.5 && w > t.size[0] + 0.03) || (dy < 0.1 && d > 0.5 && h < 0.35 && w > t.size[0] + 0.055) || (dy < 0.05 && h < 0.2 && d < 0.2)) || (dz < 0.2 && side < 0.3 && dy < 0.05 && w < 0.06 && d > 0.3) || (is(q, /\bhub/) && d < 0.5);
    if (over && h < 0.15 && d > 1.05 * t.size[2]) q.thing = 'Wheel rings'; else if (hub) q.thing = 'Hubs'; else if (cap) q.thing = 'Top caps'; else if (shape(q).bodies >= 8 && !shape(q).large) q.thing = 'Rivets'; else if (over && other && paint(q) && shape(q).fill < 0.16) q.thing = 'Cover panels'; else if (other && shape(q).fill < 0.16 && !told) q.thing = edge(q);
    else if (over && q.mid[1] > t.hi[1]) q.thing = 'Top plates';
    else if (is(q, /drive ?shaft|\baxle/)) q.thing = 'Drive shafts'; else if (is(q, /\bshocks?\b|\bstruts?\b|damper|spring/) || (Math.abs(q.mid[2] - (front + back) / 2) < 0.2 && d > 1 && d < 2.5)) q.thing = 'Struts';
    else q.thing = !/bolt/.test(q.name) && (!over || is(q, /\barms?\b/)) ? 'Arms' : 'Wheel covers';
  }
  const shells = of('suspension').filter((q) => q.mat === ground && ['Wheel covers', 'Arms'].includes(q.thing)); for (const q of of('suspension')) if (['Wheel covers', 'Arms'].includes(q.thing) && q.mat !== ground && !paint(q) && !is(q, /\barms?\b|bolt|shock|strut|suspension|\bhub/) && shells.some((o) => o.area > q.area && within(q, o, [0.02, 0.02, 0.02]))) q.thing = edge(q);

  // the steering wheel: what the hands hold, what holds it, and what is on it
  const helm = of('steering wheel'), face = helm.filter((q) => steers(q) && q.size[2] < 0.2), span = Math.max(0, ...face.map((q) => q.size[0])), plane = face.length ? face.reduce((a, b) => (b.size[0] > a.size[0] ? b : a)).mid[2] : 0;
  for (const q of helm) {
    const [w, h, d] = q.size;
    q.thing = is(q, /display|screen/) || MIRROR.test(q.stuff) ? 'Display' : /\bled\b|light/.test(q.name) ? 'Lights' : is(q, /button|\bboton|switch|knob|dial|arrow/) || (d < 0.012 && (h < 0.02 || GEM.test(q.stuff))) || (/^rear light|^diam/.test(q.stuff) && h < 0.1) ? 'Buttons'
      : !steers(q) || (w < 0.12 && (d > 0.12 || (h > 0.05 && q.mid[2] > plane + 0.026 && SHAPE.test(q.name)))) ? 'Column' : null;
  }
  const keys = helm.filter((q) => q.thing === 'Buttons'), held = (q) => q.size[0] > 0.5 * span && /\bgrip|handle|\brim\b|rubber|leather/.test(`${q.name} ${q.stuff}`), named = helm.some((q) => !q.thing && held(q)); for (const q of helm) if (!q.thing) q.thing = !held(q) && like(q, keys, 0.03) && q.size[1] < 0.1 ? 'Buttons' : (named ? held(q) : q.size[0] > 0.95 * span) ? 'Grips' : null;
  const middle = helm.some((q) => !q.thing && q.size[0] < 0.5 * span); for (const q of helm) if (!q.thing) q.thing = q.size[0] > 0.7 * span && q.size[1] < 0.06 && q.mid[1] < Math.min(...helm.filter((o) => o.thing === 'Grips').map((o) => o.mid[1])) - 0.05 ? 'Lower bar' : q.size[0] > 0.73 * span && (middle || q.size[2] > 0.3) ? 'Spokes' : 'Centre';
  if (new Set(helm.map((q) => q.thing)).size === 1) for (const q of helm) q.thing = 'Wheel'; else if (!helm.some((q) => ['Spokes', 'Centre'].includes(q.thing))) for (const q of helm) if (q.thing === 'Grips') q.thing = 'Wheel';

  // the cockpit
  const cab = of('cockpit'), glasses = mirrorOf(cab), high = wheel ? wheel.mid : [0, Infinity, Infinity];
  for (const q of cab) {
    const [w, h, d] = q.size, small = h < 0.1 && d < 0.11, shell = d > 1.2 || (d > 0.8 && h > 0.5);
    q.thing = is(q, MIRROR) || (like(q, glasses, 0.05) && d < 0.12 && !is(q, /switch|button|\bboton/) && shape(q).bodies <= 6) ? 'Mirrors' : is(q, /\bseats?\b|couch|headrest|cushion|\bbelts?\b|harness/) && !shell ? 'Seat' : is(q, /gauge|display|\bscreen/) && !/button/.test(q.stuff) ? 'Dials and screens' : /\bdash/.test(q.name) ? 'Dash' : small || is(q, /switch|button|\bboton|quick ?save|\blabels?\b/) || (/items/.test(q.name) && !FABRIC.test(q.stuff)) || (d < 0.5 && h < 0.1 && shape(q).bodies >= 20) ? 'Switches'
      : FABRIC.test(q.stuff) && !shell ? 'Seat' : shell && !(paint(q) && q.mid[1] > high[1]) ? 'Tub' : q.mid[1] > high[1] + 0.055 && !paint(q) && shape(q).fill < 0.25 ? 'Edges' : 'Dash';
  }
  const seen = cab.filter((q) => q.thing === 'Dials and screens'); for (const q of cab) if (q.thing === 'Switches' && !is(q, /switch|button|\bboton|quick ?save|\blabels?\b/) && shape(q).bodies < 20 && seen.some((o) => within(o, q, [0.02, 0.02, 0.02]))) q.thing = 'Dials and screens';
  const tub = cab.filter((q) => q.thing === 'Tub'), floorOf = (q) => shape(q).flat - shape(q).down; if (tub.length > 1) { const seat = tub.filter((q) => FABRIC.test(q.stuff)), low = [...tub].sort((a, b) => floorOf(b) - floorOf(a))[0]; for (const q of tub) q.thing = seat.includes(q) || (wheel && q.hi[2] < high[2] + 0.2 && tub.some((o) => o !== q && o.hi[2] > q.hi[2] + 0.3)) ? 'Seat' : 'Tub'; if (!tub.some((q) => q.thing === 'Seat')) for (const q of tub) if (q !== low) q.thing = 'Walls'; }

  // the glass, and the frames that go round it
  const behind = (q) => !!wheel && q.mid[2] < high[2] - 1; for (const q of of('glass')) q.thing = behind(q) ? 'Rear window' : 'Windshield';
  const panes = of('glass'); for (const q of of('trim')) if (!q.thing && !/rivet/.test(q.name) && (/wind(shield|screen)|canopy|glass/.test(q.name) || (q.size[2] > 0.5 && like(q, panes, 0.25)))) { q.part = 'glass'; q.thing = behind(q) ? 'Rear window frame' : 'Windshield frame'; }

  // the lamps: what shines, the glass before it, what holds it; before, behind, or both in one piece. A dark plate round them is their housing
  const lit = of('lamps'); for (const q of of('trim')) if (!q.thing && q.size[2] < 2.5 && q.mid[2] > front - 0.2 && q.size[0] > 1.2 && shape(q).fill < 0.05 && /_SUB\d+$/i.test(q.m.name) && lit.some((o) => within(o, q, [0.05, 0.05, 0.05]))) { q.part = 'lamps'; q.set = true; }
  const end = (q) => (q.size[2] > 2 ? 'Lamp' : q.mid[2] > 0 ? 'Headlight' : 'Tail light'), shines = (q) => !q.set && /lights?\b|bulb|\bled\b|glow|\bred\b|orange/.test(q.stuff) && !CLEAR.test(q.stuff) && !/cover/.test(q.name);
  const bright = new Set(of('lamps').filter(shines).map(end)), broad = Math.max(0, ...of('lamps').filter((q) => end(q) === 'Headlight').map((q) => q.size[0])), shiny = (q) => !q.set && !bright.has(end(q)) && end(q) !== 'Lamp' && /chrome|reflector/.test(q.stuff), chromed = new Set(of('lamps').filter(shiny).map(end));
  for (const q of of('lamps')) q.thing = end(q) === 'Headlight' && wide({ ...q, size: [1] }) && q.size[0] < 0.2 && broad > 0.5 ? 'Nose light' : q.set ? `${end(q)} housings` : /orange|amber|indicator|blinker/.test(q.stuff) ? 'Indicators' : shines(q) || shiny(q) || (q.clear && !bright.has(end(q)) && !chromed.has(end(q)) && end(q) !== 'Lamp') ? `${end(q)}s` : q.clear ? `${end(q)} glass` : `${end(q)} housings`;

  // the engine
  const power = of('engine'), inXY = (q, o) => o !== q && [0, 1].every((a) => q.lo[a] >= o.lo[a] - 0.03 && q.hi[a] <= o.hi[a] + 0.03) && o.area > q.area;
  for (const q of power) {
    const n = q.name, [w, , d] = q.size;
    q.thing = /exhaust|escape|silencer|afterburn/.test(n) ? 'Exhausts' : /\bpip(e|es|ing)\b/.test(n) || (shape(q).long >= 3 && shape(q).long === shape(q).bodies) ? 'Pipes' : /wire|cable/.test(n) ? 'Wires' : /intake/.test(n) ? 'Intake' : /heat ?shield/.test(n) ? 'Heat shield' : /glow/.test(`${n} ${q.stuff}`) ? 'Turbine glow'
      : /nozzle/.test(n) ? 'Nozzles' : d < 0.02 || power.some((o) => inXY(q, o) && within(q, o, [0.03, 0.03, 0.03])) ? 'Turbine core' : power.some((o) => inXY(q, o) && o.plain === q.plain && o.lo[2] > q.lo[2]) && q.mid[2] < back - 0.4 && w > 0.2 ? 'Nozzles'
      : power.some((o) => o !== q && inXY(o, q) && Math.abs(o.lo[2] - q.lo[2]) < 0.1 && Math.abs(o.hi[2] - q.hi[2]) < 0.1 && o.size[0] > 0.85 * w) ? 'Turbine frame' : d < 0.5 && w > 0.4 && (q.mid[2] < back - 0.4 || power.some((o) => o.size[2] > 2 * d && q.mid[2] < o.lo[2] + 0.1)) ? 'Nozzles' : /engine|motor|mechanic/.test(n) && !/engines/.test(n) ? 'Engine' : q.plain && w < 0.4 && d > 1.5 ? 'Engine' : 'Turbine';
  }
  for (const q of power) if (q.thing === 'Nozzles' && power.some((o) => o.thing === 'Nozzles' && inXY(o, q) && o.lo[2] < q.lo[2])) q.thing = 'Turbine frame';
  const jets = power.filter((q) => q.thing === 'Nozzles' && !wide(q)); if (jets.length > 1) { const all = join(jets); for (const q of power) if (wide(q) && q.thing === 'Nozzles' && [0, 1].every((a) => q.lo[a] >= all.lo[a] && q.hi[a] <= all.hi[a])) q.thing = 'Turbine core'; }

  // the trim
  for (const q of of('trim')) {
    if (q.thing) continue; const n = q.name, g = shape(q), dark = /black|void|dark|interior/.test(`${n} ${q.stuff}`);
    q.thing = /rivet|bolt|screw/.test(n) || (g.bodies >= 40 && !g.large) ? 'Rivets' : GEM.test(q.stuff) || GEM.test(n) ? 'Gems' : /grill/.test(n) ? 'Grilles' : /intake/.test(n) ? 'Intakes' : /diffus/.test(n) ? 'Diffuser' : /floor|under ?(body|tray)/.test(n) || (g.down > 0.6 && !(dark && g.bodies >= 12)) || (g.flat > 0.9 && q.lo[1] < 0.15) ? 'Floor' : q.size[1] < 0.06 && q.size[0] < 0.2 && q.m.indices.length <= 12 ? 'Lettering'
      : WING.test(n) ? 'Wing details' : power.some((o) => [0, 1].every((a) => q.lo[a] < o.lo[a] && q.hi[a] > o.hi[a]) && Math.abs(q.mid[2] - o.lo[2]) < 0.15 && q.size[2] < 0.3) ? 'Exhaust frame' : dark ? 'Dark insides' : /\bbody\b/.test(n) && g.fill < 0.1 && g.bodies >= 8 ? 'Vents' : g.fill < 0.16 ? edge(q) : q.mid[2] > front - 0.1 && q.size[0] < 0.35 ? 'Nose' : wings.some((o) => within(q, o, [0.05, 0.15, 0.05])) ? 'Wing details'
      : q.plain && q.size[0] > 1.2 && q.mid[2] > 0 ? (g.bodies >= 8 ? 'Louvres' : 'Side intakes') : g.bodies >= 8 ? 'Louvres' : q.size[2] > 1.5 && wide(q) && q.size[0] > 1 ? 'Air ducts' : 'Trim';
  }
  const slats = of('trim').filter((q) => q.thing === 'Louvres'); for (const q of of('trim')) if (q.thing === 'Trim' && like(q, slats, 0.05)) q.thing = 'Louvres';
  // edges in two materials are two things: the one there is more of, and the lines beside it
  const rims = shown.filter((q) => q.edge), first = most(rims)[0]; for (const q of rims) if (q.mat !== first && q.mat !== undefined) q.thing = 'Edge lines';
}
const steers = (q) => [q.m.name, ...q.above].some((s) => /^STEER_/i.test(s));
const join = (list) => { const lo = [0, 1, 2].map((a) => Math.min(...list.map((q) => q.lo[a]))), hi = [0, 1, 2].map((a) => Math.max(...list.map((q) => q.hi[a]))); return { lo, hi, mid: lo.map((v, a) => (v + hi[a]) / 2) }; };
/** which materials are the body's paint: what is called so, and what covers most of the car and is no metal, glass or cloth by its name */
function paintOf(shown) {
  const of = new Map(); for (const q of shown) if (!q.tag && !steers(q) && !q.m.transparent) of.set(q.mat, (of.get(q.mat) || 0) + q.area);
  const most = [...of].filter(([mat]) => !BARE.test(words(mat.name))).sort((a, b) => b[1] - a[1])[0];
  return (mat, picture) => (most && mat === most[0]) || (PAINTED.test(words(mat.name)) && !/^body (metal|chrome)/.test(words(mat.name))) || PAINTED.test(words(picture.replace(/\.\w+$/, ''))) || (mat.samplers.some((s) => s.name === 'txDetail' && s.texture === picture) && !BARE.test(words(mat.name)));
}

module.exports = { carParts, PARTS, THINGS };
