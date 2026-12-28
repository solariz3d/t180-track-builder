// app/home/intro/scene.js: WHAT THE HUB'S INTRO DRAWS. A T-180 of the player's own (keep.js), or our plain coupe where none is kept yet, goes sideways from wall to wall of a banked and cupped road made in
// the builder's core (road.js), by night and in the wet: it is high on the outside wall where a bend is hardest, comes down through the bottom as the car snaps straight, and goes up the other side; its four wheels each point the way they go.
// WebGL 2 by hand, in the intro's own thread (worker.js): three.js is not awake yet, and the hub's own card work is under way. Where there is no WebGL 2, draw.js draws its flat road as before.
// Every moment follows from the clock alone.
//   open(canvas, C, { car, steer }) -> { frame({ W, H, dpr, el, still }), close() } | null      C: the look's colours, as draw.js frame() takes them; car: keep.js pick()'s answer or null; steer: ../world/themes/wheelsteer.js, which says where each wheel points
(function (root) {
'use strict';
const R = root.T180IntroRoad, D = root.T180IntroDraw, { cross, unit } = R, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, frac = (x) => x - Math.floor(x), rand = (i) => frac(Math.sin(i * 127.1 + 11.7) * 43758.5453);
const MOST = 3.2e6, FLOOR = -30, ARCH = 151, PUFFS = 190;   // MOST: dots drawn at most, the rest is stretched; FLOOR: m, the desert under the road; ARCH: m from one arch of light to the next (eight on a stretch)
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mixv = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const frameOf = (X, Y, Z, P) => new Float32Array([...X, 0, ...Y, 0, ...Z, 0, ...P, 1]);

// ---- the shaders ----
const HEAD = `#version 300 es
precision highp float; precision highp int;`;
// the night, and what of it a surface sees: the sky with its last light, and the two lines of light along the road's rims
const NIGHT = `
uniform vec3 uEye, uNight, uDeep, uGlow, uWarm, uFog, uWhite; uniform float uT;
float h1(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
vec3 sky(vec3 d) { float y = d.y, a = atan(d.x, d.z), last = pow(max(0., cos(a - .75)), 3.);
  vec3 c = mix(uFog, uNight, smoothstep(0., .22, y)); c = mix(c, uDeep, smoothstep(.15, .8, y));
  c += (uGlow * .22 + uWarm * .55 * last) * exp(-max(y, 0.) * 9.) * (.5 + last);
  c += uGlow * .05 * smoothstep(.45, .75, n2(vec2(a * 3., y * 9. - a))) * smoothstep(.0, .2, y);
  float ridge = .018 + .05 * n2(vec2(a * 7., 1.)) + .018 * n2(vec2(a * 31., 4.)); return y < ridge ? mix(uDeep * .7, uFog * .5, smoothstep(ridge, -.05, y) * .5) : c; }
vec3 dusk(vec3 d) { float y = max(d.y, 0.), last = pow(max(0., cos(atan(d.x, d.z) - .75)), 3.); return mix(mix(uFog, uNight, smoothstep(0., .22, y)), uDeep, smoothstep(.15, .8, y)) + (uGlow * .16 + uWarm * .4 * last) * exp(-y * 7.) * (.5 + last); }
float line(vec3 o, vec3 r, vec3 p, vec3 t, float w) { vec3 n = cross(r, t); float l = length(n) + 1e-4, d = abs(dot(p - o, n)) / l; vec3 q = p - o; float along = dot(q - t * dot(q, t), r); float s = w + .02 * max(along, 0.); return along > 0. ? exp(-d * d / (s * s)) * w / s : 0.; }
vec3 fogged(vec3 c, vec3 p) { float d = length(p - uEye); return mix(c, uFog * .8 + uGlow * .02, 1. - exp(-pow(d / 420., 1.6))); }`;
const ROAD_V = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aS; layout(location=3) in vec3 aL; layout(location=4) in vec3 aR; layout(location=5) in vec3 aT;
uniform mat4 uPV; uniform vec3 uOn; out vec3 P, N, L, Rr, T; out vec4 S; void main() { P = aP + uOn; N = aN; S = aS; L = aL + uOn; Rr = aR + uOn; T = aT; gl_Position = uPV * vec4(P, 1.); }`;
const ROAD_F = HEAD + NIGHT + `in vec3 P, N, L, Rr, T; in vec4 S; out vec4 o;
uniform sampler2D uWet; uniform vec2 uRes; uniform vec3 uCar, uFwd, uSide, uUp, uJet; uniform float uBurn, uArch;
void main() { vec3 n = normalize(N), t = normalize(T), v = normalize(uEye - P); float kind = S.z, s = S.x, x = S.y, half_ = S.w;
  if (kind > 2.5) { o = vec4(fogged((kind > 3.5 ? uWarm * 1.5 : uGlow * 1.6 + uWhite * .5) * (kind > 4.5 ? 0. : 1.) + (kind > 4.5 ? uWhite * 5. + uGlow * 1.5 : vec3(0)), P), 1); return; }
  if (!gl_FrontFacing) n = -n;
  if (kind > .5) { float rib = smoothstep(.42, .5, abs(fract(s / 6.) - .5)), up = n.y * .5 + .5; vec3 r = reflect(-v, n); vec3 c = uNight * (.12 + .5 * up) + sky(r) * (.10 + .5 * pow(1. - max(dot(n, v), 0.), 4.)); o = vec4(fogged(c * (1. - .45 * rib), P), 1); return; }
  // tar: a grain drawn out along the way, darker where the wheels run, wet nearly all over
  float g = n2(vec2(x * 9., s * .55)) * .6 + n2(vec2(x * 31., s * 1.7)) * .4, run = exp(-pow((abs(x) - 5.6) / 2.2, 2.)), pool = smoothstep(.34, .66, n2(vec2(x * .55, s * .045)) * .7 + n2(vec2(x * 1.7, s * .16)) * .3);
  vec3 base = vec3(.034, .035, .039) * (.45 + 1.1 * g) * (1. - .35 * run); float wet = mix(.22, .85, pool), edge = half_ - abs(x);
  float aa = fwidth(x) * .8 + .004, paint = 0.; vec3 ink = uWhite;
  paint = smoothstep(aa, -aa, abs(edge - 1.5) - .11); float dash = step(fract(s / 12.), .42) * smoothstep(aa, -aa, abs(x) - .09); paint = max(paint, dash);
  float band = smoothstep(aa, -aa, abs(edge - .55) - .42); vec3 kerb = mix(uWhite, x > 0. ? uGlow : uWarm, step(.5, fract(s / 5.))); ink = mix(ink, kerb, band); paint = max(paint, band);
  float seam = smoothstep(.06, .0, abs(fract(s / 24. + .5) - .5) * 24.) * .7; base = mix(base, ink * .55, paint * (.72 + .28 * g)); wet *= 1. - .55 * paint; base *= 1. - seam;
  vec3 rough = n + (uSide * 0. + normalize(cross(t, n)) * (n2(vec2(x * 5., s * .9)) - .5) + t * (n2(vec2(x * 3. + 9., s * .7)) - .5)) * mix(.055, .012, pool) * exp(-length(uEye - P) / 38.); vec3 m = normalize(rough), r = reflect(-v, m); float ndv = max(dot(m, v), 0.), F = .05 + .95 * pow(1. - ndv, 4.);
  // the rims' light on the tar, and in it
  vec3 dl = L - P, dr = Rr - P; float al = max(dot(n, normalize(dl)), 0.) / (1. + dot(dl, dl) * .10), ar = max(dot(n, normalize(dr)), 0.) / (1. + dot(dr, dr) * .10);
  vec3 lit = base * (dusk(n) * 1.6 + uGlow * al * 17. + uWarm * ar * 17. + uWhite * .10);
  vec3 see = dusk(r) * .6 + uGlow * 2.0 * line(P, r, L, t, .22) + uWarm * 2.0 * line(P, r, Rr, t, .22) + (uGlow * .22 * line(P, r, L, t, 1.6) + uWarm * .22 * line(P, r, Rr, t, 1.6));
  float ah = fract((s + uArch * .5) / uArch) * uArch - uArch * .5, over = exp(-ah * ah / 90.); lit += base * uWhite * over * 5.; see += uWhite * 2.2 * exp(-pow(ah - (dot(r, t) / max(dot(r, n), .05)) * -8.5, 2.) / 5.) * step(0., dot(r, n));
  // the car: its shade, its lamps, its fire, its image in the wet
  vec3 q = P - uCar; vec2 c = vec2(dot(q, uSide), dot(q, uFwd)); float h = dot(q, uUp), under = smoothstep(1.25, .55, length(max(abs(c) - vec2(.55, 1.75), 0.))) * smoothstep(2., .3, abs(h)); lit *= 1. - .93 * under;
  float f = c.y - 2.; vec2 cone = vec2(abs(abs(c.x) - .62 - f * .03) / (.35 + max(f, 0.) * .17), 0); float lamp = f > 0. ? exp(-cone.x * cone.x) * exp(-f / 17.) * smoothstep(0., 2.5, f) : 0.; lit += (base * 7. + wet * .035) * uWhite * lamp;
  vec3 j = uJet - P; float jd = dot(j, j); lit += base * uWarm * uBurn * 30. * max(dot(n, normalize(j)), 0.) / (.6 + jd * .6); vec3 jr = r * dot(j, r); float js = length(j - jr); see += uWarm * uBurn * 2.4 * exp(-js * js * 1.7) * step(0., dot(j, r));
  vec2 uv = gl_FragCoord.xy / uRes + vec2(n2(vec2(x * 7., s * 1.3)) - .5, n2(vec2(x * 6. + 3., s)) - .5) * mix(.012, .004, pool); vec2 px = 1.6 / uRes; vec4 im = (texture(uWet, uv) * 2. + texture(uWet, uv + px * vec2(2, 1)) + texture(uWet, uv + px * vec2(-1, 2)) + texture(uWet, uv + px * vec2(-2, -1)) + texture(uWet, uv + px * vec2(1, -2))) / 6.; float near = smoothstep(6.5, 2., length(c)); see = mix(see, im.rgb / max(im.a, .001) * .62, im.a * near);
  o = vec4(fogged(lit * (1. - F * wet) + see * wet * (F + .05) * mix(.7, 1.15, pool), P), 1); }`;
const SKY_V = HEAD + `uniform mat4 uInv; out vec3 d; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vec4 q = uInv * vec4(p, 1., 1.); d = q.xyz / q.w; gl_Position = vec4(p, 1., 1.); }`;
const SKY_F = HEAD + NIGHT + `in vec3 d; out vec4 o; uniform float uFloor; void main() { vec3 r = normalize(d - uEye), c = sky(r); if (r.y < -.004) { float k = (uFloor - uEye.y) / r.y; vec2 p = uEye.xz + r.xz * k; float n = n2(p * .03) * .6 + n2(p * .15) * .4; c = mix(uFog * .5, uDeep * .8 + uNight * .35 * n + uWarm * .02 * n, exp(-k / 260.)); } float st = h1(floor(r.xz / max(r.y, .05) * 190.)); c += uWhite * .5 * step(.9985, st) * smoothstep(.12, .4, r.y); o = vec4(c, 1); }`;
const CAR_V = HEAD + `layout(location=0) in vec4 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aU;
uniform mat4 uPV, uM, uFlip; uniform vec3 uLo, uSpan; uniform mat4 uWheel[9]; out vec3 P, N; out vec2 U;
void main() { int w = int(aP.w * 65535. + .5); mat4 m = uWheel[w]; vec4 p = uM * m * vec4(uLo + aP.xyz * uSpan, 1.); P = p.xyz; N = mat3(uM) * mat3(m) * aN; U = aU; gl_Position = uPV * uFlip * p; }`;
const CAR_F = HEAD + NIGHT + `in vec3 P, N; in vec2 U; out vec4 o; uniform sampler2D uMap, uPaint; uniform vec4 uKind; uniform vec3 uTint, uL, uR, uTan, uRoadUp, uPost, uJet; uniform float uPainted, uOver, uGloss, uBurn, uMirror;
vec3 lin(vec3 c) { return c * c * (c * .305306 + .682171) + c * .012523; }
vec3 around(vec3 r, float rough) { vec3 s = dusk(r); float down = dot(r, uRoadUp); s = mix(s, uNight * .10 + uGlow * .03, smoothstep(.05, -.25, down)); float w = .22 + rough * 1.4;
  return s + (uGlow * 3.4 * line(P, r, uL, uTan, w) + uWarm * 3.4 * line(P, r, uR, uTan, w)) + uWhite * 5. * uOver * pow(max(dot(r, normalize(uPost - P)), 0.), mix(90., 8., rough)); }
void main() { vec4 t = texture(uMap, U); if (uKind.x > .5 && t.a < .5) discard; vec3 a = lin(t.rgb); if (uPainted > .5) a *= mix(lin(texture(uPaint, U).rgb), vec3(1), t.a); a *= uTint; float glass = uKind.y, metal = uKind.z, coat = uKind.w;
  vec3 v = normalize(uEye - P), n = normalize(N); if (dot(n, v) < 0.) n = -n; vec3 r = reflect(-v, n); float ndv = max(dot(n, v), 0.), fr = pow(1. - ndv, 5.), rough = clamp(sqrt(2. / (uGloss + 2.)), .06, .9);
  vec3 dl = uL - P, dr = uR - P, dp = uPost - P, dj = uJet - P; dl -= uTan * dot(dl, uTan); dr -= uTan * dot(dr, uTan);
  // what falls on it: the sky, both rims, the arch overhead, its own fire, and a soft light that goes with the camera so its paint is seen by night
  vec3 e = sky(vec3(n.x, abs(n.y), n.z)) * 1.1 + (uGlow * max(dot(n, normalize(dl)) * .7 + .3, 0.) + uWarm * max(dot(n, normalize(dr)) * .7 + .3, 0.)) * .85 + uWhite * (uOver * 2.6 * max(dot(n, normalize(dp)), 0.) + .30 * (.35 + .65 * ndv) + .24 * max(dot(n, uRoadUp), 0.)) + uWarm * uBurn * 1.6 * max(dot(n, normalize(dj)), 0.) / (.4 + dot(dj, dj));
  vec3 f0 = mix(vec3(.04), a, metal), c = a * e * (1. - metal * .85), spec = around(r, rough) * (f0 + (1. - f0) * fr) * mix(1., .35, rough * rough); c += spec; if (coat > .5) c += around(r, .02) * (.045 + .8 * fr);
  float al = 1.; if (glass > .5) { al = clamp(t.a * .75 + fr, .25, 1.); c = a * e * .3 + around(r, .02) * (.07 + .9 * fr) / al; }
  o = vec4(uMirror > .5 ? c * al : fogged(c, P) * al, al); }`;
const PUFF_V = HEAD + `layout(location=0) in vec4 aA; layout(location=1) in vec4 aC; uniform mat4 uPV; uniform vec3 uRight, uUpw, uEye; out vec2 q; out vec4 C; void main() { q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.; C = aC; vec3 p = aA.xyz + (uRight * q.x + uUpw * q.y) * aA.w; gl_Position = uPV * vec4(p, 1.); vec4 n = uPV * vec4(p + normalize(uEye - p) * min(aA.w, length(uEye - p) * .5), 1.); gl_Position.z = n.z / n.w * gl_Position.w; }`;   // (tried for depth a ball's breadth nearer: the road it stands on does not cut it)
const PUFF_F = HEAD + `in vec2 q; in vec4 C; out vec4 o; void main() { float d = dot(q, q); if (d > 1.) discard; float a = exp(-d * 3.2) - .04; o = vec4(C.rgb * a, max(a, 0.) * C.a); }`;
const FULL_V = HEAD + `out vec2 u; void main() { u = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(u * 2. - 1., 0., 1.); }`;
const DOWN_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; void main() { vec3 c = vec3(0); for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; vec3 s = min(texture(uA, u + d * uPx).rgb, vec3(24)); if (uFirst > .5) { float l = max(s.r, max(s.g, s.b)); s *= max(l - .85, 0.) / (l + .001) / (1. + l * .12); } c += s; } o = vec4(c * .25, 1); }`;
const UP_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; void main() { vec3 c = texture(uA, u).rgb * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uA, u + d * uPx * 1.5).rgb * 2.; } o = vec4(c / 12., 1); }`;
const LAST_F = HEAD + `in vec2 u; out vec4 o; uniform sampler2D uA, uB; uniform float uIn, uT; uniform vec3 uBg; vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() { vec2 q = u - .5; vec3 c = texture(uA, u).rgb + texture(uB, u).rgb * .55; c *= 1. - dot(q, q) * .95; c = pow(film(c * 1.05), vec3(1. / 2.2)); c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200.; o = vec4(mix(uBg, c, uIn), 1); }`;

// ---- the road's shape: a row across every step, with its rims, its underside, its lights, its legs and its arches ----
const ACROSS = 24;
function roadShape() {
  const p = [], ix = [], n = Math.round(R.LONG / R.STEP), put = (P, N, s, x, kind, half, r) => { p.push(...P, ...N, s, x, kind, half, ...r.lamp[0], ...r.lamp[1], ...r.T); return p.length / 19 - 1; }, rows = [];
  for (let i = 0; i <= n; i++) { const s = i * R.LONG / n - (i === n ? 1e-3 : 0), r = R.at(s), h = r.w / 2; r.s = i * R.LONG / n; r.half = h; r.lamp = [h, -h].map((v) => { const o = R.on(s, v); return add(o.P, o.N, 0.42); }); rows.push(r); }
  const strip = (across, make) => { const at = rows.map((r) => Array.from({ length: across }, (_, j) => make(r, j))); for (let i = 0; i < n; i++) for (let j = 0; j < across - 1; j++) { const a = at[i][j], b = at[i][j + 1], c = at[i + 1][j], d = at[i + 1][j + 1]; ix.push(a, b, c, b, d, c); } };
  const near = (r, v) => R.on(Math.min(r.s, R.LONG - 1e-3), v);
  strip(ACROSS + 1, (r, j) => { const v = (j / ACROSS * 2 - 1) * r.half, o = near(r, v); return put(o.P, o.N, r.s, v, 0, r.half, r); });
  strip(13, (r, j) => { const v = (1 - j / 6) * r.half, o = near(r, v); return put(add(o.P, o.N, -0.7), o.N.map((q) => -q), r.s, v, 1, r.half, r); });
  for (const sg of [1, -1]) {   // the lip on each rim, and the light that runs along it
    const lip = (out, up) => (r) => { const o = near(r, sg * r.half), A = cross(o.T, o.N).map((q) => -q * sg); return [add(add(o.P, A, out), o.N, up), o.N, A]; }, walls = [[lip(0, 0), lip(0, 0.36)], [lip(0, 0.36), lip(0.34, 0.36)], [lip(0.34, 0.36), lip(0.34, -0.7)]];
    walls.forEach(([a, b], w) => strip(2, (r, j) => { const [P, N, A] = (sg > 0) === (j === 0) ? b(r) : a(r); return put(P, w === 1 ? N : A.map((q) => (w ? q : -q)), r.s, sg * r.half, 1, r.half, r); }));
    strip(2, (r, j) => { const [P, N] = lip(0.05, (sg > 0) === (j === 0) ? 0.47 : 0.37)(r); return put(P, N, r.s, 0, sg > 0 ? 3 : 4, r.half, r); });
  }
  const box = (P, X, Y, Z, kind, r) => { for (const [a, b, c] of [[X, Y, Z], [Y, Z, X], [Z, X, Y]]) for (const sg of [1, -1]) { const N = unit(a.map((q) => q * sg)), v = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([u, w]) => put(P.map((q, k) => q + a[k] * sg + b[k] * u + c[k] * w), N, 2, 0, kind, 1, r)); ix.push(v[0], v[1], v[2], v[1], v[3], v[2]); } };
  const row = (s) => { const r = R.at(s); r.half = r.w / 2; r.lamp = [r.P, r.P]; return r; };
  for (let s = 20; s < R.LONG; s += R.LONG / 20) { const r = row(s), top = add(r.P, r.U, -0.8), h = (top[1] - FLOOR) / 2, T = unit([r.T[0], 0, r.T[2]]), X = [T[2], 0, -T[0]]; box([top[0], FLOOR + h, top[2]], X.map((q) => q * 0.7), [0, h, 0], T.map((q) => q * 1.3), 1, r); box(add(top, r.U, -0.5), r.L.map((q) => q * 4.2), r.U.map((q) => q * 0.35), r.T.map((q) => q * 0.9), 1, r); }
  for (let k = 0; k < Math.round(R.LONG / ARCH); k++) { const s = k * R.LONG / Math.round(R.LONG / ARCH) + 1e-3, r = row(s), A = R.on(s, r.half).P, B = R.on(s, -r.half).P, M = mixv(A, B, 0.5), X = sub(A, M), up = r.U, bow = Array.from({ length: 15 }, (_, i) => { const a = i / 14 * Math.PI; return add(add(M, X, Math.cos(a) * 1.05), up, Math.sin(a) * 5.4 - 0.3); });
    for (let i = 0; i < 14; i++) { const a = bow[i], b = bow[i + 1], Y = sub(b, a).map((q) => q * 0.52), mid = mixv(a, b, 0.5), Z = unit(cross(Y, r.T)), inn = dot(Z, sub(M, mid)) > 0 ? Z : Z.map((q) => -q); box(mid, Y, r.T.map((q) => q * 0.5), inn.map((q) => q * 0.22), 1, r); if (i > 2 && i < 11) box(add(mid, inn, 0.25), Y.map((q) => q * 0.86), r.T.map((q) => q * 0.09), inn.map((q) => q * 0.03), 5, r); } }
  return { p: new Float32Array(p), ix: new Uint32Array(ix) };
}

/** Our own coupe in the shape keep.js keeps a car in. */
function plainCar() {
  const { P, F } = D.carOf(), kinds = [[], []], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const span = hi.map((v, i) => v - lo[i]); for (const [a, b, c, of] of F) kinds[of ? 1 : 0].push([a, b, c]);
  const groups = kinds.map((T, dark) => { const n = T.length * 3, pos = new Uint16Array(n * 4), nrm = new Int8Array(n * 4); T.forEach((t, f) => { const v = t.map((i) => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]), N = unit(cross(sub(v[1], v[0]), sub(v[2], v[0]))); v.forEach((q, j) => { for (let k = 0; k < 3; k++) { pos[(f * 3 + j) * 4 + k] = Math.round((q[k] - lo[k]) / span[k] * 65535); nrm[(f * 3 + j) * 4 + k] = Math.round(N[k] * 127); } }); }); return { pos, nrm, uv: new Float32Array(n * 2), index: Uint32Array.from({ length: n }, (_, i) => i), map: null, paint: null, coat: !dark, gloss: dark ? 20 : 200, tint: dark ? [0.03, 0.03, 0.035] : [0.8, 0.82, 0.86] }; });
  return { id: null, lo, hi, span, groups, pics: {}, corners: [null, null, null, null] };
}

function open(canvas, C, { car = null, steer = null } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const fine = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear'); if (!fine) throw new Error('the card draws into no wide colours');
  const BC = { ...(gl.getExtension('WEBGL_compressed_texture_s3tc') ? { bc1: 0x83f1, bc2: 0x83f2, bc3: 0x83f3 } : {}), ...(gl.getExtension('EXT_texture_compression_bptc') ? { bc7: 0x8e8c } : {}) }, soft = gl.getExtension('EXT_texture_filter_anisotropic');
  const build = (vs, fs) => { const p = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const prog = Object.fromEntries(Object.entries({ road: [ROAD_V, ROAD_F], sky: [SKY_V, SKY_F], car: [CAR_V, CAR_F], puff: [PUFF_V, PUFF_F], down: [FULL_V, DOWN_F], up: [FULL_V, UP_F], last: [FULL_V, LAST_F] }).map(([k, [v, f]]) => [k, build(v, f)])), at = {};
  for (const [k, p] of Object.entries(prog)) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`the intro's ${k}: ${gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')}`); at[k] = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const u = gl.getActiveUniform(p, i), n = u.name.replace('[0]', ''); at[k][n] = { at: gl.getUniformLocation(p, u.name), type: u.type }; } }
  let on = null; const use = (k, vals) => { on = at[k]; gl.useProgram(prog[k]); set(vals); };
  const set = (vals) => { for (const [n, v] of Object.entries(vals)) { const u = on[n]; if (!u) continue; if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.at, false, v); else if (u.type === gl.FLOAT_VEC4) gl.uniform4fv(u.at, v); else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.at, v); else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.at, v); else if (u.type === gl.SAMPLER_2D) gl.uniform1i(u.at, v); else gl.uniform1f(u.at, v); } };
  const buffer = (kind, data) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; }, shape = (f) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const A = gl.ARRAY_BUFFER, E = gl.ELEMENT_ARRAY_BUFFER, attr = (i, n, type, norm, stride, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); };
  const G = roadShape(), road = shape(() => { buffer(A, G.p); [3, 3, 4, 3, 3, 3].reduce((off, n, i) => { attr(i, n, gl.FLOAT, false, 76, off); return off + n * 4; }, 0); buffer(E, G.ix); }), empty = gl.createVertexArray();
  const puffs = new Float32Array(PUFFS * 8), puffB = gl.createBuffer(), puffV = shape(() => { gl.bindBuffer(A, puffB); gl.bufferData(A, puffs.byteLength, gl.DYNAMIC_DRAW); for (const i of [0, 1]) { attr(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); } });

  // ---- the car, onto the card ----
  const dot1 = (rgba) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba)); return t; }, white = dot1([255, 255, 255, 255]);
  const picture = (p) => { const t = gl.createTexture(), m0 = p.mips[0]; gl.bindTexture(gl.TEXTURE_2D, t); if (p.format !== 'rgba8' && (!BC[p.format] || m0.width % 4 || m0.height % 4)) return null;
    p.mips.forEach((m, i) => { if (p.format === 'rgba8') gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA8, m.width, m.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.data); else gl.compressedTexImage2D(gl.TEXTURE_2D, i, BC[p.format], m.width, m.height, 0, m.data); });
    if (p.format === 'rgba8') gl.generateMipmap(gl.TEXTURE_2D); else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, p.mips.length - 1); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, p.format === 'rgba8' || p.mips.length > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (soft) gl.texParameterf(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; };
  const model = car || plainCar(), pics = new Map(); for (const [n, p] of Object.entries(model.pics)) { const t = picture(p); if (t) pics.set(n, t); }
  const parts = model.groups.map((g) => ({ ...g, count: g.index.length, wide: g.index.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, map: pics.get(g.map) || white, paint: pics.get(g.paint) || null, vao: shape(() => { buffer(A, g.pos); attr(0, 4, gl.UNSIGNED_SHORT, true, 8, 0); buffer(A, g.nrm); attr(1, 3, gl.BYTE, true, 4, 0); buffer(A, g.uv); attr(2, 2, gl.FLOAT, false, 0, 0); buffer(E, g.index); }), pos: null, nrm: null, uv: null, index: null })).sort((a, b) => (a.glass ? 1 : 0) - (b.glass ? 1 : 0));
  const long = model.hi[2] - model.lo[2], mid = (model.hi[2] + model.lo[2]) / 2, low = model.lo[1], tail = [0, low + (model.hi[1] - low) * 0.5, model.lo[2] + 0.12], half = (model.hi[0] - model.lo[0]) / 2, across = (model.hi[0] + model.lo[0]) / 2;
  const feet = model.corners.map((c, k) => (c ? [c.pivot[0] - across, c.pivot[2] - mid] : [(k % 2 ? -0.8 : 0.8) * half, (k < 2 ? 0.32 : -0.32) * long])), drive = R.driver({ feet, steer });

  // ---- what is drawn into ----
  let T = null; const target = (w, h, depth, samples = 0) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); let tex = null; if (samples) { const c = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c); f.c = c; } else { tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); }
    let d = null; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); if (samples) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); else gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); } return { f, tex, w, h, d }; };
  const drop = () => { if (T) for (const t of [T.main, T.flat, T.wet, ...T.bloom]) { gl.deleteFramebuffer(t.f); if (t.tex) gl.deleteTexture(t.tex); if (t.f.c) gl.deleteRenderbuffer(t.f.c); if (t.d) gl.deleteRenderbuffer(t.d); } T = null; };
  const fit = (w, h) => { if (T && T.w === w && T.h === h) return; drop(); const k = Math.min(1, Math.sqrt(MOST / (w * h))), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)), most = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), n = most && most.length ? Math.min(4, most[0]) : 0; T = { w, h, main: target(W, H, true, n || 1), flat: target(W, H, false), wet: target(W >> 1, H >> 1, true), bloom: Array.from({ length: 5 }, (_, i) => target(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)), false)) }; };
  const into = (t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.f : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); }, tex = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }, full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // ---- where everything is at a moment ----
  const poseAt = (t) => { const d = drive(t); d.hang = Math.min(1, Math.abs(d.slip) / R.SLIDE); d.roll = -d.bend * 0.045; return d; };
  const onCar = (p, x, y, z) => add(add(add(p.P, p.side, x), p.N, y - low), p.fwd, z - mid);
  const K = D.inkOf(C), hue = (c, k = 1) => c.map((v) => (Math.max(0, v) / 255) ** 2.2 * k), ink = { uNight: hue(K.night, 1.5), uDeep: hue(K.deep, 1.2), uGlow: hue(K.glow), uWarm: hue(K.warm), uFog: hue(K.fog, 0.8), uWhite: hue(K.white) }, bg = (() => { const m = String(C.bg).match(/[\d.]+/g) || [0, 0, 0], k = /^color\(/.test(C.bg) ? 1 : 1 / 255; return m.slice(0, 3).map((v) => Number(v) * k); })();
  function lens(t, W, H, still) {
    const p = poseAt(t), b = poseAt(t - 0.10), back = 7.4 + 1.6 * (1 - p.hang) + long * 0.12, o = R.on(p.s - back, b.v * 0.42 + Math.sign(p.slip) * 1.1 * p.hang), far = R.on(p.s + 7, p.v * 0.8), sway = still ? 0 : Math.sin(t * 1.9) * 0.06, eye = add(o.P, o.N, 2.05 + 0.35 * (1 - p.hang) + sway);
    const aim = add(mixv(add(p.P, p.N, 0.75), add(far.P, far.N, 0.9), 0.34), [0, 0, 0]), F = unit(sub(aim, eye)), up = unit(mixv([0, 1, 0], o.N, 0.62)), X = unit(cross(F, up)), Y = cross(X, F), f = 1 / Math.tan((W / H < 1.2 ? 62 : 50) * Math.PI / 360), n = 0.2, z = 2200, shift = 0.18;
    const V = new Float32Array([X[0], Y[0], -F[0], 0, X[1], Y[1], -F[1], 0, X[2], Y[2], -F[2], 0, -dot(X, eye), -dot(Y, eye), dot(F, eye), 1]), PR = new Float32Array([f * H / W, 0, 0, 0, 0, f, 0, 0, 0, shift, -(z + n) / (z - n), -1, 0, 0, -2 * z * n / (z - n), 0]);
    // the far corner of the view back in the world, for the sky
    const fx = W / H / f, fy = 1 / f, inv = new Float32Array([X[0] * fx, X[1] * fx, X[2] * fx, 0, Y[0] * fy, Y[1] * fy, Y[2] * fy, 0, ...eye, 1, ...add(F, Y, shift * fy), 0]); return { eye, F, X, Y, pv: mul(PR, V), inv, p };
  }
  const WHEEL = new Float32Array(9 * 16), ONE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  /** Each wheel turned where it points, rolled as far as it has rolled, and set down on the road under it: the road is hollow, and the body leans. */
  function wheels(p) {
    WHEEL.set(ONE, 0); model.corners.forEach((c, k) => { if (!c) { WHEEL.set(ONE, (1 + k) * 16); WHEEL.set(ONE, (5 + k) * 16); return; } const a = p.yaw[k], cs = Math.cos(a), sn = Math.sin(a), S = new Float32Array([cs, 0, -sn, 0, 0, 1, 0, 0, sn, 0, cs, 0, c.pivot[0] - cs * c.pivot[0] - sn * c.pivot[2], p.lift[k] - p.roll * feet[k][0], c.pivot[2] + sn * c.pivot[0] - cs * c.pivot[2], 1]);
      const r = Math.max(0.2, c.o[1] - low), g = (p.rolled[k] / r) % (2 * Math.PI), u = unit(c.axis), q = u[0] < 0 ? -g : g, C1 = Math.cos(q), s1 = Math.sin(q), v = 1 - C1, [x, y, z] = u, m = [x * x * v + C1, y * x * v + z * s1, z * x * v - y * s1, 0, x * y * v - z * s1, y * y * v + C1, z * y * v + x * s1, 0, x * z * v + y * s1, y * z * v - x * s1, z * z * v + C1, 0], o = c.o, off = [0, 1, 2].map((i) => o[i] - (m[i] * o[0] + m[4 + i] * o[1] + m[8 + i] * o[2]));
      WHEEL.set(mul(S, new Float32Array([...m, ...off, 1])), (1 + k) * 16); WHEEL.set(S, (5 + k) * 16); }); return WHEEL;
  }
  function drawCar(L, common, flip) {
    const p = L.p, n = p.N, d = dot(n, p.P), Fl = flip ? new Float32Array([1 - 2 * n[0] * n[0], -2 * n[1] * n[0], -2 * n[2] * n[0], 0, -2 * n[0] * n[1], 1 - 2 * n[1] * n[1], -2 * n[2] * n[1], 0, -2 * n[0] * n[2], -2 * n[1] * n[2], 1 - 2 * n[2] * n[2], 0, 2 * d * n[0], 2 * d * n[1], 2 * d * n[2], 1]) : new Float32Array(ONE), eye = flip ? add(L.eye, n, -2 * (dot(n, L.eye) - d)) : L.eye;
    const step = R.LONG / Math.round(R.LONG / ARCH), next = Math.round(p.s / step) * step, post = R.at(next), over = Math.exp(-(((p.s - next) / 17) ** 2)), side = add(p.side, p.N, p.roll), up = add(p.N, p.side, -p.roll), M = frameOf(side, up, p.fwd, sub(onCar(p, 0, low, 0), [0, 0, 0])); const off = add(add(M.subarray(12, 15), up, -low), side, -across); M.set(off, 12);
    const r = R.at(p.s), a = R.on(p.s, r.w / 2), b = R.on(p.s, -r.w / 2); use('car', { ...common, uEye: eye, uPV: L.pv, uFlip: Fl, uM: M, uLo: model.lo, uSpan: model.span, uWheel: wheels(p), uMap: 0, uPaint: 1, uL: add(a.P, a.N, 0.42), uR: add(b.P, b.N, 0.42), uTan: r.T, uRoadUp: n, uPost: add(post.P, post.U, 8.5), uOver: over, uMirror: flip ? 1 : 0 });
    gl.enable(gl.CULL_FACE); gl.cullFace(flip ? gl.BACK : gl.FRONT); gl.disable(gl.BLEND);
    for (const g of parts) { if (g.glass) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } set({ uKind: [g.cut ? 1 : 0, g.glass ? 1 : 0, g.metal ? 1 : 0, g.coat ? 1 : 0], uTint: g.tint || (g.tyre ? [0.5, 0.5, 0.5] : [1, 1, 1]), uPainted: g.paint ? 1 : 0, uGloss: g.tyre ? 4 : g.gloss }); tex(0, g.map); tex(1, g.paint || white); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.count, g.wide, 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  }
  /** Spray off every tyre, the more the farther it slides, and the fire's trail: soft balls, the far ones first; mist covers, fire only adds. */
  function air(L, t, beat, burn) {
    const list = [], mist = mixv(mixv(ink.uWhite, ink.uGlow, 0.35), ink.uFog, 0.45);
    for (let i = Math.floor((t - 0.9) * 120); i < t * 120; i++) { const q = i / 120, age = t - q, p = poseAt(q), k = i & 3, a = 1.5 * p.slid[k] * smooth(age * 16) * (1 - age / 0.9) ** 1.4; if (a < 0.03) continue; const o = add(add(add(p.P, p.side, feet[k][0]), p.fwd, feet[k][1]), p.N, 0.12), run = R.SPEED * 0.82 * (1 - Math.exp(-1.7 * age)) / 1.7, side = -Math.sign(p.slip) * (3 + 5 * rand(i)) * age * p.hang, wide = 0.16 + (2.0 + 1.9 * rand(i + 0.7)) * age; list.push([add(add(add(o, p.T, run), p.left, side), p.N, (0.7 + 1.6 * rand(i + 0.3)) * age + 0.55 * (wide - 0.16)), wide, mist.map((v) => v * a * 0.30), a * 0.30]); }
    for (let i = 0; i < 40; i++) { const age = i / 40 * 0.16, p = poseAt(t - age), k = (1 - i / 40) ** 1.6 * (0.22 + p.hang) * beat, o = add(onCar(p, tail[0], tail[1], tail[2]), p.fwd, -age * 22), hot = Math.exp(-i / 5); list.push([o, 0.17 + 0.030 * i * (0.5 + p.hang * 0.5), ink.uWarm.map((v, j) => (v * 1.5 + ink.uWhite[j] * 5 * hot) * k * 0.62), 0]); }
    list.push([onCar(L.p, 0, tail[1], tail[2] - 0.1), 0.9 + 0.5 * burn, ink.uWarm.map((v) => v * burn * 0.7), 0]);
    const far = (o) => dot(sub(o, L.eye), L.F); list.sort((a, b) => far(b[0]) - far(a[0])); let n = 0; for (const [o, r, c, a] of list) { const z = far(o); if (z < 0.5 || n >= PUFFS) continue; const near = clamp((z - 0.5) / 2.5, 0, 1); puffs.set([...o, r, ...c.map((v) => v * near), a * near], 8 * n++); }
    gl.bindBuffer(A, puffB); gl.bufferSubData(A, 0, puffs, 0, n * 8); use('puff', { uPV: L.pv, uEye: L.eye, uRight: L.X, uUpw: L.Y }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(puffV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.depthMask(true); gl.disable(gl.BLEND);
  }
  function frame({ el, still = false }) {
    fit(canvas.width, canvas.height); const { main } = T, t = (still ? D.STILL_MS : Math.max(0, el)) / 1000, tt = t < R.TIME - 1 ? t : R.TIME - 1, L = lens(tt, main.w, main.h, still), p = L.p, beat = still ? 1 : 0.88 + 0.12 * Math.sin(t * 91) * Math.sin(t * 57), burn = (0.25 + p.hang) * beat, jet = onCar(p, tail[0], tail[1], tail[2] - 0.4), common = { ...ink, uEye: L.eye, uT: t, uBurn: burn, uJet: jet };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); into(T.wet); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); drawCar(L, common, true);
    into(main); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.depthMask(false); use('sky', { ...common, uInv: L.inv, uFloor: FLOOR }); full(); gl.depthMask(true);
    use('road', { ...common, uPV: L.pv, uWet: 0, uRes: [main.w, main.h], uCar: p.P, uFwd: p.fwd, uSide: p.side, uUp: p.N, uArch: R.LONG / Math.round(R.LONG / ARCH) }); tex(0, T.wet.tex); gl.bindVertexArray(road); const lap = Math.floor(p.s / R.LONG); for (const k of [lap - 1, lap, lap + 1]) { set({ uOn: R.ON.map((v) => v * k) }); gl.drawElements(gl.TRIANGLES, G.ix.length, gl.UNSIGNED_INT, 0); }
    drawCar(L, common, false); air(L, tt, beat, burn); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, main.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.flat.f); gl.blitFramebuffer(0, 0, main.w, main.h, 0, 0, main.w, main.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    let from = T.flat; T.bloom.forEach((b, i) => { into(b); use('down', { uA: 0, uPx: [0.5 / b.w, 0.5 / b.h], uFirst: i ? 0 : 1 }); tex(0, from.tex); full(); from = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = T.bloom.length - 1; i > 0; i--) { into(T.bloom[i - 1]); use('up', { uA: 0, uPx: [1 / T.bloom[i].w, 1 / T.bloom[i].h] }); tex(0, T.bloom[i].tex); full(); } gl.disable(gl.BLEND);
    into(null); use('last', { uA: 0, uB: 1, uIn: still ? 1 : smooth(el / 260), uT: (t * 60) % 100, uBg: bg }); tex(0, T.flat.tex); tex(1, T.bloom[0].tex); full();
  }
  return { frame, id: model.id, triangles: parts.reduce((n, g) => n + g.count / 3, 0), close: () => { drop(); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
}
const api = { open, roadShape, plainCar };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.T180IntroScene = api;
})(typeof self !== 'undefined' ? self : this);
