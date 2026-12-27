// app/home/world/still.js: STILL THINGS LEFT ALONE, with no DOM and no GPU. node --test app/test/world-still.test.js
//
// three works out every object's place again at the head of every drawing of the scene (Object3D.updateMatrixWorld, down the whole tree), and
// the hub's scene holds thousands of things that never move. freeze(o) has that walk pass o and everything under it by. What moves is never
// frozen: freezeBut(root, moves) freezes the largest groups under root that hold no mover, and leaves each mover, with all under it and all
// that holds it, to the walk.
//
// A frozen thing does not follow anything on its own, so whoever changes it says so once:
//   stand(o)     o was moved, or something that holds frozen things was: o and all under it are worked out now, and what was frozen stays so
//   a thing ADDED under a frozen group is worked out by whoever adds it (child.updateMatrixWorld(true), as the areas' loader does); it then
//   stands with the group. watch(root) is the guard for a holder whose children come and go: a child found new is worked out on the spot
//   freeze(o) / thaw(o) / frozen(o)
//   sleeps(o)    o and all under it are passed by for as long as o itself is hidden, and all of it is worked out in the first walk that finds it
//   shown: for what may move, and so is not frozen, but is seen by nobody (the near version of a place the eye is far from)
//   still.on(false) lets the walk through every frozen thing again (the measuring surface's switch: the same page with and without)
const KEY = Symbol.for('t180.still');
let live = true;
// (only what every Object3D has is leaned on: children, parent and updateMatrixWorld; three's updateWorldMatrix where it is there)
const each = (o, f) => { f(o); for (const c of o.children) each(c, f); };
const work = (o, up = true) => { if (typeof o.updateWorldMatrix === 'function') o.updateWorldMatrix(up, true); else (o[KEY] ? o[KEY].walk : o.updateMatrixWorld).call(o, true); };

export const frozen = (o) => !!o[KEY];
export function thaw(o) { if (o[KEY]) { delete o.updateMatrixWorld; delete o[KEY]; } return o; }
export function freeze(o) {
  if (o[KEY]) return o;
  each(o, (x) => { if (x !== o) thaw(x); });   // one frozen thing never holds another: the outer one covers it
  work(o);
  const walk = o.updateMatrixWorld; o[KEY] = { walk, kids: o.children.length };
  o.updateMatrixWorld = function (force) { if (!live) walk.call(this, force); };
  return o;
}
export function sleeps(o) {
  const walk = o.updateMatrixWorld; let slept = false;
  o.updateMatrixWorld = function (force) { if (live && !this.visible) { slept = true; return; } const all = force || slept; slept = false; walk.call(this, all); };
  return o;
}
export const stand = (o) => { work(o); return o; };   // (three's other walk, which no freeze stops)
// a frozen holder whose children were added to since the last look: each new one worked out now. Returns how many
export function watch(o) {
  const k = o[KEY]; if (!k || k.kids === o.children.length) return 0;
  const from = Math.min(k.kids, o.children.length); let n = 0;
  for (let i = from; i < o.children.length; i++) { work(o.children[i], false); n++; }
  k.kids = o.children.length; return n;
}
export function freezeBut(root, moves) {
  const holds = new Set(), done = [];
  each(root, (o) => { if (moves(o)) for (let p = o; p && !holds.has(p); p = p.parent) { holds.add(p); if (p === root) break; } });
  const go = (o) => { if (!holds.has(o)) { done.push(freeze(o)); return; } if (!moves(o)) for (const c of o.children) go(c); };
  go(root); return done;
}
export const still = { on: (yes) => { if (yes !== undefined) live = !!yes; return live; } };
