// glbscene.js: sceneFromGlb(buffer) -> scene, a glTF 2.0 binary (.glb, as Blender writes it) read into the export's own scene shape
// (src/export/scene.js), so a piece made in Blender can go through the same last steps as a track made here: flattenForAc and ensureDiffuse
// (src/export/acready.js), then writeKn5 (src/export/kn5write.js) and the track's other files (src/export/trackfiles.js), which all take a scene.
// src/export/gltf.js is the other direction (scene -> glb). This is the way back, and nothing under src/ has one.
//
// What it keeps, as gltf.js writes it the other way:
//   · a node with a mesh is a kn5 mesh of the NODE's name (the object's name in Blender, where the physics prefix 1ROAD_ / 1WALL_ is typed), one per
//     triangle primitive (a second primitive is <name>_1), its Float32 positions and normals as they are, its uv as (u, 1 - v) (glTF holds v = 0 at the
//     top, the scene at the bottom), its indices as unsigned shorts;
//   · a node with no mesh, or one that carries a transform or children, is a dummy with that matrix (glTF's column-major matrix is, number for number,
//     kn5's stored order), so an AC_ empty keeps its place and flattenForAc bakes everything else into world space;
//   · one material per glTF material, of the same name, as the builder's own plain road material (ksPerPixel, no sampler: ensureDiffuse binds one).
// What it refuses (GlbSceneError, err.code): a file that is not a glb, a primitive that is not triangles, a mesh with no normals, a mesh past 65,535
// vertices, a sparse accessor. It never repairs: a writer of this scene that guessed would move a road.
'use strict';

class GlbSceneError extends Error {
  constructor(code, message) { super(`${code}: ${message}`); this.name = 'GlbSceneError'; this.code = code; }
}
const fail = (code, message) => { throw new GlbSceneError(code, message); };
const READ = { 5120: ['getInt8', 1], 5121: ['getUint8', 1], 5122: ['getInt16', 2], 5123: ['getUint16', 2], 5125: ['getUint32', 4], 5126: ['getFloat32', 4] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const isIdentity = (m) => m.every((x, i) => Math.abs(x - IDENTITY[i]) < 1e-12);
const MAX_VERTICES = 65535;   // src/export/scene.js: a kn5 mesh's indices are 16-bit

/** The two chunks of a .glb: its JSON and its binary buffer. */
function chunks(buf) {
  if (!Buffer.isBuffer(buf)) buf = Buffer.from(buf || []);
  if (buf.length < 20 || buf.toString('latin1', 0, 4) !== 'glTF') fail('GLB_NOT_GLB', 'the file does not begin with a glTF binary header');
  if (buf.readUInt32LE(4) !== 2) fail('GLB_NOT_GLB', `glTF binary version ${buf.readUInt32LE(4)}, not 2`);
  if (buf.readUInt32LE(8) !== buf.length) fail('GLB_CUT_SHORT', `the header says ${buf.readUInt32LE(8)} bytes and the file has ${buf.length}`);
  const jl = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4E4F534A || 20 + jl > buf.length) fail('GLB_NOT_GLB', 'the first chunk is not the JSON chunk');
  let json;
  try { json = JSON.parse(buf.toString('utf8', 20, 20 + jl)); } catch (e) { fail('GLB_NOT_GLB', `the JSON chunk does not parse (${e.message})`); }
  let bin = Buffer.alloc(0);
  const o = 20 + jl;
  if (o < buf.length) {
    if (o + 8 > buf.length || buf.readUInt32LE(o + 4) !== 0x004E4942 || o + 8 + buf.readUInt32LE(o) > buf.length) fail('GLB_CUT_SHORT', 'the binary chunk runs past the end of the file');
    bin = buf.subarray(o + 8, o + 8 + buf.readUInt32LE(o));
  }
  return { json, bin };
}

/** Accessor i as plain numbers, `width` to an element. */
function accessor(json, bin, i) {
  const a = (json.accessors || [])[i]; if (!a) fail('GLB_BAD_ACCESSOR', `accessor ${i} does not exist`);
  if (a.sparse) fail('GLB_SPARSE', `accessor ${i} is sparse, which this reader does not read`);
  const rd = READ[a.componentType], w = WIDTH[a.type], v = (json.bufferViews || [])[a.bufferView];
  if (!rd || !w || !v) fail('GLB_BAD_ACCESSOR', `accessor ${i} has no readable type or view`);
  const size = rd[1] * w, stride = v.byteStride || size, start = (v.byteOffset || 0) + (a.byteOffset || 0);
  if (!(a.count > 0) || start + stride * (a.count - 1) + size > bin.length) fail('GLB_CUT_SHORT', `accessor ${i} runs past the binary chunk`);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), out = new Array(a.count * w);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < w; c++) out[k * w + c] = dv[rd[0]](start + k * stride + c * rd[1], true);
  return { data: out, width: w, count: a.count, float: a.componentType === 5126 };
}

