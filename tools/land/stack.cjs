'use strict';
// tools/land/stack.cjs: A STACK OF LEGS CUT INTO A WALL: a road with heights of its own (outside/stack_line.js) and the ground made to it. tools/land/westrim.cjs uses it. The
// front mesa's road was made with it too, and has a mountain and a kit of its own since (mountain.cjs).
// Every piece of the road says how high and how low the ground beside it may be, beyond a bed a little wider than the road and the verge drawn beside it, and
// the rock is held between the two; where two legs ask for different things the lower one has its way, so no ground is ever over a road. A point answers only to
// the piece it is square to, one on each leg, or a climbing bed would be pulled down by its own lower end.
//
// The two limits are not one slope. OVER the road the rock is CUT: a face nearly upright, 2 to 16 m high as the rock gave, a ledge, and above that never flatter
// than CLIMB up to 1, steeper where a rib was left standing. UNDER it the ground is what the builders left: a few metres held upright at the bed's edge, then
// spilled rock at SPILL up to 1, which lies, for REACH metres, and held rock at CLIMB under that. Where there is no room for a spill at all (the road's `hold`:
// the two turns on the mesa's nose, and the top, whose edge is a cliff) the rock is held at CLIMB as it always was. On the fan at the foot (`fan`) the ground leans on the wall and runs out into the valley at FAN. On the mesa's top (`top`) the road lies in a
// draw: the cut is laid back to DRAW, upright only in the gap in the rim, and the top round it rolls instead of standing at one height, all but the lookout's ground.
//
//   stack({ NET, toLocal, outside, HALF, noise, ss, mix, flutes, bend, CLIMB, VERGE, SINK, FOOT, ROUND, SITE }) -> { wallRoad, onWall }
//     wallRoad(R, stepAt) -> (x, z) -> { U, L, H, q, y, fan, top, hold } | null   highest and lowest ground at a point, the lowest that held rock may stand, how far
//                                                                            the point lies beyond the nearest bed (y: how high that bed is), and what that bed's road says there; null out of reach
//     onWall(lim, x, z, h) -> the ground's height there, from h as it was
//   SITE: for another wall than the front mesa's (tools/land/westrim.cjs): { up: [x, z], the way up it; top?, the level its top was cut to; park?, the flat on
//         that top; face?, [m, m, m?, up to 1?] how high a cut face stands, how much that varies, how much it jumps besides within a few metres, so its ledge is no
//         ruled line (left out: nothing), and how steep it is (left out: FACE); over?, [up to 1, m, up to 1] how steep the rock may stand over a cut near the road, how far that reaches, and how steep beyond, so that a cliff across a canyon is left standing }. Where it names no top nothing rolls.
//         CLIMB is then that wall's own: how steep its rock stands, over a cut and under a spill
//         beds?: true, a cut is no slope with a face under it but the rock's own beds broken through: rubble at its foot in places, then cliffs of uneven height one over the other, each to a level that lies
//         nearly flat through the whole rock, with ledges between them that come and go, and its line goes in and out. `face` and `over` then say nothing
const THICK = [11, 7, 19, 9, 14, 6, 23, 12, 8, 17, 10, 27, 7, 13], LAYERS = (() => { const o = []; let y = -14; for (let k = 0; y < 640; k++) { y += THICK[(k * 5 + (k / 14 | 0) * 3) % 14]; o.push(y); } return o; })();   // m: how thick the beds are, and where each ends
const BROAD = [2.6, 0.9, 4.4, 1.6, 0.5, 3.4, 1.2], STANDING = [6.5, 4.4, 8, 5.4, 7.2], CUT_FAR = 34;   // m: the ledges; up to 1: the cliffs; m from the bed: past it no more of the wall is taken than has to be
module.exports = function stack({ NET, toLocal, outside, HALF, noise, ss, mix, flutes, bend, CLIMB, VERGE, SINK, FOOT, ROUND, SITE }) {
  const FAR = 215, C = 32, key = (i, j) => i * 4096 + j;   // FAR: past it no rock is so high or low that the road still binds
  const FACE = (SITE && SITE.face && SITE.face[3]) || 8, LEDGE = 0.5, SPILL = 0.9, FAN = 0.18, LEANS = 0.04, DRAW = 0.25, REACH = 22, APRON = 3.5, COURSE = 34;   // up to 1 across, but in metres REACH: how far a spill lies from its bed, 8 more or less; APRON: how much wider the bed is in a hairpin; COURSE: how thick held rock's beds are
  const { up: [VX, VZ], top: TOP, park: PARK } = SITE;
  const of = (a, i) => (a ? a[i] : 0), FACES = (SITE && SITE.face) || [9, 7], OVER = SITE && SITE.over, BEDDED = SITE && SITE.beds;   // a cut face's height, m: its middle and how much more or less; and the rock over a cut, if it is not CLIMB all the way up

  // the beds a cut breaks through at one place -> (m from the bed, the bed's height) -> m the rock may stand over it. A layer's own level and ledge are asked for once for each place
  function bedded(x, z) {
    const wave = 4.2 * noise(x / 33 + 2, z / 33) + 2.4 * noise(x / 13, z / 13 + 6) + 1.1 * noise(x / 6 + 4, z / 6), scree = 4.5 * Math.max(0, noise(x / 41 + 11, z / 41) + 0.1), lump = 0.8 * Math.max(0, noise(x / 5 + 1, z / 5)), at = [], wide = [];
    const level = (k) => (at[k] === undefined ? (at[k] = LAYERS[k] + 3.5 * noise(x / 130 + 3.1 * k, z / 130) + 0.9 * noise(x / 19, z / 19 + 2.3 * k)) : at[k]), ledge = (k) => (wide[k] === undefined ? (wide[k] = BROAD[k % 7] * Math.max(0, 1 + 2.3 * noise(x / 52 + 7.3 * k, z / 52 - 4.1 * k))) : wide[k]);
    return (f, y) => { let left = Math.max(0, Math.min(f, CUT_FAR) + wave * ss(0.5, 7, f)), up = 0; const s = Math.min(left, scree); up += 0.7 * s + lump * ss(0, 2, s); left -= s;
      for (let k = 0; k < LAYERS.length && left > 0; k++) { if (LAYERS[k] < y + up - 6) continue; const h = level(k) - y - up; if (h < 1.5) continue; const m = Math.min(left, h / STANDING[k % 5]); up += STANDING[k % 5] * m; left -= m; const g = Math.min(left, ledge(k)); up += 0.4 * g; left -= g; }
      return up + 9 * Math.max(0, f - CUT_FAR); };
  }

  function wallRoad(R, stepAt) {
    const P = [], s = NET.runs(R.p), n = R.p.length - 1, grid = new Map(), lean = R.lean || R.tilt;
    for (let i = 0; i < n; i++) { const [ax, az] = R.p[i], [bx, bz] = R.p[i + 1], l = s[i + 1] - s[i], land = Math.SQRT2 * Math.max(stepAt(ax, az), stepAt(bx, bz));
      P.push({ x: ax, z: az, ux: (bx - ax) / l, uz: (bz - az) / l, l, y: R.y[i] - SINK, g: (R.y[i + 1] - R.y[i]) / l, land, half: R.w / 2 + VERGE + land + APRON * Math.max(of(R.turn, i), of(R.turn, i + 1)),
        a: [of(R.fan, i), of(R.top, i), of(R.hold, i), of(lean, i)], b: [of(R.fan, i + 1), of(R.top, i + 1), of(R.hold, i + 1), of(lean, i + 1)] }); }
    const gaps = NET.BRIDGES.filter((b) => b.road === R.name && b.over === 'gap');   // under a bridge over a gap the ground is let be: no rock is made there and none is cut
    P.forEach((k, i) => { if (gaps.some((b) => s[i + 1] > b.from && s[i] < b.to)) return; const f = FAR + k.half, ex = k.x + k.ux * k.l, ez = k.z + k.uz * k.l; for (let a = Math.floor((Math.min(k.x, ex) - f + HALF) / C); a <= Math.floor((Math.max(k.x, ex) + f + HALF) / C); a++) for (let b = Math.floor((Math.min(k.z, ez) - f + HALF) / C); b <= Math.floor((Math.max(k.z, ez) + f + HALF) / C); b++) { const q = key(a, b); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(i); } });
    const nearer = (k, x, z, d) => { if (!k) return false; const vx = x - k.x, vz = z - k.z, t = Math.min(k.l, Math.max(0, vx * k.ux + vz * k.uz)), e = Math.hypot(vx - k.ux * t, vz - k.uz * t); return e <= k.half && e < d - 1e-6; };
    return (x, z) => { const list = grid.get(key(Math.floor((x + HALF) / C), Math.floor((z + HALF) / C))); if (!list) return null; let U = 1e9, Lo = -1e9, Hd = -1e9, q = 1e9, bed = 0, fan = 0, top = 0, hold = 0;
      // what the rock is like at this point, the same whichever piece asks: the cut face's height, how steep the cut stands above it, how much is held upright under a bed, how the top rolls
      const even = FACES[0] + FACES[1] * noise(x / 37, z / 37 + 5), face = FACES[2] ? Math.max(0.6, even + FACES[2] * noise(x / 7 + 3, z / 7)) : even, steep = CLIMB * (1 + 0.5 * Math.max(0, noise(x / 55 + 9, z / 55))), held = 3.2 + 1.3 * noise(x / 60, z / 60 + 3), roll = 1 + noise(x / 90, z / 90 + 11), reach = REACH + 8 * noise(x / 70 + 4, z / 70), broken = BEDDED && bedded(x, z);
      for (const i of list) { const k = P[i], vx = x - k.x, vz = z - k.z, t = vx * k.ux + vz * k.uz; let f, along = t;
        if (R.square && ((R.square[0] && i === 0 && t < -k.land) || (R.square[1] && i === n - 1 && t > k.l + k.land))) continue;   // past a square end the ground is the bridge's (land/bridges.cjs)
        if (t < 0) { along = 0; if (i) { const o = P[i - 1]; if (vx * o.ux + vz * o.uz < -1e-6) continue; f = Math.max(0, Math.hypot(vx, vz) - k.half); } }
        else if (t > k.l) { if (i < n - 1) continue; along = k.l; }
        if (f === undefined) { const c = Math.abs(vx * k.uz - vz * k.ux), w = c - k.half, e = Math.max(0, Math.abs(t - along) - k.land); if (e === 0 && w < k.half && (nearer(P[i - 1], x, z, c) || nearer(P[i + 1], x, z, c))) continue; f = Math.hypot(e, Math.max(0, w)); }
        if (f > FAR) continue; const m = (j) => mix(k.a[j], k.b[j], along / k.l), a = m(0), b = m(1), h = m(2);
        // a bed leans with its road: so much for each metre toward the road's right, across the bed and no further
        const y = k.y + k.g * along + m(3) * Math.max(-k.half, Math.min(k.half, vz * k.ux - vx * k.uz));
        const cut = broken ? (y + 0.5 * f < U ? broken(f, y) : 1e9) : Math.max(OVER ? (steep / CLIMB) * (OVER[0] * bend(Math.min(f, OVER[1]), FOOT) + OVER[2] * Math.max(0, f - OVER[1])) : steep * bend(f, FOOT), Math.min(FACE * f, face + LEDGE * Math.max(0, f - face / FACE))), draw = DRAW * bend(f, 6) + 2 * roll * ss(8, 50, f);
        // spilled rock lies only so far from the bench it was pushed off (`reach`); under it the rock is held again, or the spill of an upper leg would stand over the far side of the leg below
        const out = Math.max(0, f - 0.7), spill = held * ss(0, 1.4, f) + SPILL * bend(Math.min(out, reach), ROUND) + CLIMB * Math.max(0, out - reach), fanned = mix(FAN, LEANS, ss(-6, 6, vx * VX + vz * VZ)) * bend(f, 3);   // the fan leans on the wall: on that side it hardly falls
        // H: the lowest that HELD rock may stand here, which its beds and flutes are built up from (onWall). Far under L wherever the ground is a spill or the fan, or their gentle laws,
        // which reach 200 m, would carry 40 m of built rock out over the valley; a spill's own held rock stands less high than a turn's
        const law = mix(spill, CLIMB * bend(f, ROUND), h), stands = Math.max(h, ss(reach - 4, reach + 8, out)) * (1 - a);
        U = Math.min(U, y + mix(cut, draw, b)); Lo = Math.max(Lo, y - mix(law, fanned, a)); Hd = Math.max(Hd, y - law - 80 * (1 - stands) - 25 * (1 - h)); if (f < q) { q = f; bed = y; fan = a; top = b; hold = stands; } }
      return q > FAR ? null : { U, L: Lo, H: Hd, q, y: bed, fan, top, hold }; };
  }

  // the mesa's top within the road's reach: broad swells and a worn edge, up to some 16 m under the level it was cut to, so its skyline is not a ruler. Not the
  // lookout's ground, and not a higher block's. A height the top may not pass, and not so much taken off: the land asks twice (before the rain and after), and the second asking changes nothing
  const rolled = (a, x, z, h) => { if (TOP === undefined) return h; const on = ss(TOP - 14, TOP - 3, h) * ss(TOP + 10, TOP + 4, h) * ss(FAR, FAR - 70, a.q) * ss(-100, -60, x * VX + z * VZ); if (!on) return h;   // the last factor: this mesa's top, not a ledge as high across the valley
    const [lx, lz] = toLocal(PARK, x, z), park = ss(16, 70, outside({ x: 0, z: 0, w: PARK.w, d: PARK.d }, lx, lz));
    return Math.min(h, TOP + 3 - on * park * (3 + 12 * ss(-0.3, 0.5, noise(x / 150 + 3, z / 150)) + 4 * Math.max(0, noise(x / 47, z / 47 + 2)))); };

  // the rock beside the road: as it was wherever it may be. Where it is held it has what the rock round it has, flutes and beds, more of them the further from the
  // road, so it does not stand there as one smooth cone; where it is spilled, lumps and no beds; where it is cut, a broken face
  function onWall(lim, x, z, h0) {
    const a = lim(x, z); if (!a) return h0; const h = rolled(a, x, z, h0);
    const y1 = a.H + CLIMB * ss(4, 40, a.q) * Math.max(0, 13 - 0.6 * flutes(x, z)), v = (y1 + 6 * noise(x / 90, z / 90 + 3)) / COURSE, f = v - Math.floor(v), built = y1 + COURSE * ss(3, 14, a.q) * Math.max(0, ss(0, 0.62, f) - f);
    const loose = a.L + 0.9 * Math.max(0, noise(x / 9, z / 9)) * ss(3, 12, a.q), made = Math.max(loose, built);
    const worn = h > a.U && !BEDDED ? 0.7 * (1 - a.top) * ss(2, 13, a.q) * (6 * Math.max(0, noise(x / 41 + 5, z / 41) + 0.25) + 3 * Math.max(0, noise(x / 14, z / 14 + 9))) : 0;
    // the rock runs into the limit over it, and into the ground made under it, over a few metres and not at a corner: a line slantwise over square cells is drawn as a saw
    const k = Math.min(8, 1.6 * a.q), round = (p, q) => (k > 0 ? Math.max(0, k - Math.abs(p - q)) ** 2 / (4 * k) : 0), top = Math.max(a.L, made), own = Math.min(h, a.U) - round(h, a.U) - worn;
    return Math.min(a.U, Math.max(own, top) + round(own, top));
  }
  return { wallRoad, onWall };
};
