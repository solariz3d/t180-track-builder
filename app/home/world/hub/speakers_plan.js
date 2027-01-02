// app/home/world/hub/speakers_plan.js: WHERE THE HUB'S SPEAKERS STAND, for a ring of any number of cars. No three.js and no DOM: what is drawn (speakers.js), what a body bumps
// into (walk/feet.js) and what is heard (sound/music.js) all ask here.
//
//   speakerSpots(S) -> [{ a, r, x, z, at: [x, y, z], forward: [x, y, z] }]    S: hubSizes(N). a, r: its middle; at: where it sounds from; forward: into the hall
//   hallSpots(P) -> [{ a, turn, own: [x, z], x, z, y, at, forward }]    the four in the protos' hall, by its plan (areas/protos/plan.js protosPlan): own, turn: in the place's own metres; y: the floor it stands on
//   withHall(S, P) -> S with `hall`: { x, z, r, top, under, spots }, for the sound of it (sound/); P null: S as it is
//   CAB             its size, m: tall, half its width, half its depth; the foot under it
//
// They stand on the floor with their backs to the wall round the hall, each in the gap the planters leave opposite a car, so none is in a lane or before a car: one to about
// 75 m of wall, never fewer than four, the same on both sides of the gate. Further apart than one hears two of them alike: what lies between them is the hall's.
import { TAU, wrap } from './sizes.js';
export const CAB = Object.freeze({ h: 2.06, half: 0.48, deep: 0.3, foot: { h: 0.1, out: 0.04 } });
const HALL = [Math.PI / 4, 3 * Math.PI / 4];   // rad from the way in, to both sides
const APART = 75, FROM_WALL = 0.06, WALL_IN = 1.2, HORN = 1.62;   // m; behind it; the wall's own face, in from the room's edge (shell_geo.js ringGeo); where it is loudest, m up

export function speakerSpots(S) {
  const r = S.edge - WALL_IN - FROM_WALL - CAB.foot.out - CAB.deep, k = Math.max(4, 2 * Math.round(TAU * r / APART / 2)), step = TAU / k, clear = (S.gate.clear / 2 + S.gate.pierW + 1.5) / r;
  const off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), bays = S.bays.filter((a) => Math.abs(off(a, S.gate.a)) > clear), taken = new Set();
  return Array.from({ length: k }, (_, i) => { let a = S.gate.a + (i + 0.5) * step;
    const near = bays.filter((b) => !taken.has(b)).sort((p, q) => Math.abs(off(p, a)) - Math.abs(off(q, a)))[0]; if (near !== undefined && Math.abs(off(near, a)) < step / 3) { taken.add(near); a = near; }
    a = wrap(a); const c = Math.cos(a), s = Math.sin(a), f = r - CAB.deep; return { a, r, x: r * c, z: r * s, at: [f * c, HORN, f * s], forward: [-c, 0, -s] }; });
}

// In the hall each stands on the pillars' circle, in the middle between two of them, so one walks by on both sides, and looks to the middle over the cars. Of the gaps near where it should be
// it takes the one furthest from any car: with every plate taken none has its back to a name
export function hallSpots(P) {
  const near = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))), bays = [0, ...P.bays.map((b) => b.t)], posts = P.pillars.map((q) => Math.PI - q.a).map((t) => (t < 0 ? -t : 0)).filter((t) => t > 0).sort((p, q) => p - q);   // (one side: the other is its mirror)
  const r = Math.hypot(P.pillars[0].x, P.pillars[0].z), gaps = posts.slice(1).map((t, i) => (t + posts[i]) / 2), share = gaps[3] - gaps[2], room = (t) => Math.min(...bays.map((b) => Math.min(near(b, t), near(b, -t))));
  const picked = HALL.map((to) => gaps.filter((t) => Math.abs(t - to) < share).sort((p, q) => room(q) - room(p) || Math.abs(p - to) - Math.abs(q - to))[0]), c = Math.cos(P.a), s = Math.sin(P.a);
  return picked.flatMap((t) => [t, -t]).map((t) => { const turn = Math.PI + t, u = Math.cos(turn), v = Math.sin(turn), out = (q) => { const x = P.c + q * u, z = q * v; return [x * c - z * s, x * s + z * c]; }, [x, z] = out(r), [fx, fz] = out(r - CAB.deep), a = P.a + turn;
    return { a, turn, own: [r * u, r * v], x, z, y: P.top, at: [fx, P.top + HORN, fz], forward: [-Math.cos(a), 0, -Math.sin(a)] }; });
}
export const withHall = (S, P) => (P ? { ...S, hall: { x: P.c * Math.cos(P.a), z: P.c * Math.sin(P.a), r: P.floorR, top: P.top, under: P.under, spots: hallSpots(P) } } : S);
