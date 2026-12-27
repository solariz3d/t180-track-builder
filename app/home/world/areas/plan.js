// app/home/world/areas/plan.js: THE PLAN OF THE MAP: where each area stands, which way it faces, how much ground it has and why it is there. Plain data and
// a few sums, and no import but the rows of the town at the top and of the gooseneck's stops, and one stand's pad: node reads it for the checks, tools/hub-land.cjs cuts the ground to it, areas/index.js places each area by it.
// Change a place, a pad, an opening or a basin here, then run `node tools/hub-land.cjs`: the ground follows.
//
// THE FRAME. Metres, the hub at 0, y up. The compass (themes/daylight.js): south -z, west +x, north +z, east -x. A bearing is degrees from +x toward +z, so
// north is 90 and south is -90. The winter sun stands at -90 at noon and near -47, low, at three; it never stands in the north.
// AN AREA'S OWN FRAME, which its builder works in: the origin is the place (x, y, z), +z is the way the area faces (`heading`, a bearing), +x is to the
// LEFT of someone standing in the area and looking out the way it faces (to the right, seen from in front). toWorld and toLocal turn one into the other.
//
//   y          the level its group stands on
//   footprint  { w, d, cx, cz } a rectangle in its own frame (its middle at cx, cz), or { r } a circle. Everything it builds stands inside
//   pads       [{ x, z, w, d | r, y, blend, cut }] level ground, own frame, y in the WORLD's metres. blend: how far the ground takes to meet the land round it;
//              cut: the land beside it is rock, cut back to a clean face
//   basins     [{ x, z, w, d, depth }] a pool dug in a pad, with sloped sides: the area brings the water
//   opening    { w, h, depth, arch } a mouth in the rock at z = 0: the land's own face is left out there, land.js gives the arch, and a plain rock room
//              stands behind it (floor, back, roof) until the area builds its own
//   arch       { r, zc } the dam's upstream face, a circle about (0, zc): the lake stops there
//   shaft      { x, z, r, top } a hole in the rock over the opening, open to the sky
//   sees, seenFrom, why, water, power, road   in words, for the builder
import { PLACE as TOP_TOWN } from '../outside/town_line.js';
import { PARK } from '../outside/mountain_line.js';
import { GOOSE_PLACES } from '../outside/gooseneck_line.js';
import { PAD as VIEW_PAD } from './circuit_view/layout.js';
import { STAND as RIM_BRIDGES, PLACES as RIM_PLACES } from './rim_bridges/way.js';
const D2R = Math.PI / 180;
export const polar = (deg, d) => [d * Math.cos(deg * D2R), d * Math.sin(deg * D2R)];
const at = (deg, d) => { const [x, z] = polar(deg, d); return { bearing: deg, dist: d, x, z }; };

export const MAP_R = 6200, CLEAR_R = 1500;   // m: the land's edge; the ground kept clear round the hub
// what may cross the clear ground, and nothing else: see links.js (`crosses`)
export const DAM_AXIS = 60;                  // deg: the side canyon runs straight out from the hub on this bearing, so the dam stands at the end of the view

