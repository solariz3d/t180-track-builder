// app/home/comeback.js: WHAT THE HUB TAKES WITH IT when the program has to begin itself again under the player's hands (page.js beginAnew): where he stood and looked, the tab, what lay over the hub, the old car he had picked, and his
// song with its place. The page that goes writes it, the program hands it on (src-tauri/src/store.rs), and the page that comes finds it as window.__T180_RETURN__ before its first script. No page here, no GPU.
// node --test app/test/comeback.test.js
//
//   write({ lostAt, tab, over, track, stood, proto, song })  -> the text to hand on
//   read(text)                                               -> the same, each part looked at, or null. A part that is not what it should be is left out, and the rest still counts
//     lostAt  ms since 1970     over  'builder' | 'textures' | 'paint' | null: what was open over the hub     track  the saved track the builder had open
//     stood   { foot: { at: { x, y, z, face } } | null, fly: { eye, target } | null }, as world.js stood() gives it     proto  { car, skin }     song  { name, s }
(function () {
'use strict';
const TABS = ['drive', 'media', 'content', 'settings'], OVER = ['builder', 'textures', 'paint'], FAR = 1e5, OLD = 5 * 60 * 1000;   // OLD: ms after which the loss it speaks of is another one
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= FAR, three = (v) => Array.isArray(v) && v.length === 3 && v.every(num), word = (v) => (typeof v === 'string' && v && v.length <= 260 ? v : null);
const standing = (v) => {
  if (!v || typeof v !== 'object') return null;
  const a = v.foot && v.foot.at, foot = a && [a.x, a.y, a.z, a.face].every(num) ? { at: { x: a.x, y: a.y, z: a.z, face: a.face } } : null, fly = v.fly && three(v.fly.eye) && three(v.fly.target) ? { eye: [...v.fly.eye], target: [...v.fly.target] } : null;
  return foot || fly ? { foot, fly } : null;
};
const looked = (v) => ({ lostAt: v.lostAt, tab: TABS.includes(v.tab) ? v.tab : 'drive', over: OVER.includes(v.over) ? v.over : null, track: word(v.track), stood: standing(v.stood),
  proto: v.proto && word(v.proto.car) ? { car: v.proto.car, skin: word(v.proto.skin) } : null, song: v.song && word(v.song.name) ? { name: v.song.name, s: num(v.song.s) && v.song.s > 0 ? v.song.s : 0 } : null });
const write = (v) => JSON.stringify(looked(v));
function read(text, now = Date.now()) {
  if (typeof text !== 'string') return null;
  let v; try { v = JSON.parse(text); } catch (e) { return null; }
  if (!v || typeof v !== 'object' || !Number.isFinite(v.lostAt) || now - v.lostAt > OLD || v.lostAt - now > OLD) return null;
  return looked(v);
}
const api = { write, read };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180Comeback = api;
})();
