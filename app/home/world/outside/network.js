// app/home/world/outside/network.js: EVERY LINE LAID ON THE LAND, once: the roads, the river, the ditches, the flat ground and the bridges. The land is cut to
// it (tools/hub-land.cjs) and everything is drawn on it, so no second copy of a line may stand anywhere. Pure, like areas/plan.js, which it reads.
//
//   ROADS    [{ name, kind: 'paved' | 'dirt', w, p: [[x, z], ...], y?: [m, ...], wall?, ditch?, crosses? }]   p is written out dense, never to be curved again.
//            w: m from edge to edge of its tar. A road of the open country says roadWide(...) (widths.js), so that all of them are widened in one place
//            crosses: it may lie on the clear ground round the hub (areas/plan.js CLEAR_R): the ring, whose bends come inside it round a nose of rock, and a road that leaves the ring there
//            runsOn: another road goes on from its last point in the same line, so its ground does not run out there
//            onto: { name, w, p }, where the tar an area lays of its own goes on from this road's last point: its paint is made for both (roadside/onward.js)
//            bar: true, it ends at another kind of tar, with a white line right across it
//            kerbs: true, a kerb stands along both its edges: its tar goes in under it, and no sand lies on it. opens: [m, m], where it goes on into a narrower road, so far from there it is as wide as that
//            one, and over so much it widens (left out: at once, over 40). swept: [m, m], so far from its first and its last end a pavement runs beside it: no sand on it, no post by it
//            thins: [w, w], how wide it is at its first and its last end where it goes on there into a narrower track of earth (0: it does not); it eases into that (roadside/ring/ranks.js)
//            sand: how much of the sand its rank would have blow on to it does (left out: all of it, 1)
//            square: [first, last], true at an end where a bridge of its own carries it on (areas/rim_bridges/): no ground is made or cut past it
//            tilt: like lean, but no banking of its own: by an end that lies on another road the bed leans as that one climbs, or, level across, it would cover the other's tar on the low side
//            lean, bend, shoulder, gravel: on a road laid by roadline.js, which gives y too. shoulder is the paved strip inside the tar's edge, gravel the stones beyond it
//            wall: true, a road cut into rock of its own; another road's name, one that lies in that road's rock. cut, fall, open, flat, wider: on those alone, one for each point, what the rock is to be there (outside/mountain_line.js says each)
//            rough: true, no wall or rail runs beside it from end to end: broken rock comes down to the ditch, and guards the drop where it can; 'view', it does not there (roadside/rough.js)
//            fan, top, hold, turn: the same for a stack of legs, the west climb (outside/stack_line.js)
//            y: one height for each point, and the ground is made to meet it; without it the road takes the ground's own. closed: true, its last point is its first
//   RIVER    { p: [[x, level, z], ...], half: [m, ...], bed: [m, ...], valley: [m, ...] }   from the dam's foot to the gap in the south-east; the level falls at every
//            point. bed: depth under the level; valley: how far the ground comes down to it on each side
//   DITCHES  [{ road, p: [[x, y, z], ...], w }]                 y falls all the way to the river; w: across its top, wide enough for the land's grid to show
//   DRIVE    fountain.half: from the middle of the drive to the pool's edge, its wall included
//   FLATS    [{ name, x, z, heading, w, d, y, slope?, blend }]  heading a bearing, as an area's; w across it, d along it; y in the middle; slope [across, along]. beside: a road it has no way in from, but lies next to: cars roll on to it over the sand
//   BRIDGES  [{ road, over: 'river', at: [x, z], from, to, deck }]   from, to: metres along the road; deck: the driving surface there
//            own: only where the bridge is a place of its own (areas/plan.js BESIDE), so roadside/ builds none: how far its deck reaches each way from the middle, m
//   BAY, ROW a parking bay (its width and depth) and the lane between two rows, for the widest cars that come here
import { AREAS as A, polar, toWorld, toLocal, DAM_AXIS } from '../areas/plan.js';
import { PATH, pathAngle } from './land.js';
import { layRoad } from './roadline.js';
import { roadWide } from './widths.js';
import { HIDDEN } from './hidden_line.js';
import { LOOP, LOOP_ROAD, fast } from './loop_line.js';
import { RING, ringAt as rimAt } from './ring_line.js';
import { townRoads, roadNorth, SITE } from './town_line.js';
import { MESA, PARK, mountainLine } from './mountain_line.js';
import { onLine } from './mountain_on_line.js';
import { gooseneckRoads, GOOSE_FLATS } from './gooseneck_line.js';
import { storeFlats } from './stores_line.js';
import { ROCKFALL, rockfallAt, westLine } from './westrim_line.js';
import { EASTFALL, eastfallAt, eastLine } from './eastrim_line.js';
import { eastlinkLine } from './eastlink_line.js';
import { gateRoads } from './gates_line.js';
import { GATE as DRIFT_GATE } from './drift_line.js';
import { MEETS, CORNER_WAY, highLine, part, uTurn } from './high_line.js';
import { roads as spurRoads } from './spur_line.js';
import { roads as rimRoads } from './north_line.js';
import { roads as floorRoads } from './northeast_line.js';
import { roads as descentRoads } from './northfoot_line.js';
import { roads as armRoads } from './higharm_line.js';
import { roads as cornerRoads } from './corner_line.js';
import { roads as edgeRoads } from './eastedge_line.js';
import { roads as rimNorthRoads } from './rimnorth_line.js';
import { roads as rimSouthRoads } from './rimsouth_line.js';
import { roads as westRoads } from './westhigh_line.js';
import { roads as faceRoads } from './down_line.js';
import { roads as plantRoads } from './plantgap_line.js';
import { roads as solarRoads } from './solarback_line.js';
import { roads as shelfRoads } from './shelf_line.js';
import { roads as southRoads } from './southgap_line.js';
export { heapAt } from './high_line.js';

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
  const out = [], sp = runs(p), sq = runs(q), box = new Float64Array(4 * q.length);   // the box round each piece of q, worked out once: this is asked some million times as the file loads
  for (let j = 1; j < q.length; j++) box.set([Math.min(q[j - 1][0], q[j][0]), Math.max(q[j - 1][0], q[j][0]), Math.min(q[j - 1][1], q[j][1]), Math.max(q[j - 1][1], q[j][1])], 4 * j);
  for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]); for (let j = 1, o = 4; j < q.length; j++, o += 4) {
    if (x1 < box[o] || box[o + 1] < x0 || z1 < box[o + 2] || box[o + 3] < z0) continue; const c = q[j - 1], d = q[j];
    const r = [b[0] - a[0], b[1] - a[1]], e = [d[0] - c[0], d[1] - c[1]], k = r[0] * e[1] - r[1] * e[0]; if (!k) continue;
    const t = ((c[0] - a[0]) * e[1] - (c[1] - a[1]) * e[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k; if (t < 0 || t >= 1 || u < 0 || u >= 1) continue;
    out.push({ at: [a[0] + r[0] * t, a[1] + r[1] * t], i, j, s: mix(sp[i - 1], sp[i], t), t: mix(sq[j - 1], sq[j], u), sin: Math.abs(k) / Math.hypot(...r) / Math.hypot(...e) }); } }
  return out;
}

