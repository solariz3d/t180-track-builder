// app/home/world/areas/gooseneck/index.js: WHAT STANDS ALONG THE GOOSENECK (outside/gooseneck_line.js lays the road): the airfield's south gate, the old boat in the bend, the plane at the end
// of the short arm. Three places of the plan with one build, told apart by name. What build() is given and what it returns: ../index.js. Dressed by the stops' own hands
// (../stops/parts.js); shapes.js has the three shapes those lack
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { ISLAND } from '../../outside/gooseneck_line.js';
import { yawOf, toWorld, toLocal } from '../plan.js';
import { Works, dressSoon } from '../stops/parts.js';
import { meshMaterial } from '../lines/index.js';
import { gate } from './gate.js';
import { boat } from './boat.js';
import { plane } from './plane.js';

const RAISE = 0.0006;   // the road is lifted toward the eye by so much a metre (landdraw.js roadLift), and what stands on it with it
const MAKE = { goose_gate: { make: gate, name: 'gate', radius: 44, high: 4 }, goose_boat: { make: boat, name: 'boat', radius: 17, high: 5 }, goose_plane: { make: plane, name: 'plane', radius: 21, high: 3 } };

// the wire between a fence's feet: one sheet along them, its diamonds told by its own metres
function wire(ctx, lines, high) {
  const p = [], uv = [], ix = []; for (const feet of lines) { let s = 0; feet.forEach(([x, y, z], i) => { if (i) s += Math.hypot(x - feet[i - 1][0], y - feet[i - 1][1], z - feet[i - 1][2]); const n = p.length / 3; p.push(x, y + 0.05, z, x, y + high, z); uv.push(s, 0, s, high); if (i) ix.push(n - 2, n, n - 1, n, n + 1, n - 1); }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, meshMaterial({ THREE, TSL, light: ctx.light })); mesh.name = 'gate-wire'; mesh.userData.noShadow = true; return mesh;
}

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), it = MAKE[place.name], feet = [{ x: 0, z: 0, r: place.footprint.r }]; if (!kit) return { group, footprints: [], dispose() {} };
  const ground = ctx.land.local(place), tape = ctx.tapes ? await ctx.tapes.open(`place-${place.name}`, [import.meta.url]) : null, big = new Works({ tape, later: true }), small = new Works({ tape, line: big.line }), rest = () => big.settle(ctx.breathe), world = ([x, y, z]) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };
  const made = await it.make(big, small, { rest, ground, local: (q) => toLocal(place, ...q), island: ISLAND }); await rest(); big.tape = small.tape = null; if (tape) tape.end(ctx.breathe); await ctx.breathe();
  const S = kit.shadow({ center: world([0, it.high, 0]), radius: it.radius, size: 2048, lamps: made.lamps.map((l) => ({ ...l, at: world(l.at), colour: l.colour || [1, 0.78, 0.5] })) }), own = [], away = await dressSoon(ctx.breathe, big, kit, S, { far: true, name: it.name }); own.push(...away.own); await ctx.breathe();
  const near = async () => { S.hold = true; const g = new THREE.Group();   // on hold till it stands (kit/index.js ready), and its shadow is taken at its own height, not where tick has lifted it to
    for (const [w, name] of [[big, it.name], [small, `${it.name}-small`]]) { const n = await dressSoon(ctx.breathe, w, kit, S, { name }); own.push(...n.own); g.add(n.group); await ctx.breathe(); }
    if (made.wires) { const m = wire(ctx, made.wires, made.high); own.push(m.geometry, m.material); g.add(m); }
    const back = new THREE.Group(), at = (x, z) => ctx.land.at(x, z); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); g.add(back); back.add(S.ground(at, kit.light), S.pools(at, kit.light));
    g.visible = false; group.position.y = place.y; group.add(g); for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };
  // what lies on the road goes up with it; the boat and the plane stand beside it, on the land
  const eye = new THREE.Vector3(), tick = (dt, { camera }) => { if (it.make !== gate) return; eye.setFromMatrixPosition(camera.matrixWorld); const y = place.y + Math.min(1.2, RAISE * Math.hypot(eye.x - place.x, eye.y - place.y, eye.z - place.z)); if (Math.abs(y - group.position.y) > 0.01) { group.position.y = y; group.updateMatrixWorld(true); } };
  const count = (w) => [...w.of.values()].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0);
  return { group, far: away.group, near, footprints: feet, tick, dispose() { own.forEach((o) => o.dispose()); }, stats: { tris: Math.round(count(big) + count(small)), afar: Math.round(count(big)), shut: made.shut } };
}
