// app/home/world/outside/scatter.js: WHERE THE DESERT'S PROPS STAND. Pure: a seed and the keep-outs in, lists of positions and sizes out; no GPU,
// so node can count and check them. Sizes come from sizes.js (the ruler); desert.js draws the lists as instanced meshes.
//
//   scatter({ seed, keep, field, land })
//     keep     m: nothing stands closer to the hub than this (the room and its apron)
//     field    { x, z, r }: the heliostat field's centre and outer radius; the shrubs keep out of it and its fence, the fence rings it
//     land     optional { normalAt(x, z), pathOff(x, z), pathHalf, pathEnd } (land.js): nothing grows on a cliff or on the track, and the fallen rock lies at
//              the walls' feet, out to the land's edge; taken(x, z), if given, says where something else stands, water too, and no mirror or fence post is set there either; without land the ground is taken as flat and there is no fallen rock
//   returns { creosote, joshua, boulder, rubble, fence, field: heliostats, stat }     rubble [x, z, h, w, d, yaw]
//     creosote [x, z, h, w, yaw]     joshua [x, z, h, yaw, seed]     boulder [x, z, h, w, d, yaw]     fence [x, z, yaw]
//     field    [x, z, yaw]  (yaw faces the mirror's post toward the tower)
//
// The near ground is dense and the far ground sparse: a driver reads speed off what is near, and beyond about 2 km the ground's own texture and the
// far ranges carry it. The fallen rock alone goes farther, along the roads (network.js, pure as this is), for there an eye comes close to it.
import * as S from './sizes.js';
import { ROADS } from './network.js';
import { OUT_R } from './land.js';

