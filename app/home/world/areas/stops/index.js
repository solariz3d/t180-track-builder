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

// make(works) puts the place down and returns { lamps: [{ at, power, reach, colour }], paved: [{ x, z, w, d }] } in its own metres: its lights, and the floors it lays over the land
const build = (key, load) => async (ctx, place, kit) => {
  const group = new THREE.Group(), feet = [{ x: 0, z: 0, w: place.w, d: place.d }]; if (!kit) return { group, footprints: [], tick: null, dispose() {} };
  const { make } = await load(), w = new Works(), { lamps = [], paved = [] } = make(w); await ctx.breathe();
  const world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, S = kit.shadow({ center: world(0, 4, 0), radius: Math.hypot(place.w, place.d) / 2 + 4, size: 2048, lamps: lamps.map(({ at, ...l }) => ({ at: world(...at), ...l })) });
  const own = [], away = dress(w, kit, S, { far: true, name: key }); own.push(...away.own); group.add(away.group); await ctx.breathe();
  const near = async () => { const g = new THREE.Group(), n = dress(w, kit, S, { name: key }); own.push(...n.own); g.add(n.group); await ctx.breathe();
    const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); g.add(back);
    // what is paved takes the shadow and the lamps itself, so the sheets that lay them on the land go down under it, sinking from its edge inward
    const a = place.heading * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), under = (x, z) => { const dx = x - place.x, dz = z - place.z, u = dx * s - dz * c, v = dx * c + dz * s; let deep = 0;
      for (const r of paved) deep = Math.max(deep, Math.min(r.w / 2 - Math.abs(u - r.x), r.d / 2 - Math.abs(v - r.z))); return ctx.land.at(x, z) - Math.min(1, deep / 1.5) * 0.7; };
    back.add(S.ground(under, kit.light, { step: 1.25 })); if (lamps.length) back.add(S.pools(under, kit.light, { step: 1.25 })); g.visible = false; group.add(g); await kit.ready(); return g; };
  return { group, far: away.group, near, footprints: feet, tick: null, dispose() { own.forEach((o) => o.dispose()); }, stats: { tris: Math.round([...w.of.values()].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0)) } };
};
export const MODULES = Object.fromEntries(Object.entries({ gaswest: () => import('./west.js'), gastown: () => import('./town.js'), gaseast: () => import('./east.js'), motel: () => import('./motel.js') }).map(([k, load]) => [k, async () => ({ build: build(k, load) })]));
