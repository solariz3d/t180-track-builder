// app/home/world/hub/shell.js: THE HUB'S CONCRETE: the slab's underside, the ribs and the columns, the lower ring with its pillars and wall, and the gate.
// Its shapes are in shell_geo.js; what build is given and who draws what at the roof is set out in sizes.js.
//
//   build(ctx, S, mats) -> { group, footprints, dispose, troughs, info }
//     troughs   where the green goes: { name, r0, r1, y, arc: null | [a0, a1] } (soil level y; arc: the part that is planted, null all round)
//   pillarOutline(inX, outX)   a pillar's shape, for the upper ring's pillars too (shell_geo.js)
//
// THE LIGHT. What hangs under the slab takes the room's own light (mats.mat). What is seen from outside is lit here (basic): the open sky, the sun past the
// ring's overhang and the pillars, and the sunlit sand's warm light thrown up under it. After dark the line of light under the lip lights the pillars' heads.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { TAU } from './sizes.js';
import { frameGeo, soffitGeo, ringGeo, soilGeo, gateGeo, glowGeo, pillarGeo, pillarOutline, troughs, RIB } from './shell_geo.js';
export { pillarOutline };
const { Fn, float, vec2, vec3, positionWorld, normalWorld, cameraPosition, attribute, normalize, dot, abs, fract, length, smoothstep, mix, max, min, step, select, sqrt, pow, atan, hash, floor, fwidth, mx_noise_float } = TSL;

const SUN_I = 4.0, SKY = 0.4 / 0.095;                 // as the roof's: the sun on a face square to it; the open sky's light over the core's
const SAND = [0.46, 0.27, 0.17], CAST = [1.16, 1.02, 0.88];   // the desert's dust; the outside's concrete, warmer than the room's (made with the sand it stands on)
const LAMP = [1.0, 0.78, 0.5];
const fallTo = (a, b, x) => float(1).sub(smoothstep(a, b, x));

// board-cast concrete: boards 0.3 m wide with their seams, grain and tone, and the holes of the form's ties. Every line and hole is filtered over the pixel it
// falls on, so far off it fades to its mean instead of breaking into dashes that crawl as the camera moves
const line = (d, w, f) => { const h = f.max(1e-4).mul(0.5); return min(d.add(h), w).sub(max(d.sub(h), -w)).max(0).div(h.mul(2)).min(1); };
const cast = Fn(([u, v]) => {
  const q = v.div(0.3), bi = floor(q), fv = fwidth(v), fu = fwidth(u), near = fallTo(0.05, 0.3, max(fu, fv));
  const d = abs(fract(q.add(0.5)).sub(0.5)).mul(0.3), seam = float(1).sub(line(d, 0.007, fv).mul(0.42));
  const tone = hash(bi.add(17)).mul(0.1).sub(0.05).mul(near), grain = mx_noise_float(vec3(u.mul(0.9), v.mul(11), bi.mul(1.7))).mul(0.06).mul(near), mottle = mx_noise_float(vec3(u.mul(0.13), v.mul(0.13), 3.3)).mul(0.13);
  const tu = fract(u.div(1.2)).sub(0.5).mul(1.2), tv = fract(v.div(0.9).add(0.5)).sub(0.5).mul(0.9), f = max(fu, fv), hole = float(1).sub(fallTo(float(0.024), float(0.04).add(f), length(vec2(tu, tv))).mul(0.6).mul(float(0.06).div(f.add(0.06))));
  return vec3(0.40, 0.385, 0.36).mul(float(1).add(tone).add(grain).add(mottle)).mul(seam).mul(hole); });