export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a smooth 2D value noise in [0, 1] for groves and bare patches (its own hash, so the lists depend on the seed alone)
function noise2(seed) {
  const h = (i, j) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(seed, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const f = (t) => t * t * (3 - 2 * t);
  return (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = f(x - i), v = f(z - j);
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}

// the counts, by band of distance from the hub (m): the near band dense, then thinning
export const BANDS = [
  { r0: 0, r1: 700, creosote: 16000, boulder: 2200, joshua: 700 },
  { r0: 700, r1: 2200, creosote: 12000, boulder: 1400, joshua: 600 },
];

// the fallen rock. tries: places looked at; r0, r1: m from the hub, dealt evenly by area between them
//   near   m: inside this the slopes are seen from the hub all the time, and there every block lies where it always lay, as large as it was
//   old    the dealing those were laid by, gone through again die for die: n rows of at most `tries` places, out to r1 m from the hub, even by distance and not by area
//   shift  m: a block over `big` that its old place does not carry is moved this far at most, to ground that does; where there is none it stays
//   n      rows at most beyond `near`, small ones counted: there it lies only at the walls' feet, most of it where an eye comes near (wall, half, seen)
//   ny     how level its ground may be, least and most (the normal's y): steeper is a face, more level is open ground
//   wall   m: a face steeper than ny[0] stands within this up the slope, or the place is no wall's foot
//   half   m from where an eye comes (the hub, a road): there half the places are kept, and fewer and fewer beyond. The hub, where the eye stands longest, counts `hub` times as near
//   seen   the least height for each metre from there, about six pixels of a 1080-line picture; past the tallest block's reach nothing is laid
//   big    m: a block over this has small[0] to small[1] small ones below it, each `part` of its height and none over `big`
//   carry  a block over `big` lies only where the ground under it falls away from its middle by less than this share of its height
export const RUBBLE = { near: 1500, old: { n: 1800, tries: 40000, r1: 2300 }, shift: 25, n: 1700, tries: 400000, r0: 480, r1: OUT_R, ny: [0.72, 0.93], wall: 60, half: 300, hub: 6, seen: 0.0064, big: 2, small: [3, 6], part: [0.14, 0.36], carry: 0.12 };

// THE TILES the desert is culled by: polar round the hub, TILE_SECTORS equal sectors, split into two rings at the first band's edge (BANDS[0].r1).
// The camera stands at the hub, so a sector behind it falls wholly outside its view, and the ring split keeps each tile's bounds tight.
//   tilesOf(points)  points: [[x, z, ...], ...]  ->  the tiles, each a list of indices into points, in order; every index in exactly one, none empty
export const TILE_SECTORS = 8;
export function tilesOf(points, sectors = TILE_SECTORS, edge = BANDS[0].r1) {
  if (!Array.isArray(points)) throw new Error('tilesOf: needs a list of [x, z, ...] points');
  if (!(Number.isInteger(sectors) && sectors >= 1)) throw new Error(`tilesOf: sectors must be a whole number of at least 1 (${sectors})`);
  const tiles = new Map();
  points.forEach((p, i) => {
    const x = p && p[0], z = p && p[1];
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error(`tilesOf: point ${i} has no finite x and z`);
    const s = Math.min(sectors - 1, Math.floor(((Math.atan2(z, x) / (2 * Math.PI)) + 1) % 1 * sectors)), key = (Math.hypot(x, z) >= edge ? sectors : 0) + s;
    if (!tiles.has(key)) tiles.set(key, []); tiles.get(key).push(i);
  });
  return [...tiles.keys()].sort((a, b) => a - b).map((k) => tiles.get(k));
}

export function scatter({ seed = 51, keep = 90, field, land = null } = {}) {
  if (!(keep >= 0)) throw new Error(`scatter: keep must be a distance in m (${keep})`);
  if (!field || ![field.x, field.z, field.r].every(Number.isFinite)) throw new Error('scatter: field needs a finite x, z and r');
  const R = rng(seed), grove = noise2(seed + 1), bare = noise2(seed + 2);
  const [fpH] = S.m('fencePost', 'h'), [fpGap] = S.m('fencePost', 'spacing'), fenceR = field.r + 25;
  const offPath = (x, z) => !land || Math.hypot(x, z) > land.pathEnd || Math.abs(land.pathOff(x, z)) > land.pathHalf + 2.5, free = (x, z) => !land || !land.taken || !land.taken(x, z), stands = (x, z) => !land || (offPath(x, z) && land.normalAt(x, z)[1] > 0.9 && free(x, z));
  const clear = (x, z, pad) => Math.hypot(x, z) >= keep + pad && Math.hypot(x - field.x, z - field.z) >= fenceR + pad;
  const out = { creosote: [], joshua: [], boulder: [], rubble: [], fence: [], field: [], stat: { tries: 0 } };
  // a point uniform over the band's annulus
  const inBand = (b) => { const a = R() * Math.PI * 2, r = Math.sqrt(b.r0 * b.r0 + R() * (b.r1 * b.r1 - b.r0 * b.r0)); return [r * Math.cos(a), r * Math.sin(a)]; };
  for (const b of BANDS) {
    for (let i = 0, n = 0; n < b.creosote && i < b.creosote * 6; i++) {
      const [x, z] = inBand(b); out.stat.tries++;
      if (!clear(x, z, 2) || bare(x / 90, z / 90) < 0.22 || !stands(x, z)) continue;   // bare patches: the wash and the pan between the stands
      const h = S.pick('creosote', 'h', Math.pow(R(), 1.6)), w = h * S.pick('creosote', 'wOverH', R()) / S.CL;   // most of them low, as in a sparse stand
      out.creosote.push([x, z, h, w, R() * Math.PI * 2]); n++;
    }
    for (let i = 0, n = 0; n < b.joshua && i < b.joshua * 30; i++) {
      const [x, z] = inBand(b);
      if (!clear(x, z, 4) || grove(x / 260, z / 260) < 0.58 || !stands(x, z)) continue;   // Joshua trees in groves, not spread evenly
      out.joshua.push([x, z, S.pick('joshua', 'h', R()), R() * Math.PI * 2, Math.floor(R() * 1e6)]); n++;
    }
    for (let i = 0, n = 0; n < b.boulder && i < b.boulder * 6; i++) {
      const [x, z] = inBand(b);
      if (!clear(x, z, 2) || !stands(x, z)) continue;
      const h = S.pick('boulder', 'h', Math.pow(R(), 2.2));
      out.boulder.push([x, z, h, h * (1.1 + R() * 0.9), h * (0.9 + R() * 0.8), R() * Math.PI * 2]); n++;
    }
  }
  // the fallen rock: on the near buttes' slopes, and farther out at the foot of the walls, where the land is steep but not a face and a face stands over it
  if (land) { const q = RUBBLE, [lo, hi] = S.m('rubble', 'h'), eyes = [[0, 0], ...ROADS.flatMap((r) => { let last = null; return r.p.filter((v) => (!last || Math.hypot(v[0] - last[0], v[1] - last[1]) >= 30) && (last = v)); })];   // a point every 30 m of road is near enough
    // how far the nearest of them is. They are kept by squares, and only the squares within the tallest block's reach are looked into: past it nothing is laid, so
    // "none in reach" (Infinity) says all that is asked
    const span = hi / q.seen, cell = span / 3, by = new Map(), at = (v) => Math.floor(v / cell); for (const e of eyes) { const k = at(e[0]) * 4096 + at(e[1]); if (!by.has(k)) by.set(k, []); by.get(k).push(e); }
    const eyeOff = (x, z) => { let m = Infinity; const i0 = at(x), j0 = at(z); for (let i = i0 - 3; i <= i0 + 3; i++) for (let j = j0 - 3; j <= j0 + 3; j++) for (const [a, b] of by.get(i * 4096 + j) || []) m = Math.min(m, (a - x) * (a - x) + (b - z) * (b - z)); return Math.sqrt(m); };
    const lies = (x, z, pad) => { const y = land.normalAt(x, z)[1]; return y >= q.ny[0] && y <= q.ny[1] && clear(x, z, pad) && offPath(x, z) && free(x, z); };
    const under = (x, z) => { for (let d = 0; d < q.wall; d += 12) { const [a, y, b] = land.normalAt(x, z), l = Math.hypot(a, b); if (y < q.ny[0]) return true; if (l < 0.05) return false; x -= a / l * 12; z -= b / l * 12; } return land.normalAt(x, z)[1] < q.ny[0]; };   // up the slope, turning as it turns
    const stone = (x, z, h) => [x, z, h, h * (1.0 + R() * 0.9), h * (0.9 + R() * 0.8), R() * Math.PI * 2];
    // A big block comes to rest where the ground carries all of it. On a ridge or a lip the ground falls away from its middle and an end would hang in the air: how
    // far it falls away at `reach` is told from how the slope turns on the way there (half the reach times the turn), and more than `carry` of the block's height is too much
    const carried = (x, z, h, reach) => { const [a, y, b] = land.normalAt(x, z); for (const f of [0.5, 1]) for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4, ux = Math.cos(t), uz = Math.sin(t), [p, v, s] = land.normalAt(x + ux * reach * f, z + uz * reach * f);
      if (!(v > 0.3) || 0.5 * reach * f * ((p / v - a / y) * ux + (s / v - b / y) * uz) > q.carry * h) return false; } return true; };
    // a block with what broke off it: the small ones lie below a big one, down the slope and a little to both sides. Nothing, where the ground does not carry a big
    // one or has no room for the fewest of its small ones; but a block that `must` lie there does, with as many small ones as find room
    const fall = (row, nx, nz, must = false) => { const [x, z, h, w, d] = row, group = [row]; if (h <= q.big) return group; if (!must && !carried(x, z, h, 0.8 * Math.max(w, d))) return null;
      const want = 1 + q.small[0] + Math.floor(R() * (q.small[1] - q.small[0] + 1)), down = Math.atan2(nz, nx);
      for (let k = 0; k < want * 5 && group.length < want; k++) { const a = down + (R() - 0.5) * 1.6, far = w * 0.6 + (w + 3) * R(), px = x + far * Math.cos(a), pz = z + far * Math.sin(a); if (lies(px, pz, 2)) group.push(stone(px, pz, Math.min(q.big, h * (q.part[0] + (q.part[1] - q.part[0]) * R() * R())))); }
      return must || group.length > q.small[0] ? group : null; };
    // THE NEAR SLOPES are seen from the hub all the time, wall over them or not, so there the blocks lie where they always lay, each as large as it was. The old
    // dealing is gone through again die for die (a turn and a distance, then the block's size, sides and yaw), and its rows inside `near` are kept: no block is
    // turned away here, for a big one is turned away most on the ribbed skirts, and those are what is seen
    const nearR = q.near, was = []; for (let i = 0, n = 0; i < q.old.tries && n < q.old.n; i++) { const a = R() * Math.PI * 2, r = q.r0 + R() * (q.old.r1 - q.r0), x = r * Math.cos(a), z = r * Math.sin(a);
      if (!lies(x, z, 4)) continue; const row = stone(x, z, S.pick('rubble', 'h', Math.pow(R(), 3))); n++; if (r < nearR) was.push(row); }
    for (const row of was) { const [x, z, h, w, d] = row, reach = 0.8 * Math.max(w, d);
      if (h > q.big && !carried(x, z, h, reach)) for (let k = 1; k <= 24; k++) { const a = R() * Math.PI * 2, far = q.shift * k / 24, px = x + far * Math.cos(a), pz = z + far * Math.sin(a);
        if (Math.hypot(px, pz) < nearR && lies(px, pz, 4) && carried(px, pz, h, reach)) { row[0] = px; row[1] = pz; break; } }
      const [nx, , nz] = land.normalAt(row[0], row[1]); out.rubble.push(...fall(row, nx, nz, true)); }
    // FARTHER OUT, at the walls' feet where an eye comes near
    for (let i = 0, n = 0; i < q.tries && n < q.n; i++) {
      const [x, z] = inBand({ r0: nearR, r1: q.r1 }), [nx, ny, nz] = land.normalAt(x, z); if (ny < q.ny[0] || ny > q.ny[1]) continue;
      const e = eyeOff(x, z), least = Math.max(lo, e * q.seen); if (least > hi || R() * (1 + (Math.min(e, Math.hypot(x, z) / q.hub) / q.half) ** 3) > 1 || !under(x, z) || !lies(x, z, 4)) continue;
      const t = (least - lo) / (hi - lo), group = fall(stone(x, z, S.pick('rubble', 'h', t + (1 - t) * Math.pow(R(), 3))), nx, nz);
      if (group && n + group.length <= q.n) { out.rubble.push(...group); n += group.length; }
    } }
  // the fence round the plant, a post every spacing
  const posts = Math.round(2 * Math.PI * fenceR / fpGap);
  for (let k = 0; k < posts; k++) { const a = k / posts * Math.PI * 2, x = field.x + fenceR * Math.cos(a), z = field.z + fenceR * Math.sin(a); if (free(x, z)) out.fence.push([x, z, -a]); }
  // the heliostats: rings round the tower, staggered ring to ring, none inside the hub's keep
  const wide = S.m('heliostat', 'w')[0] / 2 + 2, dry = (x, z) => free(x, z) && free(x + wide, z) && free(x - wide, z) && free(x, z + wide) && free(x, z - wide);   // the whole mirror, however it turns, and 2 m
  const [sp] = S.m('field', 'spacing'), [step] = S.m('field', 'ringStep'), [r0] = S.m('field', 'inner');
  for (let rr = r0, ring = 0; rr <= field.r; rr += step, ring++) {
    const n = Math.floor(2 * Math.PI * rr / sp);
    for (let i = 0; i < n; i++) {
      const a = (i + (ring % 2) * 0.5) / n * Math.PI * 2, x = field.x + rr * Math.cos(a), z = field.z + rr * Math.sin(a);
      if (Math.hypot(x, z) < keep + 60 || !dry(x, z)) continue;
      out.field.push([x, z, Math.atan2(field.x - x, field.z - z)]);
    }
  }
  out.stat = { ...out.stat, creosote: out.creosote.length, joshua: out.joshua.length, boulder: out.boulder.length, fence: out.fence.length, heliostats: out.field.length, fencePostH: +fpH.toFixed(2) };
  return out;
}

