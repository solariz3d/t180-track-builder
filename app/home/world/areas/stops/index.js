// app/home/world/areas/stops/index.js: THE STOPS ALONG THE RIM ROAD: three filling stations and a motel, each on the flat ground the network cut for it (outside/network.js FLATS), and VISITORS on the narrow way.
// Nobody goes inside; one drives in at one mouth, round, and out at the other. The shapes are west.js, town.js, east.js and motel.js, put together by parts.js.
// They come in by the areas' own loader (../index.js) as a second list, after the areas: STOPS is their plan, ORDER the order, MODULES what builds each.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { FLATS } from '../../outside/network.js';
import { yawOf, toWorld } from '../plan.js';
import { Works, dressSoon } from './parts.js';
import { ROADS } from '../../outside/network.js';
import { standing } from '../../props/index.js';
import { marksOf } from '../../props/marks.js';
import { YARDS, yardSoon, yardMesh } from '../../hub/roads_yards.js';
import { PLACES as STORES, MODULES as STORE_MODULES } from '../stores/index.js';

const NAMED = { gaswest: 'station west', gastown: 'station town', gaseast: 'station east', motel: 'motel' };
export const STOPS = Object.fromEntries(Object.entries(NAMED).map(([key, name]) => { const f = FLATS.find((q) => q.name === name); if (!f) throw new Error(`the network has no flat ground called "${name}"`);
  return [key, { x: f.x, z: f.z, y: f.y, heading: f.heading, w: f.w, d: f.d, footprint: { w: f.w, d: f.d, cx: 0, cz: 0 }, swap: 420 }]; }));
// VISITORS, on the narrow way between the rim road and the cave: level ground close beside that road (0.44 m of rise in 90 x 60 m). The network has no flat of its own for it yet: this row
// stands until the roads are laid anew and the ground is cut for it, and then it goes into NAMED with the rest. Its floor is thick enough to stand on the sand as it lies
STOPS.visitors = { x: 1375, z: -1794, y: 5.05, heading: -116.5, w: 90, d: 60, footprint: { w: 90, d: 60, cx: 0, cz: 0 }, swap: 420 };
Object.assign(STOPS, STORES);   // the four green stores are places of the same kind, built by a folder of their own (../stores)
export const ORDER = Object.keys(STOPS);

