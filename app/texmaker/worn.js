// worn.js: which texture the open track wears, in the Track Builder. No DOM: node --test app/test/texmaker-worn.test.js
//
//   const worn = createWorn({ store, wear(name, bytes), plain(), say(text) })      store: files.js createStore
//   worn.follow({ name, history })   at every change of the builder's state: the open track's name (null until it is saved) and its history
//   worn.choose(name | null)         the person's own choice: a texture, or another surface
//   worn.name                        the texture worn now
//
// It is written down by the track's name (src-tauri/src/textures.rs), not in the track, so a track's file stays one every older builder opens. SAVED UNDER A NAME and
// OPENED look the same but for one thing: a save keeps the very history object that was there (coreshell.js save), and an open brings another.
'use strict';

const words = (e) => (e && e.message ? e.message : String(e));

function createWorn({ store, wear, plain, say }) {
  let now = null, last = { name: null, history: null }, turn = 0, writing = Promise.resolve();
  const bare = () => { if (now !== null) { now = null; plain(); } };
  // one after another, so that the last thing written is the last thing chosen
  const write = (track, name) => { writing = writing.then(() => store.putOn(track, name)).catch((e) => say(`Which texture "${track}" wears could not be kept: ${words(e)}`)); return writing; };
  async function put(name, mine) {
    let bytes; try { bytes = await store.read(name); } catch (e) { if (mine === turn) { bare(); say(`This track wears the texture "${name}", which could not be opened: ${words(e)}`); } return false; }
    if (mine !== turn) return false;
    try { wear(name, bytes); } catch (e) { bare(); say(`The texture "${name}" cannot be laid on a road: ${words(e)}`); return false; }
    now = name; return true;
  }
  return {
    get name() { return now; },
    async follow({ name, history }) {
      const was = last; last = { name, history }; if (name === was.name) return;
      if (name === null) { turn++; bare(); return; }
      if (history === was.history) {   // saved: what is seen now is what this name wears
        let on; try { on = await store.onTracks(); } catch (e) { say(words(e)); return; } if ((on[name] || null) !== now) await write(name, now); return;
      }
      const mine = ++turn; let on; try { on = await store.onTracks(); } catch (e) { if (mine === turn) { bare(); say(words(e)); } return; }
      if (mine !== turn) return; if (on[name]) await put(on[name], mine); else bare();
    },
    async choose(name) {
      const mine = ++turn; if (name === null) now = null; else if (!(await put(name, mine))) return false;
      if (last.name !== null) await write(last.name, name); return true;
    },
  };
}

module.exports = { createWorn };
