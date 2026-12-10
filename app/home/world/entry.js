// app/home/world/entry.js: the world's entry for the hub page (L319 A), to C's contract (page.js startWorld, handback/p-l319-intro-C_2026-12-09.md):
//   window.T180World.create(slot, { invoke, home, store }) -> { ready, dispose, show(on) }
// A CLASSIC script, loaded before page.js, because page.js calls create() while it loads and a module script would run only after it. create() puts the
// <t180-world> element in the slot at once (hidden by home.css while the slot is the placeholder) and loads the world itself (world.js, an ES module:
// three.js is one) with import(). `ready` resolves at the world's first frame with the chosen car and its neighbours, and rejects when the world cannot
// start (no WebGPU or WebGL 2, no AC folder, no car): the page then disposes it and keeps the placeholder. `store` is not used.
// show(on) (L322): the page's word on whether the world shows (false while a mode covers it); kept here until world.js has loaded, then handed to it.
(function () {
  const self = document.currentScript && document.currentScript.src;   // read while this script runs: it is null afterwards
  function create(slot, { invoke, home } = {}) {
    if (!slot || typeof slot.append !== 'function') throw new Error('T180World.create: needs the world slot');
    if (!home || typeof invoke !== 'function') throw new Error('T180World.create: needs { invoke, home }');
    const el = document.createElement('t180-world');
    slot.append(el);
    let gone = false, shown = true;
    const ready = import(new URL('./world.js', self || location.href).href).then(() => {
      if (gone) throw new Error('the world was disposed before it loaded');
      if (typeof el.show === 'function') el.show(shown);
      return el.connect({ home, invoke });
    });
    return { ready, dispose() { gone = true; if (typeof el.dispose === 'function') el.dispose(); el.remove(); },
      show(on) { shown = !!on; if (typeof el.show === 'function') el.show(shown); } };
  }
  window.T180World = { create };
})();
