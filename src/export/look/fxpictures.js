// fxpictures.js: THE PICTURES OF WHAT FLOWS, STEAMS AND SHINES (fx.js). Each is moved along ONE of its two ways and meets itself there without a seam; what must stay where it is, a soft edge or a thinning, lies across the other way.
//   PICTURE[name]() -> { name, data }     drawn once. VEIL[name]() -> the same picture's see-through part once more, as the flat relief the flowing shader reads it from (fx.js). PERIOD[name]: seconds of travel one picture holds; ACROSS[name]: its metres across, where it repeats that way too
// Colours are linear in the code, as the hub's shaders have them, and v counts from the picture's foot, as a scene's uvs do.
'use strict';
const { encodeDds } = require('../../texture/dds.js');
const srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); }, mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
// a smooth noise, -1 to 1, of nu by nv lumps in the picture: it repeats after exactly one picture both ways
function noise(u, v, nu, nv, seed) { const x = u * nu, y = v * nv, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = a * a * (3 - 2 * a), g = b * b * (3 - 2 * b), at = (p, q) => hash(((p % nu) + nu) % nu, ((q % nv) + nv) % nv, seed); return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g); }
const PERIOD = { threads: 2, steps: 8 / 1.5, rope: 1, spray: 1, flecks: 24, lace: 24, white: 24, clock: 20, clockside: 20, steam: 24, churn: 3, rings: 4 }, ACROSS = { steps: 8, flecks: 32, lace: 32, white: 32 };

const kept = new Map(), VEIL = {}, draw = (name, W, H, f) => { const both = () => { if (!kept.has(name)) { const rgba = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [r, g, b, a] = f((x + 0.5) / W, 1 - (y + 0.5) / H); rgba.set([srgb(r), srgb(g), srgb(b), Math.round(255 * Math.min(1, Math.max(0, a)))], 4 * (y * W + x)); } const flat = new Uint8Array(rgba.length); for (let i = 0; i < flat.length; i += 4) flat.set([128, 128, 255, rgba[i + 3]], i);
  kept.set(name, [['', rgba], ['_n', flat]].map(([end, of]) => ({ name: `fx_${name}${end}.dds`, data: Buffer.from(encodeDds({ width: W, height: H, rgba: of })) }))); } return kept.get(name); }; VEIL[name] = () => both()[1]; return () => both()[0]; };
const thread = (q, k) => Math.max(0, 1 - Math.abs(q) * k);
// the river from above: threads where two noises pass through nought, as riverwater.js has them. need: how much of it must come together before it is white; most: how much a thread hides
const SILT = [0.061, 0.049, 0.029];   // the hub's brown clouds, as much darker as fx.js WHITE lights this picture up. The sky they lie under is the water's own, which the game mirrors
const river = (need, most) => (u, v) => { const seam = noise(u, v, 11, 2, 3) * 0.6, swirl = noise(u, v, 13, 10, 5) * 0.6 + seam * 0.4, wave = noise(u, v, 51, 35, 7) * 0.6, ripple = noise(u, v, 128, 96, 11) * 0.6, lace = thread(swirl + wave * 0.35, 3.2) * 0.55 + thread(wave + ripple * 0.5, 3.4) * 0.42 + ripple * 0.42 + seam * 0.25, foam = ss(need, need + 0.34, lace), silt = ss(-0.12, 0.5, swirl + seam * 0.5 + wave * 0.45) * 0.2, white = foam * most; return [...mix3(SILT, [0.84, 0.88, 0.87], white / Math.max(1e-6, white, silt)), Math.max(white, silt)]; };
// light in the air is ADDED to what is behind it. Some ways of adding multiply by the alpha and some do not: the root of the wanted light stands in both, so either way it thins out to nothing
const lightOf = (k) => { const r = Math.sqrt(Math.min(1, Math.max(0, k))); return [r, r, r, r]; };

