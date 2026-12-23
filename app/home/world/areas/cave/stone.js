// app/home/world/areas/cave/stone.js: THE ROCK ITSELF, for the two places that live inside it (cave, cliffs). Its walls are the canyon's own: where the land offers
// its rock (ctx.light.rock) that is called, and where it does not, the same scan is laid on here at the same sizes with the same beds. A roof is looked at from
// below, which the land never is, so it has a scan of its own: big slabs with undercut ledges.
//
//   openStone({ ctx, kit, mouth, lean })   -> { rock(P, N) -> { alb, N, ao }, material({ L, ... }) -> a node material, dispose() }
//     lean      how far the land's face falls back for each metre up: which side of it a point is on decides whose light it takes
//     material  L: the room's light (rock.js roomLight). Outside the mouth it is the land's own light, so the lip has the colour of the wall it is part of.
//               masks (vertex colour): r open sky, g freshly broken, b stained dark. sand: what lies on it and against its foot
import { fetchDds } from '../../kit/surface.js';
const AT = { cliff: new URL('../../assets/ground/', import.meta.url), blocks: new URL('../../assets/rock/', import.meta.url) };
let files = null;   // both places share the pictures' bytes; each makes its own textures from them
const read = () => (files = files || Promise.all(Object.entries(AT).map(async ([n, at]) => { const get = async (f) => { const r = await fetch(new URL(f, at)); if (!r.ok) throw new Error(`the rock: ${f} answered ${r.status}`); return r.json(); };
  const [t, c, k] = await Promise.all([get('surfaces.json'), fetchDds(new URL(`${n}_c.dds`, at), true), fetchDds(new URL(`${n}_n.dds`, at), false)]); return [n, { ...t[n], c, n: k }]; })).then(Object.fromEntries).catch((e) => { files = null; throw e; }));

