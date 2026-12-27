// worldskin.js: what the hub's land is made of, for the game: a painted picture, a mask, and the hub's own photo scans, in shaders the game has.
//
// THE HUB mixes its ground in a shader of its own (app/home/world/outside/landskin.js). The game cannot run that. Here the same sums are worked out once, in plain
// numbers, for an eye EYE metres off, and painted: the BASE says what colour each place is, the MASK which scan lies on it. The scans add the grain close by.
//
//   SCANS                      the scans, by layer: { file, normal, metres (their true size), mean (linear), licence, author, source }, from the assets' own lists
//   REPEAT                     metres a repeat in the game, by layer
//   skinAt({ x, y, z, n, cover, dot })     -> { base: [r, g, b] linear 0..1, mask: [sand, gravel, cliff, clay], sum 1, shade }. dot: metres the answer stands for. shade: how light the rock's own relief leaves it there, round 1
//   sandAt(x, z, dot)          -> [r, g, b] linear: the open sand of that place, in the ground it lies in. WHATEVER ELSE IS SAND THERE (a yard, an apron, a road's edge) takes it, or a line shows where it meets the land
//   leanAt(x, z)               -> [r, g, b]: what the common sand is multiplied by there, without the patterns. SAND: the common sand's middle colour, linear
//   bake({ width, height, at, dot, maskEvery, gain, lit })  -> { base, mask }, each { width, height, rgba } as src/texture/dds.js encodeDds takes them
//        at(u, v)              the place a dot shows, or null; v = 0 is the bottom of the picture. A dot without a place takes the colour of the nearest that has one
//        lit, gain             lit(place) -> [r, g, b], what the light thrown back multiplies the colour by, with the rock's relief laid in too; the picture is then stored `gain` times dimmer, for a picture holds no more than white: at 1 the
//                              brightest beds would all be white alike. materials' own `gain` gives it back. GAIN: enough for all the hub's noon throws back
//        maskEvery             the mask has one dot for so many of the base's, each way (1, 2, 4)
//   materials({ name, baseTexture, maskTexture, repeat, span, light, gain })  -> { floor, wall, far, scans }     span: metres that u = 0..1 covers, and v
//        `scans` is the same list, the same buffers, at every call: put it in a scene once
//
// THE GAME'S SUMS, as read (in our notes on the research, not in the source itself) from the Shaders Patch's rewrite of the game's shaders. That the plain game does
// the same is INFERRED, and nothing here has been seen in the game:
//   floor  ksMultilayer                   base x (mask.r x R + mask.g x G + mask.b x B + mask.a x A) x magicMult; base and mask by the mesh's uv, the scans by WORLD
//                                         x and z x multR..A. The mask is not made to sum to 1 there, so it must do so here
//   wall   ksPerPixelMultiMap_NMDetail    base x txDetail where the base's alpha is 0 (at 1 the detail is left out); the detail by the mesh's uv x detailUVMultiplier
//   far    ksPerPixel                     base
// app/preview/acshaders.js draws the scans of ksMultilayer by the mesh's uv and divides by the mask's sum: it disagrees with the above, and is not followed here.
// From memory, to be checked against a real kn5: the samplers' slots, and the wall's detailNormalBlend.
//
// WHY NEAR AND FAR AGREE: every scan is rewritten so that each channel's mean, as stored, is TONE. The floor makes that up with magicMult = 1 / TONE. The wall's
// shader has no such number, but the light on a material is colour x (ksAmbient x sky + ksDiffuse x sun), so its ksAmbient and ksDiffuse are the far one's / TONE.
// One base then serves all three as it is, and no colour is pushed past 1. The means are of the STORED numbers, since those are what the shaders multiply.
'use strict';

const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const GROUNDS = require('../../app/home/world/outside/grounds_map.js');   // sums only: how the desert floor's map is unpacked
const { encodeDds } = require('../texture/dds.js');
const { decodeDds } = require('../lookmatch/dds.js'), { looseAt } = require('./look/ripples.js');

const ASSETS = path.join(__dirname, '..', '..', 'app', 'home', 'world', 'assets');
const LISTS = {
  kit: { table: require('../../app/home/world/assets/kit/surfaces.json'), files: require('../../app/home/world/assets/kit/manifest.json').files },
  ground: { table: require('../../app/home/world/assets/ground/surfaces.json'), files: require('../../app/home/world/assets/ground/manifest.json').files },
};
const LAYERS = ['sand', 'gravel', 'cliff', 'clay'];   // the mask's r, g, b, a
const SCANS = Object.freeze(Object.fromEntries(LAYERS.map((name) => { const dir = name === 'cliff' ? 'ground' : 'kit', { table, files } = LISTS[dir], file = `${name}_c.dds`, from = files.find((f) => f.file === file);
  if (!table[name] || !from) throw new Error(`worldskin: the lists in assets/${dir} do not name ${name}`);
  return [name, Object.freeze({ file: `${dir}/${file}`, normal: `${dir}/${name}_n.dds`, metres: table[name].size, mean: table[name].mean, licence: from.licence, author: from.author, source: from.source })]; })));
