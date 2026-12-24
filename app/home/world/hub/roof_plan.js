// app/home/world/hub/roof_plan.js: the roof and the upper ring as numbers: where every pillar, bay, panel and post stands. No three.js, so node can check
// it. Angles are radians from +x toward +z; metres; y up.
//
//   roofPlan(A)   A, the sizes the roof is given:
//     deckY                  the roof's drive surface
//     openR, edgeR           the opening over the spiral; the deck's outer edge
//     landing                [a0, a1]: the opening's edge left clear between these angles, where the spiral's lane comes out on the roof (null: none)
//     spiral                 { width, landing: { length, from(x, z) } }: the lane off the spiral, as sizes.js has it (missing: no lane)
//     ring                   { r0, r1, y0, h, pillarR, n, a0 }: inner and outer radius, its underside, its height, its pillars' circle, count, first angle
export const TAU = 2 * Math.PI;
export const WALL = 1.6, WALL_H = 0.9;              // the planter wall round the opening: its width and height
// a bay at least this wide and this long, for the T-180 (src/markers/layout.js: 2.67 m wide, the longest body 6.67 m) with 1.5 m of air beside it; the lane between
// the rows at least AISLE
export const STALL_W = 4.2, STALL_L = 6.9, AISLE = 7;
export const ROW_IN = 0.5, ROW_OUT = 1.1;           // from the planter wall to the inner row of bays; from the outer row to the pillars' circle
export const PANEL = { r0: 11.5, out: 1.4, lift: 4.6, tilt: 1.5, n: 24, cover: 0.62 };   // the panels: inner radius; past the opening's edge; height over the deck; rise; count; share of the circle covered

export const wrap = (a) => ((a % TAU) + TAU) % TAU;
export const inArc = (a, arc, pad = 0) => !!arc && wrap(a - arc[0] + pad) <= wrap(arc[1] - arc[0]) + 2 * pad;

export function roofPlan(A) {
  for (const k of ['deckY', 'openR', 'edgeR']) if (!Number.isFinite(A[k])) throw new Error(`roofPlan: ${k} is not a number (${A[k]})`);
  const R = A.ring; for (const k of ['r0', 'r1', 'y0', 'h', 'pillarR', 'n', 'a0']) if (!R || !Number.isFinite(R[k])) throw new Error(`roofPlan: ring.${k} is not a number`);
  const step = TAU / R.n, pillars = Array.from({ length: R.n }, (_, i) => R.a0 + i * step);
  const wallR = A.openR + WALL;
  // two rows of bays: the outer one in the ring's shade, its bays a whole number to each pillar's step so a pillar always stands on a line; the inner
  // one against the planter wall, where there is room for a lane between them, less the bays the lane off the spiral crosses
  const row = (r0, r1, n) => ({ r0, r1, n, da: TAU / n, a0: R.a0, gap: null, open: Array.from({ length: n }, (_, i) => R.a0 + (i + 0.5) * TAU / n) });
  // whether the bay at a would lie on the way off the spiral: any of its points inside the lane's width, on the side the lane runs to
  const way = A.spiral && A.spiral.landing ? { half: A.spiral.width / 2 + 0.3, length: A.spiral.landing.length, from: A.spiral.landing.from } : null;
  const onWay = (w, a) => { for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const r = w.r0 + (w.r1 - w.r0) * i / 8, t = a + (j / 8 - 0.5) * w.da, [off, along] = way.from(r * Math.cos(t), r * Math.sin(t)); if (along < way.length && Math.abs(off) < way.half) return true; } return false; };
  const outer1 = R.pillarR - ROW_OUT, outer0 = outer1 - STALL_L, rows = [row(outer0, outer1, Math.max(1, Math.floor(step * outer0 / STALL_W)) * R.n)];
  const inner0 = wallR + ROW_IN, inner1 = inner0 + STALL_L;
  if (outer0 - inner1 >= AISLE) { const w = row(inner0, inner1, Math.floor(TAU * inner0 / STALL_W)); rows.push(w);
    if (way) { const shut = w.open.filter((a) => onWay(w, a)); w.open = w.open.filter((a) => !onWay(w, a));   // gap: the arc of the row that is left clear, for its paint
      const from = shut.find((a) => !shut.some((b) => Math.abs(wrap(a - b) - w.da) < 1e-6)); if (shut.length) w.gap = [from - w.da / 2, from - w.da / 2 + shut.length * w.da]; } }
  const panels = { ...PANEL, r1: A.openR + PANEL.out, y: A.deckY + PANEL.lift, angles: Array.from({ length: PANEL.n }, (_, i) => (i + 0.5) * TAU / PANEL.n) };
  const lane = [rows[1] ? inner1 : wallR, outer0], mid = (lane[0] + lane[1]) / 2;
  // charging posts: on every second line between the outer bays, never on a pillar's; where a bay fills the whole gap between two pillars, at the head of each
  const per = rows[0].n / R.n, posts = per === 1 ? rows[0].open : pillars.flatMap((a) => Array.from({ length: Math.max(0, per - 1) }, (_, i) => i + 1).filter((i) => i % 2 === 1).map((i) => a + i * rows[0].da));
  // the terrace, from the pillars' outer side to the rim: a bed opposite each gap between two pillars, a walk on both sides of it. per: pavers to a pillar's step
  const r0 = R.pillarR + 1.4, b1 = A.edgeR - 1.9, b0 = b1 - 1.7, terrace = { r0, b0, b1, h: 0.62, half: Math.min(0.3 * step, 2.9 / b0), per: Math.max(1, Math.round(step * (r0 + A.edgeR) / 2 / 1.2)) };
  const beds = pillars.map((a) => a + step / 2);
  return { deckY: A.deckY, openR: A.openR, edgeR: A.edgeR, wallR, landing: A.landing || null, ring: { ...R, step }, pillars, rows, lane, mid, posts, terrace, beds, panels };
}
// where the bed round the opening tapers off beside the lane: the half of its width that is still there, at each end of it
export function openingEnds(S, y) { const { openR, landing: l, landingArc: arc } = S; if (!l) return [];
  return [{ name: 'opening end out', r0: openR + 0.75, r1: openR + 1.4, y, arcs: [[l[0], arc(openR + 0.7, openR)[0]]] }, { name: 'opening end in', r0: openR + 0.2, r1: openR + 0.85, y, arcs: [[arc(openR, openR + 0.95)[1], l[1]]] }]; }
