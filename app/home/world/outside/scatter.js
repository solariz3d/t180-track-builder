// app/home/world/outside/scatter.js: WHERE THE DESERT'S PROPS STAND. Pure: a seed and the keep-outs in, lists of positions and sizes out; no GPU,
// so node can count and check them. Sizes come from sizes.js (the ruler); desert.js draws the lists as instanced meshes.
//
//   scatter({ seed, keep, field, land })
//     keep     m: nothing stands closer to the hub than this (the room and its apron)
//     field    { x, z, r }: the heliostat field's centre and outer radius; the shrubs keep out of it and its fence, the fence rings it
//     land     optional { normalAt(x, z), pathOff(x, z), pathHalf, pathEnd } (land.js): nothing grows on a cliff or on the track, and the fallen rock lies on the
//              rubble slopes; taken(x, z), if given, says where something else stands, water too, and no mirror or fence post is set there either; without it the ground is taken as flat and there is no fallen rock
//   returns { creosote, joshua, boulder, rubble, fence, field: heliostats, stat }     rubble [x, z, h, w, d, yaw]
//     creosote [x, z, h, w, yaw]     joshua [x, z, h, yaw, seed]     boulder [x, z, h, w, d, yaw]     fence [x, z, yaw]
//     field    [x, z, yaw]  (yaw faces the mirror's post toward the tower)
//
// The near ground is dense and the far ground sparse: a driver reads speed off what is near, and beyond about 2 km the ground's own texture and the
// far ranges carry it.
import * as S from './sizes.js';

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

export const RUBBLE = { n: 1800, tries: 40000, r0: 480, r1: 2300 };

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
  // the fallen rock: on the slopes at the foot of the walls and buttes, where the land is steep but not a face
  if (land) for (let i = 0; i < RUBBLE.tries && out.rubble.length < RUBBLE.n; i++) {
    const a = R() * Math.PI * 2, r = RUBBLE.r0 + R() * (RUBBLE.r1 - RUBBLE.r0), x = r * Math.cos(a), z = r * Math.sin(a), ny = land.normalAt(x, z)[1];
    if (ny > 0.93 || ny < 0.72 || !clear(x, z, 4) || !offPath(x, z) || !free(x, z)) continue;
    const h = S.pick('rubble', 'h', Math.pow(R(), 3)); out.rubble.push([x, z, h, h * (1.0 + R() * 0.9), h * (0.9 + R() * 0.8), R() * Math.PI * 2]);
  }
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

