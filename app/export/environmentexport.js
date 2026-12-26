// environmentexport.js: THE SCENE ROUND THE TRACK GOES ALONG INTO ASSETTO CORSA. A track drawn in an environment somebody brought in is exported as ever, and then the scene is laid beside it in files of its
// own (src/export/environment.js). A track without one, or one in the hub's desert, never comes past prepare(): its export is what it was, byte for byte.
//
//   const scenes = createSceneExport({ E, own, piecesOf, read, picture, say })
//       E, own      src/export/environment.js and src/export/look/own.js, loaded as the exporter's other files are
//       piecesOf(world) -> Promise of { plain, pieces: [{ sha, glb, at, turn, size }] }, or null when it is not on this PC (app/core/environments.js answers `t180:environment-request`)
//       read(glb)   -> Promise of { scene, pictures } (app/preview/ownworld.js readBare: the view's own reader)
//       picture(bytes, side) -> Promise of { width, height, rgba }, no longer than `side`; left out, the page's own way
//       say(text)   told what goes along before the export begins
//   await scenes.prepare(doc, breathe) -> null, or { words, lay(out) }     lay puts the scene into every folder of an export's answer. It never throws over a scene: one that cannot go says why in `words`, and the track goes alone
//   scenes.files(name) of what prepare gave -> Promise of [{ name, bytes }], for a folder with several layouts (app/menubar/layoutsexport.js)
'use strict';
const F = require('../core/environmentfile.js');
const SIDE = 4096, LEAST = 256, PICTURES = 1024 ** 3, MOST_POINTS = 1.6e7, MOST_TRIANGLES = 8e6, HEAVY = 3e6;
const num = (n) => Math.round(n).toLocaleString('en-US'), many = (n, one, more) => `${num(n)} ${n === 1 ? one : more}`, MB = (b) => `${num(Math.max(1, b / 1048576))} MB`;
const weight = ([w, h], side) => { const k = Math.min(1, side / Math.max(w, h)); return w * h * k * k * 4 * 4 / 3; };

/** How long each picture may be: SIDE, and the largest halved until all of them fit. */
function sidesOf(sizes, room = PICTURES) {
  const side = sizes.map((s) => Math.min(SIDE, Math.max(...s))), all = () => sizes.reduce((a, s, i) => a + weight(s, side[i]), 0);
  while (all() > room) { const big = Math.max(...side); if (big <= LEAST) break; side.forEach((s, i) => { if (s === big) side[i] = Math.max(LEAST, Math.ceil(s / 2)); }); } return side;
}

/** three's material as own.js takes it. ids: a texture's picture, named by the file it lies in. */
function wornBy(m, id) {
  const pic = (t) => (t ? id(t) : null), glass = m.transmission || 0, c = m.color || { r: 1, g: 1, b: 1 }, e = m.emissive || { r: 0, g: 0, b: 0 }, k = m.emissiveIntensity === undefined ? 1 : m.emissiveIntensity, bare = !!m.isMeshBasicMaterial, opacity = Math.min(m.opacity, 1 - 0.7 * glass);
  return { name: m.name, colour: [c.r, c.g, c.b], opacity, see: m.alphaTest > 0 ? 'cut' : m.transparent || glass > 0 ? 'glass' : 'solid', cutoff: m.alphaTest || 0.5, metal: bare ? 0 : m.metalness, rough: bare ? 1 : m.roughness, relief: m.normalScale ? Math.abs(m.normalScale.x) : 1, glow: bare ? [c.r, c.g, c.b] : [e.r * k, e.g * k, e.b * k],
    pictures: { colour: pic(m.map), shine: pic(m.roughnessMap), relief: pic(m.normalMap), glow: pic(m.emissiveMap) } };
}

async function pictureOf(bytes, side) {
  const b = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), k = Math.min(1, side / Math.max(b.width, b.height)), w = Math.max(1, Math.round(b.width * k)), h = Math.max(1, Math.round(b.height * k)), c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  if (!c) throw new Error('a picture could not be opened: out of memory'); c.imageSmoothingQuality = 'high'; c.drawImage(b, 0, 0, w, h); b.close(); return { width: w, height: h, rgba: new Uint8Array(c.getImageData(0, 0, w, h).data.buffer) };
}

