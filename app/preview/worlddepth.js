// worlddepth.js: HOW FAR AWAY EVERY PIXEL OF THE WORLD IS, as a picture for the canvas that draws the road. The hub's renderer (WebGPU) has the depth of everything it has just
// drawn; the road is drawn by another one (WebGL, renderer.js), and the two share nothing but pictures. So the depth is written as colour on a canvas nobody sees, and the road's
// renderer lays that down as its own depth. Whatever stands in the scene hides the road by it, moving or not, leaves and near versions too, and nothing is listed or copied.
//
//   openWorldDepth({ device, turned }) -> { take(depth, w, h), canvas, dispose() }     turned: the depth is kept the other way round, 1 at the near plane (the hub's, app/home/world/depth.js)
//     take(depth, w, h)   depth: the GPUTexture of the scene's depth, SAMPLES a pixel, w x h. Afterwards `canvas` holds it, to be read in the same task (a WebGPU canvas is
//                    emptied when the task ends)
//     canvas         red, green, blue: the high, middle and low byte of the depth in 24 bits, 0 at the near plane; the first row is the top one
//
// ONE DEPTH A PIXEL, for a road drawn with several samples a pixel, so two choices are made here:
//   at an edge   the second nearest of the four samples: a pixel counts as the thing when half of it is. The nearest would leave a rim of bare background between a tower and the
//                road behind it; the farthest would lose wires and twigs
//   on a slope   the depth is put back by what it changes over one pixel, or a road lying on a surface seen flat would come and go along it. The smaller of the two sides is
//                taken, so at an edge nothing is put back to what stands far behind. (The land needs no such care: its own tiles go down as well, exactly.)
const SAMPLES = 4;
const wgsl = (turned) => /* wgsl */`
@group(0) @binding(0) var map: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0); }
fn at(p: vec2i, last: vec2i) -> f32 {
  let q = clamp(p, vec2i(0), last);
  let a = ${turned ? '1.0 - ' : ''}textureLoad(map, q, 0); let b = ${turned ? '1.0 - ' : ''}textureLoad(map, q, 1); let c = ${turned ? '1.0 - ' : ''}textureLoad(map, q, 2); let d = ${turned ? '1.0 - ' : ''}textureLoad(map, q, 3);
  return min(max(min(a, b), min(c, d)), min(max(a, b), max(c, d)));
}
@fragment fn fs(@builtin(position) f: vec4f) -> @location(0) vec4f {
  let p = vec2i(f.xy); let last = vec2i(textureDimensions(map)) - 1; let d = at(p, last);
  let x = min(abs(at(p + vec2i(1, 0), last) - d), abs(at(p - vec2i(1, 0), last) - d));
  let y = min(abs(at(p + vec2i(0, 1), last) - d), abs(at(p - vec2i(0, 1), last) - d));
  let n = u32(clamp(d + x + y, 0.0, 1.0) * 16777215.0);
  return vec4f(f32(n >> 16u), f32((n >> 8u) & 255u), f32(n & 255u), 255.0) / 255.0;
}`;

export function openWorldDepth({ device, turned = false } = {}) {
  if (!device || typeof device.createShaderModule !== 'function') throw new Error('worlddepth: needs the graphics device the world is drawn on');
  const canvas = new OffscreenCanvas(1, 1), context = canvas.getContext('webgpu');
  if (!context) throw new Error('worlddepth: no second canvas to be had');
  const format = 'rgba8unorm', module = device.createShaderModule({ label: 'world-depth', code: wgsl(turned) });
  context.configure({ device, format, alphaMode: 'opaque' });
  const layout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth', viewDimension: '2d', multisampled: true } }] });
  const pipeline = device.createRenderPipeline({ label: 'world-depth', layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module }, fragment: { module, targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  let bound = null, of = null;
  return {
    canvas,
    take(depth, w, h) {
      if (!depth || depth.sampleCount !== SAMPLES || depth.width !== w || depth.height !== h) throw new Error(`worlddepth: needs a depth of ${w} x ${h} with ${SAMPLES} samples a pixel, got ${depth ? `${depth.width} x ${depth.height} with ${depth.sampleCount}` : 'none'}`);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (of !== depth) { bound = device.createBindGroup({ layout, entries: [{ binding: 0, resource: depth.createView({ aspect: 'depth-only' }) }] }); of = depth; }
      const encoder = device.createCommandEncoder({ label: 'world-depth' });
      const pass = encoder.beginRenderPass({ colorAttachments: [{ view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [1, 1, 1, 1] }] });
      pass.setPipeline(pipeline); pass.setBindGroup(0, bound); pass.draw(3); pass.end();
      device.queue.submit([encoder.finish()]);
    },
    dispose() { bound = of = null; context.unconfigure(); },
  };
}
