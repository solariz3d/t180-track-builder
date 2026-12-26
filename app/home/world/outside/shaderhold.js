// app/home/world/outside/shaderhold.js: THE DESERT'S SHADERS WAIT WHILE THE EYE MOVES, with no DOM.
//
// three writes a shader in stages and hands the frame back between them (compileAsync), but one stage of a large material is one step that nothing can cut, and each lands on top of a frame's drawing.
// With the eye at rest nobody sees such a frame; while it moves each one is a stutter, and they came one after the other. So after each stage, as long as the eye moves, the next waits: SHARE times what the
// last one took, and never longer than MOST, so a place still comes on a long drive. Once the eye rests nothing waits. What is remembered already is let through at once.
//
//   const held = holdShaders({ renderer, moving, now, share, most })
//     moving()        does the eye move now
//   await held.during(run)    only what is compiled while run()'s promise is open waits: a car he has asked for never does
//   held.close()              three's own way again
export const SHARE = 40, MOST = 1000;   // times a stage's own length; ms
export function holdShaders({ renderer, moving, now = () => performance.now(), share = SHARE, most = MOST }) {
  const nodes = renderer._nodes; if (!nodes || typeof nodes.getForRenderAsync !== 'function') throw new Error('shaderhold: this three writes its shaders another way');
  const own = Object.hasOwn(nodes, 'getForRenderAsync'), was = nodes.getForRenderAsync; let open = 0, last = -Infinity, cost = 0;
  const known = (ro) => nodes.get(ro).nodeBuilderState !== undefined || nodes.nodeBuilderCache.has(nodes.getForRenderCacheKey(ro));
  // turn() is three's own: it puts the compile's state away, lets a frame go by and takes it up again, but only once the time a slice may take is used up. That time is none while we wait
  const wait = async (turn) => { while (open && moving() && now() - last < Math.min(most, cost * share)) { const slice = renderer.compileYieldInterval; renderer.compileYieldInterval = 0; const go = turn(); renderer.compileYieldInterval = slice; await go; } };
  nodes.getForRenderAsync = function (ro, turn) { if (!open || !turn || known(ro)) return was.call(nodes, ro, turn);
    let from = 0; const stage = () => { last = now(); cost = last - from; };
    return (async () => { await wait(turn); from = now(); const got = await was.call(nodes, ro, async () => { stage(); await turn(); await wait(turn); from = now(); }); stage(); return got; })(); };
  return { during: async (run) => { open++; try { return await run(); } finally { open--; } }, close: () => { open = 0; if (own) nodes.getForRenderAsync = was; else delete nodes.getForRenderAsync; } };
}
