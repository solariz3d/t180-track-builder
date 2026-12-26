// environmentfile.js: A SCENE SOMEBODY BROUGHT IN, looked at before anything is made of it. One .glb file (Blender: File, Export, glTF 2.0). Pure: bytes in, words or clean bytes out.
//
// THE FILE IS NOT TRUSTED. Nothing it names is ever fetched: a buffer or a picture that points outside the file is refused here, and the reader (app/preview/ownworld.js) gets the file as this
// one writes it again, with the shapes, materials and pictures and nothing else: no lights, cameras, movements or skins.
//
//   inspect(bytes)     -> { glb, triangles, objects, pictures, memory, notes }     bytes: a Uint8Array. glb: the file as the reader gets it. memory: what its pictures take on the graphics card, bytes.
//                         notes: lines for the person, when it will be slow or looks odd. Throws an Error whose message is for the person to read
//   sizeOf(bytes)      -> [w, h] of a PNG, JPEG or WebP picture, or null
//   shaOf(bytes)       -> Promise of the file's sha-256, 64 letters
//   idOf(sha)          -> the word a track keeps for it (`world`): the same file is the same environment on every PC
//   stampOf(pieces)    -> Promise of what a track remembers of the whole: the file's own sha while it is one piece where it was made, otherwise that of the list
//   pieceOf(sha)       -> { file, sha, at: [0, 0, 0], turn: 0, size: 1 }     AN ENVIRONMENT IS A LIST OF PIECES: at in metres, turn in radians about the upright, size as a factor
'use strict';

const MOST_BYTES = 512 * 1048576, MOST_JSON = 64 * 1048576, MOST_SIDE = 16384, MOST_TRIANGLES = 2e7, HEAVY_TRIANGLES = 3e6, HEAVY_MEMORY = 2 * 1024 ** 3, SHOWN_SIDE = 4096;
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0, be = (b, i, n) => { let v = 0; for (let k = 0; k < n; k++) v = v * 256 + b[i + k]; return v; };
const word = (b, i, n = 4) => String.fromCharCode(...b.subarray(i, i + n));
const broken = (why) => new Error(`This file could not be read: ${why}. Export it from Blender again: File, Export, glTF 2.0, format glTF Binary (.glb).`);

function sizeOf(b) {
  if (b.length > 24 && be(b, 0, 4) === 0x89504e47) return [be(b, 16, 4), be(b, 20, 4)];
  if (b.length > 30 && word(b, 0) === 'RIFF' && word(b, 8) === 'WEBP') { const k = word(b, 12);
    if (k === 'VP8X') return [1 + b[24] + b[25] * 256 + b[26] * 65536, 1 + b[27] + b[28] * 256 + b[29] * 65536];
    if (k === 'VP8L') { const v = u32(b, 21); return [(v & 16383) + 1, ((v >>> 14) & 16383) + 1]; }
    return [(b[26] | (b[27] << 8)) & 16383, (b[28] | (b[29] << 8)) & 16383]; }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [be(b, i + 7, 2), be(b, i + 5, 2)];
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue; } i += 2 + be(b, i + 2, 2); }
  return null;
}

// what a reader without the packing library cannot open, and where the switch is that made it
const PACKED = { KHR_draco_mesh_compression: 'Compression', EXT_meshopt_compression: 'Compression', KHR_meshopt_compression: 'Compression', KHR_texture_basisu: 'KTX2 pictures' };
const KEPT = ['asset', 'scene', 'scenes', 'nodes', 'meshes', 'materials', 'textures', 'images', 'samplers', 'accessors', 'bufferViews', 'buffers', 'extensionsUsed', 'extensionsRequired'];

