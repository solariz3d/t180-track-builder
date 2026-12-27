// riverbed.js: THE RIVER'S WATER AND ITS WET BANKS, for the game. The hub draws both on one strip (outside/riverwater.js): the water, and past its edge the damp sand. Here they are two things: a see-through sheet
// that hides its bed the more the deeper it is, and a dark film on the bank that dries outward. What runs on the water is fx.js river.
//
//   meshesOf(object)      the hub's river meshes in a thing of its scene; none: it is no river
//   laid(mesh)            -> { water, damp }: pieces as worldplace.js has them, in the world's metres. materialKey: 'river_water' | 'river_damp'
//   wear(look, piece)     the material is made in that look (index.js) and the piece handed back
//   DAMP                  how far off the banks are drawn (worldwrite.js stepped), each step with its lift. IS: the names of the materials; COLOURS: what a plain world without the look paints them
//
// THE DEPTH IS IN THE PICTURE. A point carries no number of its own in the game's file, so u is the depth of the water there, DEEP metres to a picture's width, and v the way along. The patch's water takes how much is seen through from the
// picture's alpha, dot by dot, and its colour from the picture's smallest size: one colour for the whole river. Without the patch the picture is worn as it is and the water stands still.
'use strict';
const { encodeDds } = require('../../texture/dds.js'), { noise, ss, mix3 } = require('./fxpictures.js'), { srgb } = require('./rules.js');
const DEEP = 2, LONG = 12, EDGE = 3, IS = /^river_(water|damp)$/, DAMP = [{ lift: 0.03, cell: 240, from: 0, to: 200 }, { lift: 0.3, cell: 240, from: 200, to: 900, edge: true }];   // EDGE: points of a row on each bank that lie past the water's edge. A bank's lift is what the game can still tell apart at its distance (24 bits of depth, near 0.1 m)
const SHALLOW = [0.105, 0.080, 0.046], DARK = [0.018, 0.038, 0.031], SILT = [0.092, 0.074, 0.044], WET = [0.10, 0.052, 0.030];   // riverwater.js riverLook, as the damp sand
const COLOURS = { river_water: { colour: mix3(DARK, SILT, 0.45), from: 'outside/riverwater.js riverLook' }, river_damp: { colour: WET, from: 'outside/riverwater.js riverLook' } };
const meshesOf = (o) => (/^desert-river-\d+$/.test(o.name || '') ? [o] : (o.children || []).flatMap(meshesOf));

const picture = (name, W, H, f) => { let kept = null; return () => { if (!kept) { const rgba = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f((x + 0.5) / W, (y + 0.5) / H); rgba.set([srgb(c[0]), srgb(c[1]), srgb(c[2]), Math.round(255 * Math.min(1, Math.max(0, c[3])))], 4 * (y * W + x)); } kept = { name, data: Buffer.from(encodeDds({ width: W, height: H, rgba })) }; } return kept; }; };
const PICTURE = {
  // u: the depth. As much is hidden as the hub hides: more than half where it begins, nearly all from 0.8 m on
  water: picture('look_river.dds', 256, 16, (u) => { const d = u * DEEP; return [...mix3(mix3(SHALLOW, DARK, ss(0.15, 1.3, d)), SILT, 0.45), 0.57 + 0.4 * ss(0, 0.8, d)]; }),
  // u: from the water's edge out to where the bank is dry. It dries in lobes, and is gone before the film ends
  damp: picture('look_river_bank.dds', 128, 512, (u, v) => { const out = u * 3.6 + noise(u, v, 2, 5, 3) * 0.55 + noise(u, v, 5, 17, 7) * 0.35; return [...WET, 0.6 * (1 - ss(0.2, 2.9, out)) * ss(1, 0.8, u)]; }),
};

function laid(o) {
  const g = o.geometry, at = g.attributes, ix = g.index, M = o.matrixWorld.elements; for (const k of ['position', 'aWater']) if (!at[k]) throw new Error(`river: ${o.name} has no ${k}`);
  const nc = ix ? ix.getX(2) - ix.getX(0) : 0, n = at.position.count / nc; if (!Number.isInteger(n) || n < 2 || nc < 2 * EDGE + 3) throw new Error(`river: ${o.name}: ${at.position.count} points are no rows of ${nc}`);
  const P = (i) => { const x = at.position.getX(i), y = at.position.getY(i), z = at.position.getZ(i); return [0, 1, 2].map((k) => M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]); }, along = [0]; for (let i = 1; i < n; i++) { const a = P((i - 1) * nc + (nc >> 1)), b = P(i * nc + (nc >> 1)); along.push(along[i - 1] + Math.hypot(...a.map((v, k) => v - b[k]))); }
  // columns from..to of every row, facing up as the hub's do
  const strip = (from, to, uOf) => { const w = to - from + 1, p = [], u = [], index = []; for (let i = 0; i < n; i++) for (let q = from; q <= to; q++) { p.push(...P(i * nc + q)); u.push(uOf(i, q), along[i] / LONG); } for (let i = 0; i + 1 < n; i++) for (let q = 0; q + 1 < w; q++) { const a = i * w + q; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } return { p, u, index }; };
  const piece = (materialKey, parts) => { const p = [], u = [], index = []; for (const s of parts) { const base = p.length / 3; p.push(...s.p); u.push(...s.u); index.push(...s.index.map((k) => k + base)); } if (![...p, ...u].every(Number.isFinite)) throw new Error(`river: ${o.name}: a point is not a number`); return { positions: new Float32Array(p), normals: Float32Array.from(p, (_, k) => (k % 3 === 1 ? 1 : 0)), uvs: new Float32Array(u), indices: Uint32Array.from(index), materialKey, is: materialKey, what: o.name, both: false, clear: true, sheet: false, order: 0, leafy: false }; };
  const depth = (i, q) => Math.min(0.996, Math.max(0.004, at.aWater.getZ(i * nc + q) / DEEP)), last = nc - 1, out = (a, b) => (i, q) => Math.min(0.996, Math.max(0.004, Math.abs(at.aWater.getX(i * nc + q) - at.aWater.getX(i * nc + a)) / Math.abs(at.aWater.getX(i * nc + b) - at.aWater.getX(i * nc + a))));
  return { water: piece('river_water', [strip(EDGE, last - EDGE, depth)]), damp: piece('river_damp', [strip(0, EDGE, out(EDGE, 0)), strip(last - EDGE, last, out(last - EDGE, last))]) };
}

function wear(look, p) {
  const { make, need, say, many } = look.own, name = p.materialKey, clear = { alphaBlend: 1, depthMode: 1 };
  if (name === 'river_damp') { make(name, 'ksPerPixel', 1, {}, [['txDiffuse', need(PICTURE.damp())[0]]], clear); say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nCAST_SHADOWS = 0\n`); return p; }
  many(name, need(PICTURE.water())[0], null, 'water', 1, 1, clear);
  // POND: the smaller waves. The bed falls where the river breaks, and a sheet that is not level mirrors itself in dark spots without the last line but one
  say(name, `[Material_Water]\nMaterials = ${name}\nType = POND\nUseAlphaFromDiffuse = 1\nUnevenWaterFix = 1\nIS_TRANSPARENT = 1\n`); return p;
}
module.exports = { meshesOf, laid, wear, PICTURE, DAMP, IS, COLOURS, DEEP };
