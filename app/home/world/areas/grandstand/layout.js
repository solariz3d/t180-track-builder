// app/home/world/areas/grandstand/layout.js: WHERE THE STAND'S PIECES GO, in the area's own metres (plan.js): x to the left of someone looking out from the seats,
// z out over the level floor, yaw in radians, 0 facing out. Pure.
//   XS, END, DOORS          the bays' middles; the stand's half length; the bays whose walks have tunnels into the rock
//   PLACES, CLEAR           as base/layout.js has them
export const BAY = 14, BAYS = 24, DOORS = [2, 6, 10, 13, 17, 21];
export const XS = Array.from({ length: BAYS }, (_, i) => (i - (BAYS - 1) / 2) * BAY), END = BAYS * BAY / 2;
const at = (x, z, yaw = 0, o = {}) => ({ x, y: 0, z, yaw, ...o }), row = (a, b, step, f) => { const out = []; for (let q = a; q <= b + 1e-6; q += step) out.push(f(q)); return out; };
// the floors and back walls of the two walks and the concourse (tools/blender/grandstand/stand.py works them out from its rows)
export const WALKS = [{ y: 34.1, z: 91.6 }, { y: 55.24, z: 49.6 }, { y: 74.54, z: 12.0 }], DECK = { y: 18, z: 152 };

export const PLACES = {
  tower: [at(-222, 166)],
  mast: [at(-300, 262, Math.PI), at(-100, 262, Math.PI), at(100, 262, Math.PI), at(300, 262, Math.PI), at(204, 160)],
  portal: DOORS.flatMap((i) => WALKS.map((w) => at(XS[i], w.z + 0.25, 0, { y: w.y, up: true }))),
  kiosk: [1, 4, 8, 12, 15, 19, 22].map((i) => at(XS[i], 137.4, 0, { y: DECK.y, up: true })),
  gantry: [at(56, 200, Math.PI / 2)],
  marshal: [at(-140, 219, Math.PI), at(20, 219, Math.PI), at(150, 219, Math.PI)],
  barrier: row(-165, 165, 6, (x) => at(x, 184)).concat(row(-165, -57, 6, (x) => at(x, 216, Math.PI)), row(69, 165, 6, (x) => at(x, 216, Math.PI))),
  bench: [at(-172, 184, 0.2), at(172, 184, -0.2), at(-172, 216, 0.1), at(-51, 216.5, -0.15), at(63, 216.5, 0.15), at(172, 216, 0)],
};

export const CLEAR = [
  { name: 'along the foot of the stand', x: 0, z: 200, w: 900, d: 26, over: ['gantry'] },
  { name: 'under the promenade', x: 0, z: 141, w: 330, d: 14, over: ['kiosk'] },
  { name: 'the level floor', x: 0, z: 480, w: 2300, d: 380 },
];
