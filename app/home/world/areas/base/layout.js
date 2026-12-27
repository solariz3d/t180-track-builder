// app/home/world/areas/base/layout.js: WHERE EVERYTHING ON THE AIRFIELD STANDS, in the area's own metres (plan.js): x to the left of someone looking out from the
// rock, z out over the lake, yaw in radians, 0 facing out. Pure. The one place to move a piece.
//   PLACES  { part: [{ x, y, z, yaw, scale, up }] }     part: the node's name in tools/blender/base/*.py; up: does not stand on the ground
//   CLEAR   [{ name, x, z, w, d, over }]                ways kept open for a track; over: parts that may span one
import { HANGARS, FACE_Z } from './face.js';
import { RUNWAY } from './ground.js';

let seed = 5; const R = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8 & 0xffff) / 65536; };
const at = (x, z, yaw = 0, o = {}) => ({ x, y: 0, z, yaw, ...o }), row = (a, b, step, f) => { const out = []; for (let q = a; q <= b + 1e-6; q += step) out.push(f(q)); return out; };
const VAULTS = (kind = null, slid = 0) => HANGARS.filter((h) => !kind || h.kind === kind).map((h) => at(h.x + slid, FACE_Z));
const GATE = -120, FENCE = [548, 562];
const fence = FENCE.flatMap((z) => row(-1287, 1287, 6, (x) => at(x, z)).filter((p) => Math.abs(p.x - GATE) > 10));
const heap = (part, x, z, n, r) => Array.from({ length: n }, () => { const a = R() * 6.283, q = r * Math.sqrt(R()); return at(x + q * Math.cos(a), z + q * Math.sin(a), R() * 6.283); });

// what has a floor of its own stands this much higher: the clay round it, and the clay's copy in the written world, lie at almost the height of that floor
const UP = 0.03, up = (l) => l.map((p) => ({ ...p, y: p.y + UP }));

export const PLACES = {
  hangar: VAULTS(), hangar_room: up(VAULTS('open')), hangar_shut: VAULTS('shut'), inside: up(VAULTS('open')), hangar_doors: VAULTS(),
  // the two leaves that slide: one goes behind its neighbour to the left, one in front of its neighbour to the right, and 11 m stand open between
  leaf_back: [...VAULTS('open', -7.35), ...VAULTS('shut')], leaf_front: [...VAULTS('open', 3.25), ...VAULTS('shut')],
  ctower: [at(-214, -292)], radar: [at(566, -322, 0.2)], watertank: [at(-424, -336, 0.4)], bunker: up([at(700, -372), at(752, -376, -0.03), at(804, -374, 0.02), at(856, -372)]),
  tanks: [at(-556, -326)], mast: [at(474, -372, 0.7)], hut: [at(-486, -424), at(-512, -424, 0.01), at(-538, -423), at(-564, -424, -0.01)].map((p, i) => ({ ...p, x: -478 - 27 * i })),
  gatehouse: [at(GATE, 548)], fence,
  flood: [-210, -30, 150, 330].map((x) => at(x, -390, Math.PI)).concat([at(-63, -536), at(183, -536)]),
  edge: [-1, 1].flatMap((s) => row(RUNWAY.x0 + 20, RUNWAY.x1 - 20, 60, (x) => at(x, RUNWAY.z + s * (RUNWAY.w / 2 + 3)))),
  truck: [at(-24, -486, 0.5), at(-38, -484, 0.42), at(152, -478, -1.2), at(-118, -150, 3.1), at(-520, -392, 1.5)], tug: [at(92, -508, 0.3), at(236, -486, 1.9)], bowser: [at(-520, -300, 1.4), at(18, -466, 1.8)],
  stores: [at(-64, -524, 0.1), at(180, -522, -0.2), at(-560, -396, 1.6), at(420, -470, 0.3)], windsock: [at(-60, 78, 0.6)],
  sign: row(-1240, 1240, 124, (x) => at(x + 5, 565.5)).filter((p) => Math.abs(p.x - GATE) > 12).concat([at(GATE + 9, 590), at(GATE - 9, 590), at(300, -386, 0.05)]),
  block: [at(GATE + 5.6, 582, 0.12), at(GATE - 5.8, 592, -0.1), at(GATE + 5.4, 602, 0.06), ...row(-250, 370, 124, (x) => at(x, -394, 0.02))],
  cone: [[46, -516], [40, -512], [34, -512], [28, -516], [98, -514], [64, 72], [55, 72], [-114, 74], [-130, 74]].map(([x, z]) => at(x, z, R() * 6)),
  drum: [...heap('drum', -76, -528, 9, 3), ...heap('drum', 196, -528, 7, 2.6), ...heap('drum', -540, -300, 6, 3), ...heap('drum', 836, -350, 4, 2)], crate: [...heap('crate', -52, -532, 5, 3.4), ...heap('crate', 172, -530, 4, 3), ...heap('crate', 728, -352, 5, 3)],
};

export const CLEAR = [
  { name: 'the lake north of the runway', x: 0, z: 310, w: 2520, d: 420 },
  { name: 'the runway, end to end', x: 0, z: RUNWAY.z, w: 2600, d: RUNWAY.w },
  { name: 'past the hangar doors', x: 60, z: -420, w: 700, d: 30 },
  { name: 'between the runway and the yard', x: 0, z: -110, w: 2560, d: 60, over: ['truck'] },
];
