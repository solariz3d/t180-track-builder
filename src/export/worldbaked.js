// worldbaked.js: WHAT WAS MADE IN BLENDER WITH PICTURES OF ITS OWN (app/home/world/kit/baked.js: the dead cars, barrels, the breakers' crane), IN THE GAME IN THOSE SAME PICTURES. The hub lays one sheet over a family
// of shapes and paints each copy; here a sheet is one material, and which paint a copy has is said by its uvs.
//
//   isBaked(mesh)                              its copies carry a paint (aPaint) and its material names a sheet; or it is one shape joined from many, each point with its paint (the town's houses)
//   joinedRuns(mesh, shape, at, table, mark)   the same runs for a joined shape: a flat face goes in one paint, the mean of what its points say, in steps of SHADES of its brightness: a paint is a cell of a small picture here,
//                                              so the soft dark under a porch roof becomes a whole wall a little darker. at: the one matrix it stands by, in a list
//   bakedRuns(mesh, shape, at, table, mark)    -> [{ at, pick, key, is, made: { sheet, paint } }] as worldplace.js runs: one for each paint. at: a matrix for each of the mesh's copies, null for one that is not there.
//                                              key: its mean colour, for a world written in plain colours
//   openMade()  -> { wear(piece), materials(), textures(), says(), count }     says: what the settings are to say of rooms lit by night (userData.lit { colour, power } on the hub's mesh). wear: the piece with its uvs moved to its paint and materialKey the name of a material. All of the world's are in one file (worldwrite.js), so
//                                              that a sheet lies on the graphics card once and not once for each place
//   picturesOf(sheet) -> { painted, bare, relief, maps }     what is drawn from a sheet; bare is null where the sheet's paint is grey: then the painted one serves a copy without paint too
//   sheetOf(name)                              -> { under(uvs of a face) -> { colour: linear, painted: 0..1 } }
//
// PAINT BY THE UVS. ksPerPixelMultiMap_NMDetail draws base x txDetail where the base's alpha is 0, the detail at the mesh's uv times one number. The sheet repeats, so a uv moved by whole sheets shows the same dot of it;
// times 1 / WIDE it lies in another cell of a small picture of paints. A cell is two sheets wide and the sheet lies in its middle, so that no paint runs into the next.
// TWICE TOO DARK. The game's pictures hold no more than white, and a paint here can be brighter: base and paint are stored so much darker that base x paint is HALF of what it stands for, and the material gives it back.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { readScan, plainNormal } = require('./worldskin.js'), { decodeDds } = require('../lookmatch/dds.js'), { encodeDds } = require('../texture/dds.js'), { packDds } = require('./worldpictures.js'), { WORLD, GLOW, glowOf, shineBy, linear } = require('./look/rules.js');
const ASSETS = path.join(__dirname, '../../app/home/world/assets'), LEVEL = 2, NAME = /^kit-baked-([a-z0-9_]+)$/;   // LEVEL: which smaller copy of a sheet is read for a face's mean colour
const stored = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), byte = (v) => Math.min(255, Math.max(0, Math.round(255 * v)));   // (a paint may pass white, so it is cut only as it is written)
const isBaked = (o) => !!(o.geometry.attributes.aPaint && NAME.test(o.material.name || ''));
const greyOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

const fileOf = (name) => { const at = fs.readdirSync(ASSETS).map((d) => path.join(ASSETS, d, name)).filter((f) => fs.existsSync(`${f}_c.dds`)); if (at.length !== 1) throw new Error(`worldbaked: ${at.length} sheets are called ${name}, not one`); return at[0]; };
function read(name, level) {
  const at = fileOf(name), C = readScan(fs.readFileSync(`${at}_c.dds`), level), N = decodeDds(fs.readFileSync(`${at}_n.dds`), C.width); if (!N || N.width !== C.width || N.height !== C.height) throw new Error(`worldbaked: ${name}_n.dds cannot be read beside its colours`); return { C, N };
}
const sheets = new Map();
function sheetOf(name) {
  if (sheets.has(name)) return sheets.get(name); const { C, N } = read(name, LEVEL);
  const spot = (u, v) => { const x = Math.floor((u - Math.floor(u)) * C.width), y = Math.floor((-v - Math.floor(-v)) * C.height); return 4 * (Math.min(y, C.height - 1) * C.width + Math.min(x, C.width - 1)); };   // the hub reads the sheet at (u, -v), its first row on top
  const under = (uv) => { const mid = [(uv[0] + uv[2] + uv[4]) / 3, (uv[1] + uv[3] + uv[5]) / 3], c = [0, 0, 0]; let painted = 0;
    for (const [u, v] of [mid, ...[0, 2, 4].map((k) => [(mid[0] + uv[k]) / 2, (mid[1] + uv[k + 1]) / 2])]) { const o = spot(u, v); for (let k = 0; k < 3; k++) c[k] += linear(C.rgba[o + k]) / 4; painted += N.rgba[o] / 255 / 4; } return { colour: c, painted }; };
  const s = { under }; sheets.set(name, s); return s;
}
// as baked.js coloured(): paint [r, g, b, k], k 0: no paint, the sheet's own colours times rgb
const hasPaint = (k) => k >= 0.001, worn = ({ colour: c, painted }, [r, g, b, k]) => { if (!hasPaint(k)) return [c[0] * r, c[1] * g, c[2] * b]; const grey = greyOf(...c) * k; return [r, g, b].map((p, i) => c[i] + (p * grey - c[i]) * painted); };

