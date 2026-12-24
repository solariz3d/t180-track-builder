// app/home/world/outside/network.js: EVERY LINE LAID ON THE LAND, once: the roads, the river, the ditches, the flat ground and the bridges. The land is cut to
// it (tools/hub-land.cjs) and everything is drawn on it, so no second copy of a line may stand anywhere. Pure, like areas/plan.js, which it reads.
//
//   ROADS    [{ name, kind: 'paved' | 'dirt', w, p: [[x, z], ...], y?: [m, ...], wall?, ditch?, crosses? }]   p is written out dense, never to be curved again.
//            y: one height for each point, and the ground is made to meet it; without it the road takes the ground's own. closed: true, its last point is its first
//   RIVER    { p: [[x, level, z], ...], half: [m, ...], bed: [m, ...], valley: [m, ...] }   from the dam's foot to the gap in the south-east; the level falls at every
//            point. bed: depth under the level; valley: how far the ground comes down to it on each side
//   DITCHES  [{ road, p: [[x, y, z], ...], w }]                 y falls all the way to the river; w: across its top, wide enough for the land's grid to show
//   DRIVE    fountain.half: from the middle of the drive to the pool's edge, its wall included
//   FLATS    [{ name, x, z, heading, w, d, y, slope?, blend }]  heading a bearing, as an area's; w across it, d along it; y in the middle; slope [across, along]
//   BRIDGES  [{ road, over: 'river', at: [x, z], from, to, deck }]   from, to: metres along the road; deck: the driving surface there
//   BAY, ROW a parking bay (its width and depth) and the lane between two rows, for the widest cars that come here
import { AREAS as A, polar, toWorld, toLocal, DAM_AXIS } from '../areas/plan.js';
import { PATH, pathAngle } from './land.js';

const D2R = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const BAY = [4.2, 6.9], ROW = 7;

