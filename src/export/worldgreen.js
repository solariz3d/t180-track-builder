// worldgreen.js: THE PALMS, OLIVES, SHRUBS AND CROPS OF THE FARMS AND THE FOUNTAIN, IN THEIR OWN COLOURS. The hub draws a whole plant of them, wood and leaf, with one material that tells its parts by where their uv lies
// (areas/farms/leaves.js leafy) and takes each point's colour from the shape. Written in one colour a trunk was as green as its crown and a sprig a whole flat card.
//
//   hueOf(o, geometry)        the colours a shape of that kind has, four numbers a point (red, green, blue, open sky), or null for anything else
//   split(piece)              -> { sprigs: [{ tint, piece }], solid: [{ kind: 'wood' | 'leaf' | 'soil', colour, piece }] }     sprigs: cut out of the picture, their uvs in its cell of the nearest TINTS
//   wear(look)                -> the name of the material the sprigs wear: look is look/index.js openLook's
//
// The picture is the hub's own sheet of sprigs with its own smaller levels, which keep as much leaf as the large one, once in each of the tints.
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib'), { encodeDds } = require('../texture/dds.js'), { packDds } = require('./worldpictures.js'), { srgb, linear, lift } = require('./look/rules.js');
const SHEET = path.join(__dirname, '../../app/home/world/areas/farms/leaves.bin'), S = 1024, NAME = 'look_green.dds', GAIN = 1.5, STEP = 12;   // GAIN: what comes through a leaf, as the other cut leaves have it; STEP: colours nearer than this, of 255, are one
// four greens for each sprig of the sheet, olive, vine, clover and straw, from watered to dry
const TINTS = [
  [[0.055, 0.105, 0.038], [0.076, 0.113, 0.052], [0.11, 0.12, 0.08], [0.16, 0.16, 0.085]],
  [[0.05, 0.09, 0.03], [0.08, 0.12, 0.04], [0.11, 0.14, 0.05], [0.17, 0.15, 0.06]],
  [[0.05, 0.1, 0.03], [0.08, 0.13, 0.04], [0.11, 0.15, 0.05], [0.17, 0.16, 0.07]],
  [[0.15, 0.175, 0.068], [0.178, 0.205, 0.08], [0.28, 0.24, 0.11], [0.42, 0.33, 0.17]] ];
const SOIL = -25, near = (v) => linear(Math.round(srgb(v) / STEP) * STEP);
const hueOf = (o, g) => { const m = Array.isArray(o.material) ? o.material[0] : o.material, c = g.attributes.color; if (m.name !== 'farm-leaf' || !c || c.itemSize !== 4) return null; const out = new Float32Array(4 * c.count); for (let i = 0; i < c.count; i++) for (let k = 0; k < 4; k++) out[4 * i + k] = c.getComponent(i, k); return out; };

let pic = null;
function picture() {
  if (pic) return pic; const all = zlib.gunzipSync(fs.readFileSync(SHEET)), W = 2 * S, out = encodeDds({ width: W, height: W, rgba: new Uint8Array(4 * W * W) }), at = []; for (let n = S, o = 0; n; n >>= 1) { at.push(o); o += 4 * n * n; }
  // four sprigs across, their four tints up; a level's cell is the sheet's own at that size, and once a cell is less than a dot the last one again. The sheet begins at its foot, the file at its top
  let o = 128; for (let w = W, l = 0; w >= 1; w >>= 1, l++) { const cell = Math.max(1, w / 4), n = Math.max(2, 2 * cell), from = at[Math.log2(S / n)];
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++, o += 4) { const up = w - 1 - y, kind = Math.min(3, Math.floor(4 * x / w)), tint = Math.min(3, Math.floor(4 * up / w)), i = (kind % 2) * n / 2 + Math.min(n / 2 - 1, x % cell), j = (kind >> 1) * n / 2 + Math.min(n / 2 - 1, up % cell), p = from + 4 * (j * n + i), tone = all[p] / 127.5, c = TINTS[kind][tint];
      for (let k = 0; k < 3; k++) out[o + 2 - k] = srgb(c[k] * tone); out[o + 3] = all[p + 3]; } }
  const { bytes: b } = packDds(out); return pic = { name: NAME, data: Buffer.from(b.buffer, b.byteOffset, b.length) };
}

function split(q) {
  const { indices: I, uvs: U, hue: H } = q, sprigs = new Map(), solid = new Map(), uvs = Float32Array.from(U), put = (m, key, more, v) => { if (!m.has(key)) m.set(key, { ...more, ix: [] }); m.get(key).ix.push(...v); };
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], [r, g, b, sky] = [0, 1, 2, 3].map((k) => v.reduce((s, i) => s + H[4 * i + k], 0) / 3), x = U[2 * v[0]];
    if (x >= 0) { // a sprig's uvs may lie a whole sheet lower. All three points are of one cell, whose far edge is the next one's near edge: the middle tells
      const m = [0, 1].map((k) => v.reduce((s, i) => s + U[2 * i + k], 0) / 3), down = Math.floor(m[1]), kind = (m[0] >= 0.5 ? 1 : 0) + (m[1] - down >= 0.5 ? 2 : 0); let tint = 0, best = Infinity; TINTS[kind].forEach((c, i) => { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < best) { best = d; tint = i; } });
      for (const i of v) { uvs[2 * i] = (kind + (U[2 * i] - (kind % 2) * 0.5) * 2) / 4; uvs[2 * i + 1] = (tint + (U[2 * i + 1] - down - (kind >> 1) * 0.5) * 2) / 4; } put(sprigs, tint, { tint }, v); continue; }
    if (Math.abs(x - SOIL) < 5) { put(solid, 'soil', { kind: 'soil', colour: [0.115, 0.075, 0.048] }, v); continue; }
    const dark = x <= -1 ? 1 : 0.6 + 0.4 * sky, colour = [r, g, b].map((c) => near(c * dark)), kind = x > -0.95 || g > r ? 'leaf' : 'wood'; put(solid, `${kind} ${colour}`, { kind, colour }, v); }
  return { sprigs: [...sprigs.values()].map(({ ix, tint }) => ({ tint, piece: { ...q, uvs, hue: null, indices: Uint32Array.from(ix) } })), solid: [...solid.values()].map(({ ix, ...s }) => ({ ...s, piece: { ...q, hue: null, indices: Uint32Array.from(ix) } })) };
}
const wear = (look) => look.own.make('look_green', 'ksPerPixelAT', lift(GAIN), { ksAlphaRef: 0.5 }, [['txDiffuse', look.own.need(picture())[0]]], { alphaTested: true });
module.exports = { hueOf, split, wear, picture, TINTS };
