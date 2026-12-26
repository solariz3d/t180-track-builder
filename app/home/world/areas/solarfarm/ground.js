// app/home/world/areas/solarfarm/ground.js: THE GROUND OF THE SOLAR FARM: the ways worn between the blocks, the gravel of the yard and the court, the fence with what the
// wind left against it, the shade of what stands alone, and the lamps' light at the huts.
//
//   await makeGround({ ctx, kit, stuff, rest }) -> { group, drifts, driftsFar, raise(eye in own metres), dispose }      (the drifts are index.js' to place: the far ones are the same sand in longer steps)
// Flat things are lifted a little with the eye's distance: far off the depth picture cannot tell a hand's breadth from nothing.
import { geo } from '../../kit/index.js';
import { openRoads } from '../../hub/roads_surface.js';
import { leanAt } from '../../outside/grounds.js';
import { WAYS, FENCE, YARD, COURT, FORECOURT, CANOPY, HUTS, HUT, LAMPS, APPROACH } from './layout.js';

export async function makeGround({ ctx, kit, stuff, rest = async () => {} }) {
  const { THREE, TSL, light } = ctx, { Fn, float, vec2, vec3, attribute, varying, positionGeometry, positionWorld, normalWorld, normalize, smoothstep, mix, abs, max, min, fract, length, fwidth, exp, uv, cos, sin, step } = TSL;
  const group = new THREE.Group(), floor = new THREE.Group(), geos = [], keep = (g) => { geos.push(g); return g; }, U = light.U, C = (k) => vec3(U[k]), nz = stuff.nz; group.name = 'solarfarm-ground'; group.add(floor);
  // the desert's own drifting sand (outside/desert.js), for what is made of it
  const sandOf = (P) => mix(vec3(0.55, 0.255, 0.135), vec3(0.70, 0.405, 0.24), TSL.mx_noise_float(vec3(P.xz.mul(0.004), 1)).mul(0.5).add(0.5)).mul(leanAt(P));

  // ---- the ways. Their earth, stones and blown sand are the canyon's own dirt road (hub/roads_surface.js). Pressed into it, and into the sand where that lies over it, a few
  // pairs of ruts that run the whole length: a flat floor between two crisp edges, a crumbled lip, the tread's print in the fresh ones. A sheet of sand fills a rut most of
  // the way and never ends it; the two oldest pairs lie nearly full for long stretches. WHERE ONLY SAND LIES NOTHING IS PAINTED OVER THE LAND: a rut darkens or lights what is there, so no colour here has to match it.
  // aWay: metres from the middle, metres along, half the width, 1 on the main way. aSide: the way's left hand in the world (x, z), its own tone, where its lines start ----
  // a pair: its two wave lengths, m, and where they start; how far it strays (share of the room there is); how deep, m; from one tread block to the next, m (0: worn off)
  const PASSES = [[263, 83, 0.0, 0.10, 0.024, 0.046], [337, 97, 2.1, 0.22, 0.019, 0.038], [307, 89, 5.6, 0.46, 0.021, 0.042], [389, 113, 1.2, 0.34, 0.012, 0], [283, 79, 3.3, 0.62, 0.011, 0]], TYRE = 0.12, TRACK = 0.83;   // half a tyre's width, half the way from wheel to wheel
  const wayMat = stuff.basic('way', { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), w = attribute('aWay', 'vec4'), side = attribute('aSide', 'vec4'), roads = openRoads();
  wayMat.positionNode = Fn(() => { const p = positionGeometry; return vec3(p.x, stuff.eyeLift(p, 1.0).add(p.y), p.z); })();
  wayMat.colorNode = Fn(() => { const P = positionWorld, x = w.x, s = w.y, px = max(fwidth(x), 1e-3), ps = fwidth(s), up = vec3(0, 1, 0), room = w.z.sub(1.9), sun = vec3(U.toSun), land = light.shadeOf(P);
    const k = roads.look({ P, N: up, v: x, s, half: w.z.sub(0.9), paved: false }), crumb = nz(P.xz.mul(1.1)), fine = nz(P.xz.mul(4.3)), loose = nz(P.xz.mul(0.19)), blown = smoothstep(0.38, 0.70, nz(vec2(x.mul(0.055), s.mul(0.021).add(side.w))).b.mul(0.62).add(loose.g.mul(0.38)));
    // how the sun lies across the way: a rut's own edge shades its floor this many metres for each metre of depth
    const low = sun.x.mul(side.x).add(sun.z.mul(side.y)).div(sun.y.max(0.08)), rag = crumb.b.sub(0.5).mul(0.024).add(fine.b.sub(0.5).mul(0.010)).mul(smoothstep(0.07, 0.02, ps)).add(loose.r.sub(0.5).mul(0.03)), seen = smoothstep(0.045, 0.018, max(ps, px));
    let lean = float(0), roll = float(0), floorOf = float(0), rim = float(0), dim = float(0), nook = float(0), print = float(0);
    PASSES.forEach(([l1, l2, from, stray, deep, block], n) => { const start = side.w.mul(41).add(from), mid = sin(s.mul(6.2832 / l1).add(start)).add(sin(s.mul(6.2832 / l2).add(start.mul(2.7))).mul(0.2)).mul(room.mul(stray)), off = x.sub(mid), hand = off.sign(), t = abs(off).sub(TRACK), r = t.add(rag.mul(block ? 1 : 1.7)), d = float(TYRE).sub(abs(r));
      const full = float(1).sub(blown.mul(block ? 0.55 : 0.45)).mul(sin(s.mul(6.2832 / (l2 * 1.7)).add(from)).mul(0.14).add(0.86)).mul(block ? 1 : smoothstep(-0.3, 0.6, sin(s.mul(6.2832 / 149).add(start.mul(1.3)))).mul(0.62).add(0.38)).toVar(), e = max(px.mul(0.7), blown.mul(0.022).add(block ? 0.013 : 0.032)), i = smoothstep(e.negate(), e, d).toVar(), g = d.div(e).mul(0.5).add(0.5).clamp(0, 1), thin = float(TYRE * 2).div(px.mul(1.4)).min(1), h = full.mul(deep).mul(thin).toVar();
      // the lip: what the tyre pushed out, broken into crumbs
      const wide = max(px.mul(0.8), 0.024), q = d.add(0.032).div(wide), lip = exp(q.mul(q).negate()).mul(smoothstep(0.3, 0.7, crumb.b.mul(0.6).add(fine.b.mul(0.4)))).toVar();
      lean = lean.add(g.mul(float(1).sub(g)).mul(3).div(e).add(lip.mul(q).mul(0.6).div(wide)).mul(h).mul(r.sign()).mul(hand));
      const throwLen = h.mul(1.3).mul(abs(low)), toEdge = float(TYRE).sub(r.mul(hand).mul(low.sign())); dim = max(dim, i.mul(smoothstep(throwLen.add(e), throwLen.sub(e), toEdge)).mul(smoothstep(0.004, 0.03, throwLen)).mul(thin));
      nook = max(nook, i.mul(exp(d.max(0).mul(-26))).mul(h).mul(1 / 0.024));   // the corner at a wall's foot sees half the sky, sun or no sun
      floorOf = max(floorOf, i.mul(full).mul(thin).mul(deep / 0.024)); rim = max(rim, lip.mul(full).mul(thin).mul(block ? 1 : 0.4));
      // the print: slanting blocks a hand's width long with a groove each side of the middle; the sand stands up where the tread is open
      if (block) { const c = fract(s.div(block).add(abs(r).mul(n === 1 ? -11 : 11))).sub(0.5), y = abs(c).mul(2), a = y.sub(0.5).div(0.26).clamp(0, 1), kept = i.mul(seen).mul(full).mul(smoothstep(0.27, 0.45, loose.a.mul(0.7).add(crumb.a.mul(0.3)))).mul(float(1).sub(blown)), rib = smoothstep(0.012, 0.005, abs(abs(r).sub(0.045)));
        roll = roll.add(a.mul(float(1).sub(a)).mul(6 * 2 / 0.26 / block * 0.0045).mul(c.sign()).mul(kept).mul(float(1).sub(rib))); print = print.add(max(a.mul(a).mul(float(3).sub(a.mul(2))), rib).sub(0.45).mul(kept)); } });
    lean = lean.clamp(-0.85, 0.85);   // sand stands no steeper, and a high moon would draw a steeper side as a crack
    // the slope of it all, along the way's left hand and along the way itself
    const tip = vec3(side.x.mul(lean).add(side.y.mul(roll)), 0, side.y.mul(lean).sub(side.x.mul(roll))).negate(), tone = float(1).sub(floorOf.mul(0.10)).add(rim.mul(0.10)).add(print.mul(0.24)), open = vec2(land.x.mul(float(1).sub(dim.mul(loose.g.mul(0.3).add(0.34)))), land.y.mul(float(1).sub(floorOf.mul(0.12)).sub(nook.min(1).mul(0.32))));
    const earth = k.alb.mul(mix(vec3(1), vec3(1.07, 1.14, 1.2), w.w)).mul(side.z), road = light.fog((light.onLand || light.lit)(earth.mul(tone), normalize(k.N.add(tip)), P, open), P);
    // on bare sand: what the rut leaves of the light, and what it adds to it
    const sand = sandOf(P), flat = (light.onLand || light.lit)(sand, up, P, land), now = (light.onLand || light.lit)(sand.mul(tone), normalize(up.add(tip)), P, open), part = now.div(flat.max(1e-5)), left = min(part.x, min(part.y, part.z)).min(1), clear = float(1).sub(light.haze(P)), bare = float(1).sub(k.alpha);
    const ends = smoothstep(1.0, 0.86, abs(x).div(w.z)), cover = k.alpha.mul(ends), rest = bare.mul(clear).mul(ends);
    return TSL.vec4(road.mul(cover).add(now.sub(flat.mul(left)).mul(rest)), cover.add(float(1).sub(left).mul(rest))); })();
  { const pos = [], at = [], by = [], ix = [], turn = ctx.place.heading * Math.PI / 180, hand = (tx, tz) => { const x = -tz, z = tx; return [x * Math.sin(turn) + z * Math.cos(turn), -x * Math.cos(turn) + z * Math.sin(turn)]; };
    WAYS.forEach((q, k) => { q.tone = q.kind === 'main' ? 1 : /^perimeter/.test(q.name) ? 0.8 : 0.60 + (k * 0.618 % 1) * 0.16; }); for (const q of WAYS) { if (q.h || q.name === 'yard loop') continue; const [[ax, az], [bx, bz]] = q.p, l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, half = q.w / 2 + 0.9, n = Math.max(1, Math.round(l / 40)), own = [...hand(tx, tz), q.tone, (WAYS.indexOf(q) * 0.381) % 1];
      for (let i = 0; i <= n; i++) for (const c of [-1, 0, 1]) { pos.push(ax + tx * l * i / n - tz * c * half, 0.045, az + tz * l * i / n + tx * c * half); at.push(c * half, l * i / n, half, q.kind === 'main' ? 1 : 0); by.push(...own); if (i && c < 1) { const o = pos.length / 3 - 1; ix.push(o - 3, o - 2, o, o - 2, o + 1, o); } } }
    // the way up to the gate follows the land
    { const land = ctx.land.local(ctx.place), half = APPROACH.w / 2 + 0.9, C = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]; let s = 0, first = true; APPROACH.p.forEach(([x, z], i) => { if (!i) return; const [u, v] = APPROACH.p[i - 1], l = Math.hypot(x - u, z - v), tx = (x - u) / l, tz = (z - v) / l, n = Math.ceil(l / 1.5); for (let k = first ? 0 : 1; k <= n; k++) { const px = u + (x - u) * k / n, pz = v + (z - v) * k / n; C.forEach((c, j) => { const X = px - tz * c * half, Z = pz + tx * c * half; pos.push(X, Math.max(land(X, Z), land(X, Z + 0.8), land(X, Z - 0.8)) + 0.07, Z); at.push(c * half, s + l * k / n, half, 0); by.push(...hand(tx, tz), 1, 0.07); if (!(first && !k) && j) { const o = pos.length / 3 - 1; ix.push(o - 10, o - 9, o - 1, o - 9, o, o - 1); } }); } first = false; s += l; }); }
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aWay', new THREE.Float32BufferAttribute(at, 4)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(by, 4)); g.setIndex(ix); wayMat.side = THREE.DoubleSide;
    const m = new THREE.Mesh(g, wayMat); m.name = 'solarfarm-ways'; m.renderOrder = 0.3; m.frustumCulled = false; group.add(m); }

  await rest();
  // ---- gravel, in real stones: the yard's pale, the court's warmer ----
  const bed = (r, tint, y) => { const g = keep(geo(new THREE.PlaneGeometry(r.w, r.d, Math.ceil(r.w / 12), Math.ceil(r.d / 12)).rotateX(-Math.PI / 2).translate(r.x, 0, r.z), { box: true })), m = new THREE.Mesh(g, kit.surface('gravel', { tint, dust: 0.15 })); m.position.y = y; m.name = 'solarfarm-gravel'; floor.add(m); };
  bed(YARD, [1.12, 1.45, 1.85], 0.03); bed(COURT, [1.05, 1.22, 1.4], 0.03); for (const c of CANOPY.all) bed({ x: 0, z: c.z, w: 25.6, d: c.d + (c.z > 400 ? 0 : 6) }, [1.1, 1.35, 1.6], 0.035); bed(FORECOURT, [1.0, 1.12, 1.25], 0.03);
  const kerb = keep(geo(new THREE.BoxGeometry(0.25, 0.3, 1), { box: true })), K = new THREE.Matrix4(), rims = []; for (const r of [YARD, COURT]) { for (const s of [-1, 1]) { rims.push([r.x + s * r.w / 2, r.z, 0, r.d + 0.25]); rims.push([r.x, r.z + s * r.d / 2, Math.PI / 2, r.w + 0.25]); } }
  const edge = new THREE.InstancedMesh(kerb, kit.surface('concrete', { low: [0.1, 0.4] }), rims.length); rims.forEach(([x, z, a, l], i) => edge.setMatrixAt(i, K.makeRotationY(a).multiply(new THREE.Matrix4().makeScale(1, 1, l)).setPosition(x, -0.05, z))); edge.name = 'solarfarm-kerbs'; group.add(edge);

  await rest();
  // ---- the fence's mesh: woven wire, each pixel given the share of it that is wire; finer mesh along the foot, three barbed strands over the top leaning out ----
  const mesh = stuff.basic('mesh', { transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const wire = (a, p, t) => { const f = max(fwidth(a), 1e-4), d = abs(fract(a.div(p)).sub(0.5)).mul(p), c = float(t / 2).add(f.mul(0.5)).sub(d).div(f).clamp(0, 1).mul(float(t).div(f).min(1)); return mix(c, float(t / p), smoothstep(0.35 * p, 0.8 * p, f)); };
  mesh.opacityNode = Fn(() => { const q = uv(), a = q.x.add(q.y).mul(0.7071), b = q.x.sub(q.y).mul(0.7071), net = max(wire(a, 0.05, 0.0042), wire(b, 0.05, 0.0042)), foot = max(wire(q.x, 0.026, 0.0024), wire(q.y, 0.026, 0.0024)).mul(step(q.y, 0.6)), f = max(fwidth(q.y), 1e-4);
    const strand = (y) => float(0.004).add(f.mul(0.5)).sub(abs(q.y.sub(y))).div(f).clamp(0, 1).mul(float(0.008).div(f).min(1)); return max(max(net, foot).mul(step(q.y, 2.1)), max(strand(2.1), max(strand(2.22), max(strand(2.34), strand(2.46))))).mul(0.95); })();
  mesh.colorNode = Fn(() => light.fog(light.lit(vec3(0.36, 0.35, 0.335), vec3(0, 0.7, 0), positionWorld), positionWorld))();
  { const pos = [], q = [], ix = [], X = FENCE.x, Z = FENCE.z, G = FENCE.gate / 2; let s = 0; const run = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz1 = (bx - ax) / l, out = Math.sign(nx * (ax + bx) + nz1 * (az + bz)) || 1, n = Math.ceil(l / 60);
      for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; for (const [y, o] of [[0.02, 0], [2.1, 0], [2.46, 0.27]]) { pos.push(x + nx * out * o, y, z + nz1 * out * o); q.push(s + l * i / n, y); } if (i) { const b = pos.length / 3 - 6; for (const k of [0, 1]) ix.push(b + k, b + k + 3, b + k + 1, b + k + 1, b + k + 3, b + k + 4); } } s += l; };
    run(-X, -Z, X, -Z); run(X, -Z, X, Z); run(X, Z, G, Z); run(-G, Z, -X, Z); run(-X, Z, -X, -Z);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(ix); const m = new THREE.Mesh(g, mesh); m.name = 'solarfarm-fence'; m.frustumCulled = false; m.renderOrder = 1.6; group.add(m); }

  // ---- sand the west wind laid against the fence: long low drifts, steep on the lee side, none of them whole ----
  const sand = stuff.basic('drift'); sand.colorNode = Fn(() => { const P = positionWorld, n = nz(P.xz.mul(0.3)), rip = sin(P.x.mul(9).add(P.z.mul(4)).add(n.r.mul(9))).mul(0.05).mul(smoothstep(0.05, 0.01, fwidth(P.x))), N = normalize(normalWorld.add(vec3(rip, 0, rip))); return light.fog(light.lit(sandOf(P).mul(n.b.mul(0.12).add(0.96)), N, P), P); })();
  await rest(); const driftsOf = async (long, c) => { const pos = [], ix = [], lump = (s, k) => Math.max(0, Math.sin(s * 0.031 + k) * 0.6 + Math.sin(s * 0.083 + 2 * k) * 0.35 + Math.sin(s * 0.21 + 3 * k) * 0.12 + 0.05);
    const run = async (ax, az, bx, bz, k, most) => { const l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l, n = Math.ceil(l / long); for (let i = 0; i <= n; i++) { if (i % 24 === 23) await rest(); const s = l * i / n, h = lump(s, k) * most * Math.min(1, s / 8, (l - s) / 8); for (let j = 0; j < c; j++) { const t = j / (c - 1) * 2 - 1, wide = 1.1 + h * 3.6, o = t * wide + 0.25 * Math.sin(s * 0.11), y = h * Math.pow(Math.max(0, 1 - t * t), 1.4) * (1 - 0.25 * t) - 0.06 + (Math.abs(t) === 1 ? -0.1 : 0); pos.push(ax + tx * s - tz * o, y, az + tz * s + tx * o); }
        if (i) for (let j = 0; j + 1 < c; j++) { const a = pos.length / 3 - 2 * c + j; ix.push(a, a + c, a + 1, a + 1, a + c, a + c + 1); } } };
    await run(-FENCE.x, FENCE.z + 0.4, -FENCE.gate / 2 - 7, FENCE.z + 0.4, 1, 0.62); await run(FENCE.gate / 2 + 7, FENCE.z + 0.4, FENCE.x, FENCE.z + 0.4, 4, 0.6); await run(-FENCE.x + 0.3, FENCE.z, -FENCE.x + 0.3, -FENCE.z, 2, 0.45); await run(FENCE.x, -FENCE.z, FENCE.x, FENCE.z, 5, 0.5); await rest();
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); await rest(); g.computeVertexNormals(); await rest(); if (g.attributes.normal.getY(4) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, sand); m.name = 'solarfarm-drifts'; return m; }, drifts = await driftsOf(2.5, 9), driftsFar = await driftsOf(10, 5); await rest();

  // ---- the shade of what stands alone: for each a quad that covers it; at each point the ray to the sun is tried against the box. aAt: x, z, yaw, height; aSize: w, d ----
  const alone = [...HUTS.filter((h) => !h.court).map((h) => [h.x, h.z, h.yaw, HUT.h, HUT.w + 0.3, HUT.d + 0.5])], bs = stuff.basic('box-shade', { transparent: true, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }), aAt = attribute('aAt', 'vec4'), aSize = attribute('aSize', 'vec2');
  const yaw0 = Math.PI / 2 - ctx.place.heading * Math.PI / 180, sunOwn = Fn(() => { const s = vec3(U.toSun), c = Math.cos(yaw0), n = Math.sin(yaw0); return vec3(s.x.mul(c).sub(s.z.mul(n)), s.y.max(0.09), s.x.mul(n).add(s.z.mul(c))); })();
  bs.positionNode = Fn(() => { const p = positionGeometry, sh = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y).mul(aAt.w).negate(), size = float(16), q = vec2(aAt.x, aAt.y).add(sh.mul(0.5)).add(vec2(p.x, p.z).mul(size.add(length(sh)))); return vec3(q.x, stuff.eyeLift(vec3(q.x, 0, q.y), 1.1).add(0.05), q.y); })();
  const lp = varying(Fn(() => { const p = positionGeometry, sh = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y).mul(aAt.w).negate(), q = sh.mul(0.5).add(vec2(p.x, p.z).mul(float(16).add(length(sh)))), c = cos(aAt.z), n = sin(aAt.z); return vec2(q.x.mul(c).sub(q.y.mul(n)), q.x.mul(n).add(q.y.mul(c))); })()), sl = varying(Fn(() => { const c = cos(aAt.z), n = sin(aAt.z), k = vec2(sunOwn.x, sunOwn.z).div(sunOwn.y); return vec2(k.x.mul(c).sub(k.y.mul(n)), k.x.mul(n).add(k.y.mul(c))); })()), hh = varying(aAt.w), ss = varying(aSize);
  bs.colorNode = Fn(() => { const slab = (o, k, h) => { const kk = TSL.select(abs(k).lessThan(1e-3), float(1e-3), k), a = h.negate().sub(o).div(kk), b = h.sub(o).div(kk); return vec2(min(a, b), max(a, b)); }, a = slab(lp.x, sl.x, ss.x.mul(0.5)), b = slab(lp.y, sl.y, ss.y.mul(0.5)), t0 = max(max(a.x, b.x), 0), t1 = min(min(a.y, b.y), hh), hit = smoothstep(-0.05, 0.25, t1.sub(t0));
    const land = light.shadeOf(positionWorld), amb = C('oAmb').mul(land.y), sunE = C('sunCol').mul(U.oSun).mul(land.x).mul(vec3(U.toSun).y.max(0)), e = vec2(abs(lp.x).sub(ss.x.mul(0.5)), abs(lp.y).sub(ss.y.mul(0.5))), foot = exp(length(max(e, vec2(0))).mul(-0.9)).mul(0.4);
    return mix(vec3(1), amb.div(amb.add(sunE).max(1e-4)).mul(hit).add(float(1).sub(hit)).mul(float(1).sub(foot)), float(1).sub(light.haze(positionWorld))); })();
  const spots = (list, mat, attrs, name, order) => { const g0 = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), g = keep(new THREE.InstancedBufferGeometry()); g.setIndex(g0.index); g.setAttribute('position', g0.attributes.position); g.setAttribute('uv', g0.attributes.uv); for (const [k, n, f] of attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f)), n)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; m.name = name; group.add(m); };
  spots(alone, bs, [['aAt', 4, (a) => a.slice(0, 4)], ['aSize', 2, (a) => a.slice(4)]], 'solarfarm-box-shade', 1);

  // ---- the lamps' light on the ground at the huts (the yard, the gate and the canopy have the kit's own) ----
  const pool = stuff.basic('pool', { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), at2 = attribute('aAt', 'vec4'), here = varying(uv().sub(0.5).mul(2));
  pool.positionNode = Fn(() => { const p = positionGeometry, q = vec3(p.x.mul(26).add(at2.x), 0, p.z.mul(26).add(at2.y)); return vec3(q.x, stuff.eyeLift(q, 1).add(0.06), q.z); })();
  pool.colorNode = Fn(() => { const r = length(here), k = smoothstep(1, 0, r); return vec3(0.6, 0.33, 0.19).mul(vec3(1, 0.72, 0.42)).mul(k.mul(k).mul(0.62)).mul(smoothstep(0.35, 0.8, U.night)).mul(float(1).sub(light.haze(positionWorld))); })();
  spots(LAMPS.slice(0, HUTS.length), pool, [['aAt', 4, ([x, z]) => [x, z, 0, 0]]], 'solarfarm-pools', 2);

  const raise = (d) => { floor.position.y = Math.min(1.0, d * 0.0012, d * d * 5e-6); };
  return { group, drifts, driftsFar, raise, sandOf, dispose: () => { geos.forEach((g) => g.dispose()); edge.dispose(); roads.dispose(); } };
}