// sand, gravel and clay at their true size; the cliff at the smallest size the hub lays it on a face
const REPEAT = Object.freeze({ sand: SCANS.sand.metres, gravel: SCANS.gravel.metres, cliff: 6.1, clay: SCANS.clay.metres });
const EYE = 300, BEDS = 550, DOT = 1.5625, TONE = 0.5, LIGHT = Object.freeze({ ambient: 0.4, diffuse: 0.5 }), GAIN = 1.5;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const toLinear = (s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const about = (v) => (v - 0.5) * 2, LEDGE = 0.5;

// ---- the scans ----
// BC7 as tools/blender/kit/surfaces.py writes it: every block mode 6 (two ends of four 7-bit numbers, a last bit each, a 4-bit place between them a dot)
const W4 = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64];
function readScan(bytes, level = 0) {
  if (bytes.length < 148 || bytes.toString('latin1', 0, 4) !== 'DDS ' || bytes.toString('latin1', 84, 88) !== 'DX10' || ![98, 99].includes(bytes.readUInt32LE(128))) throw new Error('worldskin: not a BC7 picture');
  let H = bytes.readUInt32LE(12), W = bytes.readUInt32LE(16), o = 148;
  if (!(level >= 0 && level < Math.max(1, bytes.readUInt32LE(28)))) throw new Error(`worldskin: the picture has no level ${level}`);
  const size = () => Math.ceil(W / 4) * Math.ceil(H / 4) * 16;
  for (let k = 0; k < level; k++) { o += size(); W = Math.max(1, W >> 1); H = Math.max(1, H >> 1); }
  if (o + size() > bytes.length) throw new Error(`worldskin: the picture ends inside level ${level}`);
  const rgba = new Uint8Array(W * H * 4), v0 = [0, 0, 0, 0], v1 = [0, 0, 0, 0];
  for (let by = 0; by < H; by += 4) for (let bx = 0; bx < W; bx += 4, o += 16) {
    const bits = (at, n) => { const i = o + (at >> 3); return ((bytes[i] | (bytes[i + 1] << 8)) >> (at & 7)) & ((1 << n) - 1); };
    if (bits(0, 7) !== 64) throw new Error('worldskin: a BC7 block that is not mode 6, the only kind our own tool writes');
    for (let c = 0; c < 4; c++) { v0[c] = bits(7 + 14 * c, 7) * 2 + bits(63, 1); v1[c] = bits(14 + 14 * c, 7) * 2 + bits(64, 1); }
    for (let k = 0; k < 16; k++) { const w = W4[k ? bits(64 + 4 * k, 4) : bits(65, 3)], px = bx + (k & 3), py = by + (k >> 2); if (px >= W || py >= H) continue;
      for (let c = 0; c < 4; c++) rgba[(py * W + px) * 4 + c] = (v0[c] * (64 - w) + v1[c] * w + 32) >> 6; }
  }
  return { width: W, height: H, rgba };
}
const fileOf = (f) => fs.readFileSync(path.join(ASSETS, f));

