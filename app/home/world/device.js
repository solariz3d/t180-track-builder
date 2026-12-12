// app/home/world/device.js: THE PAGE'S ONE GPU DEVICE (L360). Every world the hub makes (the open, a World switch, a race's return: page.js startWorld)
// draws with the same GPUDevice, made once for the page's life and handed to three as WebGPURenderer({ device }), so three's dispose leaves it alive
// (three.webgpu.js WebGPUBackend.dispose destroys only a device it made itself).
// Why (hand-back p-l354-pick-C_2026-12-12.md): a world disposed with its own device gave its 1.9 GB back, but each device made and destroyed left about
// 32 MiB in the browser's GPU process, which stayed there even with the page gone (+453 MiB after 12 World switches; B's NIT 2 on L329 is the same
// residue per race cycle, through the same dispose).
// The device is asked for exactly as three asks for its own (three.webgpu.js WebGPUBackend.init, r187): the adapter with the renderer's power
// preference at featureLevel 'compatibility', and every feature of three's list (GPUFeatureName, three.webgpu.js) the adapter has; no limits.
// A LOST DEVICE is never handed out again: when it is lost (for any reason, a destroy included) the next world asks for a new one. The world that was
// drawing on it is lost with it, as before (three's onDeviceLost). No WebGPU (no navigator.gpu, no adapter, or the request refused): null, and the
// renderer makes its own way as before (three falls back to WebGL 2).
//   import { pageDevice } from './device.js';   const device = await pageDevice();   // GPUDevice | null
//   pageDevice.held()   the device handed out now, or null (for the tests)

// three's GPUFeatureName at r187 (vendor/three/build/three.webgpu.js), not exported there; a vendor update re-reads it
export const FEATURES = Object.freeze(['core-features-and-limits', 'depth-clip-control', 'depth32float-stencil8', 'texture-compression-bc',
  'texture-compression-bc-sliced-3d', 'texture-compression-etc2', 'texture-compression-astc', 'texture-compression-astc-sliced-3d', 'timestamp-query',
  'indirect-first-instance', 'shader-f16', 'rg11b10ufloat-renderable', 'bgra8unorm-storage', 'float32-filterable', 'float32-blendable', 'clip-distances',
  'dual-source-blending', 'subgroups', 'texture-formats-tier1', 'texture-formats-tier2']);

let asked = null, held = null;   // asked: the request in flight or done (a Promise); held: the device it gave
export function pageDevice({ powerPreference = 'high-performance' } = {}) {
  if (asked) return asked;
  const gpu = typeof navigator !== 'undefined' ? navigator.gpu : null;
  if (!gpu) return Promise.resolve(null);
  const mine = asked = (async () => {
    const adapter = await gpu.requestAdapter({ powerPreference, featureLevel: 'compatibility' });
    if (!adapter) return null;
    const device = await adapter.requestDevice({ requiredFeatures: FEATURES.filter((f) => adapter.features.has(f)) });
    held = device;
    device.lost.then(() => { if (asked === mine) { asked = null; held = null; } });   // lost: the next world asks again
    return device;
  })().catch((e) => {
    console.error(`the page's GPU device was not made, so the world makes its own: ${e && e.message ? e.message : e}`);
    if (asked === mine) asked = null;
    return null;
  });
  mine.then((d) => { if (!d && asked === mine) asked = null; });   // no adapter: asked again next time (a GPU can come back), never kept as null
  return mine;
}
pageDevice.held = () => held;
