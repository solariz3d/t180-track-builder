// tools/hub-grounds.cjs: makes app/home/world/outside/grounds.bin, the soft map of the desert floor, from the table in grounds.js and the baked land. Some seconds.
//   node tools/hub-grounds.cjs [picture.png]     run it after a change of the table, and after tools/hub-land.cjs. The picture is the map as colours, to look at
// A ground gives way to the next over hundreds of metres: its edge is bent by slow drift, and runs out along the dry washes. The washes are the land's own: where rain would run.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
(async () => {
  const G = await import('../app/home/world/outside/grounds.js'), { driftPixels } = await import('../app/home/world/outside/landskin.js'), { openedLand } = require('../app/test/landfile.js'), land = openedLand(), { HALF, N, KINDS_N, MOST, GROUNDS } = G, CELL = 2 * HALF / N;
  const hash = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = f(x - i), b = f(y - j); return ((hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b) * 2 - 1; };
  const drift = (x, y, s, n = 4) => { let v = 0, a = 0.55; for (let o = 0; o < n; o++, a *= 0.5, x *= 2.03, y *= 2.03) v += noise(x, y, s + o) * a; return v; }, step = (a, b, x) => f(Math.max(0, Math.min(1, (x - a) / (b - a))));
  const X = (i) => (i + 0.5) * CELL - HALF, H = new Float32Array(N * N), slope = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = land.at(X(i), X(j));
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; slope[k] = Math.hypot(H[k + 1] - H[k - 1], H[k + N] - H[k - N]) / (2 * CELL); }
  // WHERE RAIN WOULD RUN: from the edges inward, always on from the lowest point reached so far, so a hollow is crossed at its lip; then every point hands its rain to the one it was reached from.
  // A levelled floor gets slow drift of a metre or two, or its washes would run dead straight
  const F = H.map((h, k) => h + drift((k % N) / 26, Math.floor(k / N) / 26, 11) * 2.4 + drift((k % N) / 5, Math.floor(k / N) / 5, 31, 2) * 0.5), to = new Int32Array(N * N).fill(-1), seen = new Uint8Array(N * N), order = new Int32Array(N * N), heap = []; let n = 0;
  const less = (a, b) => F[a] < F[b], push = (v) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && less(heap[c], heap[m])) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  for (let k = 0; k < N * N; k++) { const i = k % N, j = (k / N) | 0; if (!i || !j || i === N - 1 || j === N - 1) { seen[k] = 1; push(k); } }
  const steps = [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1];
  while (heap.length) { const k = pop(); order[n++] = k; const i = k % N, j = (k / N) | 0; for (const s of steps) { const q = k + s; if (q < 0 || q >= N * N || seen[q] || Math.abs(q % N - i) > 1 || Math.abs(((q / N) | 0) - j) > 1) continue; seen[q] = 1; to[q] = k; F[q] = Math.max(F[q], F[k] + 1e-4); push(q); } }
  const rain = new Float32Array(N * N).fill(1); for (let k = n - 1; k >= 0; k--) { const q = order[k]; if (to[q] >= 0) rain[to[q]] += rain[q]; }
  let wash = new Float32Array(N * N); for (let k = 0; k < N * N; k++) wash[k] = step(Math.log(90), Math.log(4200), Math.log(rain[k])) * 0.75 + (rain[k] > 90 ? 0.25 : 0);
  const soft = (v) => { const o = new Float32Array(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; o[k] = v[k] * 0.36 + (v[k - 1] + v[k + 1] + v[k - N] + v[k + N]) * 0.12 + (v[k - N - 1] + v[k - N + 1] + v[k + N - 1] + v[k + N + 1]) * 0.04; } return o; };
  const bed = soft(wash); let round = bed; for (let q = 0; q < 14; q++) round = soft(round);   // round: how near a wash is

  // the drift picture as the card reads it, between its points
  const D = driftPixels(), noise4 = (u, v) => { const x = (u - Math.floor(u)) * 256 - 0.5, y = (v - Math.floor(v)) * 256 - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, at = (p, q, c) => D[(((q + 256) % 256) * 256 + (p + 256) % 256) * 4 + c]; return [0, 1, 2, 3].map((c) => ((at(i, j, c) * (1 - a) + at(i + 1, j, c) * a) * (1 - b) + (at(i, j + 1, c) * (1 - a) + at(i + 1, j + 1, c) * a) * b) / 255); };
  // A FAINT SHARE of bare slab (up to an eighth) is painted into the colours here and costs the card nothing; from there to a quarter it goes over to the shader's own, sharper one
  const drawn = (s) => (s <= 0.12 ? 0 : Math.min(s, (s - 0.12) * 2)), SAND = [0.625, 0.33, 0.187], cut = (s) => (s < 0.015 ? 0 : s);
  const list = Object.values(GROUNDS), A = new Uint8Array(N * N * 4), B = new Uint8Array(KINDS_N * KINDS_N * 4), S = new Uint8Array(N * N * 4), R = N / KINDS_N, by = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i, x = X(i), z = X(j), wet = Math.min(1, round[k] * 3), up = step(0.05, 0.35, slope[k]);
    const bx = x + drift(x / 1500, z / 1500, 51) * 620 + drift(x / 260, z / 260, 61, 3) * 150, bz = z + drift(x / 1500, z / 1500, 71) * 620 + drift(x / 260, z / 260, 81, 3) * 150;
    let sum = 0.10, lean = [0.10, 0.10, 0.10], kind = [0.02, 0, 0, 0], w0 = 0.05;   // a tenth of the common sand is everywhere: between two grounds one comes through it
    for (const g of list) { let w = 0; for (const [gx, gz, r] of g.at) w = Math.max(w, Math.exp(-((Math.hypot(bx - gx, bz - gz) / (r * (1 + 0.22 * wet - 0.18 * up))) ** 2) * 1.3)); w *= w; sum += w; w0 += w * g.wash; for (let c = 0; c < 3; c++) lean[c] += w * g.lean[c]; kind[0] += w * g.bush; kind[1] += w * g.streak; kind[2] += w * g.slab; kind[3] += w * g.paint; }
    const edge = step(7450, 6500, Math.max(Math.abs(x), Math.abs(z))), tone = 1 + drift(x / 900, z / 900, 91) * 0.10, warm = drift(x / 1300, z / 1300, 101) * 0.05;
    const own = G.bakedAt(noise4, x, z), bare = kind[2] / sum * edge, rest = own.slab * (bare - drawn(bare)) * G.SLAB_K, a = bed[k] * (w0 / sum) * edge * (1 - up);
    for (let c = 0; c < 3; c++) { const l = 1 + (lean[c] / sum * tone * (1 + warm * (1 - c)) - 1) * edge; A[k * 4 + c] = by((l * (1 - rest) + G.SLAB[c] / SAND[c] * rest) * 256 / MOST); }
    A[k * 4 + 3] = by(a * 255); S[k * 4] = by(cut(kind[0] / sum * edge) * Math.min(1, own.stand + a * 0.5) * 255);   // the bushes' share, and how thick they stand here
    if (i % R === 0 && j % R === 0) { const o = ((j / R) * KINDS_N + i / R) * 4; for (let c = 1; c < 4; c++) B[o + c] = by((c === 2 ? drawn(bare) : cut(kind[c] / sum * edge)) * 255); } }
  const pressed = (d, m, from, to) => Buffer.concat(Array.from({ length: to - from }, (_, n) => { const o = Buffer.alloc(m * m); for (let i = 0, v = 0; i < m * m; i++) { const q = d[i * 4 + from + n]; o[i] = (q - v) & 255; v = q; } return o; }));
  const file = path.join(__dirname, '../app/home/world/outside/grounds.bin'), out = zlib.gzipSync(Buffer.concat([pressed(A, N, 0, 4), pressed(S, N, 0, 1), pressed(B, KINDS_N, 1, 4)]), { level: 9 }); fs.writeFileSync(file, out); console.log(`${file}: ${out.length} bytes`);
  if (process.argv[2]) { const raw = Buffer.alloc(N * (N * 3 + 1)), sand = [0.625, 0.33, 0.187], pale = [1.16, 1.24, 1.30], srgb = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = (j * N + i) * 4, shade = 1 - 0.55 * step(0.1, 0.9, slope[k / 4]); for (let c = 0; c < 3; c++) raw[j * (N * 3 + 1) + 1 + i * 3 + c] = by(srgb(Math.min(1, sand[c] * A[k + c] / 256 * MOST * (1 + (pale[c] - 1) * A[k + 3] / 255) * shade))); }
    const crc = (b) => { let c = ~0; for (const v of b) { c ^= v; for (let q = 0; q < 8; q++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; }, chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, head = Buffer.alloc(13); head.writeUInt32BE(N); head.writeUInt32BE(N, 4); head.set([8, 2, 0, 0, 0], 8);
    fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])); }
})().catch((e) => { console.error(e); process.exit(1); });