// a scan for the game: each channel times one number, so that its mean as stored is `tone`. What would pass 255 is cut there; `clipped` is the share of such dots
function evenScan(img, tone = TONE) {
  const n = img.width * img.height, rgba = new Uint8Array(n * 4), clipped = [];   // alpha stays 0: no shine
  for (let c = 0; c < 3; c++) {
    const count = new Float64Array(256); for (let i = 0; i < n; i++) count[img.rgba[4 * i + c]]++;
    const meanAt = (g) => { let s = 0; for (let v = 0; v < 256; v++) s += count[v] * Math.min(255, Math.round(v * g)); return s / n; };
    let lo = 0, hi = 256; for (let k = 0; k < 40; k++) { const g = (lo + hi) / 2; if (meanAt(g) < tone * 255) lo = g; else hi = g; }
    let cut = 0; for (let v = 0; v < 256; v++) if (v * hi > 255.5) cut += count[v]; clipped.push(cut / n);
    for (let i = 0; i < n; i++) rgba[4 * i + c] = Math.min(255, Math.round(img.rgba[4 * i + c] * hi));
  }
  return { width: img.width, height: img.height, rgba, clipped };
}
// a scan's contrast `by` times what it is, round the same mean; and a relief's slopes. For a face that has several sizes of one scan at once: the shader takes their mean, where the hub lays one over the other
function strong(img, by) { const n = img.width * img.height, rgba = new Uint8Array(n * 4); for (let c = 0; c < 3; c++) { let m = 0; for (let i = 0; i < n; i++) m += img.rgba[4 * i + c]; m /= n; for (let i = 0; i < n; i++) rgba[4 * i + c] = Math.max(0, Math.min(255, Math.round(m + (img.rgba[4 * i + c] - m) * by))); } return { width: img.width, height: img.height, rgba }; }
strong.relief = (img, by) => { const rgba = new Uint8Array(img.rgba.length); for (let i = 0; i < rgba.length; i += 4) { const x = (img.rgba[i] / 127.5 - 1) * by, y = (img.rgba[i + 1] / 127.5 - 1) * by, z = Math.max(0.05, img.rgba[i + 2] / 127.5 - 1), l = Math.hypot(x, y, z); [x, y, z].forEach((v, c) => { rgba[i + c] = Math.round((v / l + 1) * 127.5); }); rgba[i + 3] = 255; } return { width: img.width, height: img.height, rgba }; };
// the hub keeps a normal as x in alpha, y in green, y up the picture; the game's maps are plain rgb with green DOWN (the 1 - 2y in app/preview/acshaders.js, from actools)
function plainNormal({ width, height, rgba }) {
  const out = new Uint8Array(rgba.length);
  for (let i = 0; i < out.length; i += 4) { const x = rgba[i + 3] / 127.5 - 1, y = rgba[i + 1] / 127.5 - 1, z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), l = Math.hypot(x, y, z) || 1;
    out[i] = Math.round((x / l + 1) * 127.5); out[i + 1] = Math.round((1 - y / l) * 127.5); out[i + 2] = Math.round((z / l + 1) * 127.5); out[i + 3] = 255; }
  return { width, height, rgba: out };
}
const plain = (...c) => { const rgba = new Uint8Array(64); for (let i = 0; i < 64; i++) rgba[i] = c[i & 3]; return { width: 4, height: 4, rgba }; };
const texName = (layer) => `world_${layer}.dds`, CLIFF_N = 'world_cliff_n.dds', FLAT_N = 'world_flat_n.dds', DULL = 'world_dull.dds';
let made = null;
function scanTextures() {
  if (made) return made;
  const entry = (name, img) => ({ name, data: Buffer.from(encodeDds(img)) });
  return made = [...LAYERS.map((l) => entry(texName(l), evenScan(readScan(fileOf(SCANS[l].file))))), entry(CLIFF_N, plainNormal(decodeDds(fileOf(SCANS.cliff.normal), 1024))),
    entry(FLAT_N, plain(128, 128, 255, 255)), entry(DULL, plain(0, 128, 0, 255))];
}

// ---- the sums' own pictures ----
// a picture read between its dots and between its sizes, repeating, as a graphics card does. levels: [{ s, d }] square, d of `ch` numbers a dot; first: how many
// times the first of them is already halved
const half = ({ s, d }, ch) => { const t = s >> 1, out = new Float32Array(t * t * ch); for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) for (let c = 0; c < ch; c++) { const a = (2 * y * s + 2 * x) * ch + c; out[(y * t + x) * ch + c] = (d[a] + d[a + ch] + d[a + s * ch] + d[a + s * ch + ch]) / 4; } return { s: t, d: out }; };
function one({ s, d }, ch, c, u, v) {
  const x = u * s - 0.5, y = v * s - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, m = s - 1, i0 = i & m, i1 = (i + 1) & m, j0 = (j & m) * s, j1 = ((j + 1) & m) * s;
  return (d[(j0 + i0) * ch + c] * (1 - a) + d[(j0 + i1) * ch + c] * a) * (1 - b) + (d[(j1 + i0) * ch + c] * (1 - a) + d[(j1 + i1) * ch + c] * a) * b;
}
function read(pic, c, u, v, level) {
  const l = Math.min(pic.levels.length - 1, Math.max(0, level - pic.first)), k = Math.floor(l), f = l - k, a = one(pic.levels[k], pic.ch, c, u, v);
  return f ? a + (one(pic.levels[k + 1], pic.ch, c, u, v) - a) * f : a;
}

// landskin.js drift(), number for number: four seamless drifts of tone, 0 to 1
function drift() {
  const S = 256, d = new Uint8Array(S * S * 4), f = (t) => t * t * (3 - 2 * t);
  const h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  [[3, 5], [7, 29], [16, 71], [5, 97]].forEach(([per, seed], c) => { const v = new Float32Array(S * S); let lo = 1e9, hi = -1e9;
    for (let o = 0, n = per, amp = 1; o < 4; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { const gy = y / S * n, j = Math.floor(gy), b = f(gy - j);
      for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n, j1 = (j + 1) % n;
        v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); }
    for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); });
  return d;
}
let pics = null;
function pictures() {
  if (pics) return pics;
  const down = (first, ch, begin) => { const levels = [begin]; while (levels[levels.length - 1].s > 1) levels.push(half(levels[levels.length - 1], ch)); return { levels, ch, first }; };
  // a scan's colour over its own mean, linear, from its 128-dot size down: no picture we paint shows it finer
  const scan = (name) => { const { width, rgba } = readScan(fileOf(SCANS[name].file), 3), d = new Float32Array(width * width * 3), { mean } = SCANS[name];
    for (let i = 0; i < width * width; i++) for (let c = 0; c < 3; c++) d[3 * i + c] = toLinear(rgba[4 * i + c] / 255) / mean[c]; return down(3, 3, { s: width, d }); };
  // the cliff's slopes, across and up the picture (landskin.js slo)
  const slopes = () => { const { width, rgba } = decodeDds(fileOf(SCANS.cliff.normal), 128), d = new Float32Array(width * width * 2); for (let i = 0; i < width * width; i++) { d[2 * i] = rgba[4 * i + 3] / 127.5 - 1; d[2 * i + 1] = rgba[4 * i + 1] / 127.5 - 1; } return down(Math.log2(1024 / width), 2, { s: width, d }); };
  // the desert floor's map (outside/grounds.bin): the colours, the patterns' shares, the bushes from above
  const grounds = () => { const all = GROUNDS.plain(), n = GROUNDS.LAYER; GROUNDS.unpack(zlib.gunzipSync(fileOf('../outside/grounds.bin')), all); GROUNDS.bushes(all); const [lean, kinds, bushes] = [0, 1, 2].map((k) => ({ s: GROUNDS.N, d: Float32Array.from(all.subarray(k * n, (k + 1) * n), (v) => v / 255) })); return { lean: { levels: [lean], ch: 4, first: 0 }, kinds: { levels: [kinds], ch: 4, first: 0 }, bushes: down(0, 4, bushes) }; };
  return pics = { grounds: grounds(), cliffSlopes: slopes(), noise: down(0, 4, { s: 256, d: Float32Array.from(drift(), (v) => v / 255) }), sand: scan('sand'), gravel: scan('gravel'), cliff: scan('cliff') };
}

