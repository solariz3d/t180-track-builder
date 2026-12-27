// app/home/world/areas/mine/line.js: THE NARROW LINE from the mine down to its dock: where it runs, how high, and what carries it. No ground is cut for it: it never goes under the land,
// it lies on a low bank where the land is near and on timber where a wash falls away under it.
//   lay(ground, pts, { grade })  -> { p: [{ x, y, z, s, h, tx, tz }], L, at(s) }   a point a metre. y: the underside of the sleepers; h: over the land; at(s): { x, y, z, yaw, tilt }. start: the height it sets out at
//   track(w, ground, T, breathe)      its bank, sleepers and rails          trestle(w, ground, T, breathe)      the timber        stop(w, T, s, dir)      the buffer at an end
//   one(w, node, o)      a thing of the mine's own from Blender (tools/blender/props_mine/mine.py)          tin(w, wears, wide, high, x, y, z)     a corrugated sheet
//   beam, sweep, within                       a squared timber between two points; a skin over a row of rings; a frame to work in with pauses
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { stand } from '../../props/made.js';

export const GAUGE = 0.9, RAIL = 0.25;   // m between the rails; the rail's top over the sleepers' underside
const HIGH = 1.9, UP = new THREE.Vector3(0, 1, 0);   // m over the land from which it stands on timber

// what is made in Blender. foot: what is built with hangs in the air or runs into the ground anyhow, so no sand is blown on it from its own middle (kit/baked.js); what stands on the land says so
export const SET = { file: 'props_mine/mine.glb', sheet: 'props_mine/mine', at: 26 };
export function one(w, node, { foot = -1e4, ...o } = {}) { const was = w.foot; w.foot = foot; stand(w, SET, node, { seen: 'timber', ...o }); w.foot = was; return w; }
export const tin = (w, wears, wide, high, x, y, z) => one(w, wears === 'rusted' ? 'tin_b' : 'tin_a', { x, y, z, size: [wide / 0.95, high / 2.4, 1], seen: wears === 'rusted' ? 'tin' : 'grey' });

// a rough stone, wide along x and deep along z, its foot at y; no two neighbours are the same
export const stone = (w, x, y, z, wide, high, deep, turn = 0) => one(w, `block_${'abc'[Math.floor((Math.abs(Math.sin(x * 9.7 + z * 31.3 + y * 5.1) * 4375.85) % 1) * 2.999)]}`, { x, y, z, turn, size: [wide, high / 0.3, deep / 0.5], seen: 'sand' });

// a squared timber is a baulk drawn out to its length, a thin one a board; no two neighbours are the same. Where nothing can be stood (no raise()), and in any other stuff, a plain box
const FLAT = [new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)), new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))].map((m) => new THREE.Quaternion().setFromRotationMatrix(m)), turnOf = (q) => { const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return { ry: e.y, rx: e.x, rz: e.z }; };
export function beam(w, wears, a, b, t = 0.2, d = t) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), v = B.clone().sub(A), L = v.length(); if (L < 1e-4) return w; const q = new THREE.Quaternion().setFromUnitVectors(UP, v.normalize()), x = (A.x + B.x) / 2, y = (A.y + B.y) / 2, z = (A.z + B.z) / 2;
  if (wears === 'timber' && w.stands) { const k = Math.abs(Math.sin(x * 12.99 + y * 4.1 + z * 78.2) * 43758.5) % 1 < 0.5 ? 'a' : 'b', thin = Math.min(t, d), wide = Math.max(t, d); if (wide < thin * (thin < 0.06 ? 1.8 : 2.6)) return one(w, `baulk_${k}`, { x, y, z, turn: turnOf(q), size: [t / 0.3, L / 3.6, d / 0.3] });
    q.multiply(FLAT[t > d ? 0 : 1]); const up = new THREE.Vector3(0, thin / 2, 0).applyQuaternion(q); return one(w, `board_${k}`, { x: x + up.x, y: y + up.y, z: z + up.z, turn: turnOf(q), size: [wide / 0.28, thin / 0.05, L / 2.4] }); }
  return w.put(wears, new THREE.BoxGeometry(t, L, d).applyQuaternion(q).translate(x, y, z)); }
// rings: [[x, y, z], ...] each, counter-clockwise seen from behind; shut: the section closes on itself
export function sweep(w, wears, rings, { shut = true } = {}) { const pos = [], n = rings[0].length; for (let k = 0; k + 1 < rings.length; k++) { const a = rings[k], b = rings[k + 1]; for (let i = 0; i < (shut ? n : n - 1); i++) { const j = (i + 1) % n; pos.push(...a[i], ...a[j], ...b[j], ...a[i], ...b[j], ...b[i]); } }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return w.put(wears, g); }

