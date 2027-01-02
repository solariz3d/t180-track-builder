// app/home/world/areas/veil.js: WHAT COMES IN OUT ON THE LAND COMES IN SOFTLY. The picture as it was is laid over the new one and fades away, on the land alone.
//
// Nothing of the world is asked for this: no shader of a place, no haze in it. The eye rests, so the picture before the place stood and the one after it lie point on point.
// THE HUB IS NEVER COVERED. What stands in it turns and moves, and under a still picture a car stood there twice. So each point is asked how far out its surface lies, by the frame's own depth: only
// where that is further out than `edge`, in the picture as it was and in the one drawn now, is the old one seen. Every sample of a point is asked, so a car's edge before the land stays as it is.
//
//   const veil = createVeil({ device, canvas, depth, edge })      the world's GPUDevice and canvas; depth(): the GPUTexture with the depth the frame was drawn with, 4 samples, 1 near and 0 far
//                                                                 (../depth.js), or null; edge: m round the hub's middle
//     veil.can()                may one be laid now? Not before its shaders are built, nor while one still lies
//     veil.able()               will it ever: false once it has failed
//     veil.cover(camera, yes)   called in a frame, before it is drawn: once that frame is drawn its picture is kept and lies over the canvas; then yes()
//     veil.frame()              called in every frame after that, before it is drawn
//     veil.uncover(settled)     what was to come stands: once SETTLE frames more are drawn and settled() says yes, or LONGEST ms are over, the picture fades in FADE ms
//     veil.drop()               the eye moves: gone at once
export const FADE = 1800, SETTLE = 6, LONGEST = 5000;   // ms; frames; ms
const CODE = `
struct U { back: mat4x4f, edge: f32, left: f32, pad: vec2f };
@group(0) @binding(0) var<uniform> u: U; @group(0) @binding(1) var pic: texture_2d<f32>; @group(0) @binding(2) var deep: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
fn out(at: vec2f) -> f32 { let size = vec2f(textureDimensions(pic)); let n = vec2f(textureDimensions(deep)); let q = vec2i(clamp(at / size * n, vec2f(0.0), n - 1.0)); let c = vec2f(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0); var k = 0.0;
  for (var s = 0; s < 4; s++) { let d = textureLoad(deep, q, s); if (d <= 0.0) { k += 0.25; continue; } let h = u.back * vec4f(c, d, 1.0); if (length(h.xz / h.w) > u.edge) { k += 0.25; } } return k; }
@fragment fn keep(@builtin(position) at: vec4f) -> @location(0) vec4f { return vec4f(textureLoad(pic, vec2i(at.xy), 0).rgb, out(at.xy)); }
@fragment fn lay(@builtin(position) at: vec4f) -> @location(0) vec4f { let p = textureLoad(pic, vec2i(at.xy), 0); let a = min(p.a, out(at.xy)) * u.left; return vec4f(p.rgb * a, a); }`;

/** how much of the old picture is left, 1 to 0, t ms after it began to fade */
export const leftAt = (t) => { const k = Math.min(1, Math.max(0, t / FADE)); return 1 - k * k * (3 - 2 * k); };
const times = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };

export function createVeil({ device, canvas, depth, edge, now = () => performance.now() }) {
  if (!device || !canvas || typeof depth !== 'function' || !(edge > 0)) throw new Error('WORLD_VEIL: needs the device, the canvas, the depth and the hub\'s edge');
  const format = navigator.gpu.getPreferredCanvasFormat(), cloth = document.createElement('canvas'), g = cloth.getContext('webgpu'); let pipes = null, over = false, life = 0, still = null, u = null, busy = false, fade = null;   // fade: { n, asked, from, settled }, once what was to come stands
  cloth.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none'; cloth.setAttribute('aria-hidden', 'true');
  const fail = (e) => { free(); over = true; console.warn(`what comes in on the land does not come in softly: ${(e && e.message) || e}`); };
  const free = () => { life++; cloth.style.display = 'none'; if (still) still.destroy(); still = null; if (u) u.destroy(); u = null; busy = false; fade = null; };
  (async () => { try { const module = device.createShaderModule({ code: CODE, label: 'veil' }), one = (entryPoint, f) => device.createRenderPipelineAsync({ label: 'veil', layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint, targets: [{ format: f }] }, primitive: { topology: 'triangle-list' } });
    const [keep, lay] = await Promise.all([one('keep', 'rgba8unorm'), one('lay', format)]); if (!over) pipes = { keep, lay }; } catch (e) { if (!over) fail(e); } })();
  const pass = (e, pipe, pic, deep, view) => { const r = e.beginRenderPass({ colorAttachments: [{ view, loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    r.setPipeline(pipe); r.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: pic.createView() }, { binding: 2, resource: deep.createView({ aspect: 'depth-only' }) }] })); r.draw(3); r.end(); };
  const keep = (deep) => { const size = [cloth.width, cloth.height], from = canvas.getContext('webgpu').getCurrentTexture(), T = GPUTextureUsage, pic = device.createTexture({ label: 'veil', size, format: from.format, usage: T.COPY_DST | T.TEXTURE_BINDING }), e = device.createCommandEncoder({ label: 'veil' });   // (the canvas may be copied from, and not read by a shader)
    still = device.createTexture({ label: 'veil', size, format: 'rgba8unorm', usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING }); e.copyTextureToTexture({ texture: from }, { texture: pic }, size); pass(e, pipes.keep, pic, deep, still.createView()); device.queue.submit([e.finish()]); pic.destroy(); };
  const lay = (deep, left) => { device.queue.writeBuffer(u, 68, new Float32Array([left])); const e = device.createCommandEncoder({ label: 'veil' }); pass(e, pipes.lay, still, deep, g.getCurrentTexture().createView()); device.queue.submit([e.finish()]); };
  // once the frame under way is drawn and before the browser shows it: the canvas and the depth still hold it
  const after = (f) => { const mine = life; queueMicrotask(() => { if (mine !== life || over) return; try { const d = depth(); if (!d || d.sampleCount !== 4) throw new Error('the frame has no depth of 4 samples'); f(d); } catch (e) { fail(e); } }); };
  return { able: () => !over, can: () => !over && !!pipes && !busy && !!canvas.parentNode && canvas.width > 0,
    cover(camera, yes) { busy = true; const mine = ++life; after((d) => {
      if (cloth.parentNode !== canvas.parentNode) canvas.after(cloth); if (cloth.width !== canvas.width || cloth.height !== canvas.height) { cloth.width = canvas.width; cloth.height = canvas.height; } g.configure({ device, format, alphaMode: 'premultiplied' });
      u = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); device.queue.writeBuffer(u, 0, new Float32Array([...times(camera.matrixWorld.elements, camera.projectionMatrixInverse.elements), edge, 1, 0, 0]));
      keep(d); lay(d, 1); cloth.style.display = 'block'; if (mine === life) yes(); }); },
    frame() { if (!still) return; if (canvas.width !== cloth.width || canvas.height !== cloth.height) { free(); return; }   // (the window has another size)
      let left = 1; if (fade) { if (fade.from === null && ++fade.n > SETTLE && (fade.settled() || now() - fade.asked > LONGEST)) fade.from = now(); if (fade.from !== null) left = leftAt(now() - fade.from); }
      if (left <= 0) free(); else after((d) => lay(d, left)); },
    uncover(settled = () => true) { if (still) fade = { n: 0, asked: now(), from: null, settled }; },
    lies: () => busy, drop: free, dispose: () => { free(); over = true; pipes = null; cloth.remove(); } };
}
