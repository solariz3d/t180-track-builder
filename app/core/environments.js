// environments.js: WHERE A NEW TRACK IS BUILT. The list the builder opens on, and the one File, New asks again: its rows at the left, and the one that is pointed at filling the view behind them.
//
// ONE THAT IS `marked` IS OFF, and stands in the list only where this machine's own file turns it on (src-tauri/src/lib.rs environments_here). With one row left there is nothing to choose and no
// list. A track drawn in one that is off stands on plain ground, a line says so, and it keeps the word when it is saved.
//
// A NEW ENVIRONMENT IS ONE ROW in ENVIRONMENTS and one picture beside this file. `world` is the name a track keeps of it (src/core doc `world`; app/preview/index.js shows it), null for plain ground.
// A SAVED TRACK IS NEVER ASKED: it says itself where it lies. So a track that is opened, restored, pasted or begun in any other way while the list stands takes the list away, untouched.
//
//   ENVIRONMENTS                        [{ world, name, says, picture, marked? }]     picture: an address from app/index.html. The first is the one that stands behind the list at first
//   rowsHere(here)                      the rows of a machine whose file names these: here, a list of worlds
//   mount(stage, win, shell, here)  -> { choice, ask({ back }), close(), open }     choice: is there more than one row?
//       ask     puts the list over the stage. back: there is a track to go back to, so Esc and a button leave it as it was; without it one of the rows has to be picked
//       a pick  shell.newDoc('untitled', world), and the list is gone. Nothing of the open track changes before that
'use strict';

const ENVIRONMENTS = Object.freeze([
  { world: 'desert', name: 'Desert Hub', says: 'The canyon round the hub, with all its roads and places.', picture: 'core/environments/desert.jpg', marked: true },
  { world: null, name: 'Empty', says: 'Plain ground.', picture: 'core/environments/empty.jpg' },
].map(Object.freeze));
const rowsHere = (here) => ENVIRONMENTS.filter((e) => !e.marked || (Array.isArray(here) && here.includes(e.world)));

function mount(stage, win, shell, here = []) {
  const LIST = rowsHere(here);
  const doc = stage.ownerDocument, el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const present = () => shell.getState().history.present;
  let box = null, unsub = null, before = null, was = null;

  // a track from an environment that is not on here: one line, for as long as it is the open one
  const away = el('p', 'env-says env-away'); away.setAttribute('role', 'status'); away.hidden = true; stage.append(away);
  const tell = () => { const w = present().world, e = w && !shell.worldHere() && ENVIRONMENTS.find((q) => q.world === w), text = w && !shell.worldHere() ? `This track was drawn in ${e ? e.name : 'another environment'}, which this builder does not have. It stands on plain ground here.` : ''; if (away.textContent !== text) { away.textContent = text; away.hidden = !text; } };
  shell.subscribe(tell); tell();

  function close() {
    if (!box) return; box.remove(); box = null; unsub(); unsub = null; win.removeEventListener('keydown', onKey, true); before = null;
    if (was && was.isConnected && was.focus) was.focus(); was = null;
  }
  function pick(e) { close(); shell.newDoc('untitled', e.world); }
  // the builder's own keys rest while it asks (W would fly the view behind the list); what goes with Ctrl, and what is typed in the bar above, goes on
  function onKey(e) {
    const rows = [...box.querySelectorAll('.env-row')], at = rows.indexOf(doc.activeElement), inside = box.contains(e.target), step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (e.ctrlKey || e.metaKey || e.altKey || (!inside && e.target !== doc.body && e.target !== doc.documentElement)) return;
    if (e.key === 'Escape' && before.back) { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if (step) { e.preventDefault(); rows[(at + step + rows.length) % rows.length].focus(); }
    if (e.key !== 'Tab') e.stopImmediatePropagation();   // (a button's own Enter and Space are the browser's, and still press it)
  }
  function ask({ back = false } = {}) {
    if (box || LIST.length < 2) return; before = { back, doc: present() }; was = doc.activeElement;
    box = el('section', 'env'); box.setAttribute('aria-label', 'Environments'); const side = el('div', 'env-side'), rows = [];
    const show = (i) => { box.style.backgroundImage = `url("${new URL(LIST[i].picture, doc.baseURI).href}")`; rows.forEach((r, k) => r.classList.toggle('on', k === i)); };
    side.append(el('h2', '', 'Environments'));
    LIST.forEach((e, i) => { const row = el('button', 'env-row'), img = el('img'), words = el('span', 'env-words'); row.type = 'button'; img.src = e.picture; img.alt = ''; words.append(el('span', 'env-name', e.name), el('span', 'env-says', e.says)); row.append(img, words);
      row.onclick = () => pick(e); row.onfocus = () => show(i); row.onpointerenter = () => row.focus({ preventScroll: true }); rows.push(row); side.append(row); });
    side.append(el('p', 'env-says', 'A saved track opens where it was drawn.'));
    if (back) { const b = el('button', 'env-back', 'Back to your track'); b.type = 'button'; b.onclick = close; side.append(b); }
    box.append(side); show(0); stage.append(box); win.addEventListener('keydown', onKey, true);
    unsub = shell.subscribe(() => { if (box && present() !== before.doc) close(); });
    rows[0].focus({ preventScroll: true });
  }
  return { choice: LIST.length > 1, ask, close, get open() { return !!box; } };
}

module.exports = { ENVIRONMENTS, rowsHere, mount };
