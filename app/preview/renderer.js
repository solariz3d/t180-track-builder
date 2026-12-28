// renderer.js: draws the track batches (app/preview/batches.js) with WebGL. Started from blackbox's renderer
// (ui/glcore.js): a shader that fails to compile says so loudly instead of leaving a silent black canvas, and the camera
// math is column-major (app/camera/math.js). The track only: no environment. The ground grid at y = 0 and the
// head marker are editor UI, not scenery. A skin may name a SKY (below), drawn at infinity behind the track.
// THE AC LOOK started from the same blackbox files: ui/glcore.js's per-material uniforms (ksSpecular /
// ksSpecularEXP / ksEmissive / ksAlphaRef from the kn5, a hemisphere ambient, the eye for the half vector) and ui/kn5.js's
// reading of the property block (ten floats, A B C D); the lighting itself is actools' (app/preview/acshaders.js).
//
//   const r = createRenderer(gl)            gl: a WebGL1 or WebGL2 context
//   r.draw(batches, pose, { width, height }, extras)      pose from app/camera/cameras.js ({ eye, target, up, fov, far? })
//       extras = { grid, marker, ghost, lines = true, overlay }   grid / marker from look.js (world lines); ghost = batches drawn
//                                                         see-through, with their own lines, after the placed track;
//                                                         overlay = [{ positions (world line pairs), colour, alpha? }] drawn last,
//                                                         over everything (the mirror ghost)
//       extras.reference = { batches: [{ positions, normals, indices }], edges, model, colour?, alpha? }   ANOTHER TRACK'S ROAD
//                   (src/reference/ribbon.js), drawn see-through BEFORE the placed road, depth-tested and writing no depth, so the
//                   user's road is drawn over it wherever the two overlap on screen and the reference never hides or tints it; `model` places
//                   it (row-vector, no scale); its colour is the skin's --reference token (themeFrom), else REFERENCE.colour
//       extras.look = 'ac' (the default) with extras.materialOf(batch) -> the EXPORTED material ({ name, shader, props,
//                   samplers, alphaTested }) and extras.textures (a Map, texture file -> { width, height, rgba }): each
//                   batch is drawn with its AC shader (acshaders.js, the Ms-PL port) and the uniforms aclook.js
//                   uniformsFor gives, under aclook.js's ONE reference light. look 'words', or no materialOf, draws the
//                   per-word colours instead. A sampler whose texture is not in extras.textures gets one white texel.
//   r.setTheme({ sky, fog, edge, tie, grid, skyStyle, skyA, skyB, skyC, vignette })   a skin's 3D colours, its sky and its vignette (themeFrom(tokens) reads them)
//   extras.edge = { batches, materialOf, far }   THE EDGE: the export's apron, join and underside skin as app/preview/edgelayer.js hands them (world space, merged
//                   as the kn5 holds them), drawn after the placed road, each batch its own chunk, whole and without road lines, where its box is nearer than `far`
//                   to the eye (none beyond; no `far`, all). In the 'ac' look edge.materialOf(batch) gives its exported material; in 'words', the batch's colour
//   extras.world = { tiles: [{ positions, indices, model, lo, hi }], picture? }   ANOTHER CANVAS UNDER THIS ONE draws a land and its sky (app/preview/smallview.js, ownworld.js): this one is cleared to nothing,
//                   draws no sky, vignette or fog of its own, and lays the tiles' surface down as DEPTH ONLY first, so rock hides the road and the road hides rock. Left out, every
//                   call is as before. `lo` and `hi` are a tile's box in the world: one outside the view is passed over, its buffers kept
//   extras.time = seconds, for the sky's drift (the preview hands 0 under prefers-reduced-motion)
//   r.stats()  -> { uploads, buffers, draws, lines, acDraws, textures, chunks, coarse, triangles }      uploads = bufferData + texImage2D calls;
//                 chunks = the placed track's merged chunks drawn last frame (CHUNKS below); coarse = how many of the draws were thinned (LOD_NEAR below);
//                 triangles = the surface triangles drawn last frame (the edge's included); edge = the edge's chunks drawn last frame (extras.edge below)
//   createRenderer(gl, { chunkVertices })   the most vertices in one chunk (default and maximum 65,535: Uint16 indices)
//   r.dispose()
//
// LIGHT: the lighting is look.js `shade`, compiled into the fragment shader from the same constants, so a
// floor, a bank and a wall of one colour read as different surfaces. The ROAD LINES (edges, centre, ties across) come
// from look.js `linesFor`, in each cell's own frame, drawn with its model matrix.
//
// GPU BUFFERS ARE KEYED BY THE ARRAY OBJECT (since 2026-10-13 the arrays are the merged CHUNKS' arrays, below). The geometry hands the same Float32Array back for a piece it did not
// rebuild (extendMesh keeps old pieces, sculptMesh keeps pieces that only moved), and linesFor memoises by that array,
// so those cost no upload; only arrays new in this frame are uploaded, and arrays no longer drawn are deleted after the
// frame. Since the CHUNKS (below) a drag that sculpts one word re-merges and uploads the chunks holding its cells and every
// chunk it MOVED (a chunk is baked to world space, so a piece that only moved is new geometry to the GPU); chunks before
// the edit, and every chunk after an extend but the last, upload nothing.
'use strict';

const M = require('../camera/math.js');
const { LIGHT, linesFor, tangentsFor } = require('./look.js');
const AC = require('./acshaders.js');
const ACLOOK = require('./aclook.js');
const SKY = require('./sky/index.js');

const v3 = (v) => `vec3(${v.map((x) => x.toFixed(6)).join(', ')})`;
const VS = `
attribute vec3 aPos; attribute vec3 aNrm;
uniform mat4 uVP; uniform mat4 uModel;
varying vec3 vN; varying float vDepth;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  vN = mat3(uModel) * aNrm;
  gl_Position = uVP * w;
  vDepth = gl_Position.w;
}`;
/* look.js shade(), line for line: two-sided (flip a normal that faces away from both lights), then ambient + key + fill */
const FS = `
precision mediump float;
varying vec3 vN; varying float vDepth;
uniform vec3 uColour; uniform float uAlpha; uniform vec3 uFog; uniform float uFogDensity;
void main(){
  vec3 n = normalize(vN);
  vec3 key = ${v3(LIGHT.key)}; vec3 fill = ${v3(LIGHT.fill)};
  if (dot(n, key) < 0.0 && dot(n, fill) < 0.0) n = -n;
  float lit = ${LIGHT.ambient.toFixed(6)} + ${LIGHT.keyK.toFixed(6)} * max(dot(n, key), 0.0) + ${LIGHT.fillK.toFixed(6)} * max(dot(n, fill), 0.0);
  float fog = clamp(exp(-uFogDensity * vDepth), 0.0, 1.0);
  gl_FragColor = vec4(mix(uFog, uColour * lit, fog), uAlpha);
}`;
// (a reported case: the white lines looked glitchy in the previewer): a line is lifted 3 cm along the road's normal (look.js LIFT), and seen
// nearly edge-on (a camera low over a long road, or a bump's tilted rows) those 3 cm part line and road by under a millimetre along the view ray, below what the
// depth buffer tells apart at 150 m, so the lines came out dashed. Each line vertex is pulled toward the camera by LINE_BIAS in normalised depth (z -= LINE_BIAS w):
// with the near plane at 0.5 m (app/camera/math.js) that is LINE_BIAS d² metres at distance d (2 mm at 10 m, 7 cm at 60 m, 45 cm at 150 m, 20 m at 1 km), growing
// as the depth buffer's own steps do, so the lines stay on top of their road at any range, and a crest more than that in front of a line still hides it (checked
// at 0, 2e-6, 2e-5 and 2e-4 on a 1 m bump seen from 1 m up: no line shows past the crest at any of them; 2e-6 changed almost nothing, 2e-4 drew ties through the road's side)
const LINE_BIAS = 2e-5;
const LVS = `
attribute vec3 aPos;
uniform mat4 uVP; uniform mat4 uModel;
varying float vDepth;
void main(){ gl_Position = uVP * uModel * vec4(aPos, 1.0); vDepth = gl_Position.w; gl_Position.z -= ${LINE_BIAS.toExponential()} * gl_Position.w; }`;
const LFS = `
precision mediump float;
varying float vDepth;
uniform vec3 uColour; uniform float uAlpha; uniform vec3 uFog; uniform float uFogDensity; uniform vec2 uFade;
/* uFade = (near, far): the line fades out between them (D179: ties at a distance); far <= near: no fade */
void main(){ float fog = clamp(exp(-uFogDensity * vDepth), 0.0, 1.0); float f = uFade.y > uFade.x ? clamp((uFade.y - vDepth) / (uFade.y - uFade.x), 0.0, 1.0) : 1.0; gl_FragColor = vec4(mix(uFog, uColour, fog), uAlpha * f); }`;

