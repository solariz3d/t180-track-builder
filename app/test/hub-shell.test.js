// hub-shell.test.js: node --test app/test/hub-shell.test.js. The hub's concrete (app/home/world/hub/shell_geo.js, shell.js), read back from its vertices:
// every column runs into solid rib with no air at its head, the pillars reach the ring they carry, and nothing solid stands in the gate.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const NS = [1, 7, 14, 18];
let Z, G;
test.before(async () => { Z = await import('../home/world/hub/sizes.js'); G = await import('../home/world/hub/shell_geo.js'); });

const made = new Map();   // each geometry once for each count
const geo = (n, name) => { const k = n + name; if (!made.has(k)) { const S = Z.hubSizes(n); made.set(k, { S, p: G[name](S).attributes.position.array }); } return made.get(k); };
// the heights at which the upright line through (x, z) meets a triangle
function hits(p, x, z) { const out = [];
  for (let i = 0; i < p.length; i += 9) { const ax = p[i], az = p[i + 2], bx = p[i + 3], bz = p[i + 5], cx = p[i + 6], cz = p[i + 8];
    if ((ax > x && bx > x && cx > x) || (ax < x && bx < x && cx < x) || (az > z && bz > z && cz > z) || (az < z && bz < z && cz < z)) continue;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < 0 || v < 0 || u + v > 1) continue;
    out.push(u * p[i + 1] + v * p[i + 4] + (1 - u - v) * p[i + 7]); }
  return out.sort((a, b) => a - b); }
const shaft = (p, c) => { const q = []; for (let i = 0; i < p.length; i += 3) if (p[i + 1] > 1 && p[i + 1] < 3.72 && Math.hypot(p[i] - c.x, p[i + 2] - c.z) < 1) q.push([p[i], p[i + 1], p[i + 2]]); return q; };

// how far along (dx, dz) from (x, y, z) the last face within 1 m stands: the solid's own side, past any beam's face buried inside it (0: none)
function reach(p, tris, x, y, z, dx, dz) { let best = 0;
  for (const i of tris) { const e = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], f = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const hx = -dz * f[1], hy = dz * f[0] - dx * f[2], hz = dx * f[1], a = e[0] * hx + e[1] * hy + e[2] * hz; if (Math.abs(a) < 1e-9) continue;
    const s = [x - p[i], y - p[i + 1], z - p[i + 2]], u = (s[0] * hx + s[1] * hy + s[2] * hz) / a; if (u < -1e-6 || u > 1 + 1e-6) continue;
    const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (dx * q[0] + dz * q[2]) / a; if (v < -1e-6 || u + v > 1 + 1e-6) continue;
    const t = (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / a; if (t > best && t < 1) best = t; }
  return best; }

test('every column\'s whole head runs into solid rib: at every height up to the soffit the rib is as wide as the column under it', () => { for (const n of NS) { const { S, p } = geo(n, 'frameGeo');
  for (const c of S.columns) { const pts = shaft(p, c), er = [Math.cos(c.a), Math.sin(c.a)], et = [-er[1], er[0]], [al, ac] = c.ring === 'well' ? [et, er] : [er, et]; assert.ok(pts.length >= 8, `${n} cars: no column at ${c.a}`);
    const near = []; for (let i = 0; i < p.length; i += 9) if (Math.hypot(p[i] - c.x, p[i + 2] - c.z) < 4) near.push(i);
    const seen = new Set(); for (const [x, , z] of pts) { const s = ((x - c.x) * al[0] + (z - c.z) * al[1]) * 0.97, w = ((x - c.x) * ac[0] + (z - c.z) * ac[1]) * 0.97, key = s.toFixed(3) + w.toFixed(3); if (seen.has(key)) continue; seen.add(key);
      for (const y of [4.2, 5.2, 6.3, 6.7, 7.05]) { const d = reach(p, near, c.x + s * al[0], y, c.z + s * al[1], Math.sign(w) * ac[0], Math.sign(w) * ac[1]);
        assert.ok(d >= Math.abs(w), `${n} cars, ${c.ring} column at ${c.a.toFixed(3)}, ${y} m up: rib ${d.toFixed(3)}, column ${Math.abs(w).toFixed(3)}`); } } } } });

test('a column stays inside the circle the lanes were cleared for, and no rib hangs lower than the head room over a lane', () => { for (const n of NS) { const { S, p } = geo(n, 'frameGeo');
  for (const c of S.columns) for (const [x, y, z] of shaft(p, c)) assert.ok(Math.hypot(x - c.x, z - c.z) <= S.colR + 1e-6, `${n} cars: ${Math.hypot(x - c.x, z - c.z)} at ${y}`);
  for (let i = 0; i < p.length; i += 3) { if (p[i + 1] > Z.HEAD) continue; const r = Math.hypot(p[i], p[i + 2]); assert.ok(r < S.loop.r0 || r > S.loop.r1, `${n} cars: ${p[i + 1].toFixed(2)} m over the loop`); } } });

