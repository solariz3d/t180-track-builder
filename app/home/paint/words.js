// app/home/paint/words.js: every word the Paint mode says, in one place, so that one voice says them all. Whoever comes here has painted flat pictures elsewhere, or nothing at all:
// what stands here is what the hand can do NOW, in few words, and every key named in it is also a button or a line in the menu (menuFor).
//   hintFor(now) the line at the foot      menuFor(now) the lines of the right button's menu, each { do, word, key, off, why }      TOOL, FINISH the words of the buttons
'use strict';

const TOOL = { colour: 'Colour', parts: 'Parts', shapes: 'Shapes', text: 'Text', number: 'Number', picture: 'Picture', brush: 'Brush', designs: 'Designs' };
const FINISH = { gloss: 'Gloss', matte: 'Matte', metallic: 'Metallic', pearl: 'Pearl', chrome: 'Chrome' };
const NAME = { shape: 'Shape', text: 'Text', number: 'Number', picture: 'Picture', brush: 'Brush', group: 'Merged' };
const HAND = 'Hold R: turn. S: size. W: stretch. E: stop at the panel\'s edge.';
const HINT = {
  empty: 'Pick a tool on the left. Drag to turn the car, wheel to come near.', some: 'Click a graphic to change it. Ctrl and click takes more than one.',
  away: 'Point at the car.', held: `Click to stick it on. Wheel: size. ${HAND}`, one: `Drag it to move it. ${HAND} Right click: more.`, spread: 'It lies over several panels, so it cannot move as one. Right click: Take apart.',
  many: 'Merge makes one of them. Right click: more.', adding: 'Click the others too, on the car or in the list.', scrub: 'Slow is exact, quick is far. Shift: finest. Ctrl: in steps.',
  old: 'From an earlier Paint: it is part of the body\'s paint. Pick it up to move it.', colour: 'The whole body.', parts: 'Click a part of the car, or its word.', shapes: 'Pick one. It lies on the car, under your mouse.',
  picture: 'Choose a picture, drop one on the car, or paste one.', brush: 'Paint on the car. Wheel: brush size. Drag beside the car, or with the right button, to turn it.', stencil: 'Click to lay the stencil on. Then paint through it.', through: 'Paint through the hole. The film comes off when you are done.',
  designs: 'One click and it is in your hand, on any car.', nodesigns: 'Nothing here yet. Right click a graphic, then Save as design.',
};
/** now: { tool, held, over, stencil, through, scrub, adding, picked: [layers], layers, designs } -> the line at the foot */
function hintFor(now) {
  if (now.scrub) return HINT.scrub; if (now.held) return !now.over ? HINT.away : now.stencil ? HINT.stencil : HINT.held; if (now.tool === 'brush') return now.through ? HINT.through : HINT.brush;
  if (now.tool === 'designs' && !now.designs) return HINT.nodesigns; if (now.tool && HINT[now.tool]) return HINT[now.tool];
  const n = now.picked.length; if (now.adding) return HINT.adding; if (n > 1) return HINT.many; if (n) return now.picked[0].kind === 'old' ? HINT.old : now.picked[0].lie ? HINT.one : HINT.spread; return now.layers ? HINT.some : HINT.empty;
}
const SPLIT = null;   // a line between two lots
/** now: { picked: [layers], first, last: is it the lowest or the topmost, paste: is there something to paste } -> the menu's lines, only those that mean something here */
function menuFor({ picked, first = false, last = false, paste = false }) {
  const n = picked.length, one = n === 1 ? picked[0] : null, old = picked.some((l) => l.kind === 'old'), shown = picked.some((l) => l.shown !== false), on = (d, word, key = '', off = false, why = '') => ({ do: d, word, key, off: !!off, why });
  if (!n) return [on('paste', 'Paste', 'Ctrl+V', !paste, paste ? '' : 'nothing is copied yet'), on('all', 'Choose all', 'Ctrl+A')];
  const keep = one && one.keep ? one.keep : { ok: false, why: 'merge them first, then it is one design' };
  return [
    ...(n > 1 ? [on('merge', 'Merge', 'Ctrl+G', old, old ? 'one of them is part of the body\'s paint' : '')] : []),
    ...(one && one.kind === 'group' ? [on('apart', 'Take apart', 'Ctrl+Shift+G'), on('flatten', 'Flatten…', '', !one.lie, one.lie ? '' : 'it lies over several panels')] : []),
    ...(one && old ? [on('lift', 'Pick it up', '', !one.design, one.design ? '' : 'brushed on, so it stays where it is')] : []),
    ...(!old ? [on('keep', 'Save as design', '', !keep.ok, keep.ok ? '' : keep.why)] : []), SPLIT,
    ...(!old ? [on('copy', 'Copy', 'Ctrl+C'), on('twin', 'Duplicate', 'Ctrl+D')] : []), ...(paste ? [on('paste', 'Paste', 'Ctrl+V')] : []), SPLIT,
    ...(one && !(first && last) ? [on('up', 'Bring forward', ']', last, last ? 'it is on top' : ''), on('down', 'Send back', '[', first, first ? 'it is the lowest' : '')] : []), ...(one ? [on('name', 'Rename', 'F2')] : []),
    on('see', shown ? 'Hide' : 'Show', 'H'), on('more', 'Choose more', 'Ctrl+click'), SPLIT, on('remove', 'Remove', 'Delete'),
  ];
}
module.exports = { TOOL, FINISH, NAME, HINT, hintFor, menuFor };
