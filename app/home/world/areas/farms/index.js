// app/home/world/areas/farms/index.js: THE TERRACED FARMS either side of the canyon's mouth: eleven steps up each flank, every one held by two dry-stone walls with a
// narrow bed between them; water comes in along the top from the dam and down in stepped flumes, runs behind each field in a small channel and out in a drain by the
// road. Fields of several crops, some straw, some bare; palms by the water, fruit trees at the walls' feet, slatted shade over the tender beds, sheds, tanks, a pump
// house. Green stops at the last channel and at the fields' ends. Where it stands and why: ../plan.js; where each wall runs: lines.js.
import { yawOf, toWorld } from '../plan.js';
import { Mesher, rng, smooth } from '../aqueduct/mesh.js';
import { stripWater, GLASS } from '../aqueduct/index.js';
import { whiteWater, leaf } from '../aqueduct/water.js';
import { axis, stepLines, plots, BED, BACK } from './lines.js';
import { plants } from './plants.js';

const LOW = 2.35;   // m: the lower wall's height
const CROP = { alfalfa: { gap: 1.5, h: 0.62, w: 1.25, c: [0.115, 0.215, 0.045] }, maize: { gap: 1.7, h: 2.1, w: 0.95, c: [0.165, 0.25, 0.06] }, vines: { gap: 2.9, h: 1.55, w: 0.8, c: [0.13, 0.20, 0.055] }, beans: { gap: 1.9, h: 0.95, w: 0.95, c: [0.10, 0.19, 0.06] }, straw: { gap: 1.3, h: 0.75, w: 0.8, c: [0.50, 0.36, 0.15] }, shade: { gap: 1.4, h: 0.5, w: 1.0, c: [0.12, 0.235, 0.075] }, fallow: null };
const FLUMES = [-196, -20, 158];           // z of the flumes that bring the water down