export const AREAS = {
  solartower: {
    ...at(-116, 3000), heading: 64, y: -0.3, footprint: { r: 1453 }, pads: [{ x: 0, z: 0, r: 1453, y: -0.3, blend: 230 }],
    neighbours: ['solarfarm'], swap: 1500,
    why: 'South of the hub on the widest floor: nothing stands between ten thousand mirrors and the winter sun, and the low sun falls behind the tower.',
    sees: 'the hub, the spire and the broad butte', seenFrom: 'the hub, the spire, every rim: the tallest thing on the map', road: 'the rim road to its gate at own x 0, z 1453', power: 'its line meets the farm\'s and the nuclear plant\'s at the substation',
  },
  solarfarm: {
    ...at(168, 3750), heading: -12, y: 12, footprint: { w: 1640, d: 1240, cx: 0, cz: 0 }, pads: [{ x: 0, z: 0, w: 1600, d: 1200, y: 12, blend: 160 }],
    neighbours: ['solartower'], swap: 1300,
    why: 'East, on a wide shelf twelve metres up with no wall near its south side, so no row loses its winter sun. Its cable runs one canyon over to the tower\'s switchyard.',
    sees: 'the hub through its gap', seenFrom: 'the hub through the east gap: a dark sheet that turns through the day', road: 'the east gap', power: 'to the tower\'s switchyard',
  },
  nuclear: {
    ...at(22, 3750), heading: -158, y: 7, footprint: { w: 1500, d: 1300, cx: 0, cz: 0 }, pads: [{ x: 0, z: 0, w: 1460, d: 1260, y: 7, blend: 170 }],
    basins: [{ x: -390, z: 400, w: 520, d: 300, depth: 4 }, { x: 330, z: 430, w: 400, d: 240, depth: 4 }],
    neighbours: ['dam'], swap: 1300,
    why: 'West, on its own floor beside the lake\'s arm: a pipe through the rock fills its reservoirs. The reservoirs lie in front, so the halls stand double from the gap.',
    sees: 'the hub through the west gap', seenFrom: 'the hub through the west gap', water: 'the lake\'s south arm, by pipe', road: 'the west gap', power: 'its line runs out of the gap to the substation',
  },
  base: {
    ...at(-30, 4400), heading: 150, y: -12, footprint: { w: 2800, d: 1330, cx: 0, cz: 20 },
    pads: [{ x: 0, z: 90, w: 2760, d: 1140, y: -12, blend: 90 }, { x: 60, z: -540, w: 760, d: 170, y: -12, blend: 5, cut: true }],
    neighbours: ['cave'], swap: 1500,
    why: 'South-west and apart: a dry lake long enough for a runway, sunk below the canyon, reached only by the narrow way behind the broad butte. The hub cannot see it. Its hangars go into the rock cut at the back.',
    sees: 'only its own walls', seenFrom: 'the rims and the air', road: 'the narrow way, past the cave',
  },
  cave: {
    x: 1790, z: -2078, bearing: Math.atan2(-2078, 1790) / D2R, dist: Math.hypot(1790, 2078), heading: 80, y: 5, footprint: { w: 250, d: 250, cx: 0, cz: -75 },
    pads: [{ x: 0, z: 22, w: 200, d: 56, y: 5, blend: 40 }],
    opening: { w: 96, h: 40, depth: 170, arch: 0.55 }, shaft: { x: -14, z: -112, r: 15, top: 74 }, shelf: { w: 330, d: 270, top: 74 },
    neighbours: ['base'], swap: 700,
    why: 'In the shaded wall of the narrow way: the mouth faces north, so the one beam of sun comes down the hole the craft made in the roof. The base keeps watch on the only road to it.',
    sees: 'the narrow way', seenFrom: 'the road to the base', road: 'the narrow way',
  },
  dam: {
    ...at(DAM_AXIS, 2750), heading: DAM_AXIS - 180, y: 22, footprint: { w: 513, d: 470, cx: 0, cz: 10 },
    // canyon: how wide it stands rock to rock where the dam meets it, at the foot and at the crest, from z0 to z1. The pad ends at its foot, so its blend is short
    pads: [{ x: 0, z: 125, w: 240, d: 290, y: 22, blend: 3 }], arch: { r: 320, zc: 228 }, canyon: { foot: 240, crest: 485, z0: -110, z1: 70 }, basins: [{ x: 0, z: 140, w: 140, d: 210, depth: 6 }], crest: 307, lake: 297,
    neighbours: ['farms', 'nuclear'], swap: 1000,
    why: 'Where a side canyon narrows, with a long lake behind. The canyon runs straight at the hub, so the wall, lit from the south all day, closes the view over the farms.',
    sees: 'the farms, the hub', seenFrom: 'the hub, the farms, the west half of the clear ground', water: 'the lake (LAKE); the aqueduct leaves from its foot', road: 'up through the farms',
  },
  farms: {
    ...at(DAM_AXIS, 1990), heading: DAM_AXIS - 180, y: 13, footprint: { w: 780, d: 620, cx: 0, cz: 0 },
    pads: [{ x: -34, z: 262, w: 60, d: 44, y: 7.4, blend: 26 }], terraces: { from: 62, to: 385, steps: 11, rise: 4.6 },
    neighbours: ['dam', 'cliffs'], swap: 900,
    why: 'On both sides of the canyon\'s mouth, below the dam: water comes down by itself, the steps face the sun, and the green stops where the channels stop.',
    sees: 'the hub, the dam', seenFrom: 'the hub: green steps either side of the dam', water: 'the aqueduct', road: 'the road up the middle to the dam',
  },
  cliffs: {
    ...at(85.5, 1772), heading: -94.5, y: 34, footprint: { w: 360, d: 170, cx: 0, cz: 15 },
    pads: [{ x: 0, z: 9, w: 214, d: 20, y: 34, blend: 26 }],
    opening: { w: 200, h: 44, depth: 46, arch: 0.42 }, shelf: { w: 420, d: 150, top: 150 },
    neighbours: ['farms', 'grandstand'], swap: 700,
    why: 'A long alcove in a south wall, a short walk from the farms: the rock over it shades it from the high summer sun and lets the low winter sun to the back.',
    sees: 'the hub and all the clear ground', seenFrom: 'the hub, right of the gate\'s road', water: 'a channel from the farms', road: 'a track up the rubble from the rim road',
  },
  grandstand: {
    ...at(105, 3600), heading: -75, y: 3, footprint: { w: 2620, d: 1220, cx: 0, cz: 290 },
    pads: [{ x: 0, z: 520, w: 2540, d: 700, y: 3, blend: 90 }], butte: { w: 520, d: 330, top: 101 }, rake: { w: 350, z0: 132, z1: 6, y0: 14, y1: 78 },
    neighbours: ['cliffs'], swap: 1300,
    why: 'At the end of the road that leaves the hub\'s gate: a butte with its rows cut in the sunlit side, over the longest level floor on the map, looking back down the road at the hub.',
    sees: 'the long floor, and the hub through the north gap', seenFrom: 'the gate, straight down the road', road: 'the track from the gate',
  },
};
for (const [name, p] of Object.entries(AREAS)) p.name = name;
// what the areas' loader brings in beside the nine: no ground of its own is cut, so it stands at the hub's 0 in the world's metres (heading 90: not turned)
export const BESIDE = {
  ...(RIM_BRIDGES ? RIM_PLACES : {}),   // the two bridges of the rim road, once the rock has their seats
  lines: { name: 'lines', x: 0, y: 0, z: 0, heading: 90, footprint: { r: MAP_R }, why: 'The power lines of the whole map, the substation and the hub\'s vents: they run past every area, so they belong to none.' },
  hidden: { name: 'hidden', x: 2000, y: 0, z: -950, heading: 90, footprint: { r: 760 }, swap: 1500, why: 'A side canyon off the ring that no sign names: lots staked out by its first stretch, and one thing to find at the end of each of its three arms. Its roads are outside/hidden_line.js.' }, [TOP_TOWN.name]: TOP_TOWN, [PARK.name]: PARK, ...Object.fromEntries(GOOSE_PLACES.map((p) => [p.name, p])),
  // the garden of old panels, on the open floor between the farm's dirt road and the road to the east climb. No ground is cut for it (garden/index.js)
  garden: { name: 'garden', x: -2320, y: 4, z: 888, heading: 90, footprint: { r: 56 }, swap: 380, why: 'Where the solar farm\'s worn out panels went, and what somebody grew under them: beds in their shade, a wind pump for the water, bees, and a workshop that still finds a use for each.' },
  // the mine by the road north (areas/mine/index.js AT has where each thing stands): its middle is only the middle of its line. No ground is cut for it
  mine: { name: 'mine', x: -314, y: 4.8, z: 1930, heading: 90, footprint: { r: 212 }, swap: 560, why: 'Why the town is there: a frame over a shaft on the canyon\'s east slope, and a narrow line down over a dry wash to a dock by the road north, with the last train still on it.' },
  // the race circuit's own tar, its paint and its kerbs, all the way round: made in the world's metres from outside/circuit_line.js. Its middle is only what its distance is told from
  circuit: { name: 'circuit', x: 0, y: 0, z: 0, heading: 90, footprint: { r: 40 }, why: 'The race circuit in the southern basin, 12.4 km: a slow part on a low hill, a climb into the rock, a dive under its own bridge and the run home.' },
  circuit_pits: { name: 'circuit_pits', x: -1950, y: 5, z: -5940, heading: -97.47, footprint: { w: 1150, d: 500, cx: -20, cz: 32 }, swap: 1100, why: 'The race circuit\'s pits, main stand and paddock, at its start line in the southern basin: own +x is the way the cars race along the straight, own +z the pit side, inside the lap. The land is cut level for it (circuit_pits/layout.js PAD).' },
  // the south loop's crossing of the river, as outside/network.js has it (BRIDGES; it reads this file, so the numbers are written out): the middle of the crossing, the tar's height there, and the way the road runs.
  // span: the ground comes up to the tar 27.2 m to each side of the middle, and the arch springs from behind that, twelve panels of 6 m. drop: down past the lowest ground under the deck
  loop_bridge: {
    name: 'loop_bridge', x: -3379.12, y: 5.6, z: -3332.3, heading: 59.916, footprint: { w: 31, d: 94, cx: 0, cz: 0 }, swap: 700, span: 72, rise: 15, drop: 16.1,
    why: 'Where the south loop crosses the small river, in the middle of a long straight: the one built thing on that road, so its arch is seen from far off on both sides.',
  },
  // where the race circuit crosses itself (tools/land/circuit_land.cjs LAP has both heights): the middle of the crossing on the upper tar, the way the lap runs there, and how the road falls along it
  circuit_bridge: {
    name: 'circuit_bridge', x: -2484.9, y: 64.596, z: -6622, heading: 5.08, footprint: { w: 21, d: 104, cx: 0, cz: 0 }, swap: 900, grade: -0.00446,
    why: 'The circuit runs along the lip of the shelf and over its own way down: a steel arch 27 m above the cutting, seen from the floor, from the dive and from the deck.',
  },
  // where the race circuit comes back in under the arch it went out over (areas/circuit_needle/shape.js finds the place on the lap, and will not build where the two disagree): the crossing, on the lower tar
  circuit_needle: {
    name: 'circuit_needle', x: -1420, y: 27.93, z: -6526, heading: 90, footprint: { w: 34, d: 74, cx: 0, cz: 0 }, swap: 800,
    why: 'The circuit goes out over a natural arch of the canyon\'s rock to a tower that stands free before the cliff, winds down round it and comes back in under the arch, 34 m below. The tower is lit from the ledge by night.',
  },
  // the stand that looks at the tower the race circuit winds down round (its middle is at -1480, -6480): the front row's middle, the floor's height, and the way the seats look. circuit_view/layout.js has the rest
  circuit_view: {
    name: 'circuit_view', x: -1650, y: 56, z: -6559, heading: 26, footprint: { w: 170, d: 130, cx: -50, cz: 30 }, swap: 420, pads: [VIEW_PAD],
    why: 'On the western shoulder of the shelf, where the rock falls away toward the tower: from here one sees a car over the arch, half of its way round, and out under the arch again. No road is crossed to reach it.',
    sees: 'the tower, the arch from its side, the pits across the basin', seenFrom: 'the road round the tower, the main stand', road: 'stairs up from the canyon floor (circuit_view/layout.js WAY)',
  },
  // the drift track's own tar, made about this middle from outside/drift_line.js; no ground is cut for it here (tools/land/drift.cjs)
  // the sweep of the drift track that runs in the foot of the cliff, and the rock in its skid circle: about the sweep's own middle (outside/drift_line.js HALL)
  drift_hall: { name: 'drift_hall', x: -4225.33, y: 0, z: 1846.67, heading: 90, footprint: { r: 172 }, swap: 620, why: 'The drift track\'s Hall and Spire: the big sweep under the sheer east wall, in one long hall cut in the rock and open to the bowl by arches, lit from inside by night; and a needle of rock 57 m high in the skid circle.' },
  drift: { name: 'drift', x: -3860, y: 0, z: 1840, heading: 90, footprint: { r: 480 }, why: 'The drift track in the bowl of cliffs north of the solar farm: 3.2 km over hills of earth, four ways off it, and a skid circle.' },
  // its paddock, on the level place the land is cut to (outside/drift_line.js LEVEL.paddock); own +x and +z are the map's
  drift_paddock: { name: 'drift_paddock', x: -3452, y: 8.4, z: 1692, heading: 90, footprint: { w: 60, d: 28, cx: 0, cz: 0 }, swap: 420, why: 'Where one arrives at the drift track, at the foot of the east climb\'s rock: six garages with a clubhouse over them, a timing tower, a tyre shop and a shaded car park, between the way in and the last bend of the lap.' },
  // the two between the places: what is left of a race nobody remembers, in the mouth of the gap by the road to the west climb; and the drive-in cinema on the flat of that name (outside/network.js FLATS)
  old_race: { name: 'old_race', x: 3165, y: 4.1, z: 345, heading: 90, footprint: { r: 74 }, swap: 480, pads: [], why: 'A banked bend of old concrete, half under the sand, with a leaning arch before it: seen from the road to the west climb where it swings by the gap.' },
  cinema: { name: 'cinema', x: -1126.08, y: 3.8, z: -848.56, heading: 37, footprint: { w: 180, d: 130, cx: 0, cz: 0 }, swap: 480, pads: [], why: 'A drive-in cinema where the south loop meets the rim road: its lit screen stands before whoever comes up the loop by night, and the hub sees the painting on its back.' },
  // the open sand between all of them: one small thing each, far apart, and nothing else near it (open_sand/index.js). +z looks at the road
  sand_sofa: { name: 'sand_sofa', x: -1535, y: 5.09, z: 261, heading: -6, footprint: { r: 26 }, swap: 240, pads: [], why: 'A sofa beside the rim road, facing the winter sunset with the hub before it. Its lamp burns at night.' },
  sand_letterbox: { name: 'sand_letterbox', x: 2112, y: 7.41, z: 959, heading: -61, footprint: { r: 42 }, swap: 240, pads: [], why: 'A letter box by the road to the nuclear plant, full; behind it, far out, three steps with no house.' },
  sand_tree: { name: 'sand_tree', x: -588, y: 4.77, z: -5085, heading: -167, footprint: { r: 24 }, swap: 240, pads: [], why: 'A dead tree on a straight of the south loop, hung with shoes.' },
  sand_fence: { name: 'sand_fence', x: -4251, y: 4.9, z: -4256, heading: 108, footprint: { r: 90 }, swap: 320, pads: [], why: 'A long fence on the south loop that keeps nothing from nothing, its gate open.' },
  ears: { name: 'ears', x: -4066, y: 5, z: -160, heading: -95, footprint: { r: 96 }, swap: 460, pads: [], why: 'Three old ears of concrete in the mouth of the long canyon, made to hear along the ground: a great round one dead ahead of who drives north, a long wall, and one that fell. The two chairs of `listening` were carried up from its hut.' },
  listening: { name: 'listening', x: -4212.7, y: 87.45, z: -752.05, heading: 50, footprint: { r: 6 }, swap: 160, pads: [], why: 'Two chairs, a tape recorder and a microphone on a small deck behind the rail of the shelf road\'s upper hairpin, looking out over the canyon.' },
  sand_phone: { name: 'sand_phone', x: 945, y: 7.08, z: -6154, heading: 74, footprint: { r: 36 }, swap: 240, pads: [], why: 'A telephone box by the gooseneck road, lit at night, its line down.' },
  // two pieces of the narrow way, both on its north side: past the cave, and where it opens toward the airfield. Own +z looks at the road, own +x back toward the hub
  dishes: { name: 'dishes', x: 2160, y: 7.33, z: -1935, heading: -90, footprint: { w: 252, d: 124, cx: 0, cz: 14 }, swap: 420, why: 'Nine white dishes turned one way on the shelf past the cave, and the camp of those who listen with them. Beyond VISITORS and to its side, so that they stand in no view of it.' },
  old_planes: { name: 'old_planes', x: 2740, y: 4.57, z: -1930, heading: -90, footprint: { w: 224, d: 96, cx: 0, cz: 14 }, swap: 420, why: 'What once flew from the airfield, parked in rows where the narrow way opens toward it; one of them is lived in.' },
  // on the river under the mountain road, 90 m from the south loop: the middle of the river, y its water's level there (outside/network.js RIVER); +z is the loop's bank. No ground is cut for it
  cable_ferry: { name: 'cable_ferry', x: -2207, y: -5.3, z: -1397.5, heading: 127.7, footprint: { r: 82 }, swap: 520, why: 'A flat boat on a wire, stopped in the middle of the river with a car aboard, where the south loop runs nearest the water under the mountain road.' },
  // the gate on the north-east road, which runs through it along own x = 0: the floor of the gap. No ground is cut for it: the arch's ends go into the walls as they stand
  north_arch: { name: 'north_arch', x: -3350, y: 5, z: 3395, heading: -11.6, footprint: { r: 82 }, swap: 480, why: 'A natural arch across the gap, at the end of a long view: the gate the north-east road runs under.' },
  // beside the round of tar the north-east road ends on (outside/northeast_line.js), on the flat to its north: the pool's middle; +z looks at the round. No ground is cut for it: the water stands in a bank of its own
  north_pool: { name: 'north_pool', x: -3935, y: 5.8, z: 3440, heading: -135, footprint: { r: 44 }, swap: 480, why: 'What the north-east road ends at: a pool with palms and a camp by its last round of tar, so that who drives out to it has somewhere to stop.' },
  // the breaker's yard, off the straight before the hairpin at the drift track: clear of that bend's view and of every run-off. No ground is cut for it (breakers/index.js)
  breakers: { name: 'breakers', x: -3215, y: 4.07, z: 1676, heading: -75, footprint: { r: 58 }, swap: 420, pads: [], why: 'Where the drift track\'s cars come from and where they end: shells in stacks, a crane with one more on its magnet, tyres down the wash, and a fence of doors.' },
  // the stakes that go straight at the tower of rock the road to the south face bends round (outside/down_line.js CORNERS): own x = 0 is their one line, in the road's own direction as it begins
  // to bend, through the tower's middle. The origin is the tripod at the rock's foot; the two rows are first_line/index.js ROWS, and between them stands the tower. No ground is cut for it
  // the hub's two kin by the river roads (areas/round): the origin is the middle of each one's pool, and it looks at the road
  round_terraces: { name: 'round_terraces', x: -440, y: 1.35, z: -75, heading: -4, footprint: { r: 52, cx: 0, cz: -14 }, swap: 420, pads: [], why: 'A crescent of planted terraces round a pool, of the hub\'s own concrete, beside the road down the river: seen from it, and nobody goes in.' },
  round_vaults: { name: 'round_vaults', x: -20, y: 2.4, z: 585, heading: -40, footprint: { r: 40, cx: 0, cz: -9 }, swap: 420, pads: [], why: 'Three open vaults of concrete behind a pool, beside the road up the river: shade, water and the sun\'s power, and nobody there.' },
  first_line: { name: 'first_line', x: -4383.68, y: 4.6, z: -3728.72, heading: 33.84, footprint: { w: 8, d: 526, cx: 0, cz: -16 }, swap: 420, pads: [], why: 'Old survey stakes that go straight on where the road bends, up to the foot of a cliff, and come out again behind it.' },
  // the empty floor inside the south loop, 330 m off it: the bowl's middle; own +x and +z are the map's (heading 90). No ground is cut for it: the bowl and its bank are heaped on the land (pendulum/sums.js)
  pendulum: { name: 'pendulum', x: -4420, y: 6, z: -4980, heading: 90, footprint: { r: 70 }, swap: 700, pads: [], why: 'A pendulum on an 86 m line under a tripod taller than the hub: it draws in the sand which way the earth has turned. Seen from up on the south face and from the road round the tower.' },
  protos: { name: 'protos', x: 0, y: 0, z: 0, heading: 90, footprint: { r: 135 }, why: 'The small round place behind the hub, over a bridge, for the cars from before. It lies on the hub\'s own line, which turns with the number of cars, so its place is the hub\'s and protos/plan.js has the rest' },
  // the hollow under the south face, 166 m below the road's bend: the well's middle; own +x and +z are the map's (heading 90). Its cut is well/sums.js cut()
  well: { name: 'well', x: -5672, y: 7, z: -3965, heading: 90, footprint: { r: 79 }, swap: 900, pads: [], why: 'A round well in the sand, and on its floor the whole desert at a hundredth of its size, made of its own ground' },
};
export const NAMES = ['solartower', 'solarfarm', 'nuclear', 'base', 'cave', 'dam', 'cliffs', 'farms', 'grandstand'];

