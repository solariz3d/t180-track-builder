// app/home/world/areas/veil.js: A PLACE COMES IN SOFTLY BEFORE A RESTING EYE. The picture as it was is laid over the new one, only where the two differ, and fades away.
//
// Nothing of the world is asked for this: no shader of a place, no haze in it. The eye rests, so the picture before the place stood and the one after it lie point on point; what differs is the
// place itself (and its shadow), and only that fades. A car that turns on its table is the same in both, but for its rim, and is never covered.
//
//   const veil = createVeil({ device, canvas })      the world's own GPUDevice, and its canvas
//     veil.can()         may one be laid now? Not before its one shader is built, nor while one still fades
//     veil.cover(yes)    called in a frame, before it is drawn: once that frame is drawn its picture is copied and laid over the canvas, whole; then yes()
//     veil.uncover()     what was to come stands: after SETTLE more frames the two pictures are laid side by side, and what differs fades in FADE ms
//     veil.drop()        the eye moves: gone at once
//     veil.dispose()
export const FADE = 1800, SETTLE = 3, SAME = [0.012, 0.05];   // ms; frames until a place that is shown is whole (its level chosen, its shadow in); how far two points may differ, 0 to 1, and count as the same, and from where on they are another
const CODE = `
struct U { left: f32, both: f32, pad: vec2f };
@group(0) @binding(0) var<uniform> u: U; @group(0) @binding(1) var was: texture_2d<f32>; @group(0) @binding(2) var now: texture_2d<f32>;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
fn off(p: vec2i, top: vec2i) -> f32 { let q = clamp(p, vec2i(0), top); let d = abs(textureLoad(was, q, 0).rgb - textureLoad(now, q, 0).rgb); return max(d.r, max(d.g, d.b)); }
@fragment fn fs(@builtin(position) at: vec4f) -> @location(0) vec4f { let p = vec2i(at.xy); let top = vec2i(textureDimensions(was)) - 1; var a = u.left;
  if (u.both > 0.5) { var d = off(p, top); for (var k = 0; k < 4; k++) { let s = vec2i(select(-2, 2, (k & 1) == 1), select(-2, 2, k > 1)); d = max(d, off(p + s, top)); } a = a * smoothstep(${SAME[0]}, ${SAME[1]}, d); }
  return vec4f(textureLoad(was, clamp(p, vec2i(0), top), 0).rgb * a, a); }`;

export function createVeil({ device, canvas, now = () => performance.now(), frame = (f) => requestAnimationFrame(f) }) {
  if (!device || !canvas) throw new Error('WORLD_VEIL: needs the device and the canvas');
  const format = navigator.gpu.getPreferredCanvasFormat(), cloth = document.createElement('canvas'), g = cloth.getContext('webgpu'); let pipe = null, over = false, life = 0, pics = [], u = null;
  cloth.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none'; cloth.setAttribute('aria-hidden', 'true');
  const say = (e) => console.warn(`no place comes in softly: ${(e && e.message) || e}`);
  (async () => { try { const module = device.createShaderModule({ code: CODE, label: 'veil' });
    const p = await device.createRenderPipelineAsync({ label: 'veil', layout: 'auto', vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } }); if (!over) pipe = p; } catch (e) { if (!over) say(e); } })();
  const free = () => { life++; cloth.style.display = 'none'; for (const t of pics) t.destroy(); pics = []; if (u) u.destroy(); u = null; busy = false; }; let busy = false;
  // (on the card itself: three sets its canvas up to be copied from, but not to be read by a shader, which is what the browser's own copy of a picture does)
  const copy = () => { const size = [cloth.width, cloth.height], from = canvas.getContext('webgpu').getCurrentTexture(), t = device.createTexture({ label: 'veil', size, format: from.format, usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING }), e = device.createCommandEncoder({ label: 'veil' });
    e.copyTextureToTexture({ texture: from }, { texture: t }, size); device.queue.submit([e.finish()]); pics.push(t); };
  const draw = (left) => { device.queue.writeBuffer(u, 0, new Float32Array([left, pics.length > 1 ? 1 : 0, 0, 0])); const e = device.createCommandEncoder({ label: 'veil' }), r = e.beginRenderPass({ colorAttachments: [{ view: g.getCurrentTexture().createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store' }] });
    r.setPipeline(pipe); r.setBindGroup(0, device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: u } }, { binding: 1, resource: pics[0].createView() }, { binding: 2, resource: (pics[1] || pics[0]).createView() }] })); r.draw(3); r.end(); device.queue.submit([e.finish()]); };
  // once the frame under way is drawn and before the browser shows it: the canvas still holds it
  const after = (f) => { const mine = life; queueMicrotask(() => { if (mine !== life) return; try { f(); } catch (e) { free(); pipe = null; say(e); } }); };
  return { can: () => !!pipe && !busy && !!canvas.parentNode && canvas.width > 0,
    cover(yes) { busy = true; const mine = ++life; after(() => { if (cloth.parentNode !== canvas.parentNode) canvas.after(cloth); if (cloth.width !== canvas.width || cloth.height !== canvas.height) { cloth.width = canvas.width; cloth.height = canvas.height; } g.configure({ device, format, alphaMode: 'premultiplied' });
      u = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); copy(); draw(1); cloth.style.display = 'block'; if (mine === life) yes(); }); },
    uncover() { const mine = life; let n = 0, from = null; const go = () => { if (mine !== life) return; if (canvas.width !== cloth.width || canvas.height !== cloth.height) { free(); return; }   // (the window has another size)
      try { if (n < SETTLE) { n++; frame(go); return; } if (from === null) { from = -1; after(() => { copy(); from = now(); draw(1); }); frame(go); return; }
        const t = Math.min(1, (now() - from) / FADE); if (t >= 1) { free(); return; } draw(1 - t * t * (3 - 2 * t)); frame(go); } catch (e) { free(); pipe = null; say(e); } }; frame(go); },
    drop: free, dispose: () => { over = true; free(); pipe = null; cloth.remove(); } };
}
