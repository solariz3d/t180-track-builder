// textures.js: the road surface of an EQUATION-CORE track, and the small panel that picks it. No DOM in the controller
// (tested headless); mount() is the panel.
//
//   const ctl = createCoreTextures({ segments: () => resolved.segments, onChange: (set) => {} })
//   ctl.kind                      'asphalt' (the default) | 'solid' | 'image'
//   ctl.setKind(kind)             'asphalt': the procedural asphalt preset (src/texmaker/presets.js, our own parameters, nothing bundled);
//                                 'solid': no texture, the plain material colour as before; 'image': the picture added last
//   ctl.addImage(name, bytes)     a PNG or JPG the user has the right to use (src/texture/image.js decodes it here, so a bad file is refused by
//                                 name); it becomes the road surface
//   ctl.current()                 the texture set for the track as it is now (null for 'solid'): the ONE set the preview draws and the export
//                                 writes (src/texture/set.js), with the floor slot of every road piece wearing the look
//   ctl.refresh()                 rebuild after the track's pieces changed (a new piece is a new segment id the set must know)
//   ctl.setEdge(on)               the EDGE fit (src/texture/edge.js): once the track is CLOSED the road surface is laid out from its whole width range, the edge
//                                 bands keeping their size in metres and the centre whole repeats; before Close, or off, it is the plain tile as it was. current() rebuilds
//                                 first if the closed state or the width range changed since (the export asks current(), so a changed width is picked up there)
//   ctl.state -> { kind, image, error, budget, warnings }
//
// WHY A SET OF "WORDS". src/texture/set.js builds a set from a document's words; a core track has pieces, not words, but a set only needs an
// id and a font per piece. So each road piece id becomes a word-shaped record { id, word, font: 'flat', textures: { floor: <the look> } } and the
// existing builder does the rest: the made texture or image is converted to DDS with mips, the material is the same ksPerPixel material, and
// the export (withTextureSet) and the preview (aclook resolveLook) read the same set. Only the FLOOR slot is set: the export dresses a whole road
// cell with its floor material (withTextureSet), walls and tube roof included.
// The tiling length and width are the defaults (10 m), and a texture's coordinates run on the path's own arc length (src/texture/flow.js).
'use strict';
const T = require('../../src/texture/index.js');
const TM = require('../../src/texmaker/index.js');
const { NAME_RE, DEFAULT } = require('../../src/doc/textures.js');
const EDGE = require('../../src/texture/edge.js');
const { createWorn } = require('../texmaker/worn.js');   // a texture made in the hub, on this track
const { createStore } = require('../texmaker/store.js');
const { slotName } = require('../../src/texmaker/slotname.js');
const { menuPick } = require('./menupick.js');   // a choice drawn by the page: the road surface sits in a menu, where a native select's pop-up showed the menu behind it

const KEY = 't180.coreLook', LAST_TRACK = 't180.lastTrack';   // the track that was open last: the hub's Textures mode offers it first
const ASPHALT = TM.serialize(TM.PRESETS.asphalt);   // canonical text, so the made texture's name is the same wherever it is rebuilt

/** The ids of the road pieces of a resolved track, once each and in order. */
function roadIds(segments) { return [...new Set((segments || []).filter((g) => g && g.kind === 'road').map((g) => g.id))]; }

