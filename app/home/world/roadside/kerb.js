// app/home/world/roadside/kerb.js: THE KERB: a pale stone edge along the drive and its two circles, and along no other road of the map. Pure; the form it hands on is
// told in rail.js.
//
//   KERBED                    the roads that have one, by name; a road with kerb: true has one too
//   hasKerb(road)             whether this one does
//   make(line, spots, tools)  { strips, copies }
// It runs until it touches another road's tar. Where two kerbs meet, the closed road's takes the corner and the other stops flush against it. Where a road without one
// comes in, it goes down to the road over its last metre. A bridge has its own edge.
import { DRIVE, runs } from '../outside/network.js';
import { stripping, inSteps, whole as through, JUST } from './lay.js';

export const KERBED = ['the drive', 'round the fountain', 'the round place'], WIDE = 0.4, HIGH = 0.14;
const LOW = 1.2, AFAR = 400, STEP = 4, POOL = DRIVE.fountain.r + 1.1, FINE = 0.25;   // m: how long it takes to go down; far from here; between the far kerb's rows (it is less than a pixel high from there); the fountain's pool and its wall, which stand at the tar themselves; how fine the way along is looked at
export const hasKerb = (road) => road.kerb === true || KERBED.includes(road.name);

// how far a place is from a road's tar, less than 0 on it. An open end is cut square
function offTar(road, x, z) {
  let best = Infinity, most = Infinity; const p = road.p; for (let i = 1; i < p.length; i++) { const [ax, az] = p[i - 1], dx = p[i][0] - ax, dz = p[i][1] - az, l2 = dx * dx + dz * dz; if (!l2) continue; const t = ((x - ax) * dx + (z - az) * dz) / l2; if (!road.closed && ((i === 1 && t < 0) || (i === p.length - 1 && t > 1))) continue;
    const u = Math.min(1, Math.max(0, t)), ex = x - ax - dx * u, ez = z - az - dz * u; if (ex * ex + ez * ez <= most) { best = Math.min(best, Math.hypot(ex, ez)); most = best * best * JUST; } }
  return best - road.w / 2;
}

export const make = (...a) => through(making(...a));
export function* making(line, spots, tools = {}) {
  const strip = inSteps(tools.strip, stripping), { road, length: L, closed } = line, strips = []; if (!hasKerb(road)) return { strips, copies: [] };
  const others = [...new Set(line.meets.map((m) => m.road))].filter((r) => r.name !== road.name), turns = closed ? [0, L, -L] : [0];
  for (const side of [1, -1]) {
    // what stops it at a place along: null, 'flush' where something of its own height goes on, 'low' where a bare road comes in
    const stop = (s) => { if (line.bridges.some((b) => turns.some((t) => s + t > b.from && s + t < b.to))) return 'flush';
      for (const o of [0, WIDE]) { const [x, , z] = line.point(s, side, o, 0, 'level'); if (!closed && Math.hypot(x - DRIVE.fountain.at[0], z - DRIVE.fountain.at[1]) < POOL) return 'flush';
        for (const r of others) if (offTar(r, x, z) < (hasKerb(r) && r.closed && !closed ? WIDE : 0) - 1e-6) return hasKerb(r) ? 'flush' : 'low'; } return null; };
    const n = Math.ceil(L / FINE), at = (i) => Math.min(L, i * FINE), hit = []; for (let i = 0; i <= n; i++) { if (i % 16 === 15) yield 'what stops a kerb'; hit.push(stop(at(i))); }
    const edge = (free, shut) => { for (let k = 0; k < 24; k++) { const m = (free + shut) / 2; if (stop(m)) shut = m; else free = m; } return free; };
    const list = []; for (let i = 0; i <= n; i++) { if (hit[i]) continue; let j = i; while (j < n && !hit[j + 1]) j++; list.push({ from: i ? edge(at(i), at(i - 1)) : 0, to: j < n ? edge(at(j), at(j + 1)) : L, a: i ? hit[i - 1] : 'low', b: j < n ? hit[j + 1] : 'low' }); i = j; yield 'where a kerb ends'; }
    if (closed && list.length > 1 && list[0].from === 0 && list[list.length - 1].to === L) { const first = list.shift(), last = list[list.length - 1]; last.to = L + first.to; last.b = first.b; }
    for (const { from, to, a, b } of list) { if (to - from < 0.2) continue; const whole = closed && to - from > L - 1e-6, long = to - from > 2 * LOW + 1, down = [!whole && long && a === 'low', !whole && long && b === 'low'];
      const high = (s) => { const d = s >= from - 1e-6 ? s : s + L; return HIGH * Math.min(down[0] ? (d - from) / LOW : 1, down[1] ? (to - d) / LOW : 1, 1); };
      const near = (st) => { const h = high(st.s), e = Math.min(0.02, h); return [[0, 0], [0, h - e], [0.02, h], [WIDE, h], [WIDE, -0.3, 'land']]; }, far = (st) => { const h = high(st.s); return [[0, 0], [0, h], [WIDE, h]]; };
      const cuts = [from, ...(down[0] ? [from + LOW] : []), ...(down[1] ? [to - LOW] : []), to], lay = function* (section, every = 0) { const parts = []; for (let i = 0; i + 1 < cuts.length; i++) { const off = cuts[i] < L || !closed ? 0 : L; parts.push(...yield* strip(line, cuts[i] - off, cuts[i + 1] - off, section, { side, every })); } return parts; };
      const parts = yield* lay(near); if (!whole) { if (!down[0]) parts.push(face(line, from, side, near, -1)); if (!down[1]) parts.push(face(line, to, side, near, 1)); }
      strips.push({ name: 'kerb', mat: 'stone', seen: [0, AFAR], side, parts }, { name: 'kerb, far', mat: 'stone', seen: [AFAR, Infinity], side, parts: yield* lay(far, STEP) }); }
  }
  return { strips, copies: [] };
}

// the closed face at an end, looking on along the road (way 1) or back (-1)
function face(line, s, side, section, way) {
  const st = line.at(s), sec = section(st, side), p = sec.map(([o, u, k]) => line.point(s, side, o, u, k)), n = p.length, position = new Float32Array(p.flat()), normal = new Float32Array(3 * n), uv = new Float32Array(2 * n), sv = new Float32Array(2 * n), index = [];
  sec.forEach(([o, u], i) => { normal.set([way * st.t[0], 0, way * st.t[1]], 3 * i); uv.set([o, u], 2 * i); sv.set([st.s, side * (st.half + o)], 2 * i); }); for (let i = 1; i + 1 < n; i++) index.push(...(way * side > 0 ? [0, i, i + 1] : [0, i + 1, i]));
  return { position, normal, uv, sv, index: new Uint16Array(index) };
}
