// app/home/world/areas/stores/index.js: THE FOUR GREEN STORES by the roads, one chain in four sizes (props/eco.js SUNDEW), each on level ground of its own. What build() is given and returns: ../index.js.
// Where they stand: outside/stores_line.js; how each lies on its ground and what grows there: places.js; their tar: hub/roads_yards.js. They come in with the stops' list (../stops/index.js), which reads PLACES and MODULES here.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { FLATS, ROADS } from '../../outside/network.js';
import { STORES } from '../../outside/stores_line.js';
import { yawOf, toWorld } from '../plan.js';
import { Works, dressSoon } from '../stops/parts.js';
import { YARDS, yardSoon, yardMesh } from '../../hub/roads_yards.js';
import { standing } from '../../props/index.js';
import { marksOf } from '../../props/marks.js';
import { MORE } from '../../props/eco.js';
import { stand } from '../../roadside/ring/beds.js';
import { lay, plants } from './places.js';

export const PLACES = Object.fromEntries(Object.entries(STORES).map(([id, { flat }]) => { const f = FLATS.find((q) => q.name === flat); if (!f) throw new Error(`the network has no flat ground called "${flat}"`);
  return [id, { x: f.x, z: f.z, y: f.y, heading: f.heading, w: f.w, d: f.d, footprint: { w: f.w, d: f.d, cx: 0, cz: 0 }, swap: 420 }]; }));

const build = (id) => async (ctx, place, kit) => {
  const group = new THREE.Group(), own = []; if (!kit) return { group, footprints: [{ x: 0, z: 0, w: place.w, d: place.d }], tick: null, dispose() {} };
  const tape = ctx.tapes ? await ctx.tapes.open(`store-${id}`, [import.meta.url]) : null, w = new Works({ plain: true, tape, later: true }), under = (x, z) => w.floors.find((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2);
  w.stands = []; w.floors = []; w.bare = (x, z) => { const q = toWorld(place, x, z); return ctx.land.floorAt(q[0], q[1]) - place.y; }; w.ground = (x, z) => { const f = under(x, z); return f ? f.y - 0.045 : w.bare(x, z); };   // bare: the land, whatever is laid on it
  const { yard: name, lamps, paved, feet } = lay(w, id); await w.settle(ctx.breathe); w.tape = null; group.userData.courts = w.floors.map(({ x, z, w: wide, d }) => ({ x, z, w: wide, d })); if (tape) tape.end(ctx.breathe); await ctx.breathe(); if (lamps.length > 12) throw new Error(`${id}: ${lamps.length} lamps (12 at most)`);
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, S = kit.shadow({ center: world(0, 4, 0), radius: 52, size: 2048, lamps: lamps.map(({ at, ...l }) => ({ at: world(...at), ...l })) });
  const inWorld = () => { const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); return back; };
  // one tar with its road, and what grows there: the same from near and from afar (the plants have light shapes of their own)
  const yard = YARDS[name], tar = await yardSoon({ yard, place, road: ROADS.find((r) => r.name === yard.on), land: ctx.land }, ctx.breathe); group.add(yardMesh({ made: tar, light: ctx.light, own, name: `${id}-yard` })); await ctx.breathe();
  const green = await stand(plants(id, ctx.land, (x, z) => toWorld(place, x, z)), { kit, TSL: ctx.TSL, land: ctx.land, breathe: ctx.breathe, shadow: S }, { name: `${id}-green` }), garden = inWorld(); garden.add(green.group); group.add(garden); await ctx.breathe();
  const stood = await standing(w, kit, ctx.breathe), away = await dressSoon(ctx.breathe, w, kit, S, { far: true, name: id, more: MORE }); own.push(...away.own); await ctx.breathe();
  const near = async () => { S.hold = true; const g = new THREE.Group(), n = await dressSoon(ctx.breathe, w, kit, S, { name: id, more: MORE }); own.push(...n.own); g.add(n.group);   // on hold till it stands (kit/index.js ready)
    for (const q of stood.near(S, id)) { g.add(q); await ctx.breathe(); } const left = await marksOf(w, kit); if (left) { own.push(...left.own); g.add(left.mesh); await ctx.breathe(); }
    // what is paved or planted takes the shadow and the lamps itself: the sheets that lay them on the land leave it out
    const back = inWorld(), onLand = (x, z) => ctx.land.at(x, z), sheet = { step: 1.25, skip: paved.map((r) => { const q = toWorld(place, r.x, r.z); return { x: q[0], z: q[1], w: r.w, d: r.d, yaw: Math.PI / 2 - place.heading * Math.PI / 180 }; }) };
    g.add(back); back.add(S.ground(onLand, kit.light, sheet), S.pools(onLand, kit.light, sheet)); g.visible = false; group.add(g); for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };
  return { group, far: away.group, near, footprints: feet, tick: null, dispose() { green.dispose(); own.forEach((o) => o.dispose()); }, stats: { tris: Math.round([...w.of.values()].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0) + stood.tris) } };
};
export const MODULES = Object.fromEntries(Object.keys(STORES).map((id) => [id, async () => ({ build: build(id) })]));