// three.js's mx_noise_float on a point of space (its mx_perlin_noise_float for a vec3)
const rot = (x, k) => (x << k) | (x >>> (32 - k));
function hash3(x, y, z) {
  const s = (0xdeadbeef + 12 + 13) | 0; let a = (s + x) | 0, b = (s + y) | 0, c = (s + z) | 0;
  c ^= b; c = (c - rot(b, 14)) | 0; a ^= c; a = (a - rot(c, 11)) | 0; b ^= a; b = (b - rot(a, 25)) | 0; c ^= b; c = (c - rot(b, 16)) | 0;
  a ^= c; a = (a - rot(c, 4)) | 0; b ^= a; b = (b - rot(a, 14)) | 0; c ^= b; return (c - rot(b, 24)) >>> 0;
}
function gradient(hash, x, y, z) { const h = hash & 15, u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); }
function perlin(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), u = fade(a), v = fade(b), w = fade(c);
  const g = (i, j, k) => gradient(hash3(X + i, Y + j, Z + k), a - i, b - j, c - k), side = (k) => lerp(lerp(g(0, 0, k), g(1, 0, k), u), lerp(g(0, 1, k), g(1, 1, k), u), v);
  return 0.982 * lerp(side(0), side(1), w);
}

// ---- the hub's sums ----
// The names are landskin.js's; read the two side by side. At EYE metres its finest layers (the sand and gravel close by, the hand's breadth of cliff, the cracks of
// a dry lake) are at nothing by its own sums, so nothing is left out of the BASE. The MASK is for an eye close by, where alone it can be seen.
const at = (a, b) => smoothstep(a, b, EYE);
// K3: how strong the broadest beds are, 163 m a repeat. The hub has them at 0.45 close by and whole past 700 m, where most canyon walls are seen from. They are painted for an eye BEDS metres off (0.91): for EYE they were at 0.59, and far walls lost their pale and red beds
const MID = at(420, 40), TINY = at(4200, 1500), K2 = at(1500, 420), K3 = smoothstep(120, 700, BEDS) * 0.55 + 0.45, S2 = at(900, 120) * 0.55, S4 = at(1500, 200) * (at(8, 90) * 0.6 + 0.3), G2 = at(700, 90), S4T = at(900, 90) * 0.8, JOINT = at(2600, 700) * 0.75 + 0.25;
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const eased = (a, c, k) => [a[0] * (1 + (c[0] - 1) * k), a[1] * (1 + (c[1] - 1) * k), a[2] * (1 + (c[2] - 1) * k)];   // a times a picture, its contrast turned down