function bakedRuns(o, shape, at, table, mark) {
  const S = sheetOf(NAME.exec(o.material.name)[1]), P = o.geometry.attributes.aPaint, by = new Map();
  at.forEach((m, i) => { if (!m) return; const paint = [P.getX(i), P.getY(i), P.getZ(i), P.getW(i)], k = paint.map((v) => v.toFixed(3)).join(); if (!by.has(k)) by.set(k, { paint, at: [] }); by.get(k).at.push(m); });
  const faces = facesUnder(S, shape); return [...by.values()].map(({ paint, at: own }) => runOf(o, S, shape, null, paint, own, table, mark, faces));
}
const facesUnder = (S, shape, pick = null) => Array.from({ length: pick ? pick.length : shape.tris }, (_, i) => S.under([0, 1, 2].flatMap((k) => { const v = shape.ix[3 * (pick ? pick[i] : i) + k]; return [shape.uv[2 * v], shape.uv[2 * v + 1]]; })));
function runOf(o, S, shape, pick, paint, at, table, mark, faces = facesUnder(S, shape, pick)) {
  const sheet = NAME.exec(o.material.name)[1], c = [0, 0, 0]; for (const f of faces) worn(f, paint).forEach((v, k) => { c[k] += v / faces.length; }); const b = c.map((v) => byte(stored(v))), key = `tinted-${b.map((v) => v.toString(16).padStart(2, '0')).join('')}${mark}`;
  table[key] = table[key] || { colour: b.map((v) => +linear(v).toFixed(4)), from: 'the shape itself' }; return { at, pick, key, is: `baked-${sheet}`, made: { sheet, paint, ...(o.userData && o.userData.lit ? { lit: o.userData.lit } : {}) } };
}

const SHADES = 1.16;   // from one brightness of a paint to the next
function joinedRuns(o, shape, at, table, mark) {
  const { pos, nor, ix, tris } = shape, P = o.geometry.attributes.aPaint, planes = new Map(), by = new Map(), hue = (v) => { const c = [P.getX(v), P.getY(v), P.getZ(v)], m = Math.max(...c); return m > 1e-6 ? c.map((q) => Math.round(q / m * 32)).join() : '0'; };
  // one flat side of one paint: its triangles lie in one plane, look one way and have the paint's own proportions
  for (let t = 0; t < tris; t++) { const v = ix[3 * t], n = [nor[3 * v], nor[3 * v + 1], nor[3 * v + 2]], d = n[0] * pos[3 * v] + n[1] * pos[3 * v + 1] + n[2] * pos[3 * v + 2], id = `${n.map((q) => Math.round(q * 20)).join()}|${Math.round(d * 20)}|${hue(v)}|${P.getW(v).toFixed(3)}`; if (!planes.has(id)) planes.set(id, []); planes.get(id).push(t); }
  for (const list of planes.values()) { const c = [0, 0, 0]; for (const t of list) for (let k = 0; k < 3; k++) { const v = ix[3 * t + k]; c[0] += P.getX(v); c[1] += P.getY(v); c[2] += P.getZ(v); } const mean = c.map((q) => q / (3 * list.length)), m = Math.max(...mean), k = m > 1e-6 ? SHADES ** Math.round(Math.log(m) / Math.log(SHADES)) / m : 0, paint = [...mean.map((q) => q * k), P.getW(ix[3 * list[0]])], key = paint.map((q) => q.toFixed(2)).join(); if (!by.has(key)) by.set(key, { paint, pick: [] }); for (const t of list) by.get(key).pick.push(t); }
  const S = sheetOf(NAME.exec(o.material.name)[1]); return [...by.values()].map(({ paint, pick }) => runOf(o, S, shape, pick, paint, at, table, mark));
}

