// set.js: THE TEXTURE SET, the one object the preview and the export both take their textures from (the design:
// "the preview and the export render with the same inputs").
//
//   buildTextureSet(doc, assets, opts) -> set
//     assets: { <name>: { bytes: PNG/JPG bytes, role?: 'diffuse' | 'normal' } }  (names as the document writes them)
//     set = { textures: [{ name, file, dds, width, height, mips, warnings }],   file = the name inside the kn5
//             materials: [{ key, slot, texture, material }],                      material: scene.js's material shape
//             bySegment(id) -> { <slot>: { material, settings } } | null,        for a resolved segment's id
//             warnings, budget }
//   applyToScene(scene, set) -> scene with the set's DDS files and materials appended (materials keep their order, so a
//                               mesh's `material` index into the scene is set.materialBase + the set's index)
//   previewTextures(set) -> [{ name, file, width, height, rgba }]   level 0 read back FROM THE DDS BYTES, so what the
//                               preview shows is what the export writes, texel for texel, and never the source image.
//
// Only the textures some word's effective slots name are converted; an asset nothing uses is left out of the kn5.
// A slot that names a texture the assets lack is refused (NO_SUCH_TEXTURE); a refusing warning (warnings.js) is thrown.
// MADE TEXTURES: a slot whose `make` holds the procedural maker's text (src/texmaker) is rendered here with
// makeTexture(text, size, size) and taken down the same DDS path as an image, so the preview and the export stay one
// list. Its name is `made-<16 hex of an FNV-1a hash of the text>-<size>`: the same text at the same size is one texture
// wherever it is used. Rendered DDS files are kept in a small cache (the last 32), because the panel rebuilds the set
// on every edit and a 1024² render is not free; the cache is keyed by that name, so it can only return the same bytes.
// A JUMP has no surface of its own: its landing ramp (the resolved `land` part, which carries the jump's id) wears the
// road word before it, as the document says (src/doc/textures.js).
'use strict';
const { SLOTS, effectiveSlots } = require('../doc/textures.js');
const { decodeImage } = require('./image.js');
const { encodeDds, ddsLevel, mipCount } = require('./dds.js');
const { checkTexture, budget } = require('./warnings.js');
const { TextureError } = require('./errors.js');
const { makeTexture } = require('../texmaker/make.js');
const { flowUvs } = require('./flow.js');
const EDGE = require('./edge.js');

/** FNV-1a over the UTF-16 code units, twice (two offsets), as 16 hex digits. Names a made texture; not security. */
function hash16(str) {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < str.length; i++) { const c = str.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x01000193) >>> 0; b = (b ^ (b >>> 13)) >>> 0; }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}
const madeName = (text, size) => `made-${hash16(text)}-${size}`;
const CACHE = new Map(), CACHE_MAX = 32;
const keep = (name, out) => { CACHE.set(name, out); if (CACHE.size > CACHE_MAX) CACHE.delete(CACHE.keys().next().value); return out; };
/** One made texture from its text: { img, dds }. */
function makeMade(text, size, edge) { const src = makeTexture(text, size, size), img = edge ? EDGE.compose(src, edge) : src; return { img, dds: encodeDds(img) }; }
const madeDds = (name, text, size, edge) => (CACHE.has(name) ? CACHE.get(name) : keep(name, makeMade(text, size, edge)));
/** A made texture worked out elsewhere (app/core/surfaceworker.js, by makeMade from the same text and size) put where the set looks for it. One that is there already stays. */
function keepMade(text, size, made) { const name = madeName(text, size); if (!CACHE.has(name)) keep(name, made); }
/** Is it there? */
const hasMade = (text, size) => CACHE.has(madeName(text, size));