// WHAT STANDS ROUND A STOP is a file of its own beside it (west_more.js and so on): more(works, ground) puts it down in the same metres, on the court or past its edge, and returns
//   { lamps, paved, feet, live }   ground(x, z): the land's height there, over the court's. paved [{ x, z, w, d }]: a floor laid over the land. feet [{ x, z, w, d }]: ground it stands on past the flat, kept clear of bushes and stones.
//   live: async (kit, S) => ({ group, tick(dt), own })   for what moves; it stands in the stop's own frame and is only there near by. A place can hold 12 lamps in all.
// THE FAR VERSION of a stop with such a file is the plain set its Works keeps by itself (parts.js, NEAR AND FAR); visitors.js, which has none, chooses its own far pieces by hand.
// Both may be async: rest(), their last argument, hands the frame back between two things put down, and nothing else may be under way then (no w.at, no w.fine).
// make() may also return feet and live; fine: a second Works, for what only the full version has; stand(kit, S, { far }) => ({ group, own }): pieces with materials of their own, asked for once for each version
// THINGS FROM BLENDER stand in w as they do in any place (../../props/index.js: put, stand, mark, prints), and what a stop's houses and floors are made of is build.js. w.ground(x, z) is the land there, or the top
// of a floor() laid over it.
// make(works, ground) puts the place down and returns { lamps: [{ at, power, reach, colour }], paved: [{ x, z, w, d }] } in its own metres: its lights, and the floors it lays over the land
const build = (key, load, fill) => async (ctx, place, kit) => {
  const group = new THREE.Group(), feet = [{ x: 0, z: 0, w: place.w, d: place.d }]; if (!kit) return { group, footprints: [], tick: null, dispose() {} };
  const { make } = await load(), { more } = fill ? await fill() : { more: () => ({}) }, tape = ctx.tapes ? await ctx.tapes.open(`stop-${key}`, [import.meta.url]) : null, w = new Works({ plain: !!fill, tape, later: true }), rest = () => w.settle(ctx.breathe), high = (x, z) => { const q = toWorld(place, x, z); return ctx.land.at(q[0], q[1]) - place.y; }, made = (w.stands = [], w.floors = [], w.ground = (x, z) => { const f = w.floors.find((q) => Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2); if (f) return f.y - 0.045; const q = toWorld(place, x, z); return ctx.land.floorAt(q[0], q[1]) - place.y; }, await make(w, high, rest)), { lamps = [], paved = [] } = made; await rest();
  const set = { live: made.live, ...(await more(w, high, rest)) }; await rest(); feet.push(...(made.feet || [])); lamps.push(...(set.lamps || [])); paved.push(...(set.paved || [])); feet.push(...(set.feet || [])); let move = null; w.tape = null; if (made.fine) made.fine.tape = null; if (tape) tape.end(ctx.breathe); await ctx.breathe();
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, S = kit.shadow({ center: world(0, 4, 0), radius: Math.max(...feet.map((f) => Math.hypot(Math.abs(f.x) + f.w / 2, Math.abs(f.z) + f.d / 2))) + 4, size: 2048, lamps: lamps.map(({ at, ...l }) => ({ at: world(...at), ...l })) });
  // a yard that is one with its road (make's yard: its name there), the same from near and from afar
  const own = []; if (made.yard) { const yard = YARDS[made.yard], tar = await yardSoon({ yard, place, road: ROADS.find((r) => r.name === yard.on), land: ctx.land }, ctx.breathe);   // (in one go it held the picture up for 78 ms)
    const laid = yardMesh({ made: tar, light: ctx.light, own, name: `stop-${key}-yard` }); group.add(laid); await ctx.breathe(); }
  const stood = w.stands.length ? await standing(w, kit, ctx.breathe) : null;
  const away = await dressSoon(ctx.breathe, w, kit, S, { far: true, name: key }); own.push(...away.own); group.add(away.group); if (made.stand) { const t = made.stand(kit, S, { far: true }); own.push(...t.own); away.group.add(t.group); } await ctx.breathe();
  const near = async () => { S.hold = true; const g = new THREE.Group(), n = await dressSoon(ctx.breathe, w, kit, S, { name: key });   // on hold till it stands (kit/index.js ready)
    own.push(...n.own); g.add(n.group); if (stood) for (const q of stood.near(S, key)) { g.add(q); await ctx.breathe(); } const left = await marksOf(w, kit); if (left) { own.push(...left.own); g.add(left.mesh); await ctx.breathe(); } if (made.fine) { const q = await dressSoon(ctx.breathe, made.fine, kit, S, { name: `${key}-fine` }); own.push(...q.own); g.add(q.group); } if (made.stand) { const t = made.stand(kit, S); own.push(...t.own); g.add(t.group); (S.later = S.later || []).push(t.group); } await ctx.breathe(); if (set.live) { const l = await set.live(kit, S); g.add(l.group); own.push(...(l.own || [])); move = l.tick; }
    const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); g.add(back);
    // what is paved takes the shadow and the lamps itself, so the sheets that lay them on the land lay nothing there (skip). They lie on the land as it is: sunk under a
    // floor, a sheet goes under the land beside the floor too wherever one of its triangles crosses the floor's edge, and the light on the sand ends in steps
    const onLand = (x, z) => ctx.land.at(x, z), sheet = { step: 1.25, skip: paved.map((r) => { const q = toWorld(place, r.x, r.z); return { x: q[0], z: q[1], w: r.w, d: r.d, yaw: Math.PI / 2 - place.heading * Math.PI / 180 }; }) };
    back.add(S.ground(onLand, kit.light, sheet)); if (lamps.length) back.add(S.pools(onLand, kit.light, sheet)); g.visible = false; group.add(g);
    for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };   // what wears a material of its own throws a shadow too, once it stands
  return { group, far: away.group, near, footprints: feet, tick: set.live ? (dt) => { if (move) move(dt); } : null, dispose() { own.forEach((o) => o.dispose()); }, stats: { tris: Math.round([...w.of.values(), ...(made.fine ? made.fine.of.values() : [])].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0)) } };
};
export const MODULES = Object.fromEntries(Object.entries({ gaswest: [() => import('./west.js'), () => import('./west_more.js')], gastown: [() => import('./town.js'), () => import('./town_more.js')],
  gaseast: [() => import('./east.js'), () => import('./east_more.js')], motel: [() => import('./motel.js'), () => import('./motel_more.js')], visitors: [() => import('./visitors.js')] }).map(([k, [load, fill]]) => [k, async () => ({ build: build(k, load, fill) })]).concat(Object.entries(STORE_MODULES)));
