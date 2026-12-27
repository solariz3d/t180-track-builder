// ripples.js: WHAT THE WIND DID, for the game: the hub's ripples (app/home/world/outside/landskin.js `blown`) painted into the one sand picture the land wears close by.
//
//   sandOf(scan) -> { width, height, rgba }     the sand scan (worldskin.js readScan), laid LAID times each way over SIDE metres, with the light on the ripples in it. The same size in dots, so it costs no more
//   looseAt(noise, x, z) -> 0 to 1              where loose sand lies: long tongues down the wind, hard ground between. noise(c, u, v, metres of a repeat): worldskin.js nz
//   SIDE                                        metres the picture covers in the game
//
// A PICTURE THAT REPEATS, where the hub has a sum that never does. The game's shader has no relief for the ground's scans, so the ripples are light and shade, as the noon sun leaves them. Both runs of waves
// go a whole number of times into the picture each way, so its edges meet. What hides the repeat is the Shaders Patch (index.js, ground b): it lays the picture shifted by one of eight amounts, by a
// noise fifty repeats wide, and fades from one to the next. It never turns or mirrors it (read in its compiled shaders), so the ripples keep one way everywhere.
// Which ground has them at all is the mask's to say: worldskin.js skinAt lays this scan only where the sand is loose.
'use strict';
const SIDE = 12, LAID = 4;
// one run: waves across the picture each way, their height over their length (the hub's own), how much of it
const FINE = { n: [33, 73], steep: 0.012 / 0.15 }, BROAD = { n: [2, 4], steep: 0.09 / 2.6 };
// painted light stays as it is at every hour, and in the hub the ripples are all but gone under a high sun. So it is the light of a sun half way up, 50 degrees in the south, which is -z. By the hub's lowest noon, 21, they were three times as deep
const SUN = [0, 0.766, -0.643], SKY = 0.30, HOLLOW = 0.04, CURVE = 2.2, FADED = 0.55;   // FADED: how much of them is painted, for the sun the game has is steeper still

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// a wave's height, -0.5 to 0.5, and its slope for a steepness of one: gentle up the wind's side, steep down the lee
const LEE = 0.72, wave = (p) => { const f = p - Math.floor(p), up = f < LEE, w = up ? LEE : 1 - LEE, a = Math.PI * (up ? f : f - LEE) / w; return up ? [-0.5 * Math.cos(a), Math.PI * 0.5 / w * Math.sin(a)] : [0.5 * Math.cos(a), -Math.PI * 0.5 / w * Math.sin(a)]; };

function sandOf(scan, noise) {
  const { width: W, height: H } = scan; if (W !== H || W % LAID || W < 8 * Math.hypot(...FINE.n)) throw new Error(`ripples: a sand of ${W} by ${H} dots cannot hold them`);
  const rgba = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, v = (j + 0.5) / H, nz = (c, a = 0) => noise(c, u + a, v + a), slope = [0, 0]; let tone = 0;
    const run = ({ n, steep }, bend, k) => { const [h, s] = wave(u * n[0] + v * n[1] + bend), l = Math.hypot(...n); tone += h * k; slope[0] += s * steep * k * n[0] / l; slope[1] += s * steep * k * n[1] / l; };
    run(BROAD, nz(0, 0.4) * 2.0 + nz(3, 0.6) * 0.3, smoothstep(0.25, 0.65, nz(1, 0.15)) * 0.9 + 0.1);   // a low wave stands out from the air, so none runs far
    run(FINE, nz(0) * 4.5 + nz(1) * 1.6, smoothstep(0.22, 0.66, nz(3) * 0.5 + nz(1, 0.3) * 0.5) * 1.1 + 0.05);   // here strong, there nearly gone: a real ripple runs a metre or two and breaks off
    const l = Math.hypot(slope[0], 1, slope[1]), lit = Math.max(0, (SUN[1] - slope[0] * SUN[0] - slope[1] * SUN[2]) / l), k = ((SKY + (1 - SKY) * lit / SUN[1]) * (1 + tone * HOLLOW)) ** (FADED / CURVE);   // the game puts the stored numbers through that power
    // the scan's own grain, a dot for LAID x LAID of its
    const o = 4 * (j * W + i), sum = [0, 0, 0]; for (let b = 0; b < LAID; b++) for (let a = 0; a < LAID; a++) { const q = 4 * (((j * LAID + b) % H) * W + (i * LAID + a) % W); for (let c = 0; c < 3; c++) sum[c] += scan.rgba[q + c]; }
    for (let c = 0; c < 3; c++) rgba[o + c] = Math.max(0, Math.min(255, Math.round(sum[c] / LAID ** 2 * k)));
  }
  return { width: W, height: H, rgba };
}

