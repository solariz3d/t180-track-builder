// history.js: a picture being worked on, with every step taken back and done again.
//
// A STEP IS THE WHOLE PICTURE AS IT WAS. Two states share every tile and picture that did not change, so a step costs what it
// touched, and nothing can be left out of the undo: there is no list of what each action must put back.
//
// THE MEMORY LIMIT is on the bytes that only the history holds, beyond the picture itself: 512 MB unless said otherwise. Over it, the
// oldest steps are let go. The last step can always be taken back, however large it was.
'use strict';

const { bad } = require('./errors.js');
const { checkDoc, every } = require('./schema.js');
const D = require('./doc.js'), Sel = require('./select.js');
const { createStroke } = require('./brush.js');
const { FULL, NONE } = require('./tiles.js');

const HISTORY_BYTES = 512 * 1024 * 1024, STEP_BYTES = 1024;
/** What of a picture takes room: its sheets, and the pictures placed in it. */
function holders(doc) { const o = new Set(); if (doc.selection) o.add(doc.selection); every(doc.layers, (l) => { if (l.sheet) o.add(l.sheet); if (l.mask) o.add(l.mask.sheet); if (l.picture) o.add(l.picture); if (l.bytes) for (const b of Object.values(l.bytes)) o.add(b); }); return o; }
const buffers = (h) => (h instanceof Uint8Array ? [h] : h.tiles ? [...h.tiles.values()].filter((t) => t !== FULL && t !== NONE) : [h.rgba]);
function bytesOf(doc) { const all = new Set(); for (const h of holders(doc)) for (const b of buffers(h)) all.add(b); let n = 0; for (const b of all) n += b.length; return n; }

const EDITS = { add: D.add, remove: D.remove, move: D.moveTo, change: D.change, retext: D.retext, duplicate: D.duplicate, group: D.group, ungroup: D.ungroup, toPixels: D.toPixels, mergeDown: D.mergeDown, flatten: D.flatten,
  setPixels: D.setPixels, fill: D.fill, addMask: D.addMask, setMask: D.setMask, dropMask: D.dropMask, shift: D.shift, lift: D.lift,
  selectShape: Sel.selectShape, selectColour: Sel.selectColour, selectNone: Sel.selectNone, selectInverse: Sel.selectInverse, feather: Sel.feather };
const NAMES = { add: 'New layer', remove: 'Delete layer', move: 'Move layer', change: 'Change layer', retext: 'Text', duplicate: 'Duplicate layer', group: 'Group', ungroup: 'Ungroup', toPixels: 'Make pixels', mergeDown: 'Merge down', flatten: 'Flatten', setPixels: 'Paint', fill: 'Fill',
  addMask: 'Add mask', setMask: 'Mask on or off', dropMask: 'Delete mask', shift: 'Move pixels', lift: 'New layer from selection', selectShape: 'Select', selectColour: 'Select colour', selectNone: 'Select nothing', selectInverse: 'Select inverse', feather: 'Soften selection' };

/**
 * createEditor(doc, { historyBytes, onChange }) → the picture being worked on.
 *   .doc                          its state now (frozen)
 *   .add(…) .change(…) .fill(…) … every function of doc.js and select.js, without the picture as its first value
 *   .edit(name, fn(doc) → doc)    several of them, or one of the page's own, as one step
 *   .joined(key, fn)              while the key stays the same (one drag of a slider), all of it is one step; `.joined()` ends it
 *   .stroke(layer's id, brush)    { to(x, y, pressure), end(), cancel() }: one step from down to up
 *   .undo() .redo() .goTo(i)      .steps: [{ name }], .at: the one shown (0: as it was opened)
 */
function createEditor(first, { historyBytes = HISTORY_BYTES, onChange = null } = {}) {
  if (!(historyBytes >= 0)) bad('BAD_PARAM', `historyBytes: ${historyBytes} is no number of bytes`);
  let steps = [{ name: 'Open', doc: checkDoc(first), key: null }], at = 0, live = null, key = null, held = 0;
  const uses = new Map(), count = new Map();   // how many states hold a sheet or picture; how many of those hold a run of bytes
  const hold = (doc) => { held += STEP_BYTES; for (const h of holders(doc)) { const n = uses.get(h) || 0; uses.set(h, n + 1); if (!n) for (const b of buffers(h)) { const c = count.get(b) || 0; count.set(b, c + 1); if (!c) held += b.length; } } };
  const drop = (doc) => { held -= STEP_BYTES; for (const h of holders(doc)) { const n = uses.get(h) - 1; if (n) { uses.set(h, n); continue; } uses.delete(h); for (const b of buffers(h)) { const c = count.get(b) - 1; if (c) count.set(b, c); else { count.delete(b); held -= b.length; } } } };
  hold(steps[0].doc);
  const now = () => (live ? live.doc : steps[at].doc), tell = () => { if (onChange) onChange(now()); };
  const free = () => { if (live) bad('BUSY', 'a brush stroke is still down: end() or cancel() it first'); };
  function push(name, doc) {
    if (doc === steps[at].doc) return doc;
    for (const s of steps.splice(at + 1)) drop(s.doc);
    if (key !== null && steps[at].key === key && at > 0) { drop(steps[at].doc); steps[at] = { ...steps[at], doc }; } else { steps.push({ name, doc, key }); at++; }
    hold(doc);
    while (steps.length > 2 && held - bytesOf(doc) > historyBytes) { drop(steps.shift().doc); at--; }
    tell(); return doc;
  }
  const edit = (name, fn) => { free(); return push(name, checkDoc(fn(steps[at].doc))); };
  const goTo = (i) => { free(); key = null; if (Number.isInteger(i) && i >= 0 && i < steps.length && i !== at) { at = i; tell(); return true; } return false; };
  const ed = {
    get doc() { return now(); }, get steps() { return steps.map((s) => ({ name: s.name })); }, get at() { return at; }, get historyBytes() { return held - bytesOf(steps[at].doc); },
    edit: (name, fn) => { key = null; return edit(name, fn); },
    joined(k = null, fn = null, name = 'Change layer') { free(); if (k === null) key = null; else if (!key || key.of !== k) key = { of: k }; return fn ? edit(name, fn) : now(); },
    undo: () => goTo(at - 1), redo: () => goTo(at + 1), goTo,
    stroke(id, brush = {}) {
      free(); key = null; const s = live = createStroke(steps[at].doc, id, brush), mine = () => { if (live !== s) bad('BUSY', 'this stroke is over'); };
      return { to(x, y, p) { mine(); const d = s.to(x, y, p); tell(); return d; }, end() { mine(); live = null; return push(brush.erase ? 'Erase' : brush.on === 'mask' ? 'Paint mask' : 'Brush', s.doc); }, cancel() { mine(); live = null; tell(); return now(); } };
    },
  };
  for (const k of Object.keys(EDITS)) ed[k] = (...a) => ed.edit(NAMES[k], (doc) => EDITS[k](doc, ...a));
  return ed;
}

module.exports = { createEditor, bytesOf, HISTORY_BYTES };
