// app/lib/tapename.js: WHAT THE LOOK app/themes/tape.css IS CALLED, in the one place: the builder's menu (app/menubar/items.js) and the hub's Settings (app/home/boot.js,
// which has no modules, so the page loads this first) both read it. A new name is a change to this line; the saved setting stays 'tape'.
(function (name) { if (typeof module !== 'undefined') module.exports = name; else window.T180TapeName = name; })('Night Tape');
