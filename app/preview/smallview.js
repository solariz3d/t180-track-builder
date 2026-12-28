// smallview.js: THE DESERT UNDER THE BUILDER'S ROAD: the small map (src/export/smallmap.js), all of it on the graphics card before the first picture, so that nothing comes in while one flies. The land where it is in the game, and every
// place, road, wire and large tree in the shape a car hits there, in plain colours by one sun. An ES module, reached by import() from index.js. The same view as ownworld.js gives, so preview.js and renderer.js do not know the difference.
//
//   openSmallView({ canvas, onFail, base }) -> Promise of { draw(pose, w, h), depthTiles(), depthPicture(), land(), first, state(), dispose() }     it resolves once all of it can be drawn. base: the folder of the small map
//       land()    the desert's own land (outside/land.js), for the height under a click; null until it is sorted
//       state()   { settled, draws, calls, triangles, megabytes }, of the last picture
//
// It is drawn by WebGPU itself: a few pipelines and one list of draws. Depth is kept the other way round (1 at the near plane), or a road could not lie on the land some kilometres off.
import { openWorldDepth } from './worlddepth.js';
import { KIND, POINTS } from './smallfile.js';
import { parseLand, indexFor, TILE_N, H_LO, H_STEP } from '../home/world/outside/land.js';
import { HALVES } from '../home/world/outside/landfile.js';

const NEAR = 0.5, FAR = 20000, SAMPLES = 4;   // m: app/camera/math.js's own: the two canvases must agree to the pixel
const FIRST = { eye: [-2300, 1500, 3900], at: [150, 0, 300] };   // m: high over the desert, the hub in the middle
const STRIDES = [2, 4, 8, 16, 32], FINE = 260;   // every how many-th point of a tile is drawn: the second near by, as the game hits it, and from there on so few that two lie no further apart than a FINEth of the way there
const SLICE = 4 << 20;   // bytes handed to the card at once

