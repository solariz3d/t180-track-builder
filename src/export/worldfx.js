// worldfx.js: WHAT FLOWS, STEAMS AND SHINES OVER THE WHOLE WORLD, FOR THE GAME, in files of its own beside the world's. Each thing is found standing in the hub's own scene (worldwhole.js) and taken from there
// with its place, its size and its speed; look/fx.js says how the game is made to show it; fxlay.js lays the files into a track folder and takes them out.
//
//   gather(w) -> found                  w: worldwhole.js openWhole's. found: a list for each kind of thing, in the world's metres (EMPTY names them); found.left: [{ what, why, n }], what the hub shows in the air or
//                                       on the water and is not taken, each with its reason. What nobody has said anything about is in it too, with the reason UNSAID
//   dressFx(found) -> { files: [{ name, scene }], beside: [{ name, data }], said: Map(kind -> { things, meshes, triangles }) }     beside: what lies in the track's extension folder: the settings and the script
//   FAR                                 kind -> m from the eye past which it is not drawn, and `cell`, m: the square its shapes are joined over
//   stopsOf(found) -> [{ name, eye, look, hour, again }]     cameras on them, for a visit and for pictures
//
// OVER THE WORLD'S OWN WATER. A river, a pool and the water on the loop stand in the world's files as still water: here is only what moves on them, laid LIFT over it, and further over it where it is seen from far,
// since the game tells depths apart less finely there. Falling and thrown water is whole here: the world's own, which stands still, is dried while this is in (fxlay.js dry), and found.wet has its points, a list for each file of the world's.
'use strict';
const PLACE = require('./worldplace.js'), DRESS = require('./worldlook.js'), { openLook, layIn } = require('./look/index.js'), { openFx } = require('./look/fx.js'), { lampOf, endOf, fitOf, glowOf, GLOW: GLOWS } = require('./look/rules.js'), CARS = require('./look/hallcars.js'), BEAMS = require('./look/beams.js'), LAMPS = require('./look/lamps.js'), WHICH = require('./look/which.js'), { roomsOf, openRooms } = require('./look/rooms.js'), { carStands } = require('./worldhall.js'), { SETTINGS, STREET } = require('./fxlay.js');
const WORLD = '../../app/home/world', LIMIT = 32768, G = 9.81, UNSAID = 'nobody has said why', LIFT = { near: 0.12, far: 0.6 }, I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// far: m, as the hub lets go of it where it does, else where it has become a few dots
const FAR = {
  river: { far: 400, near: 400, cell: 480, file: 'water' }, white: { far: 2500, near: 400, cell: 480, file: 'water' }, falls: { far: 3000, cell: 480, file: 'water' }, thrown: { far: 5000, cell: 480, file: 'water' }, loop: { far: 2500, cell: 240, file: 'water' }, jets: { far: 400, cell: 60, file: 'water' }, splash: { far: 400, cell: 60, file: 'water' }, mist: { far: 300, cell: 60, file: 'air' },
  steam: { far: 9000, cell: 480, file: 'air' }, spray: { far: 1500, cell: 240, file: 'air' }, foam: { far: 2000, cell: 480, file: 'water' }, froth: { far: 1200, cell: 480, file: 'water' }, hot: { far: 20000, cell: 960, file: 'air' }, shafts: { far: 400, cell: 240, file: 'air' }, beams: { far: 0, cell: 0, file: 'air' }, airs: { far: 20000, cell: 960, file: 'air' }, beacons: { far: 9000, cell: 480, file: 'air' }, wires: { far: 4200, cell: 960, file: 'wires' }, moving: { far: 0, cell: 0, file: 'moving' }, rooms: { far: 250, cell: 240, file: 'air' }, fire: { far: 700, cell: 0, file: 'moving' }, cars: { far: 900, near: 160, cell: 0, file: 'cars' },   // (cars: one in the ring as much further as it is larger)
};
const EMPTY = () => ({ river: [], falls: [], thrown: [], loop: [], jets: [], steam: [], spray: [], shafts: [], beams: [], airs: [], hot: [], beacons: [], wires: [], moving: [], lamps: [], cars: [], rooms: [], fire: [], hall: null, wet: {}, stood: {}, left: [] });

// what is in the air or on the water and does not go over, by `place|its name|its material's`: why. The first that fits
const LEFT = [
  [/^well\|/, 'the lights of the small world in the Well, a hundredth of the size'],
  [/kit-lamps-on-land|roadside-light|lamp-pools|farm-pools|circuit-light-on-land|needle-light|drift-hall-floor-light|stops-flood|halo-spill/, 'a lamp\'s light drawn on the ground: in the game the lamps themselves light it'],
  [/solarfarm-pool/, 'light under the solar farm\'s small lamps: those are not lit in the game'],
  [/roadside-glow|circuit-glare/, 'the round glow of a lamp far off: the lamp glass shines from far in the game (look/index.js glow)'],
  [/halo-(air|water)/, 'the lit air round the ring sign and its double in the water: a ring, which no card here has the shape of'],
  [/desert-stars/, 'the sky'],
];

