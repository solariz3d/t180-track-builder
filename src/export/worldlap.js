// worldlap.js: THE RACE CIRCUIT'S AND THE DRIFT TRACK'S TAR, WITH ALL THAT IS PAINTED AND WORN ON IT. The hub draws it with one shader (areas/circuit/laid.js tarOf) that asks each point for eight numbers.
// Here the same sums are drawn once, on one picture, and the tar is cut along the lines where one part of that picture ends and the next begins.
//
//   lapPieces(piece)   piece: worldplace.js's, with lap [across from the middle, along, half its width, where the worn line runs] and wear [rubber, braking, kerb, beside the tar], four numbers a point each.
//                      -> [piece] with uvs into lapSkin's picture. Nothing is moved: cut along straight lines, the tar is the tar it was
//   lapSkin()          { colour, mask }: columns side by side; it repeats every LONG metres along the track. mask: red the tar's own grain, green the sand's
//   EDGE, WORN, LEVELS the white line's strip, m from the tar's edge inward; how far the worn strip reaches either side of the worn line, m; how black it is, a column each. The game cannot be told a number a point,
//                      so the black goes by steps, a tenth of its whole each
'use strict';
const LONG = 51.2, W = 2048, H = 2048, EDGE = 0.5, WORN = 4.5, KERB = 1.2, LINE = { from: 0.1, wide: 0.15 };   // LONG: whole kerb blocks (3.2 m the pair). KERB: areas/circuit/ribbon.js; LINE: laid.js
const LEVELS = [0, 0.2, 0.4, 0.6, 0.8, 1], BRAKE = [0.35, 0.65, 1], PAD = 4;
// columns, in dots: where each begins and how wide it is
const COL = { edge: [0, 128], plain: [128, 128], kerb: [1696, 160], sand: [1856, 192] }; LEVELS.forEach((_, i) => { COL[`worn${i}`] = [256 + 160 * i, 160]; }); BRAKE.forEach((_, i) => { COL[`brake${i}`] = [1216 + 160 * i, 160]; });
const SPAN = { edge: [0, EDGE], plain: [0, 1], kerb: [0, KERB], sand: [0, 1] }, spanOf = (c) => SPAN[c] || [-WORN, WORN];
const uOf = (c, t) => { const [x, w] = COL[c], [a, b] = spanOf(c), k = Math.min(1, Math.max(0, (t - a) / (b - a))); return (x + PAD + k * (w - 2 * PAD)) / W; };

const clamp = (t) => Math.min(1, Math.max(0, t)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), srgb = (v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055));
const TAR = [[0.082, 0.080, 0.079], [0.128, 0.120, 0.110]], BLACK = [0.024, 0.024, 0.025], WHITE = [0.62, 0.61, 0.58], RED = [0.44, 0.035, 0.028], PALE = [0.62, 0.57, 0.46], SAND = [0.45, 0.27, 0.175];
// where they brake: [from, how long, how far beside the worn line], m; a pair of streaks each
const STREAKS = [[1, 22, -0.9], [9, 30, 0.5], [18, 15, 1.1], [27, 21, -0.3], [36, 13, 0.8]];
function lapSkin() {
  const d = require('./worldskin.js').drift(), rgba = new Uint8Array(W * H * 4), sands = new Uint8Array(W), nz = (u, v, c) => { const x = ((u % 1) + 1) % 1 * 256, y = ((v % 1) + 1) % 1 * 256, i = x | 0, j = y | 0, a = x - i, b = y - j, at = (p, q) => d[4 * (((q & 255) << 8) + (p & 255)) + c] / 255; return ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b - 0.5) * 2; };
  for (const [name, [x0, w]] of Object.entries(COL)) { const [a, b] = spanOf(name), dx = (b - a) / (w - 2 * PAD), covers = (x, half) => clamp((half - Math.abs(x)) / dx + 0.5), level = /^worn(\d)/.exec(name), brake = /^brake(\d)/.exec(name);
    for (let i = 0; i < w; i++) { const t = a + clamp((i + 0.5 - PAD) / (w - 2 * PAD)) * (b - a); if (name === 'sand') sands[x0 + i] = 255;
      for (let y = 0; y < H; y++) { const s = (1 - (y + 0.5) / H) * LONG, along = s / LONG, broad = nz(t / 23, 2 * along, 1), drawn = nz(t / 6 + 0.3, along, 2); let c;
        const tar = (off) => mix(TAR[0], TAR[1], ss(1.5, 4.4, Math.abs(off)) * 0.75).map((q) => q * (1 + broad * 0.12));
        if (name === 'edge') { c = mix(tar(4.4), WHITE.map((q) => q * (0.9 + broad * 0.12)), covers(t - LINE.from - LINE.wide / 2, LINE.wide / 2)); }
        else if (name === 'plain') c = tar(4.4);
        else if (name === 'kerb') { const wave = ss(-0.02, 0.02, Math.sin(2 * Math.PI * s / 3.2)), step = s / 0.8 % 1; c = mix(RED, PALE, wave).map((q) => q * (ss(0, 0.09, step) * 0.35 + 0.65) * (0.95 + broad * 0.14)); }
        else if (name === 'sand') c = SAND.map((q) => q * (1 + broad * 0.16));
        else { const rubber = level ? LEVELS[+level[1]] : 0.8, worn = clamp(Math.exp(-((t / 1.45) ** 2)) * rubber * (drawn * 0.45 + 0.9)); let streak = 0;
          if (brake) for (const [from, long, beside] of STREAKS) { const f = (s - from) / long; if (f > 0 && f < 1) streak = Math.max(streak, ss(0.17, 0.06, Math.abs(Math.abs(t - beside) - 0.79)) * ss(0, 0.2, f) * ss(1, 0.7, f)); }
          c = mix(tar(t), BLACK, Math.max(worn * 0.78, streak * (brake ? BRAKE[+brake[1]] : 0) * 0.85)); }
        rgba.set([...c.map(srgb), 0], 4 * (y * W + x0 + i)); } } }
  const w = W / 4, mask = new Uint8Array(w * 4 * 4); for (let y = 0; y < 4; y++) for (let x = 0; x < w; x++) { const s = sands[4 * x + 1]; mask.set([255 - s, s, 0, 0], 4 * (y * w + x)); }
  return { colour: { width: W, height: H, rgba }, mask: { width: w, height: 4, rgba: mask } };
}

