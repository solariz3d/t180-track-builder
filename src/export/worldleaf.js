// worldleaf.js: THE HUB'S OWN LEAVES, CUT TO THEIR OUTLINE. The hub draws each on a card and cuts it in the shader (hub/garden_leaf.js cutOf): egg-shaped, a strap or a heart, each in its own green. Here every kind and
// green is a cell of one picture with holes, and a card's uv lies in its cell.
//
//   cellOf(kind, tone, sky)   which cell. kind, tone, sky: garden_leaf.js aLeaf's first three        uvIn(cell, u, v) -> [u, v]        leafPicture() -> { width, height, rgba }
'use strict';
const TONES = [0.15, 0.5, 0.85, 0.96, 1.25, 1.75], SIDE = 8, DOTS = 128, PAD = 3;   // the greens; over 0.93 a leaf yellows, over 1 it is a dry country's
const clamp = (t) => Math.min(1, Math.max(0, t)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055));
const cellOf = (kind, tone, sky) => { let n = 0; TONES.forEach((t, i) => { if (tone > 1 ? t > 1 && (TONES[n] <= 1 || Math.abs(t - tone) < Math.abs(TONES[n] - tone)) : t <= 1 && (tone > 0.93 ? t > 0.93 : t < 0.93 && Math.abs(t - tone) < Math.abs(TONES[n] - tone))) n = i; }); return n + SIDE * (2 * Math.min(2, Math.max(0, Math.round(kind))) + (sky < 0.6 ? 1 : 0)); };
const uvIn = (cell, u, v) => { const x = cell % SIDE, y = Math.floor(cell / SIDE), k = (DOTS - 2 * PAD) / DOTS, q = (t) => PAD / DOTS + clamp(t) * k; return [(x + q(u)) / SIDE, 1 - (y + 1 - q(v)) / SIDE]; };
// how far inside its outline a place on a card is: x 0 at the middle, 1 at the card's side; y from its foot to its tip
function inside(kind, x, y) {
  if (kind === 0) return Math.max(0, Math.sin(y ** 0.85 * Math.PI)) ** 0.8 * (1 - Math.abs(Math.sin(y * 38)) * 0.07) - x;
  if (kind === 1) return ss(0, 0.1, y) * (1 - y ** 5) - x;
  return Math.max(0, Math.sin((y * 0.85 + 0.15) * Math.PI)) ** 0.6 * ((1 - ss(0, 0.16, y)) * 0.25 + 1) * ss(0, 0.1, y + x * 0.12) - x;
}
function leafPicture() {
  const N = SIDE * DOTS, rgba = new Uint8Array(N * N * 4);
  for (let kind = 0; kind < 3; kind++) for (let dim = 0; dim < 2; dim++) for (let t = 0; t < TONES.length; t++) { const tone = TONES[t], x0 = t * DOTS, y0 = (2 * kind + dim) * DOTS;
    const wet = mix(mix([0.012, 0.03, 0.012], [0.04, 0.062, 0.02], tone), [0.07, 0.06, 0.022], tone > 0.93 ? 0.7 : 0), grey = 0.3 * wet[0] + 0.6 * wet[1] + 0.1 * wet[2], hue = tone > 1 ? mix([0.075, 0.088, 0.042], [0.2, 0.2, 0.105], tone - 1) : mix(wet, [1.11, 1.08, 0.7].map((q) => q * grey), 0.35);
    for (let j = 0; j < DOTS; j++) for (let i = 0; i < DOTS; i++) { const u = clamp((i + 0.5 - PAD) / (DOTS - 2 * PAD)), y = clamp((DOTS - 0.5 - j - PAD) / (DOTS - 2 * PAD)), x = Math.abs(u - 0.5) * 2, near = Math.abs((((y * 7 - x * 1.7) % 1) + 1) % 1 - 0.5);
      const vein = 1 + (1 - ss(0, 0.05, x)) * 0.35 + (1 - ss(0, 0.07, near)) * 0.14, c = mix(hue.map((q) => q * vein * (0.6 + 0.4 * y)), [0.17, 0.125, 0.085], 0.08).map((q) => q * (dim ? 0.62 : 1)); rgba.set([...c.map(srgb), inside(kind, x, y) > 0 ? 255 : 0], 4 * ((y0 + j) * N + x0 + i)); } }
  return { width: N, height: N, rgba };
}
module.exports = { cellOf, uvIn, leafPicture, inside, TONES, SIDE, DOTS };
