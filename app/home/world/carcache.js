// app/home/world/carcache.js: THE WORLD's PRELOAD CACHE (L319 A). Each car (its kn5: geometry, materials, the textures it holds) and each skin (the
// skin folder's own textures) is read once through `read` and kept for the session, so a car shown again, or a skin worn again, costs nothing.
// node --test app/test/world-cache.test.js
//
// IN MEMORY ONLY: nothing is written anywhere. The cars are the player's own files, read in place from their AC folder each session; a copy on disk
// would be a second store of another author's work, and is not made.
// What it keeps is tied to the AC folder it was read from: setRoot(another folder) drops everything (each value once through onDrop, which frees its
// GPU data), and a read still in flight at that moment reaches its asker but is dropped, never kept. A failed read is not kept: everyone waiting
// gets the error, and the next ask reads again. keep(ids) drops the cars no longer listed (a rescan), with their skins.
//
//   const cache = createCarCache({ read(kind, car, skin) -> Promise, root, onDrop(value) })    kind 'model' | 'skin'
//   cache.model(car) / cache.skin(car, skin) -> Promise of the value     cache.setRoot(root)   cache.keep(carIds)   cache.stats()
(function () {
'use strict';

function createCarCache({ read, root = null, onDrop = null } = {}) {
  if (typeof read !== 'function') throw new Error('WORLD_CACHE: needs read(kind, car, skin)');
  const kept = new Map(), flying = new Map();   // key -> value; key -> Promise
  let gen = 0, reads = 0, failed = 0, at = root;
  const drop = (v) => { if (onDrop) try { onDrop(v); } catch (e) { console.error(`WORLD_CACHE: onDrop failed: ${e && e.message}`); } };
  const id = (x, what) => { if (typeof x !== 'string' || !x) throw new Error(`WORLD_CACHE: a ${what} id is a non-empty string (got ${JSON.stringify(x)})`); return x; };
  function get(kind, car, skin) {
    const key = kind === 'model' ? `m\u0000${car}` : `s\u0000${car}\u0000${skin}`;
    if (kept.has(key)) return Promise.resolve(kept.get(key));
    if (flying.has(key)) return flying.get(key);
    const mine = gen; reads++;
    let r; try { r = Promise.resolve(read(kind, car, skin)); } catch (e) { r = Promise.reject(e); }   // a read that throws at once fails like one that rejects
    const p = r.then((v) => {
      if (flying.get(key) === p) flying.delete(key);
      if (mine === gen) kept.set(key, v); else drop(v);   // read under a folder since left: given to its asker, never kept
      return v;
    }, (e) => { if (flying.get(key) === p) flying.delete(key); failed++; throw e; });
    flying.set(key, p);
    return p;
  }
  function dropWhere(test) { for (const [k, v] of [...kept]) if (test(k)) { kept.delete(k); drop(v); } }
  return {
    model: (car) => get('model', id(car, 'car')),
    skin: (car, skin) => get('skin', id(car, 'car'), id(skin, 'skin')),
    setRoot(next) { if (next === at) return; at = next; gen++; flying.clear(); dropWhere(() => true); },
    keep(ids) { const on = new Set(ids); dropWhere((k) => !on.has(k.split('\u0000')[1])); },
    stats: () => ({ kept: kept.size, inFlight: flying.size, reads, failed }),
  };
}

const api = { createCarCache };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180WorldCache = api;
})();
