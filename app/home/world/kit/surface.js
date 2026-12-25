// app/home/world/kit/surface.js: THE SURFACES, one call each: a scanned material at true size in metres, its repeat broken up, with the wear a desert puts
// on it: dirt gathered low, streaks run down the walls, dust on the tops, edges worn. Read README.md here for the table of names and options.
//
//   NAMES      sandstone sand gravel clay concrete steel painted asphalt adobe timber
//   LOOK       each name's usual wear, in the same words as the options; an option given to surface() wins
//   makeSurfaces({ base, table, light }) -> { surface(name, opts), ready(), arrived(), bytes(), dispose() }
//     surface   returns a node material at once; its pictures are fetched once and shared. The same name and options give the same material, so pieces
//               share a pipeline. ready() resolves when every picture asked for is on hand; arrived() gives those that came since it was last asked
//
// A geometry must carry uv in METRES (v up a wall), normals, and color (r open sky 0..1, g worn edge, b stain, a 1): index.js geo() adds what is missing.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import '../ddstex.js';
import { thinLeaves, FULL } from './green.js';
import { toneOf, handedOver } from './pack.js';
const { Fn, float, vec2, vec3, texture, attribute, uv, positionWorld, positionGeometry, normalWorld, normalize, cross, dot, sign, smoothstep, mix, dFdx, dFdy, inverseSqrt, sqrt, max, length, hash, instanceIndex, mx_noise_float } = TSL;

export const NAMES = ['sandstone', 'sand', 'gravel', 'clay', 'concrete', 'steel', 'painted', 'asphalt', 'adobe', 'timber'];
const DUST = [0.60, 0.36, 0.22], RUST = [0.26, 0.10, 0.045], WET = [0.42, 0.38, 0.34];   // linear: the desert's own sand, rust, and what old water leaves (a share of what is under it)
// low: dirt from the ground up [m high, how much]; dust: on faces that look up; streak: dark runs down a wall; stain: 'water' or 'rust', drawn where the
// geometry's blue says; rust: patches of it, most at worn edges; wear: worn edges, toward wearCol; relief: the bumps' strength; metal: 0 to 1
// colour: the surface's mean colour in this world, linear, whatever the scan's own was; tint is on top of it
const LOOK = {
  sandstone: { colour: [0.5, 0.21, 0.11], low: [1.2, 0.35], dust: 0.5, streak: 0.35, wear: 0.15, relief: 1 },
  sand: { colour: [0.58, 0.32, 0.185], low: [0, 0], dust: 0, streak: 0, wear: 0, relief: 0.8 },
  gravel: { colour: [0.45, 0.27, 0.17], low: [0, 0], dust: 0.35, streak: 0, wear: 0, relief: 1 },
  clay: { colour: [0.5, 0.3, 0.19], low: [0, 0], dust: 0.25, streak: 0, wear: 0, relief: 1 },
  concrete: { colour: [0.32, 0.285, 0.24], low: [0.9, 0.7], dust: 0.45, streak: 0.55, wear: 0.35, wearCol: [0.55, 0.52, 0.47], relief: 1, stain: 'rust', stainK: 0.5 },
  steel: { colour: [0.17, 0.08, 0.045], low: [0.3, 0.4], dust: 0.35, streak: 0.3, wear: 0.25, wearCol: [0.32, 0.24, 0.19], relief: 0.7, stain: 'rust', metal: 0.15 },
  painted: { colour: [0.5, 0.5, 0.48], low: [0.4, 0.45], dust: 0.35, streak: 0.3, wear: 0.6, wearCol: [0.22, 0.12, 0.075], rust: 0.45, relief: 0.6, stain: 'rust' },
  asphalt: { colour: [0.08, 0.072, 0.065], low: [0, 0], dust: 0.35, streak: 0, wear: 0, relief: 1 },
  adobe: { colour: [0.48, 0.285, 0.18], low: [0.7, 0.55], dust: 0.35, streak: 0.4, wear: 0.3, wearCol: [0.62, 0.42, 0.28], relief: 1 },
  timber: { colour: [0.25, 0.2, 0.155], low: [0.4, 0.4], dust: 0.25, streak: 0.25, wear: 0.3, wearCol: [0.5, 0.44, 0.37], relief: 1 },
};
const OPTS = new Set(['colour', 'tint', 'rough', 'metal', 'low', 'dust', 'streak', 'wear', 'wearCol', 'rust', 'relief', 'stain', 'scale', 'far', 'shadow', 'base', 'twoSided', 'vary', 'emissive', 'edge', 'thin', 'copies']);   // copies: how the thing that wears it is repeated (pack.js): 'list', its tone from the list; 'joined', its height in its own shape and where it gives way to the near one as well

