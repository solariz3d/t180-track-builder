// worldsprig.js: THE DESERT'S BUSHES, CUT TO THEIR TWIGS. A bush of the hub's is ten cards, each cut in the shader by a picture of twigs in leaf (hub/garden_wild_grow.js atlas). Written whole, ten cards are a dark
// folded cup. Here that picture is made once in the plants' own colours, and the cards wear it.
//
//   ready()                   once, before the wild plants are written: the hub's own picture is drawn
//   split(piece)              -> { cards, solid }      by the uvs: what is cut lies in the picture, what is solid (a trunk, a blade) has its u under 0. null for none
//   wear(look)                -> the name of a material: look is look/index.js openLook's
//   IS                        the files it is for: the bushes' own, and the one of the shapes that stand many times (worldshapes.js), where a piece says itself whether it is a bush's (`twigs`)
//
// The smaller levels of the picture are the hub's too, each lifted until as much of it shows as close by: with a plain mean the twigs of a far bush would be thinner than half a dot and it would be gone.
'use strict';
const path = require('node:path'), { pathToFileURL } = require('node:url'), { encodeDds } = require('../texture/dds.js'), { packDds } = require('./worldpictures.js'), { srgb, lift } = require('./look/rules.js');
const IS = /^(wild_(creosote|bursage|grass|joshua)|shapes)$/, GROW = path.join(__dirname, '../../app/home/world/hub/garden_wild_grow.js'), NAME = 'look_sprigs.dds';
const CELLS = ['creosote', 'bursage', 'grass', 'joshua'];   // left to right, then the next row up, as the hub's picture has them
const AGED = [[1.11, 1.0, 0.83], [1.11, 1.0, 0.83], [1.11, 1.0, 0.83], [0.95, 0.92, 0.78]], OPEN = 0.92, GAIN = 1.6, SKYWARD = 0.45;   // garden_wild.js leafMat: the mean of a green, an olive and a straw one (a tree is never straw); how open a card lies; what comes through a leaf and from the sky; how far a card's light leans up (in the hub toward the sun)
let pic = null;
async function ready() {
  if (pic) return; const { atlas, COL } = await import(pathToFileURL(GROW).href), { mips, size } = atlas(), out = encodeDds({ width: size, height: size, rgba: new Uint8Array(4 * size * size) }); let o = 128;
  for (let w = size, l = 0; w >= 1; w >>= 1, l++) { const from = mips[Math.min(l, mips.length - 1)], step = from.width / w;
    // the hub's picture begins at its foot, the file's at its top
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++, o += 4) { const up = w - 1 - y, p = 4 * (Math.floor(up * step) * from.width + Math.floor(x * step)), cell = (up >= w / 2 ? 2 : 0) + (x >= w / 2 ? 1 : 0), [leaf, bark] = COL[CELLS[cell]], r = from.data[p] / 255, g = (from.data[p + 1] / 255 * 0.75 + 0.42) * OPEN;
      for (let k = 0; k < 3; k++) out[o + 2 - k] = srgb((bark[k] + (leaf[k] - bark[k]) * r) * g * AGED[cell][k]); out[o + 3] = from.data[p + 3]; } }
  const { bytes: b } = packDds(out); pic = { name: NAME, data: Buffer.from(b.buffer, b.byteOffset, b.length) };
}
function split(q) { if (q.twigs === false) return { cards: null, solid: null }; const I = q.indices, N = q.normals, cards = [], solid = [], normals = new Float32Array(N.length);
  for (let i = 0; i < N.length; i += 3) { const y = N[i + 1] + SKYWARD, l = Math.hypot(N[i], y, N[i + 2]) || 1; normals[i] = N[i] / l; normals[i + 1] = y / l; normals[i + 2] = N[i + 2] / l; } const p = { ...q, normals };
  for (let t = 0; t < I.length; t += 3) (p.uvs[2 * I[t]] < 0 ? solid : cards).push(I[t], I[t + 1], I[t + 2]); return { cards: cards.length ? { ...p, indices: Uint32Array.from(cards) } : null, solid: solid.length ? { ...q, indices: Uint32Array.from(solid) } : null }; }
function wear(look) { if (!pic) throw new Error('worldsprig: ask ready() first'); return look.own.make('look_sprig', 'ksPerPixelAT', lift(GAIN), { ksAlphaRef: 0.5 }, [['txDiffuse', look.own.need(pic)[0]]], { alphaTested: true }); }
module.exports = { IS, ready, split, wear };
