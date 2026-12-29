// stickers.js: THE GRAPHICS ON A CAR AS THE GAME WEARS THEM: one small model in the skin's folder, t180_stickers.kn5, in the car's own metres, and a block of sections in the skin's
// ext_config.ini that hangs it on the car and gives each mesh its finish. Seen in the game: a skin may bring its own model; flat shapes cut out as triangles have straighter edges there than any
// picture; the finishes of sections.js take on such a mesh by its name.
//
//   await modelFor(graphics, { rest })   graphics: [{ levels, parts: [{ finish, colour, picture, positions, normals, uvs, indices }], pictures: { key: { width, height, rgba } } }], the lowest first,
//                             as src/paint/sticker.js laid them -> { bytes, looks }: the model, and sections.js's looks for its meshes
//   blockFor(kn5, looks)      the text of the block; kn5: the file name of the car's own model
//   withStickers(text, block) the file with this block in the place of the one it had; null: without one
//   blockOf(text)             the block a file has, or ''
//
// ONE MESH FOR ALL THAT SHARES A FINISH AND A PICTURE, so many graphics cost few draws. Plain colours share one small picture, four points a side for each colour. A mesh and its material have one
// name, T180_STICKER_<finish or plain>_<number>, by which the hub knows the finish. Graphics that lie over one another are lifted over one another here, as Paint does (sticker.js stacked, raised).
// It hangs after WHEEL_LF: every car looked at (20) has just one such node, and nothing above it moves or turns it. A body's own node may be turned or a hundredth in size.
'use strict';

const { writeKn5 } = require('../../export/kn5write.js'), { packBc3 } = require('../../texture/bc3.js'), { crc32 } = require('../../texture/png.js');
const { stacked, raised, boxOf } = require('../sticker.js'), { linesFor, hasInclude, INCLUDE } = require('./sections.js');

const FILE = 't180_stickers.kn5', AFTER = 'WHEEL_LF', FROM = '; T-180 graphics: from here', TO = '; T-180 graphics: to here', MOST = 4096, CORNERS = 65535;
const PROPS = [['ksAmbient', 0.4], ['ksDiffuse', 0.4], ['ksSpecular', 0.2], ['ksSpecularEXP', 40], ['ksAlphaRef', 0]].map(([name, v]) => ({ name, value: [v] })).concat({ name: 'ksEmissive', value: [0, 0, 0] });
const SAME = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** A picture with sides a card packs. Colours count by how much of them is there, and go on under what is clear: a black there would show as a dark line round the edge. */
function fitted({ width: W, height: H, rgba }) {
  const side = (n) => Math.max(4, Math.min(MOST, 2 ** Math.round(Math.log2(n)))), w = side(W), h = side(H), n = w * h, sum = new Float32Array(4 * n);
  const spans = (from, to) => Array.from({ length: to }, (_, i) => { const a = i * from / to, b = (i + 1) * from / to, o = []; if (to > from) { const m = (a + b) / 2 - 0.5, lo = Math.max(0, Math.floor(m)), hi = Math.min(from - 1, lo + 1), t = Math.max(0, Math.min(1, m - lo)); return [[lo, 1 - t], [hi, t]]; } for (let k = Math.floor(a); k < Math.min(from, Math.ceil(b - 1e-9)); k++) o.push([k, (Math.min(b, k + 1) - Math.max(a, k)) / (b - a)]); return o; });
  const xs = spans(W, w), ys = spans(H, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = 4 * (y * w + x); for (const [j, q] of ys[y]) for (const [i, p] of xs[x]) { const s = 4 * (j * W + i), a = rgba[s + 3] / 255 * p * q; sum[o] += rgba[s] * a; sum[o + 1] += rgba[s + 1] * a; sum[o + 2] += rgba[s + 2] * a; sum[o + 3] += a; } }
  const out = new Uint8Array(4 * n), none = 1 / 512, levels = [{ w, h, sum }];   // each smaller copy holds what is round a clear point
  for (let l = levels[0]; l.w > 1 || l.h > 1;) { const m = { w: Math.max(1, l.w >> 1), h: Math.max(1, l.h >> 1) }; m.sum = new Float32Array(4 * m.w * m.h); for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { const s = 4 * (y * l.w + x), o = 4 * (Math.min(m.h - 1, y >> 1) * m.w + Math.min(m.w - 1, x >> 1)); for (let c = 0; c < 4; c++) m.sum[o + c] += l.sum[s + c]; } levels.push(l = m); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = 4 * (y * w + x); out[o + 3] = Math.round(255 * Math.min(1, sum[o + 3])); for (let k = 0; k < levels.length; k++) { const l = levels[k], s = 4 * (Math.min(l.h - 1, y >> k) * l.w + Math.min(l.w - 1, x >> k)), a = l.sum[s + 3]; if (a > none) { for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(l.sum[s + c] / a)); break; } } }
  return { width: w, height: h, rgba: out };
}
/** One small picture of all plain colours, and where in it each lies. */
function paletteOf(colours) {
  const n = Math.max(1, colours.length); let side = 4; while ((side / 4) ** 2 < n) side *= 2; const rgba = new Uint8Array(4 * side * side).fill(255), at = new Map(), per = side / 4;
  colours.forEach((c, i) => { const X = 4 * (i % per), Y = 4 * Math.floor(i / per), v = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16)); for (let y = Y; y < Y + 4; y++) for (let x = X; x < X + 4; x++) rgba.set(v, 4 * (y * side + x)); at.set(c, [(X + 2) / side, (Y + 2) / side]); });
  return { picture: { width: side, height: side, rgba }, at };
}