// the lake behind the dam: its level, and the canyons it fills (each a line with half its width); the line on the rock stands `pale` m over the water. sheet: water only,
// where a side canyon runs on past the wide sheet that is laid along the arms: the land is not cut for it
export const LAKE = { level: 297, pale: 9, arms: [
  { w: 250, p: [polar(DAM_AXIS, 2960), polar(59, 3450), polar(65, 4150), polar(61, 4750)] },
  { w: 170, p: [polar(59, 3450), polar(47, 3900), polar(41, 4250)] },
  { w: -50, sheet: true, p: [[2300, 3540], [2480, 3680]] }, { w: -165, sheet: true, p: [[2660, 2440], [2740, 2440]] }, { w: -150, sheet: true, p: [[1660, 4300], [1880, 4450]] }, { w: -165, sheet: true, p: [[2370, 4640], [2400, 4640]] } ] };
// the low mesa a road can climb to, for a lookout: its front edge on this bearing stands on the bench under the upper cliff, level, with nothing higher near
export const LOOKOUT = { ...at(-154.5, 1900), level: 150, low: 430 };
// the far city's rock, beyond the land's edge, seen from the gate through a notch in the far wall, left of the stands
export const FAR_CITY = { ...at(99.4, 8200), y: -2, r: 420, h: 330 };

