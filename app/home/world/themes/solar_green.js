// app/home/world/themes/solar_green.js: TODAY'S PLANTING BENT ROUND THE HUB, until hub/garden.js plants the circle itself. greenRound(ctx, S) runs garden.js's
// plant for a square whose sides together are as long as the circle, then lays each side's leaves along the circle: once in the bed round the ground, once in
// the lower ring's own bed. The well and the spiral's rail are round already and stay as they fall.
//   -> { leaves(room, mats), wood(room, mats), count }
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';
import { plant } from '../hub/garden.js';
import { strip } from '../hub/materials.js';
const TAU = 2 * Math.PI, CORNER = 5.5;

export function greenRound(ctx, S) {
  const P = S.spiral, G = S.gate, HALF = TAU * S.edge / 8 + CORNER, S2 = 2 * HALF, nFin = Math.round(S2 / 5.3);
  const EDGES = [[-1, 0, 0, 1], [1, 0, 0, -1], [0, -1, -1, 0], [0, 1, 1, 0]].map(([ox, oz, tx, tz]) => new THREE.Matrix4().makeBasis(new THREE.Vector3(tx, 0, tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-ox, 0, -oz)).setPosition(ox * HALF, 0, oz * HALF));
  const old = plant(ctx, { rr: S.rr, HALF, S2, GRID: 12, RI: P.r0, HR: P.wallR, helix: true, a0R: P.a0, rampY: (a) => P.y((a - P.a0) * P.rc), nFin, finP: S2 / nFin, EDGES, onEdges: (g) => g,
    CEIL: S.ceil, EDGE_B: 6.42, PAR_H: 1.1, COL_W: 1.05, RAMP_UP: S.spiral.wallT }, []);
  const inv = EDGES.map((M) => M.clone().invert()), v = new THREE.Vector3(), rows = [], rim = S.lower.y0 + S.lower.h - 0.42, off = Math.asin((G.clear / 2 + G.pierW + 0.3) / S.edge);
  const turnRow = (l, da, dx, dy, dz, x, z) => { const c = Math.cos(da), s = Math.sin(da), t = (a, b) => [a * c - b * s, a * s + b * c], o = l.slice(), n = t(l[3], l[5]), u = t(l[6], l[8]); o[0] = x; o[1] = l[1] + dy; o[2] = z; o[3] = n[0]; o[5] = n[1]; o[6] = u[0]; o[8] = u[1]; return o; };
  // a point on a side, as (metres along, metres in): its angle on the circle, and how far its frame has turned
  const onSide = (x, z) => { for (let e = 0; e < 4; e++) { v.set(x, 0, z).applyMatrix4(inv[e]); if (v.z < 2.4 && Math.abs(v.x) < HALF - CORNER) { const E = EDGES[e].elements, base = Math.atan2(E[14], E[12]), dir = Math.sign(-E[0] * Math.sin(base) + E[2] * Math.cos(base)), da = dir * v.x / (HALF - CORNER) * TAU / 8; return { a: base + da, turn: da, into: v.z }; } } return null; };
  const clear = (a) => { const d = Math.atan2(Math.sin(a - G.a), Math.cos(a - G.a)); return Math.abs(d) > off; };
  for (const l of old.L) { const r = Math.hypot(l[0], l[2]); if (r < P.wallR + 1.2) { rows.push(l); continue; }
    const q = onSide(l[0], l[2]); if (!q) continue; const c = Math.cos(q.a), s = Math.sin(q.a);
    const r0 = S.edge + 0.45 - q.into, hang = l[1] > 2 && q.into < 0.1;                       // hang: a vine from the beam over the edge
    if (clear(q.a) && !(hang && r0 < S.edge + 0.55)) rows.push(turnRow(l, q.turn, 0, -0.09, 0, r0 * c, r0 * s));
    else if (hang && clear(q.a)) rows.push(turnRow(l, q.turn, 0, 0, 0, r0 * c, r0 * s));
    if (!hang) { const r1 = S.lower.r1 - 0.1 - q.into; rows.push(turnRow(l, q.turn, 0, rim - 0.72, 0, r1 * c, r1 * s)); } }
  old.L.length = 0; for (const o of rows) old.L.push(o);
  const trunks = []; for (const p of old.tTrees) { const q = onSide(p.x, p.z); if (!q) continue; const c = Math.cos(q.a), s = Math.sin(q.a), r0 = S.edge + 0.45 - q.into, r1 = S.lower.r1 - 0.1 - q.into; if (clear(q.a)) trunks.push([r0 * c, 0.63, r0 * s, 3.0, 0.1]); trunks.push([r1 * c, rim, r1 * s, 3.0, 0.1]); }
  for (const [x, z, y] of old.wellTrees) trunks.push([x, y, z, 4.2, 0.15]);
  return { count: old.L.length,
    leaves: (room, mats) => { const at = room.children.length; old.buildLeaves(room, mats); const im = room.children[at]; im.name = 'hub-leaves';
      im.userData.shadowCut = () => { const p = TSL.uv(), x = p.x.sub(0.5).abs().mul(2); return TSL.pow(TSL.sin(p.y.mul(Math.PI)).max(0), TSL.float(0.8)).sub(x); }; },   // a leaf's shadow: its oval, not its card
    wood: (room, mats) => { const g = trunks.map(([x, y, z, h, r]) => strip(new THREE.CylinderGeometry(r * 0.55, r, h, 9).translate(x, y + h / 2, z)));
      const W = old.WELL, H = old.WH; g.push(...[new THREE.CylinderGeometry(W, W + 0.04, H, 128, 1, true).translate(0, H / 2, 0), new THREE.CylinderGeometry(W - 0.25, W - 0.25, H, 128, 1, true).translate(0, H / 2, 0), new THREE.RingGeometry(W - 0.25, W, 128, 1).rotateX(-Math.PI / 2).translate(0, H, 0)].map(strip));
      const bed = g.splice(-3); room.add(new THREE.Mesh(mergeGeometries(g, false), mats.barkMat()), new THREE.Mesh(mergeGeometries(bed, false), mats.concreteMat((Q) => [TSL.atan(Q.z, Q.x).mul(TSL.length(Q.xz)), Q.y], 0.95))); old.buildWell(room, mats); },
    footprints: [{ kind: 'ring', r0: old.WELL - 0.25, r1: old.WELL, y0: 0, y1: old.WH }] };
}
