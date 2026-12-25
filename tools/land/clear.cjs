'use strict';
// tools/land/clear.cjs: IS ANY TAR UNDER THE GROUND? Asked of a finished land before it is kept (hub-land.cjs), of everything the hub's cars drive on. Every height is asked of the file that
// owns it, so a road, a way, a pad or a flat added there is looked at here with no word more. What it cannot know of is a NEW kind: a track with a file of its own wants its few lines in KINDS.
//   clear(heightAt)   -> [{ what, way, metre, x, z, deep }], the deepest first; empty when nothing lies under. heightAt(x, z): the land AS DRAWN (land.js parseLand's `at`), not the shape before
//                     its tiles, whose coarser triangles can come up through a road the shape itself is clear of. metre: along the way (on level ground, from its middle); deep: m of ground
//                     over the tar at the worst place across it there. One row for each place along a way, not one for each point across
//   looked()          { kind: how many points }, so that a kind that has gone empty is seen
//   KINDS             [{ what, room, places() -> [{ way, metre, x, z, y }] }]     room: m the ground may stand over the tar before it counts. y: a height, or null for a road that has none of
//                     its own and lies on the land as it comes. Such a road is never under the ground, it is carried over whatever was heaped on it: it counts where the ground
//                     stands higher than it could have climbed to from either side (CLIMB)
const at = '../../app/home/world/', D = require(at + 'outside/drift_line.js'), C = require(at + 'outside/circuit_line.js'), RL = require(at + 'outside/roadline.js'), NET = require(at + 'outside/network.js'), { JOINS } = require(at + 'hub/roads_joins.js');
const P = require(at + 'areas/plan.js'), LINKS = require(at + 'areas/links.js'), PITS = require(at + 'areas/circuit_pits/layout.js');
const ACROSS = [-1, -0.5, 0, 0.5, 1], EACH = 4, GRID = 10, RIM = 8, CLIMB = 0.25;   // shares of half the width; m along a road between two places; m between two on level ground, and in from its edge; the steepest a road without heights lies on the land

const mix = (a, b, t) => a + (b - a) * t;
// a line's points across, at its own points and between them so that none is further than EACH from the next. of(i, t, v): the tar's height on piece i, t along it, v m to its right
function along(way, p, half, of) {
  const out = []; let s = 0; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = [p[i], p[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!l) continue; const n = Math.ceil(l / EACH), last = i + 2 === p.length;
    for (let k = 0; k < n + (last ? 1 : 0); k++) { const t = k / n; for (const c of ACROSS) { const v = c * half(i, t), x = mix(a[0], b[0], t) - (b[1] - a[1]) / l * v, z = mix(a[1], b[1], t) + (b[0] - a[0]) / l * v; out.push({ way, metre: s + l * t, x, z, v, y: of(i, t, v, x, z, s + l * t) }); } } s += l; }
  return out;
}
function road(R) {
  const decks = NET.BRIDGES.filter((b) => b.road === R.name);
  return along(R.name, R.p, () => R.w / 2, (i, t, v, x, z, s) => { if (R.y) return mix(R.y[i], R.y[i + 1], t) + (R.lean ? RL.fallAt(mix(R.lean[i], R.lean[i + 1], t), v) : 0); const b = decks.find((q) => s > q.from && s < q.to); return b ? b.deck : null; });
}
// level ground { x, z, w, d } or { x, z, r } in a place's own frame, looked at from RIM m in: the foot of the rock it is cut into, or of a mouth, stands on its very edge; y: a height, or own x, z to one
function level(way, place, q, y, but = () => false) {
  const out = [], a = Math.max(0, (q.r || q.w / 2) - RIM), b = Math.max(0, (q.r || q.d / 2) - RIM), n = Math.max(1, Math.ceil(2 * a / GRID)), m = Math.max(1, Math.ceil(2 * b / GRID));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = mix(-a, a, i / n), v = mix(-b, b, j / m), lx = q.x + u, lz = q.z + v; if ((q.r && Math.hypot(u, v) > a) || but(lx, lz)) continue; const [x, z] = P.toWorld(place, lx, lz); out.push({ way, metre: Math.hypot(u, v), x, z, y: typeof y === 'function' ? y(lx, lz) : y }); }
  return out;
}
const MAP = { x: 0, z: 0, heading: 90 };   // the map's own axes, as a place