const fileOf = (name) => `t180b_${name}.dds`;
function material(slot, texture) {
  return {
    name: texture ? `t180b_${slot}_${texture}` : `t180b_${slot}`, shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0,
    props: [{ name: 'ksAmbient', value: [0.45] }, { name: 'ksDiffuse', value: [0.55] }, { name: 'ksSpecular', value: [0.15] },
      { name: 'ksSpecularEXP', value: [20] }, { name: 'ksEmissive', value: slot === 'edgeGlow' ? [1, 1, 1] : [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }],
    samplers: texture ? [{ name: 'txDiffuse', slot: 0, texture: fileOf(texture) }] : [],
  };
}

/** Every word of the document in order, with the id resolve gives its segments (`w3`, or `w2/1` inside a phrase). */
function wordsOf(doc) {
  return doc.words.flatMap((e) => (e.phrase !== undefined ? e.words.map((w, n) => ({ id: `${e.id}/${n + 1}`, w })) : [{ id: e.id, w: e }]));
}

function buildTextureSet(doc, assets = {}, opts = {}) {
  const words = wordsOf(doc), byId = new Map(), used = new Map(), made = new Map(), slotsOf = new Map(), mats = new Map();
  let last = null;
  for (const { id, w } of words) {
    const eff = effectiveSlots(w);                               // null for a jump
    const slots = eff || last;                                   // a jump's landing ramp wears the road before it
    if (eff) last = eff;
    if (!slots) { byId.set(id, null); continue; }
    const entry = {};
    for (const s of SLOTS) {
      // an 'edge' floor is laid out from the track's width range (opts.widths, src/texture/edge.js); its texture is the drawing recomposed, named for the layout
      const edge = slots[s].fit === 'edge' && (slots[s].make || slots[s].texture) ? EDGE.layout(opts.widths, slots[s]) : null, eTag = edge ? `|edge|${edge.N}|${edge.fb}|${edge.eb}` : '';
      const m = slots[s].make, t = m ? madeName(m + eTag, slots[s].size) : slots[s].texture && edge ? `${slots[s].texture}-edge-${hash16(eTag)}` : slots[s].texture, key = `${s}|${t || ''}`;
      if (m) made.set(t, { text: m, size: slots[s].size, edge });
      else if (t) { const a0 = edge ? slots[s].texture : t; if (!Object.prototype.hasOwnProperty.call(assets, a0)) throw new TextureError('NO_SUCH_TEXTURE', `${id}: slot ${s} names texture "${a0}", which has not been added`); used.set(t, edge ? { ...assets[a0], edge } : assets[a0]); }
      if (t) { if (!slotsOf.has(t)) slotsOf.set(t, new Set()); slotsOf.get(t).add(s); }
      if (!mats.has(key)) mats.set(key, { key, slot: s, texture: t || null, material: material(s, t) });
      entry[s] = { material: mats.get(key).material.name, settings: slots[s], ...(edge ? { edge } : {}) };
    }
    byId.set(id, entry);
  }
  const textures = [], warnings = [];
  for (const name of [...used.keys(), ...made.keys()].sort()) {
    if (made.has(name)) {
      const { text, size, edge } = made.get(name), { img, dds } = madeDds(name, text, size, edge);
      textures.push({ name, file: fileOf(name), dds, width: img.width, height: img.height, mips: mipCount(img.width, img.height), warnings: [], made: true, slots: [...slotsOf.get(name)].sort() });
      continue;
    }
    const a = used.get(name) || {};
    if (!a.bytes) throw new TextureError('BAD_IMAGE', `texture "${name}" has no image bytes`);
    const img0 = decodeImage(a.bytes), img = a.edge ? EDGE.compose(img0, a.edge) : img0;
    const w = checkTexture(img, { role: a.role || 'diffuse', compress: !!a.compress, name });
    const refuse = w.find((x) => x.level === 'refuse'); if (refuse) throw new TextureError(refuse.code, refuse.message);
    warnings.push(...w);
    textures.push({ name, file: fileOf(name), dds: encodeDds(img), width: img.width, height: img.height, mips: mipCount(img.width, img.height), warnings: w, slots: [...slotsOf.get(name)].sort() });
  }
  const b = budget(textures, opts); warnings.push(...b.warnings);
  return { textures, materials: [...mats.values()], bySegment: (id) => (byId.has(id) ? byId.get(id) : null), warnings, budget: b };
}

/** The scene with the set's textures and materials appended; `materialBase` is where the set's materials start. */
function applyToScene(scene, set) {
  const toBuf = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength) : u8);
  const taken = new Set(scene.textures.map((t) => t.name));
  for (const t of set.textures) if (taken.has(t.file)) throw new TextureError('BAD_TEXTURE_NAME', `the scene already has a texture called ${t.file}`);
  return {
    scene: { ...scene, textures: [...scene.textures, ...set.textures.map((t) => ({ name: t.file, data: toBuf(t.dds) }))], materials: [...scene.materials, ...set.materials.map((m) => m.material)] },
    materialBase: scene.materials.length,
  };
}

