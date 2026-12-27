// app/home/world/areas/solartower/ground.js: THE GROUND OF THE SOLAR TOWER: the graded floor under the mirrors with the ways worn round and through it, and the
// power block's own floor: concrete at the tower's foot, gravel round it, the tar inside the yard (from there to the gate it is a road of the map, outside/network.js). Between the mirrors: what washing them, digging for them and driving
// past them has done to the sand, in one sheet over the bare land.
//
//   await makeGround({ ctx, kit, shadow, places, land, rest }) -> { group, tick(eyeOwn, away), dispose }      rest(): awaited in its long loops.      places: layout.js mirrors(); land(x, z): the land's height, own frame. What lies here ends where the land leaves the level
import { geo } from '../../kit/place.js';
import { openRoads } from '../../hub/roads_surface.js';
import { SPOKES, RINGS, R_BLOCK, FENCE, firm, reachSteps } from './layout.js';

export async function makeGround({ ctx, kit, shadow, places, land, rest = async () => {} }) {
  const { THREE, TSL, light } = ctx, { Fn, float, vec2, vec3, attribute, positionWorld, positionLocal, modelWorldMatrix, vec4, ivec2, varying, textureLoad, cameraPosition, smoothstep, mix, select, If, abs, atan, floor: down, fract, sin, fwidth, hash, dot, length, mx_noise_float } = TSL;
  const group = new THREE.Group(), own = [], keep = (x) => { own.push(x); return x; }; group.name = 'solartower-ground';

  // ---- the ways: strips laid on the graded floor in the surface every road of the canyon has (hub/roads_surface.js), lifted a little with distance so they never
  // flicker. The sand shows through where it lies on them. aWay: metres from the middle, metres along, half width ----
  const roads = keep(openRoads()), way = (() => { const way = keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false })); way.name = 'solartower-way'; way.setupEnvironment = () => null;
    way.positionNode = Fn(() => { const w = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz; return positionLocal.add(vec3(0, length(w.sub(cameraPosition)).mul(0.0009).add(0.03), 0)); })();
    way.colorNode = Fn(() => { const P = positionWorld, w = attribute('aWay', 'vec3'), k = roads.look({ P, N: vec3(0, 1, 0), v: w.x, s: w.y, half: w.z, paved: false }); return vec4(light.fog((light.onLand || light.lit)(k.alb, k.N, P), P), k.alpha); })(); return way; })();
  // all the strips are one draw. ix: every step of them; long: the same points in longer steps, `every` at a time, for afar
  const pos = [], at = [], ix = [], long = [], quads = (to, o, q) => { for (let k = 0; k < 2; k++) to.push(o + k, o + k + 1, q + k, o + k + 1, q + k + 1, q + k); };
  const stepped = async (it) => { for (;;) { const r = it.next(); if (r.done) return r.value; await rest(); } };
  const strip = async (pts, half, closed = false, every = 3) => { const row = [], on = []; for (const [i, [x, z]] of pts.entries()) { if (i % 16 === 15) await rest(); on.push(i > 0 && [0, 0.5, 1].every((t) => firm(land, x + (pts[i - 1][0] - x) * t, z + (pts[i - 1][1] - z) * t, half))); } let s = 0; pts.forEach(([x, z], i) => { const a = pts[closed ? (i - 1 + pts.length) % pts.length : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % pts.length : Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      if (i) s += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]); if (!on[i] && !on[i + 1]) return; for (const c of [-1, 0, 1]) { pos.push(x - tz * c * half, 0, z + tx * c * half); at.push(c * half, s, half); } row[i] = pos.length / 3 - 3; if (on[i]) quads(ix, row[i] - 3, row[i]); });
    for (let i = 1; i < pts.length; i++) { if (!on[i]) continue; const a = i - 1; while (i - a < every && on[i + 1]) i++; quads(long, row[a], row[i]); }
  };
  const circle = (r, n = Math.ceil(r * 0.5)) => Array.from({ length: n + 1 }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);
  for (const q of RINGS) await strip(circle(q.r), q.half); 
  for (const s of SPOKES) if (!s.paved) await strip(Array.from({ length: 80 }, (_, i) => { const r = R_BLOCK + (RINGS[2].r - R_BLOCK) * i / 79; return [r * Math.cos(s.a), r * Math.sin(s.a)]; }), s.half * 0.75, false, Infinity);
  await strip(circle(FENCE + 5), 4); await rest();
  const ways = []; { const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); const f = keep(new THREE.BufferGeometry()); for (const k in g.attributes) f.setAttribute(k, g.attributes[k]); f.setIndex(long); ways.push(new THREE.Mesh(g, way), new THREE.Mesh(f, way)); group.add(...ways); }

  // ---- THE WORKED GROUND: one sheet that MULTIPLIES the land under it, so the sand keeps its own grain and colour. For each spot it looks up the ring of posts it is
  // nearest to and the post in that ring; everything is drawn from there: the wash truck's ruts midway between two rings, the damp and the crust under the
  // glass, the runs from it, the dug-in foot, the cable's trench along the ring with a branch to each post, and small stones ----
  const by = new Map(); for (const [x, z] of places) { const k = Math.hypot(x, z).toFixed(1); if (!by.has(k)) by.set(k, []); by.get(k).push([x, z]); }
  const TURN = 2 * Math.PI, rings = [...by.values()].map((list) => { const r = Math.hypot(...list[0]), as = list.map(([x, z]) => (Math.atan2(z, x) + TURN) % TURN).sort((a, b) => a - b); let least = Infinity; for (let i = 1; i < as.length; i++) least = Math.min(least, as[i] - as[i - 1]);
    const n = Math.round(TURN / least), t = as[0] * n / TURN, off = Math.abs(t - Math.round(t)) < 0.25 ? 0 : 0.5; return { r, n, off, at: as.map((a) => Math.round(a * n / TURN - off) % n) }; }).sort((a, b) => a.r - b.r);
  const FAR = 1460, WIDE = 640, line = new Float32Array(FAR * 3 * 4), there = new Uint8Array(WIDE * rings.length * 4), lane = (k) => (k < 0 ? rings[0].r - 9 : k >= rings.length - 1 ? rings[rings.length - 1].r + 15 : (rings[k].r + rings[k + 1].r) / 2);
  rings.forEach((q, k) => { for (const i of q.at) there[(k * WIDE + i) * 4] = 255; });
  for (let j = 0, k = 0; j < FAR; j++) { while (k < rings.length - 1 && lane(k) <= j) k++; const a = rings[k], k1 = Math.min(k + 1, rings.length - 1), b = rings[k1]; line.set([a.r, a.n, a.off, k], j * 4); line.set([b.r, b.n, b.off, k1], (FAR + j) * 4); line.set([lane(k), lane(k - 1), lane(k1), 0], (2 * FAR + j) * 4); }
  const table = keep(new THREE.DataTexture(line, FAR, 3, THREE.RGBAFormat, THREE.FloatType)), stand = keep(new THREE.DataTexture(there, WIDE, rings.length, THREE.RGBAFormat, THREE.UnsignedByteType)); table.needsUpdate = stand.needsUpdate = true;
  const wm = keep(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); wm.name = 'solartower-worked'; wm.setupEnvironment = () => null;
  const toOwn = varying(modelWorldMatrix.transpose().mul(vec4(light.U.toSun, 0)).xyz);
  wm.positionNode = Fn(() => { const w = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz; return positionLocal.add(vec3(0, length(w.sub(cameraPosition)).mul(0.0008).add(0.015), 0)); })();
  wm.colorNode = Fn(() => { const P = positionWorld, p = positionLocal.xz, r = length(p), a = atan(p.y, p.x), px = length(fwidth(p)).max(0.001), eye = length(P.sub(cameraPosition)), j = down(r).clamp(0, FAR - 1).toInt();
    const mids = textureLoad(table, ivec2(j, 2)), next = r.greaterThan(mids.x), row = select(next, textureLoad(table, ivec2(j, 1)), textureLoad(table, ivec2(j, 0))), lo = select(next, mids.x, mids.y), hi = select(next, mids.z, mids.x);
    const u = a.div(TURN).mul(row.y).sub(row.z), i = down(u.add(0.5)), dt = u.sub(i).div(row.y).mul(TURN).mul(r), dr = r.sub(row.x), post = i.add(row.y).mod(row.y), has = textureLoad(stand, ivec2(post.toInt(), row.w.toInt())).x, id = post.add(row.w.mul(641)), h = hash(id), h2 = hash(id.add(77777));
    // a line's share of the pixel: a thin one far off goes pale and never flickers
    const mark = (d, half) => smoothstep(px.add(half), float(half).sub(px).max(0), abs(d)).mul(float(half).div(px.mul(0.5).add(half)));
    const near = smoothstep(150, 30, eye), close = smoothstep(34, 9, eye), nz = (q, s) => mx_noise_float(vec3(q, s)), broad = nz(p.mul(0.09), 2), mid = float(0).toVar(), fine = float(0).toVar();
    If(eye.lessThan(150), () => { mid.assign(nz(p.mul(0.75), 5).mul(near)); fine.assign(nz(p.mul(4.3), 8).mul(near)); });   // the fine work is only done where it can be seen
    // the ruts, two passes that do not quite agree, with the sand they pushed up beside them and the tread still sharp where the eye is close
    const isLo = r.sub(lo).lessThan(hi.sub(r)), mid0 = select(isLo, lo, hi), s = r.sub(mid0), free = smoothstep(9, 12, abs(r.sub(RINGS[1].r))), w1 = nz(p.mul(0.021), 11).mul(1.1), w2 = nz(p.mul(0.017), 17).mul(2.2);
    const c1 = abs(s.add(w1)).sub(1.02).add(fine.mul(0.05)), c2 = abs(s.add(w2)).sub(1.02).add(fine.mul(0.06)), rut = mark(c1, 0.21).max(mark(c2, 0.19).mul(0.55)).mul(free).mul(broad.mul(0.5).add(0.85)), bank = mark(abs(c1).sub(0.34), 0.08).mul(free);
    const tread = sin(a.mul(mid0).add(abs(c1).mul(1.6)).mul(TURN / 0.16)).mul(0.5).add(0.5).mul(mark(c1, 0.15)).mul(smoothstep(26, 7, eye)).mul(free);
    let f = vec3(1).mul(float(1).sub(mark(s, 1.9).mul(0.12).mul(free))); f = f.mul(mix(vec3(1), vec3(0.62, 0.575, 0.545), rut)).mul(bank.mul(0.17).add(1)).mul(float(1).sub(tread.mul(0.16)));
    // the wash water: it falls off the glass's low edge, on the tower's side of the post. Dark where it is still damp, a pale crust round that where it has dried
    const e = length(vec2(dt.div(h2.mul(1.2).add(4.9)), dr.add(1.3).div(h.mul(1.1).add(2.0)))).add(broad.mul(0.25)).add(mid.mul(0.42)).add(fine.mul(0.10)), damp = smoothstep(0.98, 0.52, e).mul(h.mul(0.6).add(0.4)).mul(has), crust = smoothstep(0.82, 1.02, e).mul(smoothstep(1.36, 1.08, e)).mul(h2.mul(0.7).add(0.3)).mul(has);
    const runs = smoothstep(0.12, 0.5, nz(vec2(dt.mul(1.25).add(mid), dr.mul(0.16).add(id.mul(3.7))), 23)).mul(smoothstep(-7.6, -2.6, dr)).mul(smoothstep(-0.8, -2.0, dr)).mul(smoothstep(5.4, 4.2, abs(dt))).mul(has);
    f = f.mul(mix(vec3(1), vec3(0.55, 0.505, 0.48), damp)).mul(mix(vec3(1), vec3(0.72, 0.68, 0.65), runs.mul(0.8))).mul(mix(vec3(1), vec3(1.14, 1.29, 1.48), crust.mul(fine.mul(0.8).add(mid.mul(0.5)).add(0.75).clamp(0, 1))));
    // the foot, dug in and trodden, dark against its base; and the trench: loose fill a little proud, a crease down either side
    const d = length(vec2(dr, dt)), tr = dr.sub(3.3).add(w1.mul(0.3)), branch = smoothstep(0.6, 0.9, dr).mul(smoothstep(3.4, 3.2, dr)).mul(has), side = dt.sub(0.25).add(w2.mul(0.1)), fill = mark(tr, 0.27).max(mark(side, 0.22).mul(branch)), crease = mark(abs(tr).sub(0.33), 0.055).max(mark(abs(side).sub(0.27), 0.05).mul(branch));
    f = f.mul(fill.mul(fine.mul(1.1).add(mid.mul(0.5)).add(0.35)).mul(0.36).add(1)).mul(float(1).sub(crease.mul(0.42)));
    f = f.mul(float(1).add(smoothstep(3.2, 1.6, d.add(mid)).mul(0.07).mul(has))).mul(float(1).sub(smoothstep(1.55, 0.9, d).mul(0.48).mul(has)));
    f = f.mul(broad.mul(0.05).add(mid.mul(0.05)).add(1)).toVar();
    // close to: the crust has cracked, and there are small stones, each with its lit side and its own little shade
    If(eye.lessThan(60), () => { f.mulAssign(float(1).sub(smoothstep(0.045, 0.0, abs(nz(p.mul(2.6), 31))).mul(crust.max(damp.mul(0.5))).mul(close).mul(0.3)));
    const sl = toOwn.xz.div(length(toOwn.xz).max(0.05)), day = smoothstep(1, 0.6, light.U.night), pebble = (size, few, salt) => { const g = p.div(size), c = down(g), k = hash(c.x.add(c.y.mul(4099)).add(salt + 4e6)), k2 = hash(c.x.mul(3).add(c.y.mul(8191)).add(salt + 6e6)), rad = k2.mul(k2).mul(0.10).add(0.045).mul(fine.mul(0.5).add(1)), o = fract(g).sub(vec2(k2.mul(0.5).add(0.25), fract(k.mul(57)).mul(0.5).add(0.25))), on = smoothstep(few, few + 0.01, k).mul(smoothstep(size * 0.05, size * 0.012, px));
      const body = smoothstep(1, 0.88, length(o).div(rad)).mul(on), dark = smoothstep(1.15, 0.6, length(o.add(sl.mul(rad.mul(0.9)))).div(rad)).mul(on).mul(day); return { body, dark, tone: dot(o, sl).div(rad).mul(0.30).mul(day).add(fract(k.mul(131)).mul(0.42)).add(0.80) }; };
    for (const q of [pebble(0.21, 0.5, 0), pebble(0.5, 0.6, 991)]) f.assign(mix(f.mul(float(1).sub(q.dark.mul(0.5))), vec3(q.tone.mul(0.98), q.tone.mul(1.04), q.tone.mul(1.16)), q.body.mul(0.9))); });
    const end = attribute('aEnd', 'float'), rim = smoothstep(R_BLOCK + 7, R_BLOCK + 16, r).mul(smoothstep(end.sub(1), end.sub(12), r));
    return mix(vec3(1), f, rim.mul(float(1).sub(light.haze(P)))); })();
  // aEnd: how far out the sheet goes on this bearing; its rings are drawn in with it
  { const r0 = R_BLOCK + 6, r1 = FENCE - 2, n = 128, g = keep(new THREE.RingGeometry(r0, r1, n, 40).rotateX(-Math.PI / 2)), p = g.attributes.position, to = await stepped(reachSteps(land, r0, r1, n)), end = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = end[i] = to[(Math.round(Math.atan2(z, x) / TURN * n) + n) % n], k = (r0 + (Math.hypot(x, z) - r0) * (e - r0) / (r1 - r0)) / Math.hypot(x, z); p.setXYZ(i, x * k, 0, z * k); } g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    const m = new THREE.Mesh(g, wm); m.name = 'solartower-worked'; m.renderOrder = -0.5; group.add(m); }

  // ---- the power block's floor, real surfaces with the place's own shadow on them; raised as one with distance ----
  const floor = new THREE.Group(); floor.name = 'solartower-floor'; group.add(floor);
  const disc = (r0, r1, y, name, o, seg = 128) => { const g = keep(geo(new THREE.RingGeometry(r0, r1, seg, 1).rotateX(-Math.PI / 2), { box: true })), m = new THREE.Mesh(g, kit.surface(name, { shadow, ...o })); m.position.y = y; floor.add(m); return m; };
  for (const [a, b] of [[0, R_BLOCK - 14], [R_BLOCK - 6, R_BLOCK + 5]]) disc(a, b, 0.04, 'gravel', { tint: [1.0, 1.14, 1.34], dust: 0.15 });
  disc(0, 24, 0.3, 'concrete', { low: [0, 0], dust: 0.6 });
  const rim = new THREE.Mesh(keep(geo(new THREE.CylinderGeometry(24, 24, 0.3, 128, 1, true).translate(0, 0.15, 0), { box: true })), kit.surface('concrete', { shadow, low: [0, 0] })); floor.add(rim);
  const road = (w, x, z0, z1, y = 0.17) => { const g = keep(geo(new THREE.PlaneGeometry(w, z1 - z0, 2, Math.ceil((z1 - z0) / 40)).rotateX(-Math.PI / 2).translate(x, 0, (z0 + z1) / 2), { box: true })), m = new THREE.Mesh(g, kit.surface('asphalt', { shadow, dust: 0.06, tint: [1.7, 1.6, 1.45] })); m.position.y = y; floor.add(m); };
  road(8, 0, 23, R_BLOCK - 10); road(11, 0, R_BLOCK - 10, R_BLOCK + 5.2);   // the second as wide as the road outside, and as far out as the gravel: this floor is lifted with the distance, and the gravel lay over that road's first metres
  const loop = disc(R_BLOCK - 14, R_BLOCK - 6, 0.1, 'asphalt', { dust: 0.06, tint: [1.7, 1.6, 1.45] }); loop.name = 'solartower-loop';

  const tick = (eye, away) => { ways[0].visible = !away; ways[1].visible = away; const d = eye.length(); floor.position.y = Math.min(2.4, d * 0.0012); };
  return { group, floor, tick, dispose: () => own.forEach((x) => x.dispose()) };
}
