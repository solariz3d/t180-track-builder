// bc7.js: ONE BLOCK OF BC7, IN WHICHEVER OF ITS EIGHT WAYS HOLDS IT BEST. 4 x 4 dots of r g b a in 16 bytes, a quarter of what they take plain. Dependency-free.
//
//   pack(D, out, o)     D: 64 values, r g b a of 16 dots -> the block at out[o]; gives back how far off it is, squared and summed over the 64
//   unpack(b, o, T)     the block at b[o] back as 64 values, in T (or in a new array)
//
// Microsoft, "BC7 Format" and "BC7 Format Mode Reference" (Direct3D 11). A block is cut into one, two or three parts by one of up to 64 set patterns; each part has two ends and every dot is a step between its part's ends.
//   way   parts  bits of a channel   steps   what for
//   0, 2  three  5, 5                8, 4    three colours in one block, no alpha
//   1, 3  two    7, 8                8, 4    an edge between two surfaces, no alpha: most of a relief map
//   4, 5  one    5 and 6, 7 and 8    4, 8    three channels on one line and the fourth by itself; any channel may be that fourth one
//   6     one    8                   16      what differs mostly in how bright it is
//   7     two    6                   4       an edge, with alpha
// Way 6 is tried first; where it is as good as the bytes themselves the rest is left out. The patterns worth a full try are picked by how far their dots lie off their parts' own lines.
// PATTERNS: which part each dot is in, dot 0 first: TWO as one bit a dot, THREE as one digit of three a dot. FIRST2, FIRST3A, FIRST3B: the dot of the second and third part whose step is written without its highest bit
'use strict';
const TWO = 'cccc 8888 eeee ecc8 c880 feec fec8 ec80 c800 ffec fe80 e800 ffe8 ff00 fff0 f000 f710 8e 7100 8ce 8c 7310 3100 8cce 88c 3110 6666 366c 17e8 ff0 718e 399c aaaa f0f0 5a5a 33cc 3c3c 55aa 9696 a55a 73ce 13c8 324c 3bdc 6996 c33c 9966 660 272 4e4 4e40 2720 c936 936c 39c6 639c 9336 9cc6 817e e718 ccf0 fcc 7744 ee22'.split(' ').map((s) => { const v = parseInt(s, 16); return Uint8Array.from({ length: 16 }, (_, i) => (v >> i) & 1); });
const THREE = '1a64h c34g 7v8v 89adv 2s8 1a508 2kbj4 1a9b4 2k8 5p28 5rk8 1lnxw 4hgmw 5g278 1blwz 1hf8x bz7z 44qk0 69j8 2k9j4 45y9q bo4g lbq 56zu 5g1di 1lqfq 4039c 1s1g 2oj98 3uh28 1bzdm 7q6p cwz 89afv 1aa2z 4szto 5ri0 4xfif 4z8if 1jri4 1fvi4 37gb8 4fg 2pbs8 2jp94 7sqag 3hams 9ysy 37bxq 8a12m sjue 9ojw 8a09q sm92 3ueb8 4aw 3uik8 2jp08 2pe08 1w mxba 8fnlq 3haoq 4cd26'.split(' ').map((s) => Uint8Array.from(parseInt(s, 36).toString(3).padStart(16, '0'), Number));
const first = (s) => Uint8Array.from(s, (c) => parseInt(c, 16)), FIRST2 = first('fffffffffffffffff282288f28228822ff6828ff28222ff66268ff22fffff22f'), FIRST3A = first('33ff83ff88666533338f336a588685ff8f356a8ff3f5ffff3f55585a5a8dfc33'), FIRST3B = first('f883ff38fffffff8f8f3f8f83f6affa8f3faa89a6f8f3668f3ffffffffff3ff8');
const STEPS = { 2: [0, 21, 43, 64], 3: [0, 9, 18, 27, 37, 46, 55, 64], 4: [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64] };
// parts, bits that say the pattern, bits of a colour and of alpha, one shared last bit an end (2: each end its own, 1: one for a part's two), bits of a step
const WAY = [[3, 4, 4, 0, 2, 3], [2, 6, 6, 0, 1, 3], [3, 6, 5, 0, 0, 2], [2, 6, 7, 0, 2, 2], null, null, [1, 0, 7, 7, 2, 4], [2, 6, 5, 5, 2, 2]];
const full = (v, n) => { const u = v << (8 - n); return u | (u >> n); };
// the nearest a value can be written with so many bits, the last of them given (p) or free (-1)
const NEAR = new Map(); for (const n of [4, 5, 6, 7, 8]) for (const p of [-1, 0, 1]) { const t = new Uint8Array(256), all = Array.from({ length: 1 << n }, (_, q) => (p < 0 ? full(q, n) : n < 8 ? full(q * 2 + p, n + 1) : 0)); if (n < 8 || p < 0) for (let v = 0; v < 256; v++) { let least = 999; for (let q = 0; q < all.length; q++) { const d = Math.abs(all[q] - v); if (d < least) { least = d; t[v] = q; } } } NEAR.set(n * 4 + p, { q: t, full: Uint8Array.from(all) }); }
const nearest = (n, p) => NEAR.get(n * 4 + p);

