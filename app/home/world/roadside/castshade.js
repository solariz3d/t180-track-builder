// app/home/world/roadside/castshade.js: THE SHADOWS OF POSTS, RAILS, LAMPS AND SIGNS, on whatever stands in their way: sand, tar, rock, a wall, a bridge, water.
//
// They are thin and there are thousands. A depth picture from the sun would want points a centimetre wide to hold a post. This one, POINTS a side over what is near the eye, holds LINES: in each point the
// nearest line as the sun sees it: how far that lies from the point's middle, which way it runs, how thick it is and how high it hangs. Whoever asks for the light at a place works out his own
// distance to that line, so an edge is straight and sharp however coarse the picture. How far the line hangs before the place says how soft its shadow is there: the sun is no point.
// A point knows one line, so what crosses or meets has a quarter of the picture each (POST, BEAM, POLE, ARM): in one and the same a post left a lit hole in the shadow of the beam it carries, and a rail beyond
// the ground that asks, which throws nothing there, cut the lamp's pole before it to pieces.
// It is drawn again when the eye has gone MOVED m or the sun has TURNED, and at no other time.
//
//   casting(line, made, lamps) -> [numbers]    pure, in steps as lay.js has them. made: what rail.js and signs.js handed on, { strips, copies } each. ONE CAST is SIZE numbers:
//       0-3    where the line begins, and half its thickness      4-7    where it ends, and half its height if it is a band that stands upright (a beam, a plate)
//       8      1 where street lamps stand by that road: under them the moon's shadow is hardly there      9      which quarter it goes into
//   openCasts({ sun, night })  -> { at(P), fill(casts), look(eye, renderer), whole(), dispose() }
//       at(P)   TSL: 1 in the light, less in a shadow. The desert has it in its one shade for everything (outside/desert.js shadeOf)
//               A material may read sixteen pictures and this is one of them: one that has no room for it says `material.thinShadows = false`, and stands in none (areas/cave/stone.js)
//       look    once a frame. The picture is taken after that frame, never inside it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { LAMP } from './place.js';
import { whole } from './lay.js';
import { either } from '../depth.js';

export const SIZE = 10, SEEN = 170, POINTS = 1024;   // SEEN, m: no shadow further from the eye than this
const DISC = 0.00465, NEAR = 0.12, HIGH = 6.9;      // half the sun's own width; m: a line throws nothing on what is this near behind it, which is itself; where a lamp's pole ends and its neck begins (lamps.js)
const MOVED = 8, TURNED = Math.cos(0.05 * Math.PI / 180), ROUND = SEEN + MOVED + 2, REACH = 1.6;   // m, half the picture's side; m to each side of a line in which it is written down
const POST = 0, BEAM = 1, POLE = 2, ARM = 3;
const LOW = [0.02, 0.05], PIXEL = 0.0009;           // the sun's height at which shadows begin; how wide a point of the screen is at 1 m, about

