// app/home/paint/rows.js: the list at the right: a row for every graphic on the car, the topmost first. What is merged is one row.
//   createRows({ doc, box, D, on }) -> { draw(layers, picked), rename(id), clear() }
//     on: { pick(id, { ctrl, shift }), menu(id, e), order(from, above), see(id), named(id, name) }      above: the row it comes to lie on, or null for the lowest
'use strict';
const { NAME } = require('./words.js');
const EYE = 'M2 9 C5 4 13 4 16 9 C13 14 5 14 2 9 Z M9 6.4 A2.6 2.6 0 1 0 9 11.6 A2.6 2.6 0 1 0 9 6.4 Z', THUMB = [44, 32];

function createRows({ doc, box, D, on }) {
  let was = '', naming = null, list = []; const thumbs = new Map(), el = (t, p = {}, ...kids) => { const e = Object.assign(doc.createElement(t), p); e.append(...kids); return e; };
  const wordOf = (l) => (l.design && l.design.text && l.name === NAME[l.design.kind] ? l.design.text : l.name) || NAME[l.design ? l.design.kind : 'brush'] || 'Graphic', drawnOf = (l) => l.design || l.data || { kind: 'brush', colour: '#8b8f9c' };
  /** Its small picture, drawn once for each look of it; a picture that is not read yet is drawn when it is. */
  function thumbOf(l) { const d = drawnOf(l), had = thumbs.get(l.id), make = () => D.thumb(d, ...THUMB); if (had && had.of === d) return had.c; const q = { of: d, c: make() }; thumbs.set(l.id, q); if (l.design) D.ready(d).then((r) => { if (r.length && thumbs.get(l.id) === q) { const c = make(); q.c.replaceWith(c); q.c = c; } }, () => null); return q.c; }
  function rename(id) {
    const r = [...box.children].find((x) => x.dataset.id === id), l = list.find((x) => x.id === id); if (!r || !l) return; const i = el('input', { type: 'text', value: wordOf(l), maxLength: 40, className: 'pt-rename' }); i.setAttribute('aria-label', 'its name'); naming = id;
    const end = (keep) => { if (naming !== id) return; naming = null; was = ''; const t = i.value.trim(); if (keep && t && t !== l.name) on.named(id, t); else draw(list, r.classList.contains('on') ? [id] : []); };
    i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }; i.onblur = () => end(true); r.querySelector('.pt-name').replaceWith(i); i.focus(); i.select(); }
  function draw(layers, picked) {
    list = layers; if (naming) return; const key = JSON.stringify([picked, layers.map((l) => [l.id, l.name, l.shown, l.kind])]), looks = layers.some((l) => !thumbs.has(l.id) || thumbs.get(l.id).of !== drawnOf(l)); if (key === was && !looks) return; was = key; let from = null;
    for (const id of thumbs.keys()) if (!layers.some((l) => l.id === id)) thumbs.delete(id); const held = box.contains(doc.activeElement) ? doc.activeElement.closest('[data-id]') : null, at = held && held.dataset.id;
    box.replaceChildren(...layers.slice().reverse().map((l) => {
      const word = wordOf(l), hidden = l.shown === false, pick = el('button', { type: 'button', className: 'pt-btn pt-pickrow', title: `${word}. Right click: what can be done with it. Drag: order.` }, thumbOf(l), el('span', { className: 'pt-name', textContent: word })), eye = el('button', { type: 'button', className: 'pt-btn pt-eye', title: hidden ? 'Show it' : 'Hide it' });
      if (l.kind === 'old') pick.append(el('small', { textContent: 'in the paint' })); if (l.kind === 'group') pick.append(el('small', { textContent: `${(l.layers || []).length} in one` })); pick.setAttribute('aria-pressed', picked.includes(l.id)); eye.setAttribute('aria-label', `${hidden ? 'show' : 'hide'} ${word}`); eye.innerHTML = `<svg viewBox="0 0 18 18" aria-hidden="true"><path fill-rule="evenodd" d="${EYE}"/></svg>`;
      const r = el('div', { className: `pt-ly${hidden ? ' off' : ''}${picked.includes(l.id) ? ' on' : ''}` }, pick, eye); r.dataset.id = l.id; pick.onclick = (e) => (e.detail === 2 && !e.ctrlKey && !e.shiftKey ? rename(l.id) : on.pick(l.id, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey }));   /* (the second of two clicks: the row was drawn anew after the first, so no dblclick comes) */ eye.onclick = () => on.see(l.id); r.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); on.menu(l.id, e); };
      r.draggable = true; r.ondragstart = (e) => { from = l.id; r.classList.add('moving'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', word); } }; r.ondragend = () => { from = null; r.classList.remove('moving'); }; r.ondragover = (e) => { if (from) e.preventDefault(); };
      r.ondrop = (e) => { if (!from) return; e.preventDefault(); e.stopPropagation(); if (from === l.id) return; const i = layers.indexOf(l), down = layers.findIndex((q) => q.id === from) > i; on.order(from, down ? (i ? layers[i - 1].id : null) : l.id); }; return r; }));
    const back = at && [...box.children].find((x) => x.dataset.id === at); if (back) back.querySelector('button').focus();
  }
  return { draw, rename, clear() { was = ''; naming = null; list = []; thumbs.clear(); box.replaceChildren(); } };
}
module.exports = { createRows };
