// app/home/world/kit/surface.js: THE SURFACES, one call each: a scanned material at true size in metres, its repeat broken up, with the wear a desert puts
// on it: dirt gathered low, streaks run down the walls, dust on the tops, edges worn. Read README.md here for the table of names and options.
//
//   NAMES      sandstone sand gravel clay concrete steel painted asphalt adobe timber
//   LOOK       each name's usual wear, in the same words as the options; an option given to surface() wins
//   makeSurfaces({ base, table, light }) -> { surface(name, opts), baked(sheet, { shadow }), ready(), arrived(), bytes(), dispose() }
//     surface   returns a node material at once; its pictures are fetched once and shared. The same name and options give the same material, so pieces
//               share a pipeline. baked: the material of a thing with pictures of its own (baked.js). ready() resolves when every picture asked for is on hand; arrived() gives those that came since it was last asked
//
// A geometry must carry uv in METRES (v up a wall), normals, and color (r open sky 0..1, g worn edge, b stain, a 1): index.js geo() adds what is missing.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { askFor } from '../again.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import '../ddstex.js';
import { thinLeaves, FULL } from './green.js';
import { toneOf, handedOver } from './pack.js';
import { coloured, footOf, anyNumber } from './baked.js';
import { ofWorn, wornBy, listed } from './worn.js';
import { leanAt } from '../outside/grounds.js';
const { Fn, If, float, vec2, vec3, vec4, texture, attribute, uv, positionWorld, positionGeometry, normalWorld, normalize, cross, dot, sign, smoothstep, mix, dFdx, dFdy, inverseSqrt, sqrt, max, length, hash, instanceIndex, mx_noise_float } = TSL;

// a scan's bumps (nx, ny) on a face, in the frame its picture has there, from how its uv U runs across the screen
const leaning = (P, Ng, U, nx, ny) => { const z = sqrt(float(1).sub(nx.mul(nx).add(ny.mul(ny)).min(0.98))), p1 = dFdx(P), p2 = dFdy(P), u1 = dFdx(U), u2 = dFdy(U), s = sign(dot(cross(p1, p2), Ng)), q2 = cross(p2, Ng), q1 = cross(Ng, p1);
  const T = q2.mul(u1.x).add(q1.mul(u2.x)).mul(s), B = q2.mul(u1.y).add(q1.mul(u2.y)).mul(s), k = inverseSqrt(max(dot(T, T), dot(B, B)).max(1e-20)); return normalize(T.mul(k).mul(nx).add(B.mul(k).mul(ny)).add(Ng.mul(z))); };

// GRAVEL HAS NO WAY OF ITS OWN and lies in whole yards under the eye: its second layer is turned, and its grain goes where a repeat is only some dots wide, or its squares show: by the ground a dot covers, not by its longer side, or from a car the grain would end at a line across the road. (The same as
// hub/scans.js loose(), which takes it from here.) back: the turned layer's picture of slopes, x in a and y in g, in the first one's frame
export const turned = (a) => vec2(a.x.mul(0.79).add(a.y.mul(0.613)), a.y.mul(0.79).sub(a.x.mul(0.613))).mul(0.71).add(vec2(0.417, 0.183)), seen = (a) => smoothstep(0.042, 0.011, sqrt(length(dFdx(a)).mul(length(dFdy(a)))));
const back = (n) => { const x = n.a.sub(0.5), y = n.g.sub(0.5); return vec4(n.r, y.mul(0.79).sub(x.mul(0.613)).add(0.5), n.b, x.mul(0.79).add(y.mul(0.613)).add(0.5)); };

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
const OPTS = new Set(['colour', 'tint', 'rough', 'metal', 'low', 'dust', 'streak', 'wear', 'wearCol', 'rust', 'relief', 'stain', 'scale', 'far', 'shadow', 'base', 'twoSided', 'vary', 'emissive', 'edge', 'thin', 'copies', 'local']);   // local: 0 to 1, how much of its place's own colour the stuff has (outside/grounds.js): earth and gravel dug there
// copies: how the thing that wears it is repeated (pack.js): 'list', its tone from the list; 'joined', its height in its own shape and where it gives way to the near one as well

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
  const r = await askFor(url); if (!r.ok) throw new Error(`kit: ${url} answered ${r.status}`);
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

