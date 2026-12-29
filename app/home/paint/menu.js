// app/home/paint/menu.js: the menu under the right button. One at a time; the arrow keys, Enter and Escape work in it, a click beside it shuts it.
//   openMenu(doc, layer, { x, y, lines, pick(do) }) -> close()      lines: words.js menuFor; a line that cannot be used now stays, and says why
'use strict';
let shut = null;
function openMenu(doc, layer, { x, y, lines, pick }) {
  if (shut) shut(); const box = doc.createElement('div'), before = doc.activeElement; box.id = 'pt-menu'; box.setAttribute('role', 'menu'); let gap = false;
  const close = (back = true) => { if (shut !== close) return; shut = null; doc.removeEventListener('pointerdown', beside, true); doc.removeEventListener('keydown', key, true); box.remove(); if (back && before && before.isConnected && before.focus) before.focus(); };
  const beside = (e) => { if (!box.contains(e.target)) close(false); };
  for (const l of lines) {
    if (!l) { gap = box.childElementCount > 0; continue; }
    const b = doc.createElement('button'), w = doc.createElement('span'), k = doc.createElement('kbd'); b.type = 'button'; b.className = `pt-btn${gap ? ' gap' : ''}`; b.dataset.do = l.do; b.setAttribute('role', 'menuitem'); gap = false;
    w.textContent = l.word; k.textContent = l.key; b.append(w, k); if (l.off) { b.setAttribute('aria-disabled', 'true'); if (l.why) { const s = doc.createElement('small'); s.textContent = l.why; b.append(s); } }
    b.onclick = () => { if (l.off) return; close(); pick(l.do); }; b.onpointerenter = () => b.focus({ preventScroll: true }); box.append(b);
  }
  const all = [...box.children], key = (e) => {
    const i = all.indexOf(doc.activeElement), to = { ArrowDown: i + 1, ArrowUp: i < 0 ? all.length - 1 : i - 1 + all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) all[to % all.length].focus(); else if (e.key === 'Escape' || e.key === 'Tab') close(); else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) all[i].click(); else if (/^(Control|Shift|Alt|Meta)$/.test(e.key)) return; else return close();   // any other key is a key of the page's again
    e.preventDefault(); e.stopPropagation(); };
  shut = close; layer.append(box); const W = layer.clientWidth, H = layer.clientHeight; box.style.left = `${Math.max(4, Math.min(x, W - box.offsetWidth - 4))}px`; box.style.top = `${Math.max(4, Math.min(y, H - box.offsetHeight - 4))}px`;
  doc.addEventListener('pointerdown', beside, true); doc.addEventListener('keydown', key, true); box.tabIndex = -1; box.focus({ preventScroll: true }); return close;
}
const closeMenu = () => { if (shut) shut(); };
module.exports = { openMenu, closeMenu };
