// app/home/world/kn5car.js: a CAR's kn5 read in the hub's page (L319 A): bytes in (the native side hands them over from the player's own AC folder; the
// hub ships no car), and out its textures (name, DDS bytes), materials and meshes in world space. node --test app/test/world-kn5.test.js
//
// The same reading as the builder's two readers, in one pass and without Buffer or fs: the node tree and its transforms as tools/kn5.cjs readKn5 (a
// mesh's world position is its vertex times its dummies' matrices, child first, in float64 and stored as float32, so the two agree to the bit), the
// textures and materials as app/preview/kn5look.js readLook (the same objects), and what neither keeps: each vertex's normal (turned by the same
// matrices, not moved, then made unit length) and uv (as stored: kn5 holds the image's top row at v = 0, which is how a DDS is laid out, so the
// world uploads its textures unflipped). Anything else is refused with where: no magic, a node class other than 1 or 2, a short file, bytes after
// the tree, an index past its mesh's vertices.
//
//   readCar(bytes) -> { version, textures: [{ name, bytes }], materials: [...readLook's], meshes: [{ name, path, material, positions, normals, uvs,
//                       indices, visible, transparent, castShadows }], dummies: [{ name, path, m }] }   (throws Kn5Error; m: the dummy's world matrix,
//                       16 numbers, a point times m as the meshes' are)
//   assemblyOf(car) -> { corners, tagOf }   each corner's wheel assembly from the car's own node tree (L361, below mergeByMaterial)
//   mergeByMaterial(meshes, tagOf?)        with tagOf, each group also carries wheel: one number a vertex, tagOf(its mesh)
(function () {
'use strict';

class Kn5Error extends Error { constructor(m) { super(m); this.name = 'Kn5Error'; } }
const utf8 = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

function readCar(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 0;
  const need = (n, what) => { if (o + n > b.length) throw new Kn5Error(`the kn5 ends inside ${what} (offset ${o}, ${b.length} bytes)`); };
  const i32 = (w) => { need(4, w); const x = v.getInt32(o, true); o += 4; return x; };
  const u32 = (w) => { need(4, w); const x = v.getUint32(o, true); o += 4; return x; };
  const f32 = (w) => { need(4, w); const x = v.getFloat32(o, true); o += 4; return x; };
  const u8 = (w) => { need(1, w); return b[o++]; };
  const str = (w) => { const n = i32(w); if (n < 0 || n > 1 << 20) throw new Kn5Error(`a ${n}-byte string in ${w} (offset ${o - 4})`); need(n, w); const s = utf8.decode(b.subarray(o, o + n)); o += n; return s; };
  need(6, 'the magic');
  if (String.fromCharCode(...b.subarray(0, 6)) !== 'sc6969') throw new Kn5Error('not a kn5 (no sc6969 magic)');
  o = 6;
  const version = i32('the version'); if (version > 5) i32('the extra header of version 6');
  const textures = [];
  for (let n = i32('the texture count'), k = 0; k < n; k++) {
    i32('a texture flag'); const name = str('a texture name'), size = i32('a texture size');
    if (size < 0) throw new Kn5Error(`texture ${name} has size ${size}`);
    need(size, `texture ${name}`); textures.push({ name, bytes: b.subarray(o, o + size) }); o += size;
  }
  const materials = [];
  for (let n = i32('the material count'), k = 0; k < n; k++) {
    const m = { name: str('a material name'), shader: str('a shader name'), alphaBlend: u8('alphaBlend'), alphaTested: u8('alphaTested') === 1, depthMode: i32('depthMode'), props: [], samplers: [] };
    for (let p = i32('a property count'), j = 0; j < p; j++) {
      const name = str('a property name'), fl = []; for (let q = 0; q < 10; q++) fl.push(f32('property values'));
      m.props.push({ name, a: fl.slice(0, 1), b: fl.slice(1, 3), c: fl.slice(3, 6), d: fl.slice(6, 10) });
    }
    for (let s = i32('a sampler count'), j = 0; j < s; j++) m.samplers.push({ name: str('a sampler name'), slot: i32('a sampler slot'), texture: str('a sampler texture') });
    materials.push(m);
  }
  const mul = (a, m) => { const r = new Float64Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[i * 4 + k] * m[k * 4 + j]; r[i * 4 + j] = s; } return r; };
  const meshes = [], dummies = [];
  function node(P, pth) {
    const at = o, cls = i32('a node class'), name = str('a node name'), nChild = i32('a child count'); u8('a node flag');
    let M = P;
    if (cls === 1) { const m = new Float64Array(16); for (let k = 0; k < 16; k++) m[k] = f32('a dummy matrix'); M = mul(m, P); dummies.push({ name, path: pth, m: Array.from(M) }); }
    else if (cls === 2) {
      const castShadows = u8('castShadows') === 1, visible = u8('isVisible') === 1, transparent = u8('isTransparent') === 1;
      const nv = u32('a vertex count'); need(nv * 44, `mesh ${name}'s vertices`);
      const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
      for (let k = 0; k < nv; k++, o += 44) {
        const x = v.getFloat32(o, true), y = v.getFloat32(o + 4, true), z = v.getFloat32(o + 8, true);
        const nx = v.getFloat32(o + 12, true), ny = v.getFloat32(o + 16, true), nz = v.getFloat32(o + 20, true);
        pos[k * 3] = x * M[0] + y * M[4] + z * M[8] + M[12]; pos[k * 3 + 1] = x * M[1] + y * M[5] + z * M[9] + M[13]; pos[k * 3 + 2] = x * M[2] + y * M[6] + z * M[10] + M[14];
        const a = nx * M[0] + ny * M[4] + nz * M[8], c = nx * M[1] + ny * M[5] + nz * M[9], d = nx * M[2] + ny * M[6] + nz * M[10], l = Math.hypot(a, c, d) || 1;
        nrm[k * 3] = a / l; nrm[k * 3 + 1] = c / l; nrm[k * 3 + 2] = d / l;
        uv[k * 2] = v.getFloat32(o + 24, true); uv[k * 2 + 1] = v.getFloat32(o + 28, true);
      }
      const ni = u32('an index count'); need(ni * 2, `mesh ${name}'s indices`);
      const idx = new Uint16Array(ni); for (let k = 0; k < ni; k++, o += 2) { idx[k] = v.getUint16(o, true); if (idx[k] >= nv) throw new Kn5Error(`mesh ${name}: index ${idx[k]} past its ${nv} vertices`); }
      const material = u32('a mesh material'); u32('a layer'); f32('lodIn'); f32('lodOut'); need(16, 'a bounding sphere'); o += 16; u8('isRenderable');
      meshes.push({ name, path: pth, material, positions: pos, normals: nrm, uvs: uv, indices: idx, visible, transparent, castShadows });
    } else throw new Kn5Error(`node class ${cls} (${name}) at offset ${at}: only 1 (a dummy) and 2 (a mesh) are read`);
    for (let c = 0; c < nChild; c++) node(M, pth + '/' + name);
  }
  node(new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), '');
  if (o !== b.length) throw new Kn5Error(`${b.length - o} bytes after the node tree`);
  return { version, textures, materials, meshes, dummies };
}

