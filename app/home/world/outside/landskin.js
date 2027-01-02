// app/home/world/outside/landskin.js: WHAT THE LAND IS MADE OF, up close and far off: sand where it lies flat, bedded rock where it is steep, rubble between.
// The shapes are photo scans (CC0: assets/ground, assets/kit), the colours this desert's own. Each scan is laid on at more than one size, a small one near the
// eye and a large one far off, so a face has beds, cracks and grain at five metres and at a thousand, and no size is ever seen to repeat alone.
//
//   openPictures()            -> the scans, read once: { cliff, sand, gravel }, each { c, n, mean }, and dispose()
//   makeSkin({ pics })        -> skin(P, Ng, cover, level) -> { alb, N, ao, dCam }     nodes
//     cover   vec2: how pale (a dry lake; the line old water left on rock), how moist
//     level   ground that is flat everywhere: the rock is left out of the shader
//     eye     where it is seen from, if that is not the camera: the land drawn small is looked at as if from as much farther off (landdraw.js small)
//   drawnNormal(Ng, own)           the land's own normal, corrected where the triangle that is drawn is far steeper than the points at its corners say (node)
//   rockMean                  the rock's own mean colour, linear, for what must match it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { mx_noise_float } from '../noise_short.js';
import { fetchDds } from '../kit/surface.js';
import { patternsAt } from './grounds.js';
import { openGrounds } from './grounds_ask.js';
const { float, vec2, vec3, vec4, cross, dFdx, dFdy, select, If, positionView, cameraWorldMatrix, texture, cameraPosition, normalize, dot, abs, length, smoothstep, mix, pow, sin } = TSL;

const ASSETS = new URL('../assets/', import.meta.url), SCANS = { cliff: 'ground/', sand: 'kit/', gravel: 'kit/' };
export const rockMean = [0.50, 0.215, 0.12];

export async function openPictures() {
  const made = [], one = async (url, srgb) => { const d = await fetchDds(url, srgb), t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; made.push(t); return t; };
  const table = async (dir) => { const r = await fetch(new URL(`${dir}surfaces.json`, ASSETS)); if (!r.ok) throw new Error(`the land: ${dir}surfaces.json answered ${r.status}`); return r.json(); };
  const grounds = openGrounds(), tables = { 'ground/': table('ground/'), 'kit/': table('kit/') }, out = {};
  await Promise.all(Object.entries(SCANS).map(async ([name, dir]) => { const [c, n, t] = await Promise.all([one(new URL(`${dir}${name}_c.dds`, ASSETS), true), one(new URL(`${dir}${name}_n.dds`, ASSETS), false), tables[dir]]); out[name] = { c, n, mean: t[name].mean }; }));
  await grounds; out.noise = drift(); made.push(out.noise); out.dispose = () => made.forEach((t) => t.dispose()); return out;
}

// A point on a ledge says "flat", and a triangle that hangs from it down the cliff would carry that all the way: sand poured over the edge like icing. So where the
// drawn face is much steeper than its corners, the face is believed. own: 1 on the strips that hide the joints between tiles, whose normal is right already
export const drawnNormal = (Ng, own = float(0)) => { const c = cross(dFdx(positionView), dFdy(positionView)), l = length(c), w = cameraWorldMatrix.mul(vec4(c.div(l.max(1e-12)), 0)).xyz, Nt = w.mul(select(w.y.lessThan(0), float(-1), float(1))), side = Ng.xz.mul(6).add(Nt.xz), way = side.div(length(side).max(1e-4)).mul(TSL.sqrt(float(1).sub(Nt.y.mul(Nt.y)).max(0)));   // how steep: the face's; which way it looks: the ground's, or one thin face would catch the sun alone
  return select(l.greaterThan(1e-12), normalize(mix(Ng, vec3(way.x, Nt.y, way.y), smoothstep(0.20, 0.45, Ng.y.sub(Nt.y)).mul(float(1).sub(smoothstep(0.0, 0.5, own))))), Ng); };

// four seamless drifts of tone in one small picture, broad to fine, each 0 to 1 round 0.5: cheaper in the land's shader than sums worked out for every dot
export function driftPixels() { const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177); t = Math.imul(t ^ (t >>> 13), 1103515245); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }, f = (t) => t * t * (3 - 2 * t);
  [[3, 5], [7, 29], [16, 71], [5, 97]].forEach(([per, seed], c) => { const v = new Float32Array(S * S); let lo = 1e9, hi = -1e9;
    for (let o = 0, n = per, amp = 1; o < 4; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { const gy = y / S * n, j = Math.floor(gy), b = f(gy - j); for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n, j1 = (j + 1) % n;
      v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    for (const q of v) { lo = Math.min(lo, q); hi = Math.max(hi, q); } for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); });
  return d; }