/** A node's own matrix, in glTF's column-major order: its `matrix`, or its translation · rotation · scale. */
function matrixOf(n) {
  if (n.matrix) { if (n.matrix.length !== 16 || !n.matrix.every(Number.isFinite)) fail('GLB_BAD_NODE', `node ${n.name} matrix is not 16 numbers`); return n.matrix.slice(); }
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1];
}

// the builder's own plain road material (src/geom/mesh.js), under the glTF material's name
const materialOf = (name) => ({
  name, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0,
  props: [{ name: 'ksAmbient', value: [0.45] }, { name: 'ksDiffuse', value: [0.55] }, { name: 'ksSpecular', value: [0.15] },
    { name: 'ksSpecularEXP', value: [20] }, { name: 'ksEmissive', value: [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }],
  samplers: [],
});

function sceneFromGlb(buf) {
  const { json, bin } = chunks(buf);
  const materials = (json.materials || []).map((m, i) => materialOf(m.name || `material_${i}`));
  let plain = -1;   // the material of a primitive that names none
  const meshNodes = (name, mesh) => mesh.primitives.map((p, k) => {
    const at = k ? `${name}_${k}` : name;
    if (p.mode !== undefined && p.mode !== 4) fail('GLB_NOT_TRIANGLES', `mesh ${at} has a primitive of mode ${p.mode}; only triangles are a kn5 mesh`);
    const pos = accessor(json, bin, p.attributes.POSITION);
    if (!pos.float || pos.width !== 3) fail('GLB_BAD_ACCESSOR', `mesh ${at} POSITION is not a float VEC3`);
    if (pos.count > MAX_VERTICES) fail('GLB_TOO_MANY_VERTICES', `mesh ${at} has ${pos.count} vertices; a kn5 mesh holds at most ${MAX_VERTICES}`);
    if (p.attributes.NORMAL === undefined) fail('GLB_NO_NORMALS', `mesh ${at} has no normals`);
    const nrm = accessor(json, bin, p.attributes.NORMAL);
    if (!nrm.float || nrm.width !== 3 || nrm.count !== pos.count) fail('GLB_BAD_ACCESSOR', `mesh ${at} NORMAL does not match its vertices`);
    const uvs = new Float32Array(pos.count * 2);
    if (p.attributes.TEXCOORD_0 !== undefined) {
      const uv = accessor(json, bin, p.attributes.TEXCOORD_0);
      if (!uv.float || uv.width !== 2 || uv.count !== pos.count) fail('GLB_BAD_ACCESSOR', `mesh ${at} TEXCOORD_0 is not a float VEC2 of its vertices`);
      for (let v = 0; v < pos.count; v++) { uvs[2 * v] = uv.data[2 * v]; uvs[2 * v + 1] = 1 - uv.data[2 * v + 1]; }
    }
    let idx;
    if (p.indices === undefined) idx = Array.from({ length: pos.count }, (_, v) => v);
    else { const ix = accessor(json, bin, p.indices); if (ix.float || ix.width !== 1) fail('GLB_BAD_ACCESSOR', `mesh ${at} indices are not unsigned scalars`); idx = ix.data; }
    if (idx.length % 3 || idx.some((v) => v >= pos.count)) fail('GLB_BAD_ACCESSOR', `mesh ${at} indices are not whole triangles of its vertices`);
    let material = p.material;
    if (material === undefined) { if (plain < 0) { plain = materials.length; materials.push(materialOf('glb_plain')); } material = plain; }
    else if (!materials[material]) fail('GLB_BAD_ACCESSOR', `mesh ${at} names material ${material}, which does not exist`);
    return { type: 'mesh', name: at, material, positions: Float32Array.from(pos.data), normals: Float32Array.from(nrm.data), uvs, indices: Uint16Array.from(idx),
      castShadows: true, visible: true, transparent: false, renderable: true };
  });
  const nodes = json.nodes || [], seen = new Set();
  const build = (i) => {
    const n = nodes[i]; if (!n) fail('GLB_BAD_NODE', `node ${i} does not exist`);
    if (seen.has(i)) fail('GLB_BAD_NODE', `node ${i} is reached twice`);
    seen.add(i);
    const mesh = n.mesh !== undefined ? (json.meshes || [])[n.mesh] : null;
    if (n.mesh !== undefined && !mesh) fail('GLB_BAD_NODE', `node ${i} names mesh ${n.mesh}, which does not exist`);
    const name = n.name || (mesh && mesh.name); if (!name) fail('GLB_BAD_NODE', `node ${i} has no name`);
    const own = mesh ? meshNodes(name, mesh) : [], M = matrixOf(n), kids = (n.children || []).flatMap(build);
    if (mesh && isIdentity(M) && !kids.length) return own;   // a mesh in place: no dummy over it
    return [{ type: 'dummy', name, matrix: M, children: own.concat(kids) }];
  };
  const sc = (json.scenes || [])[json.scene || 0]; if (!sc) fail('GLB_BAD_NODE', 'the file has no scene');
  return { textures: [], materials, root: { type: 'dummy', name: sc.name || 'scene', matrix: IDENTITY.slice(), children: (sc.nodes || []).flatMap(build) } };
}

module.exports = { sceneFromGlb, GlbSceneError };