// A skin's pictures over the kn5's own textures: AC takes a file in the skin's folder in place of the kn5 texture whose name is the file's whole name
// (extension too), case aside. Returns Map(texture name lowercased -> the file's path) for the names the car's materials use (`used`, lowercased).
function skinOverrides(files, used) {
  if (!Array.isArray(files)) throw new TypeError("skinOverrides: needs the skin's file list");
  const out = new Map();
  for (const p of files) { const name = String(p).split(/[\\/]/).pop().toLowerCase(); if (used.has(name)) out.set(name, p); }
  return out;
}

// The pictures of a material the world shows: [{ slot, texture, srgb }]. The page asks for these (world.js pbrFor) and the worker brings no others (parse-worker.js).
// SOME CARS KEEP THEIR PAINT IN THE DETAIL PICTURE, laid once over the whole car (detailUVMultiplier 1), and their base picture is grey: only the shade in the corners. The game shows base times detail, as far as the base's
// alpha is 0; with the base alone such a car stands grey. A detail repeated over the car is a fine grain and no paint: not shown.
const SLOTS = { txDiffuse: true, txNormal: false, txDetail: true };
const hasPaint = (m) => { const of = (name) => { const p = m.props.find((x) => x.name === name); return p ? p.a[0] : 0; }; return of('useDetail') > 0.5 && Math.abs(of('detailUVMultiplier') - 1) < 0.01; };
function shownPictures(m) { return m.samplers.filter((s) => s.texture && s.name in SLOTS && (s.name !== 'txDetail' || hasPaint(m))).map((s) => ({ slot: s.name, texture: s.texture, srgb: SLOTS[s.name] })); }