export async function openStone({ ctx, kit, mouth, lean = 0.07 }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, positionWorld, normalWorld, normalize, cameraPosition, attribute, texture, mix, smoothstep, length, abs, sin, dot, mx_noise_float } = TSL, own = [], scans = await read();
  const picture = (d) => { const t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = d.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = false; t.needsUpdate = true; own.push(t); return t; };
  const pic = {}; for (const n in scans) pic[n] = { ...scans[n], c: picture(scans[n].c), n: picture(scans[n].n) };
  const a = (90 - mouth.place.heading) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), out = (d) => vec3(d.x.mul(ca).add(d.z.mul(sa)), d.y, d.z.mul(ca).sub(d.x.mul(sa)));

  // one scan on one plane, so many metres a repeat: its colour over its own mean (near 1), and how it leans, x along u, y along v
  const tap = (n, u, v, size, shift = 0) => { const p = pic[n], q = vec2(u, v.negate()).div(size).add(vec2(shift * 0.37, shift * 0.71)), c = texture(p.c, q), k = texture(p.n, q); return { c: c.rgb.div(vec3(...p.mean)), x: k.a.mul(2).sub(1), y: k.g.mul(2).sub(1) }; };
  const ease = (c, k) => mix(vec3(1), c, k);

  // the canyon's colours at a height: thick beds and thin ones, some pale, lost here and there, with dark runs down the faces
  const beds = (P, up) => {
    const wob = mx_noise_float(vec3(P.xz.mul(0.006), 2)).mul(5).add(mx_noise_float(vec3(P.xz.mul(0.03), 4)).mul(1.1)), y = P.y.sub(sin(P.x.div(1900).add(0.7)).mul(9)).sub(sin(P.z.div(1500).sub(0.4)).mul(7)).add(wob);
    const thick = mx_noise_float(vec3(0.5, y.mul(0.062), 0.5)), thin = mx_noise_float(vec3(7.5, y.mul(0.26), 0.5)), lost = mx_noise_float(vec3(P.x.mul(0.0052), y.mul(0.012), P.z.mul(0.0052)));
    let c = mix(vec3(0.42, 0.158, 0.085), vec3(0.60, 0.275, 0.155), smoothstep(-0.55, 0.55, thick.add(thin.mul(0.18)).add(lost.mul(0.35))));
    c = mix(c, vec3(0.70, 0.445, 0.30), smoothstep(0.22, 0.5, thin.mul(0.7).add(thick.mul(0.4))).mul(smoothstep(-0.05, 0.4, lost)).mul(0.5));
    const run = smoothstep(0.1, 0.6, mx_noise_float(vec3(P.x.mul(0.21), P.y.mul(0.012), P.z.mul(0.21)))).mul(smoothstep(0.75, 0.35, abs(up))); return c.mul(float(1).sub(run.mul(0.34))); };
  const own_wall = (P, N) => { const f = N.xz.abs(), kx = smoothstep(0.42, 0.58, f.x.div(f.x.add(f.y).max(1e-3))), d = length(P.sub(cameraPosition));
    const lay = (size, off) => { const X = tap('cliff', P.z, P.y, size, off), Z = tap('cliff', P.x, P.y, size, off + 0.5); return { c: mix(Z.c, X.c, kx), d: mix(vec3(Z.x, Z.y, 0), vec3(0, X.y, X.x), kx) }; }, a = lay(6.1, 0.4), b = lay(31, 1.6), k = smoothstep(130, 30, d);
    return { alb: beds(P, N.y).mul(ease(b.c, 0.85)).mul(ease(a.c, k.mul(0.7))), N: normalize(N.add(a.d.mul(k.mul(0.8))).add(b.d.mul(1.1))), ao: smoothstep(0.35, 1, dot(b.c, vec3(0.33))).mul(0.5).add(0.5) }; };
  const wall = ctx.light.rock || own_wall;
  // the roof: slabs, two sizes of the same scan, in two tones: where rock fell long ago it is dark, where it fell since it is clean
  const roof = (P, N) => { const q = mouth.local(P), a = tap('blocks', q.x, q.z, pic.blocks.size, 1), b = tap('blocks', q.z, q.x.negate(), 37, 2), tone = mx_noise_float(q.mul(0.035)).mul(0.5).add(0.5);
    return { alb: mix(vec3(0.36, 0.142, 0.08), vec3(0.62, 0.31, 0.18), smoothstep(0.25, 0.75, tone)).mul(ease(b.c, 0.8)).mul(ease(a.c, 0.85)), N: normalize(N.add(out(vec3(a.x, 0, a.y).mul(1.1).add(vec3(b.y.negate(), 0, b.x).mul(0.9))))), ao: smoothstep(0.35, 1, dot(b.c, vec3(0.33))).mul(0.45).add(0.55) }; };
  const rock = (P, N) => { const w = wall(P, N), r = roof(P, N), k = smoothstep(0.62, 0.86, abs(N.y)); return { alb: mix(w.alb, r.alb, k).min(vec3(0.95)), N: normalize(mix(w.N, r.N, k)), ao: mix(w.ao, r.ao, k) }; };

  const material = ({ L, twoSided = false, dust = 0.7, low = [1.5, 0.6], wear = 0.75 }) => {
    const m = new THREE.MeshBasicNodeMaterial({ side: twoSided ? THREE.DoubleSide : THREE.FrontSide }), K = kit.light; own.push(m); m.setupEnvironment = () => null; m.name = 'stone';
    m.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), q = mouth.local(P), r = rock(P, Ng), some = mx_noise_float(P.mul(0.8)).mul(0.5).add(0.5);
      let alb = mix(r.alb, r.alb.mul(1.22).add(vec3(0.09, 0.05, 0.035)), k.g.mul(wear));   // where a slab came off lately: cleaner, paler
      alb = mix(alb, alb.mul(vec3(0.36, 0.33, 0.31)), k.b.mul(some.mul(0.5).add(0.6)).min(1));
      const lies = smoothstep(0.62, 0.92, r.N.y).mul(dust).max(smoothstep(float(low[0]).mul(some.add(0.4)), 0, q.y).mul(smoothstep(-0.5, 0.2, Ng.y)).mul(low[1])); alb = mix(alb, vec3(0.6, 0.345, 0.2), lies);
      const inside = K.lit({ P, N: r.N, alb, rough: float(0.94), ao: k.r.mul(r.ao), metal: float(0), shadow: L.at(P, Ng) }).add(L.lampsOn(P, r.N).mul(alb).mul(r.ao)), open = ctx.light.lit(alb, r.N, P).mul(k.r.div(L.dim).min(1).mul(0.5).add(0.5).mul(r.ao));
      return K.fog(mix(open, inside, smoothstep(0.8, -4.5, q.z.add(q.y.mul(lean)))), P); })(); return m; };
  return { rock, material, dispose: () => own.forEach((o) => o.dispose()) };
}