// ---- each place's own ground, over the common sand: outside/grounds.js patternsAt, its names and its numbers ----
// A dot of the land's pictures is wider than a bush, and the same picture lies under the car: a bush drawn sharp would be a dark blot there. So bushes are read SOFT times wider than a dot: their tone, in drifts
const SAND = [0.625, 0.33, 0.1875], WASH = [1.28, 1.44, 1.54], SLAB = [0.70, 0.47, 0.335], SLAB_K = 0.62, NONE = 0.004, SOFT = 4, BUSHY = smoothstep(45, 170, EYE);
const noiseAt = (dot) => { const { noise } = pictures(); return (c, u, v, m) => read(noise, c, u, v, Math.log2(256 * dot / m)); };   // m: the metres one repeat covers, the shorter way: what is finer than a dot is seen as its mean
const onMap = (pic, c, x, z) => read(pic, c, x / (2 * GROUNDS.HALF) + 0.5, z / (2 * GROUNDS.HALF) + 0.5, 0);
function leanAt(x, z) { const { lean } = pictures().grounds, wash = onMap(lean, 3, x, z); return [0, 1, 2].map((c) => onMap(lean, c, x, z) * GROUNDS.MOST * 255 / 256 * lerp(1, WASH[c], wash)); }
function groundAt(x, z, dot, nz) {
  const { kinds, bushes } = pictures().grounds, lean = leanAt(x, z), [bush, streaky, slabby, painted] = [0, 1, 2, 3].map((c) => onMap(kinds, c, x, z)); let streak = 0, slab = 0, chalk = 0, rust = 0, grown = 0;
  if (Math.max(streaky, slabby, painted) > NONE) { const run = x * 0.83 + z * 0.56, lie = z * 0.83 - x * 0.56, bend = (nz(0, x / 700, z / 700, 700) - 0.5) * 90, thin = (c) => nz(c, run / 620 + 0.3, lie / 74 + bend / 148 + 0.3, 74);
    if (streaky > NONE) streak = smoothstep(0.50, 0.70, nz(1, run / 1900, (lie + bend) / 330, 330) * 0.6 + thin(2) * 0.4) * streaky;
    if (Math.max(slabby, painted) > NONE) { const patch = (c) => nz(c, (x + bend) / 420 + 0.7, (z + bend) / 420 + 0.7, 420), beds = (c) => nz(c, (x * 0.94 + z * 0.34 + bend) / 880 + 0.15, (z * 0.94 - x * 0.34) / 170 + 0.15, 170);
      slab = smoothstep(0.50, 0.58, beds(1) * 0.62 + (slabby > NONE ? thin(0) : 0.5) * 0.13 + patch(2) * 0.25) * slabby; chalk = smoothstep(0.50, 0.78, patch(1) * 0.6 + beds(0) * 0.4) * painted; rust = smoothstep(0.50, 0.36, patch(0) * 0.55 + beds(2) * 0.45) * painted; } }
  if (BUSHY * bush > NONE) { const of = (c, u, v, m) => read(bushes, c, u, v, Math.log2(GROUNDS.N * dot * SOFT / m)); grown = Math.max(of(0, x / 940, z / 940, 940) * 0.75, of(1, (x * 0.8 + z * 0.6) / 1370, (z * 0.8 - x * 0.6) / 1370, 1370)) * BUSHY * bush * (1 - Math.max(slab, chalk) * 0.85); }
  const put = (sand) => { let s = sand.map((v, c) => v * lean[c] * lerp(1, [1.17, 1.24, 1.32][c], streak)); s = mix3(s, SLAB, slab * SLAB_K); s = mix3(s, [0.52, 0.195, 0.115], rust * 0.55); s = mix3(s, [0.72, 0.53, 0.42], chalk * 0.5); return mix3(s, [0.155, 0.125, 0.065], grown * 0.85); };
  return { lean, slab, chalk, hard: Math.max(slab, chalk, rust), put };
}
// the open sand there, before a dry lake's clay and before it is moist
function sandOf(x, z, dot, nz, ground) {
  const r = Math.hypot(x, z), wide = smoothstep(4300, 5900, r), l = Math.log2(1024 * dot / 17.3), scan = [0, 1, 2].map((c) => read(pictures().sand, c, z / 17.3, -x / 17.3, l));
  let tone = wide < 1 ? perlin(x * 0.004, z * 0.004, 1) * 0.5 + 0.5 : 0;
  if (wide > 0) { const u0 = x * 0.86 + z * 0.51, v0 = z * 0.86 - x * 0.51, u1 = u0 + about(nz(0, u0 / 7900, v0 / 7900, 7900)) * 900, v1 = v0 + about(nz(1, u0 / 7900 + 0.5, v0 / 7900 + 0.5, 7900)) * 900;
    tone = lerp(tone, nz(0, u1 / 15500, v1 / 5300, 5300) * 0.62 + nz(1, u1 / 6100 + 0.3, v1 / 1500 + 0.3, 1500) * 0.38, wide); }
  const sand = mul3(mix3([0.55, 0.255, 0.135], [0.70, 0.405, 0.24], tone), about(nz(0, x / 310, z / 310, 310)) * 0.05 * TINY + about(nz(1, z / 1730 + 0.2, x / 1730 + 0.2, 1730)) * 0.08 * (1 - wide) + about(nz(0, x / 47 + 0.31, z / 47 + 0.31, 47)) * 0.05 * TINY + 1);
  return ground.put(eased(sand, scan, S2));
}
// loose sand is a little paler than the hard ground between (landskin.js `lies`, for an eye at EYE, where no stones are drawn): cx, cy the clay and the damp of the place
const paler = (sand, nz, x, z, own, cx = 0, cy = 0) => mul3(sand, 1 + 0.05 * looseAt(nz, x, z) * (1 - cx) * (1 - cy) * (1 - (own ? own.hard : 0)));
function sandAt(x, z, dot = DOT) { if (![x, z, dot].every(Number.isFinite) || !(dot > 0)) throw new Error('worldskin: sand lies at a place'); const nz = noiseAt(dot), own = groundAt(x, z, dot, nz); return paler(sandOf(x, z, dot, nz, own), nz, x, z, own); }

