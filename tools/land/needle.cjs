'use strict';
// tools/land/needle.cjs: THE NEEDLE'S GROUND: a tower of rock that stands free before the south's cliff, the ledge the race circuit winds down it on, the nose of the shelf it goes out from, and the slot it climbs
// back by. All of it is made to the lap and to the places app/home/world/areas/circuit_needle/shape.js finds on it; the stone arch between nose and tower is no ground but a thing of its own, made there.
//
//   needle({ noise, ss, mix, ROAD })    noise(x, z) about -1 to 1, ss(from, to, v), mix(a, b, t): the bake's own. ROAD: the lap as outside/circuit_line.js lays it, { p, y, s, w, lean }
//     .late(x, z, h)     the ground's height there, from h as it was: at whatever detail it is asked for. ASK IT LAST, after the lap's own bed and banks. h comes back as it is outside BOX
//     .from, .to         metres of the lap: between them the road's bed, its cuts and its banks are made here. LEAVE THAT STRETCH OUT of every other bed and hill: the lap lies over itself in it, 34 m apart,
//                        and a bed that takes the mean of the roads near by would fill the way through under the arch and cut the way over it
//     .FINE, .NEAR       points [x, z] that want the 1.25 m grid, 30 m round each: tower, ledge, arch and slot, whose faces are lost on a wider one; and the 2.5 m grid, 40 m round
//     .BOX, .at          the square it can touch; needleOf's places
// All metres, x west, z north, heights over the sea.
const { TOWER, ledgeR, needleOf } = require('../../app/home/world/areas/circuit_needle/shape.js');
const SINK = 0.25, BED = 7;               // m: the ground under the tar, as circuit_line.js has it; from one bed of rock to the next
const ROOM = 11.2;                        // m from the road's middle to where rock may stand or fall away: 6.5 of tar and what a car needs beside it
const SEEN = { x: -1467, z: -6546, r: 20 };   // where the shoulder of the tower is taken down for the stand's sake, and how far round
const BOX = { x0: -1890, x1: -1130, z0: -6990, z1: -6330 };
// the tower: pillars that lean on one another, each cut off by itself, so that it is broad here and thin there and no cone: [x, z] from its middle, half widths, top, how it is turned
const PILLARS = [[4, 1, 14, 9.5, 181, 0.35], [1, 1, 20, 13, 172, 0.4], [1, 1, 22, 15, 128, 0.4], [-20, 11, 7, 6.5, 117, 0.8], [15, -19, 7, 6, 101, 0.2], [-15, -17, 8, 6, 89, 1.2], [23, 13, 6.5, 6, 84, 0.6]];

