// app/home/world/shaderline.js: HOW MANY SHADERS ARE BUILT AT ONCE, with no DOM.
//
// Each pipeline asked for takes a processor of the PC while it is built, and three asks for up to sixteen at once: with none left over the page stands still,
// for up to a third of a second with nothing of its own to do. shaderLine(device, most) stands under three, on the device's own createRenderPipelineAsync,
// and three is not changed: `most()` of them are handed to the browser, the rest wait their turn in the order they came, and the next goes as soon as one is
// done. So a slow one holds up nobody, as it does where they are handed over in batches.
//
//   const line = shaderLine(device, most)   most() -> how many just now (asked at each turn, so it may change while some wait; Infinity: all; 0: none is handed over until go() finds more)
//   line.go()        looks again, for when most() has grown and nothing is about to finish
//   line.info()      { building, waiting, built }
//   line.close()     gives the device its own call back and lets everything that waits go
export function shaderLine(device, most) {
  if (!device || typeof device.createRenderPipelineAsync !== 'function') throw new Error('WORLD_SHADERLINE: needs a GPUDevice');
  if (typeof most !== 'function') throw new Error('WORLD_SHADERLINE: needs most()');
  const own = device.createRenderPipelineAsync, waiting = []; let building = 0, built = 0, closed = false;
  const start = ({ d, yes, no }) => { building++; const done = () => { building--; built++; go(); };
    let p; try { p = own.call(device, d); } catch (e) { p = Promise.reject(e); }
    p.then((made) => { yes(made); done(); }, (e) => { no(e); done(); }); };
  const go = () => { while (waiting.length && (closed || building < most())) start(waiting.shift()); };
  // three fills one descriptor for all its pipelines and empties it as soon as the call is back, its `multisample` in place: what waits keeps a copy
  const asked = (d) => new Promise((yes, no) => { waiting.push({ d: { ...d, multisample: d.multisample && { ...d.multisample } }, yes, no }); go(); });
  device.createRenderPipelineAsync = asked;
  return { go, info: () => ({ building, waiting: waiting.length, built }), close() { if (closed) return; closed = true; if (device.createRenderPipelineAsync === asked) device.createRenderPipelineAsync = own; go(); } };
}