function skinAt({ x, y: Y, z, n: N, cover = [0, 0], dot = DOT }) {
  const [cx, cy] = cover, nl = Math.hypot(N[0], N[1], N[2]);
  if (![x, Y, z, cx, cy, dot].every(Number.isFinite) || !(nl > 0 && nl < Infinity) || !(dot > 0)) throw new Error('worldskin: a place needs finite numbers and a way it looks');
  const nx = N[0] / nl, ny = N[1] / nl, nz_ = N[2] / nl, { gravel: GRAVEL, cliff: CLIFF, cliffSlopes: SLOPES } = pictures();
  const nz = noiseAt(dot), lay = (p, u, v, m) => { const l = Math.log2(1024 * dot / m); return [read(p, 0, u, v, l), read(p, 1, u, v, l), read(p, 2, u, v, l)]; };
  const aAt = (c) => nz(c, x / 310, z / 310, 310), bAt = (c) => nz(c, x / 47 + 0.31, z / 47 + 0.31, 47), aG = aAt(1), bG = bAt(1), bB = bAt(2);

  // which way a face looks, the metres along it, and the height its beds go by
  const ax = Math.abs(nx), az = Math.abs(nz_), kx = smoothstep(0.42, 0.58, ax / Math.max(ax + az, 1e-3)), along = lerp(x, z, kx);
  const wob = about(nz(0, x / 520, z / 520, 520)) * 13 + about(nz(1, x / 130 + 0.6, z / 130 + 0.6, 130)) * 3.2, y = Y - Math.sin(x / 1900 + 0.7) * 9 - Math.sin(z / 1500 - 0.4) * 7 + wob;
  const wall = (m, off) => (kx === 1 ? lay(CLIFF, z / m + off, -y / m + off, m) : kx === 0 ? lay(CLIFF, x / m + off + 0.37, -y / m + off + 0.37, m) : mix3(lay(CLIFF, x / m + off + 0.37, -y / m + off + 0.37, m), lay(CLIFF, z / m + off, -y / m + off, m), kx));
  const w2 = wall(31, 0.57), s5 = lay(CLIFF, z / 97 + 0.41, x / 97 + 0.41, 97).map((v) => Math.min(v, 2));
  const steep = ny + about(bB) * 0.05 + (w2[0] - 1) * -0.05 * K2, flat = smoothstep(0.845, 0.925, steep + about(aAt(3)) * 0.035 - (s5[1] - 1) * 0.05), loose = smoothstep(0.62, 0.74, steep);

  let rock = [0, 0, 0], ground = rock, cap = 0, shade = 1, own = null;
  if (loose < 1) {
    const bed = (c) => nz(c, y / 88, along / 2300, 88), thin = (c) => nz(c, y / 19 + 0.4, along / 640, 19), lost = (c) => nz(c, along / 410, y / 230, 230);
    const k2c = K2 * (smoothstep(0.40, 0.62, bed(2) * 0.75 + lost(2) * 0.25) * 0.55 + 0.40);
    rock = mix3([0.42, 0.158, 0.085], [0.60, 0.275, 0.155], smoothstep(0.28, 0.72, bed(1) * 0.72 + thin(0) * 0.28));
    rock = mix3(rock, [0.70, 0.445, 0.30], smoothstep(0.60, 0.78, thin(1)) * smoothstep(0.48, 0.74, lost(0)) * 0.42);
    rock = eased(eased(rock, wall(163, 0.29), K3), w2, k2c);
    const run = nz(1, along / 46, Y / 620, 46) * 0.62 + nz(2, along / 13, Y / 170, 13) * 0.38, crust = smoothstep(0.50, 0.74, run + about(lost(1)) * 0.16) * smoothstep(0.75, 0.35, ny);
    rock = mix3(rock, [rock[0] * 0.40, rock[1] * 0.36, rock[2] * 0.40], crust * 0.72);
    // what the relief does to the sky's light: none gets in under a ledge or down a crack, and what leans up sees more of it. LEDGE of it, for close by the game lays relief of its own
    const up = (m, off) => { const l = Math.log2(1024 * dot / m), v = -y / m + off, one_ = (c, u, w) => read(SLOPES, c, u, w, l), X = kx > 0 ? [0, one_(1, z / m + off, v), one_(0, z / m + off, v)] : [0, 0, 0], Z = kx < 1 ? [one_(0, x / m + off + 0.37, v + 0.37), one_(1, x / m + off + 0.37, v + 0.37), 0] : X; return mix3(Z, X, kx); };
    const r2 = up(31, 0.57), r3 = up(163, 0.29), lean = [nx, ny, nz_].map((v, c) => v + r2[c] * k2c * 1.2 + r3[c] * K3 * 1.1), leans = lean[1] / Math.hypot(...lean), under = lerp(smoothstep(0.35, 1, (w2[0] + w2[1] + w2[2]) * 0.33) * 0.5 + 0.5, 1, Math.max(loose, 1 - k2c));
    shade = lerp(under * lerp(1, (1 + leans) / (1 + ny), LEDGE), 1, loose);
    if (cx > 0) rock = mix3(rock, mul3(eased([0.80, 0.72, 0.62], w2, 0.5), 1 - crust * 0.2), cx * smoothstep(0.25, 0.6, run + 0.18) * 0.86);
  }
  if (loose > 0) {
    own = groundAt(x, z, dot, nz); let sand = paler(sandOf(x, z, dot, nz, own), nz, x, z, own, cx, cy);
    const clay = mix3([0.67, 0.515, 0.385], [0.76, 0.635, 0.505], smoothstep(0.2, 0.8, aAt(3)));
    const dug = smoothstep(0.4, 0.65, cx); sand = mix3(sand, clay.map((v, c) => v * lerp(own.lean[c], 1, dug)), cx);   // ground dug for a road is the place's own, only paler
    sand = mix3(sand, mul3([0.19, 0.115, 0.065], 1 + about(bG) * 0.09 * MID * 2), cy * 0.8);
    const s4 = flat < 1 || Y > 105 ? lay(CLIFF, (x * 0.8 + z * 0.6) / 21, (z * 0.8 - x * 0.6) / 21, 21) : [1, 1, 1];
    ground = sand;
    if (flat < 1) { let rubble = mix3([0.44, 0.185, 0.10], [0.60, 0.33, 0.195], bAt(3) * 0.5 + aG * 0.5);
      rubble = mul3(eased(eased(eased(rubble, s4, S4), s5, 0.6), lay(GRAVEL, x / 11.7, z / 11.7, 11.7), G2), about(aAt(2)) * 0.12 + 0.95).map((v, c) => v * lerp(1, own.lean[c], 0.5));   // half the lean, for what fell off the walls and lies in the sand
      ground = mix3(mix3(rubble, clay, cx * 0.7), sand, flat); }
    if (Y > 105) { const jw = about(nz(2, x / 210, z / 210, 210)) * 0.12, u = x * 0.94 + z * 0.34, v = z * 0.94 - x * 0.34;
      const joint = Math.max(smoothstep(0.075, 0.015, Math.abs(about(nz(1, u / 64 + jw, v / 720, 64)))), smoothstep(0.06, 0.01, Math.abs(about(nz(2, u / 560, v / 83 + jw, 83))))) * JOINT;
      const pit = bB * 0.55 + nz(0, x / 131 + 0.7, z / 131 + 0.7, 131) * 0.45 - (s5[1] - 1) * 0.22, bare = Math.max(smoothstep(0.60, 0.47, pit), smoothstep(0.975, 0.90, ny)), high = smoothstep(105, 165, Y) * 0.45 + smoothstep(215, 265, Y) * 0.55;
      cap = high * bare * (1 - joint * 0.55) * (1 - cx);
      const slab = mix3([0.50, 0.235, 0.135], [0.67, 0.40, 0.255], smoothstep(0.25, 0.75, nz(1, x / 340 + 0.15, z / 340 + 0.15, 340) * 0.6 + bG * 0.4));
      ground = mix3(ground, mul3(eased(eased(slab, s5, 0.75), s4, S4T), 1 - joint * 0.45), cap); }
  }
  const base = mix3(rock, ground, loose).map(clamp01);

  // whose grain lies here. Rubble is part gravel, part cliff. The sand's scan has wind ripples in it, so it lies only where sand is loose; moist soil and the hard ground between have the gravel's, which is sand with grit
  const top = loose * cap, sandy = loose * (1 - cap) * flat, rub = loose * (1 - cap) * (1 - flat), wet = cy * 0.8, stones = smoothstep(0.56, 0.72, bB * 0.55 + aG * 0.45) * 0.85, dry = (1 - cx) * (1 - wet), bits = rub * (1 - cx * 0.7);
  // no sand's grain on bare slab, nor on painted clay, and no ripples on any of the hard kinds, as in the hub (outside/grounds.js `hard`)
  const slab = own ? own.slab * 0.8 : 0, chalk = own ? own.chalk * 0.6 * (1 - slab) : 0, left = 1 - slab - chalk, open = sandy * left;
  const loose_ = sandy * Math.min(left, own ? 1 - own.hard : 1) * dry * (1 - stones) * looseAt(nz, x, z);
  const mask = [loose_, open * (dry + wet) - loose_ + bits * 0.6, 1 - loose + top + bits * 0.4 + sandy * slab, open * cx * (1 - wet) + rub * cx * 0.7 + sandy * chalk], sum = mask[0] + mask[1] + mask[2] + mask[3];
  return { base, mask: mask.map((v) => v / sum), shade };
}

