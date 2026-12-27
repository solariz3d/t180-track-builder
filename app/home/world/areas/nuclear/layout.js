// app/home/world/areas/nuclear/layout.js: WHERE EVERYTHING IN THE NUCLEAR PLANT STANDS. Plain data in the plant's own frame (../plan.js: +z toward the hub, x to the
// right seen from in front, y 0 the pad), so the buildings, the mirror in the water, the lamps and the checks all read one place.
//
// The order from the gate back: the fence, two reservoirs with the road between them, three units in a row (dome before turbine hall), the pipe rack, the fan
// towers. The dome is in front because the water is: that is what the reservoirs double. The switchyard is on the right, the water works on the left.
import { AREAS } from '../plan.js';

export const BASINS = AREAS.nuclear.basins, WATER_Y = -0.75;       // the water's level, under the pad's
export const UNITS = [-390, -30, 330];                             // x of each unit: the middle one closes the view up the road
export const DOME = { z: 70, r: 23.5, wall: 36.5, top: 60 };
export const AUX = { w: 88, d: 60, h: 26 };
export const HALL = { z: 8, w: 96, d: 44, h: 40, glass: [30, 34] };
export const STEAM_Z = 35, RACK = { z: -60, x0: -558, x1: 558, step: 12 };
export const STACKS = UNITS.map((x) => ({ x: x + 58, z: 48, h: 76, r: 1.6 }));
export const FAN = { r: 46, h: 14, stack: 4 };
// three to a unit, with 32 m and more between them: a road can go through the middle of each group
// (each one's stair and risers are turned out of the group, off that road)
export const FANS = UNITS.flatMap((x) => [[x - 62, -235, -1.0], [x + 62, -235, 1.3], [x, -350, Math.PI]]).map(([x, z, yaw]) => ({ x, z, yaw }));
export const SPRAY = [-570, -210, 150].map((x) => ({ x, z: 62, w: 60, d: 110, y: 1.0 }));
export const CLARIFIERS = [[-652, -110], [-612, -110], [-652, -152], [-612, -152]].map(([x, z]) => ({ x, z, r: 14.6, y: 3.4 }));
export const INTAKES = [{ x: -570, z: 256, yaw: 0 }, { x: 480, z: 316, yaw: 0 }];
export const SPILLS = [{ x: 528.4, z: 420, yaw: -Math.PI / 2 }, { x: -648.4, z: 330, yaw: Math.PI / 2 }];
// the fall in a spillway's own frame: twelve drops of 0.6 m, 1.2 m apart, from a floor at 3.2 to one at -4, 24.8 m wide
export const FALL = { w: 24.4, top: 3.2, low: -4, z0: -12, z1: -6, z2: 15.5, step: 1.2, drop: 0.6, n: 12 };
export const YARD = { x: 612, z: 45, w: 150, d: 220 };
export const TRANSFORMERS = UNITS.flatMap((x) => [x - 22, x + 22]).map((x) => ({ x, z: -30, yaw: Math.PI }));
export const GATE = { x: -30, z: 612, half: 8 };
export const FENCE = { x0: -714, x1: 714, z0: -438, z1: 612 };
// the pylons between the yard and the plan's own line, which begins at the last of them
export const YARD_LINE = [[612, 175], [618, 330], [600, 588], [365, 600], [130, 640]];

// level ground dressed: [surface, x0, x1, z0, z1, top]. A later one lies over an earlier
export const PAVING = [
  ['gravel', -700.1, 700.1, -425, 225, 0.10],   // (past the roads' ends: their end faces and its own would lie in one plane)
  ['asphalt', -700, 700, 133, 145, 0.18], ['asphalt', -36, -24, 145, 616, 0.18],                       // along the front, and the road up from the gate
  ['asphalt', -700, 700, -66, -54, 0.18], ['asphalt', -700, 700, -178, -168, 0.18],                    // under the rack, and before the fans
  ['asphalt', -700, -690, -168, 133, 0.18], ['asphalt', 520, 530, -168, 133, 0.18], ['asphalt', -704, -694, 145, 580, 0.18],
  ...UNITS.map((x) => ['concrete', x - 68, x + 74, -46, 122, 0.24]),
];

