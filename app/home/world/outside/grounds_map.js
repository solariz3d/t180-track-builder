// app/home/world/outside/grounds_map.js: the numbers of the desert floor's map (grounds.js): how large it is, how its file is unpacked, and the bushes. Sums only, no three.js:
// grounds_worker.js runs it beside the page, and tools/hub-grounds.cjs writes the file by the same sizes.
export const HALF = 7680, N = 1024, KINDS_N = 512, MOST = 2;   // m; points a side of the colours and the bushes' share, and of the other shares; the most a colour may be multiplied by
export const LAYER = N * N * 4, BYTES = N * N * 5 + KINDS_N * KINDS_N * 3;   // a layer of the picture; the file, unpacked
export const plain = () => { const all = new Uint8Array(3 * LAYER); new Uint32Array(all.buffer, 0, N * N).fill(0x00808080); return all; };   // no lean, no pattern: the common sand

// the file keeps each channel by itself and each point as its step from the one before: it presses to a fraction. First the colours' four, then the bushes' share, then the three small ones
export function unpack(b, all) { if (b.length !== BYTES) throw new Error(`the grounds: ${b.length} bytes, not ${BYTES}: run tools/hub-grounds.cjs`);
  for (let c = 0; c < 5; c++) for (let i = 0, v = 0, o = c * N * N, t = c < 4 ? c : LAYER; i < N * N; i++, t += 4) all[t] = v = (v + b[o + i]) & 255;
  const m = N / KINDS_N; for (let c = 1; c < 4; c++) for (let i = 0, v = 0, o = 5 * N * N + (c - 1) * KINDS_N * KINDS_N; i < KINDS_N * KINDS_N; i++) { v = (v + b[o + i]) & 255; const t = LAYER + (Math.floor(i / KINDS_N) * m * N + (i % KINDS_N) * m) * 4 + c; for (let q = 0; q < m; q++) for (let w = 0; w < m; w++) all[t + (q * N + w) * 4] = v; } }

// bushes as they look from above: discs strewn over a square that repeats, small ones (r) and large (g); the picture's own smaller sizes thin them to a tone far off
export function bushes(all) { let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let c = 0; c < 2; c++) for (let k = 0; k < (c ? 1500 : 5600); k++) { const x = rnd() * N, y = rnd() * N, r = (c ? 2.6 : 1.3) * (0.6 + rnd() * rnd() * 1.6), v = 150 + rnd() * 105;
    for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) { const q = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(i - x, j - y))) * v, o = 2 * LAYER + (((j + N) % N) * N + (i + N) % N) * 4 + c; all[o] = Math.max(all[o], q); } } }
