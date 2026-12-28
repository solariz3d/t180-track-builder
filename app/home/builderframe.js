// app/home/builderframe.js: THE TRACK BUILDER OPENED INSIDE THE HUB'S PAGE. Going to it by a new page threw the hub's world away with the old one, and the builder made the same world again from nothing. So the
// builder's page (app/index.html) is laid over the hub in a frame of its own: the hub stands behind it, paused, and lends its world to the road's canvas (world/lend.js). No window and no step in the history is added.
//
//   const B = T180Home.createBuilderFrame({ doc, src, world, spoilt, onOpen, onClose })
//     B.open(at)   lays the builder over the hub, on the page `at` where one is given, else on src; nothing while it is open already
//     B.close()    takes it away again
//     B.isOpen()
//     B.asks       { ask, save, cleanup } the builder's own close question (app/index.html), or null: the window has one close handler, the hub's, and it asks through this while the builder is open
//   spoilt()   the hub's world is of no more use while the builder is open (its device was lost, or it has none to lend and the builder makes its own): the page lets it go and makes it anew at the close
//   world() -> the hub's <t180-world> element, or null
// What the builder finds from inside: window.parent.T180BuilderFrame = { asks(o), leave(), world(), spoilt() }     world(): a promise of W.lend, once the hub's world has drawn its first frame; it rejects where there is none to lend
(function () {
'use strict';
function createBuilderFrame({ doc, src, world, spoilt = () => {}, onOpen = () => {}, onClose = () => {} }) {
  const win = doc.defaultView; let frame = null, asked = null, held = null;
  // a page that is taken away runs nothing more, so what it had on loan is given back here
  const close = () => { if (!frame) return; const h = held; held = null; if (h) h.back(); frame.remove(); frame = null; asked = null; delete win.T180BuilderFrame; doc.body.removeAttribute('data-builder'); onClose(); };
  const lend = async () => { const el = world(); if (!el || !el.W) throw new Error('the hub shows no world'); const mine = frame; await el.ready; if (typeof el.W.lend !== 'function') throw new Error('this hub has no desert to lend');
    return (o) => { if (!frame || frame !== mine) throw new Error('the builder was closed'); return (held = el.W.lend(o)); }; };
  const open = (at = src) => {
    if (frame) return; win.T180BuilderFrame = { asks: (o) => { asked = o; }, leave: close, world: lend, spoilt };
    frame = doc.createElement('iframe'); frame.id = 'builder-frame'; frame.title = 'Track Builder'; frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1000;background:#0a0c10';
    frame.src = at; doc.body.dataset.builder = 'true'; onOpen(); doc.body.append(frame); frame.addEventListener('load', () => { if (frame) frame.contentWindow.focus(); });
  };
  return { open, close, isOpen: () => !!frame, get asks() { return frame ? asked : null; } };
}
const api = { createBuilderFrame };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Home = Object.assign(window.T180Home || {}, api);
})();