async function modelFor(graphics, { rest } = {}) {
  const all = graphics.filter((g) => g.parts.length); if (!all.length) throw new Error('there is no graphic to write');
  const under = stacked(all.map((g, id) => ({ id, levels: g.levels, box: boxOf(g) }))), palette = paletteOf([...new Set(all.flatMap((g) => g.parts.filter((p) => !p.picture).map((p) => p.colour || '#ffffff')))]), pictures = new Map(), kinds = new Map();
  all.forEach((g, id) => { for (const p of g.parts) {
    let picture = ''; if (p.picture) { const q = g.pictures[p.picture]; picture = `t180_sticker_${q.width}x${q.height}_${crc32(q.rgba, 0, q.rgba.length).toString(16).padStart(8, '0')}.dds`; if (!pictures.has(picture)) pictures.set(picture, q); }
    const key = `${p.finish || 'plain'}|${picture}`, n = p.positions.length / 3, pos = raised(p, under.get(id)); if (!kinds.has(key)) kinds.set(key, { finish: p.finish || null, picture, meshes: [] });
    const uv = new Float32Array(2 * n), spot = picture ? null : palette.at.get(p.colour || '#ffffff'); for (let i = 0; i < n; i++) { uv[2 * i] = spot ? spot[0] : p.uvs[2 * i]; uv[2 * i + 1] = 1 - (spot ? spot[1] : p.uvs[2 * i + 1]); }   // (the writer's v goes up)
    pour(kinds.get(key).meshes, { positions: pos, normals: p.normals, uvs: uv, indices: p.indices });
  } });
  const textures = [], materials = [], children = [], looks = []; if ([...kinds.values()].some((k) => !k.picture)) textures.push({ name: 't180_sticker_colours.dds', data: Buffer.from(await packBc3(palette.picture, { rest })) });
  for (const [name, q] of pictures) textures.push({ name, data: Buffer.from(await packBc3(fitted(q), { rest })) });
  // what lets light through is drawn after all that does not
  let number = 0; for (const { finish, picture, meshes } of [...kinds.values()].sort((a, b) => !!a.picture - !!b.picture)) for (const m of meshes) {
    const name = `T180_STICKER_${finish || 'plain'}_${++number}`; materials.push({ name, shader: 'ksPerPixel', alphaBlend: picture ? 1 : 0, alphaTested: false, depthMode: 0, props: PROPS, samplers: [{ name: 'txDiffuse', slot: 0, texture: picture || 't180_sticker_colours.dds' }] });
    children.push({ type: 'mesh', name, material: materials.length - 1, positions: Float32Array.from(m.positions), normals: Float32Array.from(m.normals), uvs: Float32Array.from(m.uvs), indices: Uint16Array.from(m.indices), castShadows: false, visible: true, transparent: !!picture, renderable: true });
    if (finish) looks.push({ pieces: [name], slot: 'txDiffuse', finish, white: true });
  }
  return { bytes: new Uint8Array(writeKn5({ textures, materials, root: { type: 'dummy', name: 'T180_STICKERS', matrix: SAME, children } })), looks };
}
/** Triangles into the last of these meshes, or a new one where it is full: a mesh of the game has no more than 65,535 corners. */
function pour(meshes, p) {
  let m = meshes[meshes.length - 1], to = new Map();
  for (let t = 0; t < p.indices.length; t += 3) {
    const three = [p.indices[t], p.indices[t + 1], p.indices[t + 2]], fresh = three.filter((v) => !to.has(v)).length; if (!m || m.positions.length / 3 + fresh > CORNERS) { meshes.push(m = { positions: [], normals: [], uvs: [], indices: [] }); to = new Map(); }
    for (const v of three) { let k = to.get(v); if (k === undefined) { k = m.positions.length / 3; to.set(v, k); for (let c = 0; c < 3; c++) { m.positions.push(p.positions[3 * v + c]); m.normals.push(p.normals[3 * v + c]); } m.uvs.push(p.uvs[2 * v], p.uvs[2 * v + 1]); } m.indices.push(k); }
  }
}