// four seamless noises in one small picture (r broad, g middle, b fine, a another broad), made here: no file
// It is about a million steps, too many for one frame, so it is written to be made a row at a time: noiseInSteps(rest) awaits rest() before every row (the kit does
// this as it opens); noise() makes the same picture at once, for a material built where no kit has opened
let noiseTex = null;
function noise() { if (!noiseTex) for (const _ of noiseRows()); return noiseTex; }
export async function noiseInSteps(rest) { if (!noiseTex) for (const _ of noiseRows()) { await rest(); if (noiseTex) break; } return noiseTex; }
function* noiseRows() {
  const S = 256, d = new Uint8Array(S * S * 4), h = (i, j, s) => { let t = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
  const f = (t) => t * t * (3 - 2 * t);
  for (const [c, [per, seed]] of [[4, 11], [8, 23], [32, 37], [4, 53]].entries()) { const v = new Float32Array(S * S); let lo = 1e9, hi = -1e9;
    for (let o = 0, n = per, amp = 1; o < 4 && n <= 128; o++, n *= 2, amp *= 0.5) for (let y = 0; y < S; y++) { yield; const gy = y / S * n, j = Math.floor(gy), b = f(gy - j);
      for (let x = 0; x < S; x++) { const gx = x / S * n, i = Math.floor(gx), a = f(gx - i), i1 = (i + 1) % n, j1 = (j + 1) % n;
        v[y * S + x] += amp * ((h(i, j, seed + o) * (1 - a) + h(i1, j, seed + o) * a) * (1 - b) + (h(i, j1, seed + o) * (1 - a) + h(i1, j1, seed + o) * a) * b); } }
    yield; for (const q of v) { if (q < lo) lo = q; if (q > hi) hi = q; }
    yield; for (let i = 0; i < v.length; i++) d[i * 4 + c] = Math.round((v[i] - lo) / (hi - lo) * 255); }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; noiseTex = t;
}

const BC = { bc1: THREE.RGBA_S3TC_DXT1_Format, bc3: THREE.RGBA_S3TC_DXT5_Format, bc7: THREE.RGBA_BPTC_Format };
export async function fetchDds(url, srgb) {
  const r = await fetch(url); if (!r.ok) throw new Error(`kit: ${url} answered ${r.status}`);
  const d = self.T180WorldDds.readDds(new Uint8Array(await r.arrayBuffer())); if (!BC[d.format]) throw new Error(`kit: ${url} is ${d.format}, not a block-compressed picture`);
  return { mips: d.mips.map((m) => ({ data: m.data, width: m.width, height: m.height })), format: BC[d.format], w: d.width, h: d.height, srgb };
}
// a texture that is there at once and filled when its file arrives (a material can be built before its pictures)
function pending(srgb, fill, format) {
  const t = new THREE.CompressedTexture([{ data: fill, width: 4, height: 4 }], 4, 4, format);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = false;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

// one scan's colour over its own mean, near 1, for a surface that has its own colour: { at(uv in metres) -> vec3, ready, pic, dispose() }. at() reads 1 until ready; pic: its texture, for kit.send
export function grainOf({ base, table, name }) {
  const info = table[name]; if (!info) throw new Error(`kit: surfaces.json has no ${name}`);
  const t = pending(true, new Uint8Array(16), BC.bc7), on = TSL.uniform(0);
  const ready = fetchDds(new URL(`${name}_c.dds`, base), true).then((d) => { t.mipmaps = d.mips; t.image = { width: d.w, height: d.h }; t.format = d.format; t.dispose(); t.needsUpdate = true; on.value = 1; });
  return { at: (q) => mix(vec3(1), texture(t, q.div(info.size)).rgb.div(vec3(...info.mean)), on), ready, pic: t, dispose: () => t.dispose() };
}

export function makeSurfaces({ base, table, light }) {
  const pics = new Map(), mats = new Map(), waits = [], came = []; let bytes = 0;
  const pic = (name) => {
    if (pics.has(name)) return pics.get(name);
    const c = pending(true, new Uint8Array(16), BC.bc7), n = pending(false, new Uint8Array(16), BC.bc3), e = { c, n }; pics.set(name, e);
    const put = (t, d) => { t.mipmaps = d.mips; t.image = { width: d.w, height: d.h }; t.format = d.format; for (const m of d.mips) bytes += m.data.length; t.dispose(); t.needsUpdate = true; came.push(t); };
    waits.push(Promise.all([fetchDds(new URL(`${name}_c.dds`, base), true), fetchDds(new URL(`${name}_n.dds`, base), false)]).then(([a, b]) => { put(c, a); put(n, b); }));
    return e; };

  // (masks held to 0 to 1: on a face thinner than a pixel the card reads them past its edge, and what differs across it ran on to white and to black)
  // what a face is made of, before any light: { alb, rough, N, ao, metal }. tone(): the number of the copy its shade is drawn by. tint: a colour the shape carries
  const skinOf = (name, o, { tone = o.copies ? () => toneOf().add(0.5).toUint() : () => instanceIndex, tint = null } = {}) => { const info = table[name], size = info.size * o.scale, nz = (p) => texture(noise(), p), t = o.far ? null : pic(name); return () => {
      const P = positionWorld, Ng = normalize(normalWorld), U = uv(), masks = attribute('color', 'vec4').clamp(0, 1), y = (o.copies === 'joined' ? attribute('aOwnY', 'float') : positionGeometry.y).sub(o.base || 0);
      const big = nz(U.div(23)), mid = nz(U.div(5.3).add(0.37));
      let alb, rough, N = Ng;
      if (o.far) { alb = vec3(...info.mean); rough = float(info.rough); }
      else {
        // two layers of the same scan, the second shifted, mixed in patches: no patch repeats where its neighbour does
        const a = vec2(U.x, U.y.negate()).div(size), b = a.add(vec2(0.417, 0.183)), w = smoothstep(0.42, 0.58, nz(U.div(size * 3.1)).a);
        const ca = texture(t.c, a), cb = texture(t.c, b), na = texture(t.n, a), nb = texture(t.n, b), c = mix(ca, cb, w), n4 = mix(na, nb, w);
        alb = c.rgb; rough = c.a;
        const nx = n4.a.mul(2).sub(1).mul(o.relief), ny = n4.g.mul(2).sub(1).mul(o.relief), z = sqrt(float(1).sub(nx.mul(nx).add(ny.mul(ny)).min(0.98)));
        // the scan's frame on this face, from how its metres run across the screen
        const p1 = dFdx(P), p2 = dFdy(P), u1 = dFdx(U), u2 = dFdy(U), s = sign(dot(cross(p1, p2), Ng)), q2 = cross(p2, Ng), q1 = cross(Ng, p1);
        const T = q2.mul(u1.x).add(q1.mul(u2.x)).mul(s), B = q2.mul(u1.y).add(q1.mul(u2.y)).mul(s), k = inverseSqrt(max(dot(T, T), dot(B, B)).max(1e-20));
        N = normalize(T.mul(k).mul(nx).add(B.mul(k).mul(ny)).add(Ng.mul(z)));
      }
      // a sand apron takes the bare land's own drifting colour (outside/desert.js), so its rim does not show (0.86: the scan also mirrors a little sky, which the bare land does not)
      if (o.edge && name === 'sand') { const L = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5)); alb = alb.div(vec3(...info.mean)).mul(L).mul(0.86).mul(vec3(...o.tint)); } else
      alb = alb.mul(vec3(...o.tint.map((v, i) => v * o.colour[i] / info.mean[i]))).mul(big.r.sub(0.5).mul(0.26).add(1)).mul(mid.g.sub(0.5).mul(0.14).add(1));
      if (tint) alb = alb.mul(tint);
      if (o.vary) alb = alb.mul(hash(tone().add(17)).sub(0.5).mul(2 * o.vary).add(1));
      const wall = smoothstep(0.75, 0.35, Ng.y.abs()), fine = nz(U.div(1.1)).b;
      if (o.wear) { const e = smoothstep(0.35, 0.75, masks.g.add(fine.sub(0.5).mul(0.7))).mul(o.wear); alb = mix(alb, vec3(...(o.wearCol || [0.6, 0.5, 0.42])), e); }
      if (o.streak) { // long thin runs, some reaching far, some not
        const run = nz(vec2(U.x.mul(0.31), U.y.mul(0.018))).g.mul(nz(vec2(U.x.mul(0.9), U.y.mul(0.03)).add(0.6)).b), s = smoothstep(0.24, 0.52, run).mul(wall).mul(big.a.mul(0.8).add(0.4));
        alb = alb.mul(float(1).sub(s.mul(o.streak).mul(0.6))); }
      if (o.rust) { const at = nz(U.div(1.9).add(0.21)).g.mul(0.6).add(nz(U.div(0.47)).b.mul(0.4)).add(masks.g.mul(0.16)).add(masks.b.mul(0.3)), r = smoothstep(0.70 - 0.32 * o.rust, 0.76 - 0.32 * o.rust, at);
        alb = mix(alb, vec3(...RUST).mul(fine.mul(1.1).add(0.55)), r.mul(0.9)); rough = mix(rough, float(0.92), r); }
      const stain = masks.b.mul(nz(vec2(U.x.mul(1.3), U.y.mul(0.05))).b.mul(1.3).add(0.15)).min(1).mul(o.stainK || 0.85);
      alb = mix(alb, o.stain === 'rust' ? vec3(...RUST) : alb.mul(vec3(...WET)), stain);
      if (o.low && o.low[1]) { const d = smoothstep(float(o.low[0]).mul(mid.r.mul(1.3).add(0.35)), float(0), y).mul(o.low[1]); alb = mix(alb, vec3(...DUST).mul(0.8), d); rough = mix(rough, float(0.95), d); }
      if (o.dust) { const d = smoothstep(0.55, 0.95, Ng.y).mul(smoothstep(0.15, 0.75, mid.g.add(fine.mul(0.35)))).mul(o.dust); alb = mix(alb, vec3(...DUST), d); rough = mix(rough, float(0.95), d); }
      if (o.rough) rough = rough.add(o.rough);
      return { alb, rough: rough.clamp(0.06, 1), N, ao: masks.r, metal: o.metal }; }; };
  const optsOf = (name, opts) => { if (!NAMES.includes(name)) throw new Error(`kit: no surface "${name}" (${NAMES.join(' ')})`);
    for (const k of Object.keys(opts)) if (!OPTS.has(k)) throw new Error(`kit: ${name} has no option "${k}" (${[...OPTS].join(' ')})`);
    if (!table[name]) throw new Error(`kit: surfaces.json has no ${name}`); const { shadow, ...plain } = opts; return { tint: [1, 1, 1], scale: 1, vary: 0.06, metal: 0, ...LOOK[name], ...plain }; };
  // one material that wears several surfaces, for a shape made by green.js's joined(): its aSkin says which (w) and in what colour (xyz, a share of the skin's own).
  // skins: [{ name, opts }]. The light is worked out once, whatever the number of skins. The copy's shade goes by aTone, its number, and not by its place in the list
  const surfaces = (skins, { shadow = null, thin = null } = {}) => {
    for (const { name, opts = {} } of skins) for (const k of ['emissive', 'edge']) if (opts[k]) throw new Error(`kit: ${name} with "${k}" cannot share a material: give it one of its own (dress)`);
    const all = skins.map(({ name, opts = {} }) => ({ name, o: optsOf(name, opts) })), key = JSON.stringify(['several', all, thin]); if (!mats.has(shadow)) mats.set(shadow, new Map()); const have = mats.get(shadow); if (have.has(key)) return have.get(key);
    const m = new THREE.MeshBasicNodeMaterial({ side: all.some((s) => s.o.twoSided) ? THREE.DoubleSide : THREE.FrontSide }); m.name = `kit-${all.map((s) => s.name).join('-')}`; m.setupEnvironment = () => null;
    const skin = attribute('aSkin', 'vec4'), fns = all.map((s) => skinOf(s.name, s.o, { tone: () => toneOf().add(0.5).toUint(), tint: skin.xyz }));
    m.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld); let { alb, rough, N, ao, metal } = fns[0](); metal = float(metal);
      for (let i = 1; i < fns.length; i++) { const s = fns[i](), k = TSL.step(i - 0.5, skin.w); alb = mix(alb, s.alb, k); rough = mix(rough, s.rough, k); N = mix(N, s.N, k); metal = mix(metal, float(s.metal), k); }
      const c = light.lit({ P, N, alb, rough, ao, metal, shadow: shadow ? shadow.at(P, Ng) : float(1) }).add(shadow ? shadow.lampsOn(P, N, light.U).mul(alb) : vec3(0)); return light.fog(c, P); })();
    if (thin) m.positionNode = thinLeaves(thin === true ? FULL : thin);
    have.set(key, m); return m; };

  const surface = (name, opts = {}) => {
    if (!NAMES.includes(name)) throw new Error(`kit: no surface "${name}" (${NAMES.join(' ')})`);
    for (const k of Object.keys(opts)) if (!OPTS.has(k)) throw new Error(`kit: ${name} has no option "${k}" (${[...OPTS].join(' ')})`);
    const { shadow = null, ...plain } = opts, key = JSON.stringify([name, Object.entries(plain).sort()]);
    if (!mats.has(shadow)) mats.set(shadow, new Map()); const have = mats.get(shadow); if (have.has(key)) return have.get(key);
    const o = { tint: [1, 1, 1], scale: 1, vary: 0.06, metal: 0, ...LOOK[name], ...plain }, info = table[name]; if (!info) throw new Error(`kit: surfaces.json has no ${name}`);
    const skin = skinOf(name, o), m = new THREE.MeshBasicNodeMaterial({ side: o.twoSided ? THREE.DoubleSide : THREE.FrontSide }); m.name = `kit-${name}${o.far ? '-far' : ''}`; m.setupEnvironment = () => null;
    const nz = (p) => texture(noise(), p);

    m.colorNode = Fn(() => {
      const { alb, rough, N, ao, metal } = skin(), P = positionWorld, Ng = normalize(normalWorld);
      const c = light.lit({ P, N, alb, rough, ao, metal: float(metal), shadow: shadow ? shadow.at(P, Ng) : float(1) }).add(shadow ? shadow.lampsOn(P, N, light.U).mul(alb) : vec3(0));
      return light.fog(o.emissive ? c.add(vec3(...o.emissive)) : c, P);
    })();
    if (o.thin) m.positionNode = thinLeaves(o.thin === true ? FULL : o.thin);   // a plant's leaves, thinned with the distance: for a geometry from green.js's leafed() only
    if (o.copies === 'joined') { if (o.thin) throw new Error(`kit: ${name}: leaves that thin are drawn as a list, not joined`); m.positionNode = handedOver(); }
    if (o.edge) { // a patch of ground that runs out into the land: { x, z, r } solid to about 0.7 r, its rim broken up
      const { x, z, r } = o.edge; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
      m.opacityNode = Fn(() => { const q = positionWorld.xz.sub(vec2(x, z)), n = nz(q.div(37)).r.mul(0.6).add(nz(q.div(9)).g.mul(0.4)); return smoothstep(1, 0.62, length(q).div(r).add(n.sub(0.5).mul(0.7))); })(); }
    have.set(key, m); return m; };

  const ready = async () => { while (waits.length) await Promise.all(waits.splice(0)); };
  const dispose = () => { for (const h of mats.values()) for (const m of h.values()) m.dispose(); for (const { c, n } of pics.values()) { c.dispose(); n.dispose(); } mats.clear(); pics.clear(); };
  return { surface, surfaces, ready, arrived: () => came.splice(0), bytes: () => bytes, dispose };
}
