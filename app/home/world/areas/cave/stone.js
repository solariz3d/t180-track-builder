// app/home/world/areas/cave/stone.js: THE ROCK ITSELF, for the two places that live inside it (cave, cliffs). Its walls are the canyon's own (outside/landskin.js), so
// a wall runs from outside to inside without a change. A roof is looked at from below, which the land never is, so it has a scan of its own: big slabs with
// undercut ledges.
//
//   openStone({ ctx, kit, mouth, lean })   -> { rock(P, N) -> { alb, N, ao }, material({ L, ... }) -> a node material, dispose() }
//     lean      how far the land's face falls back for each metre up: which side of it a point is on decides whose light it takes
//     material  L: the room's light (rock.js roomLight). Outside the mouth it is the land's own light, so the lip has the colour of the wall it is part of.
//               floor: ground and not rock, so what lies flat is the land's own sand, inside as outside.
//               masks (vertex colour): r open sky, g freshly broken, b stained dark. sand: what lies on it and against its foot
import { fetchDds } from '../../kit/surface.js';
import { openPictures, makeSkin } from '../../outside/landskin.js';
const BASE = new URL('../../assets/rock/', import.meta.url);
// the land's skin: the one it draws itself with where it hands that on (ctx.light.rock), else one of our own for both places, let go with the last of them
const skins = new WeakMap();
async function skinOf(light, vec2) {
  if (light.rock) return { wall: light.rock, drop() {} };
  let e = skins.get(light); if (!e) { e = { n: 0, pics: openPictures() }; skins.set(light, e); e.pics.catch(() => skins.delete(light)); } e.n++;
  const pics = await e.pics, skin = makeSkin({ pics }); return { wall: (P, N) => skin(P, N, vec2(0, 0)), drop() { if (--e.n === 0) { skins.delete(light); pics.dispose(); } } };
}

export async function openStone({ ctx, kit, mouth, lean = 0.07 }) {
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, positionWorld, normalWorld, normalize, attribute, texture, mix, smoothstep, abs, dot, mx_noise_float } = TSL, own = [];
  const [{ wall, drop }, info, c0, n0] = await Promise.all([skinOf(ctx.light, vec2), fetch(new URL('surfaces.json', BASE)).then((r) => { if (!r.ok) throw new Error(`the rock: surfaces.json answered ${r.status}`); return r.json(); }), fetchDds(new URL('blocks_c.dds', BASE), true), fetchDds(new URL('blocks_n.dds', BASE), false)]);
  const picture = (d) => { const t = new THREE.CompressedTexture(d.mips, d.w, d.h, d.format); t.colorSpace = d.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = false; t.needsUpdate = true; own.push(t); return t; };
  const blocks = { ...info.blocks, c: picture(c0), n: picture(n0) };
  const a = (90 - mouth.place.heading) * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), out = (d) => vec3(d.x.mul(ca).add(d.z.mul(sa)), d.y, d.z.mul(ca).sub(d.x.mul(sa)));

  // the scan on a level plane, so many metres a repeat: its colour over its own mean (near 1), and how it leans, x along u, y along v
  const tap = (u, v, size, shift = 0) => { const q = vec2(u, v.negate()).div(size).add(vec2(shift * 0.37, shift * 0.71)), k = texture(blocks.n, q); return { c: texture(blocks.c, q).rgb.div(vec3(...blocks.mean)), x: k.a.mul(2).sub(1), y: k.g.mul(2).sub(1) }; };
  const ease = (c, k) => mix(vec3(1), c, k);
  // the roof: slabs, two sizes of the same scan, in two tones: where rock fell long ago it is dark, where it fell since it is clean
  const roof = (P, N) => { const q = mouth.local(P), a = tap(q.x, q.z, blocks.size, 1), b = tap(q.z, q.x.negate(), 37, 2), tone = mx_noise_float(q.mul(0.035)).mul(0.5).add(0.5);
    return { alb: mix(vec3(0.36, 0.142, 0.08), vec3(0.62, 0.31, 0.18), smoothstep(0.25, 0.75, tone)).mul(ease(b.c, 0.8)).mul(ease(a.c, 0.85)), N: normalize(N.add(out(vec3(a.x, 0, a.y).mul(1.1).add(vec3(b.y.negate(), 0, b.x).mul(0.9))))), ao: smoothstep(0.35, 1, dot(b.c, vec3(0.33))).mul(0.45).add(0.55) }; };
  const rock = (P, N, floor = false) => { const w = wall(P, N); if (floor) return w; const r = roof(P, N), k = smoothstep(0.62, 0.86, abs(N.y)); return { alb: mix(w.alb, r.alb, k).min(vec3(0.95)), N: normalize(mix(w.N, r.N, k)), ao: mix(w.ao, r.ao, k) }; };

  const material = ({ L, twoSided = false, floor = false, dust = 0.7, low = [1.5, 0.6], wear = 0.75 }) => {
    const m = new THREE.MeshBasicNodeMaterial({ side: twoSided ? THREE.DoubleSide : THREE.FrontSide }), K = kit.light; own.push(m); m.setupEnvironment = () => null; m.name = 'stone';
    m.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), q = mouth.local(P), r = rock(P, Ng, floor), some = mx_noise_float(P.mul(0.8)).mul(0.5).add(0.5);
      let alb = mix(r.alb, r.alb.mul(1.22).add(vec3(0.09, 0.05, 0.035)), k.g.mul(wear));   // where a slab came off lately: cleaner, paler
      alb = mix(alb, alb.mul(floor ? vec3(0.62, 0.56, 0.52) : vec3(0.36, 0.33, 0.31)), k.b.mul(some.mul(0.5).add(0.6)).min(1));
      if (!floor) { const lies = smoothstep(0.62, 0.92, r.N.y).mul(dust).max(smoothstep(float(low[0]).mul(some.add(0.4)), 0, q.y).mul(smoothstep(-0.5, 0.2, Ng.y)).mul(low[1])); alb = mix(alb, vec3(0.6, 0.345, 0.2), lies); }
      const lamps = L.lit(P, r.N).toVar(), inside = K.lit({ P, N: r.N, alb, rough: float(0.94), ao: k.r.mul(r.ao), metal: float(0), shadow: L.at(P, Ng) }).add(L.lampsOn(P, r.N, null, lamps).mul(alb).mul(r.ao)), open = ctx.light.lit(alb, r.N, P).mul(k.r.div(L.dim).min(1).mul(0.5).add(0.5).mul(r.ao)).add(lamps.mul(alb).mul(r.ao).mul(smoothstep(13, 5, q.z)));   // the room's lamps reach a little way out over the sill
      return K.fog(mix(open, inside, smoothstep(0.8, -4.5, q.z.add(q.y.mul(lean)))), P); })(); return m; };
  return { rock, material, dispose() { own.forEach((o) => o.dispose()); drop(); } };
}