// THE NUMBERS OF EVERY MATERIAL IN ONE LIST ON THE CARD, a row each, and the material knows its row. A number written into the shader's text makes another shader of it, built on its
// own while the places come in (0.15 s each, hundreds of them); read from a row, one shader does for every colour, height and wear. The list is sent when a row is new and not with
// every frame, and a draw hands over its row and nothing more. When one list is full another is begun: the text does not say which. The row stands with the material (worn.js), not in its graph,
// so all that say the same share one graph; a material of several skins has a row for each
//   0 k: what the scan's colour is times (rgb), the scan's size m   1 the scan's mean colour, its mean roughness   2 vary, wear, streak, rust   3 wearCol, relief
//   4 low's height and share, dust, base   5 stain (1 rust, 0 water), its strength, rough, metal   6 emissive
const ROW = 7, ROWS = 1024;
function numbers() {
  const lists = [], asks = []; let used = ROWS;
  const ask = (n) => (asks[n] ||= ofWorn(0, 'uint', (w) => w.rows && w.rows[n]));
  const row = (rows) => { if (used === ROWS) { const a = new THREE.StorageBufferAttribute(new Float32Array(ROWS * ROW * 4), 4); lists.push({ a, of: TSL.storage(a, 'vec4', ROWS * ROW).toReadOnly() }); used = 0; }
    const { a, of } = lists.at(-1), at = used++ * ROW, all = rows.flat(); if (all.length !== ROW * 4 || !all.every(Number.isFinite)) throw new Error(`kit: a surface's numbers are not whole: ${JSON.stringify(rows)}`);
    a.array.set(all, at * 4); a.addUpdateRange(at * 4, ROW * 4); a.needsUpdate = true; return { at, list: lists.length - 1, read: (n) => (i) => of.element(ask(n).add(i)) }; };
  return { row, dispose: () => lists.forEach((l) => l.a.dispose()) };
}

