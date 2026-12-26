// app/home/world/areas/solartower/layout.js: WHERE THE SOLAR TOWER'S THINGS STAND, in the area's own metres (../plan.js: the tower at 0, 0, +z toward the hub).
// Plain sums, no imports: node reads it for the checks (app/test/hub-solartower.test.js), index.js builds from it.
//
//   SPOKES   the ways that run straight out from the power block: { a: bearing in the own frame, atan2(z, x), half: metres clear to either side, paved }
//   RINGS    the round ways between the zones of mirrors: { r, half }
//   BLOCK    the power block's pieces: { name: { x, z, yaw, w, d } }, all inside R_BLOCK
//   GATE, fence(), GATE_LAMPS   the opening in the fence, the fence's bays, and the two lamps there
//   LAMPS    the yard's lamps; headOf(lamp) where its light hangs
//   mirrors(ground)   [[x, z, yaw], ...]   every mirror's post; yaw turns its box away from the tower. ground(x, z): the land's height here, in the own frame; without it all of it is level
//   firm(ground, x, z, r)   whether the land lies level there, r metres round; nothing of the field stands or lies where it does not: a river's valley, a road's bank, a ditch
//   reaches(ground, r0, r1, n)   how far out from r0 toward r1 a sheet can lie on firm land, at each of n bearings (reachSteps: the same, a bearing at a time)
//   normalOf(x, z, toSun, out)   the way a mirror at x, z must face to throw that sun at the receiver
export const R_BLOCK = 140, R_IN = 156, R_OUT = 1405, FENCE = 1446;
export const MIRROR = { w: 10.3, h: 11.23, pivot: 6, reach: 7.7, foot: 12.3 };       // reach: half its diagonal, the circle it can sweep; foot: how far the stones dug up for it lie
export const TOWER = { r: 8.4, bottom: 160.5, top: 188.5, h: 197 };      // the receiver's radius and its two ends; the tower's top
export const STOW = 1.5;                                                 // degrees: with the sun lower than this the mirrors lie face up
const D = Math.PI / 180;
export const SPOKES = [{ a: 90 * D, half: 12, paved: true }, { a: 210 * D, half: 7, paved: false }, { a: 330 * D, half: 7, paved: false }];
export const RINGS = [{ r: 148, half: 5 }, { r: 545, half: 8 }, { r: 1425, half: 8 }];
export const CLEAR = [{ x: 60, z: 420, r: 13 }, { x: 4, z: 1500, r: 16 }];   // spots kept open to stand in

// w, d: the ground each piece takes, along its own x and z before it is turned (rails: the hall's crane runs out over them). Hot salt comes down the tower to the hot tank, goes through the steam frame to the cold one and up again; the steam goes to
// the hall, from the hall to the fans, and the current out to the yard behind
export const BLOCK = {
  hot: { x: -49, z: 31, yaw: 1.9, w: 42, d: 42 }, cold: { x: -53, z: -25, yaw: 1.2, w: 42, d: 42 }, steam: { x: -14, z: -46, yaw: 0, w: 30, d: 14 }, hall: { x: 33, z: -52, yaw: 0, w: 45, d: 27 }, rails: { x: 64, z: -52, yaw: 0, w: 18, d: 27 },
  cooling: { x: 90, z: -26, yaw: Math.PI / 2, w: 65, d: 26 }, switchyard: { x: 22, z: -97, yaw: 0, w: 60, d: 28 }, pond: { x: -66, z: -84, yaw: 0.72, w: 32, d: 20, h: 1.1 }, hut: { x: 50, z: 50, yaw: -0.8, w: 9, d: 7 },
};
// the yard's lamps: posts round the loop and down the way in, each with its arm toward its own +z
export const LAMP = { y: 7.7, arm: 1.15 };
export const LAMPS = (() => { const out = []; for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * 2 * Math.PI, r = R_BLOCK - 16.5; if (Math.abs(Math.cos(a) * r) < 9 && Math.sin(a) > 0) continue; out.push({ x: r * Math.cos(a), z: r * Math.sin(a), yaw: -a - Math.PI / 2 }); }
  for (const [x, z] of [[6.2, 38], [-6.2, 72], [6.2, 106], [-27, 46], [24, -31], [-28, -62], [56, 30]]) out.push({ x, z, yaw: x > 0 ? -Math.PI / 2 : Math.PI / 2 }); return out; })();