// a line through points, rounded: [[x, z], ...] every `step` metres or so (a Catmull-Rom curve, so it passes through every point given)
export function curve(p, step = 12) {
  const out = [], g = (i) => p[Math.min(p.length - 1, Math.max(0, i))];
  for (let i = 0; i + 1 < p.length; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), n = Math.max(1, Math.round(Math.hypot(...c.map((v, k) => v - b[k])) / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } }
  out.push([...p[p.length - 1]]); return out;
}
/** the metres run at each point of a line */
export const runs = (p) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + dist(p[i], p[i - 1])); return s; };
// the same line with its points `step` apart, corners eased by `pass` rounds of averaging with their neighbours; the ends stay
export function even(p, step = 6, pass = 0) {
  const s = runs(p), n = Math.max(1, Math.round(s[s.length - 1] / step)), out = []; let i = 0;
  for (let k = 0; k <= n; k++) { const u = s[s.length - 1] * k / n; while (i < p.length - 2 && s[i + 1] < u) i++; const t = (u - s[i]) / (s[i + 1] - s[i] || 1); out.push([mix(p[i][0], p[i + 1][0], t), mix(p[i][1], p[i + 1][1], t)]); }
  for (let q = 0; q < pass; q++) { const c = out.map((v) => [...v]); for (let k = 1; k < n; k++) for (const a of [0, 1]) out[k][a] = (c[k - 1][a] + 2 * c[k][a] + c[k + 1][a]) / 4; }
  return out;
}
const circle = (c, r, step = 4) => { const n = Math.ceil(2 * Math.PI * r / step); return Array.from({ length: n + 1 }, (_, i) => { const a = (i % n) / n * 2 * Math.PI; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; }); };
/** where two lines cross: [{ at, i, j, s, t, sin }], s and t the metres along each, sin of the angle between them */
export function crossings(p, q) {
  const out = [], sp = runs(p), sq = runs(q);
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
    const a = p[i - 1], b = p[i], c = q[j - 1], d = q[j]; if (Math.max(a[0], b[0]) < Math.min(c[0], d[0]) || Math.max(c[0], d[0]) < Math.min(a[0], b[0]) || Math.max(a[1], b[1]) < Math.min(c[1], d[1]) || Math.max(c[1], d[1]) < Math.min(a[1], b[1])) continue;
    const r = [b[0] - a[0], b[1] - a[1]], e = [d[0] - c[0], d[1] - c[1]], k = r[0] * e[1] - r[1] * e[0]; if (!k) continue;
    const t = ((c[0] - a[0]) * e[1] - (c[1] - a[1]) * e[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
    out.push({ at: [a[0] + r[0] * t, a[1] + r[1] * t], i, j, s: mix(sp[i - 1], sp[i], t), t: mix(sq[j - 1], sq[j], u), sin: Math.abs(k) / Math.hypot(...r) / Math.hypot(...e) }); }
  return out;
}

// ---- the river: out of the dam's foot, past the farms, round the hub's far side, outside the town, along the south wall and out by the south-east gap ----
const LINE = [[1213, 2065], [1116, 1893], [1064, 1824], [990, 1766], [912, 1672], [821, 1559], [725, 1440], [628, 1320], [538, 1200], [463, 1080], [405, 960], [355, 841], [299, 727], [234, 623], [163, 537], [96, 470], [36, 419], [-18, 378], [-67, 345], [-114, 319], [-158, 296], [-198, 272], [-234, 243], [-264, 208], [-287, 168], [-304, 124], [-313, 80], [-318, 34], [-317, -11], [-312, -56], [-303, -100], [-289, -143], [-270, -184], [-246, -223], [-215, -258], [-179, -287], [-137, -312], [-92, -338], [-42, -370], [13, -413], [71, -466], [127, -500], [185, -545], [218, -605], [222, -690], [212, -770], [238, -820], [295, -868], [362, -925], [424, -1000], [490, -1080], [529, -1193], [506, -1278], [438, -1343], [342, -1390], [230, -1420], [119, -1439], [24, -1460], [-49, -1494], [-102, -1545], [-156, -1601], [-227, -1641], [-313, -1652], [-398, -1641], [-560, -1593], [-720, -1514], [-880, -1415], [-1040, -1323], [-1200, -1261], [-1360, -1228], [-1520, -1221], [-1680, -1241], [-1840, -1288], [-2000, -1363], [-2160, -1483], [-2318, -1640], [-2444, -1800], [-2545, -1960], [-2639, -2120], [-2714, -2280], [-2773, -2440], [-2806, -2600], [-2833, -2760], [-2841, -2920], [-2884, -3080], [-3020, -3229], [-3180, -3298], [-3340, -3316], [-3500, -3370], [-3656, -3488], [-3749, -3640], [-3769, -3800], [-3835, -3929], [-3966, -4015], [-4120, -4078], [-4280, -4096], [-4440, -4143], [-4600, -4235], [-4759, -4380], [-4903, -4536], [-5000, -4643]];
export const OUTLET = { ...(([x, z]) => ({ x, z }))(toWorld(A.dam, 0, 245)), level: 21 };   // where the water leaves the power station's floor
const FALL = [[0, 21], [130, 18], [391, 14.2], [496, 12.3], [616, 9.4], [761, 6], [911, 1.9], [1071, 1.2], [1621, -0.2], [1861, -1.6], [2611, -2.2]], END = -8.5;   // m run, level: down the canyon with its floor, then slowly over the plain; and where it leaves the map
export const RIVER = (() => {
  // it wanders a little of its own on the open ground, more where it is slow, and never by the hub, the bridges or in the gap
  const base = even([[OUTLET.x, OUTLET.z], ...LINE], 20, 2), s = runs(base), all = s[s.length - 1], hubAt = s[base.reduce((b, q, i) => (Math.hypot(...q) < Math.hypot(...base[b]) ? i : b), 0)];
  const p = base.map((q, i) => { if (!i || i === base.length - 1) return q; const a = base[i - 1], b = base[i + 1], l = dist(a, b), d = Math.hypot(...q), far = ss(1750, 2100, d) * ss(-3000, -2600, q[1]) * ss(hubAt, hubAt + 400, s[i]), plain = ss(430, 640, d) * ss(1530, 1380, d), o = (17 * far + 13 * plain) * Math.sin(s[i] / 83) + (9 * far + 7 * plain) * Math.sin(s[i] / 37 + 1); return [q[0] - (b[1] - a[1]) / l * o, q[1] + (b[0] - a[0]) / l * o]; });
  const r = runs(p), L = r[r.length - 1], hub = 2500, knots = [...FALL, [L, END]];
  const level = r.map((u) => { let k = 1; while (k < knots.length - 1 && knots[k][0] < u) k++; const [a, y] = knots[k - 1], [b, z] = knots[k]; return mix(y, z, (u - a) / (b - a)); });
  // its valley is narrow where it passes the edge of the solar tower's plain, so few of the mirrors have to go, and between the farms' steps
  const gorge = p.map((q) => ss(-3600, -3850, q[1]) * ss(-4250, -4080, q[0]) ), wild = r.map((u) => 0.5 + 0.3 * Math.sin(u / 61) * Math.sin(u / 143 + 2) + 0.2 * Math.sin(u / 23 + 1));   // 0 where it runs narrow and deep, 1 where it spreads over its sand
  return { p: p.map((q, i) => [q[0], level[i], q[1]]), half: r.map((u, i) => mix(mix(6, 8.5, ss(0, hub, u)) + 11 * wild[i], 8, gorge[i])), bed: r.map((u, i) => mix(0.7 + 1.7 * (1 - wild[i]), 2.4, gorge[i])), valley: p.map((q, i) => mix(mix(40, 90, ss(200, 900, Math.hypot(...q))) + 45 * wild[i], 14, gorge[i]) * mix(0.35, 1, ss(1430, 1600, dist(q, [A.solartower.x, A.solartower.z])))).map((v, i) => { const [x, z] = toLocal(A.farms, ...p[i]); return Math.abs(z) < 340 ? Math.min(v, Math.max(12, A.farms.terraces.from - 6 - Math.abs(x) - 8)) : v; }) };
})();
const water = RIVER.p.map((q) => [q[0], q[2]]);

// ---- the drive: from the hub's gate straight up the middle of its bearing, through the ring of cars, over the river to the round place where the roads begin ----
const GA = PATH.gate * D2R, out = (d, side = 0) => [d * Math.cos(GA) - side * Math.sin(GA), d * Math.sin(GA) + side * Math.cos(GA)];   // d metres out of the gate, side metres to its left
export const DRIVE = { from: 48, fountain: { at: out(190), r: 34, half: 7.9 }, circle: { r: 41, w: 10 }, w: 14, round: { at: null, r: 20, w: 12 } };
const straight = Array.from({ length: 200 }, (_, i) => out(DRIVE.from + i * 2)), cross = crossings(straight, water)[0], over = DRIVE.from + cross.s;   // where the river lies across it
const ROUND = DRIVE.round.at = out(over + 74), ROUND_OUT = over + 74;
const HUMP = 2.1, REACH = 44, drive = Array.from({ length: Math.round((ROUND_OUT - DRIVE.round.r - DRIVE.from) / 2) + 1 }, (_, i, all) => DRIVE.from + i * 2);
const deckAt = (d) => 0.03 + HUMP * 0.5 * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(d - over) / REACH)));   // the bridge's back, level again well before the round place

