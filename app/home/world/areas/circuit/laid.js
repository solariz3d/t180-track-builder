// app/home/world/areas/circuit/laid.js: THE TAR AS IT LIES, for everyone who needs it: areas/circuit draws it, areas/circuit_pits draws the piece along the pits in its own shadow, areas/circuit_bridge throws its
// shadow on the part that runs under it.
//
//   await laid()               { pieces: ribbon.js lengths(), lap: { p, y, s, w, deck, pits } }, worked out once (lay_worker.js)
//   tarOf(kit, S)              the tar with its paint, its worn line, its kerbs and its verge, all one material. S: a place's own shadow and lamps, or null
//   meshOf(piece, material)    a piece in the world's metres. Several may be made of one
//
// Smooth, dark and swept: no cracks, no patches, no sand on it, and no line down the middle. What a driver reads on it: the white line at each edge, the black line the cars have driven, and streaks where they brake.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { noise } from '../../hub/noise.js';
import { KERB } from './ribbon.js';
const { Fn, float, vec3, attribute, positionWorld, positionLocal, normalWorld, cameraPosition, modelWorldMatrix, vec4, normalize, length, smoothstep, mix, exp, floor, fract, hash, fwidth, sin, select, step, dot, sign, sqrt } = TSL;

let once = null;
export const laid = () => (once ||= new Promise((done, fail) => { const w = new Worker(new URL('./lay_worker.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => { w.terminate(); done(e.data); }; w.onerror = (e) => { w.terminate(); once = null; fail(new Error(`the race circuit's tar was not worked out: ${e.message || 'its worker did not start'}`)); }; }));

const LINE = { from: 0.1, wide: 0.15 };   // m: the white line, from the tar's edge inward
const THIN = 0.0013;   // of its distance: no thinner than this does the strip stand to the eye, a pixel and a half of a screen 1080 high
export function tarOf(kit, S = null) {
  const m = new THREE.MeshBasicNodeMaterial(), { light } = kit; m.name = 'circuit-tar'; m.setupEnvironment = () => null;
  // from afar it is lifted a little toward the eye, as the hub's roads are: the land out there is drawn in fewer points and would come through it. Close by it lies where it lies.
  // And from afar, where it runs across the view and is seen nearly edge on, twelve metres of tar are thinner than a pixel and come out as a broken line or as none. Its far side is then raised, by what
  // keeps the strip THIN of its distance thick to the eye and no more: the kerb and the verge on that side go up with it. Nothing moves within 150 m, nor where it runs away from the eye, nor seen from above
  m.positionNode = Fn(() => {
    const to = cameraPosition.sub(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz), d = length(to), A = attribute('aLap', 'vec4'), across = dot(attribute('aSide', 'vec2'), to.xz.div(length(to.xz).max(0.001)));   // across: 1 where its right edge is the nearer one
    const down = to.y.div(d).clamp(0, 0.95), seen = A.z.mul(2).mul(across.abs()).mul(down), far = A.x.div(A.z).mul(sign(across)).negate().clamp(0, 1);   // seen: how thick the tar stands to the eye, m; far: 1 at its far edge and beyond, 0 from its middle to the near one
    const raise = d.mul(THIN).sub(seen).max(0).div(sqrt(float(1).sub(down.mul(down)))).mul(smoothstep(0.15, 0.5, across.abs())).mul(smoothstep(150, 400, d)).mul(far);
    return positionLocal.add(vec3(0, d.sub(60).max(0).mul(0.0006).add(raise), 0));
  })();
  m.colorNode = Fn(() => {
    const P = positionWorld, N = normalize(normalWorld), A = attribute('aLap', 'vec4'), W = attribute('aWear', 'vec4'), v = A.x, s = A.y, half = A.z, near = smoothstep(30, 4, length(P.sub(cameraPosition))), wide = fwidth(v).max(0.004);
    const off = v.sub(A.w), broad = noise(vec3(P.x.mul(0.17), P.z.mul(0.17), 3)), grain = noise(vec3(P.x.mul(46), P.z.mul(46), 5)).mul(near), drawn = noise(vec3(v.mul(1.9), s.mul(0.035), 9));   // drawn: long and thin, the way the cars go
    // the tar, a shade paler where nobody drives, black where everybody does
    const plain = mix(vec3(0.082, 0.080, 0.079), vec3(0.128, 0.120, 0.110), smoothstep(1.5, 4.4, off.abs()).mul(0.75)).mul(broad.mul(0.12).add(grain.mul(0.4)).add(1)), worn = exp(off.div(1.45).pow(2).negate()).mul(W.x).mul(drawn.mul(0.45).add(0.9)).clamp(0, 1);
    // where they brake: pairs of streaks, each some way beside the last and of its own length
    let streak = float(0); for (const [len, k] of [[47, 0], [71, 1], [33, 2]]) { const c = s.div(len).add(k * 0.37), n = floor(c), f = fract(c), beside = hash(n.add(k * 91 + 11)).sub(0.5).mul(2.6), t = off.sub(beside).abs().sub(0.79).abs(); streak = streak.max(smoothstep(wide.mul(0.7).add(0.15), 0.06, t).mul(smoothstep(0, 0.2, f)).mul(smoothstep(1, 0.7, f)).mul(step(0.3, hash(n.add(k * 57 + 3))))); }
    const black = worn.mul(0.78).max(streak.mul(W.y).mul(0.85)), e = half.sub(v.abs()), painted = smoothstep(wide.negate(), wide, e.sub(LINE.from)).mul(smoothstep(wide, wide.negate(), e.sub(LINE.from + LINE.wide))).mul(broad.mul(0.12).add(0.9));
    const tar = mix(mix(plain, vec3(0.024, 0.024, 0.025), black), vec3(0.62, 0.61, 0.58), painted);
    // beside it: a kerb in blocks of 0.8 m, two of a colour, each climbing toward the next; else a verge of beaten sand. Its colours run together where a pixel holds more than one
    const t = s.div(3.2), many = fwidth(t), wave = smoothstep(many.mul(-3).sub(0.02), many.mul(3).add(0.02), sin(t.mul(2 * Math.PI))), colour = mix(vec3(0.44, 0.035, 0.028), vec3(0.62, 0.57, 0.46), mix(wave, float(0.5), smoothstep(0.35, 0.9, many))), step8 = fract(s.div(0.8)), seam = mix(float(1), smoothstep(0, 0.09, step8).mul(0.35).add(0.65), smoothstep(0.5, 0.1, fwidth(s.div(0.8))));
    const kerb = step(0.04, W.z).mul(step(v.abs(), half.add(KERB + 0.02))), sand = vec3(0.45, 0.27, 0.175).mul(broad.mul(0.16).add(grain.mul(0.3)).add(1)), side = mix(sand, colour.mul(seam).mul(broad.mul(0.14).add(0.95)), kerb), beside = W.w.greaterThan(0.5);
    const alb = select(beside, side, tar), rough = select(beside, mix(float(0.95), float(0.6), kerb), mix(float(0.86), float(0.8), black)), shade = S ? S.at(P, N) : float(1), c = light.lit({ P, N, alb, rough, shadow: shade });
    return light.fog(S ? c.add(S.lampsOn(P, N, light.U).mul(alb)) : c, P);
  })();
  return m;
}
export function meshOf(piece, material) {
  // which way is across, for every point of a row: ribbon.js lays nine points a row, the tar's own two edges its fourth and its sixth
  const rows = piece.pos.length / 27, side = new Float32Array(rows * 18); if (!Number.isInteger(rows)) throw new Error('the race circuit\'s tar: a piece is not laid in rows of nine points');
  for (let i = 0; i < rows; i++) { const o = i * 27, x = piece.pos[o + 15] - piece.pos[o + 9], z = piece.pos[o + 17] - piece.pos[o + 11], l = Math.hypot(x, z) || 1; for (let q = 0; q < 9; q++) side.set([x / l, z / l], (i * 9 + q) * 2); }
  const g = new THREE.BufferGeometry(); for (const [name, a, n] of [['position', piece.pos, 3], ['normal', piece.nor, 3], ['aLap', piece.lap, 4], ['aWear', piece.wear, 4], ['aSide', side, 2]]) g.setAttribute(name, new THREE.BufferAttribute(a, n));
  g.setIndex(new THREE.BufferAttribute(piece.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...piece.middle), piece.radius); const m = new THREE.Mesh(g, material); m.name = `circuit-tar-${Math.round(piece.from)}`; m.userData.noShadow = true; return m;
}