export async function build(ctx, place, kit) {
  const { THREE } = ctx, group = new THREE.Group(), loose = [], owned = [], own = (o) => { owned.push(o); return o; }, put = (o) => { group.add(o); return o; }; group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true);
  const ground = ctx.land.local(place), T = place.terraces, L = stepLines({ T, ground }), { zs } = L, rnd = rng(23), base = (n, z) => axis(z) + T.rise * n + 0.12, W = (x, y, z) => { const [a, b] = toWorld(place, x, z); return [a, place.y + y, b]; };
  await ctx.breathe();
  const lampZ = [-240, -150, -60, 30, 120, 210, 285], S = kit.shadow({ center: W(0, 20, 0), radius: 455, size: 2048, lamps: lampZ.map((z, i) => ({ at: W((i % 2 ? 1 : -1) * 41, axis(z) + 5.6, z), power: 5, reach: 34 })) });
  const [works, dam] = await Promise.all([kit.load('farms/works.glb'), kit.load('dam/works.glb')]), trees = plants(kit), stats = { tris: 0 };
  const stone = { sandstone: { streak: 0.2, dust: 0.25, low: [0.5, 0.4], tint: [0.66, 0.74, 0.80], relief: 1.2, scale: 0.8 }, concrete: { stain: 'water', streak: 0.5 } }, add = (m, name, o = {}) => { stats.tris += m.tris; return put(kit.one(m.part(kit, name), { shadow: S, wear: stone, ...o })); };
  const xAt = (s, n, z) => { const k = Math.min(zs.length - 1.001, Math.max(0, (z - zs[0]) / (zs[1] - zs[0]))), i = Math.floor(k), r = L.x[s][n]; return r[i] + (r[i + 1] - r[i]) * (k - i); };

  // ---- the walls: courses of rough stone, leaning back a little, each length a little out of line; a coping; the beds' earth behind them ----
  const PART = 14;   // points a length
  for (const s of [0, 1]) { const g = s ? 1 : -1; for (let k0 = 0; k0 + 1 < zs.length; k0 += PART) { const k1 = Math.min(zs.length - 1, k0 + PART), near = new Mesher(), far = new Mesher();
      for (let n = 0; n < T.steps; n++) for (const up of [0, 1]) { const x0 = (k) => L.x[s][n][k] + (up ? BED : 0), y0 = (z) => base(n, z) + (up ? LOW - 0.25 : -0.7), y1 = (z) => base(n, z) + (up ? T.rise + 0.32 : LOW + 0.12), sub = 3, N = (k1 - k0) * sub, V = up ? 5 : 6;
        const X = (i) => { const k = k0 + i / sub, a = Math.floor(k), b = Math.min(zs.length - 1, a + 1); return x0(a) + (x0(b) - x0(a)) * (k - a); }, Z = (i) => zs[k0] + i * (zs[1] - zs[0]) / sub, j3 = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233 + n * 37.7 + s * 11.1 + up * 5.3) * 43758.5453; return v - Math.floor(v); };
        near.sheet('sandstone', N, V, (i, j) => { const z = Z(i), t = j / V, y = y0(z) + (y1(z) - y0(z)) * t, bulge = 0.16 * (j3(i, j) - 0.5) + 0.1 * Math.sin(z * 0.21 + n); return { p: [g * (X(i) + 0.32 * t + bulge), y, z], u: z, v: y, r: 0.55 + 0.45 * smooth(0, 0.5, t), g: 0.25 * j3(i + 3, j), b: 0 }; }, g < 0);
        const top = (m, st) => { for (let i = 0; i < N; i += st) { const e = Math.min(N, i + st), a = Z(i), b = Z(e), P = (o, i_, z, h) => [g * (X(i_) + o), y1(z) + h, z], q = (o0, h0, o1, h1, nm, r) => { const v = [P(o0, i, a, h0), P(o0, e, b, h0), P(o1, e, b, h1), P(o1, i, a, h1)]; m.quad(nm, ...(g < 0 ? [v[1], v[0], v[3], v[2]] : v), { r, g: 0.3 }); }; q(0.24, 0, 0.72, 0.03, 'sandstone', 1); q(0.72, 0.03, up ? BACK : BED + 0.2, up ? -0.2 : -0.12, 'soil', 0.8); } }; top(near, 2);
        for (let i = 0; i < N; i += sub * 2) { const e = Math.min(N, i + sub * 2), a = Z(i), b = Z(e), v = [[g * X(i), y0(a), a], [g * X(e), y0(b), b], [g * (X(e) + 0.32), y1(b), b], [g * (X(i) + 0.32), y1(a), a]]; far.quad('sandstone', ...(g < 0 ? [v[1], v[0], v[3], v[2]] : v), { r: [0.6, 0.6, 1, 1] }); } top(far, sub * 2); }
      { const c = near.middle(); stats.tris += near.tris; put(kit.one(near.part(kit, `farm-walls-${s}-${k0}`, c), { at: [c[0], 0, c[1]], shadow: S, far: far.part(kit, 'farm-walls-far', c), farAt: 330, wear: { ...stone, soil: { as: 'sand', tint: [0.78, 0.74, 0.72] } } })); } await ctx.breathe(); } }

  // ---- the water: the channel along the top, the flumes that step down, a small channel behind each field, the drains by the road ----
  const con = new Mesher(), run = [], falls = [], steps = [], sluices = [];
  const channel = (p, w, lip, deep, o = {}) => { con.sweep('concrete', p, [[-w - lip, -deep], [-w - lip, 0.28], [-w, 0.28], [-w, -deep + 0.1], [w, -deep + 0.1], [w, 0.28], [w + lip, 0.28], [w + lip, -deep]], { g: 0.4, b: [0.2, 0.3, 0.7, 0.8, 0.7, 0.3, 0.2, 0], ...o }); for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; run.push([a, b, -(b[2] - a[2]) / l, (b[0] - a[0]) / l, w]); } };
  for (const g of [-1, 1]) { const s = g > 0 ? 1 : 0, zz = zs.filter((_, i) => i % 3 === 0), topX = T.to + 7; channel(zz.map((z) => [g * topX, base(T.steps, z) + 0.75, z]), 1.0, 0.24, 1.1);
    channel(zz.map((z) => [g * 52, axis(z) + 0.25, z]), 1.5, 0.22, 1.3);
    for (let n = 0; n < T.steps; n++) channel(zz.map((z) => [g * (xAt(s, n, z) - 0.85), base(n, z) + 0.16, z]), 0.28, 0.1, 0.4);
    for (const z of FLUMES) { const p = [[g * (topX - 1), base(T.steps, z) + 1.0, z]]; for (let n = T.steps - 1; n >= 0; n--) { const x = xAt(s, n, z); p.push([g * (x + BED + BACK - 0.6), base(n + 1, z) + 0.95, z], [g * (x + BED - 0.5), base(n, z) + LOW + 0.85, z], [g * (x + 0.9), base(n, z) + LOW + 0.7, z], [g * (x - 1.2), base(n, z) + 0.75, z]); sluices.push({ x: g * (x - 2.6), y: base(n, z), z: z + 1.6, yaw: 0 }); } p.push([g * 54, axis(z) + 0.6, z]);
      con.sweep('concrete', p, [[-1.15, -1.3], [-1.15, 0.45], [-0.85, 0.45], [-0.85, -0.3], [0.85, -0.3], [0.85, 0.45], [1.15, 0.45], [1.15, -1.3]], { g: 0.45, b: [0.6, 0.4, 0.8, 0.9, 0.8, 0.4, 0.6, 0] }); falls.push(p); } 
    // steps let into the walls, one stone out of every third course
    for (let n = 0; n < T.steps; n++) for (let z = -270 + (n % 3) * 17; z < 280; z += 58) { const x = xAt(s, n, z); for (let k = 0; k < 6; k++) { steps.push({ x: g * (x - 0.05), y: base(n, z) + 0.2 + k * 0.37, z: z + k * 0.42 }, { x: g * (x + BED - 0.05), y: base(n, z) + LOW + 0.2 + k * 0.37, z: z + 3 + k * 0.42 }); } } }
  add(con, 'farm-channels'); { const m = new Mesher(); m.box('sandstone', [0, 0, 0], [0.62, 0.15, 0.46], { g: 0.5 }); put(kit.many(m.part(kit, 'farm-step'), steps, { far: null, tile: 200, shadow: S, wear: stone })); }
  { const s = stripWater(THREE, run, own(ctx.water({ ripple: 0.5, colour: [0.045, 0.12, 0.11] })), 0.02); own(s.geometry); put(s);
    const pos = [], u = [], nor = [], ix = []; for (const p of falls) { let d = 0; p.forEach(([x, y, z], i) => { if (i) d += Math.hypot(x - p[i - 1][0], y - p[i - 1][1]); const o = pos.length / 3; pos.push(x, y - 0.1, z - 0.84, x, y - 0.1, z + 0.84); u.push(0, d, 1, d); nor.push(0, 1, 0, 0, 1, 0); if (i) ix.push(o - 2, o, o - 1, o - 1, o, o + 1); }); }
    const g = own(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, own(whiteWater(ctx, { speed: 3.2, soft: false }))); m.renderOrder = 3; m.userData.noShadow = true; put(m); }
  await ctx.breathe();

  // ---- the crops: rows as strips along the contour, torn into leaves by the material; the narrow beds carry one row of vines or beans ----
  const green = own(leaf(ctx, { shadow: S })), shadeAt = [], fruit = [], clear = (z) => FLUMES.every((f) => Math.abs(z - f) > 2.4);
  for (const s of [0, 1]) for (const [a, b] of [[-290, -97], [-97, 97], [97, 290]]) { const G = { p: [], n: [], u: [], c: [], ix: [] }, g = s ? 1 : -1;
    const row = (x, h, w, c, za, zb, y) => { const m = Math.max(1, Math.round((zb - za) / 5)); let o = -1; for (let i = 0; i <= m; i++) { const z = za + (zb - za) * i / m; if (!clear(z)) { o = -1; continue; } const X = x(z), Y = y(z), k = 0.8 + rnd() * 0.4, t = 0.85 + rnd() * 0.3, q = G.p.length / 3; for (const [d, e, v] of [[-w / 2, 0, 0], [-w * 0.3, h * k * 0.75, 0.7], [0, h * k, 1], [w * 0.3, h * k * 0.75, 0.7], [w / 2, 0, 0]]) { G.p.push(g * (X + d), Y + e, z); G.n.push(g * d / w * 1.6, 0.7, 0); G.u.push(z, v); G.c.push(c[0] * t, c[1] * t, c[2] * t, 1); } if (o >= 0) for (let j = 0; j < 4; j++) G.ix.push(o + j, o + j + 1, q + j, q + j, o + j + 1, q + j + 1); o = q; } };
    for (let n = 0; n <= T.steps - 1; n++) { const back = (z) => (n ? xAt(s, n - 1, z) + BED + BACK + 0.4 : 57), front = (z) => xAt(s, n, z) - 1.9;
      for (const f of plots(rng(100 + n * 7 + s * 53 + a), a, b, n > 8 ? 0.45 : 0.14)) { const C = CROP[f.crop]; if (C) { const zm = (f.z0 + f.z1) / 2, wide = front(zm) - back(zm), m = Math.floor(wide / C.gap); for (let i = 0; i <= m; i++) { const t = (i + 0.5) / (m + 1); row((z) => back(z) + (front(z) - back(z)) * t, C.h, C.w, C.c, f.z0, f.z1, (z) => base(n, z) + 0.05); } }
        if (f.crop === 'shade') for (let z = f.z0 + 3; z < f.z1 - 2; z += 4) for (let k = 0; k < 4; k++) { const x = back(z) + 3.4 + k * 4; if (x < front(z) - 2 && clear(z)) shadeAt.push({ x: g * x, y: base(n, z), z, yaw: 0 }); }
        if (rnd() < 0.75 && n) for (let z = f.z0 + 3; z < f.z1; z += 7 + rnd() * 9) if (clear(z)) fruit.push({ x: g * (front(z) + 0.1), y: base(n, z), z, yaw: rnd() * 6.3, scale: 0.75 + rnd() * 0.5 });
        if (rnd() < 0.8) row((z) => xAt(s, n, z) + 1.75, f.crop === 'straw' ? 0.7 : 1.2, 0.8, f.crop === 'straw' ? CROP.straw.c : CROP.vines.c, f.z0, f.z1, (z) => base(n, z) + LOW); } }
    const q = own(new THREE.BufferGeometry()); for (const [k, at, m] of [['p', 'position', 3], ['n', 'normal', 3], ['u', 'uv', 2], ['c', 'color', 4]]) q.setAttribute(at, new THREE.Float32BufferAttribute(G[k], m)); q.setIndex(G.ix); stats.tris += G.ix.length / 3; const m = new THREE.Mesh(q, green); m.userData.noShadow = true; m.name = 'farm-crops'; put(m); await ctx.breathe(); }

  // ---- trees: palms by the drains and the top channel, fruit trees at the walls' feet ----
  const palms = []; for (const g of [-1, 1]) for (let z = -284; z < 290; z += 11 + rnd() * 7) { if (rnd() < 0.86) palms.push({ x: g * (47 + rnd() * 2.2), y: axis(z), z, yaw: rnd() * 6.3, scale: 0.75 + rnd() * 0.55 }); if (rnd() < 0.5) palms.push({ x: g * (T.to + 11 + rnd() * 5), y: base(T.steps, z), z: z + 4, yaw: rnd() * 6.3, scale: 0.7 + rnd() * 0.5 }); }
  const leafWear = (tint) => ({ painted: { tint, rust: 0, wear: 0, streak: 0, metal: 0, dust: 0.12, low: [0, 0], twoSided: true, rough: 0.2, relief: 0.2 } });
  for (const [kind, where, tint] of [['palm', palms, [0.30, 0.42, 0.14]], ['tree', fruit, [0.22, 0.36, 0.10]]]) { put(kit.many(trees[`${kind}_trunk`], where, { far: trees[`${kind}_trunk_far`] || null, farAt: 170, tile: 150, shadow: S })); put(kit.many(trees[`${kind}_leaf`], where, { far: trees[`${kind}_leaf_far`] || null, farAt: 170, tile: 150, shadow: S, wear: leafWear(tint) })); }

  // ---- what people built among it ----
  const at = (n, s, z, off = 0) => { const g = s ? 1 : -1; return { x: g * ((n ? xAt(s, n - 1, z) + BED + BACK : 58) + 3 + off), y: base(n, z), z }; }, one = (part, q, o = {}) => part && put(kit.one(works[part], { at: [q.x, q.y, q.z], yaw: q.yaw || 0, far: works[`${part}_far`], farAt: o.farAt || 220, shadow: S, ...o }));
  const many = (part, places, o = {}) => put(kit.many(works[part], places, { far: works[`${part}_far`], farAt: 170, tile: 150, shadow: S, ...o })), solar = { painted: { metal: 0.4, rust: 0.15 } };
  one('pumphouse', { x: -34, y: 7.4 - place.y, z: 262, yaw: Math.PI / 2 }, { farAt: 320, wear: { sandstone: stone.sandstone, painted: { rust: 0.15, tint: [0.30, 0.42, 0.44] } } }); for (const [g, z] of [[-1, -262], [1, -240], [1, 60]]) { one('tank', { x: g * (T.to + 16), y: base(T.steps, z), z }, { farAt: 420 }); const w = new THREE.Mesh(own(new THREE.CircleGeometry(4.2, 32).rotateX(-Math.PI / 2)), own(ctx.water({ ripple: 0.3 }))); w.position.set(g * (T.to + 16), base(T.steps, z) + 2.75, z); w.userData.noShadow = true; put(w); }
  const sheds = [[1, 0, -110], [3, 1, 72], [5, 0, 118], [6, 1, -140], [8, 0, -60], [0, 1, 236], [9, 1, 214]].map(([n, s, z]) => ({ ...at(n, s, z), yaw: s ? -Math.PI / 2 : Math.PI / 2 })); many('shed', sheds); many('crates', sheds.map((q) => ({ ...q, z: q.z + 4.6, yaw: q.yaw + 0.4 })).concat([{ x: -26, y: 7.4 - place.y, z: 270, yaw: 0.8 }]));
  many('sluice', sluices, { farAt: 120 }); many('shade', shadeAt, { farAt: 200, wear: { painted: { tint: [0.20, 0.23, 0.30], rough: -0.3, rust: 0, wear: 0.1, dust: 0.5 }, steel: { as: 'painted', metal: 0.4, rust: 0.2 } } });
  if (dam.lamp) { const where = lampZ.map((z, i) => ({ x: (i % 2 ? 1 : -1) * 41, y: axis(z), z, yaw: i % 2 ? -Math.PI / 2 : Math.PI / 2 })); put(kit.many(dam.lamp, where, { far: dam.lamp_far, farAt: 220, tile: 300, wear: { steel: { as: 'painted', metal: 0.4, rust: 0.15 } } })); if (dam.lamp_glass) for (const q of where) { const m = new THREE.Mesh(dam.lamp_glass.prims[0].geometry, kit.glow([1, 0.74, 0.45], { power: 9 })); m.position.set(q.x, q.y, q.z); m.rotation.y = q.yaw; m.userData.noShadow = true; put(m); } }

  const lay = (o) => { ctx.scene.add(o); loose.push(o); }; for (const [name, x, z, r, o] of [['gravel', -34, 262, 30, { tint: [0.80, 0.62, 0.50] }], ['sand', 0, 250, 60], ['sand', 0, 60, 60]]) { const [a, b] = toWorld(place, x, z); lay(kit.apron(name, { x: a, z: b, r, heightAt: ctx.land.floorAt, ...o })); } lay(S.ground(ctx.land.floorAt, kit.light, { step: 5, lift: 0.15 })); lay(S.pools(ctx.land.floorAt, kit.light, { step: 6 }));
  return { group, footprints: [{ x: 0, z: 0, w: 900, d: 640 }], tick: null, stats: { ...stats, palms: palms.length, trees: fruit.length, shades: shadeAt.length }, dispose() { loose.forEach((o) => o.removeFromParent()); owned.forEach((o) => o.dispose()); } };
}