function createCoreTextures({ segments = () => [], closed = () => false, onChange = () => {}, kind = 'asphalt', edge = false } = {}) {
  const images = new Map();   // name -> { bytes }
  let k = kind, image = null, last = null, lastKey = null, error = null, set = null, edgeOn = !!edge;
  // the edge fit applies to a CLOSED track that has a road; the drawing is the default 10 m wide with a 1 m band at each side
  const edgeNow = () => { if (!edgeOn || !closed()) return null; const w = EDGE.widthRange(segments()); return w ? { widths: w } : null; };
  const keyOf = (e, ids) => `${k}|${image || ''}|${ids.join(',')}${e ? `|edge|${e.widths.min}|${e.widths.max}` : ''}`;
  const state = () => ({ kind: k, image, error, budget: set ? set.budget : null, warnings: set ? set.warnings : [] });
  const floor = (e) => { const f = k === 'asphalt' ? { make: ASPHALT } : k === 'image' && image ? { texture: image } : null; return f && e ? { ...f, fit: 'edge', tileWidth: 10, edgeBand: 1 } : f; };

  function build() {
    const e = edgeNow(), f = floor(e), ids = roadIds(segments());
    if (!f || !ids.length) return null;
    const key = keyOf(e, ids);
    if (key === lastKey && last) return last;
    const doc = { words: ids.map((id) => ({ id, word: 'straight', font: 'flat', textures: { floor: f } })) };
    const assets = Object.fromEntries([...images].map(([n, v]) => [n, { bytes: v.bytes }]));
    last = T.buildTextureSet(doc, assets, e ? { widths: e.widths } : undefined); lastKey = key;
    return last;
  }
  function rebuild() {
    try { set = build(); error = null; } catch (e) { if (e.name !== 'TextureError') throw e; error = e.message; set = null; last = null; lastKey = null; }
    onChange(set);
    return set;
  }
  const ctl = {
    get kind() { return k; },
    get state() { return state(); },
    current() { if (edgeOn && keyOf(edgeNow(), roadIds(segments())) !== lastKey) rebuild(); return set; },
    refresh() { return rebuild(); },
    get edge() { return edgeOn; },
    setEdge(on) { edgeOn = !!on; return rebuild(); },
    setKind(next) {
      if (!['asphalt', 'solid', 'image'].includes(next)) throw new Error(`core textures: the road surface is asphalt, solid or image, not ${JSON.stringify(next)}`);
      if (next === 'image' && !image) { error = 'add a picture first'; onChange(set); return set; }
      k = next; return rebuild();
    },
    addImage(name, bytes) {
      if (!NAME_RE.test(name || '')) { error = `a texture name is lower-case letters, digits, _ and -, starting with a letter or digit; got ${JSON.stringify(name)}`; onChange(set); return set; }
      const had = images.get(name), snap = { k, image, last, lastKey, set };
      images.set(name, { bytes }); k = 'image'; image = name; last = null; lastKey = null;
      try { set = build(); error = null; } catch (e) {
        if (e.name !== 'TextureError') throw e;
        if (had) images.set(name, had); else images.delete(name);   // refused: the road is exactly as it was, the very same set, and the reason is shown
        ({ k, image, last, lastKey, set } = snap); error = e.message;
      }
      onChange(set); return set;
    },
  };
  rebuild();
  return ctl;
}

const el = (tag, props = {}, kids = []) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const KEY_EDGE = 't180.coreLookEdge';
let remembered = (key = KEY) => { try { return localStorage.getItem(key); } catch (e) { return null; } };
let remember = (v, key = KEY) => { try { localStorage.setItem(key, v); } catch (e) { /* a private window: the choice lasts this session */ } };

/** The asphalt drawn ahead, off the page's thread: the first piece of road needs it at once, and drawn then it held the page for 0.7 s. Nothing waits for it: a page without workers, a worker that
 *  fails, or road laid before it is done, and the set makes it as it always did. -> a promise of true when it came */
function drawAhead({ WorkerCtor = typeof Worker === 'function' ? Worker : null, url = 'core/surfaceworker.js', text = ASPHALT, size = DEFAULT.size } = {}) {
  if (!WorkerCtor || T.hasMade(text, size)) return Promise.resolve(false);
  return new Promise((done) => {
    let w; const end = (ok, why) => { if (w) w.terminate(); if (why) console.warn(`the asphalt was not drawn ahead: ${why}`); done(ok); };
    try { w = new WorkerCtor(url); } catch (e) { return end(false, e && e.message); }
    w.onmessage = (e) => { const m = e.data || {}; if (!m.ok) return end(false, m.error); T.keepMade(m.text, m.size, m.made); return end(true); };
    w.onerror = (e) => end(false, e && e.message);
    w.postMessage({ text, size });
  });
}

/** The app's own side, or null outside it. */
const nativeSide = () => { const t = typeof window !== 'undefined' && window.__TAURI__ && window.__TAURI__.core; return t ? (cmd, args, o) => t.invoke(cmd, args, o) : null; };

