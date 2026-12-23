// app/home/world/hub/floor.js: THE FLOOR. layFloor(ctx, S, mats, rigL) finds og's floor in the scene and lays it again as this building's concrete: a disc out to
// the wall round the ground's planting, its joints on rings round the centre, stains and moss, in the sun and its bounce; rigL is og's bay light set (bays.js
// returns it), whose sheen it keeps. The lanes are drawn over it by roads.js.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { noise as mx_noise_float } from './noise.js';   // three's, quicker to compile
import { fallTo } from './sun.js';
const { Fn, float, vec3, positionWorld, fract, floor, length, atan, smoothstep, mix, hash, max, min, fwidth, lights: lightsOf } = TSL;

// a 1-D line of half-width w at signed distance x, box-filtered over the pixel's footprint f (fwidth of x): its coverage, 0..1, so a line thinner
// than a pixel fades instead of popping on and off; past a whole period on one pixel (f over 0.5..1 of the period) it tends to its mean, 2w
const pulse = (x, w, f) => { const h = f.max(1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };

export function layFloor(ctx, S, mats, rigL) {
  const { scene } = ctx, { rr, edge, sheets = 5.4 } = S, { haze, lightOf, air, aoMap } = mats.sun, TAU = 2 * Math.PI;
  let ground = null;
  scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.alphaMap && o.material.emissiveNode) ground = o; });
  if (!ground) throw new Error('solar_carpark: og\'s floor was not found');
  { const disc = new THREE.CircleGeometry(edge + 0.35, 192).rotateX(-Math.PI / 2);
    ground.geometry.dispose(); ground.geometry = disc; ground.name = 'hub-floor';
    const m = ground.material; m.alphaMap = null; m.transparent = false;   // (og's floor picture and its grid went: the bay's light set lights the concrete)
    const floorAlb = (P) => {
      // the pours follow the circle: rings `sheets` deep, each cut into pours about as long, its cuts turned from its neighbours'. A ring's joint lies on the
      // cars' own circle's bays, never under a turntable's middle
      const r = length(P.xz), a = atan(P.z, P.x).div(TAU).add(1), q = r.sub(rr).div(sheets).add(20.5), ring = floor(q), mid = ring.sub(20).mul(sheets).add(rr).max(sheets * 0.5), n = floor(mid.mul(TAU / sheets).add(0.5)).max(3);
      const s = a.mul(n).add(hash(ring.add(3))), fr = fract(q), fs = fract(s), jd = min(min(fr, float(1).sub(fr)).mul(sheets), min(fs, float(1).sub(fs)).div(n).mul(TAU).mul(r));
      const f = max(fwidth(P.x), fwidth(P.z)), joint = float(1).sub(pulse(jd, 0.009, f).mul(0.5));
      const slab = hash(ring.mul(17.3).add(floor(s).mod(n).mul(3.1)).add(2.0)).mul(0.1).sub(0.05);   // each pour its own tone
      const tone = mx_noise_float(vec3(P.xz.mul(0.18), 1.7)).mul(0.18).add(0.86), tyre = mx_noise_float(vec3(P.x.mul(0.25), P.z.mul(0.25), 4.2)).mul(0.5).add(0.5), close = fallTo(0.02, 0.12, f);
      const trowel = mx_noise_float(vec3(P.x.mul(1.6).add(P.z.mul(0.9)), P.z.mul(1.6).sub(P.x.mul(0.9)), 6.1)).mul(0.05), agg = mx_noise_float(vec3(P.xz.mul(9), 8.8)).mul(0.035).add(mx_noise_float(vec3(P.xz.mul(31), 2.4)).mul(0.03)).mul(close);
      const stain = smoothstep(0.55, 0.85, mx_noise_float(vec3(P.xz.mul(0.55), 3.9)).mul(0.5).add(0.5)).mul(0.28);   // oil and damp
      const conc = vec3(0.385, 0.375, 0.355).mul(tone.add(slab).add(trowel).add(agg)).mul(float(1).sub(tyre.mul(0.12)).sub(stain)).mul(joint);
      // MOSS: patchy in the joints, and thicker where the floor is sheltered (the floor's AO: walls, columns, planters)
      const near = float(1).sub(aoMap(P)), mn = mx_noise_float(vec3(P.xz.mul(0.8), 12.3)).mul(0.5).add(0.5), fine = mx_noise_float(vec3(P.xz.mul(7), 2.2)).mul(0.5).add(0.5);
      const inJoint = fallTo(0.01, mn.mul(0.06).add(0.02), jd).mul(smoothstep(0.42, 0.7, mn)).mul(close);
      const moss = max(inJoint, near.mul(1.2).clamp(0, 1).mul(smoothstep(0.38, 0.75, mn.mul(0.7).add(fine.mul(0.3))))).mul(smoothstep(0.25, 0.55, fine));
      return mix(conc, mix(vec3(0.03, 0.05, 0.018), vec3(0.075, 0.09, 0.03), fine), moss.mul(0.8)); };
    m.emissiveNode = Fn(() => { const P = positionWorld, Nn = vec3(0, 1, 0);
      return haze(lightOf(floorAlb(P), P, Nn), P).add(air(P)); })();
    m.colorNode = Fn(() => floorAlb(positionWorld))(); m.roughness = 0.78; m.lightsNode = lightsOf(rigL);
    m.needsUpdate = true; }
}
