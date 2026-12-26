// app/home/world/rest.js: THE LARGE GROUPS IN WHICH NOTHING EVER MOVES, left out of three's walk of places (still.js), with a watch on them. No DOM and no GPU.
// node --test app/test/world-rest.test.js
//
// At the hub that walk still worked out some 6,150 things a frame, of which 202 move: 4,500 of them were the land's own tiles, which come and go with the eye and never
// change their place, and 850 the farms, whose tick fills lists and switches things on and off.
//   createRest({ scene, names, say })
//     begin()    the load is whole: from the next step on the named groups are taken as they are found (a place can come in later)
//     step()     once a frame, before it is drawn: what was added to a group since is worked out, and EACH of the things in them are looked at
//     on(yes)    the switch, for a measurement: false gives every group back to the walk. state() -> { at: [names], looked }
// NO MOVER IS FORGOTTEN IN SILENCE. Each thing in a group at rest is looked at in turn: does it stand where its own numbers say? One that does not is worked out there and
// then, told of on the console, and its whole group goes back to the walk for good. All of them have been looked at in about EVERY / EACH frames, under half a second.
import { freeze, thaw, stand, watch } from './still.js';

export const AT_REST = ['desert-land', 'area-farms'], EACH = 48, LOOK = 60;   // things looked at in a frame; frames between two searches for a group that is not in yet
const NEARLY = 1e-4;

export function createRest({ scene, names = AT_REST, say = (t) => console.error(t) }) {
  const held = new Map(), moved = new Set(); let begun = false, live = true, wait = 0, list = [], next = 0, looked = 0, M = null, stale = true;
  // the named groups stand in the scene or right under one of its groups: no search goes deeper
  const find = (name) => { for (const a of scene.children) { if (a.name === name) return a; for (const b of a.children) if (b.name === name) return b; } return null; };
  const take = () => { for (const n of names) { if (held.has(n) || moved.has(n)) continue; const o = find(n); if (o) { held.set(n, freeze(o)); stale = true; } } };
  const give = (n) => { const o = held.get(n); if (o) thaw(o); held.delete(n); stale = true; };
  const listed = () => { list = []; for (const [n, o] of held) { const go = (x) => { list.push([n, x]); for (const c of x.children) go(c); }; go(o); } next = 0; stale = false; };
  const stands = (o) => { if (!o.parent) return true; if (!M) M = o.matrix.clone(); if (o.matrixAutoUpdate) M.compose(o.position, o.quaternion, o.scale); else M.copy(o.matrix); M.premultiply(o.parent.matrixWorld);
    const a = M.elements, b = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > NEARLY * Math.max(1, Math.abs(b[i]))) return false; return true; };
  const step = () => {
    if (!begun || !live) return;
    if (wait-- <= 0) { wait = LOOK; take(); }
    for (const [n, o] of [...held]) { if (!o.parent) give(n); else if (watch(o)) stale = true; }
    if (stale || next >= list.length) listed();
    for (let k = 0; k < EACH && next < list.length; k++) { const [n, o] = list[next++]; looked++; if (stands(o)) continue;
      stand(o); moved.add(n); give(n); say(`${n} was left alone as a group in which nothing moves, but ${o.name || o.type} moved: the whole group is worked out every frame again`); break; } };
  return { begin: () => { begun = true; wait = 0; }, step, on: (yes) => { live = !!yes; wait = 0; if (!live) for (const n of [...held.keys()]) give(n); }, state: () => ({ at: [...held.keys()], looked }) };
}
