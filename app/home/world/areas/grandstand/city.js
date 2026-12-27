// app/home/world/areas/grandstand/city.js: THE FAR CITY: a butte beyond the land's edge with thin towers standing on it, a shape in the haze seen from the gate.
// Nobody comes nearer than some 4 km, so it is outline and a few lights: built in code, no file. It stands at plan.js's FAR_CITY, in the world's own metres.
// rest(): awaited between its pieces, since the hub is drawing meanwhile
import { FAR_CITY as C } from '../plan.js';
import { noise, sheet, rockMaterial, plain } from './rock.js';

export async function buildCity(ctx, rest = async () => {}) {
  const { THREE, TSL } = ctx, { Fn, vec3, float, attribute, positionWorld: P, normalWorld, normalize, fract, floor, step, hash, mix } = TSL, group = new THREE.Group(); group.name = 'far-city'; group.position.set(C.x, C.y, C.z);
  const N = 120, top = C.h * 0.5, S = [[1.12, 0], [0.98, 0.05], [0.86, 0.13], [0.8, 0.17], [0.76, 0.42], [0.745, 0.5], [0.67, 0.53], [0.65, 0.78], [0.62, 0.97], [0.58, 1], [0.3, 1.02], [0, 1.02]];   // skirt, cliff, ledge, cliff, top
  const rAt = (k, a) => { const [r] = S[k], q = noise(Math.cos(a) * 2.1 + 7, k * 0.12, Math.sin(a) * 2.1), f = noise(Math.cos(a) * 9, k * 0.3, Math.sin(a) * 9), slot = Math.pow(Math.abs(noise(Math.cos(a) * 5 + 3, 1, Math.sin(a) * 5)), 0.5); return C.r * r * (1 + 0.2 * q + 0.07 * f - 0.06 * (1 - slot)); };
  const rock = new THREE.Mesh(sheet(THREE, N, S.length - 1, (i, k) => { const a = -i / N * Math.PI * 2, r = rAt(k, a); return [r * Math.cos(a), S[k][1] * top + (k > 7 ? 4 * noise(Math.cos(a) * 4, 0, Math.sin(a) * 4) : 0), r * Math.sin(a)]; }), rockMaterial(ctx, { coarse: true }));

  await rest();
  // the towers: blades that widen a little upward, tallest in the middle, with slabs between; a rim of low houses; two dishes of a road ramp up the skirt
  const pos = [], nor = [], lamp = [], ix = [], tmp = new THREE.Vector3(), quad = (a, b, c, d, l) => { const k = pos.length / 3; tmp.crossVectors(new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize(); for (const p of [a, b, c, d]) { pos.push(...p); nor.push(tmp.x, tmp.y, tmp.z); lamp.push(l); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const block = (x, z, w, d, y0, h, turn, flare, l) => { const c = Math.cos(turn), s = Math.sin(turn), q = (u, v, y, f) => [x + c * u * w / 2 * f - s * v * d / 2 * f, y, z + s * u * w / 2 * f + c * v * d / 2 * f], a = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    for (let i = 0; i < 4; i++) { const p = a[i], r = a[(i + 1) % 4]; quad(q(...p, y0, 1), q(...r, y0, 1), q(...r, y0 + h, flare), q(...p, y0 + h, flare), l); } quad(...a.map((p) => q(...p, y0 + h, flare)), 0); };
  let seed = 11; const R = () => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
  for (let i = 0; i < 46; i++) { await rest(); const a = R() * 6.283, q = Math.pow(R(), 0.8), r = q * C.r * 0.42, tall = (1 - q) * (0.55 + 0.45 * R()), h = 24 + (C.h - top - 30) * Math.pow(tall, 1.15), w = 13 + 15 * R(); block(r * Math.cos(a), r * Math.sin(a), w, w * (0.35 + 0.4 * R()), top - 4, h, a + 0.4 * R(), 1.05 + 0.2 * R(), 1);
    if (tall > 0.5) { block(r * Math.cos(a), r * Math.sin(a), w * 2.1, w * 1.5, top + h * 0.62, 3, a, 1, 0); block(r * Math.cos(a), r * Math.sin(a), 1.6, 1.6, top + h - 5, 34, 0, 0.4, 0); } }
  for (let i = 0; i < 90; i++) { await rest(); const a = R() * 6.283, r = C.r * (0.4 + 0.16 * R()); block(r * Math.cos(a), r * Math.sin(a), 16 + 22 * R(), 12 + 10 * R(), top - 6, 10 + 16 * R(), a, 1, 1); }
  for (let i = 0; i < 26; i++) { await rest(); const a = 1.2 + i * 0.075, r = C.r * (1.0 - i * 0.0035); block(r * Math.cos(a), r * Math.sin(a), 7, 34, 14 + i * 5.2, 3, a, 1, 0); }
  await rest();
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aLamp', new THREE.Float32BufferAttribute(lamp, 1)); g.setIndex(ix);
  const L = ctx.light, W = normalize(normalWorld), cell = floor(P.div(vec3(9, 7, 9))), on = step(0.72, hash(cell.x.add(cell.y.mul(57)).add(cell.z.mul(131)))).mul(attribute('aLamp', 'float')).mul(step(0.4, fract(P.y.div(7)))), band = step(0.45, fract(P.y.div(7))).mul(attribute('aLamp', 'float'));
  await rest();
  const wall = mix(vec3(0.60, 0.53, 0.45), vec3(0.24, 0.24, 0.25), band.mul(0.6));
  // some 4 km of lit dust stand before it: by day it goes to the blue the ranges behind it have, by night only its lamps carry
  const veiled = (c) => { const sky = L.fog(vec3(0), P).div(L.haze(P).max(0.05)); const foot = TSL.smoothstep(top, 0, P.y.sub(C.y)); return mix(c, sky.mul(mix(vec3(0.70, 0.79, 0.90), vec3(0.94, 0.96, 0.98), foot)), foot.mul(0.24).add(0.68).mul(L.U.night.oneMinus())); }, bare = rock.material.colorNode; rock.material.colorNode = Fn(() => veiled(bare))();
  const towers = new THREE.Mesh(g, plain(ctx, Fn(() => veiled(L.fog(L.lit(wall, W, P).add(vec3(1.0, 0.62, 0.3).mul(on).mul(L.U.night).mul(float(1.6))), P)))()));
  rock.name = 'far-city-rock'; towers.name = 'far-city-towers'; group.add(rock, towers);
  return { group, tris: rock.geometry.index.count / 3 + ix.length / 3, dispose() { for (const m of [rock, towers]) { m.geometry.dispose(); m.material.dispose(); } } };
}