// ---- the roads along the river, on its far side from the hub: one up it to the rim road below the farms, one down it to the town ----
const rimR = 1536, rimAt = (t) => { const u = t < -116 ? t + 360 : t; return polar(t, rimR + 9 * mix(Math.sin(u * 0.13), Math.sin((u - 360) * 0.13), ss(158, 244, u))); }, rim = (a, b) => { const n = Math.max(2, Math.ceil(Math.abs(b - a) * D2R * rimR / 12)); return Array.from({ length: n + 1 }, (_, i) => rimAt(mix(a, b, i / n))); };
const TOWN = { at: polar(-95, 1100), heading: 85, w: 760, d: 460 };
const beside = even(water, 12, 0), bs = runs(beside), nearRound = beside.reduce((b, q, i) => (dist(q, ROUND) < dist(beside[b], ROUND) ? i : b), 0);
// the far side is the river's right as it runs; the distance wanders, so the two do not lie like rails
const bank = (i) => { const a = beside[Math.max(0, i - 4)], b = beside[Math.min(beside.length - 1, i + 4)], l = dist(a, b), o = 62 + 13 * Math.sin(bs[i] / 170); return [beside[i][0] - (b[1] - a[1]) / l * o * FAR, beside[i][1] + (b[0] - a[0]) / l * o * FAR]; };
const FAR = (() => { const i = nearRound, a = beside[i - 4], b = beside[i + 4]; return Math.sign(-(b[1] - a[1]) * (ROUND[0] - beside[i][0]) + (b[0] - a[0]) * (ROUND[1] - beside[i][1])); })();
const edge = (from) => { const l = dist(from, ROUND); return [mix(ROUND[0], from[0], DRIVE.round.r / l), mix(ROUND[1], from[1], DRIVE.round.r / l)]; };   // on the round place's lane, toward a point
function along(go, stop) { const q = []; for (let i = nearRound + go * 9; i > 4 && i < beside.length - 5 && q.length < 400; i += go) { const v = bank(i); if (stop(v)) break; q.push(v); } return q; }
const upBank = along(-1, (v) => Math.hypot(...v) > rimR - 90), downBank = along(1, (v) => Math.atan2(v[1], v[0]) / D2R > -122 && Math.atan2(v[1], v[0]) / D2R < -60);
const rimBy = (q) => rimAt(Math.atan2(q[1], q[0]) / D2R), first = (q) => edge(q[0]);
const TOWN_AT = { x: TOWN.at[0], z: TOWN.at[1], heading: TOWN.heading }, STREET = 0;   // the street runs through the middle, along the town's depth
const smoothRoad = (p, w) => even(curve(p, 10), 6, w);