// shadows: worn.js openShadowRows's, where the kit has one: then the places' shadows are read by one graph too
export function makeSurfaces({ base, table, light, shadows = null }) {
  const pics = new Map(), mats = new Map(), waits = [], came = [], rows = numbers(), graphs = new Map(); let bytes = 0;
  // a graph made once for all that ask for the same: what: all that its text depends on. A place whose shadow is in no list has graphs of its own
  const shared = (what, shadow, make) => { const of = shadow && !listed(shadow) ? shadow : null, key = JSON.stringify([what, !!shadow]); if (!graphs.has(of)) graphs.set(of, new Map()); const have = graphs.get(of); if (!have.has(key)) have.set(key, make(shadow && !of ? shadows.reader() : shadow)); return have.get(key); };
  // a place may add its lamps after it asked for its shadow: they are read again as each surface is made
  const wearing = (m, rowsOf, shadow) => { if (listed(shadow)) shadow.tell(); return wornBy(m, { rows: rowsOf, ...(listed(shadow) ? { shadow, shadowRow: shadow.row } : {}) }); };
  const pic = (name) => {
    if (pics.has(name)) return pics.get(name);
    const c = pending(true, new Uint8Array(16), BC.bc7), n = pending(false, new Uint8Array(16), BC.bc3), e = { c, n }; pics.set(name, e);
    const put = (t, d) => { t.mipmaps = d.mips; t.image = { width: d.w, height: d.h }; t.format = d.format; for (const m of d.mips) bytes += m.data.length; t.dispose(); t.needsUpdate = true; came.push(t); };
    waits.push(Promise.all([fetchDds(new URL(`${name}_c.dds`, base), true), fetchDds(new URL(`${name}_n.dds`, base), false)]).then(([a, b]) => { put(c, a); put(n, b); }));
    return e; };

  // (masks held to 0 to 1: on a face thinner than a pixel the card reads them past its edge, and what differs across it ran on to white and to black)
  // what a face is made of, before any light: { alb, rough, N, ao, metal }. tone(): the number of the copy its shade is drawn by. tint: a colour the shape carries
  // each wear stands behind its own share in the row: where that is nought nothing of it is read
  const skinOf = (name, o, n = 0, { tone = o.copies ? () => toneOf().add(0.5).toUint() : () => instanceIndex, tint = null } = {}) => { const info = table[name], nz = (p) => texture(noise(), p), t = o.far ? null : pic(name), bare = o.edge && name === 'sand', loose = name === 'gravel';
    const row = rows.row([[...o.tint.map((v, i) => (bare ? v : v * o.colour[i]) / info.mean[i]), info.size * o.scale], [...info.mean, info.rough], [o.vary, o.wear || 0, o.streak || 0, o.rust || 0], [...(o.wearCol || [0.6, 0.5, 0.42]), o.relief],
      [...(o.low || [0, 0]), o.dust || 0, o.base || 0], [o.stain === 'rust' ? 1 : 0, o.stainK || 0.85, o.rough || 0, o.metal], [...(o.emissive || [0, 0, 0]), 0]]);
    const read = row.read(n); return { row, skin: () => { const [r0, r1, r2, r3, r4, r5] = [0, 1, 2, 3, 4, 5].map((i) => read(i).toVar());
      const P = positionWorld, Ng = normalize(normalWorld).toVar(), U = uv(), masks = attribute('color', 'vec4').clamp(0, 1).toVar(), y = (o.copies === 'joined' ? attribute('aOwnY', 'float') : positionGeometry.y).sub(r4.w).toVar(), size = r0.w;
      const big = nz(U.div(23)).toVar(), mid = (loose ? mix(nz(U.div(5.3).add(0.37)), nz(turned(U).div(8.3)), smoothstep(0.42, 0.58, big.a)) : nz(U.div(5.3).add(0.37))).toVar(), fine = (loose ? mix(nz(turned(U).div(9)).b, nz(U.div(1.1)).b, seen(U.div(1.1))) : nz(U.div(1.1)).b).toVar(), alb = r1.xyz.toVar(), rough = r1.w.toVar(), N = Ng.toVar();
      if (!o.far) {
        // two layers of the same scan, the second shifted, mixed in patches: no patch repeats where its neighbour does
        const a = vec2(U.x, U.y.negate()).div(size), b = loose ? turned(a) : a.add(vec2(0.417, 0.183)), w = smoothstep(0.42, 0.58, nz(U.div(size.mul(3.1))).a);
        const ca = texture(t.c, a), cb = texture(t.c, b), na = texture(t.n, a), nb = texture(t.n, b), c = mix(ca, cb, w).toVar(), n4 = mix(na, loose ? back(nb) : nb, w).toVar();
        if (loose) { const k = seen(a).toVar(); c.assign(mix(vec4(r1), c, k)); n4.assign(mix(vec4(0.5), n4, k)); }
        alb.assign(c.rgb); rough.assign(c.a);
        N.assign(leaning(P, Ng, U, n4.a.mul(2).sub(1).mul(r3.w), n4.g.mul(2).sub(1).mul(r3.w)));
      }
      // a sand apron takes the bare land's own drifting colour (outside/desert.js), so its rim does not show (0.86: the scan also mirrors a little sky, which the bare land does not)
      if (bare) { const L = mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5)).mul(leanAt(P)); alb.assign(alb.mul(r0.xyz).mul(L).mul(0.86)); } else
      alb.assign(alb.mul(r0.xyz).mul(big.r.sub(0.5).mul(0.26).add(1)).mul(mid.g.sub(0.5).mul(0.14).add(1)));
      if (o.local) alb.mulAssign(mix(vec3(1), leanAt(P), o.local));
      if (tint) alb.mulAssign(tint);
      alb.mulAssign(hash(tone().add(17)).sub(0.5).mul(r2.x.mul(2)).add(1));
      If(r2.y.greaterThan(0), () => { const e = smoothstep(0.35, 0.75, masks.g.add(fine.sub(0.5).mul(0.7))).mul(r2.y); alb.assign(mix(alb, r3.xyz, e)); });
      If(r2.z.greaterThan(0), () => { // long thin runs, some reaching far, some not
        const wall = smoothstep(0.75, 0.35, Ng.y.abs()), run = nz(vec2(U.x.mul(0.31), U.y.mul(0.018))).g.mul(nz(vec2(U.x.mul(0.9), U.y.mul(0.03)).add(0.6)).b), s = smoothstep(0.24, 0.52, run).mul(wall).mul(big.a.mul(0.8).add(0.4));
        alb.mulAssign(float(1).sub(s.mul(r2.z).mul(0.6))); });
      If(r2.w.greaterThan(0), () => { const at = nz(U.div(1.9).add(0.21)).g.mul(0.6).add(nz(U.div(0.47)).b.mul(0.4)).add(masks.g.mul(0.16)).add(masks.b.mul(0.3)), r = smoothstep(r2.w.mul(-0.32).add(0.70), r2.w.mul(-0.32).add(0.76), at).toVar();
        alb.assign(mix(alb, vec3(...RUST).mul(fine.mul(1.1).add(0.55)), r.mul(0.9))); rough.assign(mix(rough, float(0.92), r)); });
      const stain = masks.b.mul(nz(vec2(U.x.mul(1.3), U.y.mul(0.05))).b.mul(1.3).add(0.15)).min(1).mul(r5.y); alb.assign(mix(alb, mix(alb.mul(vec3(...WET)), vec3(...RUST), r5.x), stain));   // (not behind a branch: it would be one that differs from pixel to pixel, where a picture cannot be read)
      If(r4.y.greaterThan(0), () => { const d = smoothstep(r4.x.mul(mid.r.mul(1.3).add(0.35)), float(0), y).mul(r4.y).toVar(); alb.assign(mix(alb, vec3(...DUST).mul(0.8), d)); rough.assign(mix(rough, float(0.95), d)); });
      If(r4.z.greaterThan(0), () => { const d = smoothstep(0.55, 0.95, Ng.y).mul(smoothstep(0.15, 0.75, mid.g.add(fine.mul(0.35)))).mul(r4.z).toVar(); alb.assign(mix(alb, vec3(...DUST), d)); rough.assign(mix(rough, float(0.95), d)); });
      return { alb, rough: rough.add(r5.z).clamp(0.06, 1), N, ao: masks.r, metal: r5.w, glows: read(6).xyz }; } }; };
  const optsOf = (name, opts) => { if (!NAMES.includes(name)) throw new Error(`kit: no surface "${name}" (${NAMES.join(' ')})`);
    for (const k of Object.keys(opts)) if (!OPTS.has(k)) throw new Error(`kit: ${name} has no option "${k}" (${[...OPTS].join(' ')})`);
    if (!table[name]) throw new Error(`kit: surfaces.json has no ${name}`); const { shadow, ...plain } = opts; return { tint: [1, 1, 1], scale: 1, vary: 0.06, metal: 0, ...LOOK[name], ...plain }; };
  // one material that wears several surfaces, for a shape made by green.js's joined(): its aSkin says which (w) and in what colour (xyz, a share of the skin's own).
  // skins: [{ name, opts }]. The light is worked out once, whatever the number of skins. The copy's shade goes by aTone, its number, and not by its place in the list
  const surfaces = (skins, { shadow = null, thin = null } = {}) => {
    for (const { name, opts = {} } of skins) for (const k of ['emissive', 'edge']) if (opts[k]) throw new Error(`kit: ${name} with "${k}" cannot share a material: give it one of its own (dress)`);
    const all = skins.map(({ name, opts = {} }) => ({ name, o: optsOf(name, opts) })), key = JSON.stringify(['several', all, thin]); if (!mats.has(shadow)) mats.set(shadow, new Map()); const have = mats.get(shadow); if (have.has(key)) return have.get(key);
    const m = new THREE.MeshBasicNodeMaterial({ side: all.some((s) => s.o.twoSided) ? THREE.DoubleSide : THREE.FrontSide }); m.name = `kit-${all.map((s) => s.name).join('-')}`; m.setupEnvironment = () => null;
    const skin = attribute('aSkin', 'vec4'), worn = all.map((s, i) => skinOf(s.name, s.o, i, { tone: () => toneOf().add(0.5).toUint(), tint: skin.xyz }));
    const what = ['several', all.map(({ name, o }, i) => [name, !!o.far, o.copies || '', o.local || 0, worn[i].row.list])], fns = worn.map((q) => q.skin); wearing(m, worn.map((q) => q.row.at), shadow);
    m.colorNode = shared(what, shadow, (S) => Fn(() => { const P = positionWorld, Ng = normalize(normalWorld); let { alb, rough, N, ao, metal } = fns[0]();
      for (let i = 1; i < fns.length; i++) { const s = fns[i](), k = TSL.step(i - 0.5, skin.w); alb = mix(alb, s.alb, k); rough = mix(rough, s.rough, k); N = mix(N, s.N, k); metal = mix(metal, s.metal, k); }
      const c = light.lit({ P, N, alb, rough, ao, metal, shadow: S ? S.at(P, Ng) : float(1) }).add(S ? S.lampsOn(P, N, light.U).mul(alb) : vec3(0)); return light.fog(c, P); })());
    if (thin) m.positionNode = shared(['thin', thin], null, () => thinLeaves(thin === true ? FULL : thin));
    have.set(key, m); return m; };

  const surface = (name, opts = {}) => {
    if (!NAMES.includes(name)) throw new Error(`kit: no surface "${name}" (${NAMES.join(' ')})`);
    for (const k of Object.keys(opts)) if (!OPTS.has(k)) throw new Error(`kit: ${name} has no option "${k}" (${[...OPTS].join(' ')})`);
    const { shadow = null, ...plain } = opts, key = JSON.stringify([name, Object.entries(plain).sort()]);
    if (!mats.has(shadow)) mats.set(shadow, new Map()); const have = mats.get(shadow); if (have.has(key)) return have.get(key);
    const o = { tint: [1, 1, 1], scale: 1, vary: 0.06, metal: 0, ...LOOK[name], ...plain }, info = table[name]; if (!info) throw new Error(`kit: surfaces.json has no ${name}`);
    const { row, skin } = skinOf(name, o), m = new THREE.MeshBasicNodeMaterial({ side: o.twoSided ? THREE.DoubleSide : THREE.FrontSide }); m.name = `kit-${name}${o.far ? '-far' : ''}`; m.setupEnvironment = () => null;
    const nz = (p) => texture(noise(), p);

    wearing(m, [row.at], shadow); m.colorNode = shared([name, !!o.far, o.copies || '', !!o.edge, o.local || 0, row.list], shadow, (S) => Fn(() => {
      const { alb, rough, N, ao, metal, glows } = skin(), P = positionWorld, Ng = normalize(normalWorld);
      const c = light.lit({ P, N, alb, rough, ao, metal, shadow: S ? S.at(P, Ng) : float(1) }).add(S ? S.lampsOn(P, N, light.U).mul(alb) : o.edge && light.yard ? light.yard.on(P, N).mul(alb) : vec3(0));
      return light.fog(c.add(glows), P);
    })());
    if (o.thin) m.positionNode = shared(['thin', o.thin], null, () => thinLeaves(o.thin === true ? FULL : o.thin));   // a plant's leaves, thinned with the distance: for a geometry from green.js's leafed() only
    if (o.copies === 'joined') { if (o.thin) throw new Error(`kit: ${name}: leaves that thin are drawn as a list, not joined`); m.positionNode = shared(['joined'], null, handedOver); }
    if (o.edge) { // a patch of ground that runs out into the land: { x, z, r } solid to about 0.7 r, its rim broken up
      m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
      const at = TSL.uniform(new THREE.Vector3(o.edge.x, o.edge.z, o.edge.r)); m.opacityNode = Fn(() => { const q = positionWorld.xz.sub(at.xy), n = nz(q.div(37)).r.mul(0.6).add(nz(q.div(9)).g.mul(0.4)); return smoothstep(1, 0.62, length(q).div(at.z).add(n.sub(0.5).mul(0.7))); })(); }
    have.set(key, m); return m; };

  // a thing with pictures of its own: what the pictures say, in the copy's paint, and the place's own sand on what looks up and at its foot
  const baked = (sheet, { shadow = null } = {}) => { if (!/^[a-z0-9_]+\/[a-z0-9_]+$/.test(sheet)) throw new Error(`kit: "${sheet}" is not a sheet under assets/ (<folder>/<name>)`);
    const key = JSON.stringify(['baked', sheet]); if (!mats.has(shadow)) mats.set(shadow, new Map()); const have = mats.get(shadow); if (have.has(key)) return have.get(key);
    const t = pic(`../${sheet}`), m = anyNumber(new THREE.MeshBasicNodeMaterial()); m.name = `kit-baked-${sheet.split('/')[1]}`; m.setupEnvironment = () => null; wearing(m, [], shadow);
    m.colorNode = shared(['baked', sheet], shadow, (S) => Fn(() => { const P = positionWorld, Ng = normalize(normalWorld).toVar(), U = uv(), q = vec2(U.x, U.y.negate()), c = texture(t.c, q).toVar(), n = texture(t.n, q).toVar(), N = leaning(P, Ng, U, n.a.mul(2).sub(1), n.g.mul(2).sub(1)).toVar();
      const sand = vec3(...DUST).mul(0.85).mul(leanAt(P)).toVar(), patch = texture(noise(), P.xz.div(1.1)).b.toVar(), top = smoothstep(0.65, 1, Ng.y).mul(patch.mul(0.3).add(0.12)), low = smoothstep(patch.mul(0.17).add(0.03), float(0), P.y.sub(footOf())).mul(0.6), dust = max(top, low).toVar();
      const alb = mix(coloured(c.rgb, n.r), sand, dust), rough = mix(c.a, float(0.95), dust).clamp(0.06, 1);
      return light.fog(light.lit({ P, N, alb, rough, metal: n.b.mul(dust.oneMinus()), shadow: S ? S.at(P, Ng) : float(1) }).add(S ? S.lampsOn(P, N, light.U).mul(alb) : vec3(0)), P); })());
    have.set(key, m); return m; };

  const ready = async () => { while (waits.length) await Promise.all(waits.splice(0)); };
  const dispose = () => { rows.dispose(); for (const h of mats.values()) for (const m of h.values()) m.dispose(); for (const { c, n } of pics.values()) { c.dispose(); n.dispose(); } mats.clear(); pics.clear(); graphs.clear(); };
  return { surface, surfaces, baked, ready, arrived: () => came.splice(0), bytes: () => bytes, dispose };
}