// from there the tar goes down to the road outside and in to its width: from [z, half its width, its top, its edge line off the middle] to the same
export const APPROACH = { x: -30, from: [616, 6, 0.18, 5.4], to: [630.6, 4.03, -0.07, 3.73] };   // (at 628, where the road ends, as wide and as high as that; its own end lies buried under the road, or a lamp shines on it and it is a red line across)

// the height of the paving at a place: the last laid there
export const topAt = (x, z) => PAVING.reduce((y, [, xa, xb, za, zb, top]) => (x >= xa && x <= xb && z >= za && z <= zb ? top : y), 0);

// THE MIDDLE LAYER: what people built to run the big things: a workshop each side, an office where the road comes in, a yard for stores behind the last hall,
// storm drains along the front road. { x, z, yaw }, by shape
export const SITE = (() => {
  const R = (a) => a * Math.PI / 180, nose = (a) => R(a - 90), out = { workshop: [{ x: -640, z: -22, yaw: 0 }, { x: 456, z: 58, yaw: 0 }], office: [{ x: 66, z: 192, yaw: 0 }], carport: [{ x: 124, z: 196, yaw: 0 }, { x: 124, z: 172, yaw: Math.PI }],
    mast: [[-480, 128], [-120, 128], [240, 128], [505, 20], [-470, -165], [-110, -165], [250, -165]].map(([x, z]) => ({ x, z, yaw: 0 })), valves: UNITS.map((x) => ({ x: x - 88, z: -28, yaw: 0 })),
    crane: [{ x: 486, z: 100, yaw: nose(64) }, { x: -584, z: -38, yaw: nose(100) }], flatbed: [{ x: 440, z: 90, yaw: nose(4) }, { x: 505, z: -28, yaw: nose(182) }, { x: -654, z: 4, yaw: nose(12) }, { x: 96, z: 136.4, yaw: nose(90) }],
    pickup: [[116, 196, 0], [121.5, 196, 180], [126.6, 196.2, 2], [121.3, 172, 180], [131.8, 171.8, 1], [-20, 126, 84], [352, 114, 20], [-626, 1, -8], [425, 76, 95], [-330, -171, 90], [180, -176, -90], [596, 128, 14]].map(([x, z, a]) => ({ x, z, yaw: nose(a) })),
    pipes: [{ x: 426, z: -20, yaw: 0 }, { x: 426, z: -29, yaw: 0 }, { x: 444, z: -20, yaw: R(3) }, { x: -560, z: -126, yaw: R(90) }], drums: [{ x: 470, z: 8, yaw: R(20) }, { x: 482, z: 10, yaw: R(75) }, { x: 540, z: 142, yaw: 0 }], container: [], barrier: [], drain: [] };
  // containers in rows, some two high, none quite square to the next
  [[462, -18, 5], [462, -27, 5], [-540, -120, 3]].forEach(([x, z, n], r) => { for (let i = 0; i < n; i++) { out.container.push({ x: x + i * 6.6, z: z + ((i * 7 + r) % 3) * 0.12, yaw: R(((i * 5 + r * 3) % 5) - 2) * 0.5 }); if ((i + r) % 3 === 0) out.container.push({ x: x + i * 6.6 + 0.1, z: z + 0.1, y: 2.6, yaw: R((i % 3) - 1) * 0.6 }); } });
  for (let i = 0; i < 5; i++) out.barrier.push({ x: -46 - i * 4.3, z: 628 + (i % 2) * 0.2, yaw: 0 }, { x: -14 + i * 4.3, z: 628 - (i % 2) * 0.15, yaw: 0 });
  for (const x of UNITS) for (let i = 0; i < 4; i++) out.barrier.push({ x: x - 20 + i * 4.2, z: 124, yaw: 0 });
  for (let x = -684; x <= 510; x += 12) if (Math.abs(x + 30) > 14) out.drain.push({ x, z: 129.6, yaw: 0 });
  // each on top of the paving it stands on
  for (const l of Object.values(out)) for (const p of l) p.y = (p.y || 0) + topAt(p.x, p.z);
  return out; })();