// ---- the mountain road: in long legs up the side wall of the front mesa, over its middle terrace and round its corner on to the lookout ----
// its own frame: r metres out from the hub on the mesa's bearing, v across it. A leg [r, v, r, v, m, m]: from, to, and the road's height where it begins and where the
// next begins. Each was laid where the rock is nearest: the terrace carries some, the cliff over and under it is what has to be filled or cut
export const MESA = { bearing: -154.5, turn: 16.5, inTurn: 0.04, lookout: [1850, 20], top: 300, foot: 5.8 };
const mesa = (r, v) => { const a = MESA.bearing * D2R; return [r * Math.cos(a) - v * Math.sin(a), r * Math.sin(a) + v * Math.cos(a)]; };
const LEGS = [[1600, -350, 2480, -349, 6, 8], [2480, -316, 1662, -197, 8, 81], [1662, -164, 2462, -232, 81, 152], [2462, -199, 1742, -111, 152, 216], [1742, -78, 2275, -128, 216, 265], [2275, -95, 1885, 61, 265, 300]];
const [climb, climbY] = (() => {
  const q = [[...rimAt(MESA.bearing + Math.asin(LEGS[0][1] / rimR) / D2R), MESA.foot]], T = MESA.turn, last = LEGS.length - 1;
  LEGS.forEach(([r0, v0, r1, v1, y0, y1], k) => { const n = Math.round(Math.hypot(r1 - r0, v1 - v0) / 6), g = r1 > r0 ? 1 : -1, end = k < last ? y1 - MESA.inTurn * Math.PI * T : y1;
    for (let i = 0; i <= n; i++) { const t = i / n, r = mix(r0, r1, t); q.push([...mesa(r, mix(v0, v1, t) + Math.sin(Math.PI * t) * (3 * Math.sin(r / 71 + 0.6 * k) + 1.5 * Math.sin(r / 31 + k))), mix(y0, end, t)]); }   // a leg gives with the rock, never at a turn
    if (k < last) for (let i = 1; i < 14; i++) { const t = Math.PI * i / 14; q.push([...mesa(r1 + g * T * Math.sin(t), v1 + T - T * Math.cos(t)), mix(end, y1, i / 14)]); }
    else q.push([...mesa(r1 + g * 22, v1), y1]); });   // on to the lookout's ground
  const p = even(q, 4, 1), s = runs(p), u = runs(q), L = s[s.length - 1], M = u[u.length - 1]; let i = 0;
  const at = (d) => { const e = Math.min(L, Math.max(0, d)) * M / L; while (i > 0 && u[i] > e) i--; while (i < u.length - 2 && u[i + 1] < e) i++; return mix(q[i][2], q[i + 1][2], (e - u[i]) / (u[i + 1] - u[i])); };
  return [p, s.map((d) => { let sum = 0; for (let k = -5; k <= 5; k++) sum += at(d + 4 * k); return sum / 11; })]; })();   // no corner in the grade: the mean over 20 m each way

// ---- the flat ground. Each car park is cut for BAY and ROW: rows of bays with a lane between ----
export const FLATS = [
  { name: 'town', x: TOWN.at[0], z: TOWN.at[1], heading: TOWN.heading, w: TOWN.w, d: TOWN.d, y: 4, slope: [0, -0.018], blend: 40 },
  ...[['station west', 17, 1600], ['station town', -56, 1440], ['station east', 166, 1470]].map(([name, a, r]) => ({ name, ...(([x, z]) => ({ x, z }))(polar(a, r)), heading: a + (r > rimR ? 180 : 0), w: 110, d: 60, y: 4.6, blend: 20 })),
  { name: 'motel', ...(([x, z]) => ({ x, z }))(polar(118, 1464)), heading: 118, w: 150, d: 80, y: 3.7, blend: 24 },
  { name: 'drive-in', ...(([x, z]) => ({ x, z }))(polar(-143, 1410)), heading: 37, w: 180, d: 130, y: 3.8, blend: 30 },
  { name: 'lookout', ...(([x, z]) => ({ x, z }))(mesa(...MESA.lookout)), heading: MESA.bearing + 180, w: 148, d: 66, y: MESA.top, blend: 12 },
];

