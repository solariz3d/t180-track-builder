// app/home/world/areas/town_streets/index.js: THE TOWN AT THE TOP OF THE RING, its main street built and its houses still to come: what lies and stands along the streets that outside/town_line.js lays. What build() is
// given and what it returns: ../index.js. street.js the main street; fronts.js its shops; saloon.js the one drawn closest, and worn.js what it wears; left.js what stands about; afar.js all of it once more, plainly, for the far version; things.js signs, lots, landmarks; lots.js where the lots are. It wears what the stops wear (../stops/parts.js).
// Its place is town_line.js PLACE, the site's middle and heading, so its own frame is town_line.js own(s, d)
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { ROADS } from '../../outside/network.js';
import { meetsAt } from '../../hub/roads_joins.js';
import { SITE, PLACE, ENDS, MAIN, TOWN_MOUTHS, own } from '../../outside/town_line.js';
import { yawOf, toWorld, toLocal } from '../plan.js';
import { dressSoon } from '../stops/parts.js';
import { Town, mainStreet, furniture, stands } from './street.js';
import { signs, lime, stakes, landmarks, truck } from './things.js';
import { shops } from './fronts.js';
import { left } from './left.js';
import { fromAfar } from './afar.js';
import { WORN } from './worn.js';

const RAISE = 0.0006, LAMPS = 7, HEAD = [MAIN.half - 1.05, 7.4];   // the road is lifted toward the eye by so much a metre (landdraw.js roadLift), and this with it; the street's lamps (roadside/place.js), for what the roadside does not light itself: how far out and how high their heads hang

const SPILL = [[-10.2, 18], [-10.2, 37], [-10.2, 82], [-10.2, 121], [9.6, 137]];   // [s, d]: what falls out of the lit shops onto the pavement, where no street lamp stands
const PARKED = [[1, 'green'], [4, 'sky'], [9, 'cream'], [17, 'red'], [27, 'mustard'], [33, 'teal']];   // who is in town: which bay (street.js stands), what colour

const road = (name) => ROADS.find((r) => r.name === name);
// a road's end, own frame: the place `far` metres back from it, `out` metres past its tar on the right of whoever drives up to it, and the turn that faces them
function beside(R, end, far, out) { const p = end ? [...R.p].reverse() : R.p; let i = 1, s = 0, l = 0; for (; i < p.length; i++) { l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (s + l >= far) break; s += l; }
  const a = p[i - 1], b = p[i], t = (far - s) / l, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = R.w / 2 + out, at = toLocal(PLACE, a[0] + (b[0] - a[0]) * t + u[1] * v, a[1] + (b[1] - a[1]) * t - u[0] * v), to = toLocal(PLACE, PLACE.x + u[0], PLACE.z + u[1]); return { at, turn: Math.atan2(to[0], to[1]) }; }
const stops = () => TOWN_MOUTHS.flatMap(({ road: name, r }) => [0, 1].flatMap((end) => { const R = road(name), on = meetsAt(R, end, ROADS); if (!on || on.closed && on.name !== 'rim road') return []; const { at, turn } = beside(R, end, on.w / 2 + r + 1, 0.9); return [{ x: at[0], z: at[1], turn }]; }));

export async function build(ctx, place, kit) {
  const group = new THREE.Group(), feet = [{ ...ends(0), w: 98, d: 272 }, { ...ends(224), w: 350, d: 200 }]; if (!kit) return { group, footprints: [], dispose() {} };
  function ends(s) { const [x, z] = own(s, s ? 100 : 93); return { x, z }; }
  const ground = ctx.land.local(place), plane = (x, z) => SITE.slope[0] * x + SITE.slope[1] * z, big = new Town(plane, ground), small = new Town(plane, ground), plain = new Town(plane, ground), local = (q) => toLocal(place, ...q), world = (x, y, z) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; };
  // the board stands on the left of whoever turns in from the ring, so it faces them past the bend's outside
  const entry = beside(road('town, in from the ring'), 0, 40, 5), far = { tower: { at: local(ENDS.tower.at) }, round: { at: local(ENDS.round.at) }, board: { at: entry.at, turn: entry.turn + Math.PI } }; feet.push(...[far.tower, far.round, far.board].map(({ at: [x, z] }) => ({ x, z, r: 8 })));
  // the town's shapes are worked out once and kept (kept/tape.js)
  const tape = ctx.tapes ? await ctx.tapes.open('place-town', [import.meta.url]) : null, all = [big, small, plain]; for (const w of all) w.tape = tape;
  fromAfar(plain, far); await ctx.breathe(); mainStreet(big); await ctx.breathe(); lime(big); landmarks(big, far); await ctx.breathe(); signs(small, stops()); await ctx.breathe(); stakes(small); furniture(small); await ctx.breathe(); await shops(big, small, () => ctx.breathe()); left(small); await ctx.breathe();
  { const at = stands(); for (const [i, paint] of PARKED) { const [x, z, turn] = at[i % at.length]; small.at(x, 0.05, z, turn, () => truck(small, paint)); await ctx.breathe(); } }
  for (const w of all) w.tape = null; if (tape) tape.end(ctx.breathe);

  const step = (MAIN.to - MAIN.from) / LAMPS, lamps = Array.from({ length: LAMPS }, (_, i) => own(HEAD[0], MAIN.from + (i + 0.5) * step)).map(([x, z]) => ({ at: world(x, plane(x, z) + HEAD[1], z), power: 9, reach: 21, colour: [1, 0.78, 0.5] })).concat(SPILL.map(([s, d]) => { const [x, z] = own(s, d); return { at: world(x, plane(x, z) + 2.9, z), power: 3.4, reach: 13, colour: [1, 0.62, 0.3] }; })), mid = own(0, 93);
  const S = kit.shadow({ center: world(mid[0], plane(...mid) + 3, mid[1]), radius: 150, size: 2048, lamps }), own_ = [], away = await dressSoon(ctx.breathe, plain, kit, S, { far: true, name: 'town' }); own_.push(...away.own); await ctx.breathe();
  const near = async () => { S.hold = true; const g = new THREE.Group();   // on hold till it stands (kit/index.js ready), and its shadow is taken at its own height, not where tick has lifted it to
    for (const [w, name] of [[big, 'town'], [small, 'town-small']]) { const n = await dressSoon(ctx.breathe, w, kit, S, { name, more: WORN }); own_.push(...n.own); g.add(n.group); await ctx.breathe(); }
    const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); g.add(back); back.add(S.ground((x, z) => ctx.land.at(x, z), kit.light, { step: 2.5 }));
    g.visible = false; group.position.y = place.y; group.add(g); for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };
  const eye = new THREE.Vector3(), tick = (dt, { camera }) => { eye.setFromMatrixPosition(camera.matrixWorld); const [x, z] = toLocal(place, eye.x, eye.z), d = Math.hypot(Math.max(0, Math.abs(x) - 266), eye.y - place.y, Math.max(0, Math.abs(z) - 139)), y = place.y + Math.min(1.2, RAISE * d); if (Math.abs(y - group.position.y) > 0.01) { group.position.y = y; group.updateMatrixWorld(true); } };
  const count = (w) => [...w.of.values()].flat().reduce((s, q) => s + q.attributes.position.count / 3, 0);
  return { group, far: away.group, near, footprints: feet, tick, dispose() { own_.forEach((o) => o.dispose()); }, stats: { tris: Math.round(count(big) + count(small)), afar: Math.round(count(plain)) } };
}
