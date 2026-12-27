// pictures.js: THE PICTURES THE MATERIALS NAME, as { name, data } for a kn5. The scans are the hub's own (assets/kit, assets/ground), evened so that each one's mean is worldskin.js's TONE; the rest is drawn here.
//   scanOf(name) -> [colour, normal]     plainOf(name, r, g, b, a) -> 4 x 4 dots of one colour     weave() -> a fence with holes     roadOf(kind) -> [a road seen from above, LONG m along; whose grain lies where]
//   packed(name) -> { albedo, rest }: the scan as the patch's own layered material wants it: colour and dark; normal x y, metal, roughness
'use strict';
const fs = require('node:fs'), path = require('node:path'), SKIN = require('../worldskin.js'), { encodeDds } = require('../../texture/dds.js'), { decodeDds } = require('../../lookmatch/dds.js'), WIND = require('./ripples.js');
const ASSETS = path.join(__dirname, '../../../app/home/world/assets'), kept = new Map(), once = (k, f) => { if (!kept.has(k)) kept.set(k, f()); return kept.get(k); };
const TABLE = { ...require('../../../app/home/world/assets/kit/surfaces.json'), ...require('../../../app/home/world/assets/ground/surfaces.json') }, dirOf = (n) => (n === 'cliff' ? 'ground' : 'kit');
const tex = (name, img) => ({ name, data: Buffer.from(encodeDds(img)) }), bytes = (f) => fs.readFileSync(path.join(ASSETS, f)), need = (n) => { if (!TABLE[n]) throw new Error(`look: no scan is called ${n}`); };
const WHOLE = new Set(['asphalt']);   // read at its full size, for the eye is a metre from it: two millimetres a dot
const colour = (n) => once(`c ${n}`, () => { need(n); return SKIN.readScan(bytes(`${dirOf(n)}/${n}_c.dds`), WHOLE.has(n) ? 0 : 1); }), normal = (n) => once(`n ${n}`, () => { need(n); return SKIN.plainNormal(decodeDds(bytes(`${dirOf(n)}/${n}_n.dds`), WHOLE.has(n) ? 1024 : 512)); });
// polished marble, which has no scan: a broad soft figure, veins a finger or two wide in it and beside it and finer ones, as roadside/ring/marble.js draws them. It meets itself every MARBLE metres
const MARBLE = 9, marbled = () => once('marbled', () => { const { noise, ss } = require('./fxpictures.js'), n = 1024, rgba = new Uint8Array(4 * n * n), vein = (u, v, k, wide, seed) => { const a = noise(u, v, k, 2 * k, seed) * 0.6 + noise(u, v, 3 * k, 5 * k, seed + 1) * 0.3 + noise(u, v, 11 * k, 13 * k, seed + 2) * 0.1; return ss(wide, 0, Math.abs(a)); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x + 0.5) / n, v = (y + 0.5) / n, cloud = ss(-0.1, 0.55, noise(u, v, 2, 2, 5) * 0.8 + noise(u, v, 7, 7, 6) * 0.2), dark = Math.min(1, cloud * cloud * 0.3 + vein(u, v, 2, 0.16, 11) * 0.3 * (0.3 + 0.7 * cloud) + vein(u, v, 3, 0.07, 23) * 0.4 * cloud + vein(u, v, 9, 0.08, 37) * cloud * 0.2), c = srgb(0.72 * (1 - 0.42 * dark)); rgba.set([c, c, Math.min(255, c + Math.round(3 * dark)), 0], 4 * (y * n + x)); }
  return [tex('look_marble.dds', SKIN.evenScan({ width: n, height: n, rgba })), plainOf('look_marble_n.dds', 128, 128, 255, 255)]; });