// landskin.js `lies`, number for number, without what keeps it off stones, clay and damp soil: that is the caller's
function looseAt(noise, x, z) {
  const u = (x * 0.45 + z * 0.89) / 138, v = (x * 0.89 - z * 0.45) / 45;
  return smoothstep(0.34, 0.62, noise(0, u, v, 45) * 0.45 + noise(2, u, v, 45) * 0.25 + noise(3, x / 310, z / 310, 310) * 0.30);
}
// PALE CLAY IN THE LAND (landskin.js `clay`): fine grit, and a few thin cracks, a quarter darker, where one of two slow noises passes nought; each runs a few metres, breaks off, and turns sharply. The clay's own scan is a net of cracks every hand's breadth, which the hub never lays there.
// scan: the grit; flat: one even dot more or less. Its cells go a whole number of times into SIDE metres
const CELLS = [7, 5], CRACK = { wide: 0.016, dark: 0.26 };
function clayOf(scan, lattice) {
  const { width: W, height: H } = scan, rgba = new Uint8Array(W * H * 4), fade = (t) => t * t * t * (t * (t * 6 - 15) + 10), mean = [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < scan.rgba.length; i += 4) s += scan.rgba[i]; return s / (W * H); });
  const noise = (n, seed, u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, g = (p, q) => { const t = lattice((i + p) % n, (j + q) % n, seed) * 2 * Math.PI; return Math.cos(t) * (a - p) + Math.sin(t) * (b - q); }, s = fade(a), t = fade(b), top = g(0, 0) + (g(1, 0) - g(0, 0)) * s, low = g(0, 1) + (g(1, 1) - g(0, 1)) * s; return top + (low - top) * t; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const u = (i + 0.5) / W, v = (j + 0.5) / H, bend = noise(29, 3, u, v) * 0.016 + noise(83, 4, u, v) * 0.006, runs = smoothstep(-0.02, 0.22, noise(6, 5, u, v)), near = Math.min(...CELLS.map((n, k) => Math.abs(noise(n, k, u + bend, v - bend)))), crack = (1 - smoothstep(0, CRACK.wide, near)) * CRACK.dark * runs, k = (1 - crack) ** (1 / CURVE), o = 4 * (j * W + i);
    const sum = [0, 0, 0]; for (let b = 0; b < LAID; b++) for (let a = 0; a < LAID; a++) { const q = 4 * (((j * LAID + b) % H) * W + (i * LAID + a) % W); for (let c = 0; c < 3; c++) sum[c] += scan.rgba[q + c]; }
    for (let c = 0; c < 3; c++) rgba[o + c] = Math.max(0, Math.min(255, Math.round((mean[c] + (sum[c] / LAID ** 2 - mean[c]) * 0.5) * k))); }
  return { width: W, height: H, rgba };
}
// THE FLOOR OF THE DRY LAKE (areas/base/ground.js `lake`, its numbers): clay that dried from the top, in plates a few steps wide, each split again, a wide crack every dozen metres, and dust in the low places where the small ones
// are lost. As light over the clay's own colour. PLATES metres each way hold a whole number of each kind, so its edges meet; the patch hides the repeat, as the ripples'. noise(c, u, v): as sandOf's
const PLATES = 27.6, WIDE = 2, STEP = 12, SMALL = 45;
function lakeOf(noise, lattice, S = 2048) {
  const rgba = new Uint8Array(S * S * 4), dot = PLATES / S, lerp = (a, b, t) => a + (b - a) * t, n2 = (c, k, u, v, o = 0) => (noise(c, u * k + o, v * k + o * 1.7) - 0.5) * 2;
  const cover = (d, w) => clamp01((d + w) / dot + 0.5) - clamp01((d - w) / dot + 0.5), DUST = [0.98, 0.88, 0.81];
  // the plain split into n cells each way: [how far to the nearest border, in cells; a number of the cell's own]
  const cells = (n, seed, u, v) => { const x = u * n, y = v * n, ci = Math.floor(x), cj = Math.floor(y), fx = x - ci, fy = y - cj, wrap = (i) => ((i % n) + n) % n, at = (i, j) => [i + 0.1 + 0.8 * lattice(wrap(ci + i), wrap(cj + j), seed) - fx, j + 0.1 + 0.8 * lattice(wrap(ci + i), wrap(cj + j), seed + 1) - fy]; let best = 9, to = null, oi = 0, oj = 0, edge = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const r = at(i, j), d = r[0] * r[0] + r[1] * r[1]; if (d < best) { best = d; to = r; oi = i; oj = j; } }
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) { const r = at(oi + i, oj + j), qx = r[0] - to[0], qy = r[1] - to[1], l = Math.hypot(qx, qy); if (l > 0.01) edge = Math.min(edge, ((to[0] + r[0]) * qx + (to[1] + r[1]) * qy) / 2 / l); } return [edge, lattice(wrap(ci + oi), wrap(cj + oj), seed + 2)]; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = (i + 0.5) / S, v = (j + 0.5) / S, bu = (n2(0, 7, u, v) * 0.16 + n2(1, 6, u, v, 0.2) * 0.05 + n2(2, 8, u, v, 0.4) * 0.03) / PLATES, bv = (n2(1, 7, u, v, 0.5) * 0.16 + n2(2, 5, u, v, 0.7) * 0.05 + n2(0, 23, u, v, 0.1) * 0.03) / PLATES;
    const G = cells(WIDE, 11, u + 3 * bu, v + 3 * bv), A = cells(STEP, 21, u + bu, v + bv), B = cells(SMALL, 31, u + bu, v + bv), blown = n2(0, 1, u, v, 0.3) + n2(3, 2, u, v) * 0.4, open = n2(1, 1, u, v, 0.6), gap = n2(2, 3, u, v), fray = n2(3, 9, u, v) * 0.5;
    const dG = G[0] * PLATES / WIDE, dA = A[0] * PLATES / STEP, dB = B[0] * PLATES / SMALL, wA = Math.max(0.12, open * 0.6 + gap * 0.35 + 0.55) * 0.03 * smoothstep(0.95, 0.4, blown), wB = Math.max(0, gap * 0.8 + open * 0.5 + 0.42) * 0.0125 * smoothstep(0.6, 0.12, blown), curl = smoothstep(0.35, -0.25, blown);
    const lies = smoothstep(0.1, 0.42, blown + fray * 0.35 + smoothstep(0.16, 0, dA) * 0.12), rim = 1 + curl * (0.07 * Math.exp(-Math.max(0, dA - wA) / 0.05) + 0.06 * Math.exp(-Math.max(0, dB - wB) / 0.02)), tone = (1 + (A[1] - 0.5) * 0.13 + (B[1] - 0.5) * 0.11 * (1 - lies) + (G[1] - 0.5) * 0.075) * rim;
    const dark = (1 - cover(dA, wA) * 0.56) * (1 - cover(dB, wB) * 0.42) * (1 - cover(dG, Math.max(0, open * 0.022 + gap * 0.012 + 0.022)) * 0.5) * (1 - smoothstep(0.55 + fray * 0.4, 0, dG) * 0.08), o = 4 * (j * S + i);
    for (let c = 0; c < 3; c++) rgba[o + c] = Math.max(0, Math.min(255, Math.round(150 * (lerp(tone, DUST[c], lies * 0.62) * dark) ** (1 / CURVE)))); }
  return { width: S, height: S, rgba };
}
module.exports = { sandOf, clayOf, lakeOf, looseAt, SIDE, PLATES };
