// app/home/world/areas/aqueduct/index.js: WATER CARRIED ON ARCHES. One maker for all the raised channels: the aqueduct from the dam's foot over the farms and the
// open ground to the hub, and the two lighter ones that run high along the canyon to the farms' top steps. The dam's area calls it; the route is links.js's.
//
//   raised({ kit, path, floor, w, span, blade, solar, shadow }) -> { group, tris, piers, water, pts }
//     path  [[x, y, z], ...] the water's level, own metres of whatever group it goes in     floor(x, z)  the ground there, same metres
// A span is a trough with a thick lip on an arch as thin as concrete goes, between two leaning blades; 24 m apart and higher than ten over the open ground, so there is
// room between any two of them, and under, for a road at full speed.
import { Mesher, resample } from './mesh.js';

// panels: dark, smooth, a little blue, dusty at the lower edge
export const GLASS = { as: 'painted', tint: [0.035, 0.05, 0.085], rough: -0.45, metal: 0.2, rust: 0, wear: 0, dust: 0.22, streak: 0.1, low: [0, 0], relief: 0.05 };

export function raised({ kit, path, floor, w = 5.2, span = 24, blade = 1.7, lip = 0.42, deep = 2.1, shadow = null, name = 'aqueduct', chunk = 6, solar = null, wear = {} }) {
  const dress = { glass: GLASS, painted: { metal: 0.15, rust: 0.12, tint: [0.8, 0.78, 0.74] }, ...wear };
  const pts = resample(path, span), root = new kit.THREE.Group(); root.name = name; let tris = 0; const piers = [], water = [];
  const dirAt = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / l, (b[2] - a[2]) / l]; };
  const W = w / 2, half = W + lip;
  for (let s = 0; s + 1 < pts.length; s += chunk) {
    const near = new Mesher(), far = new Mesher(), e = Math.min(pts.length - 1, s + chunk);
    for (let i = s; i < e; i++) { const a = pts[i], b = pts[i + 1], d = dirAt(i), L = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, sx = -dz, sz = dx;
      const at = (t, side, up) => { const x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, y = a[1] + (b[1] - a[1]) * t; return [x + sx * side, y + up, z + sz * side]; };
      const g = Math.min(floor(a[0], a[2]), floor(b[0], b[2])), room = a[1] - deep - g, rise = Math.min(room * 0.55, span * 0.34), N = 14, under = (t) => { const k = Math.abs(t * 2 - 1); return -deep - 0.55 - rise * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(Math.min(1, k * 1.05), 2.3)))); };
      const joint = 0.03 / L;   // the shadow gap where two spans meet
      for (let k = 0; k < N; k++) { const t0 = joint + (1 - 2 * joint) * k / N, t1 = joint + (1 - 2 * joint) * (k + 1) / N, u0 = under(k / N), u1 = under((k + 1) / N), wet = (t) => Math.pow(Math.abs(t * 2 - 1), 9);
        for (const m of [1, -1]) { const S = half * m, q = [at(t0, S, u0), at(t1, S, u1), at(t1, S, 0.62), at(t0, S, 0.62)]; if (m < 0) near.quad('concrete', q[1], q[0], q[3], q[2], { r: [0.7, 0.7, 1, 1], g: [0.35, 0.35, 0.5, 0.5], b: [wet(t1) * 0.5, wet(t0) * 0.5, wet(t0), wet(t1)] }); else near.quad('concrete', ...q, { r: [0.7, 0.7, 1, 1], g: [0.35, 0.35, 0.5, 0.5], b: [wet(t0) * 0.5, wet(t1) * 0.5, wet(t1), wet(t0)] }); }
        near.quad('concrete', at(t0, -half, u0), at(t1, -half, u1), at(t1, half, u1), at(t0, half, u0), { r: 0.42, g: 0.05, b: Math.max(wet(t0), wet(t1)) * 0.7 }); }
      if (i > 0) { const yaw = Math.atan2(dx, dz), fill = (side, y0, y1, wide) => { const q = at(0, side, (y0 + y1) / 2); near.box('concrete', q, [wide, y1 - y0, 0.3], { yaw, r: 0.12, g: 0, b: 0.8 }); };   // the seal behind the gap, or the sky shows through it
        fill(0, under(0) + 0.05, -0.75, half * 2 - 0.16); for (const m of [1, -1]) fill(m * (W + lip / 2), -0.8, 0.54, lip - 0.16); }
      const t0 = joint, t1 = 1 - joint;   // the trough: lips, inner walls and bed; and a drip edge proud of the side
      for (const m of [1, -1]) { const o = half * m, n = W * m, lipTop = [at(t0, n, 0.62), at(t0, o, 0.62), at(t1, o, 0.62), at(t1, n, 0.62)], wall = [at(t0, n, -deep + 0.4), at(t0, n, 0.62), at(t1, n, 0.62), at(t1, n, -deep + 0.4)]; near.quad('concrete', ...(m > 0 ? lipTop : [...lipTop].reverse()), { g: 0.6 }); near.quad('concrete', ...(m > 0 ? wall : [...wall].reverse()), { r: 0.6, b: 0.5 });
        const rib = [[0, -0.55], [0.22, -0.47], [0.22, -0.25], [0, -0.17]].map(([out, up]) => [o + out * m, up]); for (let k = 0; k < 3; k++) { const A = at(t0, ...rib[k]), B = at(t1, ...rib[k]), C = at(t1, ...rib[k + 1]), D = at(t0, ...rib[k + 1]); near.quad('concrete', ...(m < 0 ? [B, A, D, C] : [A, B, C, D]), { r: k === 0 ? 0.5 : 1, g: 0.4 }); } }
      water.push([a, b, sx, sz, W]);
      // far: side, lip, and an arch of four
      for (let k = 0; k < 8; k++) { const p0 = k / 8, p1 = (k + 1) / 8, u0 = under(p0), u1 = under(p1); for (const m of [1, -1]) { const q = [at(p0, half * m, u0), at(p1, half * m, u1), at(p1, half * m, 0.62), at(p0, half * m, 0.62)]; far.quad('concrete', ...(m < 0 ? [q[1], q[0], q[3], q[2]] : q)); } far.quad('concrete', at(p0, -half, u0), at(p1, -half, u1), at(p1, half, u1), at(p0, half, u0), { r: 0.45 }); }
      far.quad('concrete', at(0, W, 0.62), at(0, half, 0.62), at(1, half, 0.62), at(1, W, 0.62)); far.quad('concrete', at(1, -W, 0.62), at(1, -half, 0.62), at(0, -half, 0.62), at(0, -W, 0.62));
      if (solar) { const day = solar(a, b); if (day) roof(near, far, at, L, W, half); } }
    for (let i = s; i <= e; i++) { if (i === s && s > 0) continue; const p = pts[i], [dx, dz] = dirAt(i), g = floor(p[0], p[2]), top = p[1] - deep + 0.1, H = top - g; if (H < 0.6) continue; piers.push({ x: p[0], z: p[2], g, H });
      // two blades set across the channel, wide at the foot, drawn in at the waist and opening again to take the arches; a tie between them when they are tall
      const yaw = Math.atan2(dx, dz), c = Math.cos(yaw), n = Math.sin(yaw), P = (side, up, al) => [p[0] - side * c + al * n, g + up, p[2] + side * n + al * c], R = 9, sect = (t) => ({ al: blade / 2 * (1 + 0.35 * Math.pow(1 - t, 2.5) + 0.55 * Math.pow(t, 5)), out: half + 0.12 + 0.9 * Math.pow(1 - t, 2) * Math.min(1, H / 14), inn: W * 0.42 - 0.5 * Math.pow(t, 4) * W * 0.8 });
      for (const m of [1, -1]) for (let k = 0; k < R; k++) { const a = k / R, b = (k + 1) / R, A = sect(a), B = sect(b), ya = a ? a * H : -1.2, yb = b * H, wetA = 0.75 * Math.pow(a, 3), wetB = 0.75 * Math.pow(b, 3), V = (S, y, o, al) => P((o ? S.out : S.inn) * m, y, S.al * al);
        const face = (o0, l0, o1, l1, r) => { const q = [V(A, ya, o0, l0), V(A, ya, o1, l1), V(B, yb, o1, l1), V(B, yb, o0, l0)]; near.quad('concrete', ...(m > 0 ? q : [q[1], q[0], q[3], q[2]]), { r, g: 0.3, b: [wetA, wetA, wetB, wetB] }); };
        face(0, -1, 1, -1, 1); face(1, -1, 1, 1, 1); face(1, 1, 0, 1, 1); face(0, 1, 0, -1, 0.55); }
      if (H > 13) { const y = H * 0.52, A = sect(0.52); near.box('concrete', [p[0], g + y, p[2]], [A.inn * 2 + 0.4, 1.1, A.al * 1.5], { yaw: yaw + Math.PI, r: 0.8, g: 0.4 }); }
      near.box('concrete', [p[0], g + 0.05, p[2]], [half * 2 + 3.6, 0.9, blade * 1.35 + 1.5], { yaw: yaw + Math.PI, g: 0.5, skip: 'b' });
      for (const m of [1, -1]) for (const [ta, tb] of [[0, 0.45], [0.45, 0.8], [0.8, 1]]) { const A = sect(ta), B = sect(tb), q = (S, y, o, al) => P((o ? S.out : S.inn) * m, y, S.al * al), f = (o0, l0, o1, l1) => { const ya = ta ? ta * H : -1, yb = tb * H, v = [q(A, ya, o0, l0), q(A, ya, o1, l1), q(B, yb, o1, l1), q(B, yb, o0, l0)]; far.quad('concrete', ...(m > 0 ? v : [v[1], v[0], v[3], v[2]])); }; f(0, -1, 1, -1); f(1, -1, 1, 1); f(1, 1, 0, 1); f(0, 1, 0, -1); } }
    tris += near.tris; const c = near.middle(); root.add(kit.one(near.part(kit, `${name}-${s}`, c), { at: [c[0], 0, c[1]], far: far.part(kit, `${name}-${s}-far`, c), farAt: 520, shadow, wear: dress })); }
  return { group: root, tris, piers, water, pts };
}
// slats over the channel: thin dark panels on a light frame, a hand apart, tipped to the sun; they shade the water and make power
function roof(near, far, at, L, W, half) { const n = 9; for (const t of [0.03, 0.35, 0.67, 0.97]) for (const m of [1, -1]) { const a = at(t, (half - 0.16) * m, 0.6); near.box('painted', [a[0], a[1] + 1.15, a[2]], [0.09, 2.3, 0.09], { g: 0.2 }); }
  for (const m of [1, -1]) { const A = at(0.02, (half - 0.16) * m, 2.9), B = at(0.98, (half - 0.16) * m, 2.9), q = [[0, -0.07], [0.0, 0.07]]; near.quad('painted', [A[0], A[1] - 0.09, A[2]], [B[0], B[1] - 0.09, B[2]], [B[0], B[1] + 0.09, B[2]], [A[0], A[1] + 0.09, A[2]]); near.quad('painted', [B[0], B[1] - 0.09, B[2]], [A[0], A[1] - 0.09, A[2]], [A[0], A[1] + 0.09, A[2]], [B[0], B[1] + 0.09, B[2]]); }
  for (let k = 0; k < n; k++) { const t0 = 0.02 + 0.96 * k / n, t1 = t0 + 0.96 / n * 0.86, y0 = 3.0, y1 = 3.34, e = half + 0.35, q = [at(t0, e, y0), at(t1, e, y1), at(t1, -e, y1), at(t0, -e, y0)], u = q.map((v) => [v[0], v[1] - 0.07, v[2]]); near.quad('glass', q[0], q[1], q[2], q[3], { g: 0 }); near.quad('painted', u[3], u[2], u[1], u[0], { r: 0.5 }); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; near.quad('painted', u[i], u[j], q[j], q[i], { g: 0.3 }); } }
  const e = half + 0.35; far.quad('glass', at(0.02, e, 3.1), at(0.98, e, 3.2), at(0.98, -e, 3.2), at(0.02, -e, 3.1)); far.quad('painted', at(0.02, -e, 3.0), at(0.98, -e, 3.1), at(0.98, e, 3.1), at(0.02, e, 3.0), { r: 0.5 }); }
// the water in a raised channel, one strip: [a, b, side x, side z, half width] a span
export function stripWater(THREE, spans, mat, drop = 0.35) { const pos = []; for (const [a, b, sx, sz, W] of spans) { const P = (q, m) => [q[0] + sx * W * m, q[1] - drop, q[2] + sz * W * m], A = P(a, 1), B = P(b, 1), C = P(b, -1), D = P(a, -1); pos.push(...A, ...B, ...C, ...A, ...C, ...D); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); const m = new THREE.Mesh(g, mat); m.userData.noShadow = true; return m; }
