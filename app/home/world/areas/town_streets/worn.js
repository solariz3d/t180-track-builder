// app/home/world/areas/town_streets/worn.js: WHAT OF THE MAIN STREET IS STILL DRAWN AND NOT BAKED, close by only: panes that mirror the other side of the street, and the marks on the tar. For dress() (../stops/parts.js), as its `more`.
//   WORN                       { name: { make(light, S) -> material, cast } }
//   tag(w, wears, g, k)        puts g down with these: every point keeps where it is on its front (x, y, z in the frame one is in) and k, in the shape's colour
// clearpane: seen through; what stands behind it is there (fronthands.js). More of a mirror the flatter one looks along it, and dusty.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../../noise_short.js';

export function tag(w, wears, g, k = 0) { return w.work(() => {
  if (g.index) g = g.toNonIndexed(); const at = g.attributes.position.array.slice(), n = g.attributes.normal.array.slice(); w.put(wears, g); const list = w.of.get(wears), c = list[list.length - 1].attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZW(i, at[i * 3], at[i * 3 + 1], at[i * 3 + 2], k === 'wall' ? (n[i * 3 + 2] > 0.9 ? 1 : 2) : k); }); }

const { Fn, float, vec2, vec3, vec4, attribute, floor, fract, step, smoothstep, mix, hash, abs, pow, max, dot, cross, normalize, reflect, positionWorld, normalWorld, cameraPosition } = TSL;
const basic = (name, more) => { const m = new THREE.MeshBasicNodeMaterial(more); m.name = `town-${name}`; m.setupEnvironment = () => null; return m; };
const place = () => attribute('color', 'vec4'), UP = vec3(0, 1, 0), soft = (v, a, b, e) => smoothstep(a - e, a + e, v).mul(smoothstep(b + e, b - e, v)), noise = (x, y, z = 0) => mx_noise_float(vec3(x, y, z));
const sunDir = (light) => vec3(light.U.toSun), sunlight = (light) => vec3(light.U.sunCol).mul(light.U.oSun);

// ---- glass ----
// what a pane mirrors: the fronts over the street, the road before them, the sky over them. d: the mirrored way in the front's own frame, [right, up, out]
function street(light, p, d, r, N) { const t = float(24.8).div(d.z.max(0.02)), x = p.x.add(d.x.mul(t)), y = p.y.add(d.y.mul(t)), lot = floor(x.div(9.5)), h = hash(lot.add(500)), top = h.mul(4).add(5.4), u = fract(x.div(2.4)), paint = mix(mix(vec3(0.5, 0.4, 0.28), vec3(0.28, 0.12, 0.075), step(0.4, h)), vec3(0.3, 0.42, 0.36), step(0.78, h));
  const hollow = soft(u, 0.26, 0.74, 0.04).mul(soft(fract(y.div(3.7)), 0.24, 0.8, 0.03)), sky = light.skyOf(normalize(vec3(r.x, abs(r.y).add(0.02), r.z))), lights = light.skyOf(UP).mul(0.75).add(sunlight(light).mul(dot(sunDir(light), N).negate().max(0)));
  const wall = paint.mul(hollow.mul(-0.75).add(1)).mul(lights), road = vec3(0.1, 0.095, 0.09).mul(light.skyOf(UP).add(sunlight(light).mul(sunDir(light).y.max(0)).mul(0.6))); return mix(mix(wall, sky, smoothstep(-0.12, 0.12, y.sub(top))), road, smoothstep(0.1, -0.1, y)); }