function blockFor(kn5, looks) {
  if (typeof kn5 !== 'string' || !/\.kn5$/i.test(kn5) || /[\\/;,=[\]"\u0000-\u001f]/.test(kn5)) throw new Error(`the car's model ${JSON.stringify(kn5)} cannot be named in a skin's file`);
  return [FROM, '[MODEL_REPLACEMENT_...]', `FILE = ${kn5}`, `INSERT = ${FILE}`, `INSERT_AFTER = ${AFTER}`, '', ...linesFor(looks), TO, ''].join('\n');
}
/** The file's lines, and which are ours: [from, to). One whose end is gone goes to the file's end or to the next block of ours. */
function split(text) {
  const lines = String(text || '').split('\n'), plain = lines.map((l) => l.replace(/^\uFEFF/, '').trim()), ours = [];
  for (let i = 0; i < lines.length; i++) { if (plain[i] !== FROM) continue; let j = i + 1; while (j < lines.length && plain[j] !== TO && !/^; T-180 .*: from here$/.test(plain[j])) j++; const end = plain[j] === TO ? j + 1 : j === lines.length && lines[j - 1] === '' ? j - 1 : j; ours.push([i, end]); i = end - 1; }
  return { lines, ours };
}
const blockOf = (text) => { const { lines, ours } = split(text); return ours.map(([a, b]) => lines.slice(a, b).join('\n') + '\n').join(''); };
function withStickers(text, block) {
  const { lines, ours } = split(text), rest = ours.length ? lines.filter((_, i) => !ours.some(([a, b]) => i >= a && i < b)).join('\n') : String(text || ''); if (!block) return rest;
  const head = /^\s*\[Material_CarPaint_/im.test(block) && !hasInclude(rest) && !hasInclude(block) ? `${INCLUDE}\n` : '';   // the patch's own paints, once in the file
  return `${rest}${rest && !rest.endsWith('\n') ? '\n' : ''}${block.replace(`${FROM}\n`, `${FROM}\n${head}`)}`;
}

module.exports = { modelFor, blockFor, blockOf, withStickers, fitted, FILE, AFTER };
