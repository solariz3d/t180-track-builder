// app/home/world/walk/hall.js: THE PROTOS' HALL AND THE BRIDGE TO IT, for the one who walks: plain solids as feet.js has them, made from the place's own plan (areas/protos/plan.js).
//
//   hallSolids(P, S) -> [solid]     P: protosPlan(...), S: hubSizes(N). The sand round it, the bridge with its parapets, the steps, the floor, the pillars, the plates with their name blocks, the speakers.
//                                   Not the cars (feet.js carSolid) and not the stage in its middle (areas/protos/stage_plan.js)
//   boundsOf(bound, P) -> [{ x, z, r }]    how far he may go: `bound` round the hub's middle, and as far as the bridge and the hall reach. He stays where any of them has him
//
// LEFT OUT: the roof, which nobody reaches from the floor, a stone or the stage; the plants round the hall's foot; the lamps let into its floor.
import { BAY_R, BLOCK, CARS_R, place, liftAt } from '../areas/protos/plan.js';
import { hallSpots, CAB } from '../hub/speakers_plan.js';

const DOWN = -5, RISE = 0.012;                   // m: how far down a solid reaches; the bridge climbs in boxes this much higher than the last, which a foot glides over (walker.js GLIDE)
const ROUND = { sand: 5, go: 4, bridge: 26 };    // m past the steps that there is sand, and that he may go; round the bridge's end
// index.js and shapes.js: a pillar's half width at its foot, the broad ones' more, and what it opens out to at a jumping head; a plate's height; a block's depth toward the car and its half width; the parapet's height over its lane, and how far its lip stands out
const SAME = { pillar: { half: 0.47, broad: 0.3, low: 2, head: { in: 0.5, out: 0.3, half: 0.07, to: 4 } }, plate: 0.16, block: { half: 0.42, wide: 1.35 }, parapet: { over: 0.52, more: 0.28, lip: 0.1 } };

export function hallSolids(P, S) {
  const out = [], { bridge: B, top, a, c } = P, K = SAME, [mx, mz] = place(P, 0, 0);
  const box = (name, x, z, hx, hz, turn, y0, y1, more) => { const [X, Z] = place(P, x, z); out.push({ kind: 'box', name, x: X, z: Z, hx, hz, a: a + turn, y0, y1, ...more }); };
  const disc = (name, x, z, r, y1) => { const [X, Z] = place(P, x, z); out.push({ kind: 'disc', name, x: X, z: Z, r, y0: DOWN, y1 }); };
  const lane = (name, r0, r1, v0, v1, y1) => box(name, (r0 + r1) / 2 - c, (v0 + v1) / 2, (r1 - r0) / 2, (v1 - v0) / 2, 0, DOWN, y1);   // r0..r1 m out from the hub's middle, v0..v1 across

  // the sand the hub's own disc does not reach
  out.push({ kind: 'disc', name: 'hall sand', x: mx, z: mz, r: P.steps[0].r + ROUND.sand, y0: DOWN, y1: S.sand }, { kind: 'ring', name: 'hall sand', r0: S.flatR - 1, r1: Math.max(S.flatR, c), y0: DOWN, y1: S.sand, a0: a - 0.25, sweep: 0.5 });
  for (const s of P.steps) disc('hall step', 0, 0, s.r, s.y);

  // the bridge: up in boxes of one height each, then level as far as the floor
  const end = (v) => c - Math.sqrt(P.floorR ** 2 - v * v), n = Math.ceil(top / RISE), at = (h) => { let lo = B.from, hi = B.up; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (liftAt(P, m) < h) lo = m; else hi = m; } return hi; };
  for (let i = 0; i < n; i++) lane('bridge', i ? at(i * top / n) : B.from, i + 1 < n ? at((i + 1) * top / n) : B.up, -B.half, B.half, (i + 0.5) * top / n);
  lane('bridge', B.up, end(B.half) + 0.05, -B.half, B.half, top);
  const high = (r) => liftAt(P, r) + K.parapet.over + (top - liftAt(P, r)) * K.parapet.more, last = end(B.half), m = Math.ceil(last - B.from);
  for (const s of [-1, 1]) for (let i = 0; i < m; i++) { const r0 = B.from + (last - B.from) * i / m, r1 = B.from + (last - B.from) * (i + 1) / m, v = [B.half, B.half + B.side + K.parapet.lip].map((q) => s * q).sort((p, q) => p - q); lane('parapet', r0, r1, ...v, high(r1)); }

  for (const q of P.pillars) { const w = K.pillar, H = w.head, half = w.half + (q.gate ? w.broad : 0), r = Math.hypot(q.x, q.z), c0 = Math.cos(q.a), s0 = Math.sin(q.a); box('hall pillar', q.x, q.z, q.half + 0.04, half, q.a, DOWN, top + w.low, { stand: false });
    const d = (H.out - H.in) / 2; box('hall pillar', (r + d) * c0, (r + d) * s0, q.half + (H.in + H.out) / 2, half + H.half, q.a, top + w.low, top + H.to, { stand: false }); }
  for (const b of P.bays) { if (b.stage) continue; const t = Math.atan2(b.z, b.x), r = CARS_R + BLOCK.out; disc('hall plate', b.x, b.z, BAY_R, top + K.plate); box('name block', r * Math.cos(t), r * Math.sin(t), K.block.half, K.block.wide, t, DOWN, top + BLOCK.high); }
  for (const q of hallSpots(P)) { box('hall speaker', q.own[0], q.own[1], CAB.deep, CAB.half, q.turn, DOWN, top + CAB.h, { stand: false }); box('hall speaker foot', q.own[0], q.own[1], CAB.deep + CAB.foot.out, CAB.half + CAB.foot.out, q.turn, DOWN, top + CAB.foot.h, { stand: false }); }
  return out;
}

export function boundsOf(bound, P) {
  const r = P.steps[0].r, [x, z] = place(P, 0, 0), [bx, bz] = place(P, -r - 2, 0);
  return [{ x: 0, z: 0, r: bound }, { x, z, r: r + ROUND.go }, { x: bx, z: bz, r: ROUND.bridge }];
}