// THE SKY: the skin's sky stays put in the world as you move around, and does not follow the camera. A full-screen pass
// drawn after the clear and before everything else, without depth: each pixel's ray is the camera's ROTATION only (skyBasis, from the inverse of the
// view-projection with the eye at the origin), so turning moves the sky across the screen and moving or zooming does not. The pattern is the skin's style
// (app/preview/sky/<style>.js: vec3 skyPattern(vec3 dir, float t)); 'none' draws no pass, which is today's frame call for call.
// The pass breaks its own 8-bit banding. A long, slow gradient written to 8 bits per channel shows as steps (down a column of open sky, one colour
// ran up to 174 px); the pass adds a 4x4 ordered (Bayer) offset on the pixel, half a step either way of one 8-bit step, so the steps break into a
// screen too fine to see. It is a fix, not a look: the quiet band near the horizon moves by at most 0.009 of its ratio to the fog
// (app/test/sky-dither.test.js). The pattern is the pass's own (pass_bayer2/4), so every style gets it and none carries a copy.
// The index is built from small whole numbers only (each pixel's x and y mod 4: pass_bayer2 is the 2x2 index 0, 2, 3, 1, and the 4x4 is four times the
// low bits' index plus the high bits'), because a form with the row squared lost levels in float32 above about 2,364 px (found in review); and it is
// centred, (k + 0.5) / 16 for k = 0..15, so the offset runs from -15/32 to +15/32 of a step and averages zero. Under the view's vignette (THE VIGNETTE
// below) the offset is doubled, one step either way: at half a step a slow gradient still holds one value for up to 10 rows wherever it sits away from
// a rounding edge, and the darkening made those read as rings; at a step either way every 4 rows of a column cross an edge (app/test/vignette-page.test.js).
// Outside it the pass is as it was, so the stars keep their crisp half-peak width (app/test/sky-crisp.test.js; a step everywhere widened them to 2.5 px).
const PASS_BAYER = `float pass_bayer2(vec2 p){ return 2.0 * mod(p.x + p.y, 2.0) + p.y; }
float pass_bayer4(vec2 a){ vec2 p = mod(floor(a), 4.0), lo = mod(p, 2.0); return (4.0 * pass_bayer2(lo) + pass_bayer2(floor(p * 0.5)) + 0.5) / 16.0; }
`;
// the vignette's darkening at a pixel (THE VIGNETTE below): 0 inside the clear ellipse, up to 0.55 at its edge and beyond
const VIGNETTE_K = `float vig_k(vec2 f, vec2 size){ vec2 d = (f / size - vec2(0.55, 0.62)) / vec2(1.2, 0.9); return 0.55 * clamp((length(d) - 0.55) / 0.45, 0.0, 1.0); }
`;
const SKY_VS = `
attribute vec2 aPos;
uniform vec3 uFwd; uniform vec3 uRight; uniform vec3 uUp;
varying vec3 vRay;
void main(){ vRay = uFwd + aPos.x * uRight + aPos.y * uUp; gl_Position = vec4(aPos, 0.0, 1.0); }`;
const skyFS = (pattern) => `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec3 vRay;
uniform vec3 uSky; uniform vec3 uSkyA; uniform vec3 uSkyB; uniform vec3 uSkyC; uniform float uTime; uniform float uPx; uniform float uVig; uniform vec2 uSize;
${pattern}
${PASS_BAYER}${VIGNETTE_K}void main(){ float k = uVig * vig_k(gl_FragCoord.xy, uSize); vec3 c = clamp(skyPattern(normalize(vRay), uTime), 0.0, 1.0) * (1.0 - k);
  if (k > 0.0) c += (pass_bayer4(gl_FragCoord.xy) - 0.5) / 255.0;   // under the vignette the offset is doubled, one step either way (THE VIGNETTE)
  gl_FragColor = vec4(clamp(c + (pass_bayer4(gl_FragCoord.xy) - 0.5) / 255.0, 0.0, 1.0), 1.0); }`;