// a mesh's shape in the world's metres; its own uvs, and any other numbers its points carry
function shapeOf(o, { THREE }, more = []) {
  if (o.isInstancedMesh) throw new Error(`worldfx: ${o.name || 'a flowing thing'} stands many times over, which nothing here reads`);
  const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count, positions = new Float32Array(3 * n), normals = new Float32Array(3 * n), uvs = new Float32Array(2 * n), v = new THREE.Vector3(), turn = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(positions, 3 * i); if (N) v.fromBufferAttribute(N, i).applyMatrix3(turn).normalize(); else v.set(0, 1, 0); v.toArray(normals, 3 * i); if (g.attributes.uv) uvs.set([g.attributes.uv.getX(i), g.attributes.uv.getY(i)], 2 * i); }
  const indices = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), out = { positions, normals, uvs, indices };
  for (const k of more) { const a = g.attributes[k]; if (!a) throw new Error(`worldfx: ${o.name} has no ${k}`); out[k] = { size: a.itemSize, array: Float32Array.from({ length: n * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)) }; }
  return out;
}
const pushed = (geo, by) => { const positions = geo.positions.slice(); for (let i = 0; i < positions.length; i++) positions[i] += geo.normals[i] * by; return { ...geo, positions }; };

// THE THROWN WATER OF THE DAM is a tube there, `sides` + 1 points a ring, its uv.y the share of its way. As water that falls freely from the same place to the same place, as high in between
function thrownOf(s) {
  const at = new Map(); for (let i = 0; i < s.uvs.length / 2; i++) { const k = s.uvs[2 * i + 1].toFixed(4); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
  const rings = [...at].map(([t, ids]) => { const c = [0, 1, 2].map((k) => { const own = ids.map((i) => s.positions[3 * i + k]); return (Math.min(...own) + Math.max(...own)) / 2; }); return { t: +t, c, r: Math.max(...ids.map((i) => Math.hypot(...c.map((v, k) => s.positions[3 * i + k] - v)))) }; }).sort((a, b) => a.t - b.t);
  const whole = rings.filter((q) => q.t < 0.9999), a = whole[0], b = whole[whole.length - 1], m = whole[whole.length >> 1], line = (t) => a.c[1] + (b.c[1] - a.c[1]) * (t - a.t) / (b.t - a.t), rise = (m.c[1] - line(m.t)) / ((m.t - a.t) * (b.t - m.t));   // y = the straight line + rise (t - a)(b - t)
  if (!(rise > 0)) throw new Error('worldfx: water is thrown, and does not come down'); const T = Math.sqrt(2 * rise / G), end = a.c.map((v, k) => v + (b.c[k] - v) / (b.t - a.t));
  const vy = ((b.c[1] - a.c[1]) / (b.t - a.t) + rise * (b.t - a.t)) / T; return { from: a.c, go: [(end[0] - a.c[0]) / T, vy, (end[2] - a.c[2]) / T], land: T, cord: a.r / 0.99 };
}
const along = (j, t) => [j.from[0] + j.go[0] * t, j.from[1] + j.go[1] * t - G / 2 * t * t, j.from[2] + j.go[2] * t];

// the ring's jets: of its drops, a row each, the pieces of an unbroken rope (roadside/ring/jets.js dropsOf: 1 in its third number) are sixteen or so for each jet, the first of them at nought
function jetsOf(o) { const F = o.geometry.attributes.aFrom, V = o.geometry.attributes.aGo, D = o.geometry.attributes.aDrop, out = []; for (let i = 0; i < D.count; i++) if (D.getZ(i) === 1 && D.getX(i) === 0) out.push({ from: [F.getX(i), F.getY(i), F.getZ(i)], go: [V.getX(i), V.getY(i), V.getZ(i)], cord: D.getY(i) }); return out; }
// the river's pieces: riverwater.js drawRiver's, back as rows of nc points
function riverOf(o, { THREE }) { const s = shapeOf(o, { THREE }, ['aWater', 'aEdge']), ix = s.indices, nc = ix[2] - ix[0], n = s.positions.length / 3 / nc; if (!Number.isInteger(n) || nc < 9) throw new Error(`worldfx: ${o.name}: ${s.positions.length / 3} points are no rows of ${nc}`); return { nc, pos: s.positions, water: s.aWater.array, rows: Array.from({ length: n }, (_, i) => ({ tau: s.aWater.array[4 * i * nc + 1], broken: s.aEdge.array[2 * i * nc], x: s.positions[3 * (i * nc + (nc >> 1))], y: s.positions[3 * (i * nc + (nc >> 1)) + 1], z: s.positions[3 * (i * nc + (nc >> 1)) + 2] })) }; }
const POINTS = 14;   // areas/lines/wires.js hang: the pieces of one wire, each with its two ends
function wiresOf(o, { THREE }) { const s = shapeOf(o, { THREE }, ['aThick']), out = [], at = (i) => [s.positions[3 * i], s.positions[3 * i + 1], s.positions[3 * i + 2]], n = s.positions.length / 3; if (n % (2 * POINTS)) throw new Error(`worldfx: ${n} points are no wires of ${POINTS} pieces`);
  for (let i = 0; i < n; i += 2 * POINTS) { const pts = [at(i)]; for (let k = 0; k < POINTS; k++) { if (Math.hypot(...at(i + 2 * k).map((v, c) => v - pts[k][c])) > 1e-3) throw new Error('worldfx: a wire is broken'); pts.push(at(i + 2 * k + 1)); } out.push({ a: pts[0], b: pts[POINTS], d: s.aThick.array[i], pts }); } return out; }

function takeOne(found, place, o, W) {
  const { THREE } = W, m = Array.isArray(o.material) ? o.material[0] : o.material, flows = m.userData && m.userData.flows, name = o.name || '', k = o.matrixWorld.getMaxScaleOnAxis(), at = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray();
  if (flows && flows.as === 'spray') { found.spray.push({ at, size: k, place }); return true; }
  const wet = (s) => { const f = `place_${place}.kn5`; (found.wet[f] = found.wet[f] || []).push(...s.positions); return s; };
  if (flows && flows.as === 'thrown') { found.thrown.push({ ...thrownOf(wet(shapeOf(o, W))), k, place }); return true; }
  if (flows) { found.falls.push({ geo: wet(shapeOf(o, W)), as: flows.as, speed: flows.speed, k, place }); return true; }
  if (/^desert-river-\d+$/.test(name)) { found.river.push(riverOf(o, W)); return true; }
  if (/^ring-jets-/.test(name)) { found.jets.push(...jetsOf(o)); return true; }
  if (name === 'ring-flow') { const s = shapeOf(o, W, ['aFlow']); (found.wet['ring.kn5'] = found.wet['ring.kn5'] || []).push(...s.positions); if (o.parent.name === 'ring-near-loop') found.loop.push(s); return true; }   // (its other two are the same water, for an eye further off: they stand still in the world's file too)
  if (m.name === 'plant-steam') { const P = o.geometry.attributes.position, A = o.geometry.attributes.aPuff, v = new THREE.Vector3(); let tower = 0; for (let i = 0; i < P.count; i += 4) if (A.getZ(i) === 0) { const first = 30 * Math.sqrt(0.5 / 12); v.set(P.getX(i) - first * Math.cos(tower), P.getY(i), P.getZ(i) - first * Math.sin(tower)).applyMatrix4(o.matrixWorld); found.steam.push({ at: v.toArray(), k, place }); tower++; } return true; }   // (areas/nuclear/steam.js: a tower's first puff stands off its middle by so much, a radian further round for each tower)
  if (m.name === 'wires' && o.isLine) { found.wires.push(...wiresOf(o, W)); return true; }
  if (name === 'cave-beam') { const q = o.geometry.parameters, way = new THREE.Vector3(0, -1, 0).transformDirection(o.matrixWorld).toArray(), top = at.map((v, i) => v - way[i] * 48.5); found.shafts.push({ from: top, to: at.map((v, i) => v + way[i] * 19.5), r: (q.radiusTop - 0.1) / 1.8, place }); return true; }   // (areas/cave/beam.js: from 9 to 88 m below the mirror, and the craft it falls on at 68)
  if (name === 'stops-town-beam') { const q = o.geometry; q.computeBoundingBox(); const b = q.boundingBox; found.beams.push({ at, from: [0, 0, b.min.z], to: [0, 0, b.max.z], r0: 0.3, r1: b.max.x, rate: 0.63, colour: [1, 0.9, 0.72], place }); return true; }
  if (name === 'receiver-drum') { found.hot.push({ geo: shapeOf(o, W), colour: [1, 0.86, 0.64], k, place }); return true; }
  if (m.name === 'receiver-air') { found.airs.push({ at, size: k, colour: [1, 0.86, 0.66], place }); return true; }
  if (/^(tower|dish)-beacon$/.test(m.name)) { found.beacons.push({ at, size: k, colour: [1, 0.07, 0.03], place }); return true; }
  return false;
}
// the lamps some places keep in lists of their own, beside the kit's: read from what shows their light. As strong as the kit's lamps are that light the ground so
function lampsIn(o) {
  const g = o.geometry, m = o.material, a = (n, i) => [0, 1, 2].map((k) => g.attributes[n].getComponent(i, k)), out = [], n = g.attributes.position && g.attributes.position.count;
  if (m.name === 'circuit-glare') for (let i = 0; i < n; i += 4) { const colour = a('aTint', i).map((v) => +v.toFixed(2)); if (colour[1] < colour[0]) out.push({ at: a('position', i), power: 7.5, colour, reach: 36 }); }   // (areas/circuit/lights.js MAST: 0.7 at 10 m, gone at 36. A green one is a marshal's panel, which lights nothing)
  if (m.name === 'farm-pools') { const done = new Set(); for (let i = 0; i < n; i++) { if (g.attributes.door.getW(i)) continue; const at = a('lampAt', i), key = at.join(); if (done.has(key)) continue; done.add(key); const c = a('lampC', i), power = Math.max(...c); out.push({ at, power, colour: c.map((v) => v / power), reach: g.attributes.lampAt.getW(i) }); } }   // (one behind a door stays in its shed)
  if (m.name === 'lamp-pools') for (let i = 0; i < n; i += 4) { const p = a('position', i), q = a('position', i + 2); if (Math.abs((q[0] - p[0]) / 2 - 15) < 0.01) out.push({ at: [(p[0] + q[0]) / 2, p[1] + 8.35, (p[2] + q[2]) / 2], power: 2.6, colour: [1, 0.66, 0.36], reach: 24 }); }   // (areas/nuclear/index.js: the lamp posts have a round of 15 m, 0.27 over the ground; a head hangs at 8.6, areas/lines/index.js)
  return out;
}
// what turns or swings by itself (worldplace.js restOf): its pieces as it stands at rest, and the way of its axle. In the world's own file it stands still, and is taken out there as falling water is
function movingIn(found, w, p) {
  const { THREE } = w.W, table = {}; p.group.updateMatrixWorld(true); p.group.traverse((o) => { const { moves } = o.userData; if (!moves) return; const pieces = PLACE.piecesOf(w.read(o, { table, name: p.name })); if (!pieces.length) throw new Error(`worldfx: ${p.name}: what moves there has no shape`);
    const f = `place_${p.name}.kn5`; for (const q of pieces) for (const v of q.positions) (found.wet[f] = found.wet[f] || []).push(v);
    found.moving.push({ at: o.position.clone().applyMatrix4(o.parent.matrixWorld).toArray(), axle: new THREE.Vector3(...moves.axle).transformDirection(o.parent.matrixWorld).toArray(), rate: moves.rate, sway: moves.sway || 0, place: p.name, pieces: pieces.map((q) => ({ positions: q.positions, normals: q.normals, uvs: q.uvs, indices: q.indices, both: q.both, is: q.is, colour: (table[q.materialKey] || {}).colour })) }); });
}
// a tongue of the camp fire, which the hub hides by day: its foot, its shape about that, and how it glows (areas/stops/motel_more.js live)
function tongueOf(o, W) { const at = o.position.clone().applyMatrix4(o.parent.matrixWorld).toArray(), q = o.clone(false); q.scale.set(1, 1, 1); q.rotation.set(0, 0, 0); q.updateMatrix(); q.matrixWorld.multiplyMatrices(o.parent.matrixWorld, q.matrix); const geo = shapeOf(q, W); for (let i = 0; i < geo.positions.length; i++) geo.positions[i] -= at[i % 3]; const { colour, power } = o.material.worn; let tall = 0; for (let i = 1; i < geo.positions.length; i += 3) tall = Math.max(tall, geo.positions[i]); for (let i = 1; i < geo.positions.length; i += 3) geo.positions[i] *= LAMPS.TALLEST; return { at, geo, colour: colour.toArray(), power, tall }; }
const apart = (list, at, by = 2) => list.every((l) => Math.hypot(...l.at.map((v, k) => v - at[k])) > by);
async function gather(w) {
  const { W } = w, found = EMPTY(), seen = new Set(), left = new Map(), { THREE } = W;
  const walk = (place, root) => { root.updateMatrixWorld(true); root.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || seen.has(o.uuid)) return; seen.add(o.uuid); if (o.name === 'farm-rooms') { found.rooms.push(...roomsOf(o, W)); return; } if (place === 'motel' && o.isMesh && o.geometry.type === 'ConeGeometry' && m.name === 'kit-glow' && !o.parent.visible) { found.fire.push(tongueOf(o, W)); return; } const air = m.transparent || o.isSprite || o.isLine || (m.userData && m.userData.flows) || o.name === 'receiver-drum'; if (!air || takeOne(found, place, o, W)) return;
    if (m.blending !== THREE.AdditiveBlending && !o.isSprite && !o.isLine) return;   // glass, sand, shade and marks laid on the ground: the world's own files say what becomes of them
    const own = place === 'well' ? [] : lampsIn(o); for (const l of own) if (apart(found.lamps, l.at)) found.lamps.push(l);
    const what = `${place}|${o.name || ''}|${m.name || ''}`, row = LEFT.find(([re]) => re.test(what)), why = row ? row[1] : UNSAID, name = what.replace(/[\d,. -]+(near|far)?(?=\|)/, ''), key = `${name}|${why}`; if (!left.has(key)) left.set(key, { what: name, why, n: 0 }); left.get(key).n++; }); };
  for (const p of w.places) { const [x, y, z] = p.middle; await w.look(x, y + 2, z); walk(p.name, p.group); movingIn(found, w, p); }
  await w.look(0, 2, 0); for (const o of w.rest) walk(o.name || 'the world', o);
  for (const h of w.sides.halos) found.lamps.push({ at: [h.x, h.y, h.z], power: h.power, street: true });
  if (w.hall) found.hall = BEAMS.hallOf(w.hall.sizes);
  if (w.hall) { const { stands, stood } = carStands(w); found.cars = stands; found.stood = stood; }
  const { standing } = await import(`${WORLD}/kit/shadow.js`), kits = []; for (const { lamps } of standing) for (const l of lamps) { const at = Array.isArray(l.at) ? l.at : l.at.toArray(); if (apart(kits, at, 0.1)) kits.push({ at, power: l.power || 1, colour: l.colour || [1, 0.72, 0.42], reach: l.reach, always: l.always ? Number(l.always) : 0, ...(l.land < 1 ? { wall: true } : {}) }); }   // land: how much of it the ground gets, less than all for one turned at a wall (kit/shadow.js)
  found.lamps = [...kits, ...found.lamps.filter((l) => l.street || apart(kits, l.at))];   // (what the kit says of a lamp is the nearer to it)
  if (w.land) for (const l of found.lamps) { const high = Math.round(l.at[1] - w.land.at(l.at[0], l.at[2])); if (!l.street && !l.wall && high > 1) l.high = high; }   // (one under the ground has none; nor has one turned at a wall: what it lights is not under it)
  found.left = [...left.values()]; return found;
}

