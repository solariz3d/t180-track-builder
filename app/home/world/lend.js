// app/home/world/lend.js: THE HUB'S WORLD, LENT TO THE TRACK BUILDER. The builder opens inside the hub's page (home/builderframe.js), so the world that stands here, on the card with its shaders made, can be drawn
// from the builder's own camera on the builder's own canvas: nothing is read, built or compiled again, and the places go on coming in where they were.
//
//   W.lend = createLend({ renderer, scene, camera, W, pass, render, clock, size, resize })      made by world.js once its frame is
//   const L = W.lend({ canvas })     takes the world; the hub must not be drawing (world.show(false)). Throws when it is lent already or there is no desert to lend
//     L.lens(near, far)      m: the caller's own, which its other canvas must agree with
//     L.draw(pose, w, h)     one frame at once: pose { eye, target, up, fov (vertical, radians), far? }, w x h real pixels
//     L.beat()               the world's own work of a frame (its loader, its shadows) with nothing drawn, for a camera that stands
//     L.depth(), L.device    the GPUTexture of the last frame's depth, 4 samples a pixel, kept the other way round (depth.js); and the device it is on
//     L.hand(busy)           whether a hand is at work: the loader keeps to its short pieces meanwhile
//     L.rush(f)              f() true while nobody needs even frames: the loader and the shaders' writing take longer pieces (outside/desert.js FLAT OUT)
//     L.land(), L.areas()    the land's heights; the places' loader
//     L.ground()             a promise of the ground under a click (core/worldground.js), out of the river that is laid here: the builder's page would read the network and lay it again, a second's stop
//     L.nearing(eye)         makes some of the land's tiles for an eye that comes from afar, with nothing drawn; true once all are there
//     L.lost(f)              f(why) when the graphics device goes: it takes both views
//     L.back()               given back as it was: camera, canvas, sun, size. Calling it again does nothing
// ONE DEVICE, TWO CANVASES: three draws to whichever canvas it is pointed at, and is pointed at the hub's own again after every frame here, so whatever sizes or draws meanwhile finds it as it was.
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import './pixels.js';   // window.T180WorldPixels
import { sunTravel, TODS } from './outside/desert.js';

const { fit } = window.T180WorldPixels;

export function createLend({ renderer, scene, camera, W, render, clock, size, resize, pass }) {
  let lent = false; const desert = () => W.solar && W.solar.desert;
  return ({ canvas }) => {
    if (lent) throw new Error('the hub\'s world is lent already');
    if (W.backend !== 'webgpu' || !desert()) throw new Error('this hub has no desert to lend');
    if (!canvas || typeof canvas.getContext !== 'function') throw new Error('lend: needs a canvas');
    lent = true;
    const own = renderer.getCanvasTarget(), mine = new THREE.CanvasTarget(canvas), was = { near: camera.near, far: camera.far, fov: camera.fov, aspect: camera.aspect, up: camera.up.clone(), turning: W.turning, busy: W.busy, rush: W.rush, pause: renderer.compileYieldInterval };
    let busy = false, closed = false, last = performance.now(), near = camera.near, far = camera.far, heard = null, sized = '';
    const quiet = () => false; W.busy = () => busy; W.turning = quiet;   // no car turns before his eyes here; a hand that draws or flies takes its place (outside/desert.js resting)
    if (W.drawnWhole) W.drawnWhole.then(() => { if (!closed && W.turning !== quiet) { was.turning = W.turning; W.turning = quiet; } });   // (lent before the hub's opening was over, it sets its own then: world.js)
    W.solar.sunTo(sunTravel(TODS.noon.el).toArray());   // he builds by day, whatever the hour
    renderer.backend.device.lost.then((i) => { if (!closed && heard) heard((i && i.message) || 'no reason given'); });
    // (three's own count goes with its frame loop, which the pause has stopped: without a new one its passes would not be drawn again)
    const step = () => { const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; W.frames++; W.dt = dt; clock.tick(dt); renderer._nodes.nodeFrame.update(); };
    return {
      device: renderer.backend.device,
      lens: (n, f) => { near = n; far = f; },
      hand: (yes) => { busy = !!yes; },
      rush: (f) => { W.rush = f; Object.defineProperty(renderer, 'compileYieldInterval', { configurable: true, get: () => (f() ? 24 : 1.5), set: (v) => { was.pause = v; } }); },
      lost: (f) => { heard = f; },
      land: () => desert().land,
      ground: async () => { const { land, rows } = desert(); return (await import('../../core/worldground.js')).groundOf(land, rows); },
      nearing: (eye) => desert().nearing(new THREE.Vector3(...eye)),
      areas: () => desert().areas,
      depth: () => renderer.backend.get(pass.renderTarget.depthTexture).texture,
      draw(pose, w, h) {
        if (closed) throw new Error('lend: drawn after it was given back');
        renderer.setCanvasTarget(mine);
        try {
          if (sized !== `${w}x${h}`) { sized = `${w}x${h}`; resize(fit(renderer, { dpr: 1, w, h })); }
          camera.position.set(...pose.eye); camera.up.set(...pose.up); camera.lookAt(...pose.target);
          camera.fov = pose.fov * 180 / Math.PI; camera.aspect = w / h; camera.near = near; camera.far = Math.max(far, pose.far || 0); camera.updateProjectionMatrix();
          step(); render();
        } finally { renderer.setCanvasTarget(own); }
      },
      beat() {
        if (closed) return; const rt = renderer.getRenderTarget(), m = renderer.getMRT();
        try { step(); renderer.setRenderTarget(null); renderer.setMRT(null); scene.onBeforeRender(renderer, scene, camera, null); } finally { renderer.setRenderTarget(rt); renderer.setMRT(m); }
      },
      back() {
        if (closed) return; closed = true; lent = false; W.busy = was.busy; W.turning = was.turning; W.rush = was.rush; Object.defineProperty(renderer, 'compileYieldInterval', { configurable: true, writable: true, enumerable: true, value: was.pause });
        camera.near = was.near; camera.far = was.far; camera.fov = was.fov; camera.aspect = was.aspect; camera.up.copy(was.up); camera.updateProjectionMatrix();
        W.solar.sunTo(null); if (desert() && desert().areas.need) desert().areas.need(null);   // (the builder needed every place; the hub needs what it will show)
        mine.dispose(); size();
      },
    };
  };
}