const nearest = (list, v) => list.reduce((b, q, i) => (Math.abs(q - v) < Math.abs(list[b] - v) ? i : b), 0);
function lapPieces(p) {
  const { positions: P, normals: N, lap: L, wear: R, indices: I } = p; if (!L || !R || L.length !== R.length || L.length / 4 !== P.length / 3) throw new Error('worldlap: a piece of the track without its eight numbers a point');
  const out = { P: [], N: [], U: [], I: [] }, ids = new Map(), read = (q) => [P[3 * q], P[3 * q + 1], P[3 * q + 2], N[3 * q], N[3 * q + 1], N[3 * q + 2], L[4 * q], L[4 * q + 1], L[4 * q + 2], L[4 * q + 3]], V = 6, S = 7, HALF = 8, WAY = 9;
  // the part of a polygon where f is at least nought
  const part = (poly, f) => { const o = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], x = f(a), y = f(b); if (x >= -1e-6) o.push(a); if ((x > 1e-6 && y < -1e-6) || (x < -1e-6 && y > 1e-6)) { const t = x / (x - y); o.push(a.map((v, k) => v + (b[k] - v) * t)); } }); return o; };
  const lay = (poly, col, t) => { if (poly.length < 3) return; const ix = poly.map((q) => { const key = `${col},${q[0].toFixed(3)},${q[1].toFixed(3)},${q[2].toFixed(3)},${q[S].toFixed(2)}`; let k = ids.get(key); if (k === undefined) { ids.set(key, k = out.P.length / 3); out.P.push(q[0], q[1], q[2]); out.N.push(q[3], q[4], q[5]); out.U.push(uOf(col, t(q)), q[S] / LONG); } return k; });
    for (let k = 1; k + 1 < ix.length; k++) if (ix[0] !== ix[k] && ix[k] !== ix[k + 1] && ix[0] !== ix[k + 1]) out.I.push(ix[0], ix[k], ix[k + 1]); };
  for (let i = 0; i < I.length; i += 3) { const v = [I[i], I[i + 1], I[i + 2]], poly = v.map(read), mean = (k) => (R[4 * v[0] + k] + R[4 * v[1] + k] + R[4 * v[2] + k]) / 3, g = poly[0][V] + poly[1][V] + poly[2][V] < 0 ? -1 : 1, e = (q) => q[HALF] - g * q[V], off = (q) => q[V] - q[WAY];
    if (mean(3) > 0.5) { const past = (q) => -e(q), kerb = Math.max(...v.map((q) => R[4 * q + 2])) > 0.04 && poly.every((q) => past(q) <= KERB + 0.02); if (kerb) lay(poly, 'kerb', past); else lay(poly, 'sand', () => 0.5); continue; }
    lay(part(poly, (q) => EDGE - e(q)), 'edge', e); const rest = part(poly, (q) => e(q) - EDGE); if (rest.length < 3) continue; const brake = mean(1), col = brake > 0.2 ? `brake${nearest(BRAKE, brake)}` : `worn${nearest(LEVELS, mean(0))}`;
    lay(part(rest, (q) => off(q) - WORN), 'plain', () => 0.5); lay(part(rest, (q) => -WORN - off(q)), 'plain', () => 0.5); lay(part(part(rest, (q) => WORN - off(q)), (q) => off(q) + WORN), col, off); }
  const { lap, wear, ...more } = p; return out.I.length ? [{ ...more, positions: new Float32Array(out.P), normals: new Float32Array(out.N), uvs: new Float32Array(out.U), indices: Uint32Array.from(out.I) }] : [];
}
module.exports = { lapPieces, lapSkin, LONG, EDGE, WORN, KERB, LEVELS, COL, W, H };
