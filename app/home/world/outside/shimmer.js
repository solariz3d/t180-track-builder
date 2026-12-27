// app/home/world/outside/shimmer.js: THE SHIMMER OF HOT AIR, far off and low over flat ground: the finished picture is read a hair to the side there.
//
//   makeShimmer({ land, camera, clear, hub })   clear: m round the hub's middle where the air is never hot; hub { r, y }: nothing seen inside it is bent
//     .bend(colour, depth)   the scene's own picture and depth in, the colour bent (a node); world the one pass that finishes the picture reads
//     .step(dt, strong)      once a frame; strong 0: nothing is worked out
//
// HOW MUCH is a sum along the line of sight: the hot air is a few metres deep (DEEP) and lies on what is flat, so a level look over a kilometre of sand goes through all of it, and a look down from the
// rim or from the air through hardly any. The land's heights, one number each CELL metres, and how flat it is there are one small picture. Nothing nearer than FROM is ever bent.
// WHAT STANDS IN FRONT STAYS: where the bent look would land on something much nearer than what it left, or on anything in the hub, the straight look is kept.
// It ripples by the direction one looks in and not by the place on the screen, so it stays out there as the eye turns, and a longer lens shows it larger, as it does.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { HALF } from './land.js';
import { noise } from '../hub/noise.js';
const { Fn, If, Loop, uniform, uv, vec2, vec3, float, length, exp, min, smoothstep, texture, getViewPosition, select } = TSL;

export const CELL = 40, FROM = 180, FAR = 4500, DEEP = 2.6, MUCH = 800, WIDE = 0.0030;   // m; m; m, no hot air counted past it; m; m of hot air for most of the bend; rad, about the most it bends
const FLAT = [0.025, 0.09], TAPS = 8;

/** height and share of hot air at each point of the grid: [y, hot, ...]. Hot is what lies flat, and not inside `clear` */
export function hotGround({ H, N, cell }, clear) {
  const out = new Float32Array(N * N * 2);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = Math.max(0, j - 1), d = Math.min(N - 1, j + 1);
    const slope = Math.hypot((H[j * N + b] - H[j * N + a]) / ((b - a) * cell), (H[d * N + i] - H[c * N + i]) / ((d - c) * cell)), u = Math.min(1, Math.max(0, (FLAT[1] - slope) / (FLAT[1] - FLAT[0])));
    out[2 * q] = H[q]; out[2 * q + 1] = Math.hypot(i * cell - HALF, j * cell - HALF) < clear ? 0 : u * u * (3 - 2 * u); }
  return out;
}

export function makeShimmer({ land, camera, clear, hub }) {
  const g = land.grid(CELL), v = hotGround(g, clear), half = new Uint16Array(v.length); for (let i = 0; i < v.length; i++) half[i] = THREE.DataUtils.toHalfFloat(v[i]);
  const tex = new THREE.DataTexture(half, g.N, g.N, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const age = uniform(0), strong = uniform(0), inv = uniform(camera.projectionMatrixInverse), proj = uniform(camera.projectionMatrix), world = uniform(camera.matrixWorld);
  const ground = (P) => texture(tex, P.xz.add(HALF).div(CELL).add(0.5).div(g.N)).level(0).xy;
  const bend = (colour, depth) => Fn(() => { const here = uv().toVar(), to = here.toVar();
    If(strong.greaterThan(0), () => { const V = getViewPosition(here, depth.sample(here).r, inv).toVar(), far = length(V).toVar();
      If(far.greaterThan(FROM), () => { const eye = world.mul(TSL.vec4(0, 0, 0, 1)).xyz.toVar(), d = world.mul(TSL.vec4(V.div(far), 0)).xyz.toVar(), P = eye.add(d.mul(far)), inHub = (p) => length(p.xz).lessThan(hub.r).and(p.y.lessThan(hub.y));
        const end = min(far, FAR), hot = float(0).toVar();
        // closer together near the eye, where a metre of height is more of the picture
        Loop(TAPS, ({ i }) => { const a = i.toFloat().add(0.5).div(TAPS), s = end.sub(FROM).mul(a.mul(a)).add(FROM), Q = eye.add(d.mul(s)), k = ground(Q); hot.addAssign(k.y.mul(exp(Q.y.sub(k.x).max(0).div(-DEEP))).mul(a.mul(2))); });
        const much = float(1).sub(exp(hot.mul(end.sub(FROM)).div(-TAPS * MUCH))).mul(select(inHub(P), float(0), strong)).toVar();
        If(much.greaterThan(0.02), () => {
          // fine flat ripples that climb, broken up by a slower and larger swell
          const slow = noise(vec3(d.x.add(d.z.mul(1.7)).mul(70), d.y.mul(190).sub(age.mul(0.9)), age.mul(0.5))), n = noise(vec3(d.x.sub(d.z.mul(1.3)).mul(260), d.y.mul(900).sub(age.mul(3.1)), age.mul(1.3).add(slow)));
          const off = vec2(n.mul(0.75).add(slow.mul(0.35)), n.mul(-0.45).add(slow.mul(0.6))).mul(much).mul(WIDE), q = here.add(off.mul(vec2(proj.element(0).x, proj.element(1).y)).mul(0.5)).clamp(0.001, 0.999).toVar();
          const T = getViewPosition(q, depth.sample(q).r, inv).toVar(), there = length(T);
          to.assign(select(there.lessThan(far.mul(0.6)).or(there.lessThan(FROM)).or(inHub(world.mul(TSL.vec4(T, 1)).xyz)), here, q)); }); }); });
    return colour.sample(to); })();
  return { bend, step: (dt, k) => { age.value += dt; strong.value = k; }, dispose: () => tex.dispose() };
}