const WGSL = /* wgsl */`
struct Frame { view: mat4x4f, eye: vec4f, sun: vec4f, right: vec4f, up: vec4f, ahead: vec4f };
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var<storage, read> rows: array<vec4f>;
@group(0) @binding(2) var<storage, read> heights: array<u32>;
@group(0) @binding(3) var picture: texture_2d<f32>;
@group(0) @binding(4) var smooth_: sampler;
struct Out { @builtin(position) at: vec4f, @location(0) p: vec3f, @location(1) @interpolate(flat) colour: vec3f, @location(2) n: vec3f, @location(3) @interpolate(flat) kind: u32 };
fn lin(c: vec3f) -> vec3f { return pow(c, vec3f(2.2)); }
@vertex fn thing(@location(0) q: vec4u, @builtin(instance_index) i: u32) -> Out {
  let a = rows[2u * i]; let kind = u32(rows[2u * i + 1u].x); var p = (a.xyz - F.eye.xyz) + vec3f(q.xyz) * a.w; var o: Out; o.p = p; o.n = vec3f(0.0); o.kind = kind;
  // a road lies on the land, and far off the land has fewer points than the road: it is brought toward the eye along the line of sight, which moves nothing on the screen
  if (kind == 2u) { let d = length(p); p *= 1.0 - min((0.06 + 0.0008 * d) / max(abs(p.y), 1.0), 0.05) - 0.015 * smoothstep(150.0, 1200.0, d); }
  if (q.w == 1u) { o.kind = 1u; }   // the ground's own colour (smallmap.js OWN)
  o.at = F.view * vec4f(p, 1.0); o.colour = lin(vec3f(f32(q.w >> 11u) / 31.0, f32((q.w >> 5u) & 63u) / 63.0, f32(q.w & 31u) / 31.0)); return o;
}
fn high(tile: u32, k: u32) -> f32 { let n = tile * ${POINTS}u + k; return f32((heights[n >> 1u] >> (16u * (n & 1u))) & 65535u) * ${H_STEP} + ${H_LO}.0; }
@vertex fn ground(@builtin(vertex_index) v: u32, @builtin(instance_index) which: u32) -> Out {
  const V = ${TILE_N + 1}u; const VV = V * V; let tile = which & 4095u; let every = which >> 12u; let a = rows[2u * tile]; var k = v;
  if (v >= VV) { let s = (v - VV) / V; let q = (v - VV) % V; k = select(select(select(q * V + V - 1u, q * V, s == 2u), (V - 1u) * V + q, s == 1u), q, s == 0u); }
  let i = k % V; let j = k / V; let l = max(i, every) - every; let r = min(i + every, V - 1u); let d = max(j, every) - every; let u = min(j + every, V - 1u);
  let p = vec3f(a.x + f32(i) * a.z, high(tile, v), a.y + f32(j) * a.z) - F.eye.xyz; var o: Out; o.p = p; o.at = F.view * vec4f(p, 1.0); o.kind = 1u; o.colour = vec3f(0.0);
  o.n = vec3f((high(tile, j * V + l) - high(tile, j * V + r)) / f32(r - l), a.z, (high(tile, d * V + i) - high(tile, u * V + i)) / f32(u - d)); return o;
}
fn sky(d: vec3f) -> vec3f { let t = pow(max(d.y, 0.0), 0.5); return mix(vec3f(0.74, 0.77, 0.79), vec3f(0.16, 0.33, 0.66), t) + vec3f(1.0, 0.9, 0.7) * pow(max(dot(d, F.sun.xyz), 0.0), 400.0); }
fn shown(c: vec3f) -> vec4f { let x = c * 0.62; return vec4f(pow(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3f(0.0), vec3f(1.0)), vec3f(1.0 / 2.2)), 1.0); }
@fragment fn lit(o: Out) -> @location(0) vec4f {
  let face = cross(dpdx(o.p), dpdy(o.p)); var f = face / max(length(face), 1e-12); f = select(f, -f, dot(f, o.p) > 0.0); let at = o.p + F.eye.xyz; let map = textureSample(picture, smooth_, at.xz / 15360.0 + 0.5).rgb;
  var n = f; var c = o.colour;
  if (o.kind == 1u) { if (dot(o.n, o.n) > 0.0) { n = normalize(o.n); }
    // the picture is seen from above: a steep face takes the rock's beds, by its height
    let y = at.y + 9.0 * sin(at.x / 190.0) + 7.0 * sin(at.z / 150.0); let bed = 0.5 + 0.2 * sin(y / 3.7 + 2.0 * sin(y / 23.0)) + 0.3 * sin(y / 17.0 + 1.0); let rock = mix(vec3f(0.4, 0.125, 0.055), vec3f(0.62, 0.25, 0.125), bed); c = mix(rock, map, smoothstep(0.6, 0.82, n.y)); }
  let far = length(o.p); let sun = max(dot(n, F.sun.xyz), 0.0); let light = vec3f(1.0, 0.92, 0.8) * 2.2 * sun + mix(vec3f(0.24, 0.17, 0.13), vec3f(0.24, 0.31, 0.43), 0.5 + 0.5 * n.y);
  return shown(mix(c * light, sky(normalize(vec3f(o.p.x, abs(o.p.y) * 0.2, o.p.z))), 1.0 - exp(-far / 30000.0)));
}
struct Line { @builtin(position) at: vec4f, @location(0) see: f32 };
@vertex fn wire(@location(0) q: vec3f) -> Line { let p = q - F.eye.xyz; var o: Line; o.at = F.view * vec4f(p, 1.0); o.see = clamp(260.0 / length(p), 0.12, 0.9); return o; }
@fragment fn dark(o: Line) -> @location(0) vec4f { return vec4f(0.1, 0.1, 0.11, o.see); }
struct Back { @builtin(position) at: vec4f, @location(0) d: vec3f };
@vertex fn behind(@builtin(vertex_index) i: u32) -> Back { let q = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0); var o: Back; o.at = vec4f(q, 0.0, 1.0); o.d = F.ahead.xyz + F.right.xyz * q.x + F.up.xyz * q.y; return o; }
@fragment fn air(o: Back) -> @location(0) vec4f { return shown(sky(normalize(o.d))); }
`;

const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const SUN = unit([-0.5, 0.66, 0.42]);

