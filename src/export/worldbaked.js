// worldbaked.js: WHAT WAS MADE IN BLENDER WITH PICTURES OF ITS OWN (app/home/world/kit/baked.js: the dead cars, barrels, the breakers' crane), IN THE GAME IN ITS OWN COLOURS. The hub lays one sheet over a family of
// shapes and paints each copy; the game's files have a colour a face. So the sheet is read under every face, in the paint of that copy: rust, tyre, chrome and door each keep the colour they have.
//
//   isBaked(mesh)                              its copies carry a paint (aPaint) and its material names a sheet
//   bakedRuns(mesh, shape, at, table, mark)    -> [{ at, pick, key, is }] as worldplace.js runs: a colour each, STEPS of 255 apart. at: a matrix for each of the mesh's copies, null for one that is not there
//   inMetres(shape)                            the same shape with uvs in metres, laid on from six sides, for the scan that gives it its grain: its own lie on the sheet
//   sheetOf(name)                              -> { under(uvs of a face) -> { colour: linear, painted: 0..1 } }
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { readScan } = require('./worldskin.js'), { decodeDds } = require('../lookmatch/dds.js');
const ASSETS = path.join(__dirname, '../../app/home/world/assets'), LEVEL = 2, STEPS = 24, NAME = /^kit-baked-([a-z0-9_]+)$/;   // LEVEL: which smaller copy of a sheet is read, 512 dots a side: a face takes the middle of its bit of it
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = (v) => { const c = Math.min(1, Math.max(0, v)); return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)); };
const isBaked = (o) => !!(o.isInstancedMesh && o.geometry.attributes.aPaint && NAME.test(o.material.name || ''));

const sheets = new Map();
function sheetOf(name) {
  if (sheets.has(name)) return sheets.get(name);
  const at = fs.readdirSync(ASSETS).map((d) => path.join(ASSETS, d, name)).filter((f) => fs.existsSync(`${f}_c.dds`)); if (at.length !== 1) throw new Error(`worldbaked: ${at.length} sheets are called ${name}, not one`);
  const C = readScan(fs.readFileSync(`${at[0]}_c.dds`), LEVEL), N = decodeDds(fs.readFileSync(`${at[0]}_n.dds`), C.width); if (!N || N.width !== C.width) throw new Error(`worldbaked: ${name}_n.dds cannot be read beside its colours`);
  const spot = (u, v) => { const x = Math.floor((u - Math.floor(u)) * C.width), y = Math.floor((-v - Math.floor(-v)) * C.height); return 4 * (Math.min(y, C.height - 1) * C.width + Math.min(x, C.width - 1)); };   // the hub reads the sheet at (u, -v), its first row on top
  const under = (uv) => { const mid = [(uv[0] + uv[2] + uv[4]) / 3, (uv[1] + uv[3] + uv[5]) / 3], c = [0, 0, 0]; let painted = 0;
    for (const [u, v] of [mid, ...[0, 2, 4].map((k) => [(mid[0] + uv[k]) / 2, (mid[1] + uv[k + 1]) / 2])]) { const o = spot(u, v); for (let k = 0; k < 3; k++) c[k] += linear(C.rgba[o + k] / 255) / 4; painted += N.rgba[o] / 255 / 4; } return { colour: c, painted }; };
  const s = { under }; sheets.set(name, s); return s;
}
// as baked.js coloured(): paint [r, g, b, k], k 0: no paint, the sheet's own colours times rgb
const worn = ({ colour: c, painted }, [r, g, b, k]) => { if (!(k >= 0.001)) return [c[0] * r, c[1] * g, c[2] * b]; const grey = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) * k; return [r, g, b].map((p, i) => c[i] + (p * grey - c[i]) * painted); };

function bakedRuns(o, shape, at, table, mark) {
  const sheet = NAME.exec(o.material.name)[1], S = sheetOf(sheet), P = o.geometry.attributes.aPaint, by = new Map(), runs = [], is = `baked-${sheet}`;
  at.forEach((m, i) => { if (!m) return; const paint = [P.getX(i), P.getY(i), P.getZ(i), P.getW(i)], k = paint.map((v) => v.toFixed(3)).join(); if (!by.has(k)) by.set(k, { paint, at: [] }); by.get(k).at.push(m); });
  const faces = Array.from({ length: shape.tris }, (_, t) => S.under([0, 1, 2].flatMap((k) => { const v = shape.ix[3 * t + k]; return [shape.uv[2 * v], shape.uv[2 * v + 1]]; })));
  for (const { paint, at: own } of by.values()) { const picks = new Map(); faces.forEach((f, t) => { const c = worn(f, paint).map((v) => Math.min(255, Math.round(srgb(v) / STEPS) * STEPS)), key = `tinted-${c.map((v) => v.toString(16).padStart(2, '0')).join('')}${mark}`;
    if (!picks.has(key)) { picks.set(key, []); table[key] = table[key] || { colour: c.map((v) => +linear(v / 255).toFixed(4)), from: 'the shape itself' }; } picks.get(key).push(t); }); for (const [key, pick] of picks) runs.push({ at: own, pick, key, is }); }
  return runs;
}

const kept = new WeakMap();
function inMetres(shape) {
  if (kept.has(shape)) return kept.get(shape); const { pos, nor } = shape, uv = new Float32Array(shape.uv.length);
  for (let i = 0; i < uv.length / 2; i++) { const [nx, ny, nz] = [nor[3 * i], nor[3 * i + 1], nor[3 * i + 2]], [x, y, z] = [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]], [ax, ay, az] = [nx, ny, nz].map(Math.abs); uv.set(ay >= ax && ay >= az ? [x, -z] : ax >= az ? [-z * Math.sign(nx), y] : [x * Math.sign(nz), y], 2 * i); }
  const s = { ...shape, uv }; kept.set(shape, s); return s;
}
module.exports = { isBaked, bakedRuns, inMetres, sheetOf, worn, STEPS };
