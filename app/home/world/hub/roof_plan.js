// app/home/world/hub/roof_plan.js: the roof and the upper ring as numbers: where every pillar, bay, panel and post stands. No three.js, so node can check
// it. Angles are radians from +x toward +z; metres; y up.
//
//   roofPlan(A)   A, the sizes the roof is given:
//     deckY                  the roof's drive surface
//     openR, edgeR           the opening over the spiral; the deck's outer edge
//     landing                [a0, a1]: the opening's edge left clear between these angles, where the spiral's lane comes out on the roof (null: none)
//     ring                   { r0, r1, y0, h, pillarR, n, a0 }: inner and outer radius, its underside, its height, its pillars' circle, count, first angle
export const TAU = 2 * Math.PI;
export const WALL = 1.6, WALL_H = 0.9;              // the planter wall round the opening: its width and height
export const STALL_W = 2.6, STALL_L = 5.6, AISLE = 7;   // a bay at least this wide and this long; the lane between the rows at least AISLE
export const PANEL = { r0: 11.5, out: 1.4, lift: 4.6, tilt: 1.5, n: 24, cover: 0.62 };   // the panels: inner radius; past the opening's edge; height over the deck; rise; count; share of the circle covered

export const wrap = (a) => ((a % TAU) + TAU) % TAU;
export const inArc = (a, arc, pad = 0) => !!arc && wrap(a - arc[0] + pad) <= wrap(arc[1] - arc[0]) + 2 * pad;

export function roofPlan(A) {
  for (const k of ['deckY', 'openR', 'edgeR']) if (!Number.isFinite(A[k])) throw new Error(`roofPlan: ${k} is not a number (${A[k]})`);
  const R = A.ring; for (const k of ['r0', 'r1', 'y0', 'h', 'pillarR', 'n', 'a0']) if (!R || !Number.isFinite(R[k])) throw new Error(`roofPlan: ring.${k} is not a number`);
  const step = TAU / R.n, pillars = Array.from({ length: R.n }, (_, i) => R.a0 + i * step);
  const wallR = A.openR + WALL;
  // two rows of bays: the outer one in the ring's shade, its bays a whole number to each pillar's step so a pillar always stands on a line; the inner
  // one against the planter wall, where there is room for a lane between them
  const row = (r0, r1, clear) => { const per = Math.max(1, Math.floor(step * r0 / STALL_W)), n = per * R.n, da = TAU / n;
    return { r0, r1, n, da, a0: R.a0, open: Array.from({ length: n }, (_, i) => R.a0 + (i + 0.5) * da).filter((a) => !clear || !inArc(a, clear, da)) }; };
  const outer1 = R.pillarR - 1.1, outer0 = outer1 - STALL_L, rows = [row(outer0, outer1, null)];
  const inner0 = wallR + 0.5, inner1 = inner0 + STALL_L;
  if (outer0 - inner1 >= AISLE) rows.push(row(inner0, inner1, A.landing));
  const panels = { ...PANEL, r1: A.openR + PANEL.out, y: A.deckY + PANEL.lift, angles: Array.from({ length: PANEL.n }, (_, i) => (i + 0.5) * TAU / PANEL.n) };
  return { deckY: A.deckY, openR: A.openR, edgeR: A.edgeR, wallR, landing: A.landing || null, ring: { ...R, step }, pillars, rows, lane: [rows[1] ? inner1 : wallR, outer0], panels };
}
