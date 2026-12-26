// own-environment.js: small scenes made in code for the own-environment tests: a .glb as Blender's exporter lays one out
'use strict';
const zlib = require('node:zlib');
/** { json, bin } -> the bytes of a .glb */
function glbOf({ json, bin }) {
  const text = new TextEncoder().encode(JSON.stringify(json)), J = text.length + (4 - text.length % 4) % 4, B = bin.length + (4 - bin.length % 4) % 4, out = new Uint8Array(28 + J + B), v = new DataView(out.buffer);
  out.fill(32, 20, 20 + J); v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true); v.setUint32(12, J, true); v.setUint32(16, 0x4e4f534a, true); out.set(text, 20); v.setUint32(20 + J, B, true); v.setUint32(24 + J, 0x004e4942, true); out.set(bin, 28 + J); return out;
}
/** A scene of parts [{ positions, normals?, uv?, indices, material, at? }] with materials and pictures as given. */
function sceneOf(parts, { materials = [{}], pictures = [] } = {}) {
  const bits = [], views = [], accessors = []; let n = 0; const add = (a, more) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; bits.push(b, new Uint8Array(pad)); views.push({ buffer: 0, byteOffset: n, byteLength: b.length }); n += b.length + pad; if (more) { accessors.push({ bufferView: views.length - 1, ...more }); return accessors.length - 1; } return views.length - 1; };
  const box = (P) => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { min[i % 3] = Math.min(min[i % 3], P[i]); max[i % 3] = Math.max(max[i % 3], P[i]); } return { min, max }; };
  const meshes = parts.map((p) => { const attributes = { POSITION: add(p.positions, { componentType: 5126, count: p.positions.length / 3, type: 'VEC3', ...box(p.positions) }) }; if (p.normals) attributes.NORMAL = add(p.normals, { componentType: 5126, count: p.normals.length / 3, type: 'VEC3' }); if (p.uv) attributes.TEXCOORD_0 = add(p.uv, { componentType: 5126, count: p.uv.length / 2, type: 'VEC2' });
    return { primitives: [{ attributes, indices: add(p.indices, { componentType: p.indices instanceof Uint32Array ? 5125 : 5123, count: p.indices.length, type: 'SCALAR' }), material: p.material || 0 }] }; });
  const images = pictures.map((b) => ({ bufferView: add(b), mimeType: 'image/png' })), json = { asset: { version: '2.0', generator: 'a test' }, scene: 0, scenes: [{ nodes: parts.map((_, i) => i) }], nodes: parts.map((p, i) => ({ mesh: i, ...(p.at ? { translation: p.at } : {}) })), meshes, materials, accessors, bufferViews: views };
  if (images.length) Object.assign(json, { images, samplers: [{}], textures: images.map((_, i) => ({ sampler: 0, source: i })) });
  const bin = new Uint8Array(n); let o = 0; for (const b of bits) { bin.set(b, o); o += b.length; } json.buffers = [{ byteLength: n }]; return { json, bin };
}
/** One flat square, 200 m a side, with a picture if one is given. */
const plate = (picture) => sceneOf([{ positions: new Float32Array([-100, 0, -100, 100, 0, -100, 100, 0, 100, -100, 0, 100]), indices: new Uint16Array([0, 2, 1, 0, 3, 2]) }], picture ? { pictures: [picture] } : {});
/** The first bytes of a PNG that says it is w x h. */
function PNG(w, h) { const b = new Uint8Array(40), v = new DataView(b.buffer); b.set([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]); v.setUint32(16, w); v.setUint32(20, h); return b; }
/** A whole small PNG, w x h, each pixel from at(x, y) -> [r, g, b]. */
function picture(w, h, at) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(at(x, y), y * (w * 3 + 1) + 1 + x * 3);
  const part = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length, 0); b.copy(o, 4); o.writeUInt32BE(zlib.crc32(b), d.length + 8); return o; }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 2], 8);
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(raw)), part('IEND', Buffer.alloc(0))]));
}
/** A small valley as somebody might make it: hills round a flat floor in chequered grass, and some coloured blocks standing about. 1.2 km across. */
function valley() {
  const n = 80, half = 600, P = [], N = [], T = [], I = [], h = (x, z) => { const r = Math.hypot(x, z) / half; return r < 0.45 ? 0 : 170 * (r - 0.45) ** 2 * (2.6 + Math.sin(Math.atan2(z, x) * 5) + 0.5 * Math.sin(x / 40) * Math.cos(z / 55)); };
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n * 2 - 1) * half, z = (j / n * 2 - 1) * half, a = h(x - 2, z) - h(x + 2, z), b = h(x, z - 2) - h(x, z + 2), l = Math.hypot(a, 4, b); P.push(x, h(x, z), z); N.push(a / l, 4 / l, b / l); T.push(i / 4, j / 4); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  const block = (w, t) => { const p = [], m = [], k = []; for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, o = p.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], e = [0, 0, 0]; q[ax] = s; q[u] = a * s; q[v] = b; e[ax] = s; p.push(q[0] * w, (q[1] + 1) * t / 2, q[2] * w); m.push(...e); } k.push(o, o + 1, o + 2, o, o + 2, o + 3); } return { positions: new Float32Array(p), normals: new Float32Array(m), indices: new Uint16Array(k) }; };
  return sceneOf([{ positions: new Float32Array(P), normals: new Float32Array(N), uv: new Float32Array(T), indices: new Uint32Array(I) }, { ...block(14, 60), material: 1, at: [120, 0, -140] }, { ...block(10, 34), material: 2, at: [-160, 0, -60] }, { ...block(20, 22), material: 1, at: [60, 0, 170] }],
    { materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.95 } }, { pbrMetallicRoughness: { baseColorFactor: [0.75, 0.12, 0.08, 1], metallicFactor: 0, roughnessFactor: 0.6 } }, { pbrMetallicRoughness: { baseColorFactor: [0.9, 0.9, 0.92, 1], metallicFactor: 1, roughnessFactor: 0.25 } }],
      pictures: [picture(64, 64, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? [96, 138, 62] : [120, 160, 78])] });
}
module.exports = { valley, picture, glbOf, sceneOf, plate, PNG };
