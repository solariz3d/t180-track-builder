// hub-walk-hour.test.js: node --test app/test/hub-walk-hour.test.js. The body (walk/walker.js) on what the hub gives it to stand on (walk/feet.js), an hour
// long: at every step he is in the world, outside every solid and no further on than a step can take him, and he is never held in one place. Judged by sums
// of this file's own, never by the walker's.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const TAU = 2 * Math.PI, HZ = 240, val = (y, t) => (typeof y === 'function' ? y(t) : y), wrap = (a) => ((a % TAU) + TAU) % TAU;
let Z, F, B, L; test.before(async () => { Z = await import('../home/world/hub/sizes.js'); F = await import('../home/world/walk/feet.js'); B = await import('../home/world/walk/walker.js'); L = await import('../home/world/ringlayout.js'); });
const lot = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// how deep his middle is inside a solid seen from above, under 0 outside; and where along a ring
function deep(q, x, z) {
  if (q.kind === 'disc') return [q.r - Math.hypot(x - q.x, z - q.z), 0];
  if (q.kind === 'box') { const dx = x - q.x, dz = z - q.z, c = Math.cos(q.a), s = Math.sin(q.a); return [Math.min(q.hx - Math.abs(dx * c + dz * s), q.hz - Math.abs(-dx * s + dz * c)), 0]; }
  const r = Math.hypot(x, z), t = q.a0 === undefined ? 0 : wrap(Math.atan2(z, x) - q.a0), d = Math.min(r - q.r0, q.r1 - r); return q.a0 === undefined ? [d, 0] : t > q.sweep ? [-1, 0] : [Math.min(d, r * Math.min(t, q.sweep - t)), t];
}
const near = (list) => { const m = new Map(); return (x, z) => { const i = Math.floor(x / 4), j = Math.floor(z / 4), k = i * 4096 + j; if (!m.has(k)) { const at = []; for (const q of list) { let hit = false; for (let a = 0; a <= 16 && !hit; a++) for (let b = 0; b <= 16 && !hit; b++) hit = deep(q, 4 * i + a / 4, 4 * j + b / 4)[0] > -0.3; if (hit) at.push(q); } m.set(k, at); } return m.get(k); }; };

