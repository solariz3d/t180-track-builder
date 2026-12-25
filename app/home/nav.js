// app/home/nav.js: ONE WINDOW, two pages (L315 addendum 2, his 02:56: the builder "exists within the window, and you can go back into the hub from it all
// within one program"). The app's one window, `main` (src-tauri/tauri.conf.json), opens on the hub (app/home/index.html); Build navigates that same window
// to the builder (app/index.html), and the builder's HUB slab (app/menubar/menubar.js) navigates it back. No DOM. node --test app/test/home-windows.test.js
//
// LEAVING THE BUILDER ASKS FIRST, EXACTLY AS ITS X DOES. makeLeave runs the builder's own close handler (app/closer.js makeCloseHandler) with the
// builder's own question, save and cleanup (app/index.html closeAsk, closeSave, closeCleanup), on a stand-in window whose destroy() is the navigation.
// So: no unsaved work, or Don't save, goes (Don't save keeps the autosave for recovery, as the X does); Save goes once saved, and stays when the save did
// not happen (no name yet); Cancel stays put; a prompt that fails goes, as the X's does. One question at a time: a second press while it is open is ignored.
//
//   toBuilder(loc)                  the hub's Build: loc.replace(BUILDER_FROM_HUB)
//   toDesert(loc)                   the hub's Build in the desert: the same page, whose new tracks lie in the hub's world (loc.replace(DESERT_FROM_HUB))
//
// NO PAGE BEHIND EITHER ONE (L361): both ways REPLACE the window's page, never add one (here, and the builder's HUB slab, app/index.html), so the
// window's history only ever holds the page on screen. A history step back (Alt+Left and the mouse's back button in WebView2, history.back())
// then has nowhere to go: the builder is left only by ‹ HUB and the X, which ask first. A step back that left it asked nothing and skipped the
// autosave's flush. node --test app/test/leave-history-page.test.js
//   makeLeave(closer, { go, ask, save, cleanup, log }) -> async leave()     the builder's HUB slab
(function () {
'use strict';

const BUILDER_FROM_HUB = '../index.html';   // app/home/index.html -> app/index.html
const DESERT_FROM_HUB = '../index.html?world=1';   // the same page, asked for the world under its new tracks
const HUB_FROM_BUILDER = 'home/index.html';  // app/index.html -> app/home/index.html

function toBuilder(loc) {
  if (!loc || typeof loc.replace !== 'function') throw new Error('NAV_LOCATION: toBuilder needs the window\'s location');
  loc.replace(BUILDER_FROM_HUB);
}
function toDesert(loc) {
  if (!loc || typeof loc.replace !== 'function') throw new Error('NAV_LOCATION: toDesert needs the window\'s location');
  loc.replace(DESERT_FROM_HUB);
}

function makeLeave(closer, { go, ask = () => null, save = () => true, cleanup = () => null, log } = {}) {
  if (!closer || typeof closer.makeCloseHandler !== 'function') throw new Error('NAV_CLOSER: makeLeave needs app/closer.js');
  if (typeof go !== 'function') throw new Error('NAV_GO: makeLeave needs go(), the navigation');
  let went = false;
  const handler = closer.makeCloseHandler({ destroy: async () => { went = true; await go(); } }, { ask, save, cleanup, ...(log ? { log } : {}) });
  return async () => { went = false; await handler(); return went; };
}

const api = { toBuilder, toDesert, makeLeave, BUILDER_FROM_HUB, DESERT_FROM_HUB, HUB_FROM_BUILDER };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Home = Object.assign(window.T180Home || {}, api);
})();