// THE LAMPS AS THE PATCH'S LIGHTS: a street lamp is a wide cone down, a place's own shines all round, with the reach that falls off as the hub's does (rules.js fitOf), and is let go of by the reach it has there. Those of one kind and strength stand in one row of settings
const LAMP = { NIGHT: 'NIGHT_SMOOTH', most: 60, street: 2.6 };   // street: what a street lamp's strength is among the kit's (roadside/index.js POWER). How strong that is in the game: look/rules.js lampOf
function lampsIni(lamps) {
  const kinds = new Map(); for (const l of lamps) { if (!l.at.every(Number.isFinite)) throw new Error('worldfx: a lamp hangs nowhere'); const p = l.street ? LAMP.street * Math.round(l.power * 5) / 5 : l.power, kind = [l.street ? 'a street lamp' : 'a lamp', l.street ? 24 : Math.round(l.reach), l.street ? 24 : l.wall ? Math.round(l.reach) : fitOf(l.reach, l.high).range, (l.street ? lampOf([1, 0.66, 0.33], p) : lampOf(l.colour, p, { reach: l.reach, high: l.high, wall: l.wall })).join(', '), l.always ? 'always' : 'night'].join('|'); if (!kinds.has(kind)) kinds.set(kind, []); kinds.get(kind).push(l.at); }
  const out = []; for (const [kind, all] of kinds) { const [what, reach, range, colour, when] = kind.split('|'); for (let a = 0; a < all.length; a += LAMP.most) { const { at: far, smooth } = endOf(+reach); out.push(`[LIGHT_SERIES_...]\nDESCRIPTION = ${what}\n${all.slice(a, a + LAMP.most).map((p, i) => `POSITION_${i} = ${p.map((v) => v.toFixed(2)).join(', ')}`).join('\n')}\nDIRECTION = 0, -1, 0\nSPOT = ${what === 'a street lamp' ? 150 : 0}\nSPOT_SHARPNESS = 0.2\nRANGE = ${range}\nRANGE_GRADIENT_OFFSET = 0.1\nDIFFUSE_CONCENTRATION = 0.85\nCOLOR = ${colour}\nFADE_AT = ${far}\nFADE_SMOOTH = ${smooth}\nSHADOWS = 0\n${when === 'night' ? `CONDITION = ${LAMP.NIGHT}\n` : ''}`); } }
  return out.join('\n');
}