// ---- what throws one ----
export const castsOf = (...a) => whole(casting(...a));
export function* casting(line, { rail, signs }, lamps) {
  const out = [], lit = lamps.length ? 1 : 0, put = (kind, a, b, r, tall = 0) => out.push([...a, r, ...b, tall, lit, kind]);
  // the beam by its far rows (two points each, the lower lip and the upper), the posts up to its lower lip
  for (const e of rail.strips) if (e.name === 'rail, far') for (const m of e.parts) { const mid = (i) => [0, 1, 2].map((k) => (m.position[6 * i + k] + m.position[6 * i + 3 + k]) / 2), tall = Math.abs(m.position[4] - m.position[1]) / 2, n = m.position.length / 6;
    for (let i = 0; i + 1 < n; i++) { if (i % 16 === 15) yield 'what throws a shadow'; put(BEAM, mid(i), mid(i + 1), 0.02, tall); } }
  for (const c of rail.copies) if (c.name === 'rail post') for (const p of c.at) { if (out.length % 64 === 63) yield 'what throws a shadow'; if (p.tall > 0.6) put(POST, [p.x, p.y, p.z], [p.x, p.y + p.tall - 0.3, p.z], 0.057); }
  // markers, boards and signs: a plate from its first corner to the furthest from it, and what it stands on
  for (const e of signs.strips) { if (e.level !== 'near') continue; if (out.length % 16 === 15) yield 'what throws a shadow'; const P = e.position, foot = Math.min(...P.filter((_, i) => i % 3 === 1));
    if (e.part === 'marker') { let top = -Infinity; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]); put(POST, [e.at[0], foot, e.at[1]], [e.at[0], top, e.at[1]], 0.05); continue; }
    const y0 = P[1], y1 = P[7]; let far = 0, best = 0; for (let i = 0; i < P.length; i += 3) { const d = Math.hypot(P[i] - P[0], P[i + 2] - P[2]); if (d > best) { best = d; far = i; } }
    const along = (d, y) => [P[0] + (P[far] - P[0]) * d / best, y, P[2] + (P[far + 2] - P[2]) * d / best]; put(BEAM, along(0, (y0 + y1) / 2), along(best, (y0 + y1) / 2), 0.012, (y1 - y0) / 2);
    for (const d of best > 1.4 ? [0.35, best - 0.35] : [best / 2]) put(POST, along(d, foot), along(d, y0), 0.033); }
  // a lamp by its own shape (lamps.js): the pole, the neck in its four bends, the head, and the stay that holds the neck
  for (const c of lamps) { yield 'what throws a shadow'; const H = LAMP.height, A = LAMP.arm, l = Math.hypot(c.head[0] - c.x, c.head[2] - c.z) || 1, hx = (c.head[0] - c.x) / l, hz = (c.head[2] - c.z) / l, at = (d, y) => [c.x + hx * d, c.y + y * c.tall, c.z + hz * d];
    put(POLE, at(0, 0), at(0, HIGH), 0.078); const neck = [[0, HIGH], [0.16, H - 0.28], [0.62, H + 0.02], [1.35, H + 0.12], [A - 0.3, H + 0.1]]; for (let i = 0; i < 4; i++) put(ARM, at(...neck[i]), at(...neck[i + 1]), 0.05 - 0.004 * i);
    put(ARM, at(A - 0.36, H + 0.07), at(A + 0.36, H + 0.04), 0.12); put(ARM, at(0, 6.1), at(0.75, H - 0.02), 0.016); }
  return out;
}

