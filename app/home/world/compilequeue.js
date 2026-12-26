// app/home/world/compilequeue.js: WHOSE COMPILE IT IS, with no DOM. node --test app/test/world-compilequeue.test.js
//
// A compile's pipelines are made for the picture they will be drawn into, so the scene pass's target and attachments are set while one runs: the first in sets them, the last out puts back what it
// found. And three keeps a compile's state in one field (Renderer._precompilationState) across its awaits, so two at once null each other's ("Cannot destructure property 'useFrameBufferTarget' of
// 'this._precompilationState' as it is null"): they go one at a time.
//   BUT ONLY UNTIL ITS SHADERS ARE HANDED OVER. That field is in use while three writes a compile's shaders and gives them to the card; after the last one it only waits for them to be built, a second
//   or more for a slow one, and needs nothing of the renderer. A caller that says so (`handed`) lets the next one in there. Without it the next waits for the end, as for a compile with work after an await
//
//   const inPass = createInPass({ renderer, target, mrt })     target(), mrt(): the scene pass's own
//   inPass(fn, handed) -> what fn() gives     fn: calls renderer.compileAsync at once, before any await, and once; handed(): called when the next may come in, and never later than the end
//   inPass.along     true: it knows `handed` (the builder's own queue, app/preview/worldview.js, does not)
// It leans on three's private parts: _callDepth, _compilationPromises, _createObjectPipeline, and that compileAsync goes through its list with for..of. Look here again when three is changed: if the list
// is no longer found, the next compile waits for the end of the one before, as it always did.

// fn() called, and told() once three has gone through the whole list of what this compile makes
function whenHanded(renderer, fn, told) {
  const own = Object.hasOwn(renderer, '_createObjectPipeline'), make = renderer._createObjectPipeline;
  renderer._createObjectPipeline = function (...a) { const l = this._compilationPromises; if (l && !Object.hasOwn(l, Symbol.iterator)) l[Symbol.iterator] = function* () { yield* Array.prototype.values.call(this); told(); }; return make.apply(this, a); };
  try { return fn(); } finally { if (own) renderer._createObjectPipeline = make; else delete renderer._createObjectPipeline; }   // (the list is written within the call itself)
}

export function createInPass({ renderer, target, mrt }) {
  let n = 0, was = null, line = Promise.resolve();
  const point = () => { renderer.setRenderTarget(target()); renderer.setMRT(mrt()); };
  const inPass = (fn, handed = null) => { let told; const over = new Promise((r) => { told = r; });
    const run = line.then(async () => {
      if (n++ === 0) was = [renderer.getRenderTarget(), renderer.getMRT()];
      point();
      // three keeps a context for each depth of calls, and the scene pass is drawn one call deep (Renderer._callDepth). A compile asked for from outside is for depth 0, a context no frame draws with, so
      // every frame wrote its shaders again. Added and taken away round the call's own first stretch, never set: other calls may be under way
      try { let p; renderer._callDepth += 1; try { p = handed ? whenHanded(renderer, fn, told) : fn(); } finally { renderer._callDepth -= 1; } return await p; }
      finally { if (--n === 0) { const [rt, m] = was; was = null; renderer.setRenderTarget(rt); renderer.setMRT(m); } else if (!handed) point(); }   // (one that had the renderer to itself may have set its own target)
    });
    line = Promise.race([over, run.catch(() => null)]).then(() => null); if (handed) line.then(handed); return run; };
  inPass.along = true; return inPass;
}