/**
 * The EXPORT's side of the preview's rule (app/preview/aclook.js resolveLook): every road cell of `mesh` (buildMesh's
 * output, its cells paired with its root's children by position) whose segment's word has a textured FLOOR slot (an
 * image or a made texture) wears that slot's material. Only the materials such cells use, and only the textures those
 * materials sample, are added to `scene`; an untextured set returns `scene` itself, so an untextured track's kn5 is
 * unchanged. `segments` are the resolved segments the mesh was built from.
 */
function withTextureSet(scene, mesh, segments, set) {
  if (!set) return scene;
  const kids = mesh.scene.root.children, byMat = new Map(set.materials.map((m) => [m.material.name, m.material]));
  if (kids.length !== mesh.cells.length) throw new TextureError('BAD_TEXTURE_SET', `the mesh has ${kids.length} nodes but ${mesh.cells.length} cell records`);
  const wear = new Map();                                   // mesh node -> material name
  kids.forEach((node, k) => {
    const seg = segments[mesh.cells[k].piece], slots = seg ? set.bySegment(seg.id) : null;
    if (slots && slots.floor && (slots.floor.settings.texture || slots.floor.settings.make)) wear.set(node.children[0], slots.floor.material);
  });
  if (!wear.size) return scene;
  const flow = flowUvs(mesh, segments, set);                // a textured core cell's coordinates run on the path's own arc length (flow.js); every other cell keeps mesh.js's
  const used = [...new Set(wear.values())], mats = scene.materials.slice(), index = new Map();
  for (const name of used) {
    const m = byMat.get(name); if (!m) throw new TextureError('BAD_TEXTURE_SET', `the set names material ${name} but does not carry it`);
    index.set(name, mats.push(m) - 1);
  }
  const files = new Set(used.flatMap((n) => byMat.get(n).samplers.map((s) => s.texture)));
  const toBuf = (u8) => (typeof Buffer !== 'undefined' ? Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength) : u8);
  const taken = new Set(scene.textures.map((t) => t.name));
  const add = set.textures.filter((t) => files.has(t.file)).map((t) => { if (taken.has(t.file)) throw new TextureError('BAD_TEXTURE_NAME', `the scene already has a texture called ${t.file}`); return { name: t.file, data: toBuf(t.dds) }; });
  const remap = (n) => (n.type === 'mesh' ? (wear.has(n) ? { ...n, material: index.get(wear.get(n)), ...(flow.has(n) ? { uvs: flow.get(n) } : {}) } : n) : { ...n, children: (n.children || []).map(remap) });
  return { ...scene, textures: [...scene.textures, ...add], materials: mats, root: remap(scene.root) };
}

function previewTextures(set) {
  return set.textures.map((t) => { const l = ddsLevel(t.dds, 0); return { name: t.name, file: t.file, width: l.width, height: l.height, rgba: l.rgba }; });
}

module.exports = { buildTextureSet, applyToScene, withTextureSet, previewTextures, fileOf, wordsOf, madeName, hash16, makeMade, keepMade, hasMade };