test('nothing under the slab reaches into the opening or above the soffit', () => { for (const n of NS) { const { S, p } = geo(n, 'frameGeo');
  for (let i = 0; i < p.length; i += 3) { const r = Math.hypot(p[i], p[i + 2]); assert.ok(r > S.openR - 1e-3, `${r}`); assert.ok(p[i + 1] <= S.ceil + 1e-6 || r < S.openR + 1e-3, `${p[i + 1]} at ${r}`); } } });

test('a pillar carries the ring: its head meets the underside, inside the ring\'s width, slimmest at the foot', () => { const { S, p: ring } = geo(14, 'ringGeo'), R = S.lower, f = G.pillarOutline(-2.55, R.r1 - 0.75 - R.pillarR);
  const p = G.pillarGeo(R.y0, f).attributes.position.array; let top = -9, lo = 9, hi = -9; for (let i = 0; i < p.length; i += 3) { top = Math.max(top, p[i + 1]); lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); }
  assert.ok(top >= R.y0 && top < R.y0 + 0.1, `head at ${top}`); assert.ok(R.pillarR + lo > R.r0 && R.pillarR + hi < R.r1 - 0.5);
  let head = 0; for (let i = 0; i < p.length; i += 3) if (p[i] > hi - 0.02) head = Math.max(head, p[i + 1]); assert.ok(R.y0 - head < 0.1, `its full width stops ${(R.y0 - head).toFixed(2)} m under the ring`);
  const a = R.pillars[3], under = hits(ring, R.pillarR * Math.cos(a), R.pillarR * Math.sin(a)).filter((y) => y > 1); assert.ok(Math.abs(under[0] - R.y0) < 0.02, `the ring's underside at ${under}`);
  let was = 0; for (let t = 0; t <= 1.001; t += 0.05) { const [i, o, w] = f(t); assert.ok(o - i >= was - 1e-9 && w > 0.15); was = o - i; } });

test('the gate stands open 14 m, from the ground to the lintel', () => { for (const n of NS) { const S = geo(n, 'ringGeo').S, c = Math.cos(S.gate.a), s = Math.sin(S.gate.a);
  for (const name of ['ringGeo', 'gateGeo', 'frameGeo']) { const { p } = geo(n, name); for (let i = 0; i < p.length; i += 3) { const along = p[i] * c + p[i + 2] * s, across = -p[i] * s + p[i + 2] * c;
    if (along > S.gate.r0 && Math.abs(across) < 6.999 && p[i + 1] > 0.01) assert.ok(p[i + 1] >= S.gate.lintelY0 - 1e-6, `${n} cars, ${name}: ${p[i + 1].toFixed(2)} m up, ${across.toFixed(2)} m across`); } } } });

test('every face has a finite place and a unit normal', () => { for (const n of [7, 18]) { const S = Z.hubSizes(n); for (const f of ['frameGeo', 'soffitGeo', 'ringGeo', 'gateGeo', 'soilGeo', 'glowGeo']) { const g = G[f](S), p = g.attributes.position.array, m = g.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) { assert.ok(Number.isFinite(p[i] + p[i + 1] + p[i + 2] + g.attributes.board.array[i / 3 * 2]), f); assert.ok(Math.abs(Math.hypot(m[i], m[i + 1], m[i + 2]) - 1) < 1e-3, `${f}: a normal of ${Math.hypot(m[i], m[i + 1], m[i + 2])}`); } } } });

test('build returns its group, its footprints and its troughs, and dispose frees every geometry and material it made', async () => {
  const sh = await import('../home/world/hub/shell.js'), THREE = await import('../vendor/three/build/three.webgpu.js'), { vec3, float, uniform } = await import('../vendor/three/build/three.tsl.js'), S = Z.hubSizes(7), mats = [];
  const basic = () => { const m = new THREE.MeshBasicNodeMaterial(); mats.push(m); return m; }, u = uniform(1);
  const b = sh.build({}, S, { basic, mat: () => basic(), formply: () => vec3(1), toSun: vec3(0, 1, 0), sunCol: vec3(1), uAmb: u, uDay: u, haze: (c) => c });
  const meshes = []; b.group.traverse((o) => { if (o.isMesh) meshes.push(o); }); assert.ok(meshes.length >= 5 && meshes.length <= 8, `${meshes.length} draws`);
  for (const f of b.footprints) { assert.ok(['disc', 'ring', 'box', 'panel'].includes(f.kind), f.kind); assert.ok(f.y1 > f.y0); for (const k of Object.keys(f)) if (k !== 'kind') assert.ok(Number.isFinite(f[k]), `${f.kind}.${k}`); }
  assert.equal(b.footprints.filter((f) => f.kind === 'disc').length, S.columns.length); assert.ok(b.troughs.every((t) => t.r1 > t.r0 && Number.isFinite(t.y)));
  let freed = 0; const all = new Set([...meshes.map((m) => m.geometry), ...mats]); for (const x of all) x.addEventListener('dispose', () => { freed++; }); b.dispose(); assert.equal(freed, all.size); });