const PAL = new Float64Array(64), MEAN = new Float64Array(4), C = new Float64Array(16), AX = new Float64Array(4), TURN = new Float64Array(4), LO = new Float64Array(4), HI = new Float64Array(4), Q = new Uint8Array(8), F = new Uint8Array(8), AT = new Uint8Array(16), BQ = new Uint8Array(8), BAT = new Uint8Array(16); let P0 = 0, P1 = 0, B0 = 0, B1 = 0;
const byte = (v) => (v <= 0 ? 0 : v >= 255 ? 255 : Math.round(v));

// how the dots of a part lie: MEAN, and the line AX through them; gives back how far off that line they are, squared and summed
function line(D, dots, n, ch) {
  const m = dots.length; for (let c = 0; c < n; c++) { let s = 0; for (let i = 0; i < m; i++) s += D[4 * dots[i] + ch[c]]; MEAN[c] = s / m; }
  let all = 0; for (let a = 0; a < n; a++) for (let b = a; b < n; b++) { let s = 0; for (let i = 0; i < m; i++) { const o = 4 * dots[i]; s += (D[o + ch[a]] - MEAN[a]) * (D[o + ch[b]] - MEAN[b]); } C[4 * a + b] = C[4 * b + a] = s; if (a === b) all += s; }
  let most = 0; for (let c = 1; c < n; c++) if (C[5 * c] > C[5 * most]) most = c; for (let c = 0; c < n; c++) AX[c] = C[4 * most + c]; let l = 0;
  for (let k = 0; k < 8; k++) { l = 0; for (let a = 0; a < n; a++) { let s = 0; for (let b = 0; b < n; b++) s += C[4 * a + b] * AX[b]; TURN[a] = s; l += s * s; } l = Math.sqrt(l); if (!(l > 1e-9)) { for (let a = 0; a < n; a++) AX[a] = 0; return 0; } for (let a = 0; a < n; a++) AX[a] = TURN[a] / l; }
  let along = 0; for (let a = 0; a < n; a++) { let s = 0; for (let b = 0; b < n; b++) s += C[4 * a + b] * AX[b]; along += s * AX[a]; } return Math.max(0, all - along);
}
// LO and HI as they can be written (Q, F, P0, P1), a step for each dot (AT); how far off
function step(D, dots, n, ch, bits, last, steps) {
  const one = (end, o) => { if (!last) { const t = nearest(bits, -1); for (let c = 0; c < n; c++) { Q[o + c] = t.q[byte(end[c])]; F[o + c] = t.full[Q[o + c]]; } return 0; }
    let p = last === 1 ? P0 : 0; if (last === 2) { let least = Infinity; for (let k = 0; k < 2; k++) { const t = nearest(bits, k); let off = 0; for (let c = 0; c < n; c++) off += (t.full[t.q[byte(end[c])]] - end[c]) ** 2; if (off < least) { least = off; p = k; } } }
    const t = nearest(bits, p); for (let c = 0; c < n; c++) { Q[o + c] = t.q[byte(end[c])]; F[o + c] = t.full[Q[o + c]]; } return p; };
  if (last === 1) { let least = Infinity, p = 0; for (let k = 0; k < 2; k++) { const t = nearest(bits, k); let off = 0; for (let c = 0; c < n; c++) off += (t.full[t.q[byte(LO[c])]] - LO[c]) ** 2 + (t.full[t.q[byte(HI[c])]] - HI[c]) ** 2; if (off < least) { least = off; p = k; } } P0 = p; one(LO, 0); one(HI, 4); P1 = p; } else { P0 = one(LO, 0); P1 = one(HI, 4); }
  const W = STEPS[steps], k = W.length; let dd = 0; for (let s = 0; s < k; s++) for (let c = 0; c < n; c++) PAL[4 * s + c] = ((64 - W[s]) * F[c] + W[s] * F[4 + c] + 32) >> 6; for (let c = 0; c < n; c++) dd += (F[4 + c] - F[c]) ** 2;
  let sum = 0; for (let i = 0; i < dots.length; i++) { const o = 4 * dots[i]; let t = 0; if (dd) { for (let c = 0; c < n; c++) t += (D[o + ch[c]] - F[c]) * (F[4 + c] - F[c]); t = (k - 1) * t / dd; } const mid = t <= 0 ? 0 : t >= k - 1 ? k - 1 : Math.round(t); let least = Infinity;
    for (let s = mid ? mid - 1 : 0; s <= mid + 1 && s < k; s++) { let off = 0; for (let c = 0; c < n; c++) { const d = D[o + ch[c]] - PAL[4 * s + c]; off += d * d; } if (off < least) { least = off; AT[i] = s; } } sum += least; }
  return sum;
}
// a part's best two ends: the ends of its line, then twice the two that suit the steps found
function part(D, dots, n, ch, bits, last, steps) {
  line(D, dots, n, ch); let from = Infinity, to = -Infinity; for (let i = 0; i < dots.length; i++) { let t = 0; for (let c = 0; c < n; c++) t += (D[4 * dots[i] + ch[c]] - MEAN[c]) * AX[c]; if (t < from) from = t; if (t > to) to = t; } for (let c = 0; c < n; c++) { LO[c] = MEAN[c] + from * AX[c]; HI[c] = MEAN[c] + to * AX[c]; }
  let least = Infinity; const W = STEPS[steps];
  for (let k = 0; k < 4; k++) {
    const off = step(D, dots, n, ch, bits, last, steps); if (off >= least) break; least = off; BQ.set(Q); BAT.set(AT); B0 = P0; B1 = P1; if (!(least > 0) || k === 3) break;
    let aa = 0, ab = 0, bb = 0; for (let i = 0; i < dots.length; i++) { const b = W[AT[i]] / 64, a = 1 - b; aa += a * a; ab += a * b; bb += b * b; } const det = aa * bb - ab * ab; if (Math.abs(det) < 1e-9) break;
    for (let c = 0; c < n; c++) { let ax = 0, bx = 0; for (let i = 0; i < dots.length; i++) { const b = W[AT[i]] / 64, v = D[4 * dots[i] + ch[c]]; ax += (1 - b) * v; bx += b * v; } LO[c] = Math.min(255, Math.max(0, (ax * bb - bx * ab) / det)); HI[c] = Math.min(255, Math.max(0, (bx * aa - ax * ab) / det)); } }
  return least;
}