// ---- the pictures of a sheet ----
const LIFT = 1.1, HALF = 0.5, SMOOTHEST = 0.3, GLINT = 2, HUED = 0.1, SMALLER = 1;   // LIFT: the painted parts are stored so much brighter, for the paint's own cell is that much darker. SMOOTHEST: no part is taken for smoother (where nothing lies on a sheet it says 0). GLINT: no glint is stronger, or a share of 255 is too few steps for what is dull. HUED: how far from grey a
// sheet's painted parts are, in the mean, before a copy without paint needs a picture of its own (bare wood). SMALLER: relief and shine from the sheet's next smaller copy
const pics = new Map();
const packed = (name, img) => ({ name, data: Buffer.from(packDds(encodeDds(img)).bytes) }), plain = (name, img) => ({ name, data: Buffer.from(encodeDds(img)) });
function picturesOf(sheet) {
  if (pics.has(sheet)) return pics.get(sheet); const { C, N } = read(sheet, 0), n = C.width * C.height, base = new Uint8Array(4 * n); let hue = 0, painted = 0;
  for (let i = 0; i < 4 * n; i += 4) { const c = [linear(C.rgba[i]), linear(C.rgba[i + 1]), linear(C.rgba[i + 2])], p = N.rgba[i] / 255, g = greyOf(...c); if (p > 0.9) { painted++; hue += (Math.max(...c) - Math.min(...c)) / (g + 0.001); }
    const grey = stored(g), less = HALF / (1 - p + p * HALF / LIFT); for (let k = 0; k < 3; k++) { const own = C.rgba[i + k] / 255; base[i + k] = byte((own + (grey - own) * p) * less); }   // less: right for every share of paint, also where it is half worn off
    base[i + 3] = 255 - N.rgba[i]; }
  // a picture whose every dot takes the copy's tone, for what has no paint: always where the sheet's own paint has a hue, else only when somebody asks (a stone in a tone of its own, a wall in the shade)
  const own = () => { const b = new Uint8Array(4 * n); for (let i = 0; i < 4 * n; i += 4) for (let k = 0; k < 3; k++) b[i + k] = byte(C.rgba[i + k] / 255 * LIFT); return packed(`made_${sheet}_bare.dds`, { width: C.width, height: C.height, rgba: b }); }, bare = painted && hue / painted > HUED ? own() : null; let toned = bare;
  // how strongly it shines, how sharply, and what it mirrors at a glance: each a share of the most there is on the sheet, which is the material's own number (look/own.js does the same)
  const small = read(sheet, SMALLER), m = small.C.width * small.C.height, maps = new Uint8Array(4 * m), told = new Map(), of = (rough, metal) => { const k = (rough >> 2) << 8 | metal >> 2; let v = told.get(k); if (!v) { v = shineBy(Math.max(SMOOTHEST, (rough | 3) / 255), 0.04 + 0.36 * (metal >> 2) / 63); v[0] = Math.min(GLINT, v[0]); told.set(k, v); } return v; }, most = [1e-6, 1e-6, 1e-6, 1e-6, 1];
  for (let i = 0; i < 4 * m; i += 4) { const v = of(small.C.rgba[i + 3], small.N.rgba[i + 2]); for (let k = 0; k < 4; k++) most[k] = Math.max(most[k], v[k]); most[4] = v[4]; }
  for (let i = 0; i < 4 * m; i += 4) { const v = of(small.C.rgba[i + 3], small.N.rgba[i + 2]); maps[i] = byte(v[0] / most[0]); maps[i + 1] = byte(v[1] / most[1]); maps[i + 2] = byte(v[3] / most[3]); maps[i + 3] = 255; }
  const size = { width: C.width, height: C.height }, less = { width: small.C.width, height: small.C.height };
  const out = { shine: most, painted: packed(`made_${sheet}.dds`, { ...size, rgba: base }), bare, toned: () => (toned ||= own()), relief: plain(`made_${sheet}_n.dds`, plainNormal(small.N)), maps: packed(`made_${sheet}_maps.dds`, { ...less, rgba: maps }) };
  pics.set(sheet, out); return out;
}

