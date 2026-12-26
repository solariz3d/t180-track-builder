// app/home/world/outside/grounds.js: THE DESERT FLOOR, DIFFERENT IN EACH PLACE. One table of grounds, one soft map of the whole land that says where each lies, and a few small patterns up close.
//
//   GROUNDS          the table: where a ground lies, how its sand leans from the common one, how much of each pattern it has. After a change: node tools/hub-grounds.cjs
//   openGrounds()    reads the map (grounds.bin, made by that tool) into the one picture every material here shares; until it is in, all sand is the common sand
//   leanAt(P)        what the common sand's colour is multiplied by at P (node). WHATEVER DRAWS SAND OF ITS OWN MULTIPLIES BY IT, or a line shows where it meets the land
//   patternsAt(...)  the land's own shader (landskin.js): bushes from afar, streaks down the wind, bare slabs, painted clay. Each is read only where the map gives it a share
// The colours stay one family: the real grounds they are learned from are drawn half way back to this desert's sand.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { HALF, N, MOST, plain } from './grounds_map.js';
const { vec2, vec3, texture, smoothstep, mix, float, If } = TSL;

export { HALF, N, KINDS_N, MOST } from './grounds_map.js';
// at: x, z and reach (m) of each patch of it. lean: the sand's colour times this, linear. bush, streak, slab, paint: 0 to 1. wash: how pale its dry washes are
export const GROUNDS = {
  red:     { at: [[0, 0, 1900]], lean: [0.84, 0.58, 0.47], bush: 0.6, streak: 0, slab: 0.10, paint: 0, wash: 1 },
  lake:    { at: [[3850, -2250, 1500]], lean: [1.06, 1.36, 1.55], bush: 0, streak: 0.12, slab: 0, paint: 0, wash: 0.35 },
  streaks: { at: [[-3668, 700, 1250]], lean: [0.93, 0.95, 0.74], bush: 0.6, streak: 1, slab: 0, paint: 0, wash: 0.3 },
  grey:    { at: [[-3860, 1950, 950]], lean: [0.70, 0.98, 1.24], bush: 0.1, streak: 0, slab: 0, paint: 0.35, wash: 1 },
  painted: { at: [[3477, 1405, 1500]], lean: [0.95, 0.84, 0.84], bush: 0.2, streak: 0, slab: 0, paint: 1, wash: 0.8 },
  slab:    { at: [[-1950, -5940, 1700], [600, -6000, 1300]], lean: [1.03, 1.22, 1.22], bush: 0.7, streak: 0, slab: 1, paint: 0, wash: 0.5 },
  buff:    { at: [[-1315, -2850, 1300], [-900, 3500, 1500]], lean: [1.00, 1.16, 1.00], bush: 0.35, streak: 0.3, slab: 0.25, paint: 0, wash: 0.7 },
  dunes:   { at: [[-4900, -4400, 1500]], lean: [1.10, 0.96, 0.74], bush: 0.05, streak: 0.7, slab: 0, paint: 0, wash: 0.1 },
};

// ONE PICTURE OF THREE LAYERS, for a material may read sixteen pictures and the land's is near that: the colours, the patterns' shares, and the bushes, a square that repeats
const map = new THREE.DataArrayTexture(plain(), N, N, 3); map.format = THREE.RGBAFormat; map.type = THREE.UnsignedByteType; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
const layer = (k, at) => texture(map, at).depth(k);

export const openGrounds = () => new Promise((done, fail) => { const w = new Worker(new URL('./grounds_worker.js', import.meta.url), { type: 'module' }), end = (f, v) => { w.terminate(); f(v); };
  w.onmessage = ({ data }) => { if (data.wrong) return end(fail, new Error(data.wrong)); map.image.data = data.all; map.needsUpdate = true; end(done); };
  w.onerror = (e) => end(fail, new Error(`the grounds: the worker failed: ${e.message || 'it did not start'}`)); w.postMessage(new URL('./grounds.bin', import.meta.url).href); });

const uvOf = (q) => q.div(2 * HALF).add(0.5);
const WASH = [1.28, 1.44, 1.54];   // a dry wash is paler than the ground it runs through
const leaning = (t) => t.rgb.mul(MOST * 255 / 256).mul(mix(vec3(1), vec3(...WASH), t.a));
export const leanAt = (P) => leaning(layer(0, uvOf(P.xz)));

