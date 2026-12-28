// road.js: the texture on a piece of road, driven over. Its own few lines of WebGL, so opening the maker loads no 3D library and lends nothing from the world.
//
//   const road = createRoad(canvas)        throws where there is no WebGL2; the maker then goes on without it
//   road.picture(rgba, w, h, dirty)        the picture, or only the rects of it that changed
//   road.frame(seconds)                    go on by so long and draw; road.speed (km/h) and road.eye ('driver', 'behind', 'above') are set from outside
//   road.dispose()
//
// THE ROAD is an endless one: its bends, rises and leans are sums of slow waves of the distance, drawn anew each frame from under the car to where the haze ends.
// The texture lies on it as the builder lays it (src/texture/flow.js): 10 m a repeat both ways, across from the middle to the left, along the drive, up the side
// walls by their own length. The light is the material's the export writes (src/texture/set.js): 0.45 everywhere and 0.55 from the sun.
'use strict';

const TILE = 10, STEP = 2, AHEAD = 520, BACK = 16, FLAT = 7, WALL = 6, COLS = 27, SIDE = 1.15;   // metres; SIDE: how steep the walls end, radians
const EYES = { driver: { up: 1.15, back: 0, down: 0.02 }, behind: { up: 3.4, back: 8, down: 0.13 }, above: { up: 15, back: 4, down: 0.75 } };

const bend = (s) => 0.0052 * Math.sin(s / 97) + 0.0034 * Math.sin(s / 41 + 1.3);   // 1/m, to the left
const climb = (s) => 0.05 * Math.sin(s / 131) + 0.035 * Math.sin(s / 53 + 2);
/** The cross-section: [out to the left, up, length along the surface], a flat floor with a wall curling up at each side. */
const SECTION = (() => {
  const out = [], R = WALL / SIDE;
  for (let i = 0; i < COLS; i++) { const a = (i / (COLS - 1) * 2 - 1) * (FLAT + WALL), t = Math.max(0, Math.abs(a) - FLAT) / R, k = Math.sign(a); out.push(t ? [k * (FLAT + R * Math.sin(t)), R * (1 - Math.cos(t)), a, -k * Math.sin(t), Math.cos(t)] : [a, 0, a, 0, 1]); }
  return out;
})();

const VERT = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec2 t; layout(location=2) in vec3 n; uniform mat4 m; out vec2 uv; out vec3 no; out float far;
void main() { gl_Position = m * vec4(p, 1.0); uv = t; no = n; far = gl_Position.w; }`;
const FRAG = `#version 300 es
precision highp float; in vec2 uv; in vec3 no; in float far; uniform sampler2D pic; uniform vec3 haze; out vec4 c;
void main() { vec4 q = texture(pic, uv); float l = 0.45 + 0.55 * max(0.0, dot(normalize(no), normalize(vec3(0.35, 0.86, -0.36)))); vec3 r = mix(vec3(0.05), q.rgb, q.a) * l * 1.12;
  c = vec4(mix(r, haze, smoothstep(140.0, 500.0, far)), 1.0); }`;
const SKY_VERT = `#version 300 es
out vec2 q; void main() { q = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(q * 2.0 - 1.0, 0.999, 1.0); }`;
const SKY_FRAG = `#version 300 es
precision highp float; in vec2 q; uniform vec3 haze; uniform float level; out vec4 c;
void main() { float h = q.y - level; c = vec4(h > 0.0 ? mix(haze, vec3(0.16, 0.27, 0.52), min(1.0, h * 1.6)) : mix(haze, vec3(0.13, 0.14, 0.18), min(1.0, -h * 5.0)), 1.0); }`;
const HAZE = [0.55, 0.60, 0.70];

function program(gl, a, b) {
  const p = gl.createProgram();
  for (const [kind, text] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`the road's drawing could not be made: ${gl.getProgramInfoLog(p)}`);
  return p;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The strip from BACK behind to AHEAD in front of the distance `at`: rows of [x, y, z, u, v, nx, ny, nz], the car's own place the origin. y is up, −z ahead. */