const ALL = Uint8Array.from({ length: 16 }, (_, i) => i), RGB = [0, 1, 2], RGBA = [0, 1, 2, 3], cut = (list, n) => list.map((of) => Array.from({ length: n }, (_, k) => ALL.filter((i) => of[i] === k))), CUT2 = cut(TWO, 2), CUT3 = cut(THREE, 3);
const firstOf = (parts, shape, k) => (k === 0 ? 0 : parts === 2 ? FIRST2[shape] : k === 1 ? FIRST3A[shape] : FIRST3B[shape]);
const got = { off: Infinity, way: 0, shape: 0, turn: 0, more: 0, ends: Array.from({ length: 3 }, () => new Uint8Array(8)), last: new Uint8Array(6), at: new Uint8Array(16), at2: new Uint8Array(16) }, now = { ends: Array.from({ length: 3 }, () => new Uint8Array(8)), last: new Uint8Array(6), at: new Uint8Array(16) };

function tryParts(D, way, shape, n) {
  const [parts, , bits, , last, steps] = WAY[way], cuts = parts === 1 ? [ALL] : parts === 2 ? CUT2[shape] : CUT3[shape]; let off = 0;
  for (let k = 0; k < parts; k++) { off += part(D, cuts[k], n, n === 3 ? RGB : RGBA, bits, last, steps); if (off >= got.off) return; now.ends[k].set(BQ); now.last[2 * k] = B0; now.last[2 * k + 1] = B1; for (let i = 0; i < cuts[k].length; i++) now.at[cuts[k][i]] = BAT[i]; }
  got.off = off; got.way = way; got.shape = shape; got.at.set(now.at); got.last.set(now.last); for (let k = 0; k < parts; k++) got.ends[k].set(now.ends[k]);
}
// ways 4 and 5: `turn` 1 to 3: the channel by itself is red, green or blue, and alpha goes with the other two
const TURNED = [[0, 1, 2, 3], [3, 1, 2, 0], [0, 3, 2, 1], [0, 1, 3, 2]].map((c) => [c.slice(0, 3), [c[3]]]);
function tryApart(D, way, turn, more) {
  const [three, one] = TURNED[turn], a = part(D, ALL, 3, three, way === 4 ? 5 : 7, 0, more ? 3 : 2); if (a >= got.off) return; now.ends[0].set(BQ); now.at.set(BAT);
  const b = part(D, ALL, 1, one, way === 4 ? 6 : 8, 0, way === 4 && !more ? 3 : 2); if (a + b >= got.off) return; got.off = a + b; got.way = way; got.turn = turn; got.more = more; got.at.set(now.at); got.at2.set(BAT); got.ends[0].set(now.ends[0]); got.ends[0][3] = BQ[0]; got.ends[0][7] = BQ[4];
}
const rank = Array.from({ length: 64 }, () => 0), order = Array.from({ length: 64 }, (_, i) => i);
function likely(D, cuts, n, count, most) { const ch = n === 3 ? RGB : RGBA; for (let s = 0; s < most; s++) { let off = 0; for (const c of cuts[s]) if (c.length > 2 || n === 4) off += line(D, c, n, ch); rank[s] = off; } return order.slice(0, most).sort((a, b) => rank[a] - rank[b]).slice(0, count); }

