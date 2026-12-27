// worldhall.js: WHAT STANDS IN THE HUB'S HALL AND IS NOT PART OF ITS BUILDING: in each bay a round table of turned steel in a stone ring with a line of light, two masts, two light bars on a frame, and a car on the table.
// The page puts them up itself (hub/bays.js, ringlayout.js), so the building that worldwhole.js stands up has none. The sizes are theirs.
//
//   hallPieces({ THREE, sizes, layout, plainCar })   sizes: hub/sizes.js hubSizes(n); layout: ringlayout.js; plainCar: roadside/ring/cars_plain.js -> { near: [piece], far: [piece], materials }
// THE CARS ARE THE PLAIN ONE the hub itself draws where a car is not installed: the player's own are the player's, and nothing of them is written into a file.
//   loopCars(loop)                                   the three in the ring, the same way
//   carStands({ hall, loop }) -> { stands, stood }   the same plain cars again, each told apart from its place, for a script to turn them and to stand the player's own there (look/hallcars.js). stands: [{ at, scale, pose: the
//                                                    matrix from a life-size car (its tyres on y = 0) to the world, near, far: [piece] as the car lies in it, blocks: [piece] what holds one in the ring, in the world's metres;
//                                                    want: the words of the car that belongs there, stone: the colour it is cut from, raise: m it is lifted off its place }]. stood: file -> the points of all of them in the world's files
'use strict';
const { marbleOf } = require('./worldplace.js');
const COLOURS = { 'hall-steel': [0.42, 0.43, 0.44], 'hall-frame': [0.18, 0.185, 0.19], 'hall-stone': [0.29, 0.275, 0.25], 'hall-glow': [0.9, 0.8, 0.62], 'hall-tyre': [0.02, 0.02, 0.021], 'hall-glass': [0.03, 0.035, 0.04], 'hall-paint-0': [0.02, 0.07, 0.3], 'hall-paint-1': [0.42, 0.02, 0.018], 'hall-paint-2': [0.6, 0.58, 0.52] };
const PAINTS = 3, SEAM = 0.28;
// a plain car, its body, its bubble and its wheels told apart: kind 0 the body; of the black, what lies lower than the bubble's foot is a tyre. up: m its place is higher
function carParts({ position: P, normal: N, extra: E, index: I }, paint, up = 0) { const by_ = new Map(); for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], low = v.every((q) => P[3 * q + 1] < 0.8 && Math.abs(P[3 * q]) > 0.7), k = E[2 * v[0]] < 1 ? paint : low ? 'hall-tyre' : 'hall-glass'; if (!by_.has(k)) by_.set(k, { k, p: [], n: [] }); const o = by_.get(k); for (const q of v) { o.p.push(P[3 * q], P[3 * q + 1] + up, P[3 * q + 2]); o.n.push(N[3 * q], N[3 * q + 1], N[3 * q + 2]); } } return [...by_.values()]; }
function hallPieces({ THREE, sizes: S, layout: { frameAt, buildSlot, H, R }, plainCar }) {
  const near = [], far = [], car = plainCar(), none = new THREE.MeshBasicMaterial(), slot = buildSlot(THREE, { housing: none, dark: none }), { bars, blades } = slot.emitters, r0 = R + 0.07, r1 = R + 1.05, by = bars[0].position.y, bx = Math.abs(bars[0].position.x);
  const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; return { p: q.attributes.position.array, n: q.attributes.normal.array }; };
  // the table's top in rings, with the seams between its eight plates as thin dark strips a hair over it
  const steel = [new THREE.CylinderGeometry(R, R, H, 96, 1, false).translate(0, H / 2, 0)], frame = [], stone = [new THREE.RingGeometry(r0, r1 - 0.04, 96, 1).rotateX(-Math.PI / 2).translate(0, H, 0), new THREE.CylinderGeometry(r1 - 0.04, r1, H, 96, 1, true).translate(0, H / 2, 0)], glow = [new THREE.RingGeometry(r0 + 0.5, r0 + 0.55, 96, 1).rotateX(-Math.PI / 2).translate(0, H + 0.004, 0)];
  for (const r of [0.55, R - SEAM]) frame.push(new THREE.RingGeometry(r - 0.012, r + 0.012, 96, 1).rotateX(-Math.PI / 2).translate(0, H + 0.004, 0)); for (let k = 0; k < 8; k++) frame.push(new THREE.PlaneGeometry(R - SEAM - 0.55, 0.02).rotateX(-Math.PI / 2).translate((R - SEAM + 0.55) / 2, H + 0.004, 0).rotateY(k * Math.PI / 4));
  for (const b of bars) { frame.push(new THREE.BoxGeometry(0.5, 0.14, 6.7).translate(b.position.x, by + 0.075, 0)); glow.push(b.geometry.clone().translate(b.position.x, by - 0.004, b.position.z)); }
  for (const z of [-2.7, 2.7]) { frame.push(new THREE.BoxGeometry(2 * bx + 1, 0.08, 0.12).translate(0, by + 0.19, z)); for (const x of [-(bx + 0.45), bx + 0.45]) frame.push(new THREE.CylinderGeometry(0.014, 0.014, S.ceil - by - 0.23, 6).translate(x, (S.ceil + by + 0.23) / 2, z)); }
  for (const b of blades) { frame.push(new THREE.BoxGeometry(0.44, S.ceil, 0.2).translate(0, 0, -0.13).applyQuaternion(b.quaternion).translate(b.position.x, S.ceil / 2, b.position.z)); glow.push(b.geometry.clone().applyQuaternion(b.quaternion).translate(b.position.x, b.position.y, b.position.z)); }
  const shapes = [['hall-steel', steel], ['hall-frame', frame], ['hall-stone', stone], ['hall-glow', glow]].flatMap(([k, l]) => l.map((g) => ({ k, ...flat(g) })));
  const carOf = (q, paint) => carParts(q, paint, H);
  const put = (list, { k, p, n }, f) => { const c = Math.cos(f.rotY), s = Math.sin(f.rotY), m = p.length / 3, positions = new Float32Array(p.length), normals = new Float32Array(p.length), uvs = new Float32Array(2 * m), indices = Uint32Array.from({ length: m }, (_, i) => i);
    for (let i = 0; i < m; i++) { const [x, y, z, a, b, d] = [p[3 * i], p[3 * i + 1], p[3 * i + 2], n[3 * i], n[3 * i + 1], n[3 * i + 2]]; positions.set([f.x + x * c + z * s, S.floor + y, f.z - x * s + z * c], 3 * i); normals.set([a * c + d * s, b, d * c - a * s], 3 * i); uvs.set([x, z], 2 * i); }
    list.push({ positions, normals, uvs, indices, materialKey: k, is: k, what: 'hub: the hall', both: false, clear: false }); };
  S.bays.forEach((a, i) => { const f = frameAt(a, S.N, S.rr), paint = `hall-paint-${i % PAINTS}`; for (const q of shapes) put(near, q, f); for (const q of carOf(car.near, paint)) put(near, q, f); for (const q of carOf(car.far, paint)) put(far, q, f); for (const q of shapes.filter((e) => e.k === 'hall-steel' || e.k === 'hall-stone')) put(far, q, f); });
  return { near, far, materials: Object.fromEntries(Object.entries(COLOURS).map(([k, colour]) => [k, { colour, from: 'hub/bays.js, or our own paint' }])) };
}
// the three that hang in the ring over the drive, cut in marble (roadside/ring/cars.js), the plain car for the same reason. loop: { spots, placeCar, plainCar, kinds }
function loopCars({ spots, placeCar, plainCar, kinds }) {
  const materials = {}, near = [], far = [];
  for (const spot of spots) { const placed = placeCar(spot, plainCar(kinds[spot.name])); for (const [list, a] of [[near, placed.near], [far, placed.far]]) { const by = new Map(), n = a.position.length / 3;
    for (let t = 0; t < a.index.length; t += 3) { const { key, colour, from } = marbleOf(a.extra[a.size * a.index[t]]); materials[key] = { colour, from }; if (!by.has(key)) by.set(key, []); by.get(key).push(a.index[t], a.index[t + 1], a.index[t + 2]); }
    for (const [key, ix] of by) list.push({ positions: a.position, normals: a.normal, uvs: new Float32Array(2 * n), indices: Uint32Array.from(ix), materialKey: key, is: key, what: `ring: ${spot.name}`, both: false, clear: false }); } }
  return { near, far, materials };
}
// THE SAME CARS, EACH IN ITS OWN MEASURE. The player's own are longer than the plain one and their wheels stand elsewhere, so in the ring they are lifted a little off the road, and the blocks go so much further into their tyres
const RAISE = 0.06, INTO = 0.1, own = (p, n, ix, is, colour) => ({ positions: Float32Array.from(p), normals: Float32Array.from(n), uvs: new Float32Array(2 * p.length / 3), indices: Uint32Array.from(ix), is, colour });
function poseOf(THREE, from, to, n) {   // the one matrix that takes the first n points of `from` to those of `to`, from four of them that lie far apart
  const far = (k, s) => { let b = 0; for (let i = 1; i < n; i++) if (s * from[3 * i + k] > s * from[3 * b + k]) b = i; return b; }, four = [far(0, 1), far(0, -1), far(2, 1), far(1, 1)], of = (P) => new THREE.Matrix4().set(...[0, 1, 2].flatMap((k) => four.map((i) => P[3 * i + k])), 1, 1, 1, 1), M = of(to).multiply(of(from).invert()), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromArray(from, 3 * i).applyMatrix4(M); const off = Math.hypot(v.x - to[3 * i], v.y - to[3 * i + 1], v.z - to[3 * i + 2]); if (!(off < 0.002)) throw new Error(`worldhall: a car in the ring is not its plain one turned and scaled: ${off} m off`); } return M;
}
function carStands({ hall, loop }) {
  const { THREE, sizes: S, layout: { frameAt, H }, plainCar } = hall, stands = [], stood = {}, still = (file, list) => { const to = stood[file] = stood[file] || []; for (const q of list) for (const v of q.positions) to.push(v); }, car = plainCar();
  const all = hallPieces(hall), ours = (q) => /^hall-(paint-\d|tyre|glass)$/.test(q.is); still('hub.kn5', [...all.near, ...all.far].filter(ours));
  S.bays.forEach((a, i) => { const f = frameAt(a, S.N, S.rr), at = [f.x, S.floor + H, f.z], parts = (c) => carParts(c, `hall-paint-${i % PAINTS}`).map((q) => own(q.p, q.n, q.p.keys().filter((k) => k % 3 === 0).map((k) => k / 3), q.k, COLOURS[q.k])); stands.push({ at, scale: 1, pose: new THREE.Matrix4().makeRotationY(f.rotY).setPosition(...at).toArray(), near: parts(car.near), far: parts(car.far), blocks: [] }); });
  if (loop) { const { near, far } = loopCars(loop); still('ring.kn5', [...near, ...far]); for (const spot of loop.spots) { const c = loop.plainCar(loop.kinds[spot.name]), placed = loop.placeCar(spot, c), n = c.near.position.length / 3, M = poseOf(THREE, c.near.position, placed.near.position, n), stone = marbleOf(loop.kinds[spot.name]).colour, up = new THREE.Vector3(0, 1, 0).transformDirection(M);
    const parts = (q) => { const by = new Map(); for (let t = 0; t < q.index.length; t += 3) { const { key, colour } = marbleOf(q.extra[2 * q.index[t]]); if (!by.has(key)) by.set(key, { key, colour, ix: [] }); by.get(key).ix.push(q.index[t], q.index[t + 1], q.index[t + 2]); } return [...by.values()].map(({ key, colour, ix }) => own(q.position, q.normal, ix, key, colour)); };
    // a block's top is its two points nearer the car: four faces of four points each, those two first (roadside/ring/cars.js)
    const P = placed.near.position.slice(3 * n), N = placed.near.normal.slice(3 * n), more = placed.near.index.filter((v) => v >= n).map((v) => v - n), { key, colour } = marbleOf(placed.near.extra[2 * n]); for (let i = 0; i < P.length / 3; i++) if (i % 4 < 2) [up.x, up.y, up.z].forEach((v, k) => { P[3 * i + k] += v * INTO * spot.scale; });
    stands.push({ at: new THREE.Vector3().setFromMatrixPosition(M).toArray(), scale: spot.scale, pose: M.toArray(), near: parts(c.near), far: parts(c.far), blocks: more.length ? [own(P, N, more, key, colour)] : [], want: [spot.name], stone, raise: RAISE }); } }
  return { stands, stood };
}
module.exports = { hallPieces, loopCars, carStands, COLOURS };
