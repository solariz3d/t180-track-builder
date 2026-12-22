// app/home/world/hub/floor.js: THE FLOOR. layFloor(ctx, S, mats, rigL) finds og's floor in the scene and lays it again as this deck's concrete: its slab
// joints, painted stalls, stains and moss, in the sun and its bounce; rigL is og's bay light set (bays.js returns it), whose sheen it keeps.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fallTo } from './sun.js';
const { Fn, float, vec3, positionWorld, abs, fract, floor, smoothstep, mix, texture, hash, mx_noise_float, max, min, select, step, fwidth, lights: lightsOf } = TSL;

// a 1-D line of half-width w at signed distance x, box-filtered over the pixel's footprint f (fwidth of x): its coverage, 0..1, so a line thinner
// than a pixel fades instead of popping on and off; past a whole period on one pixel (f over 0.5..1 of the period) it tends to its mean, 2w
const pulse = (x, w, f) => { const h = f.max(1e-5).mul(0.5); return min(x.add(h), w).sub(max(x.sub(h), -w)).max(0).div(h.mul(2)).min(1); };

export function layFloor(ctx, S, mats, rigL) {
  const { scene } = ctx, { rr, HALF, S2 } = S, { haze, lightOf, air, visTex, mapUV } = mats.sun;
  // ---- the floor (og's): re-laid as the deck's square, its bay light kept, the concrete, painted bays, the sun and its bounce laid over it ----
  let ground = null;
  scene.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.alphaMap && o.material.emissiveNode) ground = o; });
  if (!ground) throw new Error('solar_carpark: og\'s floor was not found');
  { const gR = rr + 60, F = S2 + 0.7, plane = new THREE.PlaneGeometry(F, F, 1, 1), p = plane.attributes.position, u = plane.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) / gR + 1) / 2, (p.getY(i) / gR + 1) / 2);   // og's circle's own uv, so its floor picture keeps its scale
    plane.rotateX(-Math.PI / 2); ground.geometry.dispose(); ground.geometry = plane;
    const m = ground.material; m.alphaMap = null; m.transparent = false;   // (og's floor picture and its grid went: the bay's light set lights the concrete)
    const floorAlb = (P) => {
      const g = fract(P.xz.div(5.4)), jd = min(min(g.x, float(1).sub(g.x)), min(g.y, float(1).sub(g.y))).mul(5.4), joint = smoothstep(0.004, 0.02, jd).mul(0.45).add(0.55);
      const tone = mx_noise_float(vec3(P.xz.mul(0.18), 1.7)).mul(0.18).add(0.82), tyre = mx_noise_float(vec3(P.x.mul(0.25), P.z.mul(0.25), 4.2)).mul(0.5).add(0.5);
      const cell = floor(P.xz.div(5.4)), slab = hash(cell.x.mul(3.1).add(cell.y.mul(17.3)).add(2.0)).mul(0.1).sub(0.05);   // each pour its own tone
      const trowel = mx_noise_float(vec3(P.x.mul(1.6).add(P.z.mul(0.9)), P.z.mul(1.6).sub(P.x.mul(0.9)), 6.1)).mul(0.05), agg = mx_noise_float(vec3(P.xz.mul(9), 8.8)).mul(0.035);
      const stain = smoothstep(0.55, 0.85, mx_noise_float(vec3(P.xz.mul(0.55), 3.9)).mul(0.5).add(0.5)).mul(0.28);   // oil and damp
      const n = float(HALF).sub(max(abs(P.x), abs(P.z))), s = select(abs(P.x).greaterThan(abs(P.z)), P.z, P.x);
      // the stall lines (box-filtered, so the far ones fade into the concrete instead of crawling)
      const sp = s.div(2.6), fs = fwidth(sp), across = mix(pulse(fract(sp).sub(0.5), 0.022, fs), float(0.044), smoothstep(0.5, 1.0, fs));
      const stall = across.mul(smoothstep(1.85, 1.9, n)).mul(fallTo(6.8, 6.85, n)).add(pulse(n.sub(6.85), 0.05, fwidth(n)));
      const corner = step(HALF - 6, min(abs(P.x), abs(P.z)));
      const paint = stall.mul(float(1).sub(corner)).mul(smoothstep(0.35, 0.6, mx_noise_float(vec3(P.xz.mul(1.3), 5.5)).add(0.6)));
      const conc = vec3(0.34, 0.325, 0.3).mul(tone.add(slab).add(trowel).add(agg)).mul(float(1).sub(tyre.mul(0.12)).sub(stain)).mul(joint);
      // MOSS: patchy in the joints, and thicker where the floor is sheltered (the floor's AO: walls, columns, planters)
      const near = float(1).sub(texture(visTex, mapUV(P)).g), mn = mx_noise_float(vec3(P.xz.mul(0.8), 12.3)).mul(0.5).add(0.5), fine = mx_noise_float(vec3(P.xz.mul(7), 2.2)).mul(0.5).add(0.5);
      const inJoint = fallTo(0.015, mn.mul(0.08).add(0.03), jd).mul(smoothstep(0.35, 0.6, mn));
      const moss = max(inJoint, near.mul(1.4).clamp(0, 1).mul(smoothstep(0.3, 0.7, mn.mul(0.7).add(fine.mul(0.3))))).mul(smoothstep(0.25, 0.55, fine));
      return mix(mix(conc, vec3(0.55, 0.53, 0.47), paint.mul(0.75)), mix(vec3(0.03, 0.05, 0.018), vec3(0.075, 0.09, 0.03), fine), moss.mul(0.9)); };
    m.emissiveNode = Fn(() => { const P = positionWorld, Nn = vec3(0, 1, 0);
      return haze(lightOf(floorAlb(P), P, Nn), P).add(air(P)); })();
    m.colorNode = Fn(() => floorAlb(positionWorld))(); m.roughness = 0.78; m.lightsNode = lightsOf(rigL);
    m.needsUpdate = true; }
}