/** `minutes` of walking at a venture on `given`, held against `truth`: { bad: [...], seen: { where: seconds }, ms } */
function wander({ S, given, truth, minutes, seed, starts }) {
  const w = B.createWalker(given, { back: F.standAt(S, 0), bound: F.BOUND }), r = lot(seed), by = near(truth), bad = [], seen = {}, input = { wx: 0, wz: 0, forward: true, jump: false, crouch: false, sprint: false };
  let turnAt = 0, was = null, box = null, ways = 0, next = 0, ms = 0; const N = minutes * 60 * HZ, leg = Math.floor(N / Math.max(1, Math.ceil(minutes * 60 / 40)));   // a new start every 40 s
  for (let i = 0; i < N && bad.length < 5; i++) {
    if (i % leg === 0) { w.spawn(starts[next++ % starts.length]); was = null; box = null; }
    if (i >= turnAt) { turnAt = i + Math.round(HZ * (0.15 + 2.2 * r() * r())); const o = w.state(), far = Math.hypot(o.x, o.z) > 100, a = far ? Math.atan2(-o.z, -o.x) : TAU * r(); input.wx = Math.cos(a); input.wz = Math.sin(a); input.sprint = r() < 0.6; input.crouch = r() < 0.2; input.jump = r() < 0.4; ways++; }
    else if (input.jump && r() < 0.02) input.jump = false;
    const t0 = performance.now(); w.tick(input); ms += performance.now() - t0; const s = w.state(), at = `${(i / HZ).toFixed(1)} s, ${s.x.toFixed(2)}, ${s.y.toFixed(2)}, ${s.z.toFixed(2)}, ${s.mode}`;
    if (![s.x, s.y, s.z].every(Number.isFinite) || s.y < -0.06 || s.y > 25 || Math.hypot(s.x, s.z) > F.BOUND) { bad.push(`out of the world: ${at}`); break; }
    if (was && Math.hypot(s.x - was.x, s.z - was.z) > 20 / HZ + 0.06) bad.push(`a leap of ${Math.hypot(s.x - was.x, s.z - was.z).toFixed(2)} m: ${at}`);
    for (const q of by(s.x, s.z)) { const [d, t] = deep(q, s.x, s.z); if (d > 0.01 && s.y < val(q.y1, t) - 0.45 && s.y + s.height > val(q.y0, t) + 0.02) { bad.push(`inside the ${q.name}: ${at}`); break; } }
    if (!box || i - box.i >= 10 * HZ) { if (box && ways - box.ways >= 4 && box.x1 - box.x0 < 0.5 && box.z1 - box.z0 < 0.5) bad.push(`held for ten seconds: ${at}`); box = { i, ways, x0: s.x, x1: s.x, z0: s.z, z1: s.z }; }
    box.x0 = Math.min(box.x0, s.x); box.x1 = Math.max(box.x1, s.x); box.z0 = Math.min(box.z0, s.z); box.z1 = Math.max(box.z1, s.z); was = { x: s.x, z: s.z };
    const R = Math.hypot(s.x, s.z), here = s.y > S.deckY - 0.1 ? 'roof' : R < 11.5 ? 'well' : R < 12.5 ? 'alley' : R < 20 ? 'spiral' : R < S.edge ? 'hall' : 'outside'; seen[here] = (seen[here] || 0) + 1 / HZ;
  }
  return { bad, seen, ms: ms / N * 4 };
}
function hub(n) {
  const S = Z.hubSizes(n), W = S.spiral, polar = (r, a, y) => ({ x: r * Math.cos(a), y, z: r * Math.sin(a) }), truth = [...F.hubSolids(S), ...S.bays.map((a) => { const f = L.frameAt(a, S.N, S.rr); return F.carSolid(f.x, f.z, f.rotY, 4.6, 1.9); })], mid = (S.wayIn.footA + S.wayIn.footA + 105 * Math.PI / 180) / 2;
  return { S, truth, starts: [F.standAt(S, 0), polar(12, mid, 0.02), polar((S.openR + S.edgeR) / 2 + 3, 1, S.deckY), polar(W.rc, W.a0 + 60 / W.rc, W.y(60) + 0.02), polar(4.5, 2, 1.2), F.standAt(S, n - 1), polar(S.edgeR - 3, 4, S.deckY), polar(12, mid + 0.5, 0.02), polar(S.gate.r1 + 6, (S.gate.a ?? S.gate.a0 ?? 0), 0.05)] };
}

test('an hour of walking, jogging, jumping and sliding at a venture never leaves the world, sticks, or passes a wall', () => {
  const { S, truth, starts } = hub(14), o = wander({ S, given: truth, truth, minutes: 60, seed: 7, starts });
  console.log(`# a frame of walking (four steps) ${o.ms.toFixed(4)} ms among ${truth.length} solids, rough; seconds in each place ${JSON.stringify(Object.fromEntries(Object.entries(o.seen).map(([k, v]) => [k, Math.round(v)])))}`);
  assert.deepEqual(o.bad, []); for (const k of ['roof', 'well', 'alley', 'spiral', 'hall', 'outside']) assert.ok(o.seen[k] > 20, `he was ${o.seen[k] || 0} s in the ${k}`);
});
test('the hour would show a wall that is not there and a place that holds him', () => {
  const { S, truth, starts } = hub(14), open = wander({ S, given: truth.filter((q) => q.name !== 'spiral wall' && q.name !== 'pillar'), truth, minutes: 6, seed: 7, starts }); assert.match(open.bad.join(), /inside the (spiral wall|pillar)/);
  const p = starts[0], pen = [0, 1, 2, 3].map((k) => ({ kind: 'box', name: 'pen', x: p.x + 0.65 * Math.cos(k * TAU / 4), z: p.z + 0.65 * Math.sin(k * TAU / 4), hx: 0.1, hz: 0.75, a: k * TAU / 4, y0: 0, y1: 3 })), all = [...truth, ...pen]; assert.match(wander({ S, given: all, truth: all, minutes: 0.5, seed: 7, starts: [p] }).bad.join(), /held for ten seconds/);
});