// four shares as bytes that sum to 255: rounded down, and what is left goes to those that lost most
function shares(w, out, o) {
  const sum = w[0] + w[1] + w[2] + w[3], part = [0, 0, 0, 0]; let left = 255;
  for (let c = 0; c < 4; c++) { const v = Math.max(0, w[c]) / sum * 255; out[o + c] = Math.floor(v); part[c] = v - out[o + c]; left -= out[o + c]; }
  while (left-- > 0) { let k = 0; for (let c = 1; c < 4; c++) if (part[c] > part[k]) k = c; out[o + k]++; part[k] = -1; }
}

function bake({ width: W, height: H, at: place, dot = DOT, maskEvery: E = 1, gain = 1, lit = null }) {
  if (![W, H, E].every((v) => Number.isInteger(v) && v > 0) || W % E || H % E) throw new Error(`worldskin: ${W} by ${H} with a mask dot for every ${E} is not a picture`);
  const n = W * H, base = new Uint8Array(n * 4), full = new Uint8Array(n * 4), from = new Int32Array(n).fill(-1), queue = new Int32Array(n); let end = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const p = place((i + 0.5) / W, (j + 0.5) / H); if (!p) continue;
    const k = (H - 1 - j) * W + i, s = skinAt({ ...p, dot });   // the picture's first row is its top
    const back = lit && lit(p); for (let c = 0; c < 3; c++) base[4 * k + c] = Math.min(255, Math.round(toSrgb(back ? s.base[c] * back[c] * s.shade : s.base[c]) / gain * 255));   // alpha stays 0: that lets the detail in on a wall
    shares(s.mask, full, 4 * k); from[k] = k; queue[end++] = k;
  }
  if (!end) throw new Error('worldskin: no dot of this picture shows any land');
  for (let q = 0; q < end; q++) { const k = queue[q], i = k % W, j = (k - i) / W;
    for (let b = Math.max(0, j - 1); b <= Math.min(H - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(W - 1, i + 1); a++) { const t = b * W + a; if (from[t] < 0) { from[t] = from[k]; queue[end++] = t; } } }
  for (let k = 0; k < n; k++) if (from[k] !== k) for (let c = 0; c < 4; c++) { base[4 * k + c] = base[4 * from[k] + c]; full[4 * k + c] = full[4 * from[k] + c]; }
  if (E === 1) return { base: { width: W, height: H, rgba: base }, mask: { width: W, height: H, rgba: full } };
  const w = W / E, h = H / E, mask = new Uint8Array(w * h * 4), sum = [0, 0, 0, 0];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { sum.fill(0); for (let b = 0; b < E; b++) for (let a = 0; a < E; a++) for (let c = 0; c < 4; c++) sum[c] += full[((j * E + b) * W + i * E + a) * 4 + c]; shares(sum, mask, (j * w + i) * 4); }
  return { base: { width: W, height: H, rgba: base }, mask: { width: w, height: h, rgba: mask } };
}

