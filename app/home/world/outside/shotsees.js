// app/home/world/outside/shotsees.js: WHAT AN IDLE SHOT NEVER SEES IS NOT DRAWN WHILE IT RUNS. An idle shot's way is known before it begins, so for each one it was looked up ahead of time, by the card's own
// answer, which pieces put not one sample on the screen from its first frame to its last (tools/shot-sees.cjs). While the camera is on that very way, these are in no layer. No DOM and no GPU.
//
//   createShotSees({ at, camera, root, table, room, first }) -> { find(breathe), before(), after(), on(yes), state(), dispose() }
//     at(x, z)        the land's height; root: all that may be put away; table(): the table, as tools/shot-sees.cjs wrote it (shotsees.json)
//     room()          roomOf(the hub's measures): how large the hub is, which goes by the number of cars. In a hub of another size only what the land and the places hide is left out
//     first()         called before anything is put away: whoever else puts pieces away (behind.js) brings its own back, so that a piece is in one hand at a time
//     find(breathe)   once every place stands: finds the table's pieces in this world, awaiting breathe() after every WORK ms
//     more(breathe, group)   the same for a place that came in since: its pieces join the shots' lists
//     before()        as the hub's camera is about to draw -> true while a shot's list is in use (behind.js lets its own be meanwhile); after() as any other camera is: all is back
//   packed({ mark, room, wide, shots }), opened(table, mark), onWay(shot, eye)      the table's form, for the tool and the tests
//
// WHEN IT IS LET BE, and everything is drawn as ever: the land is another than the table was made on; a shot was changed, or goes by the sun, so its eye is not the table's; the camera is not on the
// shot's way, looking along it (it eases in from the hub, it glides back, it flies, someone took it); the picture is wider than the one it was measured in; a piece has moved or changed.
// Only what stands still and is solid hid anything when it was measured. A shadow and a reflection are drawn by cameras of their own, for which all is there.
import { markOf, wordOf } from './seen.js';
import { heldEye } from '../choosing.js';

export const NEAR = 0.3, TURN = Math.cos(1.5 * Math.PI / 180), SAME = 0.05;   // m from the way, and how far the look may be off it, for the camera to be on it; m between two eyes that are one
const WORK = 1, LOOKS = 128, LAYER = 1;   // ms; pieces a frame looked at for having changed; the layer the hub's camera looks at, as a mask

export const roomOf = ({ rr, edge, openR, bays }) => [rr, edge, openR, bays.length].join(' ');
export function packed({ mark, room, wide, shots }) {   // shots: { name: { mid: [x, y, z], way: [[x, y, z, dx, dy, dz], ..], fov, never: [words], less: [words] } }       less: hidden without the hub's help
  const words = [...new Set(Object.values(shots).flatMap((s) => [...s.never, ...s.less]))].sort(), at = new Map(words.map((w, i) => [w, i])), round = (l) => l.map((v) => +v.toFixed(4));
  const of = (l) => [...new Set(l)].map((w) => at.get(w)).sort((a, b) => a - b);
  return { mark, room, wide, words, shots: Object.fromEntries(Object.entries(shots).map(([n, s]) => [n, { mid: round(s.mid), fov: +s.fov.toFixed(4), way: s.way.map(round), never: of(s.never), less: of(s.less) }])) };
}
export const opened = (table, mark) => (table && table.mark === mark && Array.isArray(table.words) && table.shots && table.wide > 0 ? table : null);

// is an eye (x, y, z, and the way it looks) on the shot's way? The way is measured in short straight pieces
export function onWay({ way }, x, y, z, dx, dy, dz) {
  for (let i = 0; i < way.length - 1; i++) { const p = way[i], q = way[i + 1], ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], l = ax * ax + ay * ay + az * az, u = l > 0 ? Math.min(1, Math.max(0, ((x - p[0]) * ax + (y - p[1]) * ay + (z - p[2]) * az) / l)) : 0;
    if (Math.hypot(x - p[0] - u * ax, y - p[1] - u * ay, z - p[2] - u * az) > NEAR) continue;
    const ex = p[3] + u * (q[3] - p[3]), ey = p[4] + u * (q[4] - p[4]), ez = p[5] + u * (q[5] - p[5]); if ((ex * dx + ey * dy + ez * dz) / Math.hypot(ex, ey, ez) > TURN) return true; }
  return false;
}