export const headOf = (l) => [l.x + LAMP.arm * Math.sin(l.yaw), LAMP.y, l.z + LAMP.arm * Math.cos(l.yaw)];
// the fence either side of the way in, as far as a driver sees it: bays of 3 m, and an opening nobody has to stop at
export const GATE = { half: 10, bays: 75 };
export const GATE_LAMPS = [-1, 1].map((s) => ({ x: s * (GATE.half - 1), z: FENCE - 3, yaw: -s * Math.PI / 2 }));
export const fence = () => { const out = [], step = 3 / FENCE; for (const s of [-1, 1]) for (let i = 0; i < GATE.bays; i++) { const a = Math.PI / 2 + s * (Math.asin(GATE.half / FENCE) + (i + 0.5) * step); out.push({ x: FENCE * Math.cos(a), z: FENCE * Math.sin(a), yaw: Math.PI / 2 - a }); } return out; };
export const gapTo = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// metres from a point to the nearest open way's edge (negative: on it)
export function toWay(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x); let d = Infinity;
  for (const s of SPOKES) { const g = gapTo(a, s.a); if (Math.abs(g) < Math.PI / 2) d = Math.min(d, Math.abs(r * Math.sin(g)) - s.half); }
  for (const q of RINGS) d = Math.min(d, Math.abs(r - q.r) - q.half);
  for (const c of CLEAR) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
  return d;
}

export const SINK = 0.25;   // m: how far the land may stand off the graded floor and still be called level
export const firm = (ground, x, z, r = 0) => { if (!(Math.abs(ground(x, z)) <= SINK)) return false; for (let i = 0; r && i < 8; i++) if (!(Math.abs(ground(x + r * Math.cos(i * Math.PI / 4), z + r * Math.sin(i * Math.PI / 4))) <= SINK)) return false; return true; };
// straight out from the tower to the first soft ground, then drawn in until the straight edge from each bearing to the next is firm too
export const reaches = (ground, r0, r1, n) => { const all = reachSteps(ground, r0, r1, n); for (;;) { const s = all.next(); if (s.done) return s.value; } };
export function* reachSteps(ground, r0, r1, n) {
  const at = (i) => [Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI)], out = []; for (let i = 0; i < n; i++) { yield; const [c, s] = at(i); let r = r0; while (r < r1 && firm(ground, Math.min(r1, r + 4) * c, Math.min(r1, r + 4) * s)) r = Math.min(r1, r + 4); out.push(r); }
  for (let again = true; again;) { again = false; for (let i = 0; i < n; i++) { yield; const j = (i + 1) % n, [a, b] = at(i), [c, d] = at(j); if (out[i] <= r0 && out[j] <= r0) continue;
    for (let k = 1; k < 16; k++) { const t = k / 16, u = out[i] * (1 - t), v = out[j] * t; if (firm(ground, a * u + c * v, b * u + d * v)) continue; out[i] = Math.max(r0, out[i] - 2); out[j] = Math.max(r0, out[j] - 2); again = true; break; } } }
  return out;
}

// Rings of mirrors, each a half step round from the last, so every mirror looks between two in front of it. Inside a zone every ring has the same count, so
// the mirrors also stand in straight rays; when the gap between neighbours has grown by half, the next zone starts again closer.
export function mirrors(ground = () => 0) { const all = rings(ground); for (;;) { const s = all.next(); if (s.done) return s.value; } }
// the same as steps to be run one by one, a ring each: the land is asked for tens of thousands of heights, and the hub is drawing meanwhile
export function* rings(ground = () => 0) {
  const out = []; let r = R_IN + MIRROR.reach, tight = 16.6;
  while (r < R_OUT) {
    const n = Math.floor(2 * Math.PI * r / tight), r0 = r; let k = 0;
    for (; r < R_OUT && 2 * Math.PI * r / n < tight * 1.42; k++) {
      for (let i = 0; i < n; i++) { const a = (i + (k % 2) / 2) / n * 2 * Math.PI, x = r * Math.cos(a), z = r * Math.sin(a);
        if (toWay(x, z) < MIRROR.reach + 0.4) continue;
        if (r > 1180 && Math.sin(a * 5 + 1) + Math.sin(a * 11) > 2.3 - (r - 1180) / 300) continue;     // the outermost rows are left out where they would earn least
        if (!firm(ground, x, z, MIRROR.foot)) continue;
        out.push([x, z, Math.PI / 2 - a]); }
      yield; r += 17.2 + 15.5 * ((r - R_IN) / (R_OUT - R_IN)) ** 0.8; }
    if (r === r0) throw new Error('solar tower: a zone with no ring'); r += 4;
  }
  return out;
}

export function normalOf(x, z, toSun, out = [0, 0, 0]) {
  const el = Math.asin(Math.max(-1, Math.min(1, toSun.y))) / D; if (!(el >= STOW)) { out[0] = 0; out[1] = 1; out[2] = 0; return out; }
  const y = (TOWER.bottom + TOWER.top) / 2 - MIRROR.pivot, l = Math.hypot(x, y, z), ax = -x / l + toSun.x, ay = y / l + toSun.y, az = -z / l + toSun.z, m = Math.hypot(ax, ay, az);
  out[0] = ax / m; out[1] = ay / m; out[2] = az / m; return out;
}
