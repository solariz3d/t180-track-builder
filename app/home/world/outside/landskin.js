// app/home/world/outside/landskin.js: WHAT THE LAND IS MADE OF, up close and far off: sand where it lies flat, bedded rock where it is steep, rubble between.
// The shapes are photo scans (CC0: assets/ground, assets/kit), the colours this desert's own. Each scan is laid on at more than one size, a small one near the
// eye and a large one far off, so a face has beds, cracks and grain at five metres and at a thousand, and no size is ever seen to repeat alone.
//
//   openPictures()            -> the scans, read once: { cliff, sand, gravel }, each { c, n, mean }, and dispose()
//   makeSkin({ pics })        -> skin(P, Ng, cover, level) -> { alb, N, ao, dCam }     nodes
//     cover   vec2: how pale (a dry lake; the line old water left on rock), how moist
//     level   ground that is flat everywhere: the rock is left out of the shader
//   drawnNormal(Ng, own)           the land's own normal, corrected where the triangle that is drawn is far steeper than the points at its corners say (node)
//   rockMean                  the rock's own mean colour, linear, for what must match it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { fetchDds } from '../kit/surface.js';
const { float, vec2, vec3, vec4, cross, dFdx, dFdy, select, positionView, cameraWorldMatrix, texture, cameraPosition, normalize, dot, abs, length, smoothstep, mix, pow, sin, mx_noise_float } = TSL;

const ASSETS = new URL('../assets/', import.meta.url), SCANS = { cliff: 'ground/', sand: 'kit/', gravel: 'kit/' };
export const rockMean = [0.50, 0.215, 0.12];

export async function openPictures() {
  const made = [], one = async (url, srgb) => { const d = await fetchDds(url, srgb), t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; made.push(t); return t; };
  const table = async (dir) => { const r = await fetch(new URL(`${dir}surfaces.json`, ASSETS)); if (!r.ok) throw new Error(`the land: ${dir}surfaces.json answered ${r.status}`); return r.json(); };
  const tables = { 'ground/': table('ground/'), 'kit/': table('kit/') }, out = {};
  await Promise.all(Object.entries(SCANS).map(async ([name, dir]) => { const [c, n, t] = await Promise.all([one(new URL(`${dir}${name}_c.dds`, ASSETS), true), one(new URL(`${dir}${name}_n.dds`, ASSETS), false), tables[dir]]); out[name] = { c, n, mean: t[name].mean }; }));
  out.noise = drift(); made.push(out.noise); out.dispose = () => made.forEach((t) => t.dispose()); return out;
}

// A point on a ledge says "flat", and a triangle that hangs from it down the cliff would carry that all the way: sand poured over the edge like icing. So where the
// drawn face is much steeper than its corners, the face is believed. own: 1 on the strips that hide the joints between tiles, whose normal is right already
export const drawnNormal = (Ng, own = float(0)) => { const c = cross(dFdx(positionView), dFdy(positionView)), l = length(c), w = cameraWorldMatrix.mul(vec4(c.div(l.max(1e-12)), 0)).xyz, Nt = w.mul(select(w.y.lessThan(0), float(-1), float(1))), side = Ng.xz.mul(6).add(Nt.xz), way = side.div(length(side).max(1e-4)).mul(TSL.sqrt(float(1).sub(Nt.y.mul(Nt.y)).max(0)));   // how steep: the face's; which way it looks: the ground's, or one thin face would catch the sun alone
  return select(l.greaterThan(1e-12), normalize(mix(Ng, vec3(way.x, Nt.y, way.y), smoothstep(0.20, 0.45, Ng.y.sub(Nt.y)).mul(float(1).sub(smoothstep(0.0, 0.5, own))))), Ng); };