// ---- the paints ----
const SIDE = 32, DOTS = 8, WIDE = 2 * SIDE, NEAR = 3, TONED = 0.15, PAINTS = 'made_paints.dds';   // TONED: so far from 1 a copy without paint has a tone of its own, which the painted picture cannot show. SIDE x SIDE cells of DOTS dots; NEAR: of 255, how far apart two paints are before they are two
function openMade() {
  const ids = new Map(), mats = new Map(), wanted = new Map(), says = new Map(), flat = plain('made_flat_n.dds', { width: 4, height: 4, rgba: Uint8Array.from({ length: 64 }, (_, i) => [128, 128, 255, 255][i & 3]) });
  const cell = ([r, g, b, k]) => { const c = [r, g, b].map((v) => Math.min(255, NEAR * Math.round(255 * stored(hasPaint(k) ? v * k : v) * HALF / LIFT / NEAR))), key = c.join(); if (!ids.has(key)) { if (ids.size === SIDE * SIDE) throw new Error(`worldbaked: more than ${SIDE * SIDE} paints`); ids.set(key, ids.size); } const n = ids.get(key); return [n % SIDE, Math.floor(n / SIDE)]; };
  function wear(p) {
    const { sheet, paint, lit } = p.made, S = picturesOf(sheet), bare = !hasPaint(paint[3]) && (S.bare || (paint.slice(0, 3).some((v) => Math.abs(v - 1) > TONED) ? S.toned() : null)), name = `made_${sheet}${bare ? '_bare' : ''}${lit ? '_lit' : ''}`, [a, b] = cell(paint), uvs = new Float32Array(p.uvs.length);
    for (let i = 0; i < uvs.length; i += 2) { const u = p.uvs[i], v = p.uvs[i + 1]; if (!(u > -0.4 && u < 1.4 && v > -0.4 && v < 1.4)) throw new Error(`worldbaked: ${p.what} runs off its sheet, at ${u}, ${v}`); uvs[i] = u + 2 * a; uvs[i + 1] = v + 2 * b; }
    if (!mats.has(name)) { const [spec, exp, square, glance, fast] = S.shine, base = bare || S.painted; for (const t of [base, S.relief, S.maps, flat]) wanted.set(t.name, t);
      mats.set(name, { name, shader: 'ksPerPixelMultiMap_NMDetail', alphaBlend: 0, alphaTested: false, depthMode: 0,
        props: Object.entries({ ksAmbient: WORLD.ambient / HALF, ksDiffuse: WORLD.diffuse / HALF, ksSpecular: spec, ksSpecularEXP: exp, ksEmissive: [0, 0, 0], ksAlphaRef: 0, fresnelC: square, fresnelEXP: fast, fresnelMaxLevel: glance, isAdditive: 0, useDetail: 1, detailUVMultiplier: 1 / WIDE, shadowBiasMult: 0, detailNormalBlend: 0 }).map(([k, v]) => ({ name: k, value: [].concat(v) })),
        samplers: [['txDiffuse', base.name], ['txNormal', S.relief.name], ['txMaps', S.maps.name], ['txDetail', PAINTS], ['txNormalDetail', flat.name]].map(([k, texture], slot) => ({ name: k, slot, texture })) }); }
    // a room somebody lights after dusk: its own pictures shine by themselves then (its glow is its colour times a number, and that colour is stored at HALF)
    if (lit && !says.has(name)) says.set(name, `[MATERIAL_ADJUSTMENT_...]\r\nMATERIALS = ${name}\r\nKEY_0 = ksEmissive\r\nVALUE_0 = ${lit.colour.map((v) => +glowOf(v * lit.power / HALF, GLOW.night).toFixed(3)).join(', ')}\r\nCONDITION = NIGHT_SMOOTH`);
    return { ...p, uvs, materialKey: name };
  }
  // a cell's dots reach half a sheet out to every side of the sheet in it. A v is written as 1 - v (kn5write.js), counted from the picture's top: the sheet of row n lies from -2n to 1 - 2n
  const paints = () => { const W = SIDE * DOTS, rgba = new Uint8Array(4 * W * W), round = (v) => ((v % W) + W) % W, edge = DOTS / 4; for (const [key, n] of ids) { const c = [...key.split(',').map(Number), 0], x0 = n % SIDE * DOTS - edge, y0 = -Math.floor(n / SIDE) * DOTS - edge; for (let y = 0; y < DOTS; y++) for (let x = 0; x < DOTS; x++) rgba.set(c, 4 * (round(y0 + y) * W + round(x0 + x))); } return plain(PAINTS, { width: W, height: W, rgba }); };
  return { wear, says: () => [...says.values()], materials: () => [...mats.values()], textures: () => [...wanted.values(), paints()], get count() { return ids.size; } };
}
module.exports = { isBaked, bakedRuns, joinedRuns, openMade, picturesOf, sheetOf, worn, HALF, WIDE };
