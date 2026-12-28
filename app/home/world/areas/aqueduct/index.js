// app/home/world/areas/aqueduct/index.js: WATER CARRIED ON ARCHES. One maker for all the raised channels: the aqueduct from the cliff over the
// open ground to the hub, and the two lighter ones that run high along the canyon to the farms' top steps. The dam's area calls it; the route is links.js's.
//
//   await raised({ kit, path, floor, w, span, blade, solar, shadow, cast, rest }) -> { group, tris, piers, water, pts }
//     path  [[x, y, z], ...] the water's level, own metres of whatever group it goes in     floor(x, z)  the ground there, same metres
//     clear (x, z, along x, along z) => may a pier stand here. One that may not steps along the channel to the nearest spot that will do, so a road runs between two of them
//     tape  kept/tape.js's, where the caller has one: the spans are worked out once and kept
//     rest  mesh.js's pace(), awaited span by span, so a long channel does not hold the frame
//     cast  { concrete, sand } two materials of cast.js: near by, the concrete is cast concrete and sand lies against the footings; left out, the kit's own and bare feet
// A span is a trough with a thick lip on an arch as thin as concrete goes, between two leaning blades; 24 m apart and higher than ten over the open ground, so there is
// room between any two of them, and under, for a road at full speed.
import { Mesher, partFrom, resample, rng } from './mesh.js';
import { LIFT, LIP, OVER, dressIn, skirt } from './cast.js';

// panels: dark, smooth, a little blue, dusty at the lower edge
export const GLASS = { as: 'painted', tint: [0.035, 0.05, 0.085], rough: -0.45, metal: 0.2, rust: 0, wear: 0, dust: 0.22, streak: 0.1, low: [0, 0], relief: 0.05 };