// A car's shown meshes merged by material (one draw a material), in the order each material first appears; each mesh's indices moved past the
// vertices before it. bounds: the shown vertices' box ({ lo, hi }), null when nothing is shown. The world's worker runs it, off the page's thread.
// L362 outlets: each group's parts, [{ name, i0, ni }] in its order, is every merged mesh's name and its run of the group's indices.
function mergeByMaterial(meshes, tagOf) {
  if (tagOf !== undefined && typeof tagOf !== 'function') throw new Kn5Error('mergeByMaterial: tagOf must be a function');
  const by = new Map(); let lo = null, hi = null;
  for (const x of meshes) {
    if (!x.visible) continue;
    if (!by.has(x.material)) by.set(x.material, []);
    by.get(x.material).push(x);
    const p = x.positions;
    for (let k = 0; k < p.length; k++) { const a = k % 3; if (!lo) { lo = [p[0], p[1], p[2]]; hi = [p[0], p[1], p[2]]; } if (p[k] < lo[a]) lo[a] = p[k]; if (p[k] > hi[a]) hi[a] = p[k]; }
  }
  const groups = [];
  for (const [material, list] of by) {
    const nv = list.reduce((n, x) => n + x.positions.length / 3, 0), ni = list.reduce((n, x) => n + x.indices.length, 0);
    const g = { material, positions: new Float32Array(nv * 3), normals: new Float32Array(nv * 3), uvs: new Float32Array(nv * 2), indices: new Uint32Array(ni), parts: [] };
    if (tagOf) g.wheel = new Float32Array(nv);
    let v = 0, i = 0;
    for (const x of list) {
      g.parts.push({ name: x.name, i0: i, ni: x.indices.length });   // L362 outlets: each mesh's run of the group's indices, by its name (turbine.js outletsOf)
      g.positions.set(x.positions, v * 3); g.normals.set(x.normals, v * 3); g.uvs.set(x.uvs, v * 2);
      if (tagOf) g.wheel.fill(tagOf(x), v, v + x.positions.length / 3);
      for (let k = 0; k < x.indices.length; k++) g.indices[i + k] = x.indices[k] + v;
      v += x.positions.length / 3; i += x.indices.length;
    }
    groups.push(g);
  }
  return { groups, bounds: lo ? { lo, hi } : null };
}

