// app/home/world/areas/dam/wall.js: THE DAM'S OWN FACE: concrete poured in blocks between upright joints, three metres at a time, and what sixty years of water have
// drawn on it. Every mark has a place it comes from (a joint that seeps, a ledge that drips, a bracket under the crest, a gate that weeps, a lip that runs over), so
// they are few, no two alike, and most of the wall is quiet. They are painted once into one picture laid over the whole arc, which is all the far eye needs; what is
// finer than its dots (the fibres in a run, pour lines, tie holes, grain) the material adds, each fading as it falls under a pixel. One mesh, one material, any distance.
//
//   paintMarks({ half, high, joint, lift, rnd, ledges, outlets, brackets, spills, bays, rest }) -> { data, w, h }     pure (rest: mesh.js's pace()).
//     Metres: u along the arc from its middle, y up
//     ledges [{ y, u0, u1, out }]   outlets [{ u, y }]   brackets [{ u, y }]   spills [{ u, y, w, k }] where the planted channel runs over   bays [{ u, y, w, weep }]
//     the picture: r dark runs (minerals, algae), g lime, b wet now, a the pours' own greys and the dirt that keeps under a ledge (0.5 is plain)
//   faceOf({ THREE, TSL, light, grain, marks, half, high, joint, lift, shadow }) -> material      grain is castOf()'s. uv in metres as above; masks: r open sky, g bleached,
//     alpha 1 on the face the picture belongs to, 0 on the lake's side. Its userData.marks is the picture as a texture, for whoever sends it to the card ahead of the first draw; userData.lies how it lies on the wall
const mixed = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function paintMarks({ half, high, joint, lift, rnd, ledges = [], outlets = [], brackets = [], spills = [], bays = [], w = 4096, h = 512, rest = async () => {} }) {
  const data = new Uint8ClampedArray(w * h * 4), px = w / (2 * half), py = h / high, R = (a, b) => a + (b - a) * rnd();
  const lay = (c, i, j, k) => { const o = (j * w + i) * 4 + c; data[o] += (255 - data[o]) * k; };
  // one thread of water: s its half width; aside: how far it drifts from where it came out; it wanders a little, comes and goes, and thins out toward its end
  const thread = (c, u, y, len, s, k, aside = 0) => { const a1 = R(0, 6.3), a2 = R(0, 6.3), a3 = R(0, 6.3), b1 = R(9, 26), b2 = R(2.5, 7), wide = R(0.10, 0.45), end = R(0.7, 1.8), top = Math.min(h - 1, Math.floor(y * py)), low = Math.max(0, Math.floor((y - len) * py));
    for (let j = top; j >= low; j--) { const d = y - (j + 0.5) / py, t = Math.min(1, Math.max(0, d / len)), x = (u + half + aside * (0.62 + 0.38 * Math.min(1, d / 30)) + (Math.sin(d / b1 + a1) * wide + Math.sin(d / b2 + a2) * wide * 0.22) * Math.min(1, d / 6)) * px, g = Math.max(0.55, s * (0.45 + 0.55 * Math.min(1, d / 3.5)) * (0.8 + 0.35 * Math.sin(d / 5.3 + a3)) * px), v = k * (1 - Math.pow(t, end + 1)) * (1 - 0.3 * t) * (0.82 + 0.18 * Math.sin(d / 3.7 + a2)) * soft(0, 0.6, d + 0.3);
      for (let i = Math.max(0, Math.ceil(x - 2.4 * g)); i <= Math.min(w - 1, x + 2.4 * g); i++) { const q = (i - x) / g; lay(c, i, j, v * Math.exp(-q * q)); } } };
  // a run is many threads from one place, each as long as its own water lasted (stagger: a crack lets them out over so many metres, a lip all at once), over a faint stain as wide as all of them
  const bundle = (c, u, y, len, wide, k, stagger = 0.4) => { thread(c, u, y, len * 0.85, wide * 0.42, k * 0.55); for (let n = 2 + Math.round(wide * 4); n > 0; n--) thread(c, u, y - R(0, stagger), len * (0.30 + 0.70 * rnd()), R(0.07, 0.24), k * R(0.3, 0.95), (rnd() + rnd() - 1) * wide * 0.85); };
  // a ledge in its way takes the water along it and lets it go again a little to one side, weaker
  const run = async (c, u, y, len, wide, k, stagger = 0.4, on = 0) => { const L = ledges.filter((q) => u > q.u0 && u < q.u1 && q.y < y - 1 && q.y > y - len).sort((a, b) => b.y - a.y)[0]; await rest(); if (!L || on > 2) return bundle(c, u, y, len, wide, k, stagger); bundle(c, u, y, y - L.y + 1.5, wide, k, stagger); await run(c, u + R(-2.5, 2.5), L.y - 0.9, (len - (y - L.y)) * R(0.7, 1), wide * R(0.7, 1.4), k * R(0.65, 0.95), 0.4, on + 1); };

  // ---- the pours: each block its own grey, whole lifts and whole blocks leaning one way; a few cast from another load; dirt kept from the rain under what stands out ----
  const nJ = Math.round(2 * half / joint), nL = Math.ceil(high / lift), col = Array.from({ length: nJ + 1 }, () => R(-1, 1)), row = Array.from({ length: nL + 1 }, () => R(-1, 1)), one = Array.from({ length: (nJ + 1) * (nL + 1) }, () => { const o = R(-1, 1); return o * 0.032 + (rnd() < 0.05 ? Math.sign(o) * 0.04 : 0); }), wave = Array.from({ length: 5 }, () => [R(0.006, 0.03), R(0.01, 0.05), R(0, 6.3)]);
  const hem = Array.from({ length: Math.ceil(half * 2) + 2 }, () => rnd()), hemAt = (u) => { const i = Math.floor(u); return mixed(hem[i], hem[i + 1], soft(0, 1, u - i)); };
  for (let i = 0; i < w; i++) { if (i % 4 === 0) await rest(); const u = (i + 0.5) / px, k = Math.min(nJ, Math.floor(u / joint)), over = ledges.filter((q) => u - half > q.u0 && u - half < q.u1), hang = hemAt(u); for (let j = 0; j < h; j++) { const y = (j + 0.5) / py, n = Math.floor(y / lift); let t = col[k] * 0.035 + row[n] * 0.03 + one[n * (nJ + 1) + k]; for (const [a, b, c] of wave) t += 0.020 * Math.sin(u * a * 6.3 + y * b * 6.3 + c);
      for (const q of over) if (y < q.y - 0.4 && y > q.y - 9) t -= (0.10 + 0.05 * q.out) * Math.exp((y - q.y + 0.4) / (0.7 + 1.9 * hang * hang)); if (y > high - 7) t -= 0.13 * Math.exp((y - high + 2) / (0.8 + 2.2 * hang)); data[(j * w + i) * 4 + 3] = 128 + 255 * t; } }

  // ---- the marks, each from its own cause. First the veils: dust off the deck washed down in every storm, tens of metres wide, hardly to be seen but for where they stop ----
  for (let n = 0; n < 13; n++) { await rest(); thread(0, R(-0.96, 0.96) * half, high - R(0, 3), R(28, 95), R(3, 9), R(0.09, 0.21)); }
  for (let k = 1; k < nJ; k++) { const u = -half + k * joint, r = rnd(); if (r < 0.42) continue; const y = lift * Math.round(R(0.42, 0.95) * high / lift), len = 14 + 78 * Math.pow(rnd(), 1.2);   // a joint that seeps: lime where it is slow and dries, dark where it never quite does
    if (r > 0.76) { await run(0, u + R(-0.4, 0.4), y, len * 0.95, R(1.4, 3.4), 0.62, 5); await run(1, u, y - 0.6, len * 0.62, R(0.6, 1.5), 0.9, 6); } else await run(0, u, y, len, R(0.5, 2.6), R(0.6, 0.98), 6); }
  for (const { u, y } of outlets) { const r = rnd(); if (r > 0.42) continue; await run(0, u + R(-0.8, 0.8), y - 0.9, 9 + 46 * r * r * 5, R(0.6, 2.2), R(0.6, 0.98)); if (r < 0.10) await run(1, u + R(-1, 1), y - 0.9, R(5, 16), R(0.2, 0.6), 0.7); }
  let wetness = rnd(); for (const { u, y } of brackets) { wetness = mixed(wetness, rnd(), 0.42); const r = rnd() * wetness * 1.6; if (r < 0.40) continue; await run(0, u + R(-0.3, 0.3), y, 3 + 95 * Math.pow(r - 0.36, 1.25) * R(0.4, 1.2), R(0.25, 0.8) + r * 1.1, 0.42 + 0.5 * r); }   // the deck drains at its brackets, more where it lies low
  for (const { u, y, w: wide, k } of spills) { await rest(); bundle(0, u, y, 14 + 40 * k, wide, 0.55 + 0.4 * k); bundle(2, u + R(-0.4, 0.4), y, 6 + 40 * k * k, wide * 0.55, 0.45 + 0.5 * k); for (const m of [-1, 1]) if (rnd() < 0.55) thread(1, u + m * wide * R(0.7, 1.1), y, R(6, 24), R(0.08, 0.2), 0.5); }
  for (const { u, y, w: wide, weep } of bays) { await rest(); for (const m of [-1, 1]) bundle(0, u + m * wide * R(0.36, 0.46), y, R(30, 84), R(1.2, 2.4), R(0.75, 1)); for (let n = 3 + Math.floor(rnd() * 4); n > 0; n--) bundle(0, u + R(-0.4, 0.4) * wide, y, 5 + 40 * Math.pow(rnd(), 2), R(0.4, 1.6), R(0.45, 0.9));
    await rest(); if (weep) { const [, ww, low] = weep; for (let n = 0; n < 5; n++) thread(2, u + R(-0.4, 0.4) * ww, y, (y - low) * 1.15, ww * 0.34, 0.6); bundle(0, u, y, (y - low) * 1.2, ww * 0.95, 0.8); for (const m of [-1, 1]) { thread(1, u + m * ww * R(0.85, 1.05), y, (y - low) * R(0.6, 1), R(0.10, 0.3), 0.6); thread(1, u + m * ww * R(0.95, 1.3), y - R(2, 9), (y - low) * R(0.3, 0.7), R(0.08, 0.2), 0.5); } } }
  for (const m of [-1, 1]) for (let n = 0; n < 9; n++) { const e = Math.pow(rnd(), 1.6) * 46; await run(0, m * (half - e), high * R(0.45, 0.93), R(22, 74), R(1.2, 4.5), R(0.5, 0.9) * (1 - e / 80), 9); }   // the rock at its two ends lets water through
  return { data: new Uint8Array(data.buffer), w, h };
}