// ---- the sums ----
const yawOf = (p) => (90 - p.heading) * D2R;   // a group's rotation.y that turns its own +z to the heading
export { yawOf };
export function toWorld(p, x, z) { const h = p.heading * D2R, c = Math.cos(h), s = Math.sin(h); return [p.x + x * s + z * c, p.z - x * c + z * s]; }
export function toLocal(p, wx, wz) { const h = p.heading * D2R, c = Math.cos(h), s = Math.sin(h), dx = wx - p.x, dz = wz - p.z; return [dx * s - dz * c, dx * c + dz * s]; }
// metres outside a shape { x|cx, z|cz, w, d } or { r } in own-frame metres, negative inside
export function outside(shape, x, z) {
  const ox = shape.cx ?? shape.x ?? 0, oz = shape.cz ?? shape.z ?? 0, dx = x - ox, dz = z - oz;
  if (shape.r) return Math.hypot(dx, dz) - shape.r;
  const a = Math.abs(dx) - shape.w / 2, b = Math.abs(dz) - shape.d / 2; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
}
// points round the edge of a footprint, in the world
export function outline(p, n = 24) {
  const f = p.footprint, out = [];
  if (f.r) for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * 2 * Math.PI; out.push(toWorld(p, f.r * Math.cos(a), f.r * Math.sin(a))); }
  else { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const t = i / n, a = q[k], b = q[(k + 1) % 4];
    out.push(toWorld(p, (f.cx || 0) + f.w / 2 * (a[0] + (b[0] - a[0]) * t), (f.cz || 0) + f.d / 2 * (a[1] + (b[1] - a[1]) * t))); } }
  return out;
}
// how high the mouth of an opening stands over its sill, x m from its middle: 0 at its ends, `h` over most of it. arch: the share of the half width that curves
export function archAt(o, x) { const t = Math.abs(x) / (o.w / 2); if (t >= 1) return 0; const k = Math.max(0, (t - (1 - o.arch)) / o.arch); return o.h * Math.sqrt(1 - k * k); }
