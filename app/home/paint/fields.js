// app/home/paint/fields.js: the small controls of the strip under the car.
//   makeFields({ doc, win, failed, scrubs }) -> { row, label, button, colours, choice, slider, finishes, number }      scrubs(on): a number is being dragged
//   number({ id, word, unit, value, step, per(), snap, min, max, places, show(v), done(v, how) })     a number that is dragged (exact.js), typed, wheeled or stepped by the arrow keys: show while it goes, done at its end
'use strict';
const { makeValue, makeHand } = require('./exact.js'), { FINISH } = require('./words.js');
const COLOURS = ['#f5f2ea', '#12131c', '#8b8f9c', '#d5122e', '#ff6a13', '#ffc21a', '#19a35b', '#16c2c2', '#1557d9', '#0b1f5c', '#7a2bd1', '#ff2d87'];
const COLOUR_WORD = { '#f5f2ea': 'white', '#12131c': 'black', '#8b8f9c': 'grey', '#d5122e': 'red', '#ff6a13': 'orange', '#ffc21a': 'yellow', '#19a35b': 'green', '#16c2c2': 'turquoise', '#1557d9': 'blue', '#0b1f5c': 'dark blue', '#7a2bd1': 'violet', '#ff2d87': 'pink' }, SLIP = 3;

function makeFields({ doc, win, failed, scrubs = () => {} }) {
  const el = (t, p = {}, ...kids) => { const e = Object.assign(doc.createElement(t), p); e.append(...kids); return e; }, hand = makeHand({ win });
  const row = (...k) => el('div', { className: 'pt-row' }, ...k), label = (t) => el('span', { className: 'lab', textContent: t });
  const button = (text, on, f, id) => { const b = el('button', { type: 'button', className: 'pt-btn', textContent: text, onclick: () => Promise.resolve().then(f).catch(failed) }); if (id) b.id = id; if (on !== null) b.setAttribute('aria-pressed', !!on); return b; };
  function colours(now, f) {
    const any = el('input', { type: 'color', value: now || '#ffffff', title: 'any colour' }); any.setAttribute('aria-label', 'any colour'); const key = `colour ${Math.random()}`; any.oninput = () => f(any.value, key);
    return row(...COLOURS.map((c) => { const b = button('', now === c, () => f(c)); b.className = 'pt-btn pt-sw'; b.title = COLOUR_WORD[c]; b.setAttribute('aria-label', COLOUR_WORD[c]); b.dataset.c = c; const i = el('i'); i.style.background = c; b.append(i); return b; }), el('label', { className: 'pt-any', title: 'any colour' }, any));
  }
  const choice = (words, list, now, f, id) => { const e = el('select', { id }, ...list.map(([v, n]) => el('option', { value: v, textContent: n, selected: v === now }))); e.setAttribute('aria-label', words); e.onchange = () => Promise.resolve(f(e.value)).catch(failed); return e; };
  const slider = (words, v, lo, hi, f) => { const i = el('input', { type: 'range', min: lo, max: hi, step: (hi - lo) / 100, value: v }), key = `slider ${Math.random()}`; i.setAttribute('aria-label', words); i.oninput = () => f(+i.value, key); return row(label(words), i); };
  const finishes = (now, f) => row(...Object.keys(FINISH).map((k) => button(FINISH[k], now === k, () => f(now === k ? null : k), `pt-f-${k}`)));

  function number({ id, word, unit, value, step = 0.01, per = () => 0.45, snap, min = -Infinity, max = Infinity, places = 2, show, done }) {
    let now = value, press = null; const text = () => now.toFixed(places), i = el('input', { type: 'text', inputMode: 'decimal', id, value: text(), autocomplete: 'off' }), box = el('label', { className: 'pt-num', title: 'Drag it, or click and type. Shift: finest. Ctrl: in steps.' }, label(word), i, label(unit)); i.setAttribute('aria-label', `${word}, ${unit}`);
    const put = (v) => { now = v; i.value = text(); }, clamp = (v) => Math.max(min, Math.min(max, v)), at = (v, how) => { put(clamp(v)); show(now); done(now, how); };
    const over = (keep) => { if (!press) return; const p = press; press = null; hand.stop(); if (!p.value) return; scrubs(false); doc.body.classList.remove('pt-scrub'); if (!keep) { put(p.was); show(now); } done(now, 'drag'); };
    const typed = () => { const v = i.value.trim().replace(',', '.'); return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(v) ? +v : null; };
    box.addEventListener('pointerdown', (e) => { if (e.button || doc.activeElement === i) return; e.preventDefault(); press = { x: e.clientX, y: e.clientY, was: now, value: null }; box.setPointerCapture(e.pointerId); hand.start(e); });
    box.addEventListener('pointermove', (e) => {
      if (!press) return; const { dx, dy, speed } = hand.feed(e); if (!press.value) { if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLIP) return; press.value = makeValue({ value: now, step, per: per(), snap, min, max }); scrubs(true); doc.body.classList.add('pt-scrub'); }
      const v = press.value.move(dx - dy, speed, { shift: e.shiftKey, ctrl: e.ctrlKey }); if (v !== now) { put(v); show(v); } });   // to the right and up is more
    box.addEventListener('pointerup', () => { const click = press && !press.value; over(true); if (click) { i.focus(); i.select(); } }); box.addEventListener('pointercancel', () => over(false)); box.onclick = (e) => e.preventDefault();
    box.addEventListener('wheel', (e) => { e.preventDefault(); if (!press) at(now + ((e.deltaY || e.deltaX) < 0 ? 1 : -1) * (e.ctrlKey ? snap : step), 'step'); }, { passive: false });
    i.onkeydown = (e) => {
      const by = (e.key === 'ArrowUp') - (e.key === 'ArrowDown'); if (by) { e.preventDefault(); const v = typed(); return at((v === null ? now : v) + by * (e.shiftKey ? step : e.ctrlKey ? snap : step * 10), 'step'); }
      if (e.key === 'Enter') { e.preventDefault(); i.blur(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); put(now); i.blur(); } };
    i.onblur = () => { const v = typed(); if (v === null || v === +text()) return put(now); at(v, 'typed'); };   // what is no number is not taken: the old one stands again
    box.put = (v) => { if (!press && doc.activeElement !== i) put(v); }; return box;
  }
  return { row, label, button, colours, choice, slider, finishes, number };
}
module.exports = { makeFields, COLOURS };
