// app/home/world/stickerfeel.js: A GRAPHIC COMES ONTO THE CAR, AND IS TORN OFF IT. The sums are stickerroll.js's, the shadow stickershade.js's; this holds what is under way. Nobody waits for it:
// what is laid is laid at once for whoever asks, and only drawn when the sheet that comes down has arrived.
//
//   createFeel({ renderer, group, shown, front, back, body }) -> feel
//     front(part, pictures), back(part, pictures) -> { material, sheet, kept }      the sheet's face and its paper, for a part that moves; kept: the material is everybody's and stays
//     body   { hit(eye, dir), up(), eye(), floor(), still(), scene(), sound(kind, at, wait) }     the car it lies on and who looks at it, in the car's own metres; still(): no movement is wanted; scene(): where the lamps hang
//     feel.start(kind, list, done)   'lay' or 'rip'; list: [{ id, order, box, parts, pictures, leave }], parts as they lie; done(id) once one has arrived; leave(): what lies there now goes, for the sheet has taken its place. What lies together moves as one
//     feel.stop(id)                  it is changed or gone meanwhile: that sheet goes, and all that move with it have arrived
//     feel.step(dt)                  once a frame, before it is drawn       feel.end()   all at once
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { sheetOf, bent, laying, tearing, together, LAY } from './stickerroll.js';
import { takeShade, endShade, lampsOf, lampFor } from './stickershade.js';

const FEW = 2, QUICK = 2.4, SOFT = 0.11, OVER = 1500, HEARD = 3;   // more sheets at once than FEW are QUICK times as fast; how much wider the shadow's edge for each metre off; drawn after all that lie; so many are heard at once
const level = (v) => { const l = Math.hypot(v[0], v[2]); return l > 1e-3 ? [v[0] / l, 0, v[2] / l] : [0, 0, 0]; };
const facing = (parts) => { const n = [0, 0, 0]; for (const { normals: N } of parts) for (let i = 0; i < N.length; i += 3) for (let k = 0; k < 3; k++) n[k] += N[i + k]; const l = Math.hypot(...n) || 1; return n.map((v) => v / l); };
/** One that lies on both sides of the car is two sheets. */
function sidesOf(q) {
  if (!(q.box.lo[0] < -0.01 && q.box.hi[0] > 0.01) || q.parts.some(({ positions: P }) => { for (let i = 0; i < P.length; i += 3) if (Math.abs(P[i]) < 0.004) return true; return false; })) return [q];
  return [-1, 1].map((side) => { const parts = q.parts.map((p) => ({ ...p, indices: p.indices.filter((_, i) => p.positions[3 * p.indices[i - i % 3]] * side > 0) })), box = { lo: [...q.box.lo], hi: [...q.box.hi] }; (side < 0 ? box.hi : box.lo)[0] = 0; return { ...q, parts, box }; }).map((s) => ({ ...s, parts: s.parts.map(used) }));
}
function used(p) { const to = new Map(), ids = []; const indices = p.indices.map((k) => { let v = to.get(k); if (v === undefined) { v = ids.length; to.set(k, v); ids.push(k); } return v; }), pick = (A, per) => { const o = new Float32Array(ids.length * per); ids.forEach((k, i) => { for (let q = 0; q < per; q++) o[per * i + q] = A[per * k + q]; }); return o; }; return { ...p, indices, positions: pick(p.positions, 3), normals: pick(p.normals, 3), uvs: pick(p.uvs, 2) }; }

