// worldhall.js: WHAT STANDS IN THE HUB'S HALL AND IS NOT PART OF ITS BUILDING: in each bay a round table of turned steel in a stone ring with a line of light, two masts, two light bars on a frame, and a car on the table.
// The page puts them up itself (hub/bays.js, ringlayout.js), so the building that worldwhole.js stands up has none. The sizes are theirs.
//
//   hallPieces({ THREE, sizes, layout, plainCar })   sizes: hub/sizes.js hubSizes(n); layout: ringlayout.js; plainCar: roadside/ring/cars_plain.js -> { near: [piece], far: [piece], materials }
// THE CARS ARE THE PLAIN ONE the hub itself draws where a car is not installed: the player's own are the player's, and nothing of them is written into a file.
//   loopCars(loop)                                   the three in the ring, the same way
'use strict';
const { marbleOf } = require('./worldplace.js');
const COLOURS = { 'hall-steel': [0.42, 0.43, 0.44], 'hall-frame': [0.18, 0.185, 0.19], 'hall-stone': [0.29, 0.275, 0.25], 'hall-glow': [0.9, 0.8, 0.62], 'hall-tyre': [0.02, 0.02, 0.021], 'hall-glass': [0.03, 0.035, 0.04], 'hall-paint-0': [0.02, 0.07, 0.3], 'hall-paint-1': [0.42, 0.02, 0.018], 'hall-paint-2': [0.6, 0.58, 0.52] };
const PAINTS = 3, SEAM = 0.28;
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
  // the car, its body, its bubble and its wheels told apart: kind 0 the body; of the black, what lies lower than the bubble's foot is a tyre
  const carOf = ({ position: P, normal: N, extra: E, index: I }, paint) => { const by_ = new Map(); for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], low = v.every((q) => P[3 * q + 1] < 0.8 && Math.abs(P[3 * q]) > 0.7), k = E[2 * v[0]] < 1 ? paint : low ? 'hall-tyre' : 'hall-glass'; if (!by_.has(k)) by_.set(k, { k, p: [], n: [] }); const o = by_.get(k); for (const q of v) { o.p.push(P[3 * q], P[3 * q + 1] + H, P[3 * q + 2]); o.n.push(N[3 * q], N[3 * q + 1], N[3 * q + 2]); } } return [...by_.values()]; };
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
module.exports = { hallPieces, loopCars, COLOURS };
