// app/home/world/areas/grandstand/layout.js: WHERE THE STAND'S PIECES GO, in the area's own metres (plan.js): x to the left of someone looking out from the seats,
// z out over the level floor, yaw in radians, 0 facing out. Pure.
//   XS, END, DOORS          the bays' middles; the stand's half length; the bays whose walks have tunnels into the rock
//   PLACES, CLEAR           as base/layout.js has them
export const BAY = 14, BAYS = 24, DOORS = [2, 6, 10, 13, 17, 21];
export const XS = Array.from({ length: BAYS }, (_, i) => (i - (BAYS - 1) / 2) * BAY), END = BAYS * BAY / 2;
const at = (x, z, yaw = 0, o = {}) => ({ x, y: 0, z, yaw, ...o }), row = (a, b, step, f) => { const out = []; for (let q = a; q <= b + 1e-6; q += step) out.push(f(q)); return out; };
// the floors and back walls of the two walks and the concourse (tools/blender/grandstand/stand.py works them out from its rows)
export const ROWS = [{ y: 18, z: 130 }, { y: 37.3, z: 91.6 }, { y: 58.44, z: 49.6 }];   // the lowest row of each tier: its floor and its front edge
export const WALKS = [{ y: 34.1, z: 91.6 }, { y: 55.24, z: 49.6 }, { y: 74.54, z: 12.0 }], DECK = { y: 18, z: 152 };

let seed = 9; const R = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8 & 0xffff) / 65536; };
// scrub in the promenade's trough and in the troughs that climb the two end walls (stand.py's TIERS, ROW, RISE)
const CLIMB = [[36, 18, 130], [40, 37.3, 91.6], [36, 58.44, 49.6]].flatMap(([n, y, z]) => { const out = []; for (let k = 1; k < n - 5; k += 8) out.push([y + k * 0.46 + 1.8, z - k * 0.9 - 3]); return out; });
export const GREEN = [...row(-166, 166, 1.5, (x) => at(x + R(), DECK.z - 0.97, R() * 6.28, { y: DECK.y + 0.48, scale: 0.7 + 0.6 * R(), up: true })).filter(() => R() > 0.2),
  ...CLIMB.flatMap(([y, z]) => [-1, 1].flatMap((s) => [-2, -0.7, 0.7, 2].map((d) => at(s * END + 0.3 * s + 1.35, z + d, R() * 6.28, { y, scale: 0.9 + 0.7 * R(), up: true }))))];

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

// after dark: the few tubes under the roof still kept burning, each with a lamp that lights what is round it, and the lamps under the promenade
export const STRIPS = [[-136.4, 22, 89.2], [-59.6, 22, 89.2], [-52.2, 50.5, 89.5], [17.6, 22, 89.2], [94.4, 22, 89.2], [150.4, 22, 89.2]].map(([x, z, y]) => at(x, z, 0, { y, up: true }));
export const NIGHT = [{ at: [-222, 12, 166], colour: [1, 0.8, 0.55], power: 7, reach: 36 }, ...[-120, -40, 92].map((x) => ({ at: [x, 15, 141], colour: [1, 0.74, 0.44], power: 7, reach: 40 })),
  ...STRIPS.map(({ x, y, z }) => ({ at: [x, y - 8, Math.min(z + 11, 52)], colour: [1, 0.66, 0.36], power: 27, reach: 74 })), { at: [0, 42, 91], colour: [1, 0.72, 0.42], power: 2.5, reach: 24 }];

export const CLEAR = [
  { name: 'along the foot of the stand', x: 0, z: 200, w: 900, d: 26, over: ['gantry'] },
  { name: 'under the promenade', x: 0, z: 141, w: 330, d: 14, over: ['kiosk'] },
  { name: 'the level floor', x: 0, z: 480, w: 2300, d: 380 },
];