// two ways in to each flat by the rim road, straight from the road and a car's length on to the flat, so a car drives in at one and out at the other
const MOUTH = 9, ways = FLATS.filter((f) => f.name !== 'town' && f.name !== 'lookout').flatMap((f) => ['first', 'second'].map((which, k) => { const r = Math.hypot(f.x, f.z), a = Math.atan2(f.z, f.x) / D2R + (k ? 1 : -1) * (f.w / 2 - 14) / r / D2R, inner = r > rimR ? r - f.d / 2 + 7 : r + f.d / 2 - 7;
  return { name: `${f.name}, ${which} way in`, kind: 'paved', w: MOUTH, crosses: true, p: even([rimAt(a), polar(a, inner)], 8) }; }));
// the town: side streets a block apart (eight lots of 9.1 m and the street), and a lane behind the fronts on each side
const inTown = (name, from, to) => ({ name: `town, ${name}`, kind: 'paved', w: 7, crosses: true, p: even([toWorld(TOWN_AT, ...from), toWorld(TOWN_AT, ...to)], 8) }), BLOCK = 85, SIDE = [1.5, 0.5, -0.5, -1.5].map((k) => k * BLOCK), LANE = 48;
const streets = [...SIDE.map((z, i) => inTown(`side street ${i + 1}`, [-340, z], [340, z])), ...[-1, 1].map((k) => inTown(k < 0 ? 'west lane' : 'east lane', [k * LANE, SIDE[0]], [k * LANE, SIDE[3]]))];

// ---- the roads ----
const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));
const track = []; for (let r = 620; r <= PATH.r1; r += 12) { const a = pathAngle(r); track.push([r * Math.cos(a), r * Math.sin(a)]); }
const level = (p, y) => p.map(() => y);
export const DAM_ROAD = own('dam', [[77.5, 330], [77.5, 262]]);   // where the road reaches the power station's floor
export const ROADS = [
  { name: 'the drive', kind: 'paved', w: DRIVE.w, crosses: true, p: drive.map((d) => out(d)), y: drive.map(deckAt) },
  { name: 'round the fountain', kind: 'paved', w: DRIVE.circle.w, crosses: true, closed: true, p: circle(DRIVE.fountain.at, DRIVE.circle.r), y: level(circle(DRIVE.fountain.at, DRIVE.circle.r), 0.03) },
  { name: 'the round place', kind: 'paved', w: DRIVE.round.w, crosses: true, closed: true, p: circle(ROUND, DRIVE.round.r), y: level(circle(ROUND, DRIVE.round.r), 0.03) },
  { name: 'gate track', kind: 'dirt', w: 2 * PATH.half, crosses: true, p: smoothRoad([out(ROUND_OUT + DRIVE.round.r), out(ROUND_OUT + 60, 2), ...track], 2) },
  { name: 'up the river', kind: 'paved', w: 9, crosses: true, ditch: 'right', p: smoothRoad([first(upBank), ...upBank, rimBy(upBank[upBank.length - 1])], 6) },
  { name: 'down the river', kind: 'paved', w: 9, crosses: true, ditch: 'left', p: smoothRoad([first(downBank), ...downBank.slice(0, -7), polar(-117, 455), polar(-104, 650), polar(-98.5, 780), toWorld(TOWN_AT, STREET, TOWN.d / 2)], 6) },
  { name: 'the town\'s main street', kind: 'paved', w: 11, crosses: true, p: even(curve([toWorld(TOWN_AT, STREET, TOWN.d / 2), toWorld(TOWN_AT, STREET, 0), toWorld(TOWN_AT, STREET, -TOWN.d / 2), polar(-86.5, 1440), rimAt(-81)], 10), 8, 3) },
  { name: 'rim road', kind: 'paved', w: 9, closed: true, p: [...rim(-116, 244).slice(0, -1), rimAt(-116)] },
  { name: 'to the nuclear plant', kind: 'paved', w: 8, p: curve([rimAt(19), polar(21, 1850), polar(23.4, 2350), polar(23.6, 2850), ...own('nuclear', [[-30, 640]])]) },
  { name: 'to the solar farm', kind: 'dirt', w: 7, p: curve([rimAt(158), polar(159.5, 1900), polar(160.5, 2450), polar(162.5, 2850), ...own('solarfarm', [[0, 612]])]) },
  { name: 'the narrow way', kind: 'paved', w: 7, p: curve([rimAt(-60), polar(-57.5, 1850), [1290, -1800], ...own('cave', [[-150, 92], [40, 74]]), [2330, -2010], [2800, -1990], ...own('base', [[-120, 660]])]) },
  { name: 'to the dam', kind: 'paved', w: 7, p: curve([rimAt(DAM_AXIS - 0.4), ...own('farms', [[14, 300], [16, 0], [10, -300]]), ...DAM_ROAD]) },
  { name: 'to the dwellings', kind: 'dirt', w: 4.5, p: curve([rimAt(82), ...own('cliffs', [[52, 200], [112, 178], [140, 146], [112, 114], [50, 104], [-60, 84], [-124, 74], [-150, 48], [-124, 24], [-84, 12]])], 10) },
  { name: 'behind the stands', kind: 'dirt', w: 6, p: curve(own('grandstand', [[-300, 190], [-345, 60], [-340, -140], [-240, -272], [0, -292], [240, -272], [340, -140], [345, 60], [300, 190]])) },
  { name: 'the mountain road', kind: 'paved', w: 8.6, wall: true, p: climb, y: climbY },
  ...ways, ...streets,
  { name: 'the tower way', kind: 'paved', w: 11, ...((p) => ({ p, y: level(p, A.solartower.y + 0.15) }))(even(own('solartower', [[0, 134], [0, 1434]]), 10)) },   // from the solar tower's yard out to its gate, level with the plain, so over the river too
];
const road = (name) => ROADS.find((r) => r.name === name);