// old glass is not flat: each pane bends what it mirrors a little
const wavy = (N, T, L) => normalize(N.add(T.mul(noise(L.x.mul(1.7), L.y.mul(1.1), 11).mul(0.014))).add(UP.mul(noise(L.x.mul(1.3), L.y.mul(1.9), 17).mul(0.014))));
function clearpane(light, S) { const m = basic('clearpane', { transparent: true, depthWrite: false }); m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), T = normalize(cross(UP, N)), L = place().toVar(), v = normalize(P.sub(cameraPosition)), G = wavy(N, T, L), r = reflect(v, G);
  const f = pow(float(1).sub(dot(v.negate(), G).max(0)), float(5)).mul(0.88).add(0.10).toVar(), grime = smoothstep(-0.2, 0.8, noise(L.x.mul(2.1), L.y.mul(1.4), 21)).mul(0.05).add(0.02).add(smoothstep(1.3, 0.8, L.y).mul(0.10)).toVar(), a = f.add(grime).min(1).toVar();
  const seen = street(light, L.xyz, vec3(dot(r, T), r.y, dot(r, N)), r, N), dust = light.lit({ P, N, alb: vec3(0.42, 0.33, 0.25), rough: float(1), shadow: S.at(P, N) }); return vec4(light.fog(mix(dust, seen, f.div(f.add(grime))), P), a); })(); return m; }

// ---- the ground at the wall's foot ----
// a crack: where a wandering noise passes nought, broken off here and there
const crack = (x, z, seed, thin) => smoothstep(thin, thin * 0.35, abs(noise(x.mul(0.62), z.mul(0.62), seed).add(noise(x.mul(3.1), z.mul(3.1), seed + 3).mul(0.16)))).mul(smoothstep(-0.05, 0.12, noise(x.mul(0.45), z.mul(0.45), seed + 9)));
// marks on the tar before it, lying over the road and its paint: a mended trench, seams run full, oil under where cars stand, sand along the kerb, paint worn through. Nothing where alpha is nought
function tarmarks(light, S) { const m = basic('tarmarks', { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); m.colorNode = Fn(() => { const P = positionWorld, N = vec3(0, 1, 0), L = place().toVar(), x = L.x, z = L.z, grit = noise(x.mul(38), z.mul(38), 7);
  const wob = noise(x.mul(1.4), z.mul(1.4), 3).mul(0.05), px = abs(x.sub(1.1).add(wob)).sub(1.5), pz = abs(z.sub(5.9).add(wob)).sub(1.05), box = max(px, pz), trench = smoothstep(0.02, -0.02, box), rim = smoothstep(0.06, 0.03, abs(box)), seam = smoothstep(0.045, 0.02, abs(z.sub(8.1).add(noise(x.mul(0.8), float(2), 5).mul(0.35)))).max(crack(x, z, 90, 0.03)).max(rim);
  const oil = smoothstep(0.15, 0.7, noise(x.mul(1.3), z.mul(1.3), 44).add(smoothstep(1.4, 0.2, abs(z.sub(5.3))).mul(0.35)).sub(0.12)), worn = smoothstep(0.1, 0.3, grit.mul(0.6).add(noise(x.mul(3), z.mul(3), 12).mul(0.5))), sand = smoothstep(0.75, 0.0, z.sub(3.2).add(noise(x.mul(1.6), z, 25).mul(0.3))).mul(grit.mul(0.3).add(0.75));
  let alb = vec3(0.066, 0.064, 0.063), a = worn.mul(0.6); const over = (colour, k) => { alb = mix(alb, colour, k); a = max(a, k); }; over(vec3(0.098, 0.094, 0.088).mul(grit.mul(0.3).add(1)), trench.mul(0.8)); over(vec3(0.020, 0.018, 0.017), oil.mul(0.85)); over(vec3(0.018, 0.017, 0.017), seam.mul(0.85)); over(vec3(0.36, 0.23, 0.15), sand.mul(0.65));
  const ends = smoothstep(6.4, 5.7, abs(x)).mul(smoothstep(9.1, 8.6, z)); return vec4(light.fog(light.lit({ P, N, alb, rough: float(1), shadow: S.at(P, N) }).add(S.lampsOn(P, N, light.U).mul(alb)), P), a.clamp(0, 1).mul(ends)); })(); return m; }

export const WORN = { clearpane: { make: clearpane }, tarmarks: { make: tarmarks } };
