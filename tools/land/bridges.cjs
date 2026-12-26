'use strict';
// tools/land/bridges.cjs: THE ROCK OF THE TWO BRIDGES ON THE RIM, for tools/hub-land.cjs. Where a bridge stands and what it stands on is way.js's; here is what the rock does for it (crossing.cjs has the words).
//
//   bridges({ noise, ss, mix }) -> { shape(x, z, h), FINE: [[x, z], ...] }     FINE: points round every seat, where the land wants its finest tiles: a foot and the wall behind it stand a metre or two apart
// The road over the notch goes through a rib of rock at both ends, bored or in an open cut: areas/rim_bridges/bore.js says which, and where its upright faces stand. Behind it, and at the gap from its end walls on, the ground is the road's own (stack.cjs, square).
const WAY = require('../../app/home/world/areas/rim_bridges/way.js'), { TUNNEL, BED, ENDS } = require('../../app/home/world/areas/rim_bridges/bore.js'), crossing = require('./crossing.cjs'), LAID = 0.15;   // m under the tar where the road's own ground begins, as stack.cjs lays it
const lineOf = ({ A, B }) => { const D = Math.hypot(B[0] - A[0], B[1] - A[1]); return { at: A, dir: [(B[0] - A[0]) / D, (B[1] - A[1]) / D] }; }, seat = (list, of) => list.find((q) => q.of === of);
const NOTCH = () => { const S = (n) => seat(WAY.SEATS, n), T = WAY.NOTCH.y - BED, OPEN = WAY.NOTCH.y - LAID, [a, b] = ENDS.map((e) => e.s), [A, B] = ENDS.map((e) => e.s - e.out * e.deep), foot = { ...S('north foot'), s: [324.5, 347.5] };   // the north foot ends a little before the wall over it begins
  return { ...lineOf(WAY.NOTCH),
    stands: [...(TUNNEL ? [{ s: [A + 1, a - 1], v: [-16, 16], y: T + 31, down: 6 }, { s: [b + 1, B - 1], v: [-18, 18], y: T + 34, down: 5 }] : []), { s: [a - 2, 15.2], v: [-11, 11], y: T, down: 7 }, { s: [322, 349], v: [-15, 15], y: foot.y }, { s: [350, b + 2], v: [-13, 13], y: T, down: 7 }],
    takes: [...(TUNNEL ? [{ s: [A - 9, A], v: [-8, 8], y: OPEN, up: 4.4 }, { s: [B, B + 9], v: [-8, 8], y: OPEN, up: 4.4 }] : []), { s: [TUNNEL ? a : A, 30], v: [-7.6, 7.6], y: T, up: 4.4 }, { s: [30, 36], v: [-7, 7], y: S('south columns').y }, { s: [45, 75], v: [-14, 14], y: S('south foot').y }, { s: [322, 348], v: [-13.5, 13.5], y: foot.y, up: 14 }, { s: [349, TUNNEL ? b : B], v: [-7.6, 7.6], y: T, up: 4.4 }],
    seats: [...(TUNNEL ? [{ s: [A - 5, A], v: [-7.4, 7.4], y: OPEN }, { s: [B, B + 5], v: [-7.4, 7.4], y: OPEN }] : []), { s: [a, 9], v: [-7.4, 7.4], y: T }, S('south end'), S('south columns'), S('south foot'), foot, S('north end'), { s: [356, b], v: [-7.4, 7.4], y: T }] }; };
const GAP = () => { const S = (n) => seat(WAY.GAP_SEATS, n), at = (s) => WAY.GAP.y + (WAY.GAP.y1 - WAY.GAP.y) * (s - WAY.GAP.from) / (WAY.GAP.to - WAY.GAP.from) - LAID, [e, f, g, k] = ['south end', 'south foot', 'north foot', 'north end'].map(S);
  return { ...lineOf(WAY.GAP),
    stands: [{ s: [e.s[0] - 14, e.s[1] + 0.8], v: [-11, 11], y: e.y, down: 9 }, { s: [k.s[0] - 0.4, k.s[1] + 14], v: [-11, 11], y: k.y, down: 9 }],
    takes: [{ s: [e.s[0] - 3, f.s[1] + 4], v: [-7.8, 7.8], y: at(e.s[0]), up: 6 }, { s: [f.s[0], f.s[1] + 26], v: [-13, 13], y: f.y, up: 11 }, { s: [g.s[0] - 26, g.s[1]], v: [-13, 13], y: g.y, up: 11 }, { s: [g.s[0] - 4, k.s[1] + 3], v: [-7.8, 7.8], y: at(k.s[1]), up: 6 }],
    seats: [{ s: [e.s[0] - 3, e.s[0] - 0.6], v: [-7.4, 7.4], y: at(e.s[0]) }, e, f, g, k, { s: [k.s[1] + 0.6, k.s[1] + 3], v: [-7.4, 7.4], y: at(k.s[1]) }] }; };
module.exports = function bridges({ noise, ss, mix }) {
  const plans = [NOTCH(), GAP()], all = plans.map((p) => crossing({ noise, ss, mix }, p)), FINE = plans.flatMap(({ at, dir, seats }) => seats.flatMap(({ s, v }) => { const o = []; for (let a = s[0]; a <= s[1] + 0.01; a += Math.max(1, (s[1] - s[0]) / Math.ceil((s[1] - s[0]) / 8))) for (const b of [v[0], 0, v[1]]) o.push([at[0] + dir[0] * a + dir[1] * b, at[1] + dir[1] * a - dir[0] * b]); return o; }));
  return { shape: (x, z, h) => all.reduce((y, c) => c.shape(x, z, y), h), FINE };
};
