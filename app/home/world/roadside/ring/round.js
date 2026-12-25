// app/home/world/roadside/ring/round.js: WHAT STANDS ROUND THE RING, for its water and its polish to mirror: the canyon's rock, and the planting beside the long pools.
//
//   skyline({ land })            steps: { width, height, data }, the rock as it is seen from the pools, worked out once from the ground's heights: for every bearing and every height
//                                over the horizon which way the first rock there faces, how far off it is, and whether there is any. No light is in it, so it holds at every hour
//   aroundOf(pic)                -> around(light, P, R, sky): what a mirrored ray meets, sky where it meets nothing. pic: skylinePicture(skyline)
//   hedgeSeen(light, q, e)       vec4(colour, how much): the planting along the long pools in their water, broken where the ground between its drifts is bare. q, e: the point and the ray in the loop's own frame (marble.js local, turned)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { noise } from '../../hub/noise.js';
import { frameOf } from './marble.js';
import { PLAN } from './pools.js';

const WIDTH = 768, HEIGHT = 128, TOP = 0.62, NEAR = 120, FAR = 5200, GROW = 1.028, EYE = 0.6;   // TOP: the steepest the picture reaches, rise over run; m: from where to where it looks; each step so much longer than the last
export function* skyline({ land }) {
  const [x0, , z0] = frameOf().place([PLAN.at + 40, 0, 0]), data = new Uint8Array(4 * WIDTH * HEIGHT);
  for (let i = 0; i < WIDTH; i++) { if (i % 24 === 23) yield; const a = ((i + 0.5) / WIDTH - 0.5) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); let top = 0;
    for (let r = NEAR; r < FAR && top < HEIGHT; r *= GROW) { const x = x0 + c * r, z = z0 + s * r, h = land.at(x, z); if (!Number.isFinite(h)) break; const to = Math.min(HEIGHT, Math.floor((h - EYE) / r / TOP * HEIGHT)); if (to <= top) continue;
      const g = 9, nx = land.at(x - g, z) - land.at(x + g, z), nz = land.at(x, z - g) - land.at(x, z + g), l = Math.hypot(nx, 2 * g, nz) || 1; for (; top < to; top++) data.set([(nx / l * 0.5 + 0.5) * 255, (nz / l * 0.5 + 0.5) * 255, r / FAR * 255, 255], 4 * (top * WIDTH + i)); }
    // over the rock its own last colour goes on with nothing behind it, so its edge is not drawn darker
    if (top > 0) for (let k = top; k < Math.min(HEIGHT, top + 3); k++) { const from = 4 * ((top - 1) * WIDTH + i); data.set([data[from], data[from + 1], data[from + 2], 0], 4 * (k * WIDTH + i)); } }
  return { width: WIDTH, height: HEIGHT, data };
}
export function skylinePicture({ width, height, data }) { const t = new THREE.DataTexture(data, width, height, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t; }

const { float, vec2, vec3, vec4, texture, atan, length, sin, exp, mix, smoothstep, select, sign, abs } = TSL;
export const aroundOf = (pic) => (light, P, R, sky) => {
  const flat = length(R.xz).max(1e-3), rise = R.y.div(flat), q = texture(pic, vec2(atan(R.z, R.x).div(2 * Math.PI).add(0.5), rise.div(TOP).clamp(0.004, 0.996))).level(0).toVar(), far = q.b.mul(FAR), y = far.mul(rise);
  const nx = q.r.mul(2).sub(1), nz = q.g.mul(2).sub(1), N = vec3(nx, float(1).sub(nx.mul(nx)).sub(nz.mul(nz)).max(0.01).sqrt(), nz), bed = sin(y.mul(0.42)).mul(0.5).add(sin(y.mul(0.17).add(1.3)).mul(0.5)).mul(0.5).add(0.5);
  const rock = light.lit(mix(vec3(0.27, 0.10, 0.055), vec3(0.50, 0.25, 0.15), bed), N, P, vec2(1, 0.8)), thin = exp(far.mul(light.U.fogK).mul(-0.75));
  return mix(sky, mix(sky, rock, thin), q.a.mul(smoothstep(TOP, TOP * 0.9, rise)));
};
export const hedgeSeen = (light, P, q, e) => { const { from, to, v1, wall } = PLAN.long, HEDGE = v1 + wall + 3.2, out = vec4(0).toVar();
  TSL.If(q.x.greaterThan(from - PLAN.at - 6), () => { const s = sign(e.z).toVar(), t = s.mul(HEDGE).sub(q.z).div(abs(e.z).max(1e-3).mul(s)).toVar(), along = q.x.add(e.x.mul(t)).toVar(), h = t.mul(e.y).toVar(), k = noise(vec3(along.mul(0.33), s.mul(4), 2)).toVar(), tall = mix(float(-0.4), k.mul(0.6).add(0.85), smoothstep(-0.26, 0.06, k)).add(smoothstep(0.12, 0.42, noise(vec3(along.mul(0.12), s.mul(9), 5))).mul(2.3));
    const leaf = light.lit(mix(vec3(0.022, 0.045, 0.014), vec3(0.06, 0.10, 0.03), k.mul(0.5).add(0.5)), vec3(0, 0.8, 0.6), P, vec2(0.45, 0.6)), here = smoothstep(from - PLAN.at - 5, from - PLAN.at - 2, along).mul(smoothstep(to - PLAN.at + 5, to - PLAN.at + 1, along)).mul(smoothstep(0.3, -0.3, h.sub(tall))).mul(select(t.greaterThan(0), float(1), float(0)));
    out.assign(vec4(leaf, here)); }); return out; };