// w.at for work that takes a breath on the way
export async function within(w, x, y, z, turn, fn) { const was = w.m.clone(); let m = null; w.at(x, y, z, turn, () => { m = w.m.clone(); }); w.m.copy(m); try { await fn(); } finally { w.m.copy(was); } }

export function lay(ground, pts, { grade = 0.022, start = -Infinity } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.round(c.getLength()), q = c.getSpacedPoints(n), L = c.getLength(), step = L / n;
  const dir = q.map((_, i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); return [(b.x - a.x) / l, (b.z - a.z) / l]; });
  const land = q.map((v, i) => Math.max(...[-1.1, 0, 1.1].map((o) => ground(v.x + dir[i][1] * o, v.z - dir[i][0] * o)))), least = land.map((v, i) => (i ? v + 0.1 : Math.max(v + 0.1, start))); let y = [...least];
  for (let i = 1; i <= n; i++) y[i] = Math.max(y[i], y[i - 1] - grade * step); for (let i = n - 1; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - grade * step);
  for (let r = 0; r < 60; r++) y = y.map((v, i) => Math.max(least[i], (y[Math.max(0, i - 1)] + 2 * v + y[Math.min(n, i + 1)]) / 4));
  const p = q.map((v, i) => ({ x: v.x, z: v.z, y: y[i], s: i * step, h: y[i] - ground(v.x, v.z), tx: dir[i][0], tz: dir[i][1] }));
  const at = (s) => { const u = Math.min(n - 1e-6, Math.max(0, s / step)), i = Math.floor(u), t = u - i, a = p[i], b = p[i + 1], m = (k) => a[k] + (b[k] - a[k]) * t; return { x: m('x'), y: m('y'), z: m('z'), h: m('h'), yaw: Math.atan2(m('tx'), m('tz')), tilt: -Math.atan((b.y - a.y) / step) }; };
  // the stretches on timber: { from, to } as numbers of points; a dip shorter than 8 m is filled
  const spans = []; for (let i = 0; i <= n; i++) if (p[i].h > HIGH) { const l = spans[spans.length - 1]; if (l && i - l.to < 8) l.to = i; else spans.push({ from: i, to: i }); }
  return { p, L, step, at, spans: spans.filter((s) => s.to - s.from >= 8) };
}
const side = (v, u, y) => [v.x + v.tz * u, y, v.z - v.tx * u];   // u metres to the line's left

export async function track(w, ground, T, breathe = async () => {}) {
  const inSpan = (i) => T.spans.some((s) => i > s.from + 1 && i < s.to - 1); let run = [];
  const bank = () => { if (run.length > 1) sweep(w, 'gravel', run.map((v) => { const o = 1.0 + Math.max(0, v.h) * 1.25, foot = (u) => Math.min(v.y - 0.02, ground(v.x + v.tz * u, v.z - v.tx * u)) - 0.12; return [side(v, 0.95, v.y + 0.09), side(v, -0.95, v.y + 0.09), side(v, -o - 0.35, foot(-o - 0.35)), side(v, o + 0.35, foot(o + 0.35))]; })); run = []; };
  for (let i = 0; i < T.p.length; i++) { if (inSpan(i) || T.p[i].h > HIGH + 0.3) { bank(); continue; } if (!run.length || i % 2 === 0 || inSpan(i + 1) || i === T.p.length - 1) run.push(T.p[i]); if (run.length > 40) { const last = T.p[i]; if (run[run.length - 1] !== last) run.push(last); bank(); run.push(last); await breathe(); } } bank(); await breathe();
  // sleepers, no two quite alike, here and there one gone; from afar one dark band is all of it
  const N = Math.floor(T.L / 0.72); for (let k = 0; k <= N; k++) { const j = Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1; if (j < 0.03 && !T.p[Math.min(T.p.length - 1, Math.round(k * 0.72 / T.step))].h > HIGH) continue; const q = T.at(k * 0.72); w.fine(() => w.at(q.x, q.y, q.z, { ry: q.yaw + (j - 0.5) * 0.08, rx: q.tilt }, () => one(w, 'sleeper', { x: (j - 0.5) * 0.08, size: [(1.62 + 0.16 * j) / 1.66, 1, 1] }))); if (k % 25 === 24) await breathe(); }
  const pts = T.p.filter((_, i) => i % 2 === 0 || i === T.p.length - 1); for (const k of [-1, 1]) { const u = k * GAUGE / 2; w.fine(() => sweep(w, 'rusted', pts.map((v) => [side(v, u - 0.03, v.y + 0.14), side(v, u + 0.03, v.y + 0.14), side(v, u + 0.03, v.y + RAIL), side(v, u - 0.03, v.y + RAIL)]))); }
  w.afar(() => sweep(w, 'brown', T.p.filter((_, i) => i % 6 === 0 || i === T.p.length - 1).map((v) => [side(v, 0.75, v.y + 0.2), side(v, -0.75, v.y + 0.2)]), { shut: false })); await breathe();
}

