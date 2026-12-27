// app/home/world/areas/circuit_needle/index.js: THE STONE ARCH AT THE NEEDLE, and the light that stands the tower out of the night. The race circuit goes out over the arch to a tower of rock, down round it on a
// ledge, and comes back in under the arch. The tower, the ledge and the slot are ground (tools/land/needle.cjs); the arch cannot be, for ground has one height at a place. Its shape and where it stands: ./shape.js.
// The area's frame: the origin is the crossing ON the lower tar, x west, y up, z north.
//
// The arch is the canyon's own rock (outside/landskin.js, and the caves' roof on its underside), so it does not part from the ground its feet run into. NEAR AND FAR: the far version is there from the start; with
// the near one come its own sun shadow, on the ground, on the road under it and on itself.
// THE TOWER'S LIGHT: lamps on the ledge, against its foot and behind the run-off, turned up the rock. What each gives every point of the tower is worked out once, with what stands in its way, and lies in one
// sheet over the ground there: a draw by night and none by day. The sheet is brought toward the eye by a little of its distance, for the land out there is drawn in fewer points and would come through it.
import { yawOf } from '../plan.js';
import { laid } from '../circuit/laid.js';
import { Mesher } from '../aqueduct/mesh.js';
import { SHAPES } from '../circuit/parts.js';
import { openStone } from '../cave/stone.js';
import { archOf, needleOf, TOWER, WALL, BARE } from './shape.js';
import { lampsOf, lightOf } from './lamps.js';
import { geo } from '../../kit/place.js';

const SWAP = 800, NIGHT = 0.3;   // m; how dark it is when the lamps come on

