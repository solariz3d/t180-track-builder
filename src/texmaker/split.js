// split.js: a maker's text as layers of a picture (src/layers), one for each of its own, so that each can be hidden, masked, moved and mixed by itself.
//
//   split(doc, id)        → the picture with that made layer taken apart, in a group of its name. It looks the same to within 2 of 255, not to the byte (every layer
//                           is rounded by itself), so it is done only when asked for: a kept text stays whole.
//   single(type, values)  → the values of a made layer that holds one layer of the maker: { type: 'made', name, blend, cut, texture }
//
// A `panels` layer also makes each panel lighter or darker, which acts on what is under it and cannot be cut out. So everything up to the last panels with a
// tone stays together, as the lowest layer.
'use strict';

const maker = require('./index.js');
const L = require('../layers/index.js');

const BLEND = { over: 'normal', multiply: 'multiply', add: 'add' };
const NAMES = { grain: 'Grain', noise: 'Noise', gradient: 'Gradient', stripes: 'Stripes', lines: 'Line', panels: 'Panels', glow: 'Glow', decal: 'Mark' };
const wrapIn = (l) => maker.serialize({ texmaker: maker.VERSION, name: NAMES[l.type], base: '#00000000', layers: [l] });

function single(type, values = {}) {
  const l = maker.normalize({ texmaker: maker.VERSION, name: NAMES[type] || 'x', layers: [{ type, ...(type === 'panels' ? { tone: 0 } : {}), ...values }] }).layers[0];
  return { type: 'made', name: NAMES[type], cut: true, blend: type === 'glow' ? 'add' : BLEND[l.blend], texture: wrapIn(l) };
}
function split(doc, id) {
  const l = L.layerOf(doc, id); if (l.type !== 'made' || l.cut) throw new L.LayerError('WRONG_KIND', `${id} is no texture made of several layers`);
  const t = maker.parse(l.texture); let low = -1; t.layers.forEach((x, i) => { if (x.type === 'panels' && x.tone > 0) low = i; });
  const base = low < 0 ? { type: 'fill', name: 'Ground', colour: t.base } : { type: 'made', name: 'Panels', texture: maker.serialize({ ...t, layers: t.layers.slice(0, low + 1) }) };
  const layers = [base, ...t.layers.slice(low + 1).map(({ type, ...values }) => single(type, values))];
  const next = L.add(doc, { type: 'group', name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend === 'normal' ? 'through' : l.blend, mask: l.mask, layers }, { above: id });
  return L.remove(next, id);
}

module.exports = { split, single, NAMES };