const KINDS = [
  { what: 'drift track', room: 0.05, places: () => D.WAYS.flatMap((W) => along(W.name, W.p, (i, t) => mix(W.half[i], W.half[i + 1], t), (i, t, v, x, z) => D.topOf(W, x, z))) },
  { what: 'race circuit', room: 0.05, places: () => { const Q = C.layCircuit(RL.layRoad); return along('the lap', Q.p, (i, t) => mix(Q.w[i], Q.w[i + 1], t) / 2, (i, t, v) => mix(C.tarAt(Q, i, v), C.tarAt(Q, i + 1, v), t)); } },
  { what: 'road', room: 0.3, places: () => NET.ROADS.filter((R) => R.y).flatMap(road) },
  { what: 'road on the land', room: 0.5, places: () => [...NET.ROADS, ...JOINS].filter((R) => !R.y).flatMap(road) },
  { what: 'flat', room: 0.5, places: () => NET.FLATS.flatMap((f) => { const [a, b] = f.slope || [0, 0]; return level(f.name, f, { x: 0, z: 0, w: f.w, d: f.d }, (x, z) => f.y + a * x + b * z); }) },
  { what: 'yard', room: 0.5, places: () => [
    ...[...Object.values(P.AREAS), ...Object.values(P.BESIDE)].flatMap((A) => (A.pads || []).flatMap((q) => level(A.name, A, q, q.y))),
    ...Object.entries(D.LEVEL).flatMap(([name, q]) => level(`drift track, ${name}`, MAP, { ...q, x: -q.x, z: q.z }, q.y)),
    ...[['substation', LINKS.SUBSTATION], ['town yard', LINKS.TOWN_YARD]].flatMap(([name, q]) => level(name, q, { x: 0, z: 0, w: q.w, d: q.d }, q.y)),
    ...((q, T, A) => level('circuit pits', A, { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, w: q.x1 - q.x0, d: q.z1 - q.z0 }, A.y))(PITS.PAD, PITS.TUNNEL, P.BESIDE.circuit_pits)] },
];
let known = null; const all = () => (known ||= KINDS.map((k) => ({ ...k, list: k.places() })).map((k) => { if (!k.list.length) throw new Error(`clear: no ${k.what} was found to look at`); return k; }));
const looked = () => Object.fromEntries(all().map((k) => [k.what, k.list.length]));

function clear(heightAt) {
  const ground = (q) => { const h = heightAt(q.x, q.z); if (!Number.isFinite(h)) throw new Error(`clear: the land has no height at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} (${q.way})`); return h; }, worst = new Map();
  const tell = (k, q, deep) => { if (!(deep > k.room)) return; const key = `${k.what}|${q.way}|${q.metre}${q.v === undefined ? `|${q.x}|${q.z}` : ''}`, o = worst.get(key); if (!o || deep > o.deep) worst.set(key, { what: k.what, way: q.way, metre: q.metre, x: q.x, z: q.z, deep }); };
  for (const k of all()) {
    const free = new Map(); for (const q of k.list) if (q.y === null || k.what === 'road on the land') { if (!free.has(q.way)) free.set(q.way, []); free.get(q.way).push(q); } else tell(k, q, ground(q) - q.y);
    // how high the road could have come at each place along it, from the lowest ground on either side; a deck is as high as it is
    for (const list of free.values()) { const g = list.map(ground), n = ACROSS.length, m = list.length / n, line = Array.from({ length: m }, (_, i) => list[i * n + 2].y ?? g[i * n + 2]), s = (i) => list[i * n].metre;
      for (let i = 1; i < m; i++) line[i] = Math.min(line[i], line[i - 1] + CLIMB * (s(i) - s(i - 1))); for (let i = m - 2; i >= 0; i--) line[i] = Math.min(line[i], line[i + 1] + CLIMB * (s(i + 1) - s(i)));
      list.forEach((q, i) => tell(k, q, g[i] - line[Math.floor(i / n)])); }
  }
  return [...worst.values()].sort((a, b) => b.deep - a.deep);
}
module.exports = { clear, looked, KINDS };