export function build(ctx, S, mats) {
  const { mat, basic, formply, toSun, sunCol, uAmb, uDay, haze } = mats, { lower: R, gate: G } = S;
  const group = new THREE.Group(); group.name = 'hub-shell';
  const add = (o, name) => { o.name = name; group.add(o); return o; }, board = attribute('board', 'vec2'), made = [];
  const own = (m) => { made.push(m); return m; };

  // ---- under the slab: the room's light ----
  const frame = own(mat((P) => { const damp = smoothstep(0.3, 0.75, mx_noise_float(vec3(P.xz.mul(0.35), P.y.mul(0.5)))).mul(0.12), worn = fallTo(0.05, 0.7, P.y).mul(0.3);   // scuffed and dusty at the foot
    return cast(board.x, board.y).mul(1.12).mul(float(1).sub(damp).sub(worn)); }));
  add(new THREE.Mesh(frameGeo(S), frame), 'ribs and columns');
  const sheets = Math.round(TAU * S.rr / 1.2) * 1.2 / TAU;   // the soffit's ply laid round the centre, a whole number of sheets to the circle
  add(new THREE.Mesh(soffitGeo(S), own(mat((P) => (formply || cast)(length(P.xz), atan(P.z, P.x).mul(sheets)).mul(1.25)))), 'soffit');

  // ---- outside ----
  const facing = (P) => { const N = normalize(normalWorld); return select(dot(N, cameraPosition.sub(P)).greaterThan(0), N, N.negate()); };
  const hl = max(length(toSun.xz), 1e-3), dir = toSun.xz.div(hl), tan = toSun.y.div(hl), night = float(1).sub(uDay);
  const headIn = -2.55, headOut = R.r1 - 0.75 - R.pillarR;
  const outTo = (P, r) => { const b = dot(P.xz, dir), q = b.mul(b).sub(dot(P.xz, P.xz)).add(r * r); return sqrt(max(q, 0)).sub(b); };   // metres along the ground toward the sun until the circle r is left
  // the sun on a point outside: under the ring its ray must leave below the lip, and between the pillars; toward the building it never does
  const sunAt = (P) => { const out = outTo(P, R.r1), y = P.y.add(out.mul(tan)), low = step(P.y, R.y0 + 0.1).mul(step(length(P.xz), R.r1 - 0.02));
    const soft = float(0.06).add(out.mul(0.012)), clear = fallTo(float(R.y0 + 0.4).sub(soft), float(R.y0 + 0.4).add(soft), y);
    const s = outTo(P, R.pillarR), q = P.xz.add(dir.mul(s)), t = P.y.add(s.mul(tan)).div(R.y0).clamp(0, 1), er = q.div(R.pillarR), cr = max(abs(dot(dir, er)), 0.15), ct = abs(dir.x.mul(er.y).sub(dir.y.mul(er.x)));
    const deep = float(0.66).add(pow(max(t.sub(0.22), 0).div(0.78), float(2.8)).mul((headOut - headIn) / 2 - 0.66)), w = float(0.25).add(deep.mul(ct).div(cr)), k = float(0.03).add(s.mul(0.01));
    const off = abs(fract(atan(q.y, q.x).sub(G.a).div(R.step)).sub(0.5)).mul(R.step * R.pillarR), away = step(9.3, abs(q.x.mul(-Math.sin(G.a)).add(q.y.mul(Math.cos(G.a)))).add(step(q.x.mul(Math.cos(G.a)).add(q.y.mul(Math.sin(G.a))), 0).mul(99)));
    const past = float(1).sub(fallTo(w.sub(k), w.add(k), off).mul(away).mul(step(0.9, s)));
    return mix(float(1), clear.mul(past), low); };
  const light = (alb, P, N) => { const r = length(P.xz), under = step(P.y, R.y0 + 0.1).mul(smoothstep(-1.2, 0.6, float(R.r1).sub(r)));
    const deep = under.mul(smoothstep(0, 6, float(R.r1).sub(r))), shut = float(1).sub(under.mul(0.3)).sub(deep.mul(0.32)).mul(float(1).sub(under.mul(fallTo(0, 0.9, float(R.y0).sub(P.y))).mul(0.3)));   // how much of the sky the overhang takes
    const sky = vec3(0.9, 0.96, 1.06).mul(uAmb).mul(SKY).mul(N.y.mul(0.3).add(0.7)).mul(shut);
    const sand = sunCol.mul(vec3(0.95, 0.78, 0.62)).mul(max(toSun.y, 0)).mul(N.y.mul(-0.5).add(0.5)).mul(0.7).mul(float(1).sub(deep.mul(0.5)));
    const gx = P.x.mul(Math.cos(G.a)).add(P.z.mul(Math.sin(G.a))), gz = abs(P.z.mul(Math.cos(G.a)).sub(P.x.mul(Math.sin(G.a)))), out = N.x.mul(Math.cos(G.a)).add(N.z.mul(Math.sin(G.a)));
    const door = smoothstep(S.edge - 3, S.edge + 2, gx).mul(fallTo(7, 7.4, gz)).mul(fallTo(G.lintelY0 + 0.1, G.lintelY0 + 0.3, P.y)).mul(fallTo(0.1, 0.6, out));   // the lintel's line lights the way through, not the faces turned to the desert
    const lamp = vec3(...LAMP).mul(under.mul(pow(max(float(1).sub(float(R.y0).sub(P.y).div(5.5)), 0), float(2))).mul(0.8).add(door.mul(0.5))).mul(night).mul(0.6).mul(N.y.mul(0.2).add(0.8));
    return alb.mul(sky.add(sand).add(lamp).add(sunCol.mul(SUN_I).mul(max(dot(N, toSun), 0)).mul(sunAt(P.add(N.mul(0.05)))))); };
  const outside = (alb) => { const m = own(basic()); m.colorNode = Fn(() => { const P = positionWorld, N = facing(P); return haze(light(alb(P, N), P, N), P); })(); return m; };
  // cast concrete out in the weather: rain runs dark below every lip, sun-bleached above, dust on what faces up and splashed at the foot
  const weather = (c, P, N) => { const up = max(N.y, 0), arc = atan(P.z, P.x).mul(R.r1), wall = float(1).sub(abs(N.y));
    const run = smoothstep(0.05, 0.65, mx_noise_float(vec3(arc.mul(1.9), P.y.mul(0.1), 4.0))).mul(0.24).add(smoothstep(0.2, 0.7, mx_noise_float(vec3(arc.mul(6.5), P.y.mul(0.25), 9.0))).mul(0.1)).mul(wall);
    const foot = fallTo(0.0, 1.1, P.y.add(mx_noise_float(vec3(arc.mul(0.8), 1.0, 2.0)).mul(0.3))).mul(0.55), big = mx_noise_float(vec3(P.xz.mul(0.09), P.y.mul(0.2))).mul(0.1).add(1);
    return mix(c.mul(vec3(...CAST)).mul(big).mul(float(1).sub(run)), vec3(...SAND).mul(0.85), max(up.mul(0.35), foot)); };
  const joint = (P) => { const r = length(P.xz), j = abs(fract(atan(P.z, P.x).sub(G.a).div(R.step)).sub(0.5)).sub(0.5).abs().mul(R.step).mul(r); return smoothstep(0.012, 0.028, j).mul(0.5).add(0.5); };   // a joint in the ring over every bay between pillars
  const ringM = outside((P, N) => weather(cast(board.x, board.y).mul(joint(P)), P, N));
  add(new THREE.Mesh(ringGeo(S), ringM), 'lower ring');
  const plain = outside((P, N) => weather(cast(board.x, board.y.mul(1.6)), P, N));   // narrower boards, standing
  add(new THREE.Mesh(gateGeo(S), plain), 'gate');
  { const im = new THREE.InstancedMesh(pillarGeo(R.y0, pillarOutline(headIn, headOut)), plain, R.pillars.length), M = new THREE.Matrix4();
    R.pillars.forEach((a, i) => im.setMatrixAt(i, M.makeRotationY(-a).setPosition(Math.cos(a) * R.pillarR, 0, Math.sin(a) * R.pillarR)));
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); add(im, 'pillars'); }
  add(new THREE.Mesh(soilGeo(S), outside((P) => vec3(0.05, 0.036, 0.024).mul(mx_noise_float(vec3(P.xz.mul(6), 2.0)).mul(0.4).add(0.8)))), 'soil');
  const glow = own(basic()); glow.colorNode = vec3(...LAMP).mul(mix(3.4, 0.6, uDay)); add(new THREE.Mesh(glowGeo(S), glow), 'light lines');

  const T = troughs(S), box = (r0, r1, x) => { const r = (r0 + r1) / 2, c = Math.cos(G.a), s = Math.sin(G.a); return { kind: 'box', x: r * c - x * s, z: r * s + x * c, hr: (r1 - r0) / 2, ht: G.pierW / 2, a: G.a }; };
  const footprints = [
    ...S.columns.map((c) => ({ kind: 'disc', x: c.x, z: c.z, r: 0.45, y0: 0, y1: RIB.y })),
    ...R.pillars.map((a) => ({ kind: 'box', x: Math.cos(a) * R.pillarR, z: Math.sin(a) * R.pillarR, hr: 0.66, ht: 0.22, a, y0: 0, y1: R.y0 })),
    ...[-1, 1].map((g) => ({ ...box(G.r0, G.r1 - 1.2, g * G.pierAt), y0: 0, y1: G.y1 })),
    { kind: 'ring', r0: S.openR, r1: R.r0, y0: S.ceil, y1: S.deckY }, { kind: 'ring', r0: R.r0, r1: R.r1, y0: R.y0, y1: R.y0 + R.h },
    { kind: 'ring', r0: S.edge - 1.2, r1: S.edge + 0.4, y0: 0, y1: 0.76, a0: T[1].arc[0], a1: T[1].arc[1] }];
  const dispose = () => { group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const m of made) m.dispose(); };
  return { group, footprints, dispose, troughs: T, info: { ribs: S.ribs.length, columns: S.columns.length, pillars: R.pillars.length } };
}
