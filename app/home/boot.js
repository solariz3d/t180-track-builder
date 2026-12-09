// app/home/boot.js: THE HUB'S LOOK, set before the first paint (loaded in the page's head, before the body). node --test app/test/home-look.test.js
// The hub wears the hub's own look (app/themes/hub.css) unless a look is chosen by name in Settings ▸ Theme (t180.settings.theme, app/settings.js, the
// one setting the builder and the hub share: they are one page origin). A chosen look (aqua, skyline, skyline-night, glass, aurora, hub) is worn as named,
// and sigil removes the skin, as the builder's head does (app/index.html). Random (music), nothing saved or text that cannot be read: the hub's look,
// since Random picks a look for its melody and the hub plays none. Nothing here may throw before the first paint.
(function (win) {
  'use strict';
  var LOOKS = ['aqua', 'skyline', 'skyline-night', 'glass', 'aurora', 'hub'], look = 'hub';
  try {
    var saved = JSON.parse(win.localStorage.getItem('t180.settings.theme'));
    if (saved === 'sigil' || LOOKS.indexOf(saved) >= 0) look = saved;
  } catch (e) { /* unreadable or blocked: the hub's look */ }
  var root = win.document.documentElement;
  if (look === 'sigil') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', look);
  win.__t180Look = look;
})(window);
