// app/home/boot.js: THE HUB'S LOOK, set before the first paint (loaded in the page's head, before the body). node --test app/test/home-windows.test.js
// The hub wears the hub's own look (app/themes/hub.css) unless a look is chosen by name in Settings ▸ Theme (t180.settings.theme, app/settings.js, the
// one setting the builder and the hub share: they are one page origin; it is chosen in the builder's menu or on the hub's own Settings page). A chosen look (aqua, skyline, skyline-night, glass, aurora, hub, tape) is worn as named,
// and sigil removes the skin, as the builder's head does (app/index.html). Random (music), nothing saved or text that cannot be read: the hub's look,
// since Random picks a look for its melody and the hub plays none. Nothing here may throw before the first paint.
//   T180HubLook (settings/page.js)   NAMES [[saved name, label]], the builder's menu's own, in its order (app/menubar/items.js); saved() -> the saved name, or null;
//                                    choose(name) wears it at once and saves it -> true, or false where storage is blocked (then it lasts this session)
(function (win) {
  'use strict';
  var KEY = 't180.settings.theme', session = null;
  var NAMES = [['aqua', 'Aqua'], ['skyline', 'Skyline'], ['skyline-night', 'Skyline Night'], ['glass', 'Glass'], ['aurora', 'Aurora'], ['hub', 'Hub'], ['tape', win.T180TapeName], ['sigil', 'Sigil'], ['music', 'Random']];
  function known(v) { return NAMES.some(function (n) { return n[0] === v; }); }
  function saved() {
    if (session) return session;
    try { var v = JSON.parse(win.localStorage.getItem(KEY)); return known(v) ? v : null; } catch (e) { return null; /* unreadable or blocked: the hub's look */ }
  }
  function wear(v) {
    var look = v && v !== 'music' ? v : 'hub', root = win.document.documentElement;
    if (look === 'sigil') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', look);
    win.__t180Look = look;
  }
  function choose(v) {
    if (!known(v)) throw new Error('HUB_THEME: ' + JSON.stringify(v) + ' is not a theme');
    session = v; wear(v);
    try { win.localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch (e) { return false; }
  }
  wear(saved());
  win.T180HubLook = { NAMES: NAMES, saved: saved, choose: choose };
})(window);