const scanOf = (n) => (n === 'marble' ? marbled() : once(`scan ${n}`, () => [tex(`look_${n}.dds`, SKIN.evenScan(colour(n))), tex(`look_${n}_n.dds`, normal(n))]));
// the cliff for a face that wears four sizes of it at once (index.js rock b)
const STRONG = 2.5, rockOf = () => once('rock', () => [tex('look_rock.dds', SKIN.evenScan(SKIN.strong(SKIN.evenScan(SKIN.readScan(bytes('ground/cliff_c.dds'))), STRONG))), tex('look_rock_n.dds', SKIN.strong.relief(SKIN.plainNormal(decodeDds(bytes('ground/cliff_n.dds'), 1024)), STRONG))]);
// the land's sand with the wind's ripples in it (ripples.js), as even as the other scans
// the drifts of tone, read between their dots
const between = () => { const n = SKIN.pictures().noise.levels[0]; return (c, u, v) => { const x = u * n.s - 0.5, y = v * n.s - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, dot = (p, q) => n.d[4 * ((q & (n.s - 1)) * n.s + (p & (n.s - 1))) + c]; return (dot(i, j) * (1 - a) + dot(i + 1, j) * a) * (1 - b) + (dot(i, j + 1) * (1 - a) + dot(i + 1, j + 1) * a) * b; }; };
const blown = () => once('blown', () => tex('world_sand_blown.dds', SKIN.evenScan(WIND.sandOf(SKIN.readScan(bytes('kit/sand_c.dds')), between()))));
// pale clay in the land, in the gravel's grain, and the dry lake's own floor (ripples.js clayOf, lakeOf)
const lattice = (i, j, s) => { const t = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return t - Math.floor(t); };
const clay = () => once('clay', () => tex('world_clay_bare.dds', SKIN.evenScan(WIND.clayOf(SKIN.readScan(bytes('kit/gravel_c.dds')), lattice))));
const lake = () => once('lake', () => tex('look_lake.dds', SKIN.evenScan(WIND.lakeOf(between(), lattice))));
const plainOf = (name, ...c) => once(`plain ${name}`, () => { const rgba = new Uint8Array(64); for (let i = 0; i < 64; i++) rgba[i] = c[i & 3]; return tex(name, { width: 4, height: 4, rgba }); });
const packed = (n) => once(`packed ${n}`, () => { const even = SKIN.evenScan(colour(n)), src = colour(n), nm = normal(n), a = even.rgba.slice(), b = new Uint8Array(a.length), k = nm.width / src.width;
  for (let y = 0; y < src.height; y++) for (let x = 0; x < src.width; x++) { const i = 4 * (y * src.width + x), j = 4 * (Math.floor(y * k) * nm.width + Math.floor(x * k)); a[i + 3] = 255; b[i] = nm.rgba[j]; b[i + 1] = nm.rgba[j + 1]; b[i + 2] = 10; b[i + 3] = src.rgba[i + 3]; }
  return { albedo: tex(`look_${n}_pbr.dds`, { ...even, rgba: a }), rest: tex(`look_${n}_nmr.dds`, { width: src.width, height: src.height, rgba: b }) }; });
// wires laid across each other, 8 cells a picture; between them nothing
const weave = () => once('weave', () => { const S = 256, rgba = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const d = (v) => { const q = ((v % 32) + 32) % 32; return Math.min(q, 32 - q); }, near = Math.min(d(x + y), d(x - y)); rgba.set([148, 146, 141, near < 2.6 ? 255 : 0], 4 * (y * S + x)); } return tex('look_net.dds', { width: S, height: S, rgba }); });

