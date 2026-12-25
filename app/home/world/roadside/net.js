// app/home/world/roadside/net.js: THE NETTING on the rock over the tallest walls: a sheet that hangs close on the face, a rope along its top and the plates that hold it.
// Pure; the form it hands on is told in rail.js. mat 'net': wire to be cut out of the sheet close to (its uv are metres), and only a darker shade on the rock from afar.
//
//   make(line, spots, tools)  { strips, copies }
// It begins where the rock comes out behind the wall's top and goes up as far as loose rock would be caught, never on to a road above.
import { stripping, inSteps, whole } from './lay.js';
import { rock, roomAt, HUNG } from './wall.js';

export const NET = { off: 0.15, high: 7, rows: 8 };   // m: how far off the rock; how far up it over the wall; pieces from foot to top
const AFAR = 150, PLATES = 4, ROPE = 0.05, EVEN = 6;

export const make = (...a) => whole(making(...a));
export function* making(line, spots, tools = {}) {
  const strip = inSteps(tools.strip, stripping), strips = [], plates = [], { nets, walls } = tools.rock || (yield* rock(line, spots)), L = line.length;
  for (const run of nets) for (const w of walls) {
    if (w.side !== run.side) continue; const from = Math.max(run.from, w.from), to = Math.min(run.to, w.to), { side } = run; if (to - from < HUNG) continue;
    const go = (s) => (s >= from - 1e-6 ? s : s + L), land = (s, o) => line.point(s, side, o, 0, 'land')[1] - line.point(s, side, 0)[1];
    // where on the rock it begins and ends, metres out from the tar
    const span = (s) => { const most = roomAt(line, s, side), t = w.top(s); let a = 2.6; while (a < most - 1 && land(s, a) < t - 0.1) a += 0.1; let b = a; while (b < most && land(s, b) < t + NET.high && land(s, b + 0.5) > land(s, b)) b += 0.1; return [a, b]; };
    const n = Math.max(1, Math.round(to - from)), S = []; for (let i = 0; i <= n; i++) { if (i % 8 === 7) yield 'how far up a net goes'; S.push(span(from + (to - from) * i / n)); }
    const mean = (i, e) => { let sum = 0, c = 0; for (let j = Math.max(0, i - EVEN); j <= Math.min(n, i + EVEN); j++) { sum += S[j][e]; c++; } return sum / c; };
    const ends = (s) => { const u = Math.min(n, Math.max(0, (s - from) / (to - from) * n)), i = Math.min(n - 1, Math.floor(u)), f = u - i, b = mean(i, 1) + (mean(i + 1, 1) - mean(i, 1)) * f, a = S[i][0] + (S[i + 1][0] - S[i][0]) * f; return [a, Math.max(b, a + 0.4)]; };
    // off the rock square to its face, not straight up: on a steep face straight up is hardly off it at all
    const off = (s, o, d) => { const e = 0.6, g = (land(s, o + e) - land(s, o - e)) / (2 * e), l = Math.hypot(1, g); return [o - d * g / l, land(s, o) + d / l]; };
    const sheet = (rows, d) => (st) => { const s = go(st.s), [a, b] = ends(s); return Array.from({ length: rows + 1 }, (_, i) => off(s, a + (b - a) * i / rows, i ? d : 0.02)); };
    strips.push({ name: 'net', mat: 'net', seen: [0, AFAR], side, both: true, parts: yield* strip(line, from, to, sheet(NET.rows, NET.off), { side }) }, { name: 'net, far', mat: 'net', seen: [AFAR, Infinity], side, parts: yield* strip(line, from, to, sheet(NET.rows / 2, NET.off), { side, every: 4 }) },
      { name: 'net rope', mat: 'steel', tint: 0.4, seen: [0, AFAR], side, both: true, parts: yield* strip(line, from, to, (st) => { const s = go(st.s), b = ends(s)[1], [o, y] = off(s, b, NET.off); return [[o, y - ROPE / 2], [o + 0.01, y + ROPE / 2]]; }, { side }) });
    const m = Math.max(1, Math.round((to - from) / PLATES)); for (let i = 0; i <= m; i++) { if (i % 16 === 15) yield 'a net\'s plates'; const s = from + (to - from) * i / m, b = ends(s)[1], [x, y, z] = line.point(s, side, b, 0, 'land'), [x1, , z1] = line.point(s, side, b + 1, 0, 'level'); plates.push({ x, y, z, yaw: Math.atan2(z - z1, x1 - x), tall: 1 }); }
  }
  return { strips, copies: plates.length ? [{ name: 'net anchor', mat: 'steel', tint: 0.4, seen: [0, AFAR], model: ANCHOR, at: plates }] : [] };
}

// a short bar out of the rock with a plate's width to it: from 0.2 under the ground to 0.3 over it
const ANCHOR = (() => { const half = [0.04, 0.25, 0.04], position = [], normal = [], index = []; for (let a = 0; a < 3; a++) for (const e of [1, -1]) { const b = (a + 1) % 3, c = (a + 2) % 3, v = position.length / 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = [0, 0, 0]; w[a] = e * half[a]; w[b] = p * half[b]; w[c] = q * half[c]; position.push(w[0], w[1] + 0.05, w[2]); const m = [0, 0, 0]; m[a] = e; normal.push(...m); } index.push(...(e > 0 ? [v, v + 1, v + 2, v, v + 2, v + 3] : [v, v + 2, v + 1, v, v + 3, v + 2])); }
  return { position: new Float32Array(position), normal: new Float32Array(normal), index: new Uint16Array(index) }; })();