// ---- the bridges, found where a road crosses the water, as long as the water and its banks are wide there, more where they meet at a slant ----
export const BRIDGES = ROADS.flatMap((R) => { const len = runs(R.p); return crossings(R.p, water).map((c) => { const half = (RIVER.half[c.j] + 9) / Math.max(0.45, c.sin), L = len[len.length - 1];
  return { road: R.name, over: 'river', at: c.at, from: Math.max(0, R.name === 'the drive' ? c.s - REACH : c.s - half), to: Math.min(L, R.name === 'the drive' ? c.s + REACH : c.s + half), deck: R.y ? mix(R.y[c.i - 1], R.y[c.i], 0.5) : mix(RIVER.p[c.j - 1][1], RIVER.p[c.j][1], 0.5) + (c.t < 2700 ? 4.2 : 6.4) }; }); });

// ---- the ditches: beside a river road, each running a few hundred metres and then out to the water, so none has to fall further than the ground can give ----
export const DITCHES = ROADS.filter((R) => R.ditch).flatMap((R) => {
  const line = R.p.filter((_, i) => i % 2 === 0), s = runs(line), L = s[s.length - 1], n = Math.round(L / 420), side = R.ditch === 'left' ? 1 : -1, list = [];
  for (let k = 0; k < n; k++) { const a = L * k / n + 24, b = L * (k + 1) / n - 24, q = [];
    line.forEach((v, i) => { if (s[i] < a || s[i] > b || !i || i === line.length - 1) return; const u = line[i - 1], w = line[i + 1], l = dist(u, w), o = (R.w / 2 + 7.5) * side; q.push([v[0] - (w[1] - u[1]) / l * o, v[1] + (w[0] - u[0]) / l * o]); });
    if (q.length < 4) continue; if (R.name === 'up the river') q.reverse();   // it runs with the river
    const end = q[q.length - 1], j = water.reduce((m, v, i) => (dist(v, end) < dist(water[m], end) ? i : m), 0), aim = Math.min(water.length - 1, j + 1), goal = water[aim], g = dist(goal, end), stop = [mix(goal[0], end[0], RIVER.half[aim] / g), mix(goal[1], end[1], RIVER.half[aim] / g)];
    const p = even([...q, ...even([end, stop], 10).slice(1)], 10, 1), r = runs(p), foot = RIVER.p[aim][1] + 0.05, all = r[r.length - 1], runTo = r[p.reduce((m, v, i) => (dist(v, end) < dist(p[m], end) ? i : m), 0)], top = foot + 0.45 + 0.0022 * runTo;
    list.push({ road: R.name, w: 5, p: p.map((v, i) => [v[0], r[i] <= runTo ? top - 0.0022 * r[i] : mix(foot + 0.45, foot, (r[i] - runTo) / (all - runTo || 1)), v[1]]) }); }
  return list; });