function inspect(b) {
  if (!(b instanceof Uint8Array) || b.length < 20) throw broken('it is empty or cut short');
  if (b.length > MOST_BYTES) throw new Error(`This file is ${Math.round(b.length / 1048576)} MB; the most is ${MOST_BYTES / 1048576} MB. Smaller pictures in Blender help most.`);
  if (word(b, 0) !== 'glTF') throw broken('it is not a .glb');
  if (u32(b, 4) !== 2) throw broken(`it is glTF ${u32(b, 4)}, and this builder reads 2`);
  if (u32(b, 8) !== b.length) throw broken('it is cut short');
  const n = u32(b, 12); if (word(b, 16) !== 'JSON' || n > MOST_JSON || 20 + n > b.length) throw broken('its first part is damaged');
  let j; try { j = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(20, 20 + n))); } catch (e) { throw broken('its first part is damaged'); }
  let bin = new Uint8Array(0); const at = 20 + n; if (at + 8 <= b.length) { const m = u32(b, at); if (at + 8 + m > b.length) throw broken('it is cut short'); if (word(b, at + 4, 3) === 'BIN') bin = b.subarray(at + 8, at + 8 + m); }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw broken('its first part is damaged');
  const list = (k) => { const v = j[k]; if (v === undefined) return []; if (!Array.isArray(v) || !v.every((x) => x && typeof x === 'object')) throw broken(`its ${k} are damaged`); return v; };
  for (const k of ['buffers', 'images']) if (list(k).some((x) => x.uri !== undefined)) throw new Error('This file points to other files or addresses, and nothing outside it is opened. In Blender\'s export choose glTF Binary (.glb): it puts everything into the one file.');
  for (const x of Array.isArray(j.extensionsRequired) ? j.extensionsRequired : []) if (PACKED[x]) throw new Error(`This file was saved with ${PACKED[x]} on, which this builder cannot open. Export it again with that switched off.`);
  if (list('buffers').length > 1 || (j.buffers && j.buffers[0].byteLength > bin.length)) throw broken('its shapes are cut short');
  const views = list('bufferViews'), acc = list('accessors'), meshes = list('meshes'), nodes = list('nodes'), whole = (v) => Number.isInteger(v) && v >= 0;
  for (const v of views) if (!whole(v.byteLength) || !whole(v.byteOffset || 0) || (v.byteOffset || 0) + v.byteLength > bin.length) throw broken('its shapes are cut short');
  for (const a of acc) if (!whole(a.count) || a.count > 2 ** 28 || (a.bufferView !== undefined && !views[a.bufferView]) || a.count > (a.bufferView === undefined ? bin.length : views[a.bufferView].byteLength)) throw broken('its shapes are damaged');   // (a count larger than the bytes there are would be made room for before anybody looked)

  // how much of it stands in the scene: a mesh counts as often as it is used. A node reached twice, or by itself, is not a scene
  const seen = new Set(), scene = list('scenes')[j.scene || 0]; let triangles = 0, objects = 0; const held = new Set(nodes.flatMap((m) => m.children || [])), todo = scene ? [...(scene.nodes || [])] : nodes.map((_, i) => i).filter((i) => !held.has(i));
  while (todo.length) { const i = todo.pop(), o = nodes[i]; if (!o || seen.has(i)) throw broken('its objects are tangled'); seen.add(i); todo.push(...(o.children || [])); if (o.mesh === undefined) continue;
    const m = meshes[o.mesh]; if (!m || !Array.isArray(m.primitives)) throw broken('its objects are damaged');
    for (const p of m.primitives) { const pos = acc[p.attributes && p.attributes.POSITION], idx = p.indices === undefined ? pos : acc[p.indices]; if (!pos || !idx) throw broken('its shapes are damaged'); if ((p.mode === undefined ? 4 : p.mode) >= 4) { triangles += Math.floor(idx.count / 3); objects++; } } }
  if (!triangles) throw new Error('There is nothing to stand on in this file: no surfaces were found. In Blender\'s export, untick "Selected Objects" if nothing was selected.');

  if (triangles > MOST_TRIANGLES) throw new Error(`This scene has ${(triangles / 1e6).toFixed(1)} million triangles; the most is ${MOST_TRIANGLES / 1e6} million. In Blender the Decimate modifier brings a shape down.`);

  let memory = 0, large = 0; const pictures = list('images').map((im, i) => { const v = views[im.bufferView]; if (!v) throw broken('one of its pictures is missing');
    const d = sizeOf(bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)); if (!d) throw new Error(`Picture ${i + 1} in this file (${String(im.name || 'no name').slice(0, 40)}) is not a PNG, JPEG or WebP.`);
    if (!d[0] || !d[1] || Math.max(...d) > MOST_SIDE) throw new Error(`Picture ${i + 1} in this file is ${d[0]} x ${d[1]}; the most is ${MOST_SIDE} on a side.`);
    const k = Math.min(1, SHOWN_SIDE / Math.max(...d)); if (k < 1) large++; memory += d[0] * d[1] * k * k * 4 * 4 / 3; return d; });
  const notes = [];
  if (triangles > HEAVY_TRIANGLES) notes.push(`It has ${(triangles / 1e6).toFixed(1)} million triangles: it may be slow.`);
  if (memory > HEAVY_MEMORY) notes.push(`Its pictures take ${(memory / 1024 ** 3).toFixed(1)} GB of the graphics card's memory: it may be slow.`);
  if (large) notes.push(`${large === 1 ? 'One picture is' : `${large} pictures are`} shown at ${SHOWN_SIDE} on a side.`);

  // written again: only what is kept, and every picture named in the plain place, whatever its kind
  const clean = Object.fromEntries(KEPT.filter((k) => j[k] !== undefined).map((k) => [k, j[k]])), without = (o, ...ks) => { const c = { ...o }; for (const k of ks) delete c[k]; return c; };
  const skip = (e) => { if (!Array.isArray(e)) return undefined; return e.filter((x) => typeof x === 'string' && !/_texture_|punctual|gpu_instancing|animation/i.test(x)); };
  clean.extensionsUsed = skip(j.extensionsUsed); clean.extensionsRequired = skip(j.extensionsRequired); for (const k of ['extensionsUsed', 'extensionsRequired']) if (!clean[k] || !clean[k].length) delete clean[k];
  clean.nodes = nodes.map((o) => without(o, 'camera', 'skin', 'extensions', 'extras', 'weights')); clean.meshes = meshes.map((m) => ({ ...without(m, 'extras', 'weights'), primitives: m.primitives.map((p) => without(p, 'targets', 'extras', 'extensions')) }));
  if (j.textures) clean.textures = list('textures').map((t) => { const e = t.extensions && Object.values(t.extensions).find((x) => x && whole(x.source)); return { ...without(t, 'extensions', 'extras'), source: e ? e.source : t.source }; });
  const text = new TextEncoder().encode(JSON.stringify(clean)), J = text.length + (4 - text.length % 4) % 4, B = bin.length + (4 - bin.length % 4) % 4, glb = new Uint8Array(12 + 8 + J + (B ? 8 + B : 0)), put = new DataView(glb.buffer);
  glb.fill(32, 20 + text.length, 20 + J); put.setUint32(0, 0x46546c67, true); put.setUint32(4, 2, true); put.setUint32(8, glb.length, true); put.setUint32(12, J, true); put.setUint32(16, 0x4e4f534a, true); glb.set(text, 20);
  if (B) { put.setUint32(20 + J, B, true); put.setUint32(24 + J, 0x004e4942, true); glb.set(bin, 28 + J); }
  return { glb, triangles, objects, pictures, memory, notes };
}

const hex = (buf) => [...new Uint8Array(buf)].map((v) => v.toString(16).padStart(2, '0')).join('');
const shaOf = async (bytes) => hex(await globalThis.crypto.subtle.digest('SHA-256', bytes));
const idOf = (sha) => `own-${sha.slice(0, 28)}`;
const isOwn = (w) => typeof w === 'string' && /^own-[0-9a-f]{28}$/.test(w);
const pieceOf = (sha) => ({ file: `${sha}.glb`, sha, at: [0, 0, 0], turn: 0, size: 1 });
const asMade = (p) => p.at.every((v) => v === 0) && p.turn === 0 && p.size === 1;
const stampOf = async (pieces) => (pieces.length === 1 && asMade(pieces[0]) ? pieces[0].sha : shaOf(new TextEncoder().encode(JSON.stringify(pieces.map((p) => [p.sha, ...p.at, p.turn, p.size])))));

module.exports = { inspect, sizeOf, shaOf, idOf, isOwn, pieceOf, stampOf, SHOWN_SIDE };
