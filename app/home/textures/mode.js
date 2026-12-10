// app/home/textures/mode.js: the hub's TEXTURES mode (L321, piece 17): the texture maker that already exists (src/texmaker, drawn by its panel
// app/texmaker/index.js) as a mode inside the hub's one window. His 03:03: every tool is a mode in the hub, entered from the hub and left by a HUB
// control, and leaving asks the same save | discard | cancel as the builder (briefs/t180_home_launcher.md:108-110). The Photoshop-model work is a later lap.
//
// ENTERED from the hub's Textures tab (page.js OPENS, as Build is): the hub's tabs give way to a ‹ HUB slab and the mode covers the stage; the world stays
// where it is, so going back is instant. The maker is CommonJS (src/texmaker, app/texmaker), loaded in the webview by app/lib/cjs.js as the builder loads it.
// LEFT by ‹ HUB, through nav.js makeLeave over the REAL app/closer.js, the builder's HUB slab's own path: nothing unsaved goes; unsaved work asks
// "Save before leaving?" (app/askdialog.js), where Save goes once saved and stays when the save did not happen, Don't save goes, and Cancel stays.
// The window's X asks the same while the mode holds unsaved work ("Save before closing?", page.js's close handler).
//
// WHAT "SAVED" MEANS HERE: the maker has no file of its own yet (a texture is its text, src/texmaker/text.js), so Save keeps the text in the hub's own
// storage (localStorage, KEY), and the mode opens on it next time. A store that refuses the write is a save that did not happen: the mode stays and says why.
// A kept text the maker no longer reads opens the preset instead and says so; the kept text is not touched until a Save replaces it.
//
//   createTexturesState({ store }) -> { start(), begin(text), edited(text), dirty(), save() -> { ok, message }, close() }   no DOM
//   mountTexturesMode({ doc, layer, slab, setMode, loadCjs, nav, closer, store }) -> { enter(), leave(), isOpen(), closeAsk(), save() }
(function () {
'use strict';

const KEY = 't180.hub.textures.text';   // the texture the mode keeps between visits (its canonical text)
const START = 'asphalt';                 // the preset it opens on when nothing is kept (app/texmaker/index.js's own default)
const ASK_BUTTONS = [{ label: "Don't save", value: 'discard', kind: 'quiet' }, { label: 'Cancel', value: 'cancel' }, { label: 'Save', value: 'save', kind: 'main', default: true }];

/** The mode's state, with no DOM: what it opens on, whether the texture has changes that are not saved, and what Save writes. */
function createTexturesState({ store = null } = {}) {
  let base = null, current = null;
  const read = () => { try { return store ? store.getItem(KEY) : null; } catch (e) { return null; } };
  return {
    /** what the mode opens on: the kept text, else the preset's name */
    start() { const t = read(); return typeof t === 'string' && t.trim() ? t : START; },
    /** the texture as it opened (the editor's canonical text): what "unsaved" is measured against */
    begin(text) { base = text; current = text; },
    edited(text) { current = text; },
    dirty() { return current !== null && current !== base; },
    /** keep the current text; { ok: false, message } when the store refuses it, so the caller stays */
    save() {
      if (!store || typeof store.setItem !== 'function') return { ok: false, message: 'The texture was not saved: this window has no storage.' };
      try { store.setItem(KEY, current); } catch (e) { return { ok: false, message: `The texture was not saved: ${e && e.message ? e.message : e}` }; }
      base = current; return { ok: true, message: null };
    },
    close() { base = null; current = null; },
  };
}

function mountTexturesMode({ doc, layer, slab, setMode, loadCjs, nav, closer, store = null, log = (m) => { try { console.error(m); } catch (e) { /* nowhere */ } } }) {
  if (!doc || !layer || !slab) throw new Error('TEXTURES_MOUNT: the mode needs its document, its layer and its HUB slab');
  if (typeof loadCjs !== 'function') throw new Error('TEXTURES_MOUNT: the mode needs app/lib/cjs.js loadCjs to load the maker');
  if (!nav || typeof nav.makeLeave !== 'function') throw new Error('TEXTURES_MOUNT: the mode needs app/home/nav.js makeLeave');
  const state = createTexturesState({ store });
  let open = false, panel = null, entering = null;
  const host = doc.createElement('div'); host.className = 'tx-host';
  const note = doc.createElement('p'); note.className = 'tx-note'; note.setAttribute('role', 'status');
  layer.replaceChildren(note, host);
  const say = (t) => { note.textContent = t || ''; note.hidden = !t; };
  say('');

  async function enter() {
    if (open) return entering;
    open = true; setMode('textures'); layer.hidden = false; slab.hidden = false;
    entering = (async () => {
      try {
        const M = await loadCjs('app/texmaker/index.js');
        const onChange = (t) => state.edited(t), start = state.start();
        try { panel = M.mount(host, { start, onChange }); say(''); }
        catch (e) {
          if (start === START || !e || e.name !== 'TexmakerError') throw e;
          panel = M.mount(host, { start: START, onChange });
          say(`Your kept texture could not be read (${e.code}: ${e.message}). This is the ${START} preset; your kept text stays until you save over it.`);
        }
        state.begin(panel.editor.text());
      } catch (e) {
        say(`The texture maker did not open: ${e && e.message ? e.message : e}`); log(`textures: the maker did not open: ${e && e.stack ? e.stack : e}`);
      }
    })();
    return entering;
  }
  function exit() {
    try { if (panel) panel.unmount(); } catch (e) { log(`textures: unmount failed: ${e && e.message}`); }
    panel = null; open = false; state.close(); say('');
    layer.hidden = true; slab.hidden = true; setMode(null);
  }
  const ask = async (title, message) => {
    if (!state.dirty()) return null;
    const { askChoice } = await loadCjs('app/askdialog.js');
    return askChoice(doc, { title, message, cancelValue: 'cancel', buttons: ASK_BUTTONS });
  };
  const save = () => { const r = state.save(); if (!r.ok) say(r.message); return r.ok; };
  const leave = nav.makeLeave(closer, { go: exit, save, log, ask: () => ask('Save before leaving?', 'This texture has changes that are not saved. Going back to the T-180 HUB leaves Textures.') });
  slab.addEventListener('click', async () => {
    if (slab.disabled) return;
    slab.disabled = true;
    try { await entering; await leave(); } catch (e) { log(`textures: the way back to the hub failed: ${e && e.message ? e.message : e}`); } finally { slab.disabled = false; }
  });
  return {
    enter, leave, isOpen: () => open, state,
    /** the window's X: asked only while the mode holds unsaved work; null otherwise, so the X closes as before */
    closeAsk: () => (open ? ask('Save before closing?', 'This texture has changes that are not saved.') : null),
    save: () => (open ? save() : true),
  };
}

const api = { createTexturesState, mountTexturesMode, KEY, START };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubTextures = api;
})();