// A CAR'S WHEEL ASSEMBLY from its own node tree, as AC moves it (L361 A; his 16:32 "each t-180 has different wheel assembly to get correct for the
// wheels turning without ruining the design of how they should turn", and his 17:13 "all wheels on all cars need to be redone completely"). AC moves
// two standard dummies at each corner (LF, RF, LR, RR) from its physics, and no script draws a wheel: SUSP_xx is the corner's swivel body, which
// steers and never spins; WHEEL_xx is the same steer plus the wheel's roll about that dummy's own x (its axle). The car's swivel hinge is vertical
// through the corner's own centre (its suspension file: HJ0=SWIVEL_HINGE at x 0, z 0 of the corner), so a corner steers about the vertical line
// through its WHEEL_ dummy's origin, whatever its SUSP_ dummy's place. A corner with no WHEEL_ dummy has no centre to steer about and stays still,
// its SUSP_ parts with it. Nothing else moves: a HUB_ or any other dummy is the body's. Each mesh is placed by where it hangs, never by its shape.
//   corners: [{ name, wheel: { o, axis, r, meshes, verts, held } | null, susp: { o, meshes, verts, held } | null, pivot, dupes }]   (held: its parts
//     left on the body by the shaft rule below, not in meshes, verts or r)
//     in the order LF, RF, LR, RR; o a dummy's origin, axis the wheel dummy's own x (its axle), r the farthest shown vertex under it from that axle,
//     pivot the corner's steer axis (the vertical line through the wheel's origin; null with no WHEEL_ dummy, the corner still); a dummy missing is
//     null, a name seen twice keeps the first and counts the rest in dupes, and a still corner's susp counts nothing (its parts are the body's)
//   tagOf(mesh) -> 0 the body, 1 + k a wheel's, 5 + k its swivel's (k the corner's place in LF, RF, LR, RR): the deepest WHEEL_ dummy on the mesh's
//     path, else the deepest SUSP_ dummy of a corner that has a wheel, else the body; a held part is the body's, wherever it hangs
const CORNERS = ['LF', 'RF', 'LR', 'RR'], PART = /^(WHEEL|SUSP)_(LF|RF|LR|RR)$/i, TYRE_BAND = 0.5;
function assemblyOf(car) {
  if (!car || !Array.isArray(car.dummies) || !Array.isArray(car.meshes)) throw new Kn5Error('assemblyOf: a car from readCar (dummies and meshes) is needed');
  const corners = CORNERS.map((name) => ({ name, wheel: null, susp: null, pivot: null, dupes: 0 }));
  for (const d of car.dummies) {
    const k = PART.exec(d.name); if (!k) continue;
    const c = corners[CORNERS.indexOf(k[2].toUpperCase())], kind = k[1].toLowerCase(), m = d.m;
    if (c[kind]) { c.dupes++; continue; }
    const o = [m[12], m[13], m[14]], l = Math.hypot(m[0], m[1], m[2]);
    if (!o.every(Number.isFinite) || !(l > 0)) throw new Kn5Error(`assemblyOf: the dummy ${d.name} has no usable matrix`);
    c[kind] = kind === 'wheel' ? { o, axis: [m[0] / l, m[1] / l, m[2] / l], r: 0, meshes: 0, verts: 0, held: 0 } : { o, meshes: 0, verts: 0, held: 0 };
  }
  const pathTag = (mesh) => {
    const segs = String(mesh.path || '').split('/');
    for (const want of ['WHEEL', 'SUSP']) for (let i = segs.length - 1; i >= 0; i--) {
      const k = PART.exec(segs[i]); if (!k || k[1].toUpperCase() !== want) continue;
      const q = CORNERS.indexOf(k[2].toUpperCase()); if (!corners[q].wheel) continue;
      return (want === 'WHEEL' ? 1 : 5) + q;
    }
    return 0;
  };
  // along: a point's place along its wheel's axle, from the wheel's origin; off: how far it stands from that axle
  const along = (w, p, i) => (p[i * 3] - w.o[0]) * w.axis[0] + (p[i * 3 + 1] - w.o[1]) * w.axis[1] + (p[i * 3 + 2] - w.o[2]) * w.axis[2];
  const off = (w, p, i) => { const a = along(w, p, i); return Math.hypot(p[i * 3] - w.o[0] - a * w.axis[0], p[i * 3 + 1] - w.o[1] - a * w.axis[1], p[i * 3 + 2] - w.o[2] - a * w.axis[2]); };
  const widen = (s, a) => { if (a < s[0]) s[0] = a; if (a > s[1]) s[1] = a; };
  const rolled = [], carried = [];   // the shown parts under a WHEEL_ and under a SUSP_, each with its corner
  for (const x of car.meshes) { if (!x.visible) continue; const t = pathTag(x); if (t) (t > 4 ? carried : rolled).push([x, (t - 1) % 4]); }
  // THE SHAFT RULE: a part that reaches inboard past its tyre's inner face by more than the tyre is wide stays on the body, whichever dummy it hangs
  // under. A drive shaft runs from the hub to the middle of the car: steered with its wheel through the hub's wide steer it swings out through the
  // bodywork, and in AC it turns only through the front lock. A cover wider than the tyre reaches past both faces by a few cm and still steers (on the
  // cars measured, the farthest a part left steering reaches is 0.51 of its tyre's width; a shaft reaches 1.46 to 1.54). Inboard is toward the middle
  // of the wheels' origins; with no way to tell (wheels on one side, or a tyre with no width), nothing is held.
  const wheeled = corners.filter((c) => c.wheel), mid = [0, 1, 2].map((j) => wheeled.reduce((s, c) => s + c.wheel.o[j], 0) / (wheeled.length || 1));
  const side = corners.map((c) => { if (!c.wheel) return 0; const w = c.wheel, toMid = (mid[0] - w.o[0]) * w.axis[0] + (mid[1] - w.o[1]) * w.axis[1] + (mid[2] - w.o[2]) * w.axis[2];
    return Math.abs(toMid) < 1e-6 ? 0 : Math.sign(toMid); });
  const shaft = (x, q, [lo, hi]) => { const w = corners[q].wheel, n = x.positions.length / 3; let reach = -Infinity;
    if (side[q] && hi > lo) for (let i = 0; i < n; i++) { const a = along(w, x.positions, i), past = side[q] > 0 ? a - hi : lo - a; if (past > reach) reach = past; }
    return reach > hi - lo; };
  // Under a WHEEL_ the shaft is itself one of the wheel's parts, so the tyre is found without it: the tyre is what stands in the outer part of the
  // wheel (TYRE_BAND of its farthest vertex from the axle, or farther), and a shaft, thin about the axle, never stands there
  const far = corners.map(() => 0), tyre = corners.map(() => [Infinity, -Infinity]);
  for (const [x, q] of rolled) { const w = corners[q].wheel; for (let i = 0, n = x.positions.length / 3; i < n; i++) { const r = off(w, x.positions, i); if (r > far[q]) far[q] = r; } }
  for (const [x, q] of rolled) { const w = corners[q].wheel; for (let i = 0, n = x.positions.length / 3; i < n; i++) if (off(w, x.positions, i) >= far[q] * TYRE_BAND) widen(tyre[q], along(w, x.positions, i)); }
  // Under a SUSP_ the measure is the whole wheel: every WHEEL_ part left turning (span)
  const span = corners.map(() => [Infinity, -Infinity]), held = new Set();
  for (const [x, q] of rolled) {
    const w = corners[q].wheel, n = x.positions.length / 3;
    if (shaft(x, q, tyre[q])) { held.add(x); w.held++; continue; }
    w.meshes++; w.verts += n;
    for (let i = 0; i < n; i++) { const r = off(w, x.positions, i); if (r > w.r) w.r = r; widen(span[q], along(w, x.positions, i)); }
  }
  for (const [x, q] of carried) {
    const c = corners[q];
    if (shaft(x, q, span[q])) { held.add(x); c.susp.held++; } else { c.susp.meshes++; c.susp.verts += x.positions.length / 3; }
  }
  const tagOf = (mesh) => (held.has(mesh) ? 0 : pathTag(mesh));
  for (const c of corners) c.pivot = c.wheel ? c.wheel.o.slice() : null;
  return { corners, tagOf };
}

const api = { readCar, skinOverrides, shownPictures, mergeByMaterial, assemblyOf, Kn5Error };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof self !== 'undefined') self.T180WorldKn5 = api;   // the page (self is its window) and the world's worker
})();
