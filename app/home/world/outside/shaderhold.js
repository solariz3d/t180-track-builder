// app/home/world/outside/shaderhold.js: THE DESERT'S SHADERS WAIT WHILE THE EYE MOVES, with no DOM.
//
// three writes a shader in stages and hands the frame back between them (compileAsync), but one stage of a large material is one step that nothing can cut, and each lands on top of a frame's drawing.
// With the eye at rest nobody sees such a frame; while it moves each one is a stutter, and they came one after the other. So after a stage longer than FREE, as long as the eye moves, the next heavy one waits: SHARE times what the
// last one took, and never longer than MOST, so a place still comes on a long drive. THE LIGHT ONES NEVER WAIT: three goes through a material's three parts by turns (KINDS), and only the first, the
// colour of a point, is heavy; the other two take next to nothing, and a rest before each was most of the time a place took. Once the eye rests nothing waits. What is remembered already is let through at once.
//
//   const held = holdShaders({ renderer, moving, stop, now, share, most, room })
//     moving()        does the eye move now, or something before it
//     stop()          nothing at all is begun now, light or heavy: the camera flies. Left out: never
//     share           a number, or a function that says it for the moment
//     room()          has this frame anything left (../room.js)? Asked before every shader that is not written yet, the desert's or not, and after every stage. Left out: always
//   await held.during(run)    only what is compiled while run()'s promise is open waits: a car he has asked for never does
//   held.close()              three's own way again
export const SHARE = 40, MOST = 1000, FREE = 1.5, KINDS = 3;   // times a stage's own length; ms; ms of a stage no rest follows, no more than any other piece of work puts on a frame; three's shaderStages: fragment, vertex, compute
// whether the eye rests: it has stood still for `long` ms. Not counted as moving while a car is asked for and still made ready: the camera circles the one it stands at then, and what he waits for is in the same line as all the rest
export function eyeRest({ long, now = () => performance.now() }) { let stirred = 0; return { saw(moved, asked = false) { if (moved && !asked) stirred = now(); }, still: () => now() - stirred >= long }; }
// takes what goes into the next compile out of the line [{ first, name }]: the place he waits for by itself, else those that go first (`side` at once at the most), else `most` of the rest, in their order
export function nextOf(line, { most, side = most, wanted = null }) {
  const at = wanted ? line.findIndex((q) => q.name === wanted) : -1; if (at >= 0) return line.splice(at, 1);
  const ours = line.findIndex((q) => !q.first); return line.splice(0, ours > 0 ? ours : ours < 0 ? side : most); }
export function holdShaders({ renderer, moving, stop = () => false, now = () => performance.now(), share = SHARE, most = MOST, room = () => true }) {
  const nodes = renderer._nodes; if (!nodes || typeof nodes.getForRenderAsync !== 'function') throw new Error('shaderhold: this three writes its shaders another way');
  const own = Object.hasOwn(nodes, 'getForRenderAsync'), was = nodes.getForRenderAsync; let open = 0, last = -Infinity, rest = 0;
  const known = (ro) => nodes.get(ro).nodeBuilderState !== undefined || nodes.nodeBuilderCache.has(nodes.getForRenderCacheKey(ro));
  // turn() is three's own: it puts the compile's state away, lets a frame go by and takes it up again, but only once the time a slice may take is used up. That time is none while we wait
  // (the slice may be a getter, world.js: it is put back as it was, whatever it is)
  const KEY = 'compileYieldInterval', aFrame = (turn) => { const slice = Object.getOwnPropertyDescriptor(renderer, KEY); Object.defineProperty(renderer, KEY, { value: 0, writable: true, configurable: true, enumerable: true }); try { return turn(); } finally { if (slice) Object.defineProperty(renderer, KEY, slice); else delete renderer[KEY]; } };
  const forRoom = async (turn) => { while (!room()) await aFrame(turn); }, wait = async (turn) => { while (!room() || (open && (stop() || (moving() && now() - last < rest)))) await aFrame(turn); };
  nodes.getForRenderAsync = function (ro, turn) { if (!turn || known(ro)) return was.call(nodes, ro, turn);
    if (!open) return (async () => { await forRoom(turn); return was.call(nodes, ro, async () => { await turn(); await forRoom(turn); }); })();
    let from = 0, n = 0; const stage = () => { const t = now(), cost = t - from; n++; if (cost > FREE) { last = t; rest = Math.min(most, cost * (typeof share === 'function' ? share() : share)); } };
    return (async () => { await wait(turn); from = now(); const got = await was.call(nodes, ro, async () => { stage(); await turn(); if (n % KINDS === 0) await wait(turn); else await forRoom(turn); from = now(); }); stage(); return got; })(); };
  return { during: async (run) => { open++; try { return await run(); } finally { open--; } }, close: () => { open = 0; if (own) nodes.getForRenderAsync = was; else delete nodes.getForRenderAsync; } };
}
