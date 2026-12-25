'use strict';
// tools/land/mountain.cjs: THE MOUNTAIN ROAD'S ROCK, for tools/hub-land.cjs. First the mountain, then the road where the mountain lets it (outside/mountain_line.js).
//
// THE MOUNTAIN. At the valley's head a cliff has come down: a broad uneven cone of broken stone against its foot, with gullies and noses in it (`fall`). Along the mesa's
// wall the lower cliff lies under a slope of the same stone, ribbed and bedded, up to the ledge the road climbs on; over that stand a cliff, a ledge and a cliff to the
// flat top, the old rock wherever it already stands higher (`wall`). It is made before the rain, so the rain cuts its gullies in it as in all the rest.
//
// THE ROAD IN IT. Every piece of the road says how high and how low the ground beside it may be, beyond a bed a little wider than the road and the verge drawn beside
// it, and the rock is held between the two; where two legs ask for different things the lower one has its way, so no ground is ever over a road. A point answers only to
// the piece it is square to, one on each leg, or a climbing bed would be pulled down by its own lower end. How steep each side is comes with the road, point by point
// (`cut`, `fall`, `open`, `flat`, `wider`). OVER it broken rock comes ragged to the bed, here near and there with a small bay; a cliff has a face nearly upright, 2 to 16 m
// high, and above that never less than its `cut`. UNDER it the ground falls away from the shoulder for REACH metres and more steeply after that, or a leg
// high up would still stand as a hill two hundred metres off. On the open side of the nose and the ledge the rock is taken down, so the view is; on the top that side is level to the edge.
//
//   mountain({ NET, HALF, noise, ss, mix, flutes, bend, CLIMB, VERGE, SINK, FOOT, ROUND }) -> { rock, wallRoad, onWall }
//     rock(x, z, h)         the mountain's own ground there, from h as the land's shape gave it
//     wallRoad(R, stepAt)   of a road and every road whose `wall` is its name: (x, z) -> { U, L, H, q, cliff } | null   highest and lowest ground at a point, the lowest that held
//                           rock may stand, how far the point lies beyond the nearest bed, and whether that bed's road runs under a cliff there; null out of reach
//     onWall(lim, x, z, h)  the ground's height there, from h as it was
module.exports = function mountain({ NET, HALF, noise, ss, mix, flutes, bend, CLIMB, VERGE, SINK, FOOT, ROUND }) {
  const FAR = 215, C = 32, key = (i, j) => i * 4096 + j, half = (x, z) => 0.5 + 0.5 * noise(x, z), rough = (x, z) => 0.55 * half(x, z) + 0.28 * half(x * 2.1 + 7, z * 2.1) + 0.17 * half(x * 4.3, z * 4.3 + 3);   // FAR: past it no rock is so high or low that the road still binds; the two noises run 0 to 1
  const FACE = 8, LEDGE = 0.5, REACH = 70, AFTER = 3, NEAR = 40, STANDS = 6, TAKEN = 1.1, AWAY = 90, ROLL = 0.48, LIP = 3, HILL = 0.12, COURSE = 34;   // up to 1 across, but in metres REACH: how far the ground falls at the road's own slope, and at AFTER past that; NEAR: how far broken rock is laid back from the road (on the top 90, or the road's own `laid`), and past that whatever stands may stand at STANDS, or a road on the valley's floor would take down the cliffs on both sides of it; ROLL: how the ground on an open side falls from the road's stones to LIP metres past the bed, before the drop: a level strip there would hide what lies below from whoever drives by, and a steep one asks for a wall; HILL: how little the ground falls from a ledge toward the cliff it lies under, where the rock left a lower step there: no ditch runs between the two; AWAY: how far out an open side is taken down, at TAKEN, and past that what stands may stand; COURSE: how thick held rock's beds are

  // ---- the mountain ----
  //              x     the slope's foot (z), the road's z, its height, the rim
  const WALL = [[-1520, -520, -640, 188, -735], [-1600, -515, -640, 187, -742], [-1700, -532, -668, 180, -752], [-1800, -548, -686, 171, -776], [-1905, -566, -712, 163, -800], [-2000, -588, -742, 155, -818], [-2105, -615, -764, 147, -842], [-2210, -648, -786, 138, -872], [-2320, -690, -806, 129, -900], [-2430, -730, -838, 119, -915]];
  const SOUTH = [[-1560, -872], [-1600, -893], [-1700, -920], [-1900, -940], [-2100, -962], [-2200, -985]], NOSES = [[63, 6, 13], [92, 4.5, 9], [134, 6, 12], [20, 6, 9]];   // the top's other rim; the gullies of the fall: bearing, half its width in degrees, metres deep
  const lin = (T, x) => { if (x >= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (x >= T[i][0]) { const t = (T[i - 1][0] - x) / (T[i - 1][0] - T[i][0]); return T[i].slice(1).map((v, k) => mix(T[i - 1][k + 1], v, t)); } return T[T.length - 1].slice(1); };
  const [AX, AZ] = NET.MESA.fall, TOP = 291;
  function wall(x, z, old) {
    const side = ss(-1535, -1575, x) * (1 - ss(-2370, -2440, x)); if (side <= 0) return old; const [toe, zr, hr, rim] = lin(WALL, x), zz = z + 20 * (rough(x / 62, z / 90 + 3) - 0.5) + 13 * (half(x / 17, z / 33) - 0.5); if (zz > toe + 30) return old; let v = null;
    if (zz > zr - 8) {   // the slope: steeper toward its top, ribbed, and in beds some 44 m apart
      const t = Math.max(0, Math.min(1, (toe + 12 - zz) / (toe + 20 - zr))), on = ss(0.04, 0.2, t) * (1 - ss(0.86, 0.98, t)), gully = 1 - 0.16 * Math.max(0, Math.sin(x / 41 + 1.3 * Math.sin(x / 97))) ** 3;
      v = mix(Math.min(old, 30), hr, 0.62 * t + 0.38 * t * t) * mix(1, gully, on); v += on * (-6.8 * Math.sin(2 * Math.PI * (v + 5 * half(x / 60, 2)) / 44) + 3 * (rough(x / 9, z / 30) - 0.5) + Math.min(9 * rough(x / 38, z / 38 + 9), Math.max(0, old - v))); }   // the last: where the old cliff stood further out, its stumps
    else if (zz > rim) { const t = (zr - 8 - zz) / (zr - 8 - rim), ledge = Math.max(hr + 14, 194); v = Math.max(old, t < 0.3 ? mix(hr, ledge, ss(0, 0.3, t)) : t < 0.55 ? ledge + 9 * (t - 0.3) + 4 * (half(x / 11, z / 11) - 0.5) : mix(ledge + 3, TOP + 2, ss(0.55, 0.9, t))); }
    else if (x > -2170 && z > lin(SOUTH, x)[0]) v = Math.max(old, TOP + 7 * (rough(x / 45, z / 45) - 0.3));
    return v === null ? old : mix(old, v, side); }
  function fall(x, z, old) {
    const dx = x - AX, dz = z - AZ, r = Math.hypot(dx, dz); if (r > 370 || dz < -30) return old; const a = Math.atan2(dz, dx) * 180 / Math.PI, g = NOSES.reduce((s, [c, w, d]) => s + d * Math.exp(-(((a + 5 * Math.sin(r / 60) - c) / w) ** 2)), 0) * ss(20, 90, r) * (1 - ss(230, 330, r));
    const R = r * (1 + 0.10 * (rough(a / 14, 3) - 0.5)), v = 198 - 0.72 * R + 0.00041 * R * R - g + 9 * (rough(x / 26, z / 26) - 0.5) + 4 * (half(x / 8, z / 8) - 0.5); return v > old ? mix(old, v, 1 - ss(320, 370, r)) : old; }
  const rock = (x, z, h) => (x > -1535 || x < -3010 || z > -400 || z < -1010 ? h : fall(x, z, wall(x, z, h)));

  // ---- the road in it ----
  function wallRoad(R0, stepAt) {
    const P = [], grid = new Map(), OF = ['cut', 'fall', 'open', 'flat', 'lean'];
    for (const R of [R0, ...NET.ROADS.filter((o) => o.wall === R0.name)]) { const s = NET.runs(R.p), n = R.p.length - 1; let prev = null;
      for (let i = 0; i < n; i++) { const [ax, az] = R.p[i], [bx, bz] = R.p[i + 1], l = s[i + 1] - s[i], land = Math.SQRT2 * Math.max(stepAt(ax, az), stepAt(bx, bz)), of = (j) => OF.map((k) => R[k][j]);
        const k = { x: ax, z: az, ux: (bx - ax) / l, uz: (bz - az) / l, l, y: R.y[i] - SINK, g: (R.y[i + 1] - R.y[i]) / l, land, tar: R.w / 2, gravel: R.gravel, half: R.w / 2 + VERGE + land + Math.max(R.wider[i], R.wider[i + 1]), a: of(i), b: of(i + 1), first: R === R0, view: R.rough === 'view', laid: R.laid || 90, prev, next: null }; if (prev) prev.next = k; P.push(k); prev = k; }
      if (R !== R0) prev.stops = true; }   // it ends on the first road, whose bed goes on there
    P.forEach((k, i) => { const f = FAR + k.half, ex = k.x + k.ux * k.l, ez = k.z + k.uz * k.l; for (let a = Math.floor((Math.min(k.x, ex) - f + HALF) / C); a <= Math.floor((Math.max(k.x, ex) + f + HALF) / C); a++) for (let b = Math.floor((Math.min(k.z, ez) - f + HALF) / C); b <= Math.floor((Math.max(k.z, ez) + f + HALF) / C); b++) { const q = key(a, b); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(i); } });
    const nearer = (k, x, z, d) => { if (!k) return false; const vx = x - k.x, vz = z - k.z, t = Math.min(k.l, Math.max(0, vx * k.ux + vz * k.uz)), e = Math.hypot(vx - k.ux * t, vz - k.uz * t); return e <= k.half && e < d - 1e-6; };
    return (x, z) => { const list = grid.get(key(Math.floor((x + HALF) / C), Math.floor((z + HALF) / C))); if (!list) return null; let U = 1e9, Lo = -1e9, Hd = -1e9, q = 1e9, cliff = 0, bed = null;   // bed: the first road's, which another road in its rock never moves
      // what the rock is like at this point, the same whichever piece asks: the cut face's height, how much steeper than asked it stands above that, how far broken rock keeps from the bed, and how it gives
      const face = 9 + 7 * noise(x / 37, z / 37 + 5), more = 1 + 0.5 * Math.max(0, noise(x / 55 + 9, z / 55)), bay = 4.5 * half(x / 13, z / 13), gives = 0.8 + 0.5 * half(x / 21 + 5, z / 21), worn = 0.5 * half(x / 11, z / 11);
      for (const i of list) { const k = P[i], vx = x - k.x, vz = z - k.z, t = vx * k.ux + vz * k.uz; let f, along = t;
        if (t < 0) { along = 0; if (k.prev) { const o = k.prev; if (vx * o.ux + vz * o.uz < -1e-6) continue; f = Math.max(0, Math.hypot(vx, vz) - k.half); } }
        else if (t > k.l) { if (k.next || k.stops) continue; along = k.l; }
        if (f === undefined) { const c = Math.abs(vx * k.uz - vz * k.ux), w = c - k.half, e = Math.max(0, Math.abs(t - along) - k.land); if (e === 0 && w < k.half && (nearer(k.prev, x, z, c) || nearer(k.next, x, z, c))) continue; f = Math.hypot(e, Math.max(0, w)); }
        if (f > FAR) continue; const m = (j) => mix(k.a[j], k.b[j], along / k.l), up = m(0), v = vz * k.ux - vx * k.uz, open = v > 0 ? m(2) : 0, flat = m(3), down = v < 0 && k.view ? mix(m(1), HILL, m(2) * (1 - flat)) : m(1), lean = m(4), a = Math.abs(v);
        // a bed has its road's own shape: the lean or the crown across the tar, the stones falling away on either side, and past them level
        const y = k.y + k.g * along + lean * Math.max(-k.tar - 2.2, Math.min(k.tar + 2.2, v)) - Math.max(0, 0.02 - Math.abs(lean)) * Math.min(a, k.tar) - 0.1 * Math.max(0, Math.min(k.gravel, a - k.tar));
        // the shoulder over a drop rolls away from the stones on, on a road that is there for what lies below it
        const over = k.view ? open * (1 - flat) : 0, rolls = ROLL * over * Math.max(0, Math.min(v - k.tar - k.gravel, k.half - k.tar - k.gravel + LIP)), past = Math.max(0, f - LIP * over);
        const c = ss(1.5, 2.4, up), e1 = Math.max(0, f - bay) * gives, near = mix(k.laid, NEAR, ss(0.3, 0.5, up)), broken = up * bend(Math.min(e1, near), 3) + STANDS * Math.max(0, e1 - near), cut = mix(broken, Math.max(up * more * bend(f, FOOT), Math.min(FACE * f, face + LEDGE * Math.max(0, f - face / FACE))), c), air = mix(-TAKEN * Math.min(past, AWAY) + (k.view ? STANDS * Math.max(0, past - AWAY) : 0), worn * ss(0, 4, f) - 0.03 * Math.min(f, 60), flat);
        const held = ss(1.5, 2.5, down), e = past * mix(gives, 1, held), law = down * bend(Math.min(e, REACH), ROUND) + Math.max(down, AFTER) * Math.max(0, e - REACH);
        U = Math.min(U, y - rolls + mix(cut, air, open)); Lo = Math.max(Lo, y - rolls - law); Hd = Math.max(Hd, y - rolls - law - 105 * (1 - held)); if (f < q) { q = f; cliff = c * (1 - open); } if (k.first && f === 0) bed = Math.min(bed === null ? 1e9 : bed, y - rolls); }
      return q > FAR ? null : bed !== null ? { U: bed, L: bed, H: Hd, q, cliff } : { U, L: Lo, H: Hd, q, cliff }; };
  }

  // the rock beside the road: as it was wherever it may be. Where it is held it has what the rock round it has, flutes and beds, more of them the further from the road, so
  // it does not stand there as one smooth cone; where it lies loose, lumps and no beds; where it is cut, a broken face
  function onWall(lim, x, z, h) {
    const a = lim(x, z); if (!a) return h;
    const y1 = a.H + CLIMB * ss(4, 40, a.q) * Math.max(0, 13 - 0.6 * flutes(x, z)), v = (y1 + 6 * noise(x / 90, z / 90 + 3)) / COURSE, f = v - Math.floor(v), built = y1 + COURSE * ss(3, 14, a.q) * Math.max(0, ss(0, 0.62, f) - f);
    const loose = a.L + 0.9 * Math.max(0, noise(x / 9, z / 9)) * ss(3, 12, a.q), made = Math.max(loose, built), worn = h > a.U ? 0.7 * a.cliff * ss(2, 13, a.q) * (6 * Math.max(0, noise(x / 41 + 5, z / 41) + 0.25) + 3 * Math.max(0, noise(x / 14, z / 14 + 9))) : 0;
    // the rock runs into the limit over it, and into the ground made under it, over a few metres and not at a corner: a line slantwise over square cells is drawn as a saw
    const k = Math.min(8, 1.6 * a.q), round = (p, q) => (k > 0 ? Math.max(0, k - Math.abs(p - q)) ** 2 / (4 * k) : 0), top = Math.max(a.L, made), own = Math.min(h, a.U) - round(h, a.U) - worn;
    return Math.min(a.U, Math.max(own, top) + round(own, top));
  }
  return { rock, wallRoad, onWall };
};
