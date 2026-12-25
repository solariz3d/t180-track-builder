// app/home/world/areas/well/index.js: THE WELL. A round pit in the sand under the south face, and on its floor the whole desert once more, at a hundredth of its size. Nobody models it: it is drawn from the
// large land's own points (outside/landdraw.js small) and its roads' own rows (ribbons.js), so where those are changed this is changed too, and it can never differ.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { SCALE, IN, OPEN, FLOOR } from './sums.js';
import { ribbons } from './ribbons.js';
import { built } from './built.js';
import { before } from './before.js';
import { placesOf } from './places.js';
import { raise } from '../../props/index.js';
const { Fn, attribute, float, vec3, vec4, positionLocal, positionWorld, length, max, mix, smoothstep, varying } = TSL;

// the roads, in the large land's metres under the small one's own scale. From far off none is thinner than about a dot; by night they shine a little by themselves
function roadsOf(ctx, s) { const list = s.roads().map(({ mesh: o, paved }) => ({ paved, position: o.geometry.attributes.position.array, road: o.geometry.attributes.aRoad.array, at: o.position.toArray() })), { mid, side, index } = ribbons(list), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mid, 3)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 4)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), IN * SCALE);
  const { lit, fog, U } = ctx.light, m = new THREE.MeshBasicNodeMaterial(); m.setupEnvironment = () => null; m.side = THREE.DoubleSide; m.transparent = true; m.depthWrite = false;
  const a = attribute('aSide', 'vec4'), away = length(positionLocal.sub(s.eye)), half = max(a.z, away.mul(0.0009)); m.positionNode = positionLocal.add(vec3(a.x.mul(half), away.mul(0.003).add(0.3), a.y.mul(half)));
  const paved = varying(a.w), across = varying(TSL.vertexIndex.mod(2).toFloat().mul(2).sub(1)), thin = varying(a.z.div(half));
  m.colorNode = Fn(() => { const P = positionWorld, B = s.large(P).toVar(), r = length(B.xz); TSL.Discard(r.greaterThan(IN * SCALE).or(r.lessThan(OPEN * SCALE)));
    const alb = mix(vec3(0.50, 0.33, 0.22), vec3(0.085, 0.078, 0.074), paved), edge = smoothstep(1.0, 0.72, across.abs()), glow = vec3(1, 0.56, 0.22).mul(U.night).mul(mix(float(0.10), float(0.55), paved)).mul(thin.max(0.45));
    return vec4(fog(lit(alb, vec3(0, 1, 0), P, s.shadeOf(P, B)).add(glow), P), edge.mul(mix(float(0.75), float(1), paved))); })();
  const o = new THREE.Mesh(g, m); o.name = 'small-roads'; o.renderOrder = 0.95; return { mesh: o, dispose() { g.dispose(); m.dispose(); } }; }

const NEAR = 125, SHOWN = 1000;   // m from the middle: nearer than the first it is drawn tile by tile, for an eye among its rocks; past the second it is not drawn, for it lies in a pit

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), all = new THREE.Group(), y = ctx.land.at(place.x, place.z), at = [place.x, y < 0 ? FLOOR : y + 2.2, place.z], s = ctx.small({ at, k: 1 / SCALE, reach: IN * SCALE, open: OPEN * SCALE }), mid = new THREE.Vector3(...at);
  const small = (o) => { const g = new THREE.Group(); g.scale.setScalar(1 / SCALE); g.position.set(0, at[1] - place.y, 0); g.add(o); return g; };   // own +x and +z are the map's (heading 90)
  await ctx.breathe(); const roads = roadsOf(ctx, s), far = small(s.sheet), bare = new THREE.MeshBasicNodeMaterial(), who = before(ctx, s); all.add(small(roads.mesh), small(s.edge), small(who.group)); group.add(all); await ctx.breathe(); let tiles = null;
  // the large desert has a well in it, so this one has, and the one in that: as many as there are metres to draw them by
  const inner = new THREE.Group(), wells = []; for (let i = 1, k = 1 / SCALE, p = [...at]; i < 3; i++) { p = [p[0] + place.x * k, p[1] + at[1] * k, p[2] + place.z * k]; k /= SCALE; const q = ctx.small({ at: p, k, reach: IN * SCALE, open: OPEN * SCALE, space: 80, geometry: wells[0] && wells[0].sheet.geometry }), g = new THREE.Group(); g.scale.setScalar(k); g.position.set(p[0] - place.x, p[1] - place.y, p[2] - place.z); g.add(q.sheet); inner.add(g); wells.push(q); if (i === 1) inner.at = new THREE.Vector3(...p); }
  const places = placesOf(ctx.others || {});
  // what is built (built.js) stands on the pit's floor. Its shadow picture takes the small desert's rocks in too, so they lie on the level way as they do on their own sand
  const up = at[1] - place.y, r = await raise(ctx, place, kit, (w) => { let made; w.stood = [{ x: 0, z: 0, r: IN + 13 }]; w.at(0, up, 0, 0, () => { made = built(w); }); return { lamps: made.lamps.map((l) => ({ ...l, at: [l.at[0], l.at[1] + up, l.at[2]] })),
    live: async (k, S) => { const stood = new THREE.Group(), g = small(new THREE.Mesh(s.sheet.geometry, bare)); stood.position.set(place.x, place.y, place.z); stood.add(g); stood.updateMatrixWorld(true); (S.later = S.later || []).push(stood); return { group: new THREE.Group() }; } }; }, { name: 'well', radius: 84 });
  const both = async () => { const [g, own] = [new THREE.Group(), r.near ? await r.near() : null]; tiles = await s.tiles(); g.add(small(tiles.group), small(places.group), inner); if (own) { own.visible = true; g.add(own); } g.visible = false; all.add(g); return g; }, eye = new THREE.Vector3(), away = new THREE.Group(); away.add(far); if (r.far) away.add(r.far); all.add(r.group);
  return { group, far: away, near: both, swap: NEAR, stats: r.stats, footprints: [{ x: 0, z: 0, r: IN + 13 }], tick: (dt, { camera }) => { all.visible = eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(mid) < SHOWN; away.visible = away.visible && all.visible; if (!all.visible) return; who.tick(dt, { camera }); if (!tiles) return; const e = s.eyeOf(camera); tiles.look(e); places.look(e); inner.visible = eye.distanceTo(inner.at) < 16; }, dispose() { who.dispose(); roads.dispose(); bare.dispose(); r.dispose(); if (tiles) tiles.dispose(); } };
}
