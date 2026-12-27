// app/home/world/entry.js: the world's entry for the hub page (L319 A), to C's contract (page.js startWorld, handback/p-l319-intro-C_2026-12-09.md):
//   window.T180World.create(slot, { invoke, home, store, world, stood }) -> { ready, dispose, show(on), away(on), stood(), world }
// An element whose graphics device is lost says 'world-lost' once; the page lets it go and builds another (lost.js), handing it the old one's stood(): where he was, on foot, in the air or round the car.
//   window.T180World.worlds   the ids of the worlds built into world.js, the Showroom ('og') first: the hub's Settings offers only these (L354)
// A CLASSIC script, loaded before page.js, because page.js calls create() while it loads and a module script would run only after it. create() puts the
// <t180-world> element in the slot at once (hidden by home.css while the slot is the placeholder) and loads the world itself (world.js, an ES module:
// three.js is one) with import(). `ready` resolves at the world's first frame with the chosen car and its neighbours, and rejects when the world cannot
// start (no WebGPU or WebGL 2, no AC folder, no car): the page then disposes it and keeps the placeholder. `store` is not used.
// show(on) (L322): the page's word on whether the world shows (false while a mode covers it); kept here until world.js has loaded, then handed to it.
// away(on): a race has the graphics card and this world is kept through it: paused, and nothing more of it is made until away(false).
// world (L354, Settings ▸ The hub ▸ World): which world to draw, handed to connect({ world }) as given; none is connect's own default, the Showroom.
// A change of world is a new create() after the old one's dispose (page.js switchWorld), never a swap inside one element.
(function () {
  const WORLDS_BUILT = Object.freeze(['og', 'reflection']);   // L365: 'og', the Showroom, draws the open car park (world.js WORLDS)   // a world's own packet adds its id here when world.js can draw it (plan_hub_themes §5)
  const self = document.currentScript && document.currentScript.src;   // read while this script runs: it is null afterwards
  function create(slot, { invoke, home, world, stood = null } = {}) {
    if (!slot || typeof slot.append !== 'function') throw new Error('T180World.create: needs the world slot');
    if (!home || typeof invoke !== 'function') throw new Error('T180World.create: needs { invoke, home }');
    if (world !== undefined && !WORLDS_BUILT.includes(world)) throw new Error(`T180World.create: no world "${world}" is built (${WORLDS_BUILT.join(', ')})`);
    const el = document.createElement('t180-world');
    slot.append(el);
    let gone = false, shown = true;
    const ready = import(new URL('./world.js', self || location.href).href).then(() => {
      if (gone) throw new Error('the world was disposed before it loaded');
      if (typeof el.show === 'function') el.show(shown);
      return el.connect({ home, invoke, world, stood });
    });
    return { ready, world: world === undefined ? WORLDS_BUILT[0] : world, dispose() { gone = true; if (typeof el.dispose === 'function') el.dispose(); el.remove(); },
      stood: () => (typeof el.stood === 'function' ? el.stood() : null),
      show(on) { shown = !!on; if (typeof el.show === 'function') el.show(shown); }, away(on) { if (typeof el.away === 'function') el.away(on); } };
  }
  window.T180World = { create, worlds: WORLDS_BUILT };
})();