module.exports = ({ noise, ss, mix, ROAD }) => {
  const at = needleOf(ROAD); if (!at) throw new Error('needle: the lap does not go round the Needle: outside/circuit_line.js has another line');
  const { p, y, s, w, lean } = ROAD, span = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; }, half = Math.round((at.round + at.low) / 2), lap = Math.round((at.low - at.round) / 8);   // half: half way down the ledge; the two stretches share some of it
  // the nearest place on a stretch of the lap, by squares of 20 m that each know which points can be nearest in them
  const finder = (list) => { const C = 20, cells = new Map(), rest = { d: 1e9 }; return (x, z) => { const a = Math.floor(x / C), b = Math.floor(z / C), k = a * 100003 + b; let some = cells.get(k);
    if (!some) { const cx = (a + 0.5) * C, cz = (b + 0.5) * C, far = list.map((i) => Math.hypot(p[i][0] - cx, p[i][1] - cz)), most = Math.min(...far) + C * Math.SQRT2 + 3; some = list.filter((_, q) => far[q] <= most); cells.set(k, some); }
    let best = 1e18, i = -1; for (const q of some) { const e = (p[q][0] - x) ** 2 + (p[q][1] - z) ** 2; if (e < best) { best = e; i = q; } } if (i < 0) return rest;
    const u = Math.max(0, i - 1), v = Math.min(p.length - 1, i + 1), tx = p[v][0] - p[u][0], tz = p[v][1] - p[u][1], l = Math.hypot(tx, tz) || 1, dx = x - p[i][0], dz = z - p[i][1], on = (dx * tx + dz * tz) / l, side = (dz * tx - dx * tz) / l, g = (y[v] - y[u]) / l, k1 = Math.max(-1.2, Math.min(1.2, on));
    return { d: Math.hypot(on - k1, side), past: Math.abs(on) > 3 && (i === list[0] || i === list[list.length - 1]), v: side, i, m: s[i] + k1, y: y[i] + g * k1, lean: lean[i], half: w[i] / 2 }; }; };
  const HIGH = finder(span(at.from, half + lap)), LOW = finder(span(half - lap, at.to)), OTHER = finder(p.map((_, i) => i).filter((i) => s[i] < s[at.from] - 30 || s[i] > s[at.to] + 30));
  const bedOf = (q) => { const v = Math.max(-q.half - 2, Math.min(q.half + 2, q.v)); return q.y + q.lean * v - Math.max(0, 0.02 - Math.abs(q.lean)) * Math.abs(v) - SINK; };
  // THE BEDS lie level through all of it, tower, nose and slot: a face goes up in lifts of BED metres with a ledge on each, here broad and there gone. h: the plain slope's height
  const strata = (h, x, z, much = 1) => { const n = (h + 2.2 * noise(x / 90, z / 90 + 4)) / BED, b = Math.floor(n), f = n - b, k = much * (0.75 + 0.25 * noise(x / 26 + b * 2.3, z / 26)); return h + k * BED * (0.12 * f + 0.88 * ss(0.2, 0.62, f) - f); };
  // how far a face stands back from where it is drawn, never nearer the road: bays and noses, joints that run down it, a broken edge
  const joint = (x, z, a) => Math.max(0, 1 - Math.abs(noise(x / a + 3, z / a - 8)) / 0.13), worn = (x, z) => 2.6 * (1 + noise(x / 29 + 6, z / 29)) + 1.3 * (1 + noise(x / 9, z / 9 + 2)) + 2.4 * joint(x, z, 21);
  // from the brink of a bed down to the ground h, d metres out: a cliff, and what fell off it at its foot. steep: metres down for a metre out
  const falls = (bed, d, h, x, z, steep, heap) => { if (d <= 0) return bed; const e = Math.max(0, d - 0.5 * worn(x, z)), cliff = strata(bed - steep * e, x, z, ss(0, 5, bed - h) * ss(0, 1.5, e)), foot = (bed - h) / steep, lies = heap * ss(8, 26, bed - h); return Math.max(Math.min(bed, cliff), h + (lies ? Math.max(0, Math.min(lies, lies - 0.62 * (e - foot) + 1.6 * noise(x / 11, z / 11))) : 0)); };

  function tower(x, z, rho, foot, inside) { const dx = x - TOWER.x, dz = z - TOWER.z, cut = 1.5 * joint(x, z, 17) + 1.1 * joint(x + 40, z, 9), a = 1.3 * noise(x / 13, z / 13 + 7) + 0.5 * noise(x / 5, z / 5); let h = -1e9;
    for (const [px, pz, rx, rz, top, turn] of PILLARS) { const c = Math.cos(turn), n = Math.sin(turn), u = Math.abs((dx - px) * c + (dz - pz) * n) / rx, v = Math.abs((dz - pz) * c - (dx - px) * n) / rz, r = ((u ** 3.2 + v ** 3.2) ** (1 / 3.2) - 1) * Math.min(rx, rz) + a + cut;   // metres outside the pillar's top
      const crown = top - 2.6 * ss(-6, 0, r) + 1.1 * noise(x / 6 + px, z / 6); h = Math.max(h, r <= 0 ? crown : crown - 2.6 - (r < 1.5 ? 5 * r : 7.5 + 17 * (r - 1.5))); }
    h = strata(h, x, z, 0.5 * ss(TOWER.top - 4, TOWER.top - 12, h));
    // what the pillars stand on: a broad foot, its shoulder worn, that goes straight up from the ledge
    const base = 70 + 8 * noise(x / 18 + 2, z / 18) - 1.5 * Math.max(0, rho - 26); h = Math.max(h, strata(base, x, z, 0.9)); const face = Math.max(0, inside - 0.42 * worn(x, z)); return Math.min(h, face ? strata(foot + 4.6 * face, x, z, ss(0, 1.5, face)) : foot + 0.1 * inside); }

  function late(x, z, h0) { if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return h0; const a = HIGH(x, z), b = LOW(x, z), dx = x - TOWER.x, dz = z - TOWER.z, rho = Math.hypot(dx, dz); if (a.d > 150 && b.d > 150 && rho > 200) return h0;
    const free = ss(16, 44, OTHER(x, z).d), ends = Math.min(ss(s[at.from], s[at.from] + 40, a.d < b.d ? a.m : b.m), ss(s[at.to], s[at.to] - 40, b.d < a.d ? b.m : a.m)); let h = h0;
    let f = Math.atan2(dz, dx); if (f < 0) f += 2 * Math.PI; const A = bedOf(a), B = bedOf(b), onLedge = (q) => ss(s[at.up] - 30, s[at.up] + 10, q.m) * ss(s[at.low] - 14, s[at.low] - 34, q.m);
    // ---- what is filled: the nose under the way out, the ledge, and the shoulder of the tower the arch comes to ----
    const la = onLedge(a), lb = onLedge(b), room = (q, l) => ROOM + 0.8 + 0.5 * l;
    if (a.d < 150) h = Math.max(h, falls(A, a.d - room(a, la) - (1 - la) * 3 * (1 + noise(x / 34, z / 34 + 5)), h0, x, z, mix(2.3, 3.9, la), 13));
    // on the shelf's side of the way out no hollow is left behind that bank: a side valley comes down to it there, and its water would stand
    if (a.v < 0 && a.d < 100) { const k = ss(s[at.up] - 100, s[at.up] - 160, a.m) * ss(100, 50, a.d), full = A - 0.6 - 0.012 * Math.max(0, a.d - ROOM) + 0.5 * noise(x / 23, z / 23 + 3); if (h < full) h = mix(h, full, k); }
    if (f > 4.2 && rho < 110) { const rim = 62 + 2.5 * noise(x / 17, z / 17), k = ss(4.2, 4.9, f); h = Math.max(h, falls(ROAD.y[at.round] - SINK - 1.5, rho - rim, h0, x, z, 4, 13) - 60 * (1 - k)); }
    // the foot of that shoulder, where it runs out toward the stand (areas/circuit_view), hid the road under the arch from the seats at its south end: there it falls away from the ledge. The arch's own end stays in rock
    const seen = ss(SEEN.r + 9, SEEN.r, Math.hypot(x - SEEN.x, z - SEEN.z)) * ss(30, 38, a.d) * lb; if (seen > 0) h = mix(h, Math.min(h, Math.max(h0, B - 0.2 - 4 * Math.max(0, b.d - 11))), seen);
    // ---- what is cut for the way out, where the shelf stands higher than the road: a worn bank with its beds showing ----
    if (la < 1 && a.d < 90) { const e = a.d - ROOM - 1 - worn(x, z); h = Math.min(h, e <= 0 ? Math.max(A, Math.min(h, A + 0.1 * Math.max(0, a.d - ROOM))) : Math.max(A, strata(A + 1.25 * e, x, z, 0.8)) + 200 * la); }
    // on the tower's side of that road nothing stands between it and the eye: there the shelf's own hills are worn down to the road, and from the last bend one sees tower and arch at once
    if (a.v > 0 && a.d < 170) { const k = ss(s[at.up] - 330, s[at.up] - 250, a.m) * ss(s[at.up] - 14, s[at.up] - 40, a.m) * ss(170, 120, a.d), low = A + 0.4 - 0.05 * Math.max(0, a.d - ROOM) + 0.9 * noise(x / 19, z / 19); if (h > low) h = mix(h, low, k * ss(ROOM - 1, ROOM + 3, a.d)); }
    // ---- the tower, from the ledge up ----
    const rim = f < 4.712 ? ledgeR(f) : mix(46, 60, ss(4.72, 5.6, f)), inside = rim - ROOM + 0.4 - rho; if (inside > 0) { const q = f < Math.PI ? a : b, foot = f < 4.712 ? bedOf(q) : h; h = Math.max(h, tower(x, z, rho, foot, inside)); }
    // ---- the way back in: filled where the ground lies lower ----
    if (b.d < 150) { const bank = falls(B, b.d - room(b, lb), Math.min(h, h0), x, z, mix(1.1, 3.9, lb), 13 * lb); h = Math.max(h, bank); }
    // ---- and cut: through under the arch, then the slot. Its two sides are two kinds of rock: one stands close and sheer, the other has broken back in bays and ledges, and they change places as it climbs ----
    const m = b.m - s[at.low], way = ss(s[half], s[half] + 6, b.m) * ss(-1, 1, m + 62); if (way && b.d < 120) { const side = Math.sign(b.v) || 1, turn = Math.sin(m / 47 + 0.6) * side, broken = ss(-0.35, 0.55, turn + 0.5 * noise(x / 31, z / 31 + 9)), arch = ss(26, 15, Math.abs(x - at.x)) * ss(60, 40, Math.abs(m));
      const lies = ss(20, 60, m), back = arch * 6.2 + (1 - arch) * (0.6 * worn(x, z) + lies * 9 * broken * (0.7 + 0.5 * noise(x / 22 + 5, z / 22))), e = b.d - ROOM - back, steep = mix(mix(0.9, mix(3.7, 4.6, lies), ss(9, 20, h - B)), 1.5, broken * lies) * (1 - arch) + 7 * arch;
      const floor = Math.max(B, Math.min(h, B + 0.16 * Math.max(0, b.d - ROOM))), wall = e <= 0 ? floor : Math.max(floor, strata(B + steep * e, x, z, 0.9 * (1 - arch))), brow = 25 + 7 * noise(x / 60, z / 60 + 3), top = B + brow + 0.75 * Math.max(0, wall - B - brow), y1 = mix(wall, Math.min(wall, top), lies);   // over the brow the hill leans back, so the slot opens to the sky
      h = Math.min(h, y1); }
    h = mix(h0, h, free * ends);
    // ---- the bed itself, whole and even, and never over the tar; the way out has none where it runs over the arch ----
    const hold = (q, bed, k) => { if (q.d < ROOM && k > 0 && !q.past) h = mix(h, bed - 0.04 * Math.max(0, q.d - q.half - 2.4), k * ss(ROOM, ROOM - 1.6, q.d)); };
    hold(b, B, 1); hold(a, A, a.y - b.y > 12 ? ss(17, 24, b.d) : 1); return h; }

  const every = (a, b, k) => { const o = []; let m = a; p.forEach((q, i) => { if (s[i] >= m && s[i] <= b) { o.push(q); m = s[i] + k; } }); return o; }, NEAR = every(s[at.from], s[at.to], 20);
  const FINE = [...every(s[at.up] - 50, s[at.to] - 260, 16), ...Array.from({ length: 8 }, (_, k) => [TOWER.x + 30 * Math.cos(k * Math.PI / 4), TOWER.z + 30 * Math.sin(k * Math.PI / 4)])];
  return { late, from: s[at.from], to: s[at.to], FINE, NEAR, BOX, at };
};