export async function trestle(w, ground, T, breathe = async () => {}) {
  for (const { from, to } of T.spans) { const n = Math.max(2, Math.round((to - from) * T.step / 4.5)), s0 = from * T.step, len = (to - from) * T.step, tops = [];
    for (let k = 0; k <= n; k++) { const s = s0 + len * k / n, q = T.at(s), c = Math.cos(q.yaw), e = Math.sin(q.yaw), end = k === 0 || k === n, low = (u) => ground(q.x + u * c, q.z - u * e) - q.y; tops.push(q);
      w.at(q.x, q.y, q.z, q.yaw, () => {
        if (end) { const d = Math.min(low(-1.3), low(0), low(1.3)) - 0.5; w.box('sandstone', 3.0, -0.42 - d, 0.9, 0, d, 0); return; }   // it springs from a block of stone at each end
        beam(w, 'timber', [-1.5, -0.57, 0], [1.5, -0.57, 0], 0.3); const foot = (top, lean) => { let u = top, y = low(u); for (let r = 0; r < 4; r++) { u = top + Math.sign(top) * lean * (-0.7 - y); y = low(u); } return [u, y - 0.4]; }, posts = [[-1.25, 0.2], [-0.42, 0.03], [0.42, 0.03], [1.25, 0.2]].map(([u, lean]) => { const [x, y] = foot(u, lean); beam(w, 'timber', [u, -0.7, 0], [x, y, 0], 0.27); return { u, x, y, on: (Y) => u + (x - u) * (Y + 0.7) / (y + 0.7) }; });
        const A = posts[0], B = posts[3], deep = -0.7 - Math.max(A.y, B.y), tiers = Math.max(1, Math.round(deep / 3.2)); for (let t = 0; t < tiers; t++) { const a = -0.8 - (deep - 0.6) * t / tiers, b = -0.8 - (deep - 0.6) * (t + 1) / tiers; if (deep > 1.8) for (const [m, z] of [[1, 0.17], [-1, -0.17]]) beam(w, 'timber', [m > 0 ? A.on(a) : B.on(a), a, z], [m > 0 ? B.on(b) : A.on(b), b, z], 0.2, 0.07); if (t) for (const z of [-0.17, 0.17]) beam(w, 'timber', [A.on(a) - 0.2, a, z], [B.on(a) + 0.2, a, z], 0.2, 0.08); }
      }); if (k % 2) await breathe(); }
    // two baulks under each rail, and a plank to walk on along one side with a wire to hold
    const on = (q, u, y) => [q.x + Math.cos(q.yaw) * u, q.y + y, q.z - Math.sin(q.yaw) * u]; for (let k = 0; k < n; k++) { const a = tops[k], b = tops[k + 1]; for (const u of [-0.45, 0.45]) beam(w, 'timber', on(a, u, -0.21), on(b, u, -0.21), 0.3, 0.42); if ((k * 7) % 11 !== 5) w.fine(() => beam(w, 'timber', on(a, 1.22, 0.16), on(b, 1.22, 0.16), 0.36, 0.05));
      w.fine(() => { beam(w, 'timber', on(a, 1.42, -0.6), on(a, 1.42, 1.15), 0.09); w.tube('grey', [on(a, 1.42, 1.08), on({ ...a, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 0.09, z: (a.z + b.z) / 2 }, 1.42, 1.08), on(b, 1.42, 1.08)], 0.01, 3); }); } await breathe(); }
}
// a stack of sleepers and two bent rails: the line ends here. dir: 1 it comes from the smaller s, -1 from the larger
export function stop(w, T, s, dir = 1) { const q = T.at(s); w.at(q.x, q.y, q.z, q.yaw + (dir < 0 ? Math.PI : 0), () => { for (let i = 0; i < 4; i++) for (const z of i % 2 ? [0.25, 0.95] : [0.6]) for (const q of i % 2 ? [0] : [-0.36, -0.12, 0.12, 0.36]) { const h = i % 2 ? 0.75 : 0.95, y = 0.22 + i * 0.2; beam(w, 'timber', [-h, y, z + q], [h, y, z + q], 0.2, 0.23); } for (const u of [-0.45, 0.45]) { beam(w, 'rusted', [u, 0.2, -1.1], [u, 1.12, 0.1], 0.07, 0.11); beam(w, 'rusted', [u, 1.1, 0.1], [u, 0.2, 1.3], 0.07, 0.11); } w.box('old red', 1.7, 0.3, 0.16, 0, 0.92, 0.02); }); return w; }