// ---- the river: out of the dam's foot, past the farms, round the hub's far side, outside the town, along the south wall and out by the south-east gap ----
const PAST = [[-1520, -1221], [-1660, -1214], [-1796, -1222], [-1955, -1262], [-2103, -1331], [-2370, -1525], [-2590, -1770], [-2755, -2055], [-2857, -2368], [-2891, -2696], [-2887, -2973], [-2950, -3130], [-3066, -3249], [-3180, -3296], [-3295, -3311], [-3410, -3340], [-3521, -3386]];   // between the solar tower's fence and the south loop's road, 78 m or more from the fence
const LINE = [[1213, 2065], [1116, 1893], [1064, 1824], [990, 1766], [912, 1672], [821, 1559], [725, 1440], [628, 1320], [538, 1200], [463, 1080], [405, 960], [355, 841], [299, 727], [234, 623], [163, 537], [96, 470], [36, 419], [-18, 378], [-67, 345], [-114, 319], [-158, 296], [-198, 272], [-234, 243], [-264, 208], [-287, 168], [-304, 124], [-313, 80], [-318, 34], [-317, -11], [-312, -56], [-303, -100], [-289, -143], [-270, -184], [-246, -223], [-215, -258], [-179, -287], [-137, -312], [-92, -338], [-42, -370], [13, -413], [71, -466], [127, -500], [185, -545], [218, -605], [222, -690], [212, -770], [238, -820], [295, -868], [362, -925], [424, -1000], [490, -1080], [529, -1193], [506, -1278], [438, -1343], [342, -1390], [230, -1420], [110, -1441], [-20, -1453], [-150, -1456], [-280, -1443], [-405, -1405], [-520, -1340], [-615, -1272], [-700, -1238], [-790, -1246], [-880, -1248], [-1000, -1217], [-1209, -1178], [-1370, -1186], ...curve(PAST, 80), [-3656, -3488], [-3749, -3640], [-3769, -3800], [-3835, -3929], [-3966, -4015], [-4120, -4078], [-4280, -4096], [-4440, -4143], [-4600, -4235], [-4759, -4380], [-4903, -4536], [-5000, -4643]];
export const OUTLET = { ...(([x, z]) => ({ x, z }))(toWorld(A.dam, 0, 245)), level: 21 };   // where the water leaves the power station's floor
const FALL = [[0, 21], [130, 18], [391, 14.2], [496, 12.3], [616, 9.4], [761, 6], [911, 1.9], [1071, 1.2], [1621, -0.2], [1861, -1.6], [2611, -2.2]], END = -8.5;   // m run, level: down the canyon with its floor, then slowly over the plain; and where it leaves the map
export const RIVER = (() => {
  // it wanders a little of its own on the open ground, less beside the mirrors, where a road runs by it, and never by the hub, the bridges or in the gap
  const base = even([[OUTLET.x, OUTLET.z], ...LINE], 20, 2), s = runs(base), all = s[s.length - 1], hubAt = s[base.reduce((b, q, i) => (Math.hypot(...q) < Math.hypot(...base[b]) ? i : b), 0)];
  const p = base.map((q, i) => { if (!i || i === base.length - 1) return q; const a = base[i - 1], b = base[i + 1], l = dist(a, b), d = Math.hypot(...q), far = ss(1750, 2100, d) * ss(-3000, -2600, q[1]) * ss(hubAt, hubAt + 400, s[i]) * 0.4, plain = ss(430, 640, d) * ss(1530, 1380, d), o = (17 * far + 13 * plain) * Math.sin(s[i] / 83) + (9 * far + 7 * plain) * Math.sin(s[i] / 37 + 1); return [q[0] - (b[1] - a[1]) / l * o, q[1] + (b[0] - a[0]) / l * o]; });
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
const rimR = 1536;   // m: about how far out the rim road runs; where it lies on any bearing is rimAt's to say (ring_line.js)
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
const INTO_TOWN = [[-70, 170], [-36, 110], [-12, 60], [-2, 25]];   // the river road's last places before the street, [m aside of the street's line, m before its end]: it swings over to that line and comes in along it
const smoothRoad = (p, w) => even(curve(p, 10), 6, w);

// ---- the mountain road: over the valley's floor, up a fall of rock at its head, back along the front mesa's wall, round its nose and over the mirrors to the flat top, and
// the way back round the top from the car park. Both lines are laid in outside/mountain_line.js; the first leaves the ring 350 m aside of the mesa's bearing ----
export { MESA };
export const MOUNTAIN = mountainLine(rimAt(MESA.bearing + Math.asin(-350 / rimR) / D2R), { curve, even, runs });
// and on from the valley's last bend: over the open floor, round the south corner of the plant's level ground, and down the canyon to the foot of the west climb, which goes on in the same line
const FAR_WEST = {
  corners: [[2628.3, 863.7], [2870, 760, 110], [2985, 585, 110], [3150, 440, 130], [3390, 455, 260], [3690, 590, 300], [3890, 700, 130], [4085, 705, 85], [4165, 500, 120], [4200, 385, 70], [4296.2, 346.5, 17], [4269.2, 318.4]],
  // a low bank over the ground all the way; it comes off the valley's tar at the height of that one's edge, and to the climb at the climb's
  heights: [[0, 4.65], [90, 4.7, 80], [180, 3.4, 80], [270, 3.6, 80], [360, 4.6, 80], [450, 6.7, 80], [540, 6.6, 80], [630, 6.5, 80], [720, 7.1, 80], [810, 6.9, 80], [900, 6.4, 80], [990, 5.8, 80], [1080, 6, 80], [1170, 6.4, 80], [1260, 5.6, 80], [1350, 5.4, 80], [1440, 6.4, 80], [1530, 6.8, 80], [1620, 6.5, 80], [1710, 6.4, 80], [1800, 6.9, 80], [1890, 6.7, 80], [1980, 5.8, 80], ['end', 7]],
};

// ---- the west climb: from the floor of the canyon's end in the far west, up a fall of rock that lies against its walls, to the bench over the lowest of their
// bands (outside/westrim_line.js, which heaps the fall too: ROCKFALL, rockfallAt). WESTRIM: that line whole ----
export { ROCKFALL, rockfallAt };
export const WESTRIM = westLine({ curve, even, runs });
// the east climb, the same way on a fall of its own against the mesa north of the solar farm (outside/eastrim_line.js: EASTFALL, eastfallAt). EASTRIM: that line whole
export { EASTFALL, eastfallAt };
export const EASTRIM = eastLine({ curve, even, runs });

// ---- the flat ground. Each car park is cut for BAY and ROW: rows of bays with a lane between ----
export const FLATS = [
  { name: 'town', x: TOWN.at[0], z: TOWN.at[1], heading: TOWN.heading, w: TOWN.w, d: TOWN.d, y: 4, slope: [0, -0.018], blend: 40 },
  ...[['station west', 17, 1600], ['station town', -56, 1440], ['station east', 166, 1470]].map(([name, a, r]) => ({ name, ...(([x, z]) => ({ x, z }))(polar(a, r)), heading: a + (r > rimR ? 180 : 0), w: 110, d: 60, y: 4.6, blend: 20 })),
  { name: 'motel', ...(([x, z]) => ({ x, z }))(polar(118, 1464)), heading: 118, w: 150, d: 80, y: 3.7, blend: 24 },
  { name: 'drive-in', ...(([x, z]) => ({ x, z }))(polar(-143, 1410)), heading: 37, w: 180, d: 130, y: 3.8, blend: 30 },
  { name: 'lookout', x: PARK.x + 11, z: PARK.z, heading: PARK.heading, w: 56, d: 26, y: PARK.y - 0.15, blend: 10 },   // the car park at the top's outer end, from the road's middle toward the drop
];

// two ways in to each flat by the rim road (but OPEN ones, whose yard comes to the road itself: hub/roads_yards.js), straight from the road and a car's length on to the flat, so a car drives in at one and out at the other
const MOUTH = 9, OPEN = ['station east', 'motel', 'station west', 'station town', 'drive-in'], ways = FLATS.filter((f) => f.name !== 'town' && f.name !== 'lookout' && !OPEN.includes(f.name)).flatMap((f) => ['first', 'second'].map((which, k) => { const r = Math.hypot(f.x, f.z), a = Math.atan2(f.z, f.x) / D2R + (k ? 1 : -1) * (f.w / 2 - 14) / r / D2R, inner = r > rimR ? r - f.d / 2 + 7 : r + f.d / 2 - 7;
  return { name: `${f.name}, ${which} way in`, kind: 'paved', w: MOUTH, crosses: true, p: even([rimAt(a), polar(a, inner)], 8) }; }));
// the town: side streets a block apart (eight lots of 9.1 m and the street), and a lane behind the fronts on each side
const inTown = (name, from, to) => ({ name: `town, ${name}`, kind: 'paved', w: 7, crosses: true, p: even([toWorld(TOWN_AT, ...from), toWorld(TOWN_AT, ...to)], 8) }), BLOCK = 85, SIDE = [1.5, 0.5, -0.5, -1.5].map((k) => k * BLOCK), LANE = 48;
const streets = [...SIDE.map((z, i) => inTown(`side street ${i + 1}`, [-340, z], [340, z])), ...[-1, 1].map((k) => inTown(k < 0 ? 'west lane' : 'east lane', [k * LANE, SIDE[0]], [k * LANE, SIDE[3]]))];

// the town at the top of the ring: its streets and the ground they stand on are town_line.js's (the flat comes in here, past the ways in, which every flat before it has two of)
FLATS.push(SITE, ...GOOSE_FLATS, { name: 'visitors', x: 1375, z: -1794, heading: -116.5, w: 90, d: 60, y: 5.05, blend: 12, beside: 'the narrow way' }); const topTown = townRoads({ rimAt, bank: upBank });

// ---- the west valley: from the ring's west side between the two mesas to the power plant. A driver's road: its corners and its heights are chosen by hand ----
const VALLEY = { w: roadWide(8), shoulder: 0.7, gravel: 1.2, dark: true };   // m: the tar, both its paved shoulders in it; how wide one is; the stones beyond the tar on each side. dark: it has no lamps; a number, none from so many metres on
const WEST = {
  // every bend is turned by a wall: the first two round the foot of the north mesa, then the south one's toe, the long one under the north cliff, and three from side to side of the canyon; then straight at a notch in the last ridge, and out on the plain
  corners: [rimAt(2.06), [1636, 58.9, 96], [1750, -50, 56], [2000, 163, 90], [2238, -116, 70], [2224, 226, 95], [2417, 377, 74], [2197, 567, 52], [2552, 842.5, 112], [2702, 884, 64], [2640.7, 1147.8]],
  // up on to the rubble at each wall, down over the floor between, and a crest in the notch
  heights: [[0, 4.05], [50, 4.2], [205, 9.4, 80], [330, 5.6, 80], [500, 10.4, 90], [620, 6.4, 60], [725, 11.6, 90], [860, 6, 70], [945, 8.6, 60], [1035, 4.4, 60], [1160, 11.2, 90], [1295, 4.4, 70], [1420, 9, 80], [1555, 4.6, 80], [1705, 6, 90], [1830, 4.5, 70], ['end', 4.9]],
};

// ---- the roads ----
const own = (name, pts) => pts.map(([x, z]) => toWorld(A[name], x, z));
// from the end of the narrow way on over the lake's bed to the airfield's gate (areas/base/ground.js draws it): out in the narrow way's own line and round into the gate's in one bend
const NARROW = curve([rimAt(-60), polar(-57.5, 1850), [1290, -1800], ...own('cave', [[-150, 92], [40, 74]]), [2330, -2010], [2800, -1990], ...own('base', [[-120, 660]])]);
export const BASE_ROAD = { name: 'the road into the airfield', kind: 'paved', w: roadWide(7), p: (() => { const n = NARROW.length, a = NARROW[n - 1], b = NARROW[n - 2], [c, d] = own('base', [[-120, 562], [-120, 542]]), l = dist(a, b), e = dist(c, d), D = dist(a, c), u = [0, 1].map((k) => (a[k] - b[k]) / l * D), v = [0, 1].map((k) => (d[k] - c[k]) / e * D);
  return Array.from({ length: 29 }, (_, i) => { const t = i / 28, q = t * t * (3 - 2 * t); return [0, 1].map((k) => a[k] + (c[k] - a[k]) * q + u[k] * t * (1 - t) ** 2 + v[k] * t * t * (t - 1)); }); })() };
const track = []; for (let r = 620; r <= PATH.r1; r += 12) { const a = pathAngle(r); track.push([r * Math.cos(a), r * Math.sin(a)]); }
const trackLine = smoothRoad([out(ROUND_OUT + DRIVE.round.r), out(ROUND_OUT + 60, 2), ...track], 2), NORTH = roadNorth({ rimAt, ring: RING.p, track: trackLine, thin: 2 * PATH.half, crossings });   // the old track; where the road north lies it is that road
const level = (p, y) => p.map(() => y);
export const DAM_ROAD = own('dam', [[77.5, 330], [77.5, 262]]);   // where the road reaches the power station's floor
const EASTLINK = eastlinkLine({ layRoad, from: rimAt(156.6), to: EASTRIM }), FARM_FORK = EASTLINK.p.reduce((b, q) => (dist(q, [-1790, 690]) < dist(b, [-1790, 690]) ? q : b));   // where the dirt road to the solar farm leaves the one to the east climb
const OVER = onLine(MOUNTAIN.up, { curve, even, runs });
// the heights of the east: the climbs, the rim, and the flat roads to them. Each file is handed the rows before its own, for a road that begins or ends on another's line
const LAST = ['the east rim', 'the north rim', 'up to the corner'], HIGH = [rimRoads, cornerRoads, spurRoads, floorRoads, descentRoads, armRoads, edgeRoads].reduce((rows, roads) => [...rows, ...roads({ curve, even, runs, highLine, part, uTurn, layRoad, MEETS, CORNER_WAY, EASTRIM, ROADS: rows })], [NORTH.road]).slice(1).sort((a, b) => LAST.indexOf(a.name) - LAST.indexOf(b.name));   // a road that others come on to is cut after them (tools/hub-land.cjs), so the ground where they meet is its bed; and the way up lies under both rims, so the rock they stand on gives way to it
export const ROADS = [
  { name: 'the drive', kind: 'paved', w: DRIVE.w, crosses: true, p: drive.map((d) => out(d)), y: drive.map(deckAt) },
  { name: 'round the fountain', kind: 'paved', w: DRIVE.circle.w, crosses: true, closed: true, p: circle(DRIVE.fountain.at, DRIVE.circle.r), y: level(circle(DRIVE.fountain.at, DRIVE.circle.r), 0.03) },
  { name: 'the round place', kind: 'paved', w: DRIVE.round.w, crosses: true, closed: true, p: circle(ROUND, DRIVE.round.r), y: level(circle(ROUND, DRIVE.round.r), 0.03) },
  { name: 'gate track', kind: 'dirt', w: 2 * PATH.half, crosses: true, p: NORTH.near }, NORTH.road, { name: 'gate track, past the ring', kind: 'dirt', w: 2 * PATH.half, p: NORTH.far },
  { name: 'up the river', kind: 'paved', w: roadWide(9), crosses: true, ditch: 'right', p: smoothRoad([first(upBank), ...upBank, rimBy(upBank[upBank.length - 1])], 6) },
  { name: 'down the river', kind: 'paved', w: roadWide(9), crosses: true, ditch: 'left', p: smoothRoad([first(downBank), ...downBank.slice(0, -7), polar(-117, 455), polar(-104, 650), ...INTO_TOWN.map(([x, z]) => toWorld(TOWN_AT, x, TOWN.d / 2 + z)), toWorld(TOWN_AT, STREET, TOWN.d / 2)], 6) },
  { name: 'the town\'s main street', kind: 'paved', w: 11, crosses: true, p: even(curve([toWorld(TOWN_AT, STREET, TOWN.d / 2), toWorld(TOWN_AT, STREET, 0), toWorld(TOWN_AT, STREET, -TOWN.d / 2), polar(-86.5, 1440), rimAt(-81)], 10), 8, 3) },
  { name: 'rim road', kind: 'paved', w: roadWide(9), crosses: true, shoulder: 1, gravel: 1.4, grid: 5, ...RING },   // (ring_line.js)
  { name: 'to the nuclear plant', kind: 'paved', w: roadWide(8), runsOn: true, p: curve([rimAt(19), polar(21, 1850), polar(23.4, 2350), polar(23.6, 2850), ...own('nuclear', [[-25, 651], [-28.8, 639.7], [-30, 628]])]) },   // it bends in to the gate's own line, and its last point is where the plant's tar begins (nuclear/layout.js APPROACH)
  { name: 'the west valley', kind: 'paved', ...VALLEY, ...layRoad(WEST) },
  { name: 'to the west climb', kind: 'paved', ...VALLEY, grid: 5, runsOn: true, ...layRoad(FAR_WEST) },
  ...HIDDEN,   // the side canyon in the south-west: its lines are in hidden_line.js
  { name: 'to the solar farm', kind: 'dirt', w: 7, p: curve([FARM_FORK, [-1828, 680], [-1882, 679], [-1975, 680], [-2067, 707], [-2159, 735], [-2252, 754], [-2367, 799], [-2483, 823], [-2621, 825], [-2760, 832], [-2875, 810], [-2968, 752], ...own('solarfarm', [[0, 612]])]) },
  { name: 'the narrow way', kind: 'paved', w: roadWide(7), p: NARROW, onto: BASE_ROAD },
  { name: 'to the dam', kind: 'paved', w: roadWide(7), crosses: true, runsOn: true, bar: true, p: curve([rimAt(DAM_AXIS - 0.4), ...own('farms', [[14, 300], [16, 0], [10, -300]]), ...DAM_ROAD]) },
  { name: 'to the dwellings', kind: 'dirt', w: 4.5, p: curve([rimAt(82), ...own('cliffs', [[52, 200], [112, 178], [140, 146], [112, 114], [50, 104], [-60, 84], [-124, 74], [-150, 48], [-124, 24], [-84, 12]])], 10) },
  { name: 'behind the stands', kind: 'dirt', w: 6, p: curve(own('grandstand', [[-300, 190], [-345, 60], [-340, -140], [-240, -272], [0, -292], [240, -272], [340, -140], [345, 60], [300, 190]])) },
  { name: 'the mountain road', kind: 'paved', w: roadWide(8.6), shoulder: 0.7, gravel: 1.2, wall: true, ...MOUNTAIN.up }, { name: 'lookout, the way back', kind: 'paved', w: roadWide(8.6), shoulder: 0.7, gravel: 1.2, wall: 'the mountain road', ...MOUNTAIN.back },
  { name: 'over the river', kind: 'paved', w: roadWide(8), shoulder: 0.4, gravel: 0.5, wall: 'the mountain road', dark: true, rough: 'view', ...OVER },   // the mountain road goes on, to the east rim (mountain_on_line.js)
  { name: 'the south loop', kind: 'paved', ...LOOP_ROAD, ...fast(layRoad(LOOP)) },   // (loop_line.js)
  { name: 'the west climb', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, p: WESTRIM.p, y: WESTRIM.y, fan: WESTRIM.fan, top: WESTRIM.top, hold: WESTRIM.hold, turn: WESTRIM.turn },
  { name: 'to the east climb', kind: 'paved', ...VALLEY, grid: 5, runsOn: true, ...EASTLINK },   // (eastlink_line.js)
  { name: 'the east climb', kind: 'paved', w: roadWide(8.6), wall: true, dark: true, rough: true, p: EASTRIM.p, y: EASTRIM.y, fan: EASTRIM.fan, top: EASTRIM.top, hold: EASTRIM.hold, turn: EASTRIM.turn },
  ...HIGH,   // (spur_line.js, north_line.js, northeast_line.js, northfoot_line.js, higharm_line.js, corner_line.js, eastedge_line.js)
  ...westRoads({ curve, even, runs, highLine, WESTRIM, GOOSE: gooseneckRoads()[0] }),   // (westhigh_line.js)
  ...faceRoads({ curve, even, runs, highLine, MEETS }),   // the south face, and the way to it off the south loop (down_line.js)
  ...ways, ...streets, ...topTown, ...gooseneckRoads(),
  ...gateRoads(),   // the three ways into the race circuit, off the south loop (gates_line.js)
  DRIFT_GATE,   // off the road to the east climb to the drift track (drift_line.js)
  { name: 'the tower way', kind: 'paved', w: 11, crosses: true, square: [true, false], swept: [16, 0], ...((p) => ({ p, y: p.map((q) => { const e = p[p.length - 1]; return mix(0.6, A.solartower.y + 0.15, ss(5, 50, Math.hypot(q[0] - e[0], q[1] - e[1]))); }) }))(even([...own('solartower', [[0, 134]]), rimAt(-116)], 10)) },   // from the solar tower's yard out through its gate, level with the plain, then up to the ring's edge, 0.6 there
];
// the canyons' floors behind the power plant and the solar farm and in the south gap, and the climb from one of them to the east rim: each file is handed the rows before its own (floor_line.js)
for (const roads of [plantRoads, solarRoads, shelfRoads, southRoads, rimNorthRoads, rimSouthRoads]) ROADS.push(...roads({ curve, even, runs, highLine, part, uTurn, layRoad, MEETS, ROADS }));
const road = (name) => ROADS.find((r) => r.name === name);

// ---- the bridges, found where a road crosses the water, as long as the water and its banks are wide there, more where they meet at a slant ----
const OWN = { 'the south loop': 39.6 };   // areas/loop_bridge: half its span and the 3.6 m its deck runs on over each abutment
export const BRIDGES = ROADS.flatMap((R) => { const len = runs(R.p); return crossings(R.p, water).map((c) => { const half = (RIVER.half[c.j] + 9) / Math.max(0.45, c.sin), L = len[len.length - 1];
  return { road: R.name, over: 'river', at: c.at, from: Math.max(0, R.name === 'the drive' ? c.s - REACH : c.s - half), to: Math.min(L, R.name === 'the drive' ? c.s + REACH : c.s + half), deck: R.y ? mix(R.y[c.i - 1], R.y[c.i], 0.5) : mix(RIVER.p[c.j - 1][1], RIVER.p[c.j][1], 0.5) + (c.t < 2700 ? 4.2 : 6.4), ...(OWN[R.name] && { own: OWN[R.name] }) }; }); });

// the four green stores' ground lies beside roads, which are laid by now
FLATS.push(...storeFlats(ROADS, runs));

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