// ---- the sand the wind has left (driftGeo): it lies against the concrete and on the floor, and through neither ----
const sand = new Map(), sandOf = (n) => { if (!sand.has(n)) { const S = Z.hubSizes(n), g = G.driftGeo(S), P = g.attributes.position.array, T = g.attributes.thick.array, I = g.index.array, tris = [];
  for (let i = 0; i < I.length; i += 3) tris.push([0, 1, 2].map((k) => { const j = I[i + k]; return [P[3 * j], P[3 * j + 1], P[3 * j + 2], T[j]]; })); sand.set(n, { S, g, tris, c: Math.cos(S.gate.a), s: Math.sin(S.gate.a) }); } return sand.get(n); };
const middle = (t) => [0, 1, 2, 3].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3), SHOWS = -0.026;   // the thinnest at which a grain of it is drawn (shell.js)
test('no sand lies inside a pier of the gate or a pillar', () => { for (const n of NS) { const { S, tris, c, s } = sandOf(n), g = S.gate, R = S.lower;
  for (const t of tris) { const [x, , z] = middle(t), along = x * c + z * s, across = Math.abs(-x * s + z * c), r = Math.hypot(x, z);
    assert.ok(!(across > g.pierAt - g.pierW / 2 + 0.07 && across < g.pierAt + g.pierW / 2 - 0.07 && along > g.r0 && along < g.r1 - 1.5), `${n}: in a pier at ${along}, ${across}`);
    if (Math.abs(r - R.pillarR + 0.25) < 0.55) { const a = Math.atan2(z, x), near = R.pillars.reduce((m, p) => Math.min(m, Math.abs(Math.atan2(Math.sin(a - p), Math.cos(a - p)))), 9); assert.ok(near * r > 0.12, `${n}: in a pillar`); } } } });
test('the sand reaches the outer face of either pier: no gap between the two (a kerb stands along the inner ones)', () => { const { S, tris, c, s } = sandOf(14), g = S.gate;
  for (const side of [-1, 1]) for (const face of [g.pierAt + g.pierW / 2]) { const at = []; for (const t of tris) for (const [x, , z] of t) { const along = x * c + z * s, across = side * (-x * s + z * c); if (Math.abs(across - face) < 0.006 && along > S.edge + 2.6 && along < g.r1 - 1.7) at.push(along); }
    at.sort((a, b) => a - b); assert.ok(at.length > 8 && at.every((v, i) => !i || v - at[i - 1] < 0.7), `${side} ${face}: ${at.length} points on the face`); } });
test('in the gate\'s opening the sand runs out before its sheet ends', () => { for (const n of NS) { const { S, tris, c, s } = sandOf(n), w = S.edge + 0.41;
  for (const t of tris) for (const [x, , z, q] of t) if (x * c + z * s > 0 && Math.abs(-x * s + z * c) < 6.9 && Math.hypot(x, z) < w) assert.ok(q <= SHOWS, `${n}: ${q} m of it at the open end`); } });
test('where it can be seen it lies clear of the floor under it, so no two sands share a height', () => { const { S, tris } = sandOf(14), end = S.lower.foot[1] + 0.8; let seen = 0, close = 0;
  for (const t of tris) { const [x, y, z, q] = middle(t); if (q < 0) continue; seen++; if (y - (Math.hypot(x, z) > end ? S.sand : 0) < 0.012) close++; } assert.ok(seen > 1e4 && close < seen * 0.002, `${close} of ${seen}`); });
test('every point of the sand is finite and stands with a unit normal', () => { const { g } = sandOf(7), p = g.attributes.position.array, m = g.attributes.normal.array; assert.ok(p.every(Number.isFinite)); for (let i = 0; i < m.length; i += 3) assert.ok(Math.abs(Math.hypot(m[i], m[i + 1], m[i + 2]) - 1) < 1e-3); });
