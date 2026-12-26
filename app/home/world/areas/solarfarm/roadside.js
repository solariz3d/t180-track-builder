// app/home/world/areas/solarfarm/roadside.js: THE ROWS BY THE ROAD. The field stands on its level shelf, over the eye of whoever drives up to it; these short trackers stand
// on the slope outside the fence, so the way in goes between glass. Where they stand: layout.js ROADSIDE.
//
//   makeRoadside({ ctx, rows, shadow }) -> { group, feet, tick(camera, far), setSun(tilt), dispose }
//     shadow   the kit's shadow of the slope: these rows do not stand on level ground, so the field's own sum for its shade does not fit them
//     feet     what they cover, for the desert to keep its bushes off
// A row lies level on the mean height of its own ground, lifted where the ground rises under it, and its piles are as long as the ground asks for.
import { ROADSIDE, SHORT, TABLE, A, B, YAW, ENTRY, offLine, turnOf } from './layout.js';
import { KIND, LIFT, STATE } from './glass.js';

const WHOLE = 42;   // m from the eye to a table's nearest point

export async function makeRoadside({ ctx, rows, shadow }) {
  const { THREE } = ctx, group = new THREE.Group(), geos = [], land = ctx.land.local(ctx.place), N = ROADSIDE.length; group.name = 'solarfarm-roadside';
  const axis = ROADSIDE.map((t) => { let sum = 0, hi = -Infinity, n = 0; const half = t.length / 2; for (let i = -4; i <= 4; i++) for (const w of [-1, 0, 1]) { const u = i / 4 * half, y = land(t.x + u * A[0] + w * B[0], t.z + u * A[1] + w * B[1]); sum += y; n++; hi = Math.max(hi, y); } const mean = sum / n; return mean + TABLE.axis + Math.max(0, hi - mean - 0.3); });
  const dust = ROADSIDE.map((t, i) => (t.state === 1 ? 0.04 : Math.min(0.9, 0.3 + 0.4 * Math.exp(-Math.max(0, offLine(ENTRY[0].p, t.x, t.z) - t.length / 2 - 5) / 20) + (i * 0.618 % 1) * 0.12)));   // the ones being washed are nearly clean
  const postsOf = (s) => Array.from({ length: s.posts }, (_, i) => (i / (s.posts - 1) - 0.5) * (s.length - 1.8)), kindOf = (t) => SHORT.findIndex((s) => s.n === t.n);
  // two lengths, each whole close by, plain further off, and from afar (far.js) the plate alone
  const sets = []; for (const s of SHORT) for (const detail of [2, 1, -1]) { const posts = detail < 0 ? [] : postsOf(s), g = await rows.tableOf({ n: s.n, detail, posts, foot: 2, box: detail > 0, ...(detail < 0 ? { sides: KIND.edge } : {}) }), at = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);   // not marked as changing: send() says when it did
    const meshes = [[g.glass, rows.mats.glass], [g.metal, rows.mats.metal]].map(([src, m]) => { const i = new THREE.InstancedBufferGeometry(); i.setIndex(src.index); for (const k in src.attributes) i.setAttribute(k, src.attributes[k]); i.setAttribute('aTab', at); i.instanceCount = N; geos.push(i); const o = new THREE.Mesh(i, m); o.frustumCulled = false; o.name = detail < 0 ? 'roadside-far' : `roadside-${detail}`; group.add(o); return o; });
    sets.push({ at, meshes, n: 0 }); }
  const put = (s, i) => { const t = ROADSIDE[i]; s.at.array.set([t.x, axis[i], t.z, 12000 + i + dust[i] + STATE * t.state], 4 * s.n++); };
  const send = (s) => { for (const m of s.meshes) { m.geometry.instanceCount = s.n; m.visible = s.n > 0; } s.at.needsUpdate = true; };
  for (let i = 0; i < N; i++) for (const d of [0, 1, 2]) put(sets[3 * kindOf(ROADSIDE[i]) + d], i); sets.forEach(send);   // all shown at first, so all are compiled

  // what throws their shadow: plain plates that turn with them, and the piles; never drawn themselves
  const plate = new THREE.BoxGeometry(1, 0.05, TABLE.chord).translate(0, LIFT, 0), pile = new THREE.BoxGeometry(0.1, 2, 0.16).translate(0, -1, 0); geos.push(plate, pile);
  const feetOf = ROADSIDE.flatMap((t, i) => postsOf(SHORT[kindOf(t)]).map((u) => [t.x + u * A[0], axis[i], t.z + u * A[1]])), long = new THREE.Vector3();
  const throwers = [new THREE.InstancedMesh(plate, rows.mats.metal, N), new THREE.InstancedMesh(pile, rows.mats.metal, feetOf.length)], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  Q.setFromEuler(E.set(0, YAW, 0)); feetOf.forEach((p, i) => throwers[1].setMatrixAt(i, M.compose(V.set(...p), Q, one)));
  for (const m of throwers) { m.visible = false; m.name = 'roadside-thrower'; group.add(m); (shadow.later = shadow.later || []).push(m); }
  const setSun = (tilt) => { ROADSIDE.forEach((t, i) => throwers[0].setMatrixAt(i, M.compose(V.set(t.x, axis[i], t.z), Q.setFromEuler(E.set(turnOf(t.state, tilt), YAW, 0)), long.set(t.length, 1, 1)))); throwers[0].instanceMatrix.needsUpdate = true; };

  const eye = new THREE.Vector3(), was = new THREE.Vector3(1e9, 0, 0); let farWas = false;
  const tick = (camera, far = false) => { group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)); if (far === farWas && (far || eye.distanceToSquared(was) < 2)) return; farWas = far; was.copy(eye); for (const s of sets) s.n = 0;
    ROADSIDE.forEach((t, i) => { const dx = eye.x - t.x, dz = eye.z - t.z, u = Math.max(0, Math.abs(dx * A[0] + dz * A[1]) - t.length / 2), v = dx * B[0] + dz * B[1]; put(sets[3 * kindOf(t) + (far ? 2 : Math.hypot(u, v, eye.y - axis[i]) < WHOLE ? 0 : 1)], i); }); sets.forEach(send); };
  const feet = ROADSIDE.map((t) => ({ x: t.x, z: t.z, w: t.length * A[0] + 1, d: t.length * Math.abs(A[1]) + TABLE.chord + 0.6 }));
  return { group, feet, tick, setSun, dispose: () => { geos.forEach((g) => g.dispose()); throwers.forEach((t) => t.dispose()); } };
}