const ENOUGH = 64 * 0.4;   // of 255, squared: under this no other way is looked for; a value is a whole number, so a third is lost by rounding alone
function pack(D, out, o) {
  got.off = Infinity; tryParts(D, 6, 0, 4); let solid = true; for (let i = 3; i < 64; i += 4) if (D[i] !== 255) { solid = false; break; }
  if (got.off > ENOUGH) { for (let t = 0; t < 4; t++) { tryApart(D, 5, t, 0); tryApart(D, 4, t, 0); tryApart(D, 4, t, 1); }
    if (solid) { for (const s of likely(D, CUT2, 3, 6, 64)) { tryParts(D, 1, s, 3); tryParts(D, 3, s, 3); } if (got.off > ENOUGH) { const l = likely(D, CUT3, 3, 4, 64); for (const s of l) { if (s < 16) tryParts(D, 0, s, 3); tryParts(D, 2, s, 3); } } } else for (const s of likely(D, CUT2, 4, 6, 64)) tryParts(D, 7, s, 4); }
  write(out, o); return got.off;
}
function write(out, o) {
  const { way, shape, ends, last, at } = got; let bit = 0; out.fill(0, o, o + 16); const put = (v, n) => { for (let k = 0; k < n; k++, bit++) if ((v >> k) & 1) out[o + (bit >> 3)] |= 1 << (bit & 7); }; put(1 << way, way + 1);
  const turned = (e, list, dots, bits, from, to, l) => { for (let c = from; c < to; c++) { const t = e[c]; e[c] = e[4 + c]; e[4 + c] = t; } if (l >= 0) { const t = last[l]; last[l] = last[l + 1]; last[l + 1] = t; } for (const i of dots) list[i] = (1 << bits) - 1 - list[i]; };
  if (way === 4 || way === 5) { const { turn, more, at2 } = got, a = way === 4 && more ? 3 : 2, b = way === 4 && !more ? 3 : 2, e = ends[0]; if (at[0] >> (a - 1)) turned(e, at, ALL, a, 0, 3, -1); if (at2[0] >> (b - 1)) turned(e, at2, ALL, b, 3, 4, -1);
    put(turn, 2); if (way === 4) put(more, 1); for (let c = 0; c < 4; c++) { const n = way === 4 ? (c < 3 ? 5 : 6) : c < 3 ? 7 : 8; put(e[c], n); put(e[4 + c], n); }
    for (const [list, n] of way === 4 && more ? [[at2, 2], [at, 3]] : [[at, a], [at2, b]]) for (let i = 0; i < 16; i++) put(list[i], i ? n : n - 1); return; }
  const [parts, said, colour, alpha, lastOf, steps] = WAY[way], cuts = parts === 1 ? [ALL] : parts === 2 ? CUT2[shape] : CUT3[shape];
  for (let k = 0; k < parts; k++) if (at[firstOf(parts, shape, k)] >> (steps - 1)) turned(ends[k], at, cuts[k], steps, 0, 4, 2 * k);
  put(shape, said); for (let c = 0; c < (alpha ? 4 : 3); c++) for (let k = 0; k < parts; k++) { put(ends[k][c], c < 3 ? colour : alpha); put(ends[k][4 + c], c < 3 ? colour : alpha); }
  for (let k = 0; k < parts; k++) { if (lastOf) put(last[2 * k], 1); if (lastOf === 2) put(last[2 * k + 1], 1); }
  for (let i = 0; i < 16; i++) { let n = steps; for (let k = 0; k < parts; k++) if (i === firstOf(parts, shape, k)) n--; put(at[i], n); }
}