export function faceOf({ THREE, TSL, light, grain, marks, half, high, joint, lift, shadow = null }) {
  const { Fn, float, vec2, vec3, uv, attribute, texture, positionWorld, normalWorld, normalize, smoothstep, mix, fract, floor, fwidth, hash, length, exp, cross } = TSL, { nz, plaster, grit, line, off } = grain, grey = (c) => c.dot(vec3(0.33, 0.4, 0.27));
  const t = new THREE.DataTexture(marks.data, marks.w, marks.h, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'dam-face'; m.userData.marks = t; m.userData.lies = { half, high, joint, lift }; m.setupEnvironment = () => null; m.addEventListener('dispose', () => t.dispose());
  m.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), U = uv(), M = attribute('color', 'vec4'), px = fwidth(U).max(1e-5), T = normalize(cross(vec3(0, 1, 0), Ng)), on = M.a;
    const big = nz(U.div(vec2(67, 41))), mid = nz(U.div(6.1).add(0.37)), fine = nz(U.div(0.83).add(0.11));
    // a run's edges and its inside go by fibres as long as the water ran, not by the picture's dots
    const f1 = nz(vec2(U.x.div(7.3), U.y.div(97))), f2 = nz(vec2(U.x.div(2.3).add(0.4), U.y.div(61))), near = smoothstep(0.5, 0.06, px.x), fibre = f1.a.mul(0.5).add(f2.b.mul(0.5)).sub(0.5).mul(near), at = vec2(U.x.add(f2.g.sub(0.5).mul(0.45).mul(near)).div(2 * half).add(0.5), U.y.div(high)), K = texture(t, at);
    const dark = K.r.mul(fibre.mul(2.2).add(1)).clamp(0, 1).mul(on), lime = K.g.mul(fibre.mul(2.4).add(1)).clamp(0, 1).mul(on), wet = smoothstep(0.22, 0.62, K.b.mul(fibre.mul(1.6).add(1))).mul(on), pour = mix(float(1), K.a.sub(0.5).mul(1.15).add(1), on);
    let alb = vec3(0.362, 0.318, 0.262).mul(pour).mul(big.g.sub(0.5).mul(0.16).add(1)).mul(mid.r.sub(0.5).mul(0.10).add(1)).mul(mix(float(1), grey(plaster.at(U.div(1.35))), 0.6)).mul(mix(float(1), grey(grit.at(U)), 0.5));
    // the pour line, a finger wide, wandering, open in one place and closed in the next; the paste that bled over the lift below; the joint between two blocks
    const v = U.y.add(fine.g.sub(0.5).mul(0.04)), low = fract(v.div(lift)).mul(lift), over = float(lift).sub(low), seen = smoothstep(0.30, 0.75, nz(vec2(U.x.div(41), floor(v.div(lift).add(0.5)).mul(0.37))).g), seam = line(off(v, lift), 0.018, px.y).mul(seen.mul(0.75).add(0.25)), split = line(off(U.x.add(half), joint), 0.022, px.x), bled = exp(over.mul(-3.2)).mul(smoothstep(0.40, 0.8, nz(vec2(U.x.div(5.9), floor(v.div(lift)).mul(0.31))).b));
    alb = alb.mul(float(1).sub(seam.mul(0.42))).mul(float(1).sub(split.mul(0.55))).mul(float(1).sub(bled.mul(0.13))).mul(exp(low.mul(-9)).mul(0.07).add(1));
    // the forms: a sheet's edge every metre and a half, two rows of ties to a lift; only from close by
    const sheet = line(off(U.x, 1.5), 0.005, px.x).max(line(off(U.y.sub(0.75), 1.5), 0.004, px.y).mul(0.6)), q = vec2(fract(U.x.div(1.5)).sub(0.5).mul(1.5), fract(U.y.div(1.5)).sub(0.5).mul(1.5)), tp = px.x.max(px.y), hole = smoothstep(float(0.026).add(tp), 0.012, length(q)).mul(float(0.04).div(tp).min(1).pow(2)), plug = hash(floor(U.x.div(1.5)).add(400).mul(71).add(floor(U.y.div(1.5)))), pin = smoothstep(0.80, 0.90, nz(U.div(0.41)).a).mul(smoothstep(0.35, 0.65, mid.g)).mul(float(0.0022).div(tp).min(1));
    alb = alb.mul(float(1).sub(sheet.mul(0.22))).mul(float(1).sub(hole.mul(plug.mul(0.5).add(0.15)))).mul(float(1).sub(pin.mul(0.35)));
    alb = mix(alb, vec3(0.62, 0.57, 0.50), M.g.mul(mid.b.mul(0.5).add(0.6)).min(1));
    // the marks. A thin run greys the wall; where water came every winter it is near black, a little green low in the wet
    alb = alb.mul(mix(vec3(1), vec3(0.27, 0.252, 0.228), smoothstep(0.0, 0.85, dark).mul(0.92))); alb = mix(alb, vec3(0.70, 0.665, 0.60).mul(fine.g.mul(0.25).add(0.87)), smoothstep(0.08, 0.85, lime).mul(0.70)); alb = mix(alb, alb.mul(vec3(0.42, 0.43, 0.36)), wet);
    // the foot: its first metre takes the colour of the sand the rain throws at it
    const foot = smoothstep(mid.r.mul(2.6).add(0.2), 0, U.y.max(0)).mul(on), rough = mix(float(0.9), float(0.33), wet.mul(0.85)); alb = mix(alb, vec3(0.44, 0.275, 0.18), foot.mul(0.5));
    // no form stands quite true: each pour leans a hair its own way, and the skin is a little uneven, which a low sun along the wall shows
    const lean = hash(floor(U.x.add(half).div(joint)).add(1).mul(59).add(floor(U.y.div(lift)).add(9))).sub(0.5).mul(0.035), N = normalize(Ng.add(T.mul(lean.add(mid.g.sub(0.5).mul(0.05)).add(fine.b.sub(0.5).mul(0.05).mul(near)))).add(vec3(0, 1, 0).mul(mid.b.sub(0.5).mul(0.05).sub(seam.mul(0.25)))));
    const c = light.lit({ P, N, alb, rough, ao: M.r, shadow: shadow ? shadow.at(P, Ng) : float(1) }).add(shadow ? shadow.lampsOn(P, N, light.U).mul(alb) : vec3(0)); return light.fog(c, P); })();
  return m; }
