// files.js: the textures as files, and the one being worked on. No DOM: node --test app/test/texmaker-files.test.js
//
//   createStore(invoke)                       store.js
//   createSession({ store, pack, onChange })  the texture that is open: its editor (src/layers), its file's name, what of it is not saved
//     .fresh(name, kind, size)  a new one: 'blank', or a preset of the maker taken apart into its layers
//     .open(name)  .take(bytes, name)  .save(as?, { replace })  .rename(to)  .dirty()  .ed  .name (its file's; null until it is saved)  .title
//   keepOld({ store, storage, pack })         the one text the mode kept before there were files → a file of its own, once; the text itself is never touched
'use strict';

const TM = require('../../src/texmaker/index.js');
const L = require('../../src/layers/index.js');
const K = require('../../src/texmaker/keep.js');
const { split } = require('../../src/texmaker/split.js');
const { createStore } = require('./store.js');

const OLD_KEY = 't180.hub.textures.text', DONE_KEY = 't180.hub.textures.kept';
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/;   // the app's own rule for a name (src-tauri/src/lib.rs valid_name)
const nameProblem = (n) => (NAME_RE.test(n) ? null : 'A name is 1 to 64 letters, digits, spaces, _ or -, and begins with a letter or a digit.');
/** The name itself, or with the first number after it that is free. Windows takes A and a for one name. */
function freeName(want, taken) {
  const has = new Set(taken.map((n) => n.toLowerCase())); if (!has.has(want.toLowerCase())) return want;
  for (let i = 2; ; i++) { const n = `${want.slice(0, 60)} ${i}`; if (!has.has(n.toLowerCase())) return n; }
}

function createSession({ store, pack, onChange = () => {}, onOpen = () => {} }) {
  let ed = null, name = null, title = '', saved = null;
  // what is in the file is the size and the layers; a selection is not, so making one leaves nothing to save
  const same = (a, b) => !!a && !!b && a.layers === b.layers && a.width === b.width && a.height === b.height;
  const begin = (doc, file, isSaved) => { ed = L.createEditor(doc, { onChange }); name = file; title = file || doc.name; saved = isSaved ? doc : null; onOpen(ed); return ed; };
  const api = {
    get ed() { return ed; }, get name() { return name; }, get title() { return title; },
    setTitle(t) { title = t; },
    dirty: () => !!ed && !same(ed.doc, saved),
    fresh(called, kind = 'blank', size = 1024) {
      let doc;
      if (kind === 'blank') doc = L.add(L.add(L.createDoc({ width: size, height: size, wrap: true, name: called }), { type: 'fill', name: 'Ground', colour: '#3a3a3cff' }), { type: 'pixels', name: 'Paint' });
      else { if (!Object.hasOwn(TM.PRESETS, kind)) throw new Error(`no texture to begin from called ${kind}`); doc = split(K.fromText(TM.serialize(TM.PRESETS[kind]), { size, name: called }), 'L1'); doc = L.add(doc, { type: 'pixels', name: 'Paint' }); }
      begin(doc, null, false); saved = ed.doc; return ed;   // nothing of the person's own is in it yet, so leaving it asks nothing
    },
    async open(file) { return begin(K.openFile(await store.read(file), file), file, true); },
    /** A picture or a texture from outside: open, and not saved until it is. */
    take(bytes, called) { return begin(K.openFile(bytes, called), null, false); },
    /** Save under its own name, or `as` another: the open texture is that file from then on. */
    async save(as = null, { replace = false } = {}) {
      const to = (as === null ? name || title : as).trim(), bad = nameProblem(to); if (bad) throw new Error(bad);
      const doc = ed.doc, own = name !== null && to === name;
      await store.save(to, await K.toFile(L.createDoc({ ...doc, name: to, selection: null }), pack), own || replace);
      name = title = to; saved = doc; onChange(ed.doc); return to;
    },
    async rename(to) { const bad = nameProblem(to); if (bad) throw new Error(bad); if (name !== null && to !== name) { await store.rename(name, to); name = to; } title = to; onChange(ed.doc); },
    close() { ed = null; name = null; title = ''; saved = null; },
  };
  return api;
}

const read = (s, k) => { try { return s ? s.getItem(k) : null; } catch (e) { return null; } };
/** → { name } when it was made a file now, { problem } when the text cannot be read, null when there is nothing to do. */
async function keepOld({ store, storage, pack, size = 1024 }) {
  const text = read(storage, OLD_KEY); if (typeof text !== 'string' || !text.trim() || read(storage, DONE_KEY) === text) return null;
  let doc; try { doc = K.fromText(text, { size, name: 'My texture' }); } catch (e) { if (e.name !== 'TexmakerError') throw e; return { problem: `The texture kept from before could not be read (${e.code}: ${e.message}). It stays as it is.` }; }
  const name = freeName('My texture', (await store.list()).map((t) => t.name));
  await store.save(name, await K.toFile(L.createDoc({ ...doc, name }), pack), false);
  try { storage.setItem(DONE_KEY, text); } catch (e) { /* full: it is made a file again next time, under another number */ }
  return { name };
}

module.exports = { createStore, createSession, keepOld, freeName, nameProblem, OLD_KEY, DONE_KEY };
