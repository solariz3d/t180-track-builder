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
// the hub's noon: the sun 21 degrees up in the south, which is -z, and the sky's share of the light on flat sand
const SUN = [0, 0.3675, -0.93], SKY = 0.30, HOLLOW = 0.12, CURVE = 2.2, FADED = 1.4;   // FADED: how much stronger they are painted, for where the patch fades from one shift to the next two sets lie over each other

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
    run(FINE, nz(0) * 4.5 + nz(1) * 1.6, smoothstep(0.22, 0.66, nz(3) * 0.5 + nz(1, 0.3) * 0.5) * 0.9 + 0.3);   // here strong, there nearly gone: a real ripple runs a metre or two and breaks off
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
module.exports = { sandOf, looseAt, SIDE };