// the common sand -> the place's. on: a straight rule of the ground's x and z -> { u, x, y }, the place and its slopes; nzg: the land's drift picture at such a place; dCam: metres to the eye.
// Everything is read by its slopes, so it may be called in a branch: where only rock shows, nothing of this is read. A pattern costs its reads only where the map gives it a share.
// The bend of the streaks is left out of the slopes: they choose how fine the picture is read, and that differs by a third of a step at most
const NONE = 0.004;   // a share under this is nought
export function patternsAt({ on, nzg, dCam }) {
  const at = (k, g) => layer(k, g.u).grad(g.x, g.y), whole = on((v) => v.div(2 * HALF), 0.5), c = at(0, whole).toVar(), k = at(1, whole).toVar();
  const run = (v) => v.x.mul(0.83).add(v.y.mul(0.56)), lie = (v) => v.y.mul(0.83).sub(v.x.mul(0.56)), bent = (g, x, y) => ({ ...g, u: g.u.add(vec2(x, y)) });
  const streak = float(0).toVar(), slab = float(0).toVar(), chalk = float(0).toVar(), rust = float(0).toVar(), grown = float(0).toVar();
  If(k.g.max(k.b).max(k.a).greaterThan(NONE), () => { const bend = nzg(on((v) => v.div(700))).r.sub(0.5).mul(90).toVar(), thin = vec3(0.5).toVar();
    If(k.g.max(k.b).greaterThan(NONE), () => { thin.assign(nzg(bent(on((v) => vec2(run(v).div(620), lie(v).div(74))), 0.3, bend.div(148).add(0.3))).rgb); });
    If(k.g.greaterThan(NONE), () => { const slow = nzg(bent(on((v) => vec2(run(v).div(1900), lie(v).div(330))), 0, bend.div(330))); streak.assign(smoothstep(0.50, 0.70, slow.g.mul(0.6).add(thin.b.mul(0.4))).mul(k.g)); });
    If(k.b.max(k.a).greaterThan(NONE), () => { const patch = nzg(bent(on((v) => v.div(420)), bend.div(420).add(0.7), bend.div(420).add(0.7))).toVar(), beds = nzg(bent(on((v) => vec2(v.x.mul(0.94).add(v.y.mul(0.34)).div(880), v.y.mul(0.94).sub(v.x.mul(0.34)).div(170))), bend.div(880).add(0.15), 0.15)).toVar();
      slab.assign(smoothstep(0.50, 0.58, beds.g.mul(0.62).add(thin.r.mul(0.13)).add(patch.b.mul(0.25))).mul(k.b));
      chalk.assign(smoothstep(0.50, 0.78, patch.g.mul(0.6).add(beds.r.mul(0.4))).mul(k.a)); rust.assign(smoothstep(0.50, 0.36, patch.r.mul(0.55).add(beds.b.mul(0.45))).mul(k.a)); }); });
  // bushes: how thick they stand (in drifts, thicker along a wash) is in the map already; none on bare rock or chalk
  const far = smoothstep(45, 170, dCam).mul(k.r).toVar();
  If(far.greaterThan(NONE), () => { const b1 = at(2, on((v) => v.div(940))).r, b2 = at(2, on((v) => vec2(v.x.mul(0.8).add(v.y.mul(0.6)), v.y.mul(0.8).sub(v.x.mul(0.6))).div(1370))).g; grown.assign(b1.mul(0.75).max(b2).mul(far).mul(float(1).sub(slab.max(chalk).mul(0.85)))); });
  const lean = leaning(c).toVar();
  const put = (sand) => { let s = sand.mul(lean); s = s.mul(mix(vec3(1), vec3(1.17, 1.24, 1.32), streak)); s = mix(s, vec3(...SLAB), slab.mul(SLAB_K)); s = mix(s, vec3(0.52, 0.195, 0.115), rust.mul(0.55)); s = mix(s, vec3(0.72, 0.53, 0.42), chalk.mul(0.5)); return mix(s, vec3(0.155, 0.125, 0.065), grown.mul(0.85)); };
  put.whole = lean; put.half = mix(vec3(1), lean, 0.5); return put;   // half the lean, for what fell off the walls and lies in the sand
}
// what tools/hub-grounds.cjs works out beforehand, by the same sums: noise(x, y) the drift picture's four tones at a place
export const SLAB = [0.70, 0.47, 0.335], SLAB_K = 0.62;
export function bakedAt(noise, x, z) { const st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, run = x * 0.83 + z * 0.56, lie = z * 0.83 - x * 0.56, bend = (noise(x / 700, z / 700)[0] - 0.5) * 90;
  const slow = noise(run / 1900, (lie + bend) / 330), thin = noise(run / 620 + 0.3, (lie + bend * 0.5) / 74 + 0.3), patch = noise((x + bend) / 420 + 0.7, (z + bend) / 420 + 0.7), beds = noise((x * 0.94 + z * 0.34 + bend) / 880 + 0.15, (z * 0.94 - x * 0.34) / 170 + 0.15);
  return { stand: st(0.30, 0.62, patch[3] * 0.5 + slow[0] * 0.5) * 0.8 + 0.2, slab: st(0.50, 0.58, beds[1] * 0.62 + thin[0] * 0.13 + patch[2] * 0.25) }; }
