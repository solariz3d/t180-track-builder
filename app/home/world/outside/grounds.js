// app/home/world/outside/grounds.js: THE DESERT FLOOR, DIFFERENT IN EACH PLACE. One table of grounds, one soft map of the whole land that says where each lies, and a few small patterns up close.
//
//   GROUNDS          the table: where a ground lies, how its sand leans from the common one, how much of each pattern it has. After a change: node tools/hub-grounds.cjs
//   openGrounds()    reads the map (grounds.bin, made by that tool) into the one picture every material here shares; until it is in, all sand is the common sand
//   leanAt(P)        what the common sand's colour is multiplied by at P (node). WHATEVER DRAWS SAND OF ITS OWN MULTIPLIES BY IT, or a line shows where it meets the land
//   patternsAt(...)  the land's own shader (landskin.js): bushes from afar, streaks down the wind, bare slabs, painted clay
// The colours stay one family: the real grounds they are learned from are drawn half way back to this desert's sand.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
const { vec2, vec3, texture, smoothstep, mix, float } = TSL;

export const HALF = 7680, N = 1024, KINDS_N = 512, MOST = 2;   // m; points a side of the colour map and of the patterns' map; the most a colour may be multiplied by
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
const ALL = new Uint8Array(3 * N * N * 4), LAYER = N * N * 4; for (let i = 0; i < LAYER; i += 4) ALL.set([128, 128, 128, 0], i);
// bushes as they look from above: discs strewn over the square, small ones (r) and large (g); the picture's own smaller sizes thin them to a tone far off
{ let s = 7; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  for (let c = 0; c < 2; c++) for (let k = 0; k < (c ? 1500 : 5600); k++) { const x = rnd() * N, y = rnd() * N, r = (c ? 2.6 : 1.3) * (0.6 + rnd() * rnd() * 1.6), v = 150 + rnd() * 105;
    for (let j = Math.floor(y - r - 1); j <= y + r + 1; j++) for (let i = Math.floor(x - r - 1); i <= x + r + 1; i++) { const q = Math.max(0, Math.min(1, r + 0.5 - Math.hypot(i - x, j - y))) * v, o = 2 * LAYER + (((j + N) % N) * N + (i + N) % N) * 4 + c; ALL[o] = Math.max(ALL[o], q); } } }
const map = new THREE.DataArrayTexture(ALL, N, N, 3); map.format = THREE.RGBAFormat; map.type = THREE.UnsignedByteType; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
const layer = (k, at) => texture(map, at).depth(k);

export async function openGrounds(from = fetch(new URL('./grounds.bin', import.meta.url))) {
  const r = await from; if (!r.ok) throw new Error(`the grounds: grounds.bin answered ${r.status}`);
  let b = new Uint8Array(await r.arrayBuffer()); if (b[0] === 0x1f && b[1] === 0x8b) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const one = N * N * 4, two = KINDS_N * KINDS_N * 4; if (b.length !== one + two) throw new Error(`the grounds: ${b.length} bytes, not ${one + two}: run tools/hub-grounds.cjs`);
  // the file keeps each channel by itself and each point as its step from the one before: it presses to a fraction
  const undo = (k, n, o) => { const m = N / n; for (let c = 0; c < 4; c++) for (let i = 0, v = 0, p = o + c * n * n; i < n * n; i++) { v = (v + b[p + i]) & 255; const x = (i % n) * m, y = Math.floor(i / n) * m; for (let q = 0; q < m; q++) for (let w = 0; w < m; w++) ALL[k * LAYER + ((y + q) * N + x + w) * 4 + c] = v; } };
  undo(0, N, 0); undo(1, KINDS_N, one); map.needsUpdate = true;
}

const uvOf = (q) => q.div(2 * HALF).add(0.5);
const WASH = [1.28, 1.44, 1.54];   // a dry wash is paler than the ground it runs through
const leaning = (t) => t.rgb.mul(MOST * 255 / 256).mul(mix(vec3(1), vec3(...WASH), t.a));
export const leanAt = (P) => leaning(layer(0, uvOf(P.xz)));

// the common sand -> the place's. nz: the land's drift picture; dCam: metres to the eye. Read everywhere the sand's slopes can be told, so call it outside a branch
export function patternsAt({ q, nz, dCam }) {
  const c = layer(0, uvOf(q)).toVar(), k = layer(1, uvOf(q)).toVar(), run = q.x.mul(0.83).add(q.y.mul(0.56)), lie = q.y.mul(0.83).sub(q.x.mul(0.56));
  const bend = nz(q.div(700)).r.sub(0.5).mul(90).toVar(), slow = nz(vec2(run.div(1900), lie.add(bend).div(330))), thin = nz(vec2(run.div(620), lie.add(bend.mul(0.5)).div(74)).add(0.3)), patch = nz(q.add(bend).div(420).add(0.7)), beds = nz(vec2(q.x.mul(0.94).add(q.y.mul(0.34)).add(bend).div(880), q.y.mul(0.94).sub(q.x.mul(0.34)).div(170)).add(0.15));
  const far = smoothstep(45, 170, dCam), b1 = layer(2, q.div(940)).r, b2 = layer(2, vec2(q.x.mul(0.8).add(q.y.mul(0.6)), q.y.mul(0.8).sub(q.x.mul(0.6))).div(1370)).g;
  const streak = smoothstep(0.50, 0.70, slow.g.mul(0.6).add(thin.b.mul(0.4))).mul(k.g).toVar(), slab = smoothstep(0.50, 0.58, beds.g.mul(0.62).add(thin.r.mul(0.13)).add(patch.b.mul(0.25))).mul(k.b).toVar();
  const chalk = smoothstep(0.50, 0.78, patch.g.mul(0.6).add(beds.r.mul(0.4))).mul(k.a).toVar(), rust = smoothstep(0.50, 0.36, patch.r.mul(0.55).add(beds.b.mul(0.45))).mul(k.a).toVar();
  // bushes stand in drifts, thicker along a wash, none on bare rock or chalk
  const grown = b1.mul(0.75).max(b2).mul(far).mul(k.r).mul(smoothstep(0.30, 0.62, patch.a.mul(0.5).add(slow.r.mul(0.5))).mul(0.8).add(0.2).add(c.a.mul(0.5)).min(1)).mul(float(1).sub(slab.max(chalk).mul(0.85))).toVar();
  const put = (sand) => { let s = sand.mul(leaning(c)); s = s.mul(mix(vec3(1), vec3(1.17, 1.24, 1.32), streak)); s = mix(s, vec3(0.70, 0.47, 0.335), slab.mul(0.62)); s = mix(s, vec3(0.52, 0.195, 0.115), rust.mul(0.55)); s = mix(s, vec3(0.72, 0.53, 0.42), chalk.mul(0.5)); return mix(s, vec3(0.155, 0.125, 0.065), grown.mul(0.85)); };
  put.whole = leaning(c); put.half = mix(vec3(1), put.whole, 0.5); return put;   // half the lean, for what fell off the walls and lies in the sand
}