// four seamless drifts of tone in one small picture, broad to fine, each 0 to 1 round 0.5: cheaper in the land's shader than sums worked out for every dot
function drift() { const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  [[3, 5], [7, 29], [16, 71], [5, 97]].forEach(([per, seed], c) => { const v = new Float32Array(S * S); let lo = 1e9, hi = -1e9;
    for (let o = 0, n = per, amp = 1; o < 4; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { const gy = y / S * n, j = Math.floor(gy), b = f(gy - j); for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n, j1 = (j + 1) % n;
      v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); });
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

export function makeSkin({ pics }) {
  const nz = (p) => texture(pics.noise, p), about = (x) => x.sub(0.5).mul(2);
  // a scan at `size` metres a repeat: its colour over its own mean (near 1), and its slope across and up
  const lay = (s, q) => { const n = texture(s.n, q); return { c: texture(s.c, q).rgb.div(vec3(...s.mean)), s: vec2(n.a, n.g).mul(2).sub(1) }; };
  const ease = (c, k) => mix(vec3(1), c, k);   // a picture's contrast, turned down

  return (P, Ng, cover, level = false) => {
    const dCam = length(P.sub(cameraPosition)), q = P.xz, near = smoothstep(75, 18, dCam), midK = smoothstep(420, 40, dCam);
    // ---- the sand. Its broad drift of colour is the same sum the kit's sand aprons use, so the two meet without a line ----
    // Out past the canyons it is drawn wide instead: old washes and pans kilometres long, or from above the plain would be squares of one size
    const wide = smoothstep(4300, 5900, length(q)), w0 = vec2(q.x.mul(0.86).add(q.y.mul(0.51)), q.y.mul(0.86).sub(q.x.mul(0.51))), w1_ = w0.add(vec2(about(nz(w0.div(7900)).r), about(nz(w0.div(7900).add(0.5)).g)).mul(900));
    const n = mix(mx_noise_float(vec3(q.mul(0.004), 1)).mul(0.5).add(0.5), nz(vec2(w1_.x.div(15500), w1_.y.div(5300))).r.mul(0.62).add(nz(vec2(w1_.x.div(6100), w1_.y.div(1500)).add(0.3)).g.mul(0.38)), wide), tiny = smoothstep(4200, 1500, dCam), a = nz(q.div(310)), b = nz(q.div(47).add(0.31)), mid = about(b.g).mul(0.09).mul(midK);
    const s1 = lay(pics.sand, q.div(3)), s2 = lay(pics.sand, vec2(q.y, q.x.negate()).div(17.3)), g1 = lay(pics.gravel, q.div(2.48));
    const grit = dot(s1.c, vec3(0.33)).sub(1).mul(0.6).mul(near);
    // stones lie in drifts: where water last ran, and on the crowns the wind keeps bare
    const stones = smoothstep(0.56, 0.72, b.b.mul(0.55).add(a.g.mul(0.45))).mul(smoothstep(190, 60, dCam)).mul(0.85);
    let sand = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), n).mul(about(a.r).mul(0.05).mul(tiny).add(about(nz(vec2(q.y,q.x).div(1730).add(0.2)).g).mul(0.08).mul(float(1).sub(wide))).add(about(b.r).mul(0.05).mul(tiny)).add(1));
    sand = sand.mul(ease(s2.c, smoothstep(900, 120, dCam).mul(0.55))).mul(mix(ease(s1.c, near.mul(0.7)), ease(g1.c, 0.9).mul(vec3(0.92, 0.84, 0.79)), stones));
    // a dry lake: pale clay, drier and whiter in wide patches, cracked where the eye is near; and moist soil, darker
    const crackle = abs(mx_noise_float(vec3(q.mul(0.55), 41))).min(abs(mx_noise_float(vec3(q.mul(0.42).add(9), 43)))), clay = mix(vec3(0.67, 0.515, 0.385), vec3(0.76, 0.635, 0.505), smoothstep(0.2, 0.8, a.a)).mul(float(1).add(grit.mul(0.5)).sub(smoothstep(0.045, 0.0, crackle).mul(smoothstep(160, 25, dCam)).mul(0.3)));
    sand = mix(sand, clay, cover.x); sand = mix(sand, vec3(0.19, 0.115, 0.065).mul(float(1).add(mid.mul(2)).add(grit)), cover.y.mul(0.8));
    // what the eye reads as sand is mostly its slopes: ripples and small stones near, long low waves farther off. In a scan, up the picture is -z
    const sl = mix(s1.s.mul(0.42), g1.s.mul(0.8), stones).mul(near).add(vec2(s2.s.y.negate(), s2.s.x).mul(0.38).mul(smoothstep(520, 90, dCam))).mul(float(1).sub(cover.x.mul(0.75)));
    const Ns = normalize(Ng.add(vec3(sl.x, 0, sl.y.negate())));
    if (level) return { alb: sand, N: Ns, ao: float(1), dCam };

    // ---- the rock. Its beds wander: they follow the slow tilt the land was cut with, and dip and lift along a face, so no line runs level round the canyon ----
    const face = Ng.xz.abs(), kx = smoothstep(0.42, 0.58, face.x.div(face.x.add(face.y).max(1e-3))), along = mix(q.x, q.y, kx);   // which way the face looks, and the metres along it
    const wob = about(nz(q.div(520)).r).mul(13).add(about(nz(q.div(130).add(0.6)).g).mul(3.2)), y = P.y.sub(sin(P.x.div(1900).add(0.7)).mul(9)).sub(sin(P.z.div(1500).sub(0.4)).mul(7)).add(wob);
    // the scan on a face at three sizes: a hand's breadth, a block, a whole bed. Laid from the side the face looks to
    const wall = (size, off) => { const X = lay(pics.cliff, vec2(q.y, y.negate()).div(size).add(off)), Z = lay(pics.cliff, vec2(q.x, y.negate()).div(size).add(off).add(0.37)); return { c: mix(Z.c, X.c, kx), d: mix(vec3(Z.s.x, Z.s.y, 0), vec3(0, X.s.y, X.s.x), kx) }; };
    const w1 = wall(6.1, 0.13), w2 = wall(31, 0.57), w3 = wall(163, 0.29), k1 = smoothstep(130, 30, dCam), k2 = smoothstep(1500, 420, dCam), k3 = smoothstep(120, 700, dCam).mul(0.55).add(0.45);
    const beds = nz(vec2(y.div(88), along.div(2300))), thin = nz(vec2(y.div(19).add(0.4), along.div(640))), lost = nz(vec2(along.div(410), y.div(230)));
    // thick beds stand in broad smooth faces, thin ones are broken into blocks: a cliff has both, one over the other
    const broken = smoothstep(0.40, 0.62, beds.b.mul(0.75).add(lost.b.mul(0.25))), k2c = k2.mul(broken.mul(0.55).add(0.40));
    let rock = mix(vec3(0.42, 0.158, 0.085), vec3(0.60, 0.275, 0.155), smoothstep(0.28, 0.72, beds.g.mul(0.72).add(thin.r.mul(0.28))));
    rock = mix(rock, vec3(0.70, 0.445, 0.30), smoothstep(0.60, 0.78, thin.g).mul(smoothstep(0.48, 0.74, lost.r)).mul(0.42));
    rock = rock.mul(ease(w3.c, k3)).mul(ease(w2.c, k2c)).mul(ease(w1.c, k1.mul(0.7)));
    // the dark crust old faces wear, run down from the ledges in tongues; and where a slab fell, clean rock
    const steepK = smoothstep(0.75, 0.35, Ng.y), run = nz(vec2(along.div(46), P.y.div(620))).g.mul(0.62).add(nz(vec2(along.div(13), P.y.div(170))).b.mul(0.38)), crust = smoothstep(0.50, 0.74, run.add(about(lost.g).mul(0.16))).mul(steepK);
    rock = mix(rock, rock.mul(vec3(0.40, 0.36, 0.40)), crust.mul(0.72));
    rock = mix(rock, vec3(0.80, 0.72, 0.62).mul(ease(w2.c, 0.5)).mul(float(1).sub(crust.mul(0.2))), cover.x.mul(smoothstep(0.25, 0.6, run.add(0.18))).mul(0.86));   // the line the water left, broken where it ran
    // the slopes at the walls' feet: what fell off them, blocks and all, the scan laid flat at two sizes; sand between
    const s4 = lay(pics.cliff, vec2(q.x.mul(0.8).add(q.y.mul(0.6)), q.y.mul(0.8).sub(q.x.mul(0.6))).div(21)), s5 = lay(pics.cliff, vec2(q.y, q.x).div(97).add(0.41));
    const rubble = mix(vec3(0.44, 0.185, 0.10), vec3(0.60, 0.33, 0.195), b.a.mul(0.5).add(a.g.mul(0.5))).mul(ease(s4.c, smoothstep(1500, 200, dCam).mul(smoothstep(8, 90, dCam).mul(0.6).add(0.3)))).mul(ease(s5.c, 0.6)).mul(ease(lay(pics.gravel, q.div(11.7)).c, smoothstep(700, 90, dCam))).mul(ease(g1.c, near)).mul(about(a.b).mul(0.12).add(0.95));
    // the scans say where a slope is loose: sand lies in the hollows first
    const steep = Ng.y.add(about(b.b).mul(0.05)).add(w2.c.x.sub(1).mul(-0.05).mul(k2)), flat = smoothstep(0.845, 0.925, steep.add(about(a.a).mul(0.035)).sub(s5.c.y.sub(1).mul(0.05))), loose = smoothstep(0.62, 0.74, steep);
    // THE TOPS are bare: the wind keeps no sand on them but in the hollows and the joints. High benches half so. The scan lies flat here, at two sizes
    const jw = about(nz(q.div(210)).b).mul(0.12);
    const j1 = abs(about(nz(vec2(q.x.mul(0.94).add(q.y.mul(0.34)).div(64).add(jw), q.y.mul(0.94).sub(q.x.mul(0.34)).div(720))).g)), j2 = abs(about(nz(vec2(q.x.mul(0.94).add(q.y.mul(0.34)).div(560), q.y.mul(0.94).sub(q.x.mul(0.34)).div(83).add(jw))).b));
    const joint = smoothstep(0.075, 0.015, j1).max(smoothstep(0.06, 0.01, j2)).mul(smoothstep(2600, 700, dCam).mul(0.75).add(0.25));
    const pit = b.b.mul(0.55).add(nz(q.div(131).add(0.7)).r.mul(0.45)).sub(s5.c.y.sub(1).mul(0.22)), bare = smoothstep(0.60, 0.47, pit).max(smoothstep(0.975, 0.90, Ng.y)), high = smoothstep(105, 165, P.y).mul(0.45).add(smoothstep(215, 265, P.y).mul(0.55)), cap = high.mul(bare).mul(float(1).sub(joint.mul(0.55))).mul(float(1).sub(cover.x));
    const slab = mix(vec3(0.50, 0.235, 0.135), vec3(0.67, 0.40, 0.255), smoothstep(0.25, 0.75, nz(q.div(340).add(0.15)).g.mul(0.6).add(b.g.mul(0.4)))).mul(ease(s5.c, 0.75)).mul(ease(s4.c, smoothstep(900, 90, dCam).mul(0.8))).mul(float(1).sub(joint.mul(0.45)));
    const alb = mix(rock, mix(mix(mix(rubble, clay, cover.x.mul(0.7)), sand, flat), slab, cap), loose);
    const relief = w1.d.mul(k1.mul(0.8)).add(w2.d.mul(k2c.mul(1.2))).add(w3.d.mul(k3.mul(1.1)));
    const sf = s4.s.mul(smoothstep(500, 60, dCam).mul(smoothstep(6, 70, dCam).mul(0.5).add(0.3))).add(vec2(s5.s.y.negate(), s5.s.x).mul(smoothstep(2200, 500, dCam).mul(0.7)));
    const N = normalize(mix(Ng.add(relief), mix(Ns, normalize(Ng.add(vec3(sf.x, 0, sf.y.negate()))), cap.max(float(1).sub(flat))), loose));
    // under a ledge and down a crack no sky gets in
    const dark = mix(smoothstep(0.35, 1.0, dot(w2.c, vec3(0.33))).mul(0.5).add(0.5), float(1), loose.max(float(1).sub(k2c)));
    return { alb, N, ao: dark, dCam };
  };
}
