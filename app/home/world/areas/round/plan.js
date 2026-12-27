// app/home/world/areas/round/plan.js: THE TWO BUILDINGS OUT BY THE RIVER ROADS, in numbers: what stands where round each place's own middle, which is the middle of its pool. Own metres, +z the way it looks.
// Plain numbers, no three.js: node can read it. The shapes are made in Blender (tools/blender/round/round.py), which says the same sizes.
//
//   PLACES.<name>     { radius, pool: { k, jets, reach, up, tall }, walk, copies, panels, plants }
//     pool     k: its size, 1 is 18 m to the water's edge; jets: how many arcs spring from its edge toward the middle, how far each reaches and how high it goes, m; tall: the one in the middle
//     copies   [{ part, x, y, z, turn, k }] turn: radians about y, k: scale
//   jetsOf(P)         the jets as roadside/ring/jets.js dropsOf() takes them, in own metres
//   cellsOf(P)        the pool's water in cells, one to a jet: [{ a0, a1, r0, r1, at: [x, z], strong }], for the rings where each lands
const D = Math.PI / 180, G = 9.81;
export const WATER = 0.30, EDGE = 18, BAY = 10 * D;
export const TRAYS = [{ r: 33.4, y: 3.55 }, { r: 36.3, y: 7.35 }, { r: 39.2, y: 11.15 }], LIP = 1.64, SOIL = 1.30, ROOF = 11.63;
const BAYS = 9, HALF = BAYS / 2 * BAY, bays = Array.from({ length: BAYS }, (_, i) => (i + 0.5) * BAY - HALF);

// the arch of a bay is made toward -z; turned by t about y it looks from (-sin t, -cos t) to the middle
const terraces = {
  radius: 62, half: HALF, pool: { k: 1, jets: 12, reach: 6.6, up: 3.1, tall: 8.5 }, walk: { r: 23.2, court: 32.3, half: HALF },
  copies: [...bays.map((turn) => ({ part: 'terrace', x: 0, y: 0, z: 0, turn, k: 1 })), ...[-1, 1].map((s) => ({ part: 'fin', x: 0, y: 0, z: 0, turn: s * (HALF + 0.3 / 40), k: 1 }))],
  panels: bays.slice(1, -1).map((t) => ({ x: -43.4 * Math.sin(t), y: ROOF, z: -43.4 * Math.cos(t), turn: t, k: 1 })),
};
const V = [{ x: 0, z: -21, k: 1 }, { x: -16.3, z: -23.4, k: 0.80 }, { x: 14.6, z: -25.2, k: 0.62 }];
const vaults = {
  radius: 50, vaults: V, pool: { k: 0.62, jets: 8, reach: 3.9, up: 2.2, tall: 5.5 }, walk: { r: 14.4 },
  copies: V.map(({ x, z, k }, i) => ({ part: 'vault', x, y: 0, z, turn: [0, 0.10, -0.12][i], k })),
  panels: [-1, 0, 1].map((i) => ({ x: 0, y: 9.92, z: -20.4 + i * 2.75, turn: 0, k: 1 })),
};
export const PLACES = { round_terraces: terraces, round_vaults: vaults };

const polar = (r, a) => [r * Math.sin(a), r * Math.cos(a)];
export function jetsOf({ pool: { k, jets, reach, up, tall } }) {
  const y = WATER + 0.02, v = (h) => Math.sqrt(2 * G * h), T = 2 * v(up) / G, r = EDGE * k - 1.1, list = [{ from: [0, y, 0], go: [0, v(tall), 0], drops: 420, wild: 0.30, size: 0.17, cord: 0.26, mist: 3 }];
  for (let i = 0; i < jets; i++) { const [s, c] = polar(1, 2 * Math.PI * (i + 0.5) / jets); list.push({ from: [s * r, y, c * r], go: [-s * reach / T, v(up), -c * reach / T], drops: 190, wild: 0.24, size: 0.14, cord: 0.20, mist: 1 }); }
  return list;
}
export function cellsOf({ pool: { k, jets, reach } }) {
  const R = EDGE * k, in0 = R * 0.24, land = R - 1.1 - reach, w = 2 * Math.PI / jets;
  return [{ a0: 0, a1: 2 * Math.PI, r0: 0, r1: in0, at: [0, 0], strong: 1.7 }, ...Array.from({ length: jets }, (_, i) => ({ a0: i * w, a1: (i + 1) * w, r0: in0, r1: R + 0.04, at: polar(land, (i + 0.5) * w), strong: 1.1 }))];
}