function drift() { const S = 256, t = new THREE.DataTexture(driftPixels(), S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }

// ONLY THE GROUND THAT SHOWS IS WORKED OUT. A flat is sand and a face is rock, and each was read and summed for every pixel and then mixed away. Now the
// masks come first, then each side only where its share is above nought, and a scan only as near as it is seen. A picture read inside such a branch must be told
// its slopes (.grad), and slopes can only be taken outside one: so the places on the pictures are straight rules of the ground's x and z, of the beds' height and
// of the way along a face, whose slopes are taken once, up here. What a branch leaves out keeps a value that the mix after it gives no weight: the same picture.
export function makeSkin({ pics }) {
  const nz = (p) => texture(pics.noise, p), about = (x) => x.sub(0.5).mul(2);
  // a scan at a place g ({ u, x, y }: where, and its slopes across the screen and down it): its colour over its own mean (near 1), and its slope across and up
  const col = (s, g) => texture(s.c, g.u).grad(g.x, g.y).rgb.div(vec3(...s.mean)), slo = (s, g) => { const n = texture(s.n, g.u).grad(g.x, g.y); return vec2(n.a, n.g).mul(2).sub(1); }, nzg = (g) => texture(pics.noise, g.u).grad(g.x, g.y);
  const ease = (c, k) => mix(vec3(1), c, k);   // a picture's contrast, turned down

  return (P0, Ng0, cover0, level = false, eye = cameraPosition) => {
    // what more than one branch asks for is held in a variable out here: a value first worked out inside a branch is not there for the next one
    const P = vec3(P0).toVar(), Ng = vec3(Ng0).toVar(), cover = vec2(cover0).toVar(), dCam = length(P.sub(eye)).toVar(), q = P.xz.toVar(), qx = dFdx(q).toVar(), qy = dFdy(q).toVar(), near = smoothstep(75, 18, dCam).toVar();
    // a place laid by a straight rule from the ground's x and z: lin does to a vec2 what it does to q, so it does the same to q's slopes
    const on = (lin, off) => ({ u: off === undefined ? lin(q) : lin(q).add(off), x: lin(qx), y: lin(qy) });
    // ---- the sand. Its broad drift of colour is the same sum the kit's sand aprons use, so the two meet without a line ----
    // Out past the canyons it is drawn wide instead: old washes and pans kilometres long, or from above the plain would be squares of one size (farOf, read out there only)
    const wide = smoothstep(4300, 5900, length(q)).toVar(), a = nz(q.div(310)).toVar(), b = nz(q.div(47).add(0.31)).toVar();
    const farOf = () => { const turned = (v) => vec2(v.x.mul(0.86).add(v.y.mul(0.51)), v.y.mul(0.86).sub(v.x.mul(0.51))), by = vec2(about(nzg(on((v) => turned(v).div(7900))).r), about(nzg(on((v) => turned(v).div(7900), 0.5)).g)).mul(900).toVar();
      const at = (x, y, off) => { const g = on((v) => turned(v).div(vec2(x, y)), off); return nzg({ ...g, u: g.u.add(by.div(vec2(x, y))) }); }; return at(15500, 5300, 0).r.mul(0.62).add(at(6100, 1500, 0.3).g.mul(0.38)); };
    let placed = null; const place = () => { placed = patternsAt({ on, nzg }); };   // each place's own ground, over the common sand (grounds.js): called where loose ground shows, before anything asks for it
    // stones lie in drifts: where water last ran, and on the crowns the wind keeps bare
    const stones = smoothstep(0.56, 0.72, b.b.mul(0.55).add(a.g.mul(0.45))).mul(smoothstep(190, 60, dCam)).mul(0.85).toVar();
    // what all loose ground shares: the two fine scans, each read only as near as it is seen, and the clay of a dry lake
    const shared = () => { const s1c = vec3(1).toVar(), s1s = vec2(0).toVar(), g1c = vec3(1).toVar(), g1s = vec2(0).toVar(), crack = float(0).toVar();
      If(near.greaterThan(0), () => { const g = on((v) => v.div(3)); s1c.assign(col(pics.sand, g)); s1s.assign(slo(pics.sand, g)); });
      If(stones.greaterThan(0).or(near.greaterThan(0)), () => { const g = on((v) => v.div(2.48)); g1c.assign(mix(vec3(1), col(pics.gravel, g), smoothstep(0.042, 0.011, TSL.sqrt(length(g.x).mul(length(g.y)))))); If(near.greaterThan(0), () => { g1s.assign(slo(pics.gravel, g)); }); });
      const grit = dot(s1c, vec3(0.33)).sub(1).mul(0.6).mul(near).toVar();
      // a dry lake: pale clay, drier and whiter in wide patches, cracked where the eye is near
      If(cover.x.greaterThan(0.4).and(dCam.lessThan(160)), () => { const crackle = abs(mx_noise_float(vec3(q.mul(0.55), 41))).min(abs(mx_noise_float(vec3(q.mul(0.42).add(9), 43)))); crack.assign(smoothstep(0.045, 0.0, crackle).mul(smoothstep(160, 25, dCam)).mul(smoothstep(0.4, 0.65, cover.x)).mul(0.3)); });   // ground dug for a road is pale by a third at most (tools/hub-land.cjs) and has no cracks
      const clay = mix(vec3(0.67, 0.515, 0.385), vec3(0.76, 0.635, 0.505), smoothstep(0.2, 0.8, a.a)).mul(float(1).add(grit.mul(0.5)).sub(crack)).toVar();
      return { s1c, s1s, g1c, g1s, grit, clay }; };
    // WHAT THE WIND DID. Loose sand lies in long tongues down the wind, with hard ground between. On it run ripples a hand apart, and low waves two or three metres long, gentle
    // on the wind's side and steep on the lee. Only the light on them is worked out, no ground is moved, and each size goes where a dot of the screen grows too wide for it
    const blown = () => { const lies = float(0).toVar(), lean = vec2(0).toVar(), tone = float(0).toVar(), fine = float(0).toVar(), dot1 = length(qx).max(length(qy)).toVar();
      If(dCam.lessThan(1200), () => { const t = nzg(on((v) => vec2(v.x.mul(0.45).add(v.y.mul(0.89)).div(138), v.x.mul(0.89).sub(v.y.mul(0.45)).div(45)))), keep = float(1).sub(stones).mul(float(1).sub(cover.x)).mul(float(1).sub(cover.y)).mul(float(1).sub(placed.hard));
        lies.assign(smoothstep(0.34, 0.62, t.r.mul(0.45).add(t.b.mul(0.25)).add(a.a.mul(0.30))).mul(smoothstep(1200, 500, dCam)).mul(keep)); });
      // one run of waves: which way it goes (d), how long a wave is (m), how high, and how it wanders (bend: in waves). Its slope is that of the straight run: the bend's own share is left out
      const run = (d, m, high, bend, k) => { const f = TSL.fract(q.x.mul(d[0]).add(q.y.mul(d[1])).div(m).add(bend)).toVar(), up = f.lessThan(0.72), s = select(up, sin(f.mul(Math.PI / 0.72)).mul(0.5 / 0.72), sin(f.sub(0.72).mul(Math.PI / 0.28)).mul(-0.5 / 0.28)).mul(Math.PI * high / m).mul(k), h = select(up, TSL.cos(f.mul(Math.PI / 0.72)).mul(-0.5), TSL.cos(f.sub(0.72).mul(Math.PI / 0.28)).mul(0.5));
        lean.addAssign(vec2(s.mul(-d[0]), s.mul(d[1]))); tone.addAssign(h.mul(k)); };
      const broad = smoothstep(1.6, 0.4, dot1).mul(lies).toVar(); fine.assign(smoothstep(0.09, 0.025, dot1).mul(lies));
      If(broad.greaterThan(0), () => { run([0.55, 0.83], 2.6, 0.09, nzg(on((v) => v.div(vec2(70, 109)))).r.mul(2.6), broad); });
      If(fine.greaterThan(0), () => { const w = nzg(on((v) => v.div(vec2(9.5, 15)))).toVar(); run([0.42, 0.91], 0.15, 0.012, w.g.mul(3.4).add(w.b.mul(1.1)), fine.mul(smoothstep(0.22, 0.66, w.a.mul(0.5).add(w.b.mul(0.5))).mul(0.8).add(0.2))); });   // here strong, there nearly gone: a real ripple runs a metre or two and breaks off
      return { lies, lean, tone, fine }; };
    const sandOf = ({ s1c, s1s, g1c, g1s, grit, clay }) => { const s2c = vec3(1).toVar(), s2s = vec2(0).toVar(), n0 = float(0).toVar(), far = float(0).toVar(), tiny = smoothstep(4200, 1500, dCam), mid = about(b.g).mul(0.09).mul(smoothstep(420, 40, dCam));
      If(wide.lessThan(1), () => { n0.assign(mx_noise_float(vec3(q.mul(0.004), 1)).mul(0.5).add(0.5)); });
      If(wide.greaterThan(0), () => { far.assign(farOf()); });
      If(dCam.lessThan(900), () => { const g = on((v) => vec2(v.y, v.x.negate()).div(17.3)); s2c.assign(col(pics.sand, g)); If(dCam.lessThan(520), () => { s2s.assign(slo(pics.sand, g)); }); });
      const n = mix(n0, far, wide);
      let sand = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), n).mul(about(a.r).mul(0.05).mul(tiny).add(about(nzg(on((v) => vec2(v.y, v.x).div(1730), 0.2)).g).mul(0.08).mul(float(1).sub(wide))).add(about(b.r).mul(0.05).mul(tiny)).add(1));
      sand = sand.mul(ease(s2c, smoothstep(900, 120, dCam).mul(0.55))).mul(mix(ease(s1c, near.mul(0.7)), ease(g1c, 0.9).mul(vec3(0.92, 0.84, 0.79)), stones));
      sand = placed(sand);
      const wind = blown(); sand = sand.mul(mix(float(1), float(1.05), wind.lies)).mul(wind.tone.mul(0.12).add(1));   // loose sand is paler than the hard ground, and a hollow darker than a crest
      // the dry lake's clay; and moist soil, darker
      sand = mix(sand, clay.mul(mix(placed.whole, vec3(1), smoothstep(0.4, 0.65, cover.x))), cover.x);   // ground dug for a road is the place's own, only paler
      sand = mix(sand, vec3(0.19, 0.115, 0.065).mul(float(1).add(mid.mul(2)).add(grit)), cover.y.mul(0.8));
      // what the eye reads as sand is mostly its slopes: ripples and small stones near, long low waves farther off. In a scan, up the picture is -z
      const sl = mix(s1s.mul(0.42).mul(float(1).sub(wind.fine.mul(0.62))), g1s.mul(0.8), stones).mul(near).add(vec2(s2s.y.negate(), s2s.x).mul(0.38).mul(smoothstep(520, 90, dCam))).mul(float(1).sub(cover.x.mul(0.75))).add(wind.lean);
      return { sand, Ns: normalize(Ng.add(vec3(sl.x, 0, sl.y.negate()))) }; };
    if (level) { place(); const k = sandOf(shared()); return { alb: k.sand, N: k.Ns, ao: float(1), dCam }; }

    // ---- the rock. Its beds lie as the land was cut (tools/hub-land.cjs dip): they lean slowly over kilometres and run level through buttress and recess. Bent by metres over the length of a fold, they hung on the wall like cloth ----
    // A narrow face of a broken cut may look quite another way than the ground round it, whose mean the points carry: its picture, laid from the ground's side, was drawn out along it in bands. Where that side would draw a picture out to more than twice its length, the face says which side its pictures are laid from. Less than that is only the unevenness of a wall's points: asked there too, the picture changed sides from one column of points to the next, and stood in bars
    const cr = cross(dFdx(positionView), dFdy(positionView)), drawn = cameraWorldMatrix.mul(vec4(cr.div(length(cr).max(1e-12)), 0)).xz, dl = length(drawn);
    const face = Ng.xz.abs(), sided = (v) => smoothstep(0.42, 0.58, v.x.div(v.x.add(v.y).max(1e-3))).toVar(), side = drawn.abs().div(dl.max(1e-4)), round = sided(face), odd = smoothstep(0.50, 0.38, mix(side.y, side.x, round)).mul(smoothstep(0.35, 0.6, dl)).mul(smoothstep(1400, 900, dCam)), kx = mix(round, sided(side), odd).toVar();   // which way the face looks: 1 along x, 0 along z
    const wob = about(nz(q.div(1040)).r).mul(2), y = P.y.sub(sin(P.x.div(1900).add(0.7)).mul(9)).sub(sin(P.z.div(1500).sub(0.4)).mul(7)).add(wob).toVar();
    const yx = dFdx(y).toVar(), yy = dFdy(y).toVar(), hx = dFdx(P.y).toVar(), hy = dFdy(P.y).toVar();
    // a place on the drift picture: across it and up it each one of the beds' height (y), the ground's own height (h) or a way over the ground, over so many metres. Three ways are straight rules of x and z (ROUND), for what is
    // broad: they go on round a corner as they are. Two are x and z themselves, for what is narrow: read from each side and then mixed (sides). The metres are never mixed: where a wall turns, the mix ran through all that lies between the two, and pressed it into bars
    const ROUND = { a: [0.8, 0.6], b: [0.6, -0.8], c: [0.77, 0.64], x: [1, 0], z: [0, 1] }, bedded = (u, v, off) => { const one = ([s, m], sy, sq, sh) => (s === 'y' ? sy : s === 'h' ? sh : sq.x.mul(ROUND[s][0]).add(sq.y.mul(ROUND[s][1]))).div(m), at = vec2(one(u, y, q, P.y), one(v, y, q, P.y)); return { u: off ? at.add(vec2(...off)) : at, x: vec2(one(u, yx, qx, hx), one(v, yx, qx, hx)), y: vec2(one(u, yy, qy, hy), one(v, yy, qy, hy)) }; };
    const sides = (k, m, h) => { const X = vec4(0).toVar(), Z = vec4(0).toVar(); If(k.greaterThan(0), () => { X.assign(nzg(bedded(['z', m], ['h', h]))); }); If(k.lessThan(1), () => { Z.assign(nzg(bedded(['x', m], ['h', h], [0.37, 0]))); }); return mix(Z, X, k); };
    // the scan on a face at three sizes: a hand's breadth, a block, a whole bed. Laid from the side the face looks to, and read from that side alone where the
    // face looks squarely one way. want: its colour (c), its slopes (s)
    const wall = (size, off, want) => { const X = { u: vec2(q.y, y.negate()).div(size).add(off), x: vec2(qx.y, yx.negate()).div(size), y: vec2(qy.y, yy.negate()).div(size) }, Z = { u: vec2(q.x, y.negate()).div(size).add(off).add(0.37), x: vec2(qx.x, yx.negate()).div(size), y: vec2(qy.x, yy.negate()).div(size) };
      const Xc = vec3(1).toVar(), Zc = vec3(1).toVar(), Xs = vec2(0).toVar(), Zs = vec2(0).toVar();
      If(kx.greaterThan(0), () => { if (want.c) Xc.assign(col(pics.cliff, X)); if (want.s) Xs.assign(slo(pics.cliff, X)); });
      If(kx.lessThan(1), () => { if (want.c) Zc.assign(col(pics.cliff, Z)); if (want.s) Zs.assign(slo(pics.cliff, Z)); });
      return { c: mix(Zc, Xc, kx), d: mix(vec3(Zs.x, Zs.y, 0), vec3(0, Xs.y, Xs.x), kx) }; };
    // THE MASKS FIRST. The scans say where a slope is loose, so the block-sized scan's colour is read before anything is chosen: wherever it can count
    const k2 = smoothstep(1500, 420, dCam).toVar(), w2c = vec3(1).toVar(); If(k2.greaterThan(0).or(cover.x.notEqual(0)), () => { w2c.assign(wall(31, 0.57, { c: true }).c); });
    const steep = Ng.y.add(about(b.b).mul(0.05)).add(w2c.x.sub(1).mul(-0.05).mul(k2)).toVar(), loose = smoothstep(0.62, 0.74, steep).toVar();
    // THE TOPS are bare: the wind keeps no sand on them but in the hollows and the joints. High benches half so. (The joints' places are bent by a read, so that read's own slopes are taken out here; the joints, only up where there are tops)
    const high = smoothstep(105, 165, P.y).mul(0.45).add(smoothstep(215, 265, P.y).mul(0.55)).toVar(), joint = float(0).toVar(), jw = about(nz(q.div(210)).b).mul(0.12).toVar(), jx = dFdx(jw).toVar(), jy = dFdy(jw).toVar();
    If(high.greaterThan(0), () => { const tilt = (v) => vec2(v.x.mul(0.94).add(v.y.mul(0.34)), v.y.mul(0.94).sub(v.x.mul(0.34))), bent = (v, w) => vec2(tilt(v).x.div(64).add(w), tilt(v).y.div(720)), cross2 = (v, w) => vec2(tilt(v).x.div(560), tilt(v).y.div(83).add(w)), read = (f) => nzg({ u: f(q, jw), x: f(qx, jx), y: f(qy, jy) });
      joint.assign(smoothstep(0.075, 0.015, abs(about(read(bent).g))).max(smoothstep(0.06, 0.01, abs(about(read(cross2).b)))).mul(smoothstep(2600, 700, dCam).mul(0.75).add(0.25))); });
    const s5c = vec3(1).toVar(), flat = float(1).toVar(), cap = float(0).toVar(), s5at = (v) => vec2(v.y, v.x).div(97);
    If(loose.greaterThan(0), () => { s5c.assign(col(pics.cliff, on(s5at, 0.41)).min(2));   // sand lies in the hollows first. (No more than twice the mean: one white dot of the scan is 10 cm here, and alone it swept flat sand away and lay there as a white patch)
      flat.assign(smoothstep(0.845, 0.925, steep.add(about(a.a).mul(0.035)).sub(s5c.y.sub(1).mul(0.05))));
      If(high.greaterThan(0), () => { const pit = b.b.mul(0.55).add(nzg(on((v) => v.div(131), 0.7)).r.mul(0.45)).sub(s5c.y.sub(1).mul(0.22)), bare = smoothstep(0.60, 0.47, pit).max(smoothstep(0.975, 0.90, Ng.y)); cap.assign(high.mul(bare).mul(float(1).sub(joint.mul(0.55))).mul(float(1).sub(cover.x))); }); });

    // ---- the rock itself, where a face shows ----
    const rock = vec3(0).toVar(), relief = vec3(0).toVar(), dark = float(1).toVar();
    If(loose.lessThan(1), () => { const k1 = smoothstep(130, 30, dCam).toVar(), k3 = smoothstep(120, 700, dCam).mul(0.55).add(0.45), w1c = vec3(1).toVar(), w1d = vec3(0).toVar(), w2d = vec3(0).toVar();
      If(k1.greaterThan(0), () => { const w = wall(6.1, 0.13, { c: true, s: true }); w1c.assign(w.c); w1d.assign(w.d); });
      const w3 = wall(163, 0.29, { c: true, s: true }), beds = nzg(bedded(['y', 88], ['a', 3600])).toVar(), thin = nzg(bedded(['y', 19], ['b', 900], [0.4, 0])).toVar(), lost = nzg(bedded(['c', 410], ['y', 230])).toVar();
      // thick beds stand in broad smooth faces, of one tone for tens of metres; thin ones are broken into blocks and striped: a cliff has both, one over the other
      const broken = smoothstep(0.40, 0.62, beds.r.mul(0.75).add(lost.b.mul(0.25))).toVar(), k2c = k2.mul(broken.mul(0.55).add(0.40)).toVar();
      If(k2c.greaterThan(0), () => { w2d.assign(wall(31, 0.57, { s: true }).d); });
      let r = mix(vec3(0.42, 0.158, 0.085), vec3(0.60, 0.275, 0.155), smoothstep(0.28, 0.72, mix(beds.a.mul(0.7).add(beds.g.mul(0.3)), beds.g.mul(0.55).add(thin.r.mul(0.45)), broken)));
      r = mix(r, vec3(0.70, 0.445, 0.30), smoothstep(0.60, 0.78, thin.g).mul(smoothstep(0.48, 0.74, lost.r)).mul(0.42));
      r = r.mul(ease(w3.c, k3)).mul(ease(w2c, k2c)).mul(ease(w1c, k1.mul(0.7)));
      // the dark crust old faces wear: water brings it over a ledge (at 188, 302, 420 and 549 m, as tools/hub-land.cjs shape cuts them), so it is most right under one and runs down in tongues of uneven length. Most faces are clean.
      // Nothing in it is finer than some 3 m across: finer, and drawn out so tall, it was hair from rim to foot
      const steepK = smoothstep(0.75, 0.35, Ng.y), run = sides(kx, 46, 620).g.mul(0.62).add(sides(kx, 21, 170).g.mul(0.38)).toVar(), drop = select(y.lessThan(188), float(188), select(y.lessThan(302), float(302), select(y.lessThan(420), float(420), float(549)))).sub(y).max(0), crust = smoothstep(0.56, 0.76, run.add(0.10).sub(drop.mul(0.0022)).add(about(lost.g).mul(0.30))).mul(steepK).toVar();
      r = mix(r, r.mul(vec3(0.40, 0.36, 0.40)), crust.mul(0.6));
      r = mix(r, vec3(0.80, 0.72, 0.62).mul(ease(w2c, 0.5)).mul(float(1).sub(crust.mul(0.2))), cover.x.mul(smoothstep(0.25, 0.6, run.add(0.18))).mul(0.86));   // the line the water left, broken where it ran
      rock.assign(r); relief.assign(w1d.mul(k1.mul(0.8)).add(w2d.mul(k2c.mul(1.2))).add(w3.d.mul(k3.mul(1.1))));
      // under a ledge and down a crack no sky gets in
      dark.assign(mix(smoothstep(0.35, 1.0, dot(w2c, vec3(0.33))).mul(0.5).add(0.5), float(1), loose.max(float(1).sub(k2c)))); });

    // ---- the loose ground, where it shows: sand on what is flat, what fell off the walls on their feet, bare slab on the tops ----
    const part = vec3(0).toVar(), Nl = vec3(Ng).toVar();
    If(loose.greaterThan(0), () => { place(); const L = shared(), sand = vec3(0).toVar(), Ns = vec3(Ng).toVar(), fallen = vec3(0).toVar(), slab = vec3(0).toVar(), Nf = vec3(Ng).toVar();
      If(flat.greaterThan(0).and(cap.lessThan(1)), () => { const k = sandOf(L); sand.assign(k.sand); Ns.assign(k.Ns); });
      // the slopes at the walls' feet: what fell off them, blocks and all, the scan laid flat at two sizes; sand between. And the tops' slab
      If(cap.greaterThan(0).or(flat.lessThan(1)), () => { const s4at = (v) => vec2(v.x.mul(0.8).add(v.y.mul(0.6)), v.y.mul(0.8).sub(v.x.mul(0.6))).div(21), s4c = vec3(1).toVar(), s4s = vec2(0).toVar(), s5s = vec2(0).toVar(), g2c = vec3(1).toVar();
        If(dCam.lessThan(1500), () => { const g = on(s4at); s4c.assign(col(pics.cliff, g)); If(dCam.lessThan(500), () => { s4s.assign(slo(pics.cliff, g)); }); });
        If(dCam.lessThan(2200), () => { s5s.assign(slo(pics.cliff, on(s5at, 0.41))); });
        If(dCam.lessThan(700), () => { g2c.assign(col(pics.gravel, on((v) => v.div(11.7)))); });
        const rubble = mix(vec3(0.44, 0.185, 0.10), vec3(0.60, 0.33, 0.195), b.a.mul(0.5).add(a.g.mul(0.5))).mul(ease(s4c, smoothstep(1500, 200, dCam).mul(smoothstep(8, 90, dCam).mul(0.6).add(0.3)))).mul(ease(s5c, 0.6)).mul(ease(g2c, smoothstep(700, 90, dCam))).mul(ease(L.g1c, near)).mul(about(a.b).mul(0.12).add(0.95)).mul(placed.half);
        fallen.assign(mix(rubble, L.clay, cover.x.mul(0.7)));
        If(cap.greaterThan(0), () => { slab.assign(mix(vec3(0.50, 0.235, 0.135), vec3(0.67, 0.40, 0.255), smoothstep(0.25, 0.75, nzg(on((v) => v.div(340), 0.15)).g.mul(0.6).add(b.g.mul(0.4)))).mul(ease(s5c, 0.75)).mul(ease(s4c, smoothstep(900, 90, dCam).mul(0.8))).mul(float(1).sub(joint.mul(0.45)))); });
        const sf = s4s.mul(smoothstep(500, 60, dCam).mul(smoothstep(6, 70, dCam).mul(0.5).add(0.3))).add(vec2(s5s.y.negate(), s5s.x).mul(smoothstep(2200, 500, dCam).mul(0.7)));
        Nf.assign(normalize(Ng.add(vec3(sf.x, 0, sf.y.negate())))); });
      part.assign(mix(mix(fallen, sand, flat), slab, cap)); Nl.assign(mix(Ns, Nf, cap.max(float(1).sub(flat)))); });
    return { alb: mix(rock, part, loose), N: normalize(mix(Ng.add(relief), Nl, loose)), ao: dark, dCam };
  };
}