const wears = (o) => (o.userData.lies ? {} : { shape: o.geometry, copies: o.instanceMatrix ? o.instanceMatrix.version : 0, many: o.isInstancedMesh ? o.count : 0 });
export function createShotSees({ at, camera, root, table, room, first = () => {}, eye = heldEye, say = (t) => console.error(t) }) {
  let shots = null, live = true, gone = false, cur = null, held = null, away = null, next = 0, of = null; const known = new WeakSet(), last = [NaN, NaN, NaN];
  const find = async (breathe) => { let t0 = performance.now(); const rest = async () => { if (performance.now() - t0 < WORK) return; await breathe(); t0 = performance.now(); };
    try { const told = await table(); if (gone || !told) return; const it = markOf(at); let s; while (!(s = it.next()).done) { await rest(); if (gone) return; } const T = opened(told, s.value); if (!T) return;
      const words = new Map(T.words.map((w) => [w, []])), all = []; root.updateWorldMatrix(true, true); root.traverse((o) => { if (o.isMesh || o.isLine) { all.push(o); known.add(o); } });
      for (const o of all) { const l = words.get(wordOf(o)); if (l) l.push(piece(o)); await rest(); if (gone) return; }
      const pieces = T.words.map((w) => words.get(w)), same = room() === T.room; shots = Object.entries(T.shots).map(([name, s]) => ({ name, mid: s.mid, way: s.way, tall: Math.tan(s.fov * Math.PI / 360) * 1.0001, wide: Math.tan(s.fov * Math.PI / 360) * T.wide * 1.0001, list: (same ? s.never : s.less).flatMap((i) => pieces[i]) }));
      of = new Map(T.words.map((w) => [w, []])); for (const s of shots) for (const i of same ? T.shots[s.name].never : T.shots[s.name].less) of.get(T.words[i]).push(s);   // (by the shots' own lists: every word looked for in every list was 15 ms in one go)
    } catch (e) { say(`the idle shots draw all there is: ${e.message}`); } };
  const piece = (o) => ({ o, off: false, was: { at: Float32Array.from(o.matrixWorld.elements), ...wears(o) } });
  const more = async (breathe, group) => { if (!of) return; const all = []; group.traverse((o) => { if ((o.isMesh || o.isLine) && !known.has(o)) { all.push(o); known.add(o); } }); let t0 = performance.now();
    for (const o of all) { const l = of.get(wordOf(o)); if (l) for (const s of l) s.list.push(piece(o)); if (performance.now() - t0 >= WORK) { await breathe(); t0 = performance.now(); if (gone) return; } } };
  const stands = ({ o, was }) => { const e = o.matrixWorld.elements, now = wears(o); for (let i = 0; i < 16; i++) if (Math.abs(e[i] - was.at[i]) > 1e-3 * Math.max(1, Math.abs(was.at[i]))) return false; return now.shape === was.shape && now.copies === was.copies && now.many === was.many; };
  // (what was in no such layer to begin with is not put in one)
  const put = (l, off) => { if (l.off === off || (off && !(l.o.layers.mask & LAYER))) return; l.off = off; if (off) l.o.layers.mask &= ~LAYER; else l.o.layers.mask |= LAYER; };
  const after = () => { if (!away) return; for (const l of away) put(l, false); away = null; };
  // the shot whose still eye this is: asked once a shot
  const which = (by) => { const p = by.position; if (held === by && p.x === last[0] && p.y === last[1] && p.z === last[2]) return cur; held = by; last[0] = p.x; last[1] = p.y; last[2] = p.z; cur = shots.find((s) => Math.hypot(s.mid[0] - p.x, s.mid[1] - p.y, s.mid[2] - p.z) < SAME) || null; if (cur) cur.list = cur.list.filter(stands); return cur; };
  const before = () => { const by = live && shots && eye(), was = cur, s = by ? which(by) : null; if (s !== was) after(); if (!s) { after(); held = cur = null; return false; }
    const e = camera.matrixWorld.elements, tall = Math.tan(camera.fov * Math.PI / 360); if (tall > s.tall || tall * camera.aspect > s.wide || !onWay(s, e[12], e[13], e[14], -e[8], -e[9], -e[10])) { after(); return false; }
    for (let k = Math.min(LOOKS, s.list.length); k > 0; k--) { next = (next + 1) % s.list.length; const l = s.list[next]; if (stands(l)) continue; put(l, false); s.list.splice(next, 1); if (!s.list.length) break; }
    if (!away) { first(); away = s.list; for (const l of away) put(l, true); } return true; };
  return { find, more, before, after, on: (yes) => { live = !!yes; if (!live) after(); }, state: () => ({ ready: !!shots, shots: shots ? Object.fromEntries(shots.map((s) => [s.name, s.list.length])) : {}, now: away ? cur.name : null, away: away ? away.length : 0 }), dispose: () => { gone = true; after(); shots = null; } };
}