// pieces of fx.js -> meshes, those of one material joined over a square, each with the distance it is let go at, told from its own middle
const middleOf = (P) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return { c: lo.map((v, k) => (v + hi[k]) / 2), r: Math.hypot(...lo.map((v, k) => hi[k] - v)) / 2 }; };
function meshesOf(name, pieces, { cell, from = 0, to }) { return PLACE.meshesOf(pieces.map(({ material, ...p }) => ({ ...p, materialKey: material, both: false, clear: true })), { limit: LIMIT, cell: cell || Infinity }).map((m, i) => ({ type: 'mesh', name: `FX_${name}_${i}`, material: m.materialKey, positions: m.positions, normals: m.normals, uvs: m.uvs, indices: m.indices, lodIn: from, lodOut: to ? Math.ceil(to + (from ? 0 : middleOf(m.positions).r)) : 0, castShadows: false, visible: true, transparent: true, renderable: true })); }

const SHAFT = 0.06, BEAM = 0.5, GLOW = 0.85, HOT = 9, RED = 5;   // how bright, as light: the weakest of the trial's three shafts; a lamp's beam; the air by the solar tower, its hot tubes and its red lamps as the hub has them (areas/solartower/glow.js)
const HOT_OFF = { near: 0.12, far: 2, at: 400 };   // m: how far off its wall what is hot lies, near by and from `at` on, where the game cannot tell a hand's breadth in depth and showed the cold wall
function dressFx(found) {
  const look = openLook(), fx = openFx(look), nodes = { water: [], air: [], wires: [], moving: [], cars: [] }, said = new Map();
  const count = (kind, things, meshes) => { const s = said.get(kind) || { things: 0, meshes: 0, triangles: 0 }; s.things += things; s.meshes += meshes.length; s.triangles += meshes.reduce((n, m) => n + m.indices.length / 3, 0); said.set(kind, s); };
  const add = (kind, things, meshes) => { if (!meshes.length) return; nodes[FAR[kind].file].push(...meshes); count(kind, things, meshes); };
  // make: things -> pieces; list: other things than those found of that kind. What stands in the small world in the Well is let go as much sooner as it is smaller
  const laid = (kind, make, all = found[kind]) => { const small = (s) => (s.k || 1) < 0.1; for (const [name, list, by] of [[kind.toUpperCase(), all.filter((s) => !small(s)), 1], [`${kind.toUpperCase()}_SMALL`, all.filter(small), 0.02]]) if (list.length) add(kind, list.length, meshesOf(name, make(list), { cell: FAR[kind].cell, to: FAR[kind].far * by })); };
  // the river: near, a hand over its water; what is white of it further off once more, higher. The flecks have no such copy: their squares are left some 500 m off, where the hub has let go of them too
  for (const [k, lift] of [LIFT.near, LIFT.far].entries()) { const all = found.river.flatMap((r, i) => fx.river(`RIVER_${i}`, r, { lift })); for (const [what, kind] of [['flecks', 'river'], ['lace', 'white'], ['white', 'white']]) { const { near, far, cell } = FAR[kind], pieces = all.filter((p) => p.material === `fx_${what}`); if (pieces.length && (!k || far > near)) add(kind, k ? 0 : pieces.length, meshesOf(`${what.toUpperCase()}_${k ? 'FAR' : 'NEAR'}`, pieces, k ? { cell, from: near, to: far } : { cell, to: near })); } }
  laid('falls', (l) => l.flatMap((f, i) => (f.as === 'steps' ? fx.steps : fx.sheet)(`FALL_${i}`, f.geo, { speed: f.speed })));
  laid('thrown', (l) => fx.jets('THROWN', l, { along })); laid('jets', (l) => fx.jets('JETS', l, { along }));
  laid('foam', (l) => l.flatMap((s, i) => fx.foam(`FOAM_${i}`, { at: s.at, size: 44 * s.k })), found.thrown.map((j) => ({ k: j.k || 1, at: along(j, j.land).map((v, c) => v + (c === 1 ? 0.1 + 0.15 * (j.k || 1) : 0)) })));   // (it is thrown to 0.1 m under the water)
  laid('froth', (l) => l.flatMap((s, i) => fx.froth(`FROTH_${i}`, { at: s.at, size: 40 * s.k })), found.thrown.map((j) => ({ k: j.k || 1, at: along(j, j.land).map((v, c) => v + (c === 1 ? 0.1 + 0.25 * (j.k || 1) : 0)) })));
  // where a jet of the ring's lands: froth driven outward over the pool, and a breath of drops over it, each as large as its rope is thick
  const feet = found.jets.filter((j) => j.go[1] > 0).map((j) => ({ k: j.k || 1, at: along(j, 2 * j.go[1] / G), size: Math.min(5, Math.max(1.4, 9 * j.cord)) }));
  laid('splash', (l) => l.flatMap((s, i) => fx.froth(`SPLASH_${i}`, { at: [s.at[0], s.at[1] + 0.06, s.at[2]], size: s.size }).concat(fx.rings(`RINGS_${i}`, { at: [s.at[0], s.at[1] + 0.04, s.at[2]], size: 3.5 * s.size }))), feet);
  laid('mist', (l) => l.flatMap((s, i) => fx.steamCards(`MIST_${i}`, { at: s.at, r: 0.3 * s.size, tall: 0.6 * s.size, pace: 1.6, lean: 0.1 })), feet);
  if (found.hot.length) for (const far of [false, true]) add('hot', far ? 0 : found.hot.length, meshesOf(`HOT_${far ? 'FAR' : 'NEAR'}`, found.hot.flatMap((s, i) => fx.hot(`HOT_${i}`, s.geo, { colour: s.colour, power: HOT, off: (far ? HOT_OFF.far : HOT_OFF.near) * (s.k || 1) })), far ? { cell: FAR.hot.cell, from: HOT_OFF.at, to: FAR.hot.far } : { cell: FAR.hot.cell, to: HOT_OFF.at }));
  laid('loop', (l) => l.flatMap((s, i) => loopOf(s).flatMap(([what, geo]) => fx.run(`LOOP_${i}`, geo, what))));
  laid('steam', (l) => l.flatMap((s, i) => fx.steamCards(`STEAM_${i}`, { at: s.at, r: 40 * s.k, tall: 84 * s.k, pace: 84 * 0.021 * s.k })));
  laid('spray', (l) => l.flatMap((s, i) => fx.steamCards(`SPRAY_${i}`, { at: [s.at[0], s.at[1] - 0.4 * s.size, s.at[2]], r: 0.4 * s.size, tall: s.size, pace: 2.2, lean: 0.1 })));
  laid('shafts', (l) => l.flatMap((s, i) => fx.shaft(`SHAFT_${i}`, { ...s, colour: [1, 0.8, 0.61], power: SHAFT })));
  const pulses = new Map(), tongues = []; laid('airs', (l) => l.flatMap((a, i) => fx.air(`AIR_${i}`, { ...a, power: GLOW }))); laid('beacons', (l) => l.flatMap((a, i) => { if (!WHICH.lamps) return fx.air(`BEACON_${i}`, { ...a, power: RED, night: true }); const b = fx.beat(`BEACON_${i}`, { ...a, power: RED }); pulses.set(b.material, b.colour); return b.pieces; }));
  { const rooms = openRooms(look); if (WHICH.rooms && found.rooms.length) add('rooms', found.rooms.length, meshesOf('ROOMS', rooms.pieces('ROOMS', found.rooms), { cell: FAR.rooms.cell, to: FAR.rooms.far }).map((q) => ({ ...q, transparent: false }))); }
  laid('wires', (l) => fx.wires('WIRES', l.map((s) => ({ ...s, sag: s.pts })), (a, b, pts) => pts));   // (each hangs as it hangs there)
  // a lamp that turns is a node of the file, so its beam has no distance of its own; it is lit by night alone
  for (const [i, b] of found.beams.entries()) { const name = `FX_TURN_${i}`, [ray] = fx.beam(`BEAM_${i}`, { ...b, power: BEAM }), { file } = FAR.beams, m = meshesOf(`BEAM_${i}`, [ray], { cell: 0, to: 0 }); fx.turn(name, b.rate); nodes[file].push({ type: 'dummy', name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...b.at, 1], children: m }); count('beams', 1, m); }

  // a piece as the game draws every other thing of its kind. into, from: another measure for it than the world's
  const solid = (q, into = (P) => Float32Array.from(P), at = [0, 0, 0]) => { const w = look.wear(DRESS.styleOf(q.is).style, Array.isArray(q.colour) ? q.colour : [0.35, 0.33, 0.31]), p = w.metres ? DRESS.inMetres(q) : q, own = w.at ? layIn(p, w.at, w.metres) : p, ix = own.indices, turned = Uint32Array.from(ix, (_, k) => ix[k - k % 3 + 2 - k % 3]); return { positions: into(own.positions, at), normals: into(own.normals, [0, 0, 0]), uvs: own.uvs, indices: q.both ? Uint32Array.from([...ix, ...turned]) : ix, material: w.name }; };
  // what turns or swings: a node whose upright is its axle, and in it the one the script moves. Solid, in the look every other thing of its kind has
  for (const [i, s] of found.moving.entries()) { const name = `FX_MOVE_${i}`, y = s.axle, l = Math.hypot(y[1], y[2]) > 0.1 ? [1, 0, 0] : [0, 0, 1], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); }, z = unit(cross(l, y)), x = cross(y, z), into = (P, from) => { const out = new Float32Array(P.length); for (let k = 0; k < P.length; k += 3) { const d = [0, 1, 2].map((c) => P[k + c] - from[c]); [x, y, z].forEach((a, c) => { out[k + c] = a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; }); } return out; };
    const pieces = s.pieces.map((q) => solid(q, into, s.at));
    const m = meshesOf(`MOVE_${i}`, pieces, { cell: 0, to: 0 }).map((q) => ({ ...q, transparent: false, castShadows: true })); fx.turn(name, +s.rate.toFixed(4), +s.sway.toFixed(5)); nodes[FAR.moving.file].push({ type: 'dummy', name: `${name}_AXLE`, matrix: [...x, 0, ...y, 0, ...z, 0, ...s.at, 1], children: [{ type: 'dummy', name, matrix: I, children: m }] }); count('moving', 1, m); }

  // the camp fire: each tongue a node of its own, which the script lets grow and shrink and hides by day; it only gives light, by night
  for (const [i, t] of (WHICH.lamps ? found.fire : []).entries()) { const name = `FX_FIRE_${i}`, most = Math.max(...t.colour), w = look.wear('plain', t.colour.map((v) => v / most)), like = look.materials().find((m) => m.name === w.name), material = `fx_fire_${Math.round(10 * t.power)}`, by = +glowOf(t.power * most, GLOWS.night).toFixed(3); look.own.make(material, 'ksPerPixel', 0, { ksEmissive: [0, 0, 0] }, [['txDiffuse', like.samplers[0].texture]]); look.own.say(material, `[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${material}\nKEY_0 = ksEmissive\nVALUE_0 = ${by}, ${by}, ${by}\nCONDITION = ${LAMP.NIGHT}\n`);
    const m = meshesOf(`FIRE_${i}`, [{ ...t.geo, ...layIn(t.geo, w.at, null), material }], { cell: 0, to: FAR.fire.far }).map((q) => ({ ...q, transparent: false })); nodes[FAR.fire.file].push({ type: 'dummy', name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...t.at, 1], children: m }); tongues.push({ node: name, at: t.at, tall: t.tall }); count('fire', 1, m); }
  if (pulses.size || tongues.length) { look.own.say('lamps that pulse', `[SCRIPT_...]\nSCRIPT = ${LAMPS.SCRIPT}\n`); look.own.file({ name: LAMPS.SCRIPT, data: Buffer.from(LAMPS.scriptOf({ pulses: [...pulses].map(([material, colour]) => ({ material, colour })), tongues })) }); }
  if (WHICH.beams && found.hall) { look.own.say('beams', `[SCRIPT_...]\nSCRIPT = ${BEAMS.SCRIPT}\n`); look.own.file({ name: BEAMS.SCRIPT, data: Buffer.from(BEAMS.scriptOf(found.hall)) }); said.set('beams in the hall', { things: 1, meshes: 0, triangles: 0 }); }

  // the plain cars on the hall's tables and in the ring, each a node of its own for the script, which stands the player's there in their stead (look/hallcars.js)
  for (const [i, s] of found.cars.entries()) { const { near, far, file } = FAR.cars, set = (name, list, how) => meshesOf(name, list.map((q) => solid(q)), { cell: 0, ...how }).map((q) => ({ ...q, transparent: false, castShadows: true })), k = s.scale, m = [...set(`${CARS.plain(i)}_NEAR`, s.near, { to: near * k }), ...set(`${CARS.plain(i)}_FAR`, s.far, { from: Math.ceil(near * k), to: far * k * k })].map((q) => (q.lodIn ? q : { ...q, lodOut: Math.ceil(near * k) }));
    nodes[file].push({ type: 'dummy', name: `${CARS.node(i)}_PLACE`, matrix: s.pose, children: [{ type: 'dummy', name: CARS.node(i), matrix: I, children: m }] }); const held = s.blocks.length ? set(`CARBLOCKS_${i}`, s.blocks, { to: far * k }) : []; nodes[file].push(...held); count('cars', 1, [...m, ...held]); }
  if (found.cars.length) { look.own.say('hall cars', `[SCRIPT_...]\nSCRIPT = ${CARS.SCRIPT}\n`); look.own.file({ name: CARS.SCRIPT, data: Buffer.from(CARS.scriptOf(found.cars)) }); }

  const materials = look.materials(), textures = look.textures(), files = [];
  for (const [what, list] of Object.entries(nodes)) { if (!list.length) continue; const flat = (n) => (n.type === 'mesh' ? [n] : n.children.flatMap(flat)), all = list.flatMap(flat), worn = materials.filter((m) => all.some((q) => q.material === m.name)), pics = new Set(worn.flatMap((m) => m.samplers.map((s) => s.texture))), at = new Map(worn.map((m, i) => [m.name, i])), of = (n) => (n.type === 'mesh' ? { ...n, material: at.get(n.material) } : { ...n, children: n.children.map(of) });
    files.push({ name: `fx_${what}.kn5`, scene: { textures: textures.filter((t) => pics.has(t.name)), materials: worn, root: { type: 'dummy', name: `fx_${what}`, matrix: I, children: list.map(of) } } }); }
  // look.ini begins with what a whole track is told: here only what is this one's own
  const own = look.ini().replace(/\r\n/g, '\n').split(/^(?=\[)/m).filter((s) => /^\[(SHADER_REPLACEMENT|MATERIAL_ADJUSTMENT|SCRIPT)_/.test(s)).map((s) => s.trim()), ini = ['; written by the track builder: what flows, steams and shines, and the lamps by night', ...own, lampsIni(found.lamps.filter((l) => !l.street)).trim()].filter(Boolean).join('\n\n') + '\n', street = `; written by the track builder: the street lamps by night, for a track that has not lit them itself\n\n${lampsIni(found.lamps.filter((l) => l.street))}`, crlf = (t) => Buffer.from(t.replace(/\n/g, '\r\n'));
  if (found.lamps.length) said.set('lamps', { things: found.lamps.length, meshes: 0, triangles: 0 });
  return { files, beside: [{ name: SETTINGS, data: crlf(ini) }, { name: STREET, data: crlf(street) }, ...look.files()], said };
}
// the water on the loop's road, [metres from the top, seconds from the top], and the white heap at each foot, whose first number is past all of that water's (roadside/ring/loop.js FOAM). Both a little off the road
function loopOf(s) {
  const A = s.aFlow.array, k = s.aFlow.size, I = s.indices, heap = [], sheet = [], most = Math.max(...Array.from({ length: A.length / k }, (_, i) => (A[k * i + 1] > 0 ? A[k * i] : 0))); for (let t = 0; t < I.length; t += 3) (A[k * I[t]] > most + 0.5 ? heap : sheet).push(I[t], I[t + 1], I[t + 2]);
  const uvs = (f) => { const u = new Float32Array(s.uvs.length); for (let i = 0; i < u.length / 2; i++) u.set(f(i), 2 * i); return u; }, up = pushed(s, 0.1);
  // two films of it, the second a hand nearer the eye, coarser and quicker: one picture that runs over a smooth shape still reads as a picture
  return [['flecks', { ...up, uvs: uvs((i) => [s.uvs[2 * i], A[k * i + 1]]), indices: sheet }], ['white', { ...pushed(s, 0.16), uvs: uvs((i) => [s.uvs[2 * i] * 1.7 + 9, A[k * i + 1] * 0.7]), indices: sheet }], ['white', { ...up, uvs: uvs((i) => [s.uvs[2 * i], s.uvs[2 * i + 1] * 1.5]), indices: heap }]].filter(([, g]) => g.indices.length);
}

function stopsOf(found) {
  const out = [], see = (name, eye, look, more = {}) => out.push({ name, eye: eye.map((v) => +v.toFixed(2)), look: look.map((v) => +v.toFixed(2)), fov: 56, hour: 'noon', ...more }), off = (p, to, d, up) => { const a = [to[0] - p[0], to[2] - p[2]], l = Math.hypot(...a) || 1; return [p[0] + a[0] / l * d, p[1] + up, p[2] + a[1] / l * d]; };
  const mean = (l) => [0, 1, 2].map((k) => l.reduce((s, p) => s + p[k], 0) / l.length), HUB = [0, 0, 0], rows = found.river.flatMap((r) => r.rows), at = (r) => [r.x, r.y, r.z];
  if (rows.length > 60) { const i = rows.length >> 1, w = rows.findIndex((r, k) => k >= 14 && r.broken > 0.8); see('fx-river', [rows[i].x, rows[i].y + 9, rows[i].z], at(rows[i + 16]), { again: 2 }); if (w > 0) see('fx-white-water', [rows[w - 12].x, rows[w - 12].y + 5, rows[w - 12].z], at(rows[Math.min(rows.length - 1, w + 8)]), { again: 2 }); }
  const jets = found.thrown.filter((j) => (j.k || 1) > 0.5); if (jets.length) { const m = mean(jets.map((j) => along(j, j.land))); see('fx-dam', off(m, HUB, 150, 34), mean([m, ...jets.map((j) => j.from)]), { again: 1 }); }
  if (found.jets.length) { const far = found.jets.filter((j) => Math.hypot(j.from[0], j.from[2]) > 90), m = mean((far.length ? far : found.jets).map((j) => j.from)); see('fx-ring', off(m, HUB, -58, 5), [m[0], m[1] + 8, m[2]], { again: 1 }); see('fx-ring-night', off(m, HUB, -58, 5), [m[0], m[1] + 8, m[2]], { hour: 'night' }); }
  const tall = found.steam.filter((s) => s.k > 0.5); if (tall.length) { const m = mean(tall.map((s) => s.at)); see('fx-towers', off(m, HUB, 620, 70), [m[0], m[1] + 20, m[2]], { again: 4 }); }
  if (found.wires.length) { const long = (q) => Math.hypot(...q.a.map((v, k) => v - q.b[k])), away = (q) => Math.min(...[HUB, ...found.thrown.map((j) => j.from)].map((p) => Math.hypot(q.a[0] - p[0], q.a[2] - p[2]))), s = found.wires.reduce((a, b) => ((away(b) > 600 ? long(b) : 0) > (away(a) > 600 ? long(a) : 0) ? b : a)), m = mean([s.a, s.b]), way = [s.b[0] - s.a[0], s.b[2] - s.a[2]], l = Math.hypot(...way) || 1; see('fx-wires', [s.a[0] - way[0] / l * 40 - way[1] / l * 30, s.a[1] - 24, s.a[2] - way[1] / l * 40 + way[0] / l * 30], m); }
  for (const [i, a] of found.airs.entries()) see(`fx-glow${i || ''}`, off(a.at, HUB, 620, -60), a.at); for (const [i, b] of found.beams.entries()) see(`fx-beam${i || ''}`, off(b.at, HUB, 60, -4), b.at, { hour: 'night', again: 2 }); for (const [i, s] of found.shafts.entries()) see(`fx-shaft${i || ''}`, off(s.to, HUB, 38, 6), mean([s.from, s.to, s.to]));
  return out;
}
module.exports = { tongueOf, gather, dressFx, stopsOf, lampsIni, meshesOf, thrownOf, along, FAR, EMPTY, LEFT, UNSAID };
