// app/home/world/areas/circuit_view/index.js: THE STAND THAT LOOKS AT THE NEEDLE, on the western shoulder of the race circuit's shelf: from its seats one sees a car come over the stone arch, go
// round the free tower and come back in under it. The shapes: stand.js. Every position, the ground it asks for and the way up: layout.js. What build() is given and returns: ../index.js.
//
// ITS LIGHT BY NIGHT is for the seats and the steps only: the lamps hang behind the roof's front board and look back at the rows, those along the way up are hooded and knee-high.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { toLocal, toWorld } from '../plan.js';
import { dress } from '../circuit_pits/hands.js';
import * as L from './layout.js';
import { near as shapes, far as masses, wayLine } from './stand.js';

const THIN = /aisle|flag|lamp|guide/;   // finer than the grain of the place's shadow picture: they take it and throw none

export async function build(ctx, place, kit) {
  const group = new THREE.Group(); if (!kit) return { group, footprints: [], tick: null, dispose() {}, stats: { tris: 0 } };
  const own = [], line = wayLine(place, toLocal), ground = ctx.land.local(place), stats = { tris: 0, near: 0 };
  const wf = masses(line), away = dress(wf, kit, null, { far: true, name: 'circuit-view' }); own.push(...away.own); stats.tris = wf.tris; await ctx.breathe();
  const world = ([x, y, z]) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };

  const near = async () => { const g = new THREE.Group(), made = await shapes(ctx.breathe, { line, ground }); if (!ctx.alive()) return null;
    const over = [-1.7, 0, 1.7].map((b) => { const [x, z] = L.spot(b * L.STEP, 6.5); return { at: world([x, 7.4, z]), power: 1.5, reach: 24, colour: [1, 0.93, 0.8] }; }), low = made.guides.slice(0, 9).map((p) => ({ at: world([p.x, p.y + 1.1, p.z]), power: 1.1, reach: 9, colour: [1, 0.76, 0.46] }));
    const S = kit.shadow({ center: world([-14, -4, 6]), radius: 74, size: 2048, lamps: [...over, ...low] }), once = dress(made.w, kit, S, { name: 'circuit-view' }); own.push(...once.own); g.add(once.group); stats.near = made.w.tris; S.hold = true; await ctx.breathe();   // on hold till it stands (kit/index.js ready)
    for (const c of made.copies) { const d = dress(c.w, kit, S, { name: `circuit-view-${c.name}`, places: c.places, cast: !THIN.test(c.name) }); own.push(...d.own); g.add(d.group); stats.near += c.w.tris * c.places.length; await ctx.breathe(); }
    g.visible = false; group.add(g); S.hold = false; await kit.ready(); return g; };

  const legs = line.slice(1).flatMap((b, k) => { const a = line[k], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 6); return Array.from({ length: n }, (_, i) => ({ x: a[0] + (b[0] - a[0]) * (i + 0.5) / n, z: a[2] + (b[2] - a[2]) * (i + 0.5) / n, r: 4 })); });
  return { group, far: away.group, near, footprints: [{ x: L.PAD.x, z: L.PAD.z, w: L.PAD.w + 6, d: L.PAD.d + 6 }, ...legs], tick: null, dispose() { own.forEach((o) => o.dispose()); }, stats };
}
