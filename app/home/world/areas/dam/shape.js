// app/home/world/areas/dam/shape.js: THE BIGGER DAM AS SHAPE AND SIZES: an arch 285 m high and 485 m across, its road, its spillway, four intake towers in the lake and
// a power station in a U at its foot. Pure: no GPU and no imports, so node can check it. ./index.js draws the dam from these sizes and adds the detail.
// Own metres, as ./index.js: the foot's ground is 0, +z down the canyon toward the hub, x across. The place's own height (../plan.js) is FOOT.
//
//   H, R, ZC, thick(y), face(x, y, out)   the crest, the arch's upstream
//                       radius, its middle, its thickness at a height, and z of its downstream face, `out` m proud of it. back(x): z of the lake's side
//   half(y)             half the canyon, rock to rock, at a height. The dam runs KEY m on into the rock at each side, FOOTING m into the ground
//   PLACE               what ../plan.js and tools/hub-land.cjs need for it: arch, crest and lake (world heights), the level ground, the pool, the canyon
//   ROOFYARD            the yard on the flat roof between the station's wings, where its power is made fit to travel: frames, transformers, lamps, and the frame its line leaves from
//   solids()            [{ name, pos: [x, y, z, ...], index }] closed, each face outward
//   MARKS               things of a known size, for the eye: { name, at, size, turn }: a person, a door, a car, a lamp
//   gaps(ground, o)     where the dam does not meet the land: ground(x, z) is the land's height in these metres -> [{ where, x, z, y, short }], empty when it stands
export const H = 285, R = 320, ZC = 228, FOOT = 22, KEY = 14, FOOTING = 10, LAKE = 275;
export const LIFT = 3, BLOCK = 15;   // m: the pours the concrete shows: how high, how wide
export const thick = (y) => 14 + 48 * Math.pow(Math.min(1, Math.max(0, (H - y) / H)), 1.3);
export const face = (x, y, out = 0) => { const r = R - thick(y) - out; return ZC - Math.sqrt(r * r - x * x); };
export const back = (x) => ZC - Math.sqrt(R * R - x * x);
export const FLOOR = 120, half = (y) => FLOOR + 122.5 * y / H;

// the power station: two wings along the canyon's walls and a block across the arch's toe between them; water leaves between the wings
export const STATION = { wing: { x: 100, w: 30, z0: -8, z1: 250, h: 44 }, cross: { z0: -40, z1: 20, h: 38 }, roof: 1.6, bay: 14 };
export const ROAD = { w: 10.4, deck: 17, y: H }, GATES = { n: 5, bay: 20, high: 15, pier: 3, fall: 95 }, TOWERS = { x: [-132, -64, 64, 132], r: 10, off: 30, from: 110, top: H + 20 };
export const PLACE = { arch: { r: R, zc: ZC }, crest: FOOT + H, lake: FOOT + LAKE, y: FOOT, canyon: { foot: 2 * FLOOR, crest: 2 * half(H), z0: -110, z1: 70 },
  water: { x: 0, y: -1, z: 245, w: 40 }, road: { x: -77.5, y: 0, z: 262 },   // where the station's water leaves the pool (its level, the sill's width); where a road from the farms comes on to the level ground, beside the pool
  crestEnds: [-1, 1].map((s) => ({ x: s * (half(H) + KEY), y: H, z: ZC - Math.sqrt((R - 7) ** 2 - (half(H) + KEY) ** 2) })),   // where its road goes into the rock
  pads: [{ x: 0, z: 125, w: 2 * FLOOR, d: 290, y: FOOT, blend: 26 }], basins: [{ x: 0, z: 140, w: 140, d: 210, depth: 6 }] };

// the roof is 170 m by 58, with six vents along z = -4. The frames stand behind them, the transformers before, each under its own; the last pair at one end carries the line out. All keep 10 m from the two floods that stand on this roof (./index.js), or by night they burn white
export const ROOFYARD = (() => { const y = STATION.cross.h + STATION.roof, bays = [-17, 17, 69], out = -70; return { y, bays, out, back: -19, front: 15, tx: 9, frames: [...[...bays, out].map((x) => ({ x, z: -19 })), { x: out, z: 15 }], transformers: bays.map((x) => ({ x, z: 9 })), lamps: [[-36, 17], [0, 17], [34, 17], [58, 17]].map(([x, z]) => ({ x, z })) }; })();