function createSceneExport({ E, own, piecesOf, read, picture = pictureOf, say = () => {} }) {
  /** Every triangle of every piece where it stands, dressed. */
  async function partsOf(where, wear, bytesOf, breathe) {
    const parts = [], scenes = new Map();
    for (const [n, piece] of where.pieces.entries()) {
      if (!scenes.has(piece.sha)) { const r = await read(piece.glb); scenes.set(piece.sha, r.scene); for (const [i, b] of r.pictures) bytesOf.set(`${piece.sha} ${i}`, b); }
      const c = Math.cos(piece.turn), s = Math.sin(piece.turn), k = piece.size, shapes = []; scenes.get(piece.sha).traverse((o) => { if (o.isMesh && !o.isPoints && !o.isLine) shapes.push(o); });
      for (const o of shapes) { await breathe();
        const m = o.matrixWorld.elements, G = o.geometry.attributes, count = G.position.count, P = new Float32Array(count * 3), N = G.normal ? new Float32Array(count * 3) : null, mat = [].concat(o.material)[0], map = mat.map || mat.normalMap || mat.roughnessMap || mat.emissiveMap, uv = map ? G[map.channel ? `uv${map.channel}` : 'uv'] : null, U = uv ? new Float32Array(count * 2) : null;
        // the thing's own place in its file, then the piece's: a size, a turn about the upright, a place
        const X = [0, 1, 2].map((r) => [m[r], m[r + 4], m[r + 8], m[r + 12]]), M = [[0, 1, 2, 3].map((j) => k * (c * X[0][j] + s * X[2][j])), [0, 1, 2, 3].map((j) => k * X[1][j]), [0, 1, 2, 3].map((j) => k * (c * X[2][j] - s * X[0][j]))]; for (let r = 0; r < 3; r++) M[r][3] += piece.at[r];
        const cof = (r, j) => { const a = (r + 1) % 3, b = (r + 2) % 3, p = (j + 1) % 3, q = (j + 2) % 3; return M[a][p] * M[b][q] - M[a][q] * M[b][p]; }, D = [0, 1, 2].map((r) => [0, 1, 2].map((j) => cof(r, j))), det = M[0][0] * D[0][0] + M[0][1] * D[0][1] + M[0][2] * D[0][2], sign = det < 0 ? -1 : 1;
        for (let i = 0; i < count; i++) { const x = G.position.getX(i), y = G.position.getY(i), z = G.position.getZ(i); for (let r = 0; r < 3; r++) P[3 * i + r] = M[r][0] * x + M[r][1] * y + M[r][2] * z + M[r][3]; if (N) { const a = G.normal.getX(i), b = G.normal.getY(i), d = G.normal.getZ(i); for (let r = 0; r < 3; r++) N[3 * i + r] = sign * (D[r][0] * a + D[r][1] * b + D[r][2] * d); } }
        if (U) { map.updateMatrix(); const t = map.matrix.elements; for (let i = 0; i < count; i++) { const a = uv.getX(i), b = uv.getY(i); U[2 * i] = t[0] * a + t[3] * b + t[6]; U[2 * i + 1] = t[1] * a + t[4] * b + t[7]; } }
        let I = o.geometry.index ? o.geometry.index.array : null; if (det < 0) { const n3 = Math.floor((I ? I.length : count) / 3) * 3, f = new Uint32Array(n3); for (let i = 0; i < n3; i += 3) { const v = (j) => (I ? I[i + j] : i + j); f[i] = v(0); f[i + 1] = v(2); f[i + 2] = v(1); } I = f; }   // a thing mirrored in Blender: its faces are wound the other way round
        const w = wornBy(mat, (t) => `${piece.sha} ${t.userData.picture}`), both = mat.side === 2, part = { positions: P, normals: N, uvs: U, both, see: w.see, file: n };
        if (!mat.vertexColors || !G.color) { const d = await wear(w); parts.push({ ...part, indices: I, material: d.name, at: d.at }); continue; }
        // points with colours of their own: the game's have none, so each face takes its middle colour, of 6 steps of red, green and blue; under a picture, one colour for the whole thing
        const n3 = Math.floor((I ? I.length : count) / 3), hue = new Map(), C = G.color, step = (v) => Math.round(Math.min(1, Math.max(0, v)) ** (1 / 2.2) * 5) / 5; if (w.pictures.colour) { const mean = [0, 0, 0]; for (let i = 0; i < count; i++) { mean[0] += C.getX(i) / count; mean[1] += C.getY(i) / count; mean[2] += C.getZ(i) / count; } const d = await wear({ ...w, colour: w.colour.map((v, q) => v * mean[q]) }); parts.push({ ...part, indices: I, material: d.name, at: d.at }); continue; }
        for (let t = 0; t < n3; t++) { const v = [0, 1, 2].map((j) => (I ? I[3 * t + j] : 3 * t + j)), q = ['getX', 'getY', 'getZ'].map((g) => step((C[g](v[0]) + C[g](v[1]) + C[g](v[2])) / 3)), id = q.join(); if (!hue.has(id)) hue.set(id, { q, list: [] }); hue.get(id).list.push(...v); }
        for (const { q, list } of hue.values()) { const d = await wear({ ...w, colour: w.colour.map((v, j) => v * q[j] ** 2.2) }); parts.push({ ...part, indices: Uint32Array.from(list), material: d.name, at: d.at }); }
      }
    }
    if (where.plain !== null && where.plain !== undefined) { const d = await wear({ name: 'plain ground', colour: [0.2664, 0.2961, 0.2307], opacity: 1, see: 'solid', cutoff: 0.5, metal: 0, rough: 1, relief: 1, glow: [0, 0, 0], pictures: { colour: null, shine: null, relief: null, glow: null } }); parts.push({ ...E.discOf(where.plain), material: d.name, at: d.at, both: false, see: 'solid', file: 'plain' }); }   // the ground openOwnView lays: 0x8d9484
    return parts;
  }

  async function make(where, breathe) {
    const bytesOf = new Map(), sizes = new Map(), sides = new Map();
    let faces = 0; for (const p of where.pieces) { const g = F.inspect(p.glb); faces += g.triangles; g.pictures.forEach((s, i) => sizes.set(`${p.sha} ${i}`, s)); }
    if (faces > MOST_TRIANGLES) throw new Error(`it has ${(faces / 1e6).toFixed(1)} million triangles; the most that can go along is ${MOST_TRIANGLES / 1e6} million. In Blender the Decimate modifier brings a shape down`);   // (looked at before anything is made of it: the page's own memory would not hold it)
    const ids = [...sizes.keys()], fit = sidesOf([...sizes.values()]); ids.forEach((id, i) => sides.set(id, fit[i])); const smaller = ids.filter((id) => sides.get(id) < Math.max(...sizes.get(id))).length;
    const dressed = own.openOwn({ side: (id) => sides.get(id), picture: async (id, side) => { await breathe(); return picture(bytesOf.get(id), side); } });
    const parts = await partsOf(where, dressed.wear, bytesOf, breathe); if (!parts.length) throw new Error('nothing stands in it');
    const { meshes, count } = await E.sceneMeshes(parts, breathe); if (!meshes.length) throw new Error('it has no faces the game could show');
    if (count.points > MOST_POINTS) throw new Error(`it has ${(count.points / 1e6).toFixed(1)} million points; the most that can go along is ${MOST_POINTS / 1e6} million. In Blender the Decimate modifier brings a shape down`);
    return { meshes, count, smaller, materials: dressed.materials(), textures: dressed.textures() };
  }

  return {
    layInto: E.layInto,
    async prepare(doc, breathe = () => new Promise((r) => setTimeout(r))) {
      if (!doc || !F.isOwn(doc.world)) return null;
      const name = (doc.environment && doc.environment.name) || 'The environment', alone = (why) => { const words = `${name} did not go along: ${why}. The track was exported without it`; say(`exporting… ${words}`); return { words, went: false, files: async () => [], lay: async (out) => out }; };
      say(`exporting… counting what stands in ${name}`); let made;
      try { const where = await piecesOf(doc.world); if (!where) return alone('it is not on this PC'); if (!where.pieces.length && (where.plain === null || where.plain === undefined)) return alone('nothing stands in it'); made = await make(where, breathe); } catch (e) { console.error(e); return alone(String((e && e.message) || e).replace(/\.$/, '')); }
      const { count, meshes, textures, materials, smaller } = made, pics = textures.reduce((a, t) => a + t.data.length, 0);
      const words = `${name} goes along: ${many(count.triangles, 'triangle', 'triangles')} in ${many(meshes.length, 'mesh', 'meshes')}, ${MB(pics)} of pictures${smaller ? ` (${many(smaller, 'was', 'were')} made smaller)` : ''}.${count.triangles > HEAVY ? ' That is a lot for the game: it may be slow.' : ''} ${count.ground ? E.RULE : 'Nothing in it is flat enough to drive on; it stops the car.'}`;
      say(`exporting… ${words}`); const kept = new Map(), files = (base) => { if (!kept.has(base)) kept.set(base, E.writeScene(meshes, materials, textures, base, breathe)); return kept.get(base); };
      return { words, went: true, count, files, async lay(out) { const folders = []; for (const f of out.folders) folders.push({ ...f, files: E.layInto(f.files, { kn5s: await files(f.folder) }) }); return { ...out, folders }; } };
    },
  };
}
module.exports = { createSceneExport, sidesOf, wornBy };
