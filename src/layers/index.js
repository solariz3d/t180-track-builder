// src/layers: one engine for pictures made of layers. The paint of a car and the texture of a road both stand on it. It knows no page, no
// car and no track, and needs nothing outside this repository. Same picture in, same bytes out.
//
//   const ed = createEditor(createDoc({ width: 4096, height: 4096 }));        a picture being worked on, with undo of everything
//   ed.add({ type: 'fill', colour: '#c8102e' });                              layers: pixels fill shape text picture made adjust group (schema.js)
//   ed.change('L1', { opacity: 0.5, blend: 'multiply' });                     and move, group, addMask, fill, selectShape, lift, mergeDown … (doc.js, select.js)
//   const s = ed.stroke('L2', { size: 40, colour: '#fff' }); s.to(x, y); s.end();                                            (brush.js)
//   ed.add({ type: 'text', text: '7', font: lettersFor('7', readFont(ttf, 'Name')), size: 300 });                           (letters.js)
//   ed.setPixels('L2', rgba, { rect, data });                                 pixels made elsewhere (a design laid on a car), with what made them
//   const view = createView(); const { rgba, dirty } = view.update(ed.doc, { active: 'L2' });       only what changed (render.js)
//   ed.undo(); ed.redo(); ed.steps;                                           within 512 MB of history (history.js)
//   const bytes = save(ed.doc), doc = open(bytes);                            the same again, or a LayerError with a `code` (file.js)
//   pixelsOf(doc) → RGBA, for a file, the graphics card or a skin
'use strict';

const { BLENDS } = require('./blend.js');
const { MAX, SHAPES, TYPES, ADJUST } = require('./schema.js');
const { pixelsOf, changed, createView } = require('./render.js');
const { readFont, lettersFor } = require('./letters.js');

module.exports = {
  ...require('./doc.js'), ...require('./select.js'), ...require('./history.js'), ...require('./file.js'), ...require('./errors.js'),
  createStroke: require('./brush.js').createStroke, pixelsOf, changed, createView, readFont, lettersFor, BLENDS, MAX, SHAPES, TYPES, ADJUST,
};
