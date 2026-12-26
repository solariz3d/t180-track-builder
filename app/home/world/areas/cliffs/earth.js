// app/home/world/areas/cliffs/earth.js: WHAT THE NEW HOMES ARE BUILT OF. The walls are rammed earth: the sand they stand on, shovelled in damp between boards and beaten
// down a hand's breadth at a time, so no two layers are quite one colour and none is quite level; a clearer line where a day's work ended. What has to
// span or keep the rain off (roof slabs, parapets, stairs) is plain pale concrete. Both are lit as wear.js's matte is.
//
//   openEarth({ ctx, kit, mouth, M })  -> { earth, earthJoined, cast: node materials, ready, dispose() }      earthJoined: for walls joined in one piece (kit.join), each with its own layers still
//   parted(THREE, part, isEarth)       a shape from the file with its `concrete` in two: `earth` where isEarth([x, y, z] a triangle's middle) says so, `concrete` elsewhere
//   bump(TSL, P, N, h)                 a normal leaned by a height h in metres, from how it changes across the screen
import { grainOf } from '../../kit/surface.js';
import { askFor } from '../../again.js';
import { partOf, toneOf } from '../../kit/index.js';
const KIT = new URL('../../assets/kit/', import.meta.url), LAYER = 0.118, LIFT = 6;   // m; layers to a lift

export function parted(THREE, part, isEarth) {
  const prims = part.prims.flatMap((p) => { if (p.surface !== 'concrete') return [p]; const g = p.geometry, P = g.attributes.position, ix = g.index ? g.index.array : Array.from({ length: P.count }, (_, i) => i), sets = [[], []];
    for (let i = 0; i < ix.length; i += 3) { const m = ['getX', 'getY', 'getZ'].map((f) => (P[f](ix[i]) + P[f](ix[i + 1]) + P[f](ix[i + 2])) / 3); sets[isEarth(m) ? 0 : 1].push(ix[i], ix[i + 1], ix[i + 2]); }
    return sets.map((s, k) => { if (!s.length) return null; const at = new Map(), out = new THREE.BufferGeometry(), idx = s.map((v) => { if (!at.has(v)) at.set(v, at.size); return at.get(v); }), from = [...at.keys()];
      for (const [name, a] of Object.entries(g.attributes)) { const q = new Float32Array(from.length * a.itemSize), get = ['getX', 'getY', 'getZ', 'getW']; from.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) q[i * a.itemSize + c] = a[get[c]](v); }); out.setAttribute(name, new THREE.BufferAttribute(q, a.itemSize)); }
      out.setIndex(idx); return { geometry: out, surface: k ? 'concrete' : 'earth' }; }).filter(Boolean); });
  return partOf(part.name, prims);
}

export function bump(TSL, P, N, h) { const { dFdx, dFdy, cross, dot, sign, abs, normalize } = TSL, a = dFdx(P), b = dFdy(P), u = cross(b, N), v = cross(N, a), det = dot(a, u); return normalize(N.mul(abs(det)).sub(u.mul(dFdx(h)).add(v.mul(dFdy(h))).mul(sign(det)))); }