function materials({ name, baseTexture, maskTexture, repeat = REPEAT, span = 7680, light = LIGHT, gain: G = 1 }) {
  if (!(G > 0 && G < Infinity)) throw new Error(`worldskin: a gain of ${G}`);
  for (const l of LAYERS) if (!(repeat[l] > 0 && repeat[l] < Infinity)) throw new Error(`worldskin: ${l} needs the metres of a repeat`);
  const material = (kind, shader, gain, props, samplers) => ({ name: `${name}_${kind}`, shader, alphaBlend: 0, alphaTested: false, depthMode: 0,
    props: Object.entries({ ksAmbient: light.ambient * gain * G, ksDiffuse: light.diffuse * gain * G, ksSpecular: 0, ksSpecularEXP: 1, ksEmissive: [0, 0, 0], ksAlphaRef: 0, ...props }).map(([k, v]) => ({ name: k, value: [].concat(v) })),
    samplers: samplers.map(([k, texture], slot) => ({ name: k, slot, texture })) });
  const floor = material('floor', 'ksMultilayer', 1, { multR: 1 / repeat.sand, multG: 1 / repeat.gravel, multB: 1 / repeat.cliff, multA: 1 / repeat.clay, magicMult: 1 / TONE },
    [['txDiffuse', baseTexture], ['txMask', maskTexture], ['txDetailR', texName('sand')], ['txDetailG', texName('gravel')], ['txDetailB', texName('cliff')], ['txDetailA', texName('clay')]]);
  const wall = material('wall', 'ksPerPixelMultiMap_NMDetail', 1 / TONE, { useDetail: 1, detailUVMultiplier: span / repeat.cliff, detailNormalBlend: 1, fresnelC: 0, fresnelEXP: 1, fresnelMaxLevel: 0, isAdditive: 0 },
    [['txDiffuse', baseTexture], ['txNormal', FLAT_N], ['txMaps', DULL], ['txDetail', texName('cliff')], ['txNormalDetail', CLIFF_N]]);
  return { floor, wall, far: material('far', 'ksPerPixel', 1, {}, [['txDiffuse', baseTexture]]), scans: scanTextures() };
}

module.exports = { SCANS, REPEAT, LAYERS, EYE, BEDS, TONE, GAIN, strong, SAND, leanAt, sandAt, skinAt, bake, materials, readScan, evenScan, plainNormal, drift, pictures, perlin };
