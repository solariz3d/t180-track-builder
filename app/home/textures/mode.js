// app/home/textures/mode.js: the hub's TEXTURES mode: the texture maker (app/texmaker/index.js) inside the hub's one window. Every tool is a mode in the hub, entered from the
// hub and left by a HUB control, and leaving asks the same save | discard | cancel as the builder.
//
// ENTERED from the hub's Textures tab (page.js OPENS, as Build is): the hub's tabs and the Drive panels rise away, the ‹ HUB slab and the maker's tools come in, and the mode covers
// the stage; the world stays where it is, so going back is instant. The maker is CommonJS, loaded in the webview by app/lib/cjs.js as the builder loads it.
// LEFT by ‹ HUB, through nav.js makeLeave over the REAL app/closer.js, the builder's HUB slab's own path: nothing unsaved goes; unsaved work asks
// "Save before leaving?" (app/askdialog.js), where Save goes once saved and stays when the save did not happen, Don't save goes, and Cancel stays.
// The window's X asks the same while the mode holds unsaved work ("Save before closing?", page.js's close handler).
//
// WHAT IT OPENS ON: the texture saved or opened last; else the one text kept from before textures were files, made a file now (app/texmaker/files.js keepOld: the text itself is
// not touched); else a new asphalt in its layers. A texture that cannot be read is said, and nothing is written over it.
//
//   mountTexturesMode({ doc, layer, slab, setMode, loadCjs, nav, closer, store, bar, invoke }) -> { enter(), leave(), isOpen(), closeAsk(), save(), dirty(), keep() }
//     store: the page's storage (what was open last, how it was looked at)     invoke: the app's commands (src-tauri/src/textures.rs)     bar: the hub's top bar
(function () {
'use strict';

const LAST_KEY = 't180.hub.textures.last', TRACK_KEY = 't180.lastTrack', OUT = 220;   // OUT: how long the tools take to go (ms), as the Paint mode's numbers say
const ASK_BUTTONS = [{ label: "Don't save", value: 'discard', kind: 'quiet' }, { label: 'Cancel', value: 'cancel' }, { label: 'Save', value: 'save', kind: 'main', default: true }];

/** Bytes as a zlib stream, by the webview's own packer. */
async function packWith(win, bytes) {
  const s = new win.Blob([bytes]).stream().pipeThrough(new win.CompressionStream('deflate')); return new Uint8Array(await new win.Response(s).arrayBuffer());
}

function mountTexturesMode({ doc, layer, slab, setMode, loadCjs, nav, closer, store = null, bar = null, invoke, pack = null, log = (m) => { try { console.error(m); } catch (e) { /* nowhere */ } } }) {
  if (!doc || !layer || !slab) throw new Error('TEXTURES_MOUNT: the mode needs its document, its layer and its HUB slab');
  if (typeof loadCjs !== 'function') throw new Error('TEXTURES_MOUNT: the mode needs app/lib/cjs.js loadCjs to load the maker');
  if (!nav || typeof nav.makeLeave !== 'function') throw new Error('TEXTURES_MOUNT: the mode needs app/home/nav.js makeLeave');
  if (typeof invoke !== 'function') throw new Error('TEXTURES_MOUNT: the mode needs the app\'s commands to keep its files');
  const win = doc.defaultView, packs = pack || ((b) => packWith(win, b));
  let open = false, maker = null, session = null, entering = null;
  const host = doc.createElement('div'); host.className = 'tx-host';
  const note = doc.createElement('p'); note.className = 'tx-note'; note.setAttribute('role', 'status');
  layer.replaceChildren(note, host);
  const say = (t) => { note.textContent = t || ''; note.hidden = !t; }, words = (e) => (e && e.message ? e.message : String(e));
  const read = (k) => { try { return store ? store.getItem(k) : null; } catch (e) { return null; } };
  say('');

  /** What the mode opens on; what went wrong on the way is said, and the next in line is tried. */
  async function begin(M, files) {
    const wrong = []; let last = read(LAST_KEY), old = null;
    try { old = await M.keepOld({ store: files, storage: store, pack: packs }); if (old && old.problem) wrong.push(old.problem); if (old && old.name) last = old.name; } catch (e) { wrong.push(`The texture kept from before could not be made a file: ${words(e)}. It stays as it is.`); }
    if (last) try { await session.open(last); } catch (e) { wrong.push(`"${last}" could not be opened: ${words(e)}`); }
    if (!session.ed) { let names = []; try { names = (await files.list()).map((t) => t.name); } catch (e) { wrong.push(`Your textures could not be listed: ${words(e)}`); } session.fresh(M.freeName('Asphalt', names), 'asphalt'); }
    return wrong.join(' ');
  }
  async function enter() {
    if (open) return entering;
    open = true; setMode('textures'); layer.hidden = false; slab.hidden = false; layer.className = '';
    entering = (async () => {
      try {
        const M = await loadCjs('app/texmaker/index.js'), files = M.createStore(invoke);
        session = M.createSession({ store: files, pack: packs, onChange: () => { if (maker) maker.changed(); } });
        const wrong = await begin(M, files);
        maker = M.mount(host, { bar: bar || layer, session, store: files, remember: store, lastTrack: () => read(TRACK_KEY), log, ask: async (q) => (await loadCjs('app/askdialog.js')).askChoice(doc, q) });
        say(wrong);
      } catch (e) {
        say(`The texture maker did not open: ${words(e)}`); log(`textures: the maker did not open: ${e && e.stack ? e.stack : e}`);
      }
    })();
    return entering;
  }
  async function exit() {
    const still = !win || typeof win.matchMedia !== 'function' || win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMode(null); if (maker && maker.leaving) maker.leaving(); if (!still) { layer.className = 'out'; await new Promise((r) => { win.setTimeout(r, OUT); }); }
    try { if (maker) maker.unmount(); } catch (e) { log(`textures: unmount failed: ${words(e)}`); }
    maker = null; if (session) session.close(); session = null; open = false; say(''); layer.hidden = true; slab.hidden = true; layer.className = '';
  }
  const dirty = () => !!session && session.dirty();
  const ask = async (title, message) => {
    if (!dirty()) return null;
    const { askChoice } = await loadCjs('app/askdialog.js');
    return askChoice(doc, { title, message, cancelValue: 'cancel', buttons: ASK_BUTTONS });
  };
  const save = async () => (maker ? maker.save() : true);
  const leave = nav.makeLeave(closer, { go: exit, save, log, ask: () => ask('Save before leaving?', 'This texture has changes that are not saved. Going back to the T-180 HUB leaves Textures.') });
  slab.addEventListener('click', async () => {
    if (slab.disabled) return;
    slab.disabled = true;
    try { await entering; await leave(); } catch (e) { log(`textures: the way back to the hub failed: ${words(e)}`); } finally { slab.disabled = false; }
  });
  return {
    enter, leave, isOpen: () => open, dirty, get maker() { return maker; }, get session() { return session; },
    /** the window's X: asked only while the mode holds unsaved work; null otherwise, so the X closes as before */
    closeAsk: () => (open ? ask('Save before closing?', 'This texture has changes that are not saved.') : null),
    save: () => (open ? save() : true),
    /** The program has to begin itself again: what is not saved is kept as a texture of its own, and the mode opens on it the next time. -> its name, or null */
    async keep() {
      if (!open || !dirty()) return null;
      const M = await loadCjs('app/texmaker/index.js'), names = (await M.createStore(invoke).list()).map((t) => t.name); session.ed.joined();
      const n = await session.save(M.freeName(`${session.title} kept`, names)); try { if (store) store.setItem(LAST_KEY, n); } catch (e) { log(`textures: ${n} is kept, but not remembered as the last: ${words(e)}`); } return n;
    },
  };
}

const api = { mountTexturesMode, LAST_KEY, TRACK_KEY };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubTextures = api;
})();