export async function build(ctx, place, kit) {
  if (!kit) throw new Error('the Needle\'s arch needs the kit');
  const { THREE, TSL } = ctx, { Fn, vec2, vec3, float, attribute, positionWorld, normalWorld, normalize, cameraPosition, length, smoothstep, mix } = TSL, own = [], group = new THREE.Group(), stats = { tris: 0, draws: 0 };
  const { lap } = await laid(), at = needleOf(lap); if (!at) throw new Error('the race circuit does not go round the Needle'); if (Math.hypot(at.x - place.x, at.z - place.z) > 2 || Math.abs(at.under - place.y) > 0.5) throw new Error(`the lap crosses itself at ${at.x.toFixed(1)}, ${at.under.toFixed(1)}, ${at.z.toFixed(1)}, not where the plan has the arch`);
  group.position.set(place.x, place.y, place.z); group.rotation.y = yawOf(place); group.updateMatrixWorld(true); await ctx.breathe();
  const stone = await openStone({ ctx, kit, mouth: { place, local: (P) => P.sub(vec3(place.x, place.y, place.z)) } }); own.push(stone);
  const solid = (made) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(made.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(made.normal, 3)); g.setAttribute('aSky', new THREE.BufferAttribute(made.sky, 1)); g.setIndex(new THREE.BufferAttribute(made.index, 1)); g.computeBoundingSphere(); own.push(g); return g; };
  // the arch's shadow is laid over the ground and the road, so by night it would take the lamps' light there too, not only the moon's: it is put away then
  let dark = false, shades = [];
  // the rock in the desert's own light; S: the place's shadow, or null from afar
  const rock = (S) => { const m = new THREE.MeshBasicNodeMaterial(), L = ctx.light; m.setupEnvironment = () => null; m.name = 'needle-arch'; m.thinShadows = false; own.push(m);   // (with its own shadow it reads sixteen pictures already, as many as a material may: roadside/castshade.js)
    m.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), k = stone.rock(P, N), sky = attribute('aSky', 'float'), land = L.shadeOf(P); return L.fog(L.lit(k.alb.mul(k.ao), k.N, P, vec2(S ? land.x.mul(S.at(P, N)) : land.x.mul(smoothstep(0.35, 0.7, sky)), land.y.mul(sky))), P); })(); return m; };
  const count = (g) => g.index.count / 3, lite = solid(archOf(lap, { lite: true })), far = new THREE.Mesh(lite, rock(null)); far.name = 'needle-arch-far'; Object.assign(stats, { tris: count(lite), draws: 1, far: { tris: count(lite), draws: 1 } });

  const near = async () => {
    const made = archOf(lap); await ctx.breathe(); if (!ctx.alive()) return null; const g = new THREE.Group(), world = new THREE.Group(), radius = 74, S = kit.shadow({ center: new THREE.Vector3(place.x, place.y + 14, place.z), radius, size: 2048 }); g.name = 'needle-arch-near'; g.visible = false; group.add(g);   // hidden, but standing in its place while its shadow is drawn; the loader takes it from here
    const shape = solid(made), arch = new THREE.Mesh(shape, rock(S)); arch.name = 'needle-arch'; g.add(arch); S.add(arch); await ctx.breathe(); if (!ctx.alive()) return null;
    // its shadow on the ground and on the road that comes back under it. Those sheets are in the world's metres
    world.name = 'world-metres'; world.matrixAutoUpdate = false; world.matrix.copy(group.matrixWorld).invert(); g.add(world); const sheet = S.ground(ctx.land.at, kit.light, { step: 1.25 }); world.add(sheet);
    const v = [], tri = []; for (let i = at.low; i > 0 && lap.s[at.low] - lap.s[i] < radius; i--) v.unshift(i); for (let i = at.low + 1; i < lap.p.length - 1 && lap.s[i] - lap.s[at.low] < radius; i++) v.push(i);
    const pos = v.flatMap((i) => { const a = lap.p[i - 1], b = lap.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), h = lap.w[i] / 2, ex = -(b[1] - a[1]) / l * h, ez = (b[0] - a[0]) / l * h, d = lap.lean[i] * h; return [lap.p[i][0] + ex, lap.y[i] + d + 0.04, lap.p[i][1] + ez, lap.p[i][0] - ex, lap.y[i] - d + 0.04, lap.p[i][1] - ez]; }); for (let q = 0; q + 1 < v.length; q++) { const o = 2 * q; tri.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strip.setIndex(tri); strip.computeVertexNormals(); if (strip.attributes.normal.getY(0) < 0) { strip.setIndex(tri.map((_, i) => tri[i - i % 3 + [0, 2, 1][i % 3]])); strip.computeVertexNormals(); } own.push(strip);
    const low = S.ground(() => 0, kit.light, { step: 60 }); low.geometry = strip; low.name = 'needle-arch-shadow-on-the-road-below'; world.add(low); shades = [sheet, low]; for (const s of shades) s.visible = !dark; await kit.ready(); if (!ctx.alive()) return null; Object.assign(stats, { tris: count(shape), draws: 3 }); return g; };

  // ---- the parapet on the arch: the circuit's own concrete wall, piece by piece along the upper road ----
  { const part = (lite) => { const m = new Mesher(); SHAPES.block(m, lite); const q = m.part(kit, lite ? 'needle-parapet-far' : 'needle-parapet'); own.push(...q.prims.map((v) => v.geometry)); return q; }, places = [], road = (m) => { let i = at.up; while (i > 1 && lap.s[i] > m) i--; while (i < lap.p.length - 2 && lap.s[i + 1] < m) i++; const t = (m - lap.s[i]) / (lap.s[i + 1] - lap.s[i]), a = lap.p[i], b = lap.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), of = (k) => lap[k][i] + (lap[k][i + 1] - lap[k][i]) * t; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l, y: of('y'), lean: of('lean') }; };
    for (const g of [1, -1]) for (let m = -BARE; m < BARE; m += 4) { const [a, b] = [m, m + 4].map((d) => { const q = road(lap.s[at.up] + d); return [q.x - q.tz * WALL * g, q.y + q.lean * 6.5 * g - 0.3, q.z + q.tx * WALL * g]; }), cx = b[0] - a[0], cz = b[2] - a[2], l = Math.hypot(cx, cz); const ux = g * cx / l, uz = g * cz / l; places.push(new THREE.Matrix4().set(ux, 0, -uz, (a[0] + b[0]) / 2 - place.x, g * (b[1] - a[1]) / l, 1, 0, (a[1] + b[1]) / 2 - place.y, uz, 0, ux, (a[2] + b[2]) / 2 - place.z, 0, 0, 0, 1)); }   // each rises with the road while its ends stay upright, as the walls beside the tar do
    group.add(kit.many(part(false), places, { far: part(true), farAt: 330, tile: 250, wear: { concrete: { streak: 0.4, dust: 0.2, wear: 0.35, low: [0.4, 0.5] } } })); }
  // ---- the tower by night ----
  const lamps = lampsOf(lap, ctx.land.at), lit = await lightOf({ tower: TOWER, lamps, heightAt: ctx.land.at, rest: ctx.breathe, from: [place.x, place.y, place.z] }), night = new THREE.Group(); night.name = 'needle-by-night'; if (!ctx.alive()) return { group, footprints: [], tick: null, dispose() { own.forEach((o) => o.dispose()); }, stats };
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(lit.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(lit.normal, 3)); g.setAttribute('aLit', new THREE.BufferAttribute(lit.light, 1)); g.setIndex(new THREE.BufferAttribute(lit.index, 1)); g.computeBoundingSphere(); own.push(g);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), L = ctx.light; m.setupEnvironment = () => null; m.name = 'needle-light'; own.push(m);
    m.positionNode = Fn(() => { const p = TSL.positionLocal, to = cameraPosition.sub(vec3(place.x, place.y, place.z)).sub(p), d = length(to); return p.add(to.mul(mix(float(0.0025), float(0.02), smoothstep(150, 1500, d)))); })();
    m.colorNode = Fn(() => { const P = positionWorld, k = L.skin(P, normalize(normalWorld), vec2(0, 0)), up = P.y.sub(place.y).div(130).clamp(0, 1); return k.alb.mul(k.ao).mul(mix(vec3(1, 0.7, 0.42), vec3(1, 0.8, 0.58), up)).mul(attribute('aLit', 'float')).mul(smoothstep(NIGHT, 0.8, L.U.night)).mul(float(1).sub(L.haze(P))); })();
    const sheet = new THREE.Mesh(g, m); sheet.name = 'needle-light'; sheet.renderOrder = 2; night.add(sheet); stats.light = { tris: lit.index.length / 3, draws: 2, lamps: lamps.length }; }
  // the lamps themselves: a low steel box on a foot, its glass to the rock
  { const box = new THREE.BoxGeometry(1.1, 0.5, 0.6), foot = new THREE.BoxGeometry(0.5, 0.9, 0.24).translate(0, -0.45, 0), glass = new THREE.PlaneGeometry(0.96, 0.4), all = { painted: [], glow: [] }; for (const l of lamps) { const turn = new THREE.Matrix4().makeRotationY(l.yaw).multiply(new THREE.Matrix4().makeRotationX(-0.9)), M = new THREE.Matrix4().makeTranslation(l.at[0] - place.x, l.at[1] - place.y, l.at[2] - place.z).multiply(turn); all.painted.push(box.clone().applyMatrix4(M), foot.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(l.at[0] - place.x, l.at[1] - place.y, l.at[2] - place.z).multiply(new THREE.Matrix4().makeRotationY(l.yaw)))); all.glow.push(glass.clone().applyMatrix4(M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.31)))); }
    const join = (list) => { const g = new THREE.BufferGeometry(), n = list[0].attributes.position.count, ix = []; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new THREE.Float32BufferAttribute(list.flatMap((q) => Array.from(q.attributes[k].array)), k === 'uv' ? 2 : 3)); list.forEach((q, i) => ix.push(...Array.from(q.index.array, (v) => v + i * n))); g.setIndex(ix); list.forEach((q) => q.dispose()); own.push(g); return geo(g); };
    const cases = new THREE.Mesh(join(all.painted), kit.surface('painted', { tint: [0.16, 0.15, 0.14] })), glow = new THREE.Mesh(join(all.glow), kit.glow([1, 0.78, 0.5], { power: 5, night: true })); box.dispose(); foot.dispose(); glass.dispose(); cases.name = 'needle-lamps'; glow.name = 'needle-lamps-glass'; group.add(cases); night.add(glow); }
  group.add(night);
  return { group, far, near, swap: place.swap || SWAP, footprints: [{ x: 0, z: 0, w: 34, d: 74 }], stats, tick: null, setSun(sun) { dark = night.visible = sun.night > NIGHT; for (const s of shades) s.visible = !dark; }, dispose() { own.forEach((o) => o.dispose()); } };
}