export async function raised({ kit, path, floor, w = 5.2, span = 24, blade = 1.7, lip = 0.42, deep = 2.1, shadow = null, name = 'aqueduct', chunk = 6, solar = null, wear = {}, cast = null, clear = null, tape = null, rest = async () => {} }) {
  const dress = { drift: { as: 'sand' }, glass: { ...GLASS, dust: 0.08 }, painted: { metal: 0.15, rust: 0.12, tint: [0.8, 0.78, 0.74] }, ...wear };
  const pts = clear ? stepAside(path, span, clear) : resample(path, span), root = new kit.THREE.Group(); root.name = name; let tris = 0; const piers = [], water = [];
  const dirAt = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  const W = w / 2, half = W + lip, TOP = 0.62, rnd = rng(pts.length * 31 + Math.round(w * 10)), hang = (up) => LIFT + up - TOP, below = (up) => Math.min(1, Math.max(0, TOP - up) / LIP);   // hang, below: a height from the lip, as cast.js counts it
  // each pier's ground, and how far its two half arches come down to it
  await rest(); const feet = pts.map((p, i) => { const g = floor(p[0], p[2]), room = p[1] - deep - g; return { g, rise: Math.max(0, Math.min(room * 0.55, span * 0.34)), low: Math.min(...[-1, 1].flatMap((a) => [-1, 1].map((b) => { const [dx, dz] = dirAt(i), s = (half + 1.8) * a, t = (blade * 0.675 + 0.75) * b; return floor(p[0] - dz * s + dx * t, p[2] + dx * s + dz * t); }))) }; });
  const lay = async () => { const chunks = []; for (let s = 0; s + 1 < pts.length; s += chunk) {
    const near = new Mesher(), far = new Mesher(), e = Math.min(pts.length - 1, s + chunk);
    for (let i = s; i < e; i++) { await rest(); const a = pts[i], b = pts[i + 1], d = dirAt(i), L = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, sx = -dz, sz = dx;
      const at = (t, side, up) => { const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t; return [x + sx * side, y + up, z + sz * side]; };
      const N = 18, turn = (k) => 0.5 - 0.5 * Math.cos(Math.PI * k / N), under = (t) => { const k = Math.abs(t * 2 - 1), rise = feet[t < 0.5 ? i : i + 1].rise; return -deep - 0.55 - rise * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, k * 1.05), 2.3)))); };
      const joint = 0.03 / L;   // the shadow gap where two spans meet
      const wet = (t) => Math.pow(Math.abs(t * 2 - 1), 11), ts = Array.from({ length: N + 1 }, (_, k) => turn(k)), us = ts.map(under), run = [0]; for (let k = 1; k <= N; k++) run.push(run[k - 1] + Math.hypot((ts[k] - ts[k - 1]) * L, us[k] - us[k - 1]));   // points close together where the curve is tight
      for (let k = 0; k < N; k++) { const t0 = joint + (1 - 2 * joint) * ts[k], t1 = joint + (1 - 2 * joint) * ts[k + 1], u0 = us[k], u1 = us[k + 1], o = (t, u, m) => ({ r: [0.72, 0.72, 1, 1], g: [0.35, 0.35, 0.5, 0.5], b: [wet(t) * 0.45, wet(u) * 0.45, wet(u) * 0.64, wet(t) * 0.64] });
        for (const m of [1, -1]) { const S = half * m, q = [at(t0, S, u0), at(t1, S, u1), at(t1, S, 0.62), at(t0, S, 0.62)]; const uv = [[t0 * L, hang(u0)], [t1 * L, hang(u1)], [t1 * L, LIFT], [t0 * L, LIFT]], a = [below(u0), below(u1), 0, 0], sw = (v) => [v[1], v[0], v[3], v[2]]; if (m < 0) near.quad('concrete', ...sw(q), { ...o(ts[k + 1], ts[k]), uv: sw(uv), a: sw(a) }); else near.quad('concrete', ...q, { ...o(ts[k], ts[k + 1]), uv, a }); } }
      // the arch's own underside: one smooth sheet, the sky let in from its two sides and from below
      near.sheet('concrete', N, 4, (k, j) => { const e = Math.abs(j / 2 - 1), t = ts[k]; return { p: at(joint + (1 - 2 * joint) * t, half * (j / 2 - 1), us[k]), u: run[k] - run[N] / 2, v: LIFT + half * (j / 2 - 1), r: 0.46 + 0.20 * e * e, g: 0.05, b: wet(t) * 0.6 }; });
      if (i > 0) { const yaw = Math.atan2(dx, dz), fill = (side, y0, y1, wide) => { const q = at(0, side, (y0 + y1) / 2); near.box('concrete', q, [wide, y1 - y0, 0.3], { yaw, r: 0.12, g: 0, b: 1 }); };   // the seal behind the gap, or the sky shows through it
        fill(0, under(0) + 0.05, -0.75, half * 2 - 0.16); for (const m of [1, -1]) fill(m * (W + lip / 2), -0.8, 0.54, lip - 0.16); }
      const t0 = joint, t1 = 1 - joint;   // the trough: lips, inner walls and bed; and a drip edge proud of the side
      for (const m of [1, -1]) { const o = half * m, n = W * m, lipTop = [at(t0, n, 0.62), at(t0, o, 0.62), at(t1, o, 0.62), at(t1, n, 0.62)], wall = [at(t0, n, -deep + 0.4), at(t0, n, 0.62), at(t1, n, 0.62), at(t1, n, -deep + 0.4)]; near.quad('concrete', ...(m > 0 ? lipTop : [...lipTop].reverse()), { g: 0.6 }); near.quad('concrete', ...(m > 0 ? wall : [...wall].reverse()), { r: 0.6, b: 0.5 });
        const rib = [[0, -0.55], [0.22, -0.47], [0.22, -0.25], [0, -0.17]].map(([out, up]) => [o + out * m, up]); for (let k = 0; k < 3; k++) { const A = at(t0, ...rib[k]), B = at(t1, ...rib[k]), C = at(t1, ...rib[k + 1]), D = at(t0, ...rib[k + 1]); near.quad('concrete', ...(m < 0 ? [B, A, D, C] : [A, B, C, D]), { r: k === 0 ? 0.5 : 1, g: 0.4 }); } }
      water.push([a, b, sx, sz, W]);
      // far: side, lip, and an arch of four. It has no seal behind its joints, so its spans must meet: its sides go by the way the channel runs at each pier (dirAt), which both spans share.
      // Square to the span itself, two of them left a slit on the outside of every bend, and from afar it came and went as a bright line
      const to = dirAt(i + 1), meet = (t, side, up) => { const q = at(t, 0, up); return [q[0] - (d[1] * (1 - t) + to[1] * t) * side, q[1], q[2] + (d[0] * (1 - t) + to[0] * t) * side]; };
      for (let k = 0; k < 8; k++) { const p0 = k / 8, p1 = (k + 1) / 8, u0 = under(p0), u1 = under(p1); for (const m of [1, -1]) { const q = [meet(p0, half * m, u0), meet(p1, half * m, u1), meet(p1, half * m, 0.62), meet(p0, half * m, 0.62)]; far.quad('concrete', ...(m < 0 ? [q[1], q[0], q[3], q[2]] : q)); } far.quad('concrete', meet(p0, -half, u0), meet(p1, -half, u1), meet(p1, half, u1), meet(p0, half, u0), { r: 0.45 }); }
      far.quad('concrete', meet(0, W, 0.62), meet(0, half, 0.62), meet(1, half, 0.62), meet(1, W, 0.62)); far.quad('concrete', meet(1, -W, 0.62), meet(1, -half, 0.62), meet(0, -half, 0.62), meet(0, -W, 0.62));
      if (solar) { const day = solar(a, b); if (day) for (const m of [near, far]) roof(m, at, half); } }
    for (let i = s; i <= e; i++) { if (i === s && s > 0) continue; await rest(); const p = pts[i], [dx, dz] = dirAt(i), { g, rise, low } = feet[i], full = p[1] - deep + 0.1 - g, H = full - 0.65 - rise; if (full < 0.6) continue; piers.push({ x: p[0], z: p[2], g, H: full }); if (H < 0.6) continue;
      // two blades set across the channel, wide at the foot, drawn in at the waist and opening again to a slab the arches stand on; a tie between them when they are tall
      const yaw = Math.atan2(dx, dz), c = Math.cos(yaw), n = Math.sin(yaw), P = (side, up, al) => [p[0] - side * c + al * n, g + up, p[2] + side * n + al * c], R = 9, sect = (t) => ({ al: blade / 2 * (1 + 0.35 * Math.pow(1 - t, 2.5) + 0.22 * Math.pow(t, 5)), out: half - 0.02 + 0.9 * Math.pow(1 - t, 2) * Math.min(1, H / 14), inn: W * 0.42 - 0.16 * Math.pow(t, 3) * W });
      for (const m of [1, -1]) for (let k = 0; k < R; k++) { const a = k / R, b = (k + 1) / R, A = sect(a), B = sect(b), ya = a ? a * H : -1.2, yb = b * H, wetA = 0.5 * Math.pow(a, 4), wetB = 0.5 * Math.pow(b, 4), V = (S, y, o, al) => P((o ? S.out : S.inn) * m, y, S.al * al);
        const face = (o0, l0, o1, l1, r) => { const q = [V(A, ya, o0, l0), V(A, ya, o1, l1), V(B, yb, o1, l1), V(B, yb, o0, l0)], w = (S, o, l) => (o0 === o1 ? S.al * l : (o ? S.out : S.inn)), uv = [[w(A, o0, l0), ya], [w(A, o1, l1), ya], [w(B, o1, l1), yb], [w(B, o0, l0), yb]], sw = (v) => (m > 0 ? v : [v[1], v[0], v[3], v[2]]), dim = (y) => r * (0.62 + 0.38 * Math.min(1, Math.max(0, y) / 1.2)) * (y > H - 0.01 ? 0.7 : 1); near.quad('concrete', ...sw(q), { r: [dim(ya), dim(ya), dim(yb), dim(yb)], g: 0.3, b: [wetA, wetA, wetB, wetB], a: [(H - ya) / LIP, (H - ya) / LIP, (H - yb) / LIP, (H - yb) / LIP].map((v) => Math.min(1, Math.max(0, v))), uv: sw(uv) }); };
        face(0, -1, 1, -1, 1); face(1, -1, 1, 1, 1); face(1, 1, 0, 1, 1); face(0, 1, 0, -1, 0.55); }
      if (H > 13) { const y = H * 0.52, A = sect(0.52); near.box('concrete', [p[0], g + y, p[2]], [A.inn * 2 + 0.4, 1.1, A.al * 1.5], { yaw: yaw + Math.PI, r: 0.8, g: 0.4 }); }
      const capD = blade * 1.22 + 0.36; near.box('concrete', [p[0], g + H + 0.28, p[2]], [half * 2 + 0.36, 0.62, capD], { yaw: yaw + Math.PI, r: 0.9, g: 0.5, b: 0.28 });
      const fw = half * 2 + 3.6, fd = blade * 1.35 + 1.5, y0 = Math.max(g - 18, Math.min(low, g) - 0.8), slope = g - low; near.box('concrete', [p[0], (g + 0.5 + y0) / 2, p[2]], [fw, g + 0.5 - y0, fd], { yaw: yaw + Math.PI, r: 0.85, g: 0.5, b: 0.3, skip: 'b' });   // the footing goes down to the lowest ground it stands on
      if (cast && slope < 2.2) { const drip = rnd() * 0.5; skirt(near, { x: p[0], z: p[2], w: fw - 0.04, d: fd - 0.04, yaw: yaw, high: 0.78, reach: 4.4, over: 0.5, ground: floor, rnd, damp: (a, b) => { const e = Math.hypot(Math.abs(a) - half - 0.3, b * 0.75); return Math.max(0, 1 - e / (2.2 + drip * 2)) * (0.62 + drip * 0.5); } }); }
      for (const m of [1, -1]) for (const [ta, tb] of [[0, 0.45], [0.45, 0.8], [0.8, 1]]) { const A = sect(ta), B = sect(tb), q = (S, y, o, al) => P((o ? S.out : S.inn) * m, y, S.al * al), f = (o0, l0, o1, l1) => { const ya = ta ? ta * H : -1, yb = tb * H, v = [q(A, ya, o0, l0), q(A, ya, o1, l1), q(B, yb, o1, l1), q(B, yb, o0, l0)]; far.quad('concrete', ...(m > 0 ? v : [v[1], v[0], v[3], v[2]])); }; f(0, -1, 1, -1); f(1, -1, 1, 1); f(1, 1, 0, 1); f(0, 1, 0, -1); } }
    tris += near.tris; await rest(); const c = near.middle(); chunks.push({ s, c, near: near.flat(c), far: far.flat(c) }); } return { chunks, tris, piers, water }; };
  const laid = tape ? await tape.value(lay) : await lay(); if (tape && tape.kept) { tris = laid.tris; piers.push(...laid.piers); water.push(...laid.water); }
  for (const { s, c, near, far } of laid.chunks) { await rest(); const o = kit.one(partFrom(kit, `${name}-${s}`, near), { at: [c[0], 0, c[1]], far: partFrom(kit, `${name}-${s}-far`, far), farAt: 520, shadow, wear: dress }); if (cast) { dressIn(o, 'concrete', cast.concrete); dressIn(o, 'drift', cast.sand, OVER.sand); } root.add(o); }
  return { group: root, tris, piers, water, pts };
}
function stepAside(path, span, clear) {
  const pts = resample(path, span), fine = resample(path, 1), at = (k) => fine[Math.min(fine.length - 1, k)], free = (k) => { const p = at(k), a = at(Math.max(0, k - 2)), b = at(k + 2), l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return clear(p[0], p[2], (b[0] - a[0]) / l, (b[2] - a[2]) / l); };
  return pts.map((p, i) => { const k = i * span; if (!i || i === pts.length - 1 || free(k)) return p; for (let d = 1; d < span; d++) for (const s of [-1, 1]) if (free(k + s * d)) return at(k + s * d); throw new Error(`aqueduct: no room for a pier within ${span} m of ${p.map(Math.round)}`); });
}
// slats over the channel: thin dark panels on a light frame, a hand apart, tipped to the noon sun, which is toward the hub (its end is the later point of the path); they shade the water and make power. Tipped the other
// way they were seen edge on from the hub, and the sand between them. Near and far are one shape: a closed sheet for the far one showed where it began
function roof(near, at, half) { const n = 9; for (const t of [0.03, 0.35, 0.67, 0.97]) for (const m of [1, -1]) { const a = at(t, (half - 0.16) * m, 0.6); near.box('painted', [a[0], a[1] + 1.15, a[2]], [0.09, 2.3, 0.09], { g: 0.2 }); }
  for (const m of [1, -1]) { const A = at(0.02, (half - 0.16) * m, 2.9), B = at(0.98, (half - 0.16) * m, 2.9), q = [[0, -0.07], [0.0, 0.07]]; near.quad('painted', [A[0], A[1] - 0.09, A[2]], [B[0], B[1] - 0.09, B[2]], [B[0], B[1] + 0.09, B[2]], [A[0], A[1] + 0.09, A[2]]); near.quad('painted', [B[0], B[1] - 0.09, B[2]], [A[0], A[1] - 0.09, A[2]], [A[0], A[1] + 0.09, A[2]], [B[0], B[1] + 0.09, B[2]]); }
  for (let k = 0; k < n; k++) { const t0 = 0.02 + 0.96 * k / n, t1 = t0 + 0.96 / n * 0.86, y0 = 3.34, y1 = 3.0, e = half + 0.35, q = [at(t0, e, y0), at(t1, e, y1), at(t1, -e, y1), at(t0, -e, y0)], u = q.map((v) => [v[0], v[1] - 0.07, v[2]]); near.quad('glass', q[0], q[1], q[2], q[3], { g: 0 }); near.quad('painted', u[3], u[2], u[1], u[0], { r: 0.5 }); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; near.quad('painted', u[i], u[j], q[j], q[i], { g: 0.3 }); } } }
// the water in a raised channel, one strip: [a, b, side x, side z, half width] a span
export function stripWater(THREE, spans, mat, drop = 0.35) { const pos = []; for (const [a, b, sx, sz, W] of spans) { const P = (q, m) => [q[0] + sx * W * m, q[1] - drop, q[2] + sz * W * m], A = P(a, 1), B = P(b, 1), C = P(b, -1), D = P(a, -1); pos.push(...A, ...B, ...C, ...A, ...C, ...D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const m = new THREE.Mesh(g, mat); m.userData.noShadow = true; return m; }