function unpack(b, o, T = new Uint8Array(64)) {
  let bit = 0; const get = (n) => { let v = 0; for (let k = 0; k < n; k++, bit++) v |= ((b[o + (bit >> 3)] >> (bit & 7)) & 1) << k; return v; }; let way = 0; while (way < 8 && !get(1)) way++; if (way === 8) return T.fill(0);
  if (way === 4 || way === 5) { const turn = get(2), more = way === 4 ? get(1) : 0, e = []; for (let c = 0; c < 4; c++) { const n = way === 4 ? (c < 3 ? 5 : 6) : c < 3 ? 7 : 8; e.push([full(get(n), n), full(get(n), n)]); }
    const one = Array.from({ length: 16 }, (_, i) => get(i ? 2 : 1)), n2 = way === 4 ? 3 : 2, two = Array.from({ length: 16 }, (_, i) => get(i ? n2 : n2 - 1)), [col, cw, al, aw] = more ? [two, STEPS[3], one, STEPS[2]] : [one, STEPS[2], two, STEPS[n2]];
    for (let i = 0; i < 16; i++) { const v = e.map(([p, q], c) => { const w = c < 3 ? cw[col[i]] : aw[al[i]]; return ((64 - w) * p + w * q + 32) >> 6; }); if (turn) { const t = v[3]; v[3] = v[turn - 1]; v[turn - 1] = t; } T.set(v, 4 * i); } return T; }
  const [parts, said, colour, alpha, last, steps] = WAY[way], shape = get(said), e = Array.from({ length: parts }, () => [[], []]); for (let c = 0; c < (alpha ? 4 : 3); c++) for (let k = 0; k < parts; k++) for (let j = 0; j < 2; j++) e[k][j].push(get(c < 3 ? colour : alpha));
  const n = colour + (last ? 1 : 0); for (let k = 0; k < parts; k++) { const p = last ? [get(1), 0] : [0, 0]; if (last) p[1] = last === 2 ? get(1) : p[0]; for (let j = 0; j < 2; j++) e[k][j] = e[k][j].map((v) => full(last ? 2 * v + p[j] : v, n)); }
  const W = STEPS[steps], of = parts === 1 ? null : parts === 2 ? TWO[shape] : THREE[shape]; for (let i = 0; i < 16; i++) { let m = steps; for (let k = 0; k < parts; k++) if (i === firstOf(parts, shape, k)) m--; const w = W[get(m)], [p, q] = e[of ? of[i] : 0]; for (let c = 0; c < 4; c++) T[4 * i + c] = c === 3 && !alpha ? 255 : ((64 - w) * p[c] + w * q[c] + 32) >> 6; } return T;
}
module.exports = { pack, unpack, cuts: { TWO, THREE } };