// ---- the picture, and what is read out of it ----
export function openCasts({ sun, night }) {
  const { Fn, If, float, vec2, vec3, vec4, uniform, attribute, dot, normalize, length, abs, mix, max, smoothstep, varying, textureLoad, ivec2, floor, cameraPosition, cos, sin, atan } = TSL;
  const vec = () => new THREE.Vector3(), now = { c: vec(), s: vec(), a: vec(), b: vec(), on: 0 }, told = (type, get) => uniform(get(), type).onRenderUpdate(get);   // (set as three draws: a number the page sets itself has the whole world painted anew when it jumps, held.js)
  const C = told('vec3', () => now.c), S = told('vec3', () => now.s), E1 = told('vec3', () => now.a), E2 = told('vec3', () => now.b), ON = told('float', () => now.on);
  const target = new THREE.RenderTarget(2 * POINTS, 2 * POINTS, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true }); target.texture.name = 'thin shadows';

  // each line a strip REACH wide to each side, in the sun's own plane; the depth is how far off the line is, so where two strips lie over one another the nearer line is kept
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 0, 0, 0, 1, 0, 1, -1, 0, 1, 0, 0, 1, 1, 0]), 3)); g.setIndex([0, 3, 1, 3, 4, 1, 1, 4, 2, 4, 5, 2]); g.instanceCount = 0;
  const mat = new THREE.NodeMaterial(); mat.side = THREE.DoubleSide; mat.fog = false; { const from = attribute('aFrom', 'vec4'), to = attribute('aTo', 'vec4'), flat = (p) => vec2(dot(p, E1), dot(p, E2)), u = attribute('position', 'vec3').x, v = attribute('position', 'vec3').y;
    const kind = floor(to.w.div(4)), tall = to.w.sub(kind.mul(4)), low = floor(kind.div(2)), right = kind.sub(low.mul(2));   // (fill: the quarter and the height in one number)
    const A = from.xyz.sub(C), B = to.xyz.sub(C), a = flat(A), b = flat(B), l = length(b.sub(a)), way = TSL.select(l.greaterThan(1e-4), b.sub(a).div(max(l, 1e-4)), vec2(1, 0)), n = vec2(way.y.negate(), way.x);
    const w = abs(from.w).add(tall.mul(abs(dot(vec2(E1.y, E2.y), n)))), wide = w.add(REACH), d = v.mul(wide), p = mix(a, b, u).add(way.mul(u.mul(2).sub(1).mul(0.06))).add(n.mul(d)), z = abs(d).sub(w).add(2).div(8).clamp(0, 1);
    const o = p.div(ROUND), own = varying(o);   // what runs over into another quarter is left out
    mat.vertexNode = vec4(o.x.mul(0.5).add(right).sub(0.5), o.y.mul(0.5).sub(low).add(0.5), either(z, float(1).sub(z)), 1); mat.maskNode = max(abs(own.x), abs(own.y)).lessThan(1); mat.fragmentNode = vec4(varying(d), varying(atan(way.y, way.x)), varying(w.mul(from.w.sign())), varying(mix(dot(A, S), dot(B, S), u))); }
  const mesh = new THREE.Mesh(g, mat), scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(); mesh.frustumCulled = false; scene.add(mesh);

  const at = Fn(([P], builder) => { if (builder.material && builder.material.thinShadows === false) return float(1); const v = P.sub(C).toVar(), k = float(1).toVar(), out = length(v).toVar();
    If(ON.greaterThan(0).and(out.lessThan(SEEN)), () => { const q = vec2(dot(v, E1), dot(v, E2)).toVar(), high = dot(v, S).toVar(), cell = floor(vec2(q.x, q.y.negate()).div(ROUND).mul(0.5).add(0.5).mul(POINTS)).toVar(), mid = cell.add(0.5).div(POINTS).mul(2).sub(1).mul(ROUND), by = q.sub(vec2(mid.x, mid.y.negate())).toVar(), far = length(P.sub(cameraPosition)).mul(PIXEL).toVar();
      const thrown = (right, low) => { const T = textureLoad(target.texture, ivec2(cell.add(vec2(right * POINTS, low * POINTS)))).toVar(), w = abs(T.z), off = abs(T.x.add(dot(by, vec2(sin(T.y).negate(), cos(T.y))))), gap = T.w.sub(high), soft = gap.max(0).mul(DISC).add(far), W = w.add(soft), dark = w.div(W.add(w).mul(0.5).max(1e-6)).min(1);
        return TSL.select(w.greaterThan(0).and(gap.greaterThan(NEAR)), float(1).sub(smoothstep(max(w.sub(soft), 0), W, off)).mul(dark).mul(TSL.select(T.z.lessThan(0), float(1).sub(float(night).mul(0.9)), float(1))), float(0)); };
      k.assign(float(1).sub(max(max(thrown(0, 0), thrown(1, 0)), max(thrown(0, 1), thrown(1, 1))).mul(smoothstep(SEEN, SEEN * 0.65, out)).mul(ON))); });
    return k; });

  let lines = 0, due = false, gone = false, drawn = false; const eyeWas = new THREE.Vector3(Infinity, 0, 0), sunWas = vec(), colour = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const fill = (casts) => { lines = casts.length; const F = new Float32Array(4 * lines), T = new Float32Array(4 * lines); casts.forEach((c, i) => { F.set(c.slice(0, 4), 4 * i); if (c[8]) F[4 * i + 3] *= -1; T.set(c.slice(4, 8), 4 * i); T[4 * i + 3] += 4 * c[9]; });
    g.setAttribute('aFrom', new THREE.InstancedBufferAttribute(F, 4)); g.setAttribute('aTo', new THREE.InstancedBufferAttribute(T, 4)); g.instanceCount = lines; eyeWas.x = Infinity; };
  const take = (renderer) => { due = false; if (gone) return; const s = sunWas; now.c.copy(eyeWas); now.s.copy(s); now.a.crossVectors(up, s); if (now.a.lengthSq() < 1e-8) now.a.set(1, 0, 0); now.a.normalize(); now.b.crossVectors(s, now.a);
    const was = renderer.getRenderTarget(), mrt = renderer.getMRT(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(colour); renderer.setRenderTarget(target); renderer.setMRT(null); renderer.autoClear = true; renderer.setClearColor(0x000000, 0);
    try { renderer.render(scene, camera); drawn = true; } finally { renderer.setRenderTarget(was); renderer.setMRT(mrt); renderer.autoClear = auto; renderer.setClearColor(colour, alpha); } };
  const look = (eye, renderer) => { if (!lines || !renderer.backend || !renderer.backend.isWebGPUBackend) return; now.on = drawn ? THREE.MathUtils.smoothstep(sun.y, ...LOW) : 0; if (sun.y < LOW[0]) return;   // (the way the rows of a picture lie is WebGPU's)
    if (due || (eyeWas.distanceTo(eye) < MOVED && sunWas.dot(sun) > TURNED)) return; eyeWas.copy(eye); sunWas.copy(sun).normalize(); due = true; setTimeout(() => take(renderer), 0); };
  return { at, fill, look, whole: () => !due, dispose: () => { gone = true; target.dispose(); g.dispose(); mat.dispose(); } };
}