export function createFeel({ renderer, group, shown, front, back, body }) {
  const moves = new Set(), line = [], at = new THREE.Vector3(), n = new THREE.Vector3(), Q = new THREE.Quaternion(); let lamps = null;
  function pose(m) {
    const [ex, ey, ez] = body.eye(), c = m.sheet.c, t = m.time, v = m.kind === 'lay' ? laying(m.sheet, t, Math.hypot(ex - c[0], ey - c[1], ez - c[2])) : tearing(m.sheet, t, body.floor(), m.aside); if (!v) return false; m.loose = v.loose;
    m.parts.forEach((p, k) => { bent(m.sheet, v, k, { positions: p.geometry.attributes.position.array, normals: p.geometry.attributes.normal.array }); p.geometry.attributes.position.needsUpdate = p.geometry.attributes.normal.needsUpdate = true; }); return true;
  }
  function away(m) { moves.delete(m); for (const p of m.parts) { for (const q of p.meshes) { q.removeFromParent(); shown(q, false); if (!p.kept.includes(q)) q.material.dispose(); } p.geometry.dispose(); } if (!moves.size) endShade(); }
  const arrived = (m) => { away(m); for (const id of m.ids) m.done(id); };
  function lightOn({ sheet: { c, N } }) { lamps = lamps || lampsOf(body.scene()); group.updateWorldMatrix(true, false); group.getWorldQuaternion(Q); const l = lampFor(lamps, at.set(...c).applyMatrix4(group.matrixWorld), n.set(...N).applyQuaternion(Q)); return { dir: l.dir.applyQuaternion(Q.invert()).toArray(), share: l.share }; }

  function start(kind, list, done = () => {}) {
    const all = list.flatMap(sidesOf).map((q) => ({ ...q, n: facing(q.parts) })), sheets = together(all).map((g) => g.map((i) => all[i]).sort((a, b) => a.order - b.order)), many = sheets.length > FEW, left = new Map(); for (const q of all) left.set(q.id, (left.get(q.id) || 0) + 1); let heard = 0;
    const gone = new Set(), leave = (g) => { for (const q of g) if (!gone.has(q.id)) { gone.add(q.id); if (q.leave) q.leave(); } };
    const one = (id) => { const k = left.get(id) - 1; left.set(id, k); if (!k) done(id); };
    const begin = (g) => {
      const parts = g.flatMap((q) => q.parts.map((p) => ({ ...p, of: q.id, pictures: q.pictures, order: q.order }))).filter((p) => p.indices.length), ids = g.map((q) => q.id), speed = many ? QUICK : 1; leave(g);
      const sheet = sheetOf(parts, { up: body.up(), hit: body.hit, eye: body.eye() });
      if (sheet && heard++ < HEARD) body.sound(kind, sheet.c, kind === 'lay' && !body.still() ? 0.44 * LAY / speed : 0);
      if (!sheet || body.still()) { ids.forEach(one); return; }
      const eye = body.eye(), m = { kind, ids, sheet, speed, time: 0, done: one, loose: 0, aside: level(eye.map((v, k) => v - sheet.c[k])), light: null };
      m.parts = sheet.parts.map((q, k) => { const geometry = new THREE.BufferGeometry(); for (const [name, a, per] of [['position', q.positions.slice(), 3], ['normal', q.normals.slice(), 3], ['uv', q.uvs, 2]]) { const b = new THREE.BufferAttribute(a, per); if (per === 3) b.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, b); } geometry.setIndex(new THREE.BufferAttribute(q.indices, 1));
        const f = front(parts[k], parts[k].pictures), b = back(parts[k], parts[k].pictures), meshes = [f, b].map(({ material }) => { const o = new THREE.Mesh(geometry, material); o.frustumCulled = false; o.renderOrder = OVER + parts[k].order + (parts[k].level || 0) / 100; return o; }); return { geometry, sheet: f.sheet, meshes, kept: meshes.filter((_, i) => [f, b][i].kept) }; });
      if (!pose(m)) { ids.forEach(one); for (const p of m.parts) { p.geometry.dispose(); for (const q of p.meshes) if (!p.kept.includes(q)) q.material.dispose(); } return; }
      m.light = lightOn(m); moves.add(m); for (const p of m.parts) for (const q of p.meshes) { group.add(q); shown(q, true); }
    };
    // many begin one a frame, not all in the one of the press
    for (const g of sheets) { const next = { ids: g.map((q) => q.id), begin: () => begin(g), drop: () => { leave(g); for (const q of g) one(q.id); } }; if (many && !body.still()) line.push(next); else next.begin(); }
  }
  const clear = (which) => { for (let i = line.length - 1; i >= 0; i--) if (which(line[i])) line.splice(i, 1)[0].drop(); };
  const stop = (id) => { clear((q) => q.ids.includes(id)); for (const m of [...moves]) if (m.ids.includes(id)) arrived(m); };
  function step(dt) {
    for (const m of [...moves]) { m.time += Math.min(0.05, dt) * m.speed; if (!pose(m)) arrived(m); } if (line.length) line.shift().begin(); if (!moves.size) return;
    let last = null, soft = 0; for (const m of moves) { last = m; soft += Math.min(0.09, SOFT * m.loose) / moves.size; } takeShade(renderer, [...moves].flatMap((m) => m.parts), { ...last.light, soft });
  }
  return { start, stop, step, moving: () => moves.size + line.length, end() { clear(() => true); for (const m of [...moves]) arrived(m); }, dispose() { clear(() => true); for (const m of [...moves]) away(m); } };
}
