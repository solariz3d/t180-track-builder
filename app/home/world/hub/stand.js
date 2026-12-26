// app/home/world/hub/stand.js: THE HUB'S BUILDING, STANDING BY ITSELF, for a desert drawn without the hub's room: the track builder's (app/preview/worldview.js).
// The same parts from the same files as the hub's own (themes/solar_carpark.js), in the one light the desert has. Not here: the cars, their turntables and the
// lamps over them, which are the room's, and the walk.
//
//   const hub = openHub({ renderer, scene, toSun, cars })      at once; before the desert, whose ground asks it for its shadow and for how far out it reaches
//     hub.ground                      for buildDesert: { hubSun, hubAir, hubEdge, hubBack }
//     await hub.build({ breathe, compile })   makes it, a part at a time, builds its shaders and its shadow, then puts it into the scene
//     hub.dispose()                   everything given back, also while it is built
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { hubSizes } from './sizes.js';
import { createSun } from './sun.js';
import { createMaterials } from './materials.js';
import { grainOf } from '../kit/surface.js';
import * as shell from './shell.js';
import * as roof from './roof.js';
import * as roads from './roads.js';
import * as speakers from './speakers.js';
import * as garden from './garden.js';
import { hubEndsAt } from './garden_wild_grow.js';
import { freeze } from '../still.js';

export const CARS = 14;   // how many the ring is built for where nobody says: up to 13 it is one size, and it grows a little with each one more
const KEY = 't180.hub.cars', PARTS = { shell, roof, roads, speakers };
/** how many cars the hub was last built for, as it left it (world.js), so the builder's is the same size */
export const carsLast = () => { try { const n = Number(localStorage.getItem(KEY)); return Number.isInteger(n) && n > 0 ? n : CARS; } catch (e) { return CARS; } };
export const carsAre = (n) => { try { localStorage.setItem(KEY, String(n)); } catch (e) { /* a private window: the builder takes CARS */ } };

export function openHub({ renderer, scene, toSun, cars = carsLast() }) {
  const S = hubSizes(cars), ctx = { renderer, scene, N: cars, toSun }, sun = createSun(ctx, S), group = new THREE.Group(), freed = [() => sun.dispose()]; group.name = 'hub';
  let gone = false; hubEndsAt(S.lower.r1);   // the desert's plants keep off it
  const build = async ({ breathe, compile }) => {
    const mats = createMaterials(sun), base = new URL('../assets/kit/', import.meta.url), r = await fetch(new URL('surfaces.json', base)); if (!r.ok) throw new Error(`surfaces.json answered ${r.status}`);
    const scan = grainOf({ base, table: await r.json(), name: 'concrete' }); freed.push(() => scan.dispose()); await scan.ready; mats.scan = { concrete: scan.at }; if (gone) return;
    const parts = {}, put = (p) => { group.add(p.group); freed.push(() => p.dispose()); return p; };
    // a part that comes in steps lets the page have its turn between them
    const made = async (part, ...more) => { if (!part.steps) return part.build(ctx, S, mats, ...more); const it = part.steps(ctx, S, mats, ...more); for (;;) { const r = it.next(); if (r.done) return r.value; await breathe(); } };
    for (const n in PARTS) { parts[n] = put(await made(PARTS[n])); await breathe(); if (gone) return; }
    parts.garden = put(await made(garden, [...parts.shell.troughs, ...parts.roof.troughs])); await breathe(); if (gone) return;
    await parts.garden.ready; if (gone) return;
    // the floor, in the shell's concrete: the hub's own carries the bays' lamps (floor.js), and there are none here
    const disc = new THREE.Mesh(new THREE.CircleGeometry(S.edge + 0.35, 192).rotateX(-Math.PI / 2), mats.concreteMat((P) => [P.x, P.z], 1, false)); disc.name = 'hub-floor'; disc.position.y = S.floor; disc.userData.noShadow = true; group.add(disc);
    freed.push(() => { disc.geometry.dispose(); disc.material.dispose(); });
    group.traverse((o) => { if (o.material && !o.material.name) o.material.name = o.name || 'hub'; });   // so a slow shader can be told by its name
    group.updateMatrixWorld(true); for (const p of Object.values(parts)) sun.cast(p.group, p.footprints);
    await compile(group); if (gone) return; await sun.start(); if (gone) return;
    scene.add(group); freeze(group); };
  const dispose = () => { if (gone) return; gone = true; group.removeFromParent(); for (const f of freed.reverse()) f(); };
  return { ground: { hubSun: sun.sunAt, hubAir: sun.takeDust, hubEdge: S.gate.r1, hubBack: S.back.a }, build, dispose, group };
}