export async function openEarth({ ctx, kit, mouth, M }) {
  const { TSL } = ctx, { Fn, vec2, vec3, float, hash, instanceIndex, floor, fract, fwidth, attribute, positionWorld, positionGeometry, normalWorld, normalize, smoothstep, mix, dot, mx_noise_float } = TSL;
  const r = await askFor(new URL('surfaces.json', KIT)); if (!r.ok) throw new Error(`the homes: surfaces.json answered ${r.status}`);
  const G = grainOf({ base: KIT, table: await r.json(), name: 'gravel' }), lum = (c) => dot(c, vec3(1 / 3));

  const ram = (name, copy, height) => { const earth = M.basic({}); earth.name = name;
  earth.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), q = mouth.local(P).toVar(), who = hash(copy().add(5)).toVar(), y = height();
    const s = q.x.add(q.z);   // metres along a wall, whichever of the two ways it runs
    const slow = mx_noise_float(vec3(s.mul(0.31), y.mul(0.5), who.mul(40))).toVar(), quick = mx_noise_float(vec3(s.mul(1.9), y.mul(3.1), who.mul(23))).toVar();
    const t = y.div(LAYER).add(slow.mul(1.1)).add(quick.mul(0.34)).add(TSL.sin(y.mul(7.3).add(who.mul(9))).mul(0.8)).add(60).toVar(), i = floor(t), f = fract(t), seen = smoothstep(0.75, 0.2, fwidth(t)).toVar();   // layers too thin for a dot fade to their mean, or they crawl
    const tone = (n) => hash(n.add(floor(who.mul(900)))), v = mix(float(0.5), mix(tone(i), tone(i.add(1)), smoothstep(0.62, 1, f)), seen.mul(0.9).add(0.1)).add(slow.mul(0.3));
    let alb = mix(mix(vec3(0.41, 0.2, 0.122), vec3(0.545, 0.33, 0.212), smoothstep(0, 0.45, v)), vec3(0.7, 0.5, 0.36), smoothstep(0.5, 1, v));
    // the foot of a layer is what the rammer did not reach: loose, full of small stones and holes
    const loose = smoothstep(0.5, 0.05, f), px = fwidth(s).max(fwidth(y)), near = smoothstep(0.03, 0.006, px), grit = lum(G.at(vec2(s, y).mul(1.7))).sub(1).toVar();
    // a pit's edge is a centimetre: it is as soft as the point that shows it is wide, and its relief, which goes by the difference of two points side by side, is gone before the edge is that thin,
    // or it is a dark dash that leaps from point to point as the eye moves
    const soft = px.mul(12).min(0.2), sunk = smoothstep(0.006, 0.0015, px), pit = smoothstep(float(0.3).sub(soft), float(0.5).add(soft), mx_noise_float(vec3(s.mul(15), y.mul(24), who.mul(7))).add(loose.mul(0.16)).add(quick.mul(0.2))).mul(near).toVar();
    const seam = smoothstep(0.16, 0, f.min(float(1).sub(f))).mul(smoothstep(-0.25, 0.35, quick)).mul(seen), day = t.div(LIFT).add(who), e = fract(day), lift = smoothstep(0.045, 0.008, e.min(float(1).sub(e))).mul(slow.mul(0.9).add(0.75).clamp(0, 1)).mul(smoothstep(0.16, 0.03, fwidth(day))).toVar();
    alb = alb.mul(grit.mul(loose.mul(0.4).add(0.28)).add(1)).mul(float(1).sub(seam.mul(0.12))).mul(float(1).sub(lift.mul(0.42))).mul(float(1).sub(pit.mul(0.45)));
    alb = mix(alb, vec3(0.7, 0.475, 0.325), smoothstep(0.3, 0.8, k.g.add(quick.mul(0.35))).mul(0.55));   // corners the wind has rubbed
    alb = mix(alb, alb.mul(vec3(0.5, 0.45, 0.42)), k.b.mul(0.8));
    alb = alb.mul(mix(vec3(1), vec3(0.56, 0.5, 0.47), smoothstep(float(0.75).add(slow.mul(0.7)).add(quick.mul(0.15)), 0.1, q.y)));   // the ground's damp, as high as it climbs
    const h = lift.mul(-0.011).sub(seam.mul(0.004)).sub(pit.mul(sunk).mul(0.007)).add(grit.mul(0.0022).mul(near)).add(quick.mul(0.006));
    const N = bump(TSL, P, Ng, h); return kit.light.fog(M.shine({ P, N, alb, rough: float(0.95), ao: k.x }), P); })(); return earth; };
  const earth = ram('rammed-earth', () => instanceIndex, () => positionGeometry.y), earthJoined = ram('rammed-earth-joined', () => toneOf().add(0.5).toUint(), () => attribute('aOwnY', 'float'));

  const cast = M.basic({}); cast.name = 'plain-cast';
  cast.colorNode = Fn(() => { const P = positionWorld, Ng = normalize(normalWorld), k = attribute('color', 'vec4'), big = mx_noise_float(P.mul(0.7)), fine = mx_noise_float(P.mul(vec3(5.5, 5.5, 5.5))), px = fwidth(P.x).add(fwidth(P.y)).add(fwidth(P.z));
    const pin = smoothstep(0.5, 0.62, mx_noise_float(P.mul(31))).mul(smoothstep(0.03, 0.008, px)), run = smoothstep(0.05, 0.6, mx_noise_float(P.mul(vec3(2.6, 0.16, 2.6)))).mul(smoothstep(0.7, 0.3, Ng.y.abs()));
    let alb = vec3(0.45, 0.375, 0.3).mul(big.mul(0.09).add(fine.mul(0.05)).add(1)).mul(float(1).sub(run.mul(0.16))).mul(float(1).sub(pin.mul(0.4)));
    alb = mix(alb, vec3(0.54, 0.46, 0.375), smoothstep(0.35, 0.8, k.g.add(fine.mul(0.3))).mul(0.4)); alb = mix(alb, alb.mul(vec3(0.46, 0.42, 0.38)), k.b.mul(fine.mul(0.5).add(0.75)).min(1));
    alb = mix(alb, vec3(0.6, 0.36, 0.22), smoothstep(0.55, 0.95, Ng.y).mul(big.mul(0.35).add(0.5)));
    return kit.light.fog(M.shine({ P, N: bump(TSL, P, Ng, pin.mul(-0.004).add(fine.mul(0.0012))), alb, rough: float(0.86), ao: k.x }), P); })();
  return { earth, earthJoined, cast, ready: G.ready, pic: G.pic, dispose: () => G.dispose() };
}