function strip(at, out) {
  const rows = Math.floor((AHEAD + BACK) / STEP) + 1, first = Math.floor((at - BACK) / STEP) * STEP, turns = Math.floor(first / TILE); let o = 0;
  // walked from the row behind; then everything is moved so that the car's place is the origin and its heading −z
  const line = []; let x = 0, y = 0, z = 0, h = 0;
  for (let i = 0; i < rows; i++) { const s = first + i * STEP; line.push([x, y, z, h, s]); h += bend(s + STEP / 2) * STEP; const c = climb(s + STEP / 2); x -= Math.sin(h) * STEP; z -= Math.cos(h) * STEP; y += c * STEP; }
  const k = (at - first) / STEP, i0 = Math.floor(k), f = k - i0, A = line[i0], B = line[i0 + 1], mid = [0, 1, 2, 3].map((j) => A[j] + (B[j] - A[j]) * f), ca = Math.cos(mid[3]), sa = Math.sin(mid[3]);
  for (const [px, py, pz, ph, s] of line) {
    const dx = px - mid[0], dz = pz - mid[2], X = dx * ca - dz * sa, Z = dx * sa + dz * ca, a = ph - mid[3], lean = bend(s) * 26, cl = Math.cos(lean), sl = Math.sin(lean), left = [-Math.cos(a), 0, Math.sin(a)];
    for (const [w, up, arc, nw, nu] of SECTION) {
      const W = w * cl + up * sl, U = up * cl - w * sl, NW = nw * cl + nu * sl, NU = nu * cl - nw * sl;   // a bend to the left leans the road to the left
      out[o++] = X + left[0] * W; out[o++] = py - mid[1] + U; out[o++] = Z + left[2] * W; out[o++] = arc / TILE; out[o++] = s / TILE - turns; out[o++] = left[0] * NW; out[o++] = NU; out[o++] = left[2] * NW;
    }
  }
  return rows;
}
function matrix(eye, aspect) {
  const back = eye.back, from = [0, eye.up + (back ? -climbNow * back : 0), back], fwd = unit([0, climbNow - eye.down, -1]), right = unit(cross(fwd, [0, 1, 0])), up = cross(right, fwd), t = 1 / Math.tan(0.56), n = 0.2, F = 900;
  const v = [right[0], up[0], -fwd[0], 0, right[1], up[1], -fwd[1], 0, right[2], up[2], -fwd[2], 0, -dot(right, from), -dot(up, from), dot(fwd, from), 1], p = [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, (2 * F * n) / (n - F), 0], m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) m[c * 4 + r] += p[j * 4 + r] * v[c * 4 + j];
  return { m, level: 0.5 - fwd[1] / Math.hypot(fwd[0], fwd[2]) * t / 2 };
}
let climbNow = 0;

function createRoad(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('this window has no WebGL2');
  let made, tex = null, size = '', at = 0, lost = false, kept = null;
  const rows = Math.floor((AHEAD + BACK) / STEP) + 1, data = new Float32Array(rows * COLS * 8);
  function make() {
    const p = program(gl, VERT, FRAG), sky = program(gl, SKY_VERT, SKY_FRAG), vao = gl.createVertexArray(), vb = gl.createBuffer(), ib = gl.createBuffer(), ix = new Uint16Array((rows - 1) * (COLS - 1) * 6); let o = 0;
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < COLS - 1; c++) { const a = r * COLS + c; ix.set([a, a + 1, a + COLS, a + 1, a + COLS + 1, a + COLS], o); o += 6; }
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 3, 0], [1, 2, 12], [2, 3, 20]].forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, off); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); gl.enable(gl.DEPTH_TEST);
    return { p, sky, vao, vb, n: ix.length, u: { m: gl.getUniformLocation(p, 'm'), haze: gl.getUniformLocation(p, 'haze'), sh: gl.getUniformLocation(sky, 'haze'), level: gl.getUniformLocation(sky, 'level') } };
  }
  made = make();
  // the graphics card may be taken away (a driver starting again): it stops, and is made anew when it is back
  const onLost = (e) => { e.preventDefault(); lost = true; }, onBack = () => { lost = false; tex = null; size = ''; made = make(); if (kept) road.picture(...kept, null); };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const road = {
    speed: 300, eye: 'behind',
    picture(rgba, w, h, dirty) {
      kept = [rgba, w, h]; if (lost) return; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      if (!tex || size !== `${w} ${h}`) {
        if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); size = `${w} ${h}`; gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, gl.getParameter(e.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        dirty = null;
      } else gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, w);
      for (const r of dirty || [{ x0: 0, y0: 0, x1: w, y1: h }]) gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, gl.RGBA, gl.UNSIGNED_BYTE, rgba, (r.y0 * w + r.x0) * 4);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.generateMipmap(gl.TEXTURE_2D);
    },
    frame(seconds) {
      if (lost || !tex) return; at += (road.speed / 3.6) * Math.min(0.1, Math.max(0, seconds));
      const W = canvas.width, H = canvas.height; if (!W || !H) return;
      climbNow = climb(at); strip(at + BACK + STEP, data); const { m, level } = matrix(EYES[road.eye] || EYES.behind, W / H);
      gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindVertexArray(made.vao);
      gl.disable(gl.DEPTH_TEST); gl.useProgram(made.sky); gl.uniform3fv(made.u.sh, HAZE); gl.uniform1f(made.u.level, level); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      gl.bindBuffer(gl.ARRAY_BUFFER, made.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
      gl.useProgram(made.p); gl.uniformMatrix4fv(made.u.m, false, m); gl.uniform3fv(made.u.haze, HAZE); gl.bindTexture(gl.TEXTURE_2D, tex); gl.drawElements(gl.TRIANGLES, made.n, gl.UNSIGNED_SHORT, 0);
    },
    dispose() { canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack); const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); kept = null; },
  };
  return road;
}

module.exports = { createRoad, strip, TILE, EYES, COLS, STEP, AHEAD, BACK };