// ---- solids ----
// a block of points: at(i, j, k) for i 0..n (along), j 0..m (up), k 0 or 1 (back, front) -> its six sides, closed. Turned over whole where it would be inside out
function lump(name, n, m, at) {
  const pos = [], index = [], id = (i, j, k) => (i * (m + 1) + j) * 2 + k, quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) for (let k = 0; k < 2; k++) pos.push(...at(i, j, k));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { quad(id(i, j, 1), id(i + 1, j, 1), id(i + 1, j + 1, 1), id(i, j + 1, 1)); quad(id(i + 1, j, 0), id(i, j, 0), id(i, j + 1, 0), id(i + 1, j + 1, 0)); }
  for (let i = 0; i < n; i++) { quad(id(i, m, 1), id(i + 1, m, 1), id(i + 1, m, 0), id(i, m, 0)); quad(id(i, 0, 0), id(i + 1, 0, 0), id(i + 1, 0, 1), id(i, 0, 1)); }
  for (let j = 0; j < m; j++) { quad(id(0, j, 0), id(0, j, 1), id(0, j + 1, 1), id(0, j + 1, 0)); quad(id(n, j, 1), id(n, j, 0), id(n, j + 1, 0), id(n, j + 1, 1)); }
  const s = { name, pos, index }; if (volume(s) < 0) for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]]; return s;
}
export function volume({ pos, index }) {
  let v = 0; for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => pos.slice(3 * index[t + k], 3 * index[t + k] + 3)); v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return v / 6;
}
const box = (name, [x0, x1], [y0, y1], [z0, z1]) => lump(name, 1, 1, (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]);
// along the crest: a flat band from r0 to r1 off the arch's middle, x from -a to a
const along = (name, a, r0, r1, y0, y1, n = 48) => lump(name, n, 1, (i, j, k) => { const x = -a + 2 * a * i / n, r = k ? r1 : r0; return [x, j ? y1 : y0, ZC - Math.sqrt(r * r - x * x)]; });
const CR = R - thick(H) / 2, crestAt = (x, r = CR) => ({ z: ZC - Math.sqrt(r * r - x * x), turn: -Math.asin(x / r) });   // the road's middle, and the way it faces there

export function solids() {
  const out = [], end = (y) => half(Math.max(0, y)) + KEY;
  out.push(lump('arch', 64, 30, (i, j, k) => { const y = -FOOTING + (H + FOOTING) * j / 30, x = end(y) * (2 * i / 64 - 1); return [x, y, k ? face(x, y) : back(x)]; }));
  // the road: a deck a little wider than the crest, a parapet at each side
  const d = ROAD.deck / 2, a = end(H); out.push(along('deck', a, CR + d, CR - d, H, H + 0.6)); for (const [n, r] of [['parapet-lake', CR + d - 0.25], ['parapet-hub', CR - d + 0.25]]) out.push(along(n, a, r + 0.25, r - 0.25, H + 0.6, H + 1.75));
  // the spillway: gates in the arch's middle, high on its face, between piers that stand proud of it and die into it
  const g = GATES, r9 = R - thick(H); for (let k = 0; k <= g.n; k++) { const xm = (k - g.n / 2) * g.bay, f = Math.asin(xm / r9);
    out.push(lump(`pier-${k}`, 1, 12, (i, j, q) => { const y = H - g.fall * (1 - j / 12), proud = q ? 0.4 + 8.6 * Math.pow(j / 12, 1.6) : -2, r = R - thick(y) - proud, s = (i ? 1 : -1) * g.pier / 2; return [r * Math.sin(f) + s * Math.cos(f), y, ZC - r * Math.cos(f) + s * Math.sin(f)]; })); }
  for (let k = 0; k < g.n; k++) { const xm = (k - (g.n - 1) / 2) * g.bay, w = g.bay - g.pier; out.push(lump(`gate-${k}`, 4, 1, (i, j, q) => { const x = xm + w * (i / 4 - 0.5), y = H - 2 - g.high * (1 - j); return [x, y, face(x, y, q ? 1.2 : -1)]; })); }
  // the intake towers in the lake, each with a bridge to the road
  const T = TOWERS; T.x.forEach((x, k) => { const z = back(x) - T.off, N = 24; const ring = (name, r, y0, y1) => { const pos = [], index = []; for (const y of [y0, y1]) { for (let i = 0; i < N; i++) pos.push(x + r * Math.cos(i / N * 2 * Math.PI), y, z + r * Math.sin(i / N * 2 * Math.PI)); } pos.push(x, y0, z, x, y1, z);
      for (let i = 0; i < N; i++) { const b = (i + 1) % N; index.push(i, N + i, N + b, i, N + b, b, 2 * N, i, b, 2 * N + 1, N + b, N + i); } return { name, pos, index }; };
    out.push(ring(`tower-${k}`, T.r, T.from, H + 4), ring(`tower-house-${k}`, T.r - 1.6, H + 4, T.top), box(`tower-bridge-${k}`, [x - 2.5, x + 2.5], [H - 1, H + 0.6], [z + T.r - 1, crestAt(x, CR + d).z + 0.5])); });
  // two lift houses on the crest, where the arch's lifts come up
  for (const s of [-1, 1]) { const x = s * 96, c = crestAt(x, CR - d - 5); out.push(lump(`lift-house-${s < 0 ? 0 : 1}`, 1, 1, (i, j, k) => { const u = (i ? 6 : -6), v = (k ? 5 : -5); return [x + u * Math.cos(c.turn) + v * Math.sin(c.turn), j ? H + 15 : H - 12, c.z - u * Math.sin(c.turn) + v * Math.cos(c.turn)]; })); }
  // the power station
  const { wing: w, cross: c, roof } = STATION; for (const s of [-1, 1]) { const x = s * w.x, n = s < 0 ? 'west' : 'east', X = (e) => [x - w.w / 2 - e, x + w.w / 2 + e]; out.push(box(`station-${n}`, X(0), [-6, w.h], [w.z0, w.z1]), box(`station-${n}-roof`, X(1.2), [w.h, w.h + roof], [w.z0 - 1.2, w.z1 + 1.2]));
    const inner = x - s * w.w / 2, m = Math.floor((w.z1 - c.z1) / STATION.bay); for (let k = 0; k <= m; k++) { const z = c.z1 + 1 + k * STATION.bay; out.push(box(`rib-${n}-${k}`, [Math.min(inner, inner - s * 1.8), Math.max(inner, inner - s * 1.8)], [-6, w.h - 3], [z - 1, z + 1])); } }
  const ix = w.x - w.w / 2; out.push(box('station-middle', [-ix, ix], [-6, c.h], [c.z0, c.z1]), box('station-middle-roof', [-ix, ix], [c.h, c.h + roof], [c.z0, c.z1 + 1.2]));
  return out;
}