const SKY_STRIP = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
// THE VIGNETTE (a reported case, 2026-11-02: a render artifact that stayed on the screen wherever the camera went). The soft
// darkening toward the view's edges was a CSS radial-gradient on #preview::after, which the page composites in 8 bits with no dither, so over a dark sky
// it showed as concentric steps pinned to the screen. Its shape is kept (vig_k: the old gradient's centre 55% across and 38% down, radii 120% of the
// width and 90% of the height, clear to 55% of the way, then darkening linearly to 0.55 at 100%), and it is now applied where the final colour is
// written, BEFORE that colour is dithered: the sky pass multiplies its colour by 1 - vig_k and then adds its ordered dither, and with no sky a backdrop
// pass does the same for the clear colour. A first version drew it as one blended pass over the finished frame, with the dither in its colour; the
// blend rounds the scaled frame to 8 bits with nothing to break it (the dither it added was itself rounded to 0 or 1 step), so the mean still stepped
// (the real page, column x 1700: 6 steps; app/test/vignette-page.test.js). That blend is kept only for what is drawn ON the background (the road, its
// lines), where a surface's own shading hides it: a quad at depth 0.9999 tested GREATER lands where something nearer was drawn, never on the sky.
// A skin names it with --vignette (on unless it says none: Skyline's light sky keeps it off, as the page did); a renderer never told draws none.
const VIGNETTE_VS = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.9999, 1.0); }`;
const VIGNETTE_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uSize;
${VIGNETTE_K}void main(){ gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - vig_k(gl_FragCoord.xy, uSize)); }`;
// another renderer's depth, a picture of it: red, green and blue its high, middle and low byte (app/preview/worlddepth.js), its first row the top one
const DEEP_VS = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;
const DEEP_FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uMap; uniform float uPull; out vec4 colour;
void main(){
  ivec2 size = textureSize(uMap, 0), at = ivec2(gl_FragCoord.xy); vec3 b = floor(texelFetch(uMap, ivec2(at.x, size.y - 1 - at.y), 0).rgb * 255.0 + 0.5);
  gl_FragDepth = (b.r * 65536.0 + b.g * 256.0 + b.b) / 16777215.0 - uPull; colour = vec4(0.0);
}`;
// the backdrop with no sky: the clear colour, darkened and dithered as the sky pass is
const BACKDROP_VS = `attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;
const BACKDROP_FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uSky; uniform vec2 uSize;
${PASS_BAYER}${VIGNETTE_K}void main(){ float k = vig_k(gl_FragCoord.xy, uSize); if (k <= 0.0) discard;   // the clear colour itself where nothing darkens
  vec3 c = uSky * (1.0 - k); gl_FragColor = vec4(clamp((pass_bayer4(gl_FragCoord.xy) - 0.5) / 127.5 + c, 0.0, 1.0), 1.0); }`;
const VIGNETTES = ['on', 'none'];
/** The inverse of a column-major 4×4 (cofactors); a singular matrix throws. */
function invert4(m) {
  const o = new Array(16);
  o[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
  o[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
  o[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
  o[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
  o[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
  o[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
  o[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
  o[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
  o[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
  o[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
  o[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
  o[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
  o[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
  o[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
  o[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
  o[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
  const det = m[0] * o[0] + m[1] * o[4] + m[2] * o[8] + m[3] * o[12];
  if (!det) throw new Error('renderer: the view-projection has no inverse');
  return o.map((v) => v / det);
}
/** The sky's rays for a pose: { fwd, right, up }, so the ray at ndc (x, y) is fwd + x·right + y·up (fwd unit length). The eye is put at the origin
 *  first, so only the camera's rotation (and its fov and aspect) counts; each ray is the far-plane point the inverse view-projection gives. */
function skyBasis(pose, aspect) {
  const inv = invert4(M.viewProj({ ...pose, eye: [0, 0, 0], target: pose.target.map((v, i) => v - pose.eye[i]) }, aspect));
  const ray = (x, y) => { const p = M.apply(inv, [x, y, 1]); return [p[0] / p[3], p[1] / p[3], p[2] / p[3]]; };
  const c = ray(0, 0), r = ray(1, 0), u = ray(0, 1), s = 1 / Math.hypot(c[0], c[1], c[2]);
  return { fwd: c.map((v) => v * s), right: r.map((v, i) => (v - c[i]) * s), up: u.map((v, i) => (v - c[i]) * s) };
}

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

// CHUNKS (the preview was laggy on ELYSIUM, 24 km). A batch is one ~2 m cell, so a long
// track was 12,069 surface draws and 24,233 line draws a frame: 11 fps on an RTX 5080, ~87 ms of JS per frame issuing
// them. Consecutive batches drawn alike (one material, or one colour) are now MERGED into a
// chunk of at most CHUNK_V vertices, baked to world space with each batch's own model matrix (the same arithmetic the
// shaders did with uModel), and the chunk is drawn once with the identity. ELYSIUM: 42 chunks, merged in ~80 ms.
// A chunk is kept while its batches are the same arrays under the same matrices, so an extend re-merges only the chunk at
// the end, and a sculpt the chunks it touched or moved; a chunk no longer drawn is dropped with its buffers (gen sweep).
const CHUNK_V = 65535;   // Uint16 indices
const colourKey = (b) => (b.colour ? b.colour.join(',') : '');   // the 'words' look: one colour per chunk
const sameModel = (a, b) => { for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false; return true; };
function bakePoints(dst, at, src, M, w) {   // world = local · M (row-vector; column-major GL reading), w = 1 points, 0 directions
  for (let k = 0; k < src.length; k += 3) {
    const x = src[k], y = src[k + 1], z = src[k + 2], o = at + k;
    dst[o] = x * M[0] + y * M[4] + z * M[8] + w * M[12]; dst[o + 1] = x * M[1] + y * M[5] + z * M[9] + w * M[13]; dst[o + 2] = x * M[2] + y * M[6] + z * M[10] + w * M[14];
  }
}
/** Consecutive batches with one `keyOf` value, at most CHUNK_V vertices each (a batch larger than that is a chunk alone). */
function groupBatches(batches, keyOf, maxV = CHUNK_V) {
  const out = []; let cur = null;
  for (const b of batches) {
    const k = keyOf(b), nv = b.positions.length / 3;
    const moved = !!b.xform;   // a batch MOVED as one piece (its xform) is never merged with one that is not, so the chunk keeps its baked arrays and is drawn under the move
    if (!cur || cur.key !== k || cur.moved !== moved || cur.nv + nv > maxV) { cur = { key: k, moved, list: [], nv: 0 }; out.push(cur); }
    cur.list.push(b); cur.nv += nv;
  }
  return out;
}
/** A chunk's merged arrays: positions, normals, uvs (when every batch has them), indices; tangents and lines on first use. */
function mergeChunk(g) {
  let ni = 0; for (const b of g.list) ni += b.indices.length;
  const P = new Float32Array(g.nv * 3), N = new Float32Array(g.nv * 3), I = new Uint16Array(ni), withUv = g.list.every((b) => b.uvs);
  const U = withUv ? new Float32Array(g.nv * 2) : null;
  let v = 0, i = 0;
  for (const b of g.list) {
    bakePoints(P, v * 3, b.positions, b.model, 1); bakePoints(N, v * 3, b.normals, b.model, 0);
    if (U) U.set(b.uvs, v * 2);
    const ix = b.indices; for (let k = 0; k < ix.length; k++) I[i + k] = ix[k] + v;
    i += ix.length; v += b.positions.length / 3;
  }
  return { positions: P, normals: N, uvs: U, indices: I, model: IDENTITY, key: g.list[0].key, list: g.list, members: g.list.map((b) => ({ p: b.positions, n: b.normals, u: b.uvs, i: b.indices, m: Array.from(b.model) })) };
}
function chunkTangents(c) {
  if (!c.tangents) { c.tangents = new Float32Array(c.positions.length); let at = 0; for (const b of c.list) { bakePoints(c.tangents, at, tangentsFor(b), b.model, 0); at += b.positions.length; } }
  return c.tangents;
}
function chunkLines(c) {
  if (c.lines === undefined) {
    const parts = c.list.map((b) => [b, linesFor(b)]).filter(([, L]) => L);
    if (!parts.length) c.lines = null;
    else {
      const join = (k) => { const out = new Float32Array(parts.reduce((a, [, L]) => a + L[k].length, 0)); let at = 0; for (const [b, L] of parts) { bakePoints(out, at, L[k], b.model, 1); at += L[k].length; } return out; };
      c.lines = { edges: join('edges'), ties: join('ties') };
    }
  }
  return c.lines;
}
// (a sculpt drag moves the road after the brushed stretch as one piece, app/preview/trackmodel.js): a batch may carry `xform`, a rigid move of the whole road after
// the window (row-vector, world = local · model · xform). Its chunk is baked with the batch's own placed matrix as always, so it is reused from one step to the next, and only
// the matrix it is drawn under changes: re-baking every chunk of a 10 km lap's moved road on every step was most of a drag frame (2026-10-20, a page profile of a sculpt drag on a 10 km lap)
const chunkModel = (c) => (c.list && c.list[0] && c.list[0].xform) || c.model;
// THE COARSE ROAD FAR AWAY (the preview need not draw the track at full fidelity until it is exported, which eases the strain on the
// preview). With `lod` asked for (the preview's placed track), a chunk whose nearest point is LOD_NEAR m or more from the eye is drawn from a THINNED index list over
// its own vertices: in each cell every LOD_STEP[level]-th row and column, and always the first and last of each (the cell's ends and the road's two rims), so the road keeps
// its outline and meets the next cell where it did. A chunk nearer than LOD_NEAR, a moved chunk (a drag's window) and the ghost are drawn whole: the triangles the
// export meshes. Only what is drawn changes: the vertices, the mesh, the path, the checker and the readouts are the same objects as before. The ties fade out by
// TIE_FADE[1] m, so a chunk wholly beyond it draws no ties (the same picture, fewer lines).
const LOD_NEAR = 200, LOD_FAR = 800;
const LOD_STEP = Object.freeze([null, Object.freeze({ rows: 2, cols: 3 }), Object.freeze({ rows: 4, cols: 6 })]);
/** The world box of a chunk's baked positions (once per chunk). */
function chunkBox(c) {
  if (!c.box) {
    const P = c.positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < P.length; k += 3) for (let d = 0; d < 3; d++) { const v = P[k + d]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; }
    c.box = { lo, hi };
  }
  return c.box;
}
/** How far the eye is from a chunk's box, in metres (0 inside it). */
function boxDistance(c, eye) {
  const { lo, hi } = chunkBox(c); let s = 0;
  for (let d = 0; d < 3; d++) { const v = eye[d] < lo[d] ? lo[d] - eye[d] : eye[d] > hi[d] ? eye[d] - hi[d] : 0; s += v * v; }
  return Math.sqrt(s);
}
const pick = (n, step) => { const out = []; for (let i = 0; i < n; i += step) out.push(i); if (out[out.length - 1] !== n - 1) out.push(n - 1); return out; };
/** The thinned index list of chunk c at a level (1 or 2), made once. A cell is thinned when it is a grid of rows by `cols` vertices meshed as quads (mesh.js meshPiece);
 *  anything else in the chunk (a seam's zipper, a batch with no grid) keeps its own triangles. */
function coarseIndices(c, level) {
  if (!c.lod) c.lod = [];
  if (c.lod[level]) return c.lod[level];
  const st = LOD_STEP[level], out = []; let v = 0;
  for (const b of c.list) {
    const nv = b.positions.length / 3, K = b.cols, R = K > 1 ? nv / K : 0;
    if (!b.seam && Number.isInteger(R) && R >= 2 && b.indices.length === (R - 1) * (K - 1) * 6) {
      const rows = pick(R, st.rows), cols = pick(K, st.cols);
      for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < cols.length; j++) {
        const A = v + rows[i] * K + cols[j], B = v + rows[i] * K + cols[j + 1], C = v + rows[i + 1] * K + cols[j], D = v + rows[i + 1] * K + cols[j + 1];
        out.push(A, C, B, B, C, D);   // wound as the mesh's own quads (A, C, B) and (B, C, D)
      }
    } else for (let k = 0; k < b.indices.length; k++) out.push(b.indices[k] + v);
    v += nv;
  }
  return (c.lod[level] = Uint16Array.from(out));
}
/** The level a chunk is drawn at from `eye`: 0 (whole) near, 1, 2 far; always 0 for a moved chunk. */
const levelOf = (c, eye) => { if (!eye || chunkModel(c) !== c.model) return 0; const d = boxDistance(c, eye); return d < LOD_NEAR ? 0 : d < LOD_FAR ? 1 : 2; };
const COLOURS = Object.freeze({ edge: [0.93, 0.93, 0.88], tie: [0.06, 0.07, 0.09], grid: [0.2, 0.23, 0.28], marker: [1.0, 0.62, 0.15], ghost: [0.73, 0.66, 1.0] });   // 2026-10-14, Sigil: the accent violet (#b9a8ff); was sky blue, which tinted the whole view
const GHOST_ALPHA = 0.42;
// the reference track's shadow: a cool teal, apart from the ghost's violet and the road's grey, faint, with brighter edges so its outline reads from overhead
const REFERENCE = Object.freeze({ colour: [0.42, 0.98, 0.90], alpha: 0.45, edgeAlpha: 1 });
// From a usability pass: the ties are one near-black line per station; from overhead or far
// away they outnumber the pixels and hatch the lit road dark (measured: 42–51% of the overhead's drawn pixels near-black),
// so they fade out between 60 and 250 m (the edges stay). And the canvas is cleared darker than the FOG colour: surfaces
// facing away from the sun (a tube's ceiling, L* about 14) were only ΔE00 about 6 from a background that was the fog colour.
// The fog colour itself is part of the look and is unchanged (src/lookmatch/raster.js uses the same).
const TIE_FADE = Object.freeze([60, 250]);
const CLEAR = Object.freeze([0.024, 0.023, 0.021]);   // 2026-10-14, Sigil: a warm near-black (was a blue-black, 0.03 0.035 0.045); still darker than the fog

const FOG = Object.freeze([0.07, 0.08, 0.1]);
// a skin's 3D colours, read from the page's tokens (app/lib/tokens.js); each falls back to the literal here, which is SIGIL's token value too
// and its sky, --sky-style (none when the page has none) with --sky-a, --sky-b and --sky-c, each falling back to the skin's --sky
// and the reference track's shadow, --reference, so each skin can set it (none does yet: the default is REFERENCE.colour)
const themeFrom = (T) => { const sky = T.floats('--sky', CLEAR); return { sky, fog: T.floats('--fog', FOG), edge: T.floats('--road-edge', COLOURS.edge), tie: T.floats('--road-tie', COLOURS.tie), grid: T.floats('--ground-grid', COLOURS.grid), reference: T.floats('--reference', REFERENCE.colour),
  skyStyle: T.word('--sky-style', 'none'), skyA: T.floats('--sky-a', sky), skyB: T.floats('--sky-b', sky), skyC: T.floats('--sky-c', sky), vignette: T.word('--vignette', 'on') }; };

function createRenderer(gl, { fog = FOG, fogDensity = 0.0012, clear = CLEAR, chunkVertices = CHUNK_V } = {}) {
  if (!gl) throw new Error('renderer: no WebGL context');
  let edge = COLOURS.edge, tie = COLOURS.tie, gridColour = COLOURS.grid, referenceColour = REFERENCE.colour;   // setTheme replaces these, the clear colour and the fog
  let skyStyle = 'none', skyProg = null, skyBuf = null, skyA = null, skyB = null, skyC = null;   // the sky; a colour left null is the clear colour
  let vigProg = null;   // while a skin names the vignette (THE VIGNETTE above): { geo, back }, its pass over the drawn road and its backdrop; else null
  if (!(Number.isInteger(chunkVertices) && chunkVertices > 0 && chunkVertices <= CHUNK_V)) throw new Error(`renderer: chunkVertices must be a whole number from 1 to ${CHUNK_V}`);
  const shader = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('renderer: shader compile failed:\n' + (gl.getShaderInfoLog(s) || '(no log)'));
    return s;
  };
  const program = (vs, fs) => {
    const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('renderer: program link failed:\n' + (gl.getProgramInfoLog(p) || '(no log)'));
    const u = (n) => gl.getUniformLocation(p, n);
    return { p, pos: gl.getAttribLocation(p, 'aPos'), nrm: gl.getAttribLocation(p, 'aNrm'), vp: u('uVP'), model: u('uModel'), colour: u('uColour'), alpha: u('uAlpha'), fog: u('uFog'), fogD: u('uFogDensity') };
  };
  // the merged chunks, keyed by their first batch's positions array; a chunk is reused only when its group key, its batches'
  // arrays and their model matrices are all unchanged
  // and the chunks of the very same batches ARRAY drawn the same way (`how`) are the last frame's: the track model and the preview hand a new
  // array for any change, so a still frame does not re-group 12,069 cells and compare their matrices (~1.3 ms a frame on ELYSIUM)
  const chunkMemo = new WeakMap(), lastChunks = new WeakMap();
  function chunksOf(batches, keyOf, how) {
    const last = lastChunks.get(batches);
    if (last && last.how === how) return last.out;
    const out = chunksFresh(batches, keyOf);
    lastChunks.set(batches, { how, out });
    return out;
  }
  function chunksFresh(batches, keyOf) {
    return groupBatches(batches, keyOf, chunkVertices).map((g) => {
      const hit = chunkMemo.get(g.list[0].positions);
      if (hit && hit.group === g.key && hit.members.length === g.list.length && g.list.every((b, k) => {
        const m = hit.members[k]; return m.p === b.positions && m.n === b.normals && m.u === b.uvs && m.i === b.indices && sameModel(m.m, b.model);
      })) { hit.list = g.list; return hit; }
      const c = mergeChunk(g); c.group = g.key; c.colour = g.list[0].colour; chunkMemo.set(g.list[0].positions, c); return c;
    });
  }
  const surf = program(VS, FS), line = program(LVS, LFS);
  line.fade = gl.getUniformLocation(line.p, 'uFade');
  const buffers = new Map();   // typed array → { buf, gen }
  let gen = 0, uploads = 0, draws = 0, lines = 0, chunkCount = 0, coarse = 0, tris = 0, edgeCount = 0, landDraws = 0;
  function bufferFor(arr, target) {
    let e = buffers.get(arr);
    if (!e) { const buf = gl.createBuffer(); gl.bindBuffer(target, buf); gl.bufferData(target, arr, gl.STATIC_DRAW); uploads++; e = { buf, gen }; buffers.set(arr, e); }
    else gl.bindBuffer(target, e.buf);
    e.gen = gen; return e.buf;
  }
  // the AC programs, one per shader family, compiled at creation so a GLSL error is loud at once
  const acProgram = (name) => {
    const pr = program(AC.VS, AC.PROGRAMS[name]), u = (n) => gl.getUniformLocation(pr.p, n);
    Object.assign(pr, { uv: gl.getAttribLocation(pr.p, 'aUv'), tan: gl.getAttribLocation(pr.p, 'aTan'), samplers: AC.SAMPLERS[name].map(u) });
    for (const k of ['ksAmbient', 'ksDiffuse', 'ksSpecular', 'ksSpecularEXP', 'ksEmissive', 'ksAlphaRef', 'uAlphaTested', 'uToSun', 'uSun',
      'uAmbientDown', 'uAmbientRange', 'uEye', 'nmObjectSpace', 'multR', 'multG', 'multB', 'multA', 'magicMult']) pr[k] = u(k);
    return pr;
  };
  const ac = {}; for (const k of Object.keys(AC.PROGRAMS)) ac[k] = acProgram(k);
  // textures, keyed by their pixel array like the buffers and swept the same way; no texture → one white texel
  const texes = new Map(); let white = null, acDraws = 0;
  const pot = (x) => x > 0 && (x & (x - 1)) === 0;
  function textureFor(img) {
    if (!img) {
      if (!white) {
        white = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, white);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      }
      return white;
    }
    let e = texes.get(img.rgba);
    if (!e) {
      const t = gl.createTexture(), p = pot(img.width) && pot(img.height);   // WebGL1 repeats and mips power-of-two only
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.rgba);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, p ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, p ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, p ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      if (p) gl.generateMipmap(gl.TEXTURE_2D);
      uploads++; e = { t, gen }; texes.set(img.rgba, e);
    }
    e.gen = gen; return e.t;
  }
  function drawAc(chunks, vp, pose, images, lod = false) {
    const L = ACLOOK.LIGHT;
    for (const b of chunks) {
      const m = b.group;
      if (!b.uvs) throw new Error(`renderer: ${b.key} has no uvs for its AC material`);
      const u = ACLOOK.uniformsFor(m), pr = ac[u.program];
      use(pr, vp);
      gl.uniform1f(pr.ksAmbient, u.ambient); gl.uniform1f(pr.ksDiffuse, u.diffuse); gl.uniform1f(pr.ksSpecular, u.specular);
      gl.uniform1f(pr.ksSpecularEXP, u.specularExp); gl.uniform3f(pr.ksEmissive, u.emissive[0], u.emissive[1], u.emissive[2]);
      gl.uniform1f(pr.ksAlphaRef, u.alphaRef); gl.uniform1f(pr.uAlphaTested, u.alphaTested ? 1 : 0);
      gl.uniform3f(pr.uToSun, L.toSun[0], L.toSun[1], L.toSun[2]); gl.uniform3f(pr.uSun, L.sun[0], L.sun[1], L.sun[2]);
      gl.uniform3f(pr.uAmbientDown, L.ambientDown[0], L.ambientDown[1], L.ambientDown[2]);
      gl.uniform3f(pr.uAmbientRange, L.ambientRange[0], L.ambientRange[1], L.ambientRange[2]);
      gl.uniform3f(pr.uEye, pose.eye[0], pose.eye[1], pose.eye[2]);
      if (u.program === 'ksPerPixelNM') gl.uniform1f(pr.nmObjectSpace, u.nmObjectSpace ? 1 : 0);
      if (u.detail) for (const k of ['multR', 'multG', 'multB', 'multA', 'magicMult']) gl.uniform1f(pr[k], u.detail[k]);
      AC.SAMPLERS[u.program].forEach((name, unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textureFor(u.textures[name] && images ? images.get(u.textures[name]) : null));
        gl.uniform1i(pr.samplers[unit], unit);
      });
      gl.enableVertexAttribArray(pr.pos); gl.enableVertexAttribArray(pr.nrm); gl.enableVertexAttribArray(pr.uv); gl.enableVertexAttribArray(pr.tan);
      bufferFor(b.positions, gl.ARRAY_BUFFER); gl.vertexAttribPointer(pr.pos, 3, gl.FLOAT, false, 0, 0);
      bufferFor(b.normals, gl.ARRAY_BUFFER); gl.vertexAttribPointer(pr.nrm, 3, gl.FLOAT, false, 0, 0);
      bufferFor(b.uvs, gl.ARRAY_BUFFER); gl.vertexAttribPointer(pr.uv, 2, gl.FLOAT, false, 0, 0);
      bufferFor(chunkTangents(b), gl.ARRAY_BUFFER); gl.vertexAttribPointer(pr.tan, 3, gl.FLOAT, false, 0, 0);
      const lv = lod ? levelOf(b, pose.eye) : 0, ix = lv ? coarseIndices(b, lv) : b.indices;
      bufferFor(ix, gl.ELEMENT_ARRAY_BUFFER);
      gl.uniformMatrix4fv(pr.model, false, chunkModel(b));
      gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0); draws++; acDraws++; tris += ix.length / 3; if (lv) coarse++;
      gl.disableVertexAttribArray(pr.nrm); gl.disableVertexAttribArray(pr.uv); gl.disableVertexAttribArray(pr.tan);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  // THE EDGE: the export's own apron, join and underside skin (app/preview/edgelayer.js), already merged as the kn5 holds them, so each batch is drawn as its
  // own chunk (never re-grouped: its box is what the distance cut reads), whole, with no road lines; only those whose box is nearer than `far` to the eye
  const edgeChunk = new WeakMap();
  function drawEdge(edge, acLook, vp, pose, images) {
    const far = edge.far === undefined ? Infinity : edge.far;
    if (!(far > 0)) throw new Error(`renderer: the edge's far cut is a distance in metres, got ${String(edge.far)}`);
    const near = [];
    for (const b of edge.batches) {
      let c = edgeChunk.get(b);
      if (!c) { c = { key: b.key, positions: b.positions, normals: b.normals, uvs: b.uvs, indices: b.indices, colour: b.colour, model: b.model || IDENTITY, list: [b], box: b.box || null }; edgeChunk.set(b, c); }
      if (boxDistance(c, pose.eye) >= far) continue;
      if (acLook) { const m = edge.materialOf(b); if (!m) throw new Error(`renderer: no material for the edge's ${b.key}`); c.group = m; }
      near.push(c);
    }
    if (acLook) drawAc(near, vp, pose, images, false); else drawSurfaces(near, vp, 1, null, null);
    edgeCount = near.length;
  }
  let under = false;   // this frame lies over another canvas (extras.world)
  // see-through things over what is drawn: on a clear canvas the ALPHA adds up too, or the page would show through them (the colour's own factors are the same)
  const over = () => (under ? gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA) : gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA));
  const use = (pr, vp) => { gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.vp, false, vp); gl.uniform3f(pr.fog, fog[0], fog[1], fog[2]); gl.uniform1f(pr.fogD, under ? 0 : fogDensity); };
  function drawSurfaces(chunks, vp, alpha, tint, eye = null) {
    use(surf, vp); gl.uniform1f(surf.alpha, alpha);
    gl.enableVertexAttribArray(surf.pos); gl.enableVertexAttribArray(surf.nrm);
    for (const b of chunks) {
      bufferFor(b.positions, gl.ARRAY_BUFFER); gl.vertexAttribPointer(surf.pos, 3, gl.FLOAT, false, 0, 0);
      bufferFor(b.normals, gl.ARRAY_BUFFER); gl.vertexAttribPointer(surf.nrm, 3, gl.FLOAT, false, 0, 0);
      const lv = levelOf(b, eye), ix = lv ? coarseIndices(b, lv) : b.indices;
      bufferFor(ix, gl.ELEMENT_ARRAY_BUFFER);
      gl.uniformMatrix4fv(surf.model, false, chunkModel(b));
      const c = tint || b.colour; gl.uniform3f(surf.colour, c[0], c[1], c[2]);
      gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0); draws++; tris += ix.length / 3; if (lv) coarse++;
    }
    gl.disableVertexAttribArray(surf.nrm);
  }
  function drawLines(arr, model, colour, alpha, fade = [0, 0]) {
    if (!arr || !arr.length) return;
    gl.uniformMatrix4fv(line.model, false, model); gl.uniform3f(line.colour, colour[0], colour[1], colour[2]); gl.uniform1f(line.alpha, alpha);
    gl.uniform2f(line.fade, fade[0], fade[1]);
    bufferFor(arr, gl.ARRAY_BUFFER); gl.vertexAttribPointer(line.pos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, arr.length / 3); lines++;
  }
  // the land another canvas shows, as depth only: no colour is written. Its arrays live as long as the land does, so a tile out of view keeps its buffers
  const outOfView = (t, vp) => {   // every corner of its box past one and the same side of the view
    let all = 63;
    for (let k = 0; k < 8 && all; k++) {
      const c = M.apply(vp, [k & 1 ? t.hi[0] : t.lo[0], k & 2 ? t.hi[1] : t.lo[1], k & 4 ? t.hi[2] : t.lo[2]]);
      all &= (c[0] < -c[3] ? 1 : 0) | (c[0] > c[3] ? 2 : 0) | (c[1] < -c[3] ? 4 : 0) | (c[1] > c[3] ? 8 : 0) | (c[2] < -c[3] ? 16 : 0) | (c[2] > c[3] ? 32 : 0);
    }
    return all !== 0;
  };
  // `pr`: surf, the land where it is; or line, the land pulled toward the eye by the road lines' own LINE_BIAS, for the lines to be tested against
  function drawLandDepth(tiles, vp, pr = surf) {
    const keep = (arr) => { const e = buffers.get(arr); if (e) e.gen = gen; };
    use(pr, vp); gl.uniform1f(pr.alpha, 1); gl.colorMask(false, false, false, false);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);   // one-sided, as the land is drawn: seen from below it hides nothing
    gl.enableVertexAttribArray(pr.pos); if (pr.nrm >= 0) gl.disableVertexAttribArray(pr.nrm);
    for (const t of tiles) {
      if (outOfView(t, vp)) { keep(t.positions); keep(t.indices); continue; }
      bufferFor(t.positions, gl.ARRAY_BUFFER); gl.vertexAttribPointer(pr.pos, 3, gl.FLOAT, false, 0, 0);
      bufferFor(t.indices, gl.ELEMENT_ARRAY_BUFFER); gl.uniformMatrix4fv(pr.model, false, t.model);
      gl.drawElements(gl.TRIANGLES, t.indices.length, gl.UNSIGNED_SHORT, 0); landDraws++;
    }
    gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true);
  }
  // THE REST OF THE WORLD: every pixel's depth over there, as a picture (app/preview/worlddepth.js), laid down over the tiles' where it is nearer. `pull`: how far toward the
  // eye, for the lines. gl_FragDepth is WebGL 2's, which every window with WebGPU has
  let deep = null;
  function drawWorldDepth(picture, pull) {
    if (!deep) {
      deep = program(DEEP_VS, DEEP_FS); deep.pull = gl.getUniformLocation(deep.p, 'uPull'); deep.map = gl.getUniformLocation(deep.p, 'uMap');
      deep.tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, deep.tex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    gl.useProgram(deep.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, deep.tex);
    if (picture !== deep.of) { deep.of = picture; gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture.canvas); }   // once for each picture: its canvas is empty in the frames after, in which the world stands and is not drawn
    gl.uniform1i(deep.map, 0); gl.uniform1f(deep.pull, pull); gl.colorMask(false, false, false, false);
    strip(deep);
    gl.colorMask(true, true, true, true);
  }
  function drawReference(ref, vp) {
    const model = new Float32Array(ref.model || IDENTITY), c = ref.colour || referenceColour;
    gl.enable(gl.BLEND); over(); gl.depthMask(false);
    // no fog on the shadow: it is a guide, like the grid, and from an overhead 2-3 km up the fog left about 5 % of its colour (seen in the first pictures)
    use(surf, vp); gl.uniform1f(surf.fogD, 0); gl.uniform1f(surf.alpha, ref.alpha === undefined ? REFERENCE.alpha : ref.alpha);
    gl.enableVertexAttribArray(surf.pos); gl.enableVertexAttribArray(surf.nrm);
    gl.uniformMatrix4fv(surf.model, false, model); gl.uniform3f(surf.colour, c[0], c[1], c[2]);
    for (const b of ref.batches || []) {
      bufferFor(b.positions, gl.ARRAY_BUFFER); gl.vertexAttribPointer(surf.pos, 3, gl.FLOAT, false, 0, 0);
      bufferFor(b.normals, gl.ARRAY_BUFFER); gl.vertexAttribPointer(surf.nrm, 3, gl.FLOAT, false, 0, 0);
      bufferFor(b.indices, gl.ELEMENT_ARRAY_BUFFER);
      gl.drawElements(gl.TRIANGLES, b.indices.length, gl.UNSIGNED_SHORT, 0); draws++; tris += b.indices.length / 3;
    }
    gl.disableVertexAttribArray(surf.nrm);
    if (ref.edges && ref.edges.length) { use(line, vp); gl.uniform1f(line.fogD, 0); gl.enableVertexAttribArray(line.pos); drawLines(ref.edges, model, c, REFERENCE.edgeAlpha); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function drawRoadLines(chunks, vp, alpha, blending = false, eye = null) {
    use(line, vp); gl.enableVertexAttribArray(line.pos);
    // the ties fade with distance, which needs blending; the ghost pass has it on already
    if (!blending) { gl.enable(gl.BLEND); over(); }
    for (const c of chunks) {
      const L = chunkLines(c); if (!L) continue;
      const IDENTITY = chunkModel(c);   // the chunk's own matrix (the identity, or a moved road's xform); named so, the line below keeps the words a mutation harness anchors on
      // THE WASH of what a sculpt drag moves: a chunk whose batches carry `tint` (trackmodel.js dragFrame) has its edge lines drawn in that colour, the uniform each chunk sets
      // already: no draw, no geometry and no upload added (a second blended pass of the moved road's surfaces cost row 3 about 0.5-0.8 ms a frame in headless Chrome, 2026-10-22)
      const tint = c.list && c.list[0] && c.list[0].tint;
      drawLines(L.edges, IDENTITY, tint || edge, alpha);
      if (!(eye && chunkModel(c) === c.model && boxDistance(c, eye) >= TIE_FADE[1])) drawLines(L.ties, IDENTITY, tie, alpha, TIE_FADE);   // wholly past the fade: nothing to see
    }
    if (!blending) gl.disable(gl.BLEND);
  }
  // uPx, the angle one device pixel spans at the middle of the view (2 |up| / height: up is the half-height ray offset at unit forward), so a
  // style can draw a point or an edge a pixel wide at any window size (prism's stars and moon limb)
  function drawSky(B, time, width, height) {
    const sp = skyProg, s = clear, a = skyA || clear, b = skyB || clear, c = skyC || clear;
    if (!skyBuf) { skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, SKY_STRIP, gl.STATIC_DRAW); uploads++; }
    gl.useProgram(sp.p);
    gl.uniform3f(sp.fwd, B.fwd[0], B.fwd[1], B.fwd[2]); gl.uniform3f(sp.right, B.right[0], B.right[1], B.right[2]); gl.uniform3f(sp.up, B.up[0], B.up[1], B.up[2]);
    gl.uniform3f(sp.sky, s[0], s[1], s[2]); gl.uniform3f(sp.a, a[0], a[1], a[2]); gl.uniform3f(sp.b, b[0], b[1], b[2]); gl.uniform3f(sp.c, c[0], c[1], c[2]);
    gl.uniform1f(sp.time, time); gl.uniform1f(sp.px, 2 * Math.hypot(B.up[0], B.up[1], B.up[2]) / height);
    gl.uniform1f(sp.vig, vigProg ? 1 : 0); gl.uniform2f(sp.size, width, height);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.enableVertexAttribArray(sp.pos); gl.vertexAttribPointer(sp.pos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  function strip(pr) {
    if (!skyBuf) { skyBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.bufferData(gl.ARRAY_BUFFER, SKY_STRIP, gl.STATIC_DRAW); uploads++; }
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf); gl.enableVertexAttribArray(pr.pos); gl.vertexAttribPointer(pr.pos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  // with no sky: the clear colour, darkened and dithered, writing no depth (THE VIGNETTE above)
  function drawBackdrop(width, height) {
    const bp = vigProg.back; gl.useProgram(bp.p); gl.uniform3f(bp.sky, clear[0], clear[1], clear[2]); gl.uniform2f(bp.size, width, height);
    gl.depthMask(false); gl.disable(gl.DEPTH_TEST); strip(bp); gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  }
  // over what was drawn on the background only: depth GREATER than the quad's 0.9999 fails where nothing nearer was drawn (the sky's pixels)
  function drawVignette(width, height) {
    const vp = vigProg.geo; gl.useProgram(vp.p); gl.uniform2f(vp.size, width, height);
    gl.depthMask(false); gl.depthFunc(gl.GREATER); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ZERO, gl.SRC_ALPHA, gl.ZERO, gl.ONE);
    strip(vp);
    gl.disable(gl.BLEND); gl.depthFunc(gl.LESS); gl.depthMask(true);
  }
  return {
    /** A skin's 3D colours, { sky, fog, edge, tie, grid, reference }, each [r, g, b] from 0 to 1 (themeFrom(tokens) reads them); a key left out keeps its colour. */
    setTheme(t) {
      const ok = (v) => Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && x >= 0 && x <= 1);
      for (const k of Object.keys(t || {})) {
        if (k === 'skyStyle' || k === 'vignette') continue;
        if (!['sky', 'fog', 'edge', 'tie', 'grid', 'skyA', 'skyB', 'skyC', 'reference'].includes(k)) throw new Error(`renderer: setTheme has no colour named ${k}`);
        if (!ok(t[k])) throw new Error(`renderer: the ${k} colour is three numbers from 0 to 1, got ${JSON.stringify(t[k])}`);
      }
      // the sky is compiled here, so an unknown style or a pattern that does not compile fails at the skin change, before anything is replaced
      if (t && t.skyStyle !== undefined && t.skyStyle !== skyStyle) {
        const src = SKY.patternSource(t.skyStyle), next = src ? program(SKY_VS, skyFS(src)) : null;
        if (next) {
          const u = (n) => gl.getUniformLocation(next.p, n);
          Object.assign(next, { fwd: u('uFwd'), right: u('uRight'), up: u('uUp'), sky: u('uSky'), a: u('uSkyA'), b: u('uSkyB'), c: u('uSkyC'), time: u('uTime'), px: u('uPx'), vig: u('uVig'), size: u('uSize') });
        }
        if (skyProg) gl.deleteProgram(skyProg.p);
        skyProg = next; skyStyle = t.skyStyle;
      }
      if (t && t.vignette !== undefined) {
        if (!VIGNETTES.includes(t.vignette)) throw new Error(`renderer: the vignette is on or none, got ${JSON.stringify(t.vignette)}`);
        if (t.vignette === 'on' && !vigProg) {
          const geo = program(VIGNETTE_VS, VIGNETTE_FS), back = program(BACKDROP_VS, BACKDROP_FS);
          geo.size = gl.getUniformLocation(geo.p, 'uSize'); back.size = gl.getUniformLocation(back.p, 'uSize'); back.sky = gl.getUniformLocation(back.p, 'uSky');
          vigProg = { geo, back };
        }
        if (t.vignette === 'none' && vigProg) { gl.deleteProgram(vigProg.geo.p); gl.deleteProgram(vigProg.back.p); vigProg = null; }
      }
      if (t.sky) clear = t.sky; if (t.fog) fog = t.fog; if (t.edge) edge = t.edge; if (t.tie) tie = t.tie; if (t.grid) gridColour = t.grid; if (t.reference) referenceColour = t.reference;
      if (t.skyA) skyA = t.skyA; if (t.skyB) skyB = t.skyB; if (t.skyC) skyC = t.skyC;
    },
    draw(batches, pose, { width, height }, extras = {}) {
      if (!(width > 0 && height > 0)) throw new Error('renderer: the canvas has no size');
      gen++; draws = 0; lines = 0; acDraws = 0; chunkCount = 0; coarse = 0; tris = 0; edgeCount = 0; landDraws = 0; under = !!extras.world;
      const lodEye = extras.lod ? pose.eye : null;   // the coarse road far away, for the placed track only (LOD_NEAR above)
      const look = extras.look || 'ac';
      if (look !== 'ac' && look !== 'words') throw new Error(`renderer: unknown look ${look}`);
      gl.viewport(0, 0, width, height);
      if (under) gl.clearColor(0, 0, 0, 0); else gl.clearColor(clear[0], clear[1], clear[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true);
      const time = extras.time === undefined ? 0 : extras.time;
      if (!Number.isFinite(time)) throw new Error(`renderer: the sky's time is a number of seconds, got ${String(time)}`);
      if (under) { /* the canvas under this one has its own sky */ } else if (skyProg) drawSky(skyBasis(pose, width / height), time, width, height); else if (vigProg) drawBackdrop(width, height);
      const vp = new Float32Array(M.viewProj(pose, width / height));
      if (under) { drawLandDepth(extras.world.tiles, vp); if (extras.world.picture) drawWorldDepth(extras.world.picture, 0); }
      if (extras.grid) { use(line, vp); gl.enableVertexAttribArray(line.pos); drawLines(extras.grid.positions, IDENTITY, gridColour, 1); }
      // another track's road goes down BEFORE the user's: it writes no depth, so the user's road is drawn over it wherever they overlap (the user's road in front)
      if (extras.reference && extras.reference.batches && extras.reference.batches.length) drawReference(extras.reference, vp);
      let chunks;
      if (look === 'ac' && typeof extras.materialOf === 'function') {
        const materialOf = extras.materialOf;
        chunks = chunksOf(batches, (b) => { const m = materialOf(b); if (!m) throw new Error(`renderer: no material for ${b.key}`); return m; }, materialOf);
        drawAc(chunks, vp, pose, extras.textures, !!lodEye);
      } else { chunks = chunksOf(batches, colourKey, 'colour'); drawSurfaces(chunks, vp, 1, null, lodEye); }
      chunkCount = chunks.length;
      const edgePass = () => { if (extras.edge && extras.edge.batches && extras.edge.batches.length) drawEdge(extras.edge, look === 'ac' && typeof extras.materialOf === 'function', vp, pose, extras.textures); };
      const ghost = extras.ghost && extras.ghost.length ? chunksOf(extras.ghost, () => 'ghost', 'ghost') : null;
      const ghostSurfaces = () => { gl.enable(gl.BLEND); over(); gl.depthMask(false); drawSurfaces(ghost, vp, GHOST_ALPHA, COLOURS.ghost); };
      if (under) {
        // LINES AND ROCK: a line is pulled toward the eye (LINE_BIAS: 20 m at 1 km), so against the land as it is it would show through that much rock. Every surface goes
        // down first, against the true land; then the land once more, pulled by as much as the lines are, and the lines are hidden just where their road is
        edgePass(); if (ghost) { ghostSurfaces(); gl.depthMask(true); gl.disable(gl.BLEND); }
        drawLandDepth(extras.world.tiles, vp, line); if (extras.world.picture) drawWorldDepth(extras.world.picture, LINE_BIAS / 2);   // half: a depth runs from 0 to 1 there, from -1 to 1 where the lines are pulled
      }
      if (extras.lines !== false) drawRoadLines(chunks, vp, 1, false, lodEye);
      if (!under) edgePass();
      if (extras.ghost && extras.ghost.length) {       // see-through, over the placed track, without writing depth
        if (under) { gl.enable(gl.BLEND); over(); gl.depthMask(false); } else ghostSurfaces();
        drawRoadLines(ghost, vp, 0.8, true);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      // (app/preview/guides.js) the 3D grid's lattice and the symmetry axes, faint blended lines that the track hides where it is nearer: depth-tested, no depth written
      if (extras.depthLines && extras.depthLines.length) {
        gl.enable(gl.BLEND); over(); gl.depthMask(false); use(line, vp); gl.enableVertexAttribArray(line.pos);
        for (const o of extras.depthLines) drawLines(o.positions, IDENTITY, o.colour, o.alpha === undefined ? 1 : o.alpha);
        gl.depthMask(true); gl.disable(gl.BLEND);
      }
      if (extras.marker) { gl.disable(gl.DEPTH_TEST); use(line, vp); gl.enableVertexAttribArray(line.pos); drawLines(extras.marker.positions, IDENTITY, COLOURS.marker, 1); gl.enable(gl.DEPTH_TEST); }
      // the OVERLAY (the mirror ghost), world line pairs drawn over everything, each with its own colour
      if (extras.overlay && extras.overlay.length) {
        gl.disable(gl.DEPTH_TEST); use(line, vp); gl.enableVertexAttribArray(line.pos);
        for (const o of extras.overlay) {
          if (o.blend || under) { gl.enable(gl.BLEND); over(); }   // the sculpt wash and hatch are see-through (`blend`); the guides' entries are drawn as before
          drawLines(o.positions, o.model || IDENTITY, o.colour, o.alpha === undefined ? 1 : o.alpha);   // `model`, a line list moved with the road it lies on
          if (o.blend || under) gl.disable(gl.BLEND);
        }
        gl.enable(gl.DEPTH_TEST);
      }
      if (vigProg && !under) drawVignette(width, height);   // over the road and what else was drawn on the background (THE VIGNETTE above)
      for (const [arr, e] of buffers) if (e.gen !== gen) { gl.deleteBuffer(e.buf); buffers.delete(arr); }   // no longer drawn
      for (const [arr, e] of texes) if (e.gen !== gen) { gl.deleteTexture(e.t); texes.delete(arr); }
    },
    stats: () => ({ uploads, buffers: buffers.size, draws, lines, acDraws, textures: texes.size, chunks: chunkCount, coarse, triangles: tris, edge: edgeCount, land: landDraws }),
    dispose() {
      for (const e of buffers.values()) gl.deleteBuffer(e.buf); buffers.clear();
      for (const e of texes.values()) gl.deleteTexture(e.t); texes.clear(); if (white) gl.deleteTexture(white);
      if (skyProg) gl.deleteProgram(skyProg.p); if (vigProg) { gl.deleteProgram(vigProg.geo.p); gl.deleteProgram(vigProg.back.p); } if (skyBuf) gl.deleteBuffer(skyBuf); if (deep) { gl.deleteProgram(deep.p); gl.deleteTexture(deep.tex); }
      gl.deleteProgram(surf.p); gl.deleteProgram(line.p); for (const pr of Object.values(ac)) gl.deleteProgram(pr.p);
    },
  };
}

module.exports = { VIGNETTE_VS, VIGNETTE_FS, BACKDROP_FS, createRenderer, coarseIndices, levelOf, LOD_NEAR, LOD_FAR, LOD_STEP, themeFrom, skyBasis, VS, FS, LVS, LFS, SKY_VS, skyFS, COLOURS, GHOST_ALPHA, REFERENCE, TIE_FADE, CLEAR, FOG };