/** The panel: mount(root, shell, { store }). `store`: the textures made in the hub (app/texmaker/store.js), by default the app's own files. Announces the set as 't180:textures' (the preview draws it, the page's Export passes it). */
function mount(root, shell, { store = nativeSide() && createStore(nativeSide()) } = {}) {
  const { nameFromFile } = require('../texture/panel.js');
  const start = remembered() === 'solid' ? 'solid' : 'asphalt';
  const head = el('div', { className: 't-head' }), CHOICES = [{ value: 'asphalt', text: 'Asphalt (made here)' }, { value: 'solid', text: 'Solid colour' }, { value: 'image', text: 'My picture' }], pick = menuPick(document, { 'aria-label': 'road surface' }, CHOICES);
  const file = el('input', { type: 'file', accept: '.png,.jpg,.jpeg,image/png,image/jpeg', title: 'a PNG or JPG you have the right to use' }), note = el('div', { className: 't-budget' });
  // the edge fit, off unless chosen (and remembered): once the track is closed the surface is laid out from its whole width range
  const edgeBox = el('input', { type: 'checkbox', checked: remembered(KEY_EDGE) === '1' }), edgeRow = el('label', { className: 't-edge', title: 'once the track is closed: the edge bands keep their size at every width, and the centre is whole repeats' }, [edgeBox, el('span', { textContent: ' edge bands fitted to the closed track' })]);
  root.append(el('div', { className: 't-add' }, [el('b', { textContent: 'road surface ' }), pick, file]), head, note, edgeRow);
  // `kind` (2026-10-14) tells the preview which surface was CHOSEN: it draws the Sigil surface until a picture is ('image'), the export always writes the set
  const announce = (set) => root.dispatchEvent(new CustomEvent('t180:textures', { bubbles: true, detail: { set, kind: ctl ? ctl.kind : start } }));
  const show = (c) => {
    const s = c.state;
    const mine = worn && worn.name;
    head.textContent = s.error ? `road surface: ${s.error}` : mine ? `road surface: your texture "${mine}"` : s.kind === 'solid' ? 'road surface: solid colour' : s.kind === 'image' ? `road surface: your picture "${s.image}"` : 'road surface: asphalt';
    head.classList.toggle('red', !!s.error);
    note.textContent = s.budget ? `texture memory ${(s.budget.bytes / 1048576).toFixed(1)} MiB (${s.budget.level})` : '';
    pick.value = mine ? MINE + mine : s.kind;
  };
  const MINE = 'mine:'; let worn = null, own = start;
  let ctl = null;   // the controller announces once while it is being made, before `ctl` is assigned
  ctl = createCoreTextures({ segments: () => (shell.getState().resolved ? shell.getState().resolved.segments : []), kind: start, edge: edgeBox.checked, closed: () => !!(shell.getState().resolved && shell.getState().resolved.closed), onChange: (set) => { announce(set); if (ctl) show(ctl); } });
  edgeBox.onchange = () => { remember(edgeBox.checked ? '1' : '0', KEY_EDGE); ctl.setEdge(edgeBox.checked); };
  // THE TEXTURES MADE IN THE HUB stand in the same list; which one a track wears is kept by its name (app/texmaker/worn.js)
  if (store) worn = createWorn({ store, plain: () => ctl.setKind(own), say: (t) => { head.textContent = t; head.classList.add('red'); },
    wear: (name, bytes) => { ctl.addImage(slotName(name), bytes); if (ctl.state.error) throw new Error(ctl.state.error); } });
  const listMine = async () => { if (!store) return; try { const all = await store.list(), v = pick.value; pick.replaceChildren([...CHOICES, ...all.map((t) => ({ value: MINE + t.name, text: `Mine: ${t.name}` }))]); pick.value = v; show(ctl); } catch (e) { note.textContent = `your textures could not be listed: ${e && e.message || e}`; } };
  pick.onchange = async () => {
    const v = pick.value; if (v.startsWith(MINE)) { await worn.choose(v.slice(MINE.length)); if (worn.name) show(ctl); return; }
    if (worn) await worn.choose(null); if (v !== 'image') { own = v; remember(v); } ctl.setKind(v);
  };
  file.onchange = async () => { const f = file.files[0]; if (!f) return; if (worn) await worn.choose(null); ctl.addImage(nameFromFile(f.name), new Uint8Array(await f.arrayBuffer())); file.value = ''; };
  // a new piece is a new segment id the set must know, so the set follows the track's pieces (not its every edit)
  // and, with the edge fit on, when the track is closed or opened (built at Close); a width changed by an edit on a closed track is picked up at export (current())
  let ids = roadIds(shell.getState().resolved && shell.getState().resolved.segments).join(','), wasClosed = !!(shell.getState().resolved && shell.getState().resolved.closed);
  shell.subscribe((st) => { const now = roadIds(st.resolved && st.resolved.segments).join(','), cl = !!(st.resolved && st.resolved.closed); if (now !== ids || (ctl.edge && cl !== wasClosed)) { ids = now; wasClosed = cl; ctl.refresh(); } wasClosed = cl; });
  announce(ctl.current()); show(ctl);
  if (start === 'asphalt') ctl.ahead = drawAhead();
  if (worn) {
    const follow = async (st) => { if (st.name) remember(st.name, LAST_TRACK); await worn.follow({ name: st.name || null, history: st.history }); if (worn.name) show(ctl); };
    let seen = shell.getState().name; shell.subscribe((st) => { if (st.name !== seen) { seen = st.name; ctl.mine = follow(st); } else void worn.follow({ name: st.name || null, history: st.history }); });
    ctl.mine = Promise.all([follow(shell.getState()), listMine()]);   // settled when the track wears what it was given
  }
  return ctl;
}

module.exports = { createCoreTextures, mount, roadIds, ASPHALT, drawAhead };