/** Which copies are drawn: `squares`: a chunk list for each copy of each square; `from`: from how far off each copy is shown. Pure, for a test. */
export function levelFor(d, from) { let l = 0; while (l + 1 < from.length && d >= from[l + 1]) l++; return l; }
export function strideFor(d, step) { let s = 0; while (s + 1 < STRIDES.length && STRIDES[s + 1] * step <= d / FINE * 2) s++; return s; }
const away = (e, lo, hi) => { const x = Math.max(lo[0] - e[0], 0, e[0] - hi[0]), y = Math.max(lo[1] - e[1], 0, e[1] - hi[1]), z = Math.max(lo[2] - e[2], 0, e[2] - hi[2]); return Math.sqrt(x * x + y * y + z * z); };

export async function openSmallView({ canvas, onFail, base = new URL('./world/', import.meta.url).href } = {}) {
  if (!canvas || typeof onFail !== 'function') throw new Error('smallview: needs a canvas and onFail'); if (typeof navigator === 'undefined' || !navigator.gpu) throw new Error('this window has no WebGPU');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!adapter) throw new Error('WebGPU found no graphics adapter'); if (!adapter.features.has('texture-compression-bc')) throw new Error('this graphics adapter cannot read the land\'s picture (no BC textures)');
  const device = await adapter.requestDevice({ requiredFeatures: ['texture-compression-bc'], requiredLimits: { maxBufferSize: adapter.limits.maxBufferSize, maxStorageBufferBindingSize: adapter.limits.maxStorageBufferBindingSize } });
  let closed = false, opened = false, depth = null, picture = null, land = null, worker = null, own = 0, lose; const lost = new Promise((_, no) => { lose = no; }), held = []; lost.catch(() => {});
  device.lost.then((info) => { if (closed) return; const e = new Error(`the graphics device was lost (${info.message || info.reason})`); if (opened) onFail(e); else lose(e); });
  const dispose = () => { if (closed) return; closed = true; if (worker) worker.terminate(); if (depth) depth.dispose(); for (const h of held) h.destroy(); if (screen) for (const t of [screen.colour, screen.depth]) t.destroy(); context.unconfigure(); device.destroy(); };
  const context = canvas.getContext('webgpu'), format = navigator.gpu.getPreferredCanvasFormat(); let screen = null; context.configure({ device, format, alphaMode: 'opaque' });
  const breathe = () => new Promise((r) => setTimeout(r));
  // onto the card a slice at a time, so that no frame waits for all of it
  const buffer = async (data, usage) => { const b = device.createBuffer({ size: Math.max(16, (data.byteLength + 3) & ~3), usage: usage | GPUBufferUsage.COPY_DST }); held.push(b); own += b.size; for (let o = 0; o < data.byteLength; o += SLICE) { if (closed) break; device.queue.writeBuffer(b, o, data.buffer, data.byteOffset + o, Math.min(SLICE, data.byteLength - o + 3 & ~3)); await breathe(); } return b; };

  const open = async () => {
    const made = await new Promise((yes, no) => { worker = new Worker(new URL('./smallworker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => (data.wrong ? no(new Error(data.wrong)) : yes(data.made)); worker.onerror = (e) => no(new Error(e.message || 'the small map could not be opened')); worker.postMessage({ small: base, land: HALVES.map((n) => new URL(`../home/world/outside/${n}`, import.meta.url).href) }); }); worker.terminate(); worker = null; if (closed) return null;
    const { chunks, tiles, head } = made, module = device.createShaderModule({ label: 'small-map', code: WGSL }), U = GPUBufferUsage;
    // a row each for the tiles, then for the chunks
    const rows = new Float32Array(8 * (tiles.length + chunks.length)); tiles.forEach((t, i) => rows.set([t.x0, t.z0, t.step], 8 * i)); chunks.forEach((c, i) => { c.row = tiles.length + i; rows.set([...c.at, c.step, c.kind], 8 * c.row); });
    const frame = device.createBuffer({ size: 144, usage: U.UNIFORM | U.COPY_DST }); held.push(frame);
    const all = { frame, rows: await buffer(rows, U.STORAGE), heights: await buffer(made.heights, U.STORAGE), points: await buffer(made.vertices, U.VERTEX), index: await buffer(made.index, U.INDEX), lines: await buffer(made.lines, U.VERTEX), strides: [] };
    for (const s of STRIDES) { const ix = indexFor(s); all.strides.push({ buffer: await buffer(ix, U.INDEX), count: ix.length }); }
    const { side, copies } = head.picture, texture = device.createTexture({ size: [side, side], format: 'bc7-rgba-unorm-srgb', mipLevelCount: copies, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST }); held.push(texture); for (let l = 0, o = 0, n = side; l < copies; l++, n >>= 1) { const wide = Math.max(4, n), row = wide / 4 * 16, size = row * wide / 4; device.queue.writeTexture({ texture, mipLevel: l }, made.picture, { offset: o, bytesPerRow: row }, [wide, wide]); o += size; own += size; await breathe(); }
    const S = GPUShaderStage, layout = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: S.VERTEX | S.FRAGMENT, buffer: {} }, { binding: 1, visibility: S.VERTEX, buffer: { type: 'read-only-storage' } }, { binding: 2, visibility: S.VERTEX, buffer: { type: 'read-only-storage' } }, { binding: 3, visibility: S.FRAGMENT, texture: {} }, { binding: 4, visibility: S.FRAGMENT, sampler: {} }] });
    all.bound = device.createBindGroup({ layout, entries: [{ binding: 0, resource: { buffer: frame } }, { binding: 1, resource: { buffer: all.rows } }, { binding: 2, resource: { buffer: all.heights } }, { binding: 3, resource: texture.createView() }, { binding: 4, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 8 }) }] });
    const pipe = (vs, fs, buffers, topology, { compare = 'greater', write = true, blend } = {}) => device.createRenderPipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }), vertex: { module, entryPoint: vs, buffers }, fragment: { module, entryPoint: fs, targets: [{ format, ...(blend ? { blend } : {}) }] }, primitive: { topology, cullMode: 'none' }, depthStencil: { format: 'depth32float', depthWriteEnabled: write, depthCompare: compare }, multisample: { count: SAMPLES } });
    const over = { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
    [all.thing, all.ground, all.wire, all.air] = await Promise.all([pipe('thing', 'lit', [{ arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: 'uint16x4' }] }], 'triangle-list'), pipe('ground', 'lit', [], 'triangle-list'), pipe('wire', 'dark', [{ arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }], 'line-list', { write: false, blend: over }), pipe('behind', 'air', [], 'triangle-list', { compare: 'equal', write: false })]);
    // the squares, each with its copies
    const by = new Map(); for (const c of chunks) { if (c.kind === KIND.land) continue; let q = by.get(c.square); if (!q) by.set(c.square, q = { lo: [...c.lo], hi: [...c.hi], copies: head.levels.map(() => []) }); for (let k = 0; k < 3; k++) { q.lo[k] = Math.min(q.lo[k], c.lo[k]); q.hi[k] = Math.max(q.hi[k], c.hi[k]); } q.copies[c.level].push(c); }
    Object.assign(all, { tiles, mouths: chunks.filter((c) => c.kind === KIND.land), squares: [...by.values()], from: head.levels, wires: made.lines.length / 3 }); depth = openWorldDepth({ device, turned: true });
    setTimeout(() => { if (!closed) land = parseLand(made.land); }, 300);   // (the page's own copy, for the ground under a click: sorted once the first picture stands)
    return all;
  };
  let M; try { M = await Promise.race([open(), lost]); } catch (e) { dispose(); throw e; } if (!M) throw new Error('the world was taken away'); opened = true;

  const target = (w, h) => { if (screen && screen.w === w && screen.h === h) return; if (screen) for (const t of [screen.colour, screen.depth]) t.destroy(); if (canvas.width !== w) canvas.width = w; if (canvas.height !== h) canvas.height = h;
    const make = (f, usage) => device.createTexture({ size: [w, h], sampleCount: SAMPLES, format: f, usage }), colour = make(format, GPUTextureUsage.RENDER_ATTACHMENT), deep = make('depth32float', GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING); screen = { w, h, colour, depth: deep, colourView: colour.createView(), depthView: deep.createView() }; };
  let was = '', draws = 0, calls = 0, triangles = 0; const numbers = new Float32Array(36);
  function draw(pose, w, h) {
    if (closed) throw new Error('smallview: drawn after it was disposed'); if (!(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0)) throw new Error(`smallview: a canvas of ${w} x ${h} cannot be drawn`); if (![...pose.eye, ...pose.target, ...pose.up, pose.fov].every(Number.isFinite)) throw new Error('smallview: the camera pose is not finite');
    const key = [...pose.eye, ...pose.target, ...pose.up, pose.fov, pose.far || 0, w, h].join(' '); if (key === was) return; was = key; target(w, h);
    // the view of math.js viewProj, about the eye, its depth turned round
    const e = pose.eye, b = unit(sub(e, pose.target)), r = unit(cross(pose.up, b)), u = cross(b, r), f = 1 / Math.tan(pose.fov / 2), g = f * h / w, far = Math.max(FAR, pose.far || 0), A = NEAR / (far - NEAR), B = far * NEAR / (far - NEAR);
    numbers.set([g * r[0], f * u[0], A * b[0], -b[0], g * r[1], f * u[1], A * b[1], -b[1], g * r[2], f * u[2], A * b[2], -b[2], 0, 0, B, 0, ...e, 0, ...SUN, 0, ...r.map((v) => v / g), 0, ...u.map((v) => v / f), 0, ...b.map((v) => -v), 0]); device.queue.writeBuffer(M.frame, 0, numbers);
    // four sides of the view: what lies wholly beyond one of them is not drawn
    const sides = [[1, g, r], [-1, g, r], [1, f, u], [-1, f, u]].map(([s, k, a]) => [0, 1, 2].map((c) => -b[c] + s * k * a[c])), seen = (lo, hi) => { for (const s of sides) if (s[0] * ((s[0] > 0 ? hi[0] : lo[0]) - e[0]) + s[1] * ((s[1] > 0 ? hi[1] : lo[1]) - e[1]) + s[2] * ((s[2] > 0 ? hi[2] : lo[2]) - e[2]) < 0) return false; return true; };
    const encoder = device.createCommandEncoder(), pass = encoder.beginRenderPass({ colorAttachments: [{ view: screen.colourView, resolveTarget: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'discard', clearValue: [0, 0, 0, 1] }], depthStencilAttachment: { view: screen.depthView, depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 } });
    calls = 0; triangles = 0; pass.setBindGroup(0, M.bound);
    pass.setPipeline(M.thing); pass.setVertexBuffer(0, M.points); pass.setIndexBuffer(M.index, 'uint16');
    for (const q of M.squares) { if (!seen(q.lo, q.hi)) continue; for (const c of q.copies[levelFor(away(e, q.lo, q.hi), M.from)]) if (seen(c.lo, c.hi)) { pass.drawIndexed(c.count, 1, c.from, c.first, c.row); calls++; triangles += c.count / 3; } }
    for (const c of M.mouths) if (seen(c.lo, c.hi)) { pass.drawIndexed(c.count, 1, c.from, c.first, c.row); calls++; triangles += c.count / 3; }
    pass.setPipeline(M.ground); const by = M.strides.map(() => []); M.tiles.forEach((t, i) => { if (t.hole) return; const lo = [t.x0, t.lo, t.z0], hi = [t.x0 + t.size, t.hi, t.z0 + t.size]; if (seen(lo, hi)) by[strideFor(away(e, lo, hi), t.step)].push(i); });
    by.forEach((l, s) => { if (!l.length) return; pass.setIndexBuffer(M.strides[s].buffer, 'uint16'); for (const i of l) { pass.drawIndexed(M.strides[s].count, 1, 0, 0, i + 4096 * STRIDES[s]); calls++; triangles += M.strides[s].count / 3; } });
    pass.setPipeline(M.air); pass.draw(3); pass.setPipeline(M.wire); pass.setVertexBuffer(0, M.lines); pass.draw(M.wires); pass.end(); device.queue.submit([encoder.finish()]); draws++;
    depth.take(screen.depth, w, h); picture = { canvas: depth.canvas };
  }
  return { first: FIRST, draw, depthTiles: () => [], depthPicture: () => picture, land: () => land, state: () => ({ settled: true, draws, calls, triangles, megabytes: own / 1e6 }), dispose };
}