const rung = (t) => { const k = Math.floor(t * 10); return k === 0 ? [0.7, 0.03, 0.02, 1] : [k / 12, k / 12, k / 12, 1]; };
const PICTURE = {
  // falling water: white threads over grey-green, torn at its two sides. u across the sheet, v seconds
  threads: draw('threads', 512, 512, (u, v) => { const k = (noise(u, v, 9, 4, 1) * 0.6 + noise(u, v, 27, 12, 4) * 0.5) * 0.7 + 0.5, e = ss(0, 0.22, u) * ss(1, 0.78, u); return [...mix3([0.3, 0.36, 0.36], [0.86, 0.9, 0.92], ss(0.25, 0.7, k)), ss(0.12, 0.62, k + e * 0.35 - 0.12) * e]; }),
  // water down steps: a skin, clear where it slides and white in strands
  steps: draw('steps', 512, 512, (u, v) => { const k = ss(-0.15, 0.9, noise(u, v, 18, 4, 1) * 0.7 + noise(u, v, 56, 13, 5) * 0.42 + 0.34); return [...mix3([0.07, 0.13, 0.12], [0.8, 0.84, 0.84], k), k * 0.45 + 0.5]; }),
  // a jet: a bundle of threads, clear water between them and white where air is in it, its two edges torn. Never solid: what stands behind it shows
  rope: draw('rope', 128, 512, (u, v) => { const x = Math.abs(2 * u - 1), lump = noise(u, v, 4, 11, 2), long = noise(u, v, 9, 5, 3), fine = noise(u, v, 27, 16, 6), airy = ss(-0.25, 0.6, long * 0.8 + fine * 0.6), rag = ss(0.98, 0.5, x + lump * 0.2 + fine * 0.18) * ss(1, 0.9, x); return [...mix3([0.42, 0.5, 0.52], [0.88, 0.92, 0.93], airy), rag * mix(0.42, 0.95, airy)]; }),
  // what a jet comes apart into: drops drawn out along their fall, each a finger long, and between them a breath of mist. Fine, so that from some way off it is a haze and no scraps
  spray: draw('spray', 256, 1024, (u, v) => { const x = Math.abs(2 * u - 1), big = ss(0.5, 0.8, noise(u, v, 41, 113, 8) + noise(u, v, 5, 9, 4) * 0.3), small = ss(0.42, 0.75, noise(u, v, 87, 211, 5) + noise(u, v, 7, 13, 9) * 0.3) * 0.7, mist = 0.07 + 0.05 * noise(u, v, 4, 7, 2); return [0.84, 0.88, 0.9, Math.max(big * 0.95, small, mist * 1.3) * ss(1, 0.35, x)]; }),
  flecks: draw('flecks', 1024, 512, river(0.92, 0.42)), lace: draw('lace', 1024, 512, river(0.72, 0.68)), white: draw('white', 1024, 512, river(0.5, 0.92)),
  // steam: soft rags, nothing at the card's two sides
  steam: draw('steam', 256, 512, (u, v) => { const rag = noise(u, v, 3, 5, 2) * 0.55 + noise(u, v, 7, 11, 5) * 0.3 + noise(u, v, 17, 27, 9) * 0.15; return [0.82, 0.82, 0.82, ss(0, 0.42, u) * ss(1, 0.58, u) * ss(-0.45, 0.6, rag) * 0.07]; }),
  // a wire, WIRE of its card wide. The smaller sizes of the picture are its mean, so far off it is as faint as it is thin
  wire: draw('wire', 256, 4, (u) => [0.16, 0.155, 0.15, ss(WIRE * 0.62, WIRE * 0.38, Math.abs(u - 0.5))]),
  beam: draw('beam', 128, 256, (u, v) => lightOf(Math.exp(-(((2 * u - 1) / 0.42) ** 2)) * ss(1, 0.8, Math.abs(2 * u - 1)) * (1 - v) ** 2 * ss(0, 0.02, v))),
  shaft: draw('shaft', 128, 256, (u, v) => lightOf(Math.max(0, 1 - (2 * u - 1) ** 2) ** 2 * ss(0, 0.16, v) * ss(1, 0.97, v) * (0.72 + 0.28 * v))),
  air: draw('air', 128, 128, (u, v) => { const x = 2 * u - 1, y = 2 * v - 1, d = Math.hypot(x, y); return lightOf((Math.exp(-14 * Math.hypot(x, Math.max(0, Math.abs(y) - 0.09))) * 0.8 + Math.exp(-4.6 * d) * 0.24) * ss(1, 0.55, d)); }),
  // foam where thrown water strikes a pool: white in the middle, going to pieces outward, nothing at its rim. It lies still
  foam: draw('foam', 512, 512, (u, v) => { const r = Math.hypot(2 * u - 1, 2 * v - 1), lace = noise(u, v, 14, 14, 3) * 0.5 + noise(u, v, 37, 37, 7) * 0.35 + noise(u, v, 90, 90, 9) * 0.2; return [0.8, 0.84, 0.83, ss(0.1, 0.55, Math.exp(-3.2 * r) * 1.5 + lace * 0.55 - 0.12) * ss(1, 0.7, r) * 0.9]; }),
  // froth driven outward from where water strikes: broken lace, nothing at the two sides of its strip
  churn: draw('churn', 256, 512, (u, v) => { const lace = Math.abs(noise(u, v, 5, 7, 4) * 0.6 + noise(u, v, 13, 19, 6) * 0.4), web = ss(0.24, 0.03, lace), lump = ss(-0.1, 0.6, noise(u, v, 4, 6, 9) * 0.6 + noise(u, v, 11, 15, 2) * 0.4); return [0.84, 0.88, 0.87, Math.max(web * 0.6, lump * 0.85) * ss(0, 0.3, u) * ss(1, 0.7, u)]; }),
  // the rings that run out over a pool from where a jet lands: thin pale crests, broken along their length, five to a picture; nothing at the two sides of their strip
  rings: draw('rings', 256, 512, (u, v) => { const bent = v + 0.012 * noise(u, v, 3, 2, 5), c = Math.abs(((bent * 5) % 1 + 1) % 1 - 0.5) * 2, crest = ss(0.7, 0.97, c), part = ss(-0.45, 0.3, noise(u, v, 4, 5, 8) * 0.7 + noise(u, v, 9, 10, 3) * 0.3); return [0.78, 0.86, 0.9, crest * part * 0.42 * ss(0, 0.25, u) * ss(1, 0.75, u)]; }),
  // tubes that glow with heat: sixteen panels round, a dark line between two, less at both ends
  hot: draw('hot', 256, 64, (u, v) => { const q = (u * 16) % 1; return lightOf(ss(0, 0.06, Math.min(q, 1 - q)) * 0.75 * (0.35 + 0.65 * ss(0, 0.22, v) * ss(1, 0.78, v)) + 0.1); }),
  // the clock of the scroll: ten steps of grey, dark to pale, and the first of them red
  clock: draw('clock', 16, 320, (u, v) => rung(v)), clockside: draw('clockside', 320, 16, (u) => rung(u)),
};
const WIRE = 0.07;
module.exports = { PICTURE, VEIL, PERIOD, ACROSS, WIRE, noise, ss, mix3 };