// ---- what tells its size: a person, doors, cars on the road, lamps ----
export const SIZES = { person: [0.55, 1.75, 0.35], door: [1.1, 2.3, 0.16], car: [2.0, 1.2, 5.6], lamp: [0.3, 9, 0.3] };
export const MARKS = (() => {
  const out = [], put = (name, x, y, z, turn = 0) => out.push({ name, at: [x, y, z], size: SIZES[name], turn }), top = H + 0.6, on = (name, x, r, more = 0) => { const c = crestAt(x, r); put(name, x, top, c.z, c.turn + more); };
  for (let k = -7; k <= 7; k++) on('lamp', k * 30, CR + ROAD.deck / 2 - 1.2);
  for (const [x, s] of [[-150, 1], [-38, 1], [22, -1], [118, 1], [171, -1]]) on('car', x, CR + s * 2.6, Math.PI / 2);
  for (const x of [-60, -58.6, 4, 90]) on('person', x, CR - ROAD.deck / 2 + 1.4);
  const inner = STATION.wing.x - STATION.wing.w / 2; for (const s of [-1, 1]) for (let k = 0; k < 8; k++) put('door', s * (inner - 0.08), 0, STATION.cross.z1 + 8 + 2 * k * STATION.bay, Math.PI / 2);
  for (const [x, z] of [[-76, 60], [-77, 61.2], [78, 132], [75, 228]]) put('person', x, 0, z); return out;
})();

// ---- does it stand in the land ----
// Both ends of the arch must be buried at every height, its foot in the ground all along, the open face as wide as it was drawn, and the station on level ground.
// The top TOP m of the ends are left to the road's own cut in the rock
export const TOLERANCE = { step: 5, bare: 28, uneven: 1.5, TOP: 2 };   // m: how close it looks; how far over the open face rock may come; how level the station's ground is
export function gaps(ground, o = {}) {
  const { step, bare, uneven, TOP } = { ...TOLERANCE, ...o };
  const out = [], say = (where, x, z, y, short) => out.push({ where, x: +x.toFixed(1), z: +z.toFixed(1), y, short: +short.toFixed(1) });
  for (const s of [-1, 1]) for (let y = 0; y <= H - TOP; y += step) { const x = s * (half(y) + KEY), z0 = back(x), z1 = face(x, y), n = Math.max(2, Math.ceil((z1 - z0) / 5));
    for (let k = 0; k <= n; k++) { const z = z0 + (z1 - z0) * k / n, g = ground(x, z); if (!(g >= y)) say(s < 0 ? 'west end' : 'east end', x, z, y, y - g); }
    const xi = s * (half(y) - bare), zi = face(xi, y, 1), g = ground(xi, zi); if (y > 40 && !(g < y)) say(s < 0 ? 'rock over the west face' : 'rock over the east face', xi, zi, y, y - g); }
  for (let x = -FLOOR; x <= FLOOR; x += step) for (let k = 0; k <= 4; k++) { const z0 = back(x), z = z0 + (face(x, 0) - z0) * k / 4, g = ground(x, z); if (!(g >= -FOOTING)) say('under the foot', x, z, -FOOTING, -FOOTING - g); }
  const w = STATION.wing; for (const s of [-1, 1]) for (let z = 20; z <= w.z1; z += 10) for (const e of [-1, 1]) { const x = s * (w.x + e * w.w / 2), g = ground(x, z); if (!(Math.abs(g) <= uneven)) say('the station\'s ground', x, z, 0, -g); }
  return out;
}
