// app/home/builderframe.js: THE TRACK BUILDER OPENED INSIDE THE HUB'S PAGE. Going to it by a new page threw the hub's world away with the old one, and the builder made the same world again from nothing. So the
// builder's page (app/index.html) is laid over the hub in a frame of its own: the hub stands behind it, paused. The builder draws a small map of its own (preview/smallview.js) and takes nothing from it. No window and no step in the history is added.
//
//   const B = T180Home.createBuilderFrame({ doc, src, onOpen, onClose })
//     B.open(at)   lays the builder over the hub, on the page `at` where one is given, else on src; nothing while it is open already
//     B.close()    takes it away again
//     B.isOpen()
//     B.asks       { ask, save, cleanup } the builder's own close question (app/index.html), or null: the window has one close handler, the hub's, and it asks through this while the builder is open
// What the builder finds from inside: window.parent.T180BuilderFrame = { asks(o), leave() }
(function () {
'use strict';
function createBuilderFrame({ doc, src, onOpen = () => {}, onClose = () => {} }) {
  const win = doc.defaultView; let frame = null, asked = null;
  const close = () => { if (!frame) return; frame.remove(); frame = null; asked = null; delete win.T180BuilderFrame; doc.body.removeAttribute('data-builder'); onClose(); };
  const open = (at = src) => {
    if (frame) return; win.T180BuilderFrame = { asks: (o) => { asked = o; }, leave: close };
    frame = doc.createElement('iframe'); frame.id = 'builder-frame'; frame.title = 'Track Builder'; frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:1000;background:#0a0c10';
    frame.src = at; doc.body.dataset.builder = 'true'; onOpen(); doc.body.append(frame); frame.addEventListener('load', () => { if (frame) frame.contentWindow.focus(); });
  };
  return { open, close, isOpen: () => !!frame, get asks() { return frame ? asked : null; } };
}
const api = { createBuilderFrame };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Home = Object.assign(window.T180Home || {}, api);
})();
