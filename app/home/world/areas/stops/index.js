// app/home/world/areas/stops/index.js: THE STOPS ALONG THE RIM ROAD: three filling stations and a motel, each on the flat ground the network cut for it (outside/network.js FLATS).
// Nobody goes inside; one drives in at one mouth, round, and out at the other. The shapes are west.js, town.js, east.js and motel.js, put together by parts.js.
// They come in by the areas' own loader (../index.js) as a second list, after the areas: STOPS is their plan, ORDER the order, MODULES what builds each.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { FLATS } from '../../outside/network.js';
import { yawOf, toWorld } from '../plan.js';
import { Works, dress } from './parts.js';

const NAMED = { gaswest: 'station west', gastown: 'station town', gaseast: 'station east', motel: 'motel' };
export const STOPS = Object.fromEntries(Object.entries(NAMED).map(([key, name]) => { const f = FLATS.find((q) => q.name === name); if (!f) throw new Error(`the network has no flat ground called "${name}"`);
  return [key, { x: f.x, z: f.z, y: f.y, heading: f.heading, w: f.w, d: f.d, footprint: { w: f.w, d: f.d, cx: 0, cz: 0 }, swap: 420 }]; }));
export const ORDER = Object.keys(NAMED);

// WHAT STANDS ROUND A STOP is a file of its own beside it (west_more.js and so on): more(works, ground) puts it down in the same metres, on the court or past its edge, and returns
//   { lamps, paved, feet, live }   ground(x, z): the land's height there, over the court's. paved [{ x, z, w, d }]: a floor laid over the land. feet [{ x, z, w, d }]: ground it stands on past the flat, kept clear of bushes and stones.
//   live: async (kit, S) => ({ group, tick(dt), own })   for what moves; it stands in the stop's own frame and is only there near by. A place can hold 12 lamps in all.
// make(works) puts the place down and returns { lamps: [{ at, power, reach, colour }], paved: [{ x, z, w, d }] } in its own metres: its lights, and the floors it lays over the land
const build = (key, load, fill) => async (ctx, place, kit) => {
  const group = new THREE.Group(), feet = [{ x: 0, z: 0, w: place.w, d: place.d }]; if (!kit) return { group, footprints: [], tick: null, dispose() {} };
  const { make } = await load(), { more } = await fill(), w = new Works(), { lamps = [], paved = [] } = make(w); await ctx.breathe();
  const set = more(w, (x, z) => { const q = toWorld(place, x, z); return ctx.land.at(q[0], q[1]) - place.y; }); lamps.push(...(set.lamps || [])); paved.push(...(set.paved || [])); feet.push(...(set.feet || [])); let move = null; await ctx.breathe();
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, S = kit.shadow({ center: world(0, 4, 0), radius: Math.max(...feet.map((f) => Math.hypot(Math.abs(f.x) + f.w / 2, Math.abs(f.z) + f.d / 2))) + 4, size: 2048, lamps: lamps.map(({ at, ...l }) => ({ at: world(...at), ...l })) });
  const own = [], away = dress(w, kit, S, { far: true, name: key }); own.push(...away.own); group.add(away.group); await ctx.breathe();
  const near = async () => { const g = new THREE.Group(), n = dress(w, kit, S, { name: key }); own.push(...n.own); g.add(n.group); await ctx.breathe(); if (set.live) { const l = await set.live(kit, S); g.add(l.group); own.push(...(l.own || [])); move = l.tick; }
    const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); g.add(back);
    // what is paved takes the shadow and the lamps itself, so the sheets that lay them on the land lay nothing there (skip). They lie on the land as it is: sunk under a
    // floor, a sheet goes under the land beside the floor too wherever one of its triangles crosses the floor's edge, and the light on the sand ends in steps
    const onLand = (x, z) => ctx.land.at(x, z), sheet = { step: 1.25, skip: paved.map((r) => { const q = toWorld(place, r.x, r.z); return { x: q[0], z: q[1], w: r.w, d: r.d, yaw: Math.PI / 2 - place.heading * Math.PI / 180 }; }) };
    back.add(S.ground(onLand, kit.light, sheet)); if (lamps.length) back.add(S.pools(onLand, kit.light, sheet)); g.visible = false; group.add(g); await kit.ready(); return g; };
  return { group, far: away.group, near, footprints: feet, tick: set.live ? (dt) => { if (move) move(dt); } : null, dispose() { own.forEach((o) => o.dispose()); }, stats: { tris: Math.round([...w.of.values()].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0)) } };
};
export const MODULES = Object.fromEntries(Object.entries({ gaswest: [() => import('./west.js'), () => import('./west_more.js')], gastown: [() => import('./town.js'), () => import('./town_more.js')],
  gaseast: [() => import('./east.js'), () => import('./east_more.js')], motel: [() => import('./motel.js'), () => import('./motel_more.js')] }).map(([k, [load, fill]]) => [k, async () => ({ build: build(k, load, fill) })]));