// the road from above, in the colours of hub/roads_surface.js: tar that is kept, dark with whole lines; old tar, bleached between two darker wheel lines, cracks across and down it, sand from both sides; the earth road's two pale ruts
const LONG = 48, srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function roadOf(kind, { half, out }) {
  if (!['kept', 'tar', 'earth'].includes(kind) || !(half > 0 && out > half)) throw new Error('look: a road is kept, tar or earth, and its strip reaches past it');
  return once(`${kind} ${half} ${out}`, () => { const W = 512, H = 2048, rgba = new Uint8Array(W * H * 4), mask = new Uint8Array(W * H), d = SKIN.drift(), nz = (u, v, c) => { const x = ((u % 1) + 1) % 1 * 256, y = ((v % 1) + 1) % 1 * 256, i = x | 0, j = y | 0, a = x - i, b = y - j, at = (p, q) => d[4 * (((q & 255) << 8) + (p & 255)) + c] / 255; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
    const SAND = [0.625, 0.33, 0.1875];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = ((x + 0.5) / W * 2 - 1) * out, s = (1 - (y + 0.5) / H) * LONG, av = Math.abs(v), t = s / LONG, big = nz(v / 41, t, 0), mid = nz(v / 12 + 0.3, 3 * t, 1), fine = nz(v / 3, 13 * t, 2), wheel = ss(0.5, 0.1, Math.abs(Math.abs(av - half * 0.45) - 0.84)); let c, sand;
      if (kind === 'kept') { c = mix(mix([0.19, 0.158, 0.128], [0.275, 0.228, 0.18], big), [0.098, 0.106, 0.126], 0.72).map((q) => q * (1 - wheel * 0.08)); c = mix(c, [0.72, 0.4, 0.045], ss(0.11, 0.08, av) * (s % 12 < 3 ? 1 : 0) * 0.95); c = mix(c, [0.66, 0.655, 0.63], ss(0.12, 0.09, Math.abs(av - half + 0.4)) * 0.95); sand = ss(half - 0.1, half + 0.35, av + (mid - 0.5) * 0.5 + (fine - 0.5) * 0.3); c = mix(c, [0.5, 0.315, 0.205], 0.05); }
      else if (kind === 'tar') { c = mix([0.19, 0.158, 0.128], [0.275, 0.228, 0.18], big * 0.6 + mid * 0.4).map((q) => q * (1 - wheel * 0.17));
        const jag = (fine - 0.5) * 0.5 + (mid - 0.5) * 1.5; let crack = Math.max(0, 1 - Math.abs(v + jag * 0.5 + 0.1) / 0.035); for (const at of [7, 19, 26, 41]) crack = Math.max(crack, 1 - Math.abs(s - at + jag + v * 0.12) / 0.04); c = mix(c, c.map((q) => q * 0.2), Math.min(1, Math.max(0, crack)) * 0.8);
        const worn = ss(0.25, 0.5, mid * 0.6 + fine * 0.4), dash = s % 12 < 6 ? 1 : 0; c = mix(c, [0.72, 0.4, 0.045], ss(0.09, 0.05, av) * dash * worn * 0.85); c = mix(c, [0.66, 0.655, 0.63], ss(0.09, 0.05, Math.abs(av - half + 0.35)) * worn * 0.75);
        sand = ss(half - 0.7, half + 0.35, av + (mid - 0.5) * 1.1 + (fine - 0.5) * 0.5); c = mix(c, [0.5, 0.315, 0.205], 0.08 + 0.2 * mid * mid); }
      else { const rut = ss(0.5, 0.12, Math.abs(av - 0.86)); c = mix(mix([0.4, 0.225, 0.135], [0.55, 0.335, 0.21], rut * 0.75 + big * 0.25), [0.415, 0.245, 0.155], (1 - rut) * mid * 0.6); sand = ss(half * 0.75, half + 0.4, av + (mid - 0.5) * 1.6); }
      c = mix(c, SAND, sand); rgba.set([srgb(c[0]), srgb(c[1]), srgb(c[2]), 0], 4 * (y * W + x)); mask[y * W + x] = Math.round(255 * sand); }
    // whose grain lies there: red the road's own, green the sand's; a dot for four of the picture's each way
    const w = W / 4, h = H / 4, m = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) s += mask[(4 * y + b) * W + 4 * x + a]; s = Math.round(s / 16); m.set([255 - s, s, 0, 0], 4 * (y * w + x)); }
    return [tex(`look_road_${kind}_${half}.dds`, { width: W, height: H, rgba }), tex(`look_road_${kind}_${half}_mask.dds`, { width: w, height: h, rgba: m })]; });
}
module.exports = { scanOf, rockOf, blown, clay, lake, plainOf, weave, roadOf, packed, tex, LONG, metresOf: (n) => { if (n === 'marble') return MARBLE; need(n); return TABLE[n].size; } };