// the strip lights under the two car roofs: [x, y, z]
export const CAR_LAMPS = SITE.carport.flatMap((p) => [-7.8, 0, 7.8].map((d) => [p.x + d, 2.7, p.z + 0.25]));
// how much ground each takes before it is turned: half its width (x) and half its depth (z). A vehicle's nose is at its own +x
export const SITE_SIZE = { workshop: [27, 11], office: [23, 7], carport: [12, 3], valves: [4.5, 2.5], crane: [6.4, 1.6], flatbed: [5, 1.4], pickup: [2.7, 1.1], pipes: [6, 2.5], container: [3.05, 1.22], drums: [3, 3], mast: [1, 1] };

// painted lines on the roads: [x0, x1, z0, z1]: an edge line each side and a broken one up the middle
export const MARKS = (() => { const out = [], along = (x0, x1, z, h) => { for (const e of [-h, h]) out.push([x0, x1, z + e - 0.07, z + e + 0.07]); for (let x = x0 + 4; x < x1 - 4; x += 12) out.push([x, x + 4, z - 0.07, z + 0.07]); }, up = (x, z0, z1, h) => { for (const e of [-h, h]) out.push([x + e - 0.07, x + e + 0.07, z0, z1]); for (let z = z0 + 4; z < z1 - 4; z += 12) out.push([x - 0.07, x + 0.07, z, z + 4]); };
  along(-690, -38, 139, 5.4); along(-22, 520, 139, 5.4); along(-688, 519, -173, 4.5); up(-30, 147, 616, 5.4); for (let k = 0; k < 6; k++) out.push([-35 + k * 1.8, -34.1 + k * 1.8, 145.5, 149]); return out; })();

// where wheels have run over the gravel between the roads: [x, z, x, z]
export const TRACKS = [[-640, 134, -640, -8], [-690, 30, -604, -6], [-584, -54, -584, -150], [-505, 134, -496, -168], [-490, -168, -452, -300], [-390, -178, -390, -290], [-30, -178, -30, -290], [330, -178, 330, -290], [-216, -66, -204, -168], [150, -66, 158, -168], [420, 134, 440, 74], [500, 134, 492, -54], [492, 20, 424, -10], [540, 134, 576, 140], [440, -66, 420, -168], [60, 145, 96, 184], [96, 184, 160, 184], [-300, -300, 240, -318], [240, -318, 470, -200], [576, 140, 690, 60]];

// a fence as 12 m lengths: { x, z, yaw }, left open at the gate
export function fencePlaces(f = FENCE, gate = GATE) {
  const out = [], run = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 12)), yaw = Math.atan2(-(bz - az), bx - ax);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; out.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, yaw }); } };
  run(f.x0, f.z0, f.x1, f.z0); run(f.x1, f.z0, f.x1, f.z1); run(f.x1, f.z1, gate.x + gate.half, f.z1); run(gate.x - gate.half, f.z1, f.x0, f.z1); run(f.x0, f.z1, f.x0, f.z0);
  return out;
}
// lamp posts: { x, z, yaw }, the arm toward own +z before the turn
export function lampPlaces() {
  const out = []; for (let z = 165; z <= 600; z += 44) out.push({ x: -40, z, yaw: Math.PI / 2 }, { x: -20, z: z + 22, yaw: -Math.PI / 2 });
  for (let x = -660; x <= 660; x += 60) if (Math.abs(x + 30) > 25) out.push({ x, z: 149, yaw: Math.PI });
  for (let x = -640; x <= 640; x += 80) out.push({ x, z: -181, yaw: 0 });
  for (const [x, z] of [[545, -50], [545, 60], [545, 170], [680, 0], [680, 120]]) out.push({ x, z, yaw: x < 600 ? Math.PI / 2 : -Math.PI / 2 });
  return out;
}

// WHAT THE WATER MIRRORS: plain solids standing in for the real ones. kind 'dome' (a drum and half a ball), 'box', 'drum'
export const MIRROR = [
  ...UNITS.flatMap((x, i) => [
    { kind: 'dome', x, z: DOME.z, r: DOME.r, h: DOME.wall },
    { kind: 'box', x, z: HALL.z, w: HALL.w, d: HALL.d, h: HALL.h, hall: true },
    { kind: 'box', x, z: DOME.z - 8, w: AUX.w, d: 40, h: 20 },
    { kind: 'drum', x: STACKS[i].x, z: STACKS[i].z, r: STACKS[i].r, h: STACKS[i].h } ]),
];
