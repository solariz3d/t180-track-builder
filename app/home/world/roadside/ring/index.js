// app/home/world/roadside/ring/index.js: THE RING BEFORE THE HUB: the loop in its water, the hub's own pool and all that is planted along the drive, put into the world.
//
//   openRing({ land, hubEdge, hubBack }) -> { group, over, build, look, place, footprints, dispose }       hubEdge: the furthest out the hub's own wall and gate reach, m
//     over(shadeOf, U)   the land's shade with the loop's shadow in it, (P) -> vec2(sun, sky), for everything that stands in the open: road, sand, plants, rails. The loop and its
//                        water work out their own, so build() is given the shade without it
//     build({ kit, light, heads, compile, breathe, clear, parent, cars })    the loop first, then the green. Each is made with frames between, its shaders built off the frame, and only then
//                        shown. light: the desert's { U, lit, fog, shadeOf, skyOf }. heads: where the street lamps shine from, or a promise of it: only the green waits for them. clear(rec): takes the wild plants from under footprints. No kit: the loop alone
//                        cars: { list, shape(id), note } from the world (cars.js makeCars): the three cars in the loop, cut once it stands. None given: the loop stays empty
//                        unseen(ball, show): calls show() once the ball may be seen (areas/arrive.js), a promise; what show() gives back is a promise that all of it is done; left out, at once. name: for the log
//     look(eye)          once a frame: which of its versions is drawn
//     place, footprints  its pools, as an area says what it stands on
//   poolSolids(hubEdge) -> [solid]     the pool round the hub's foot, the channels beside the drive and the aqueduct's end, for the one who walks (walk/walker.js; the hub's theme hands them on). Pure
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { PATH } from '../../outside/land.js';
import { freeze, stand as settle } from '../../still.js';
import { LEVEL, frameOf, ringShade } from './marble.js';
import { PLAN, footOf, rills } from './pools.js';
import { fallPlan, fallSolids } from '../../areas/aqueduct/fall.js';
import { makeRing, ringSteps } from './loop.js';
import { makeCars } from './cars.js';
import { makeBeds, frame } from './beds.js';
import { dimOn } from './meet.js';
import { roundHubPlaces } from './round_hub.js';
import { makeShadow } from '../../kit/shadow.js';

const SHADE = [600, 900], GREEN = { d: 180, r: 262, away: 900 };   // m: how far from the loop its shadow is still asked for, fading between the two; the middle of the planting, out along the drive, how far its own shadow picture reaches, and from how far off its trees are the farms' far ones

// the loop, and what is planted along the drive, as the eye in the hub sees them through the gate. The pool and the beds round the hub's own foot are on every side of him, and no turn would ever hide them;
// but they come with these: the pool, its jets and its beds are before every eye in the hub, whichever way it looks. So both are asked for as a ball round the hub that reaches as far as they do: with the loop's own ball the jets stood there at one stroke
const LOOP_SEEN = 62, GREEN_SEEN = 355, SEEN_NEAR = 90;   // m round the loop's middle; round the hub's; and from how near it comes in at once

const DRIVE_AT = { d: 262, r: 55 };   // m: the middle of the drive's own shadow picture and how far it reaches: from the loop's to the drive's far end

export function openRing({ land, hubEdge = 0, hubBack = null }) {
  if (!land || typeof land.at !== 'function') throw new Error('ring: needs the land');
  const { Fn, float, vec2, uniform, length, smoothstep, mix } = TSL, stands = uniform(0).setGroup(TSL.renderGroup), foot = footOf(hubEdge), [ax, , az] = frameOf().place([PLAN.at, 0, 0]), group = new THREE.Group(), made = [], [gx, gz] = frame.place(GREEN.d, 0); let loop = null, green = null, away = false, gone = false; group.name = 'desert-ring';
  // three pictures from the sun: one close round the loop and one along the drive beyond it, both 5 cm to a dot, with the stone, the cars and the palms' whole fronds; and the planting's,
  // over the whole drive, 26 cm to a dot. A place reads one of them, the finest it lies in
  const near = makeShadow({ center: [ax, 14, az], radius: 50, back: 40 }), [dx, dz] = frame.place(DRIVE_AT.d, 0), drive = makeShadow({ center: [dx, 4, dz], radius: DRIVE_AT.r, back: 40 }), wide = makeShadow({ center: [gx, 0, gz], radius: GREEN.r }), sees = (P, N) => near.at(P, N, () => drive.at(P, N, () => wide.at(P, N))); made.push(near, drive, wide);
  const { r, wall, step, long: L } = PLAN, side = (s) => ({ x: s * (L.v0 + L.v1) / 2, z: (L.from + L.to) / 2, w: L.v1 - L.v0 + 2 * L.wall, d: L.to - L.from + 2 * L.wall });
  const place = { x: 0, y: 0, z: 0, heading: PATH.gate }, footprints = [{ x: 0, z: 0, r: foot.r1 + foot.wall }, { x: 0, z: PLAN.at, r: r + wall + step }, side(-1), side(1), ...rills(foot, land).flatMap((q) => [-1, 1].map((s) => { const [a, b] = q.v, d0 = q.d0(a), d1 = q.d1(a), w = PLAN.rill.wall; return { x: s * (a + b) / 2, z: (d0 + d1) / 2, w: b - a + 2 * w + 0.6, d: d1 - d0 }; }))];

  // no shadow before there is a loop to throw it
  const over = (shadeOf, U) => Fn(([P]) => { const s = shadeOf(P), far = smoothstep(...SHADE, length(P.xz.sub(vec2(ax, az)))).max(float(1).sub(stands)).toVar(), k = float(1).toVar(); TSL.If(far.lessThan(1), () => { k.assign(mix(ringShade({ U }, P).mul(sees(P, TSL.vec3(0, 1, 0))), float(1), far)); }); return vec2(s.x.mul(k), s.y); });   // worked out only as near the loop as it is asked for
  // the soft dark on road, kerb and sand beside its walls, a share of all the light that is not the sun's own. Not in the sky's share above: a place that sees less sky is given the
  // canyon rock's light for it (outside/sky.js amb), which is right under a cliff, and at a wall's foot gave nearly all of the dark back
  const dim = (P) => mix(float(1), dimOn(P), stands);

  // what is hidden for now (a version for another distance) is built with the rest, so no first look at it holds up a frame
  const ready = async (o, compile) => { const put = []; o.updateMatrixWorld(true); o.traverse((q) => { if (q.isLOD) { put.push([q, 'autoUpdate', q.autoUpdate]); q.autoUpdate = false; } if (!q.visible) { put.push([q, 'visible', false]); q.visible = true; } });
    try { await compile(o); } finally { for (const [q, k, was] of put) q[k] = was; } o.traverse((q) => { if (q.isLOD) q.looks = Infinity; }); };   // looks: its own way of showing both for the first few frames is not needed then
  const show = (o) => { group.add(o); settle(o); };

  const build = async ({ kit = null, heads = [], light, compile = async () => {}, breathe = async () => {}, clear = async () => {}, parent, cars = null, unseen = async (ball, now) => { now(); } }) => {
    const steps = ringSteps({ land, hubEdge, hubBack }); let s; while (!(s = steps.next()).done) { await breathe(); if (gone) return; }
    if (kit) { kit.shadow(near); kit.shadow(drive); kit.shadow(wide); }
    let shadowIn = null; const throws = (o) => { near.add(o); drive.add(o); if (kit) shadowIn = kit.ready().catch((e) => console.error(`the Ring's shadow: ${e && e.stack || e}`)); };
    loop = makeRing({ light, land, hubEdge, arrays: s.value, cast: sees, throws }); made.push(loop); await breathe(); await ready(loop.group, compile); if (gone) return; parent.add(group); freeze(group);
    // it waits beside the rest, which goes on meanwhile. The wild plants under it go once it stands: before, they would vanish as he looks
    unseen({ name: 'the Ring', x: 0, y: 14, z: 0, r: Math.hypot(ax, az) + LOOP_SEEN }, () => { if (gone) return null; show(loop.group); stands.value = 1; return clear({ place, r: { footprints } }).catch((e) => { if (!gone) console.error(`the plants under the Ring stay: ${e && e.stack || e}`); }); });
    const carIn = (change) => (stands.value ? unseen({ name: 'a car in the Ring', x: ax, y: 14, z: az, r: LOOP_SEEN, near: SEEN_NEAR }, async () => { await change(); await shadowIn; }) : change());
    // the three cars are cut beside everything else and stand in the loop one by one as each is ready: nothing here waits for them
    if (cars && typeof cars.shape === 'function') { const carving = makeCars({ list: cars.list, shape: cars.shape, note: cars.note, breathe, put: (name, placed) => loop.setCar(name, placed, breathe, carIn) }); made.push(carving); carving.done.catch((e) => { if (!gone) console.error(`the Ring's cars are not all cut: ${e && e.stack || e}`); }); }
    if (!kit) return; const lamps = await heads; if (gone) return;
    const fine = (o) => { near.add(o); drive.add(o); }, shadow = { ...wide, add: (o) => { wide.add(o); fine(o); }, wide: wide.add, fine, takes: (x, z) => Math.hypot(x - ax, z - az) < 90 || Math.hypot(x - dx, z - dz) < 95 }, beds = await makeBeds({ kit, TSL, land, breathe, shadow, lamps: lamps.filter((h) => Math.hypot(h.x - gx, h.z - gz) < GREEN.r), more: [roundHubPlaces({ land, from: foot.r1 + foot.wall, fall: fallPlan(foot) })] }); if (gone) return beds.dispose(); made.push(beds);
    const both = new THREE.Group(); both.name = 'ring-green'; both.add(beds.group); await breathe(); await kit.ready(); await ready(both, compile); if (gone) return; unseen({ name: 'the green along the drive', x: 0, y: 6, z: 0, r: GREEN_SEEN }, () => { if (gone) return; show(both); green = beds; }); };
  return { group, over, dim, build, place, footprints, look: (eye) => { if (!loop) return; loop.look(eye); if (green) { const d = Math.hypot(eye.x - gx, eye.y, eye.z - gz); away = d > GREEN.away - (away ? 20 : 0); green.away(away); } }, dispose: () => { gone = true; made.splice(0).forEach((m) => m.dispose()); group.removeFromParent(); } };
}

const DOWN = -5, DEEP = 0.12;   // m: how far down a wall goes; the pool's floor under its water, as the garden's pool has it (walk/feet.js)
export function poolSolids(hubEdge = 0) {
  const foot = footOf(hubEdge), { r0, r1, wall, gap } = foot, G = PATH.gate * Math.PI / 180, ring = (name, a, b, y1, from = gap, to = 2 * Math.PI - gap) => ({ kind: 'ring', name, r0: a, r1: b, y0: DOWN, y1, a0: G + from, sweep: to - from }), [h0, h1] = PLAN.rill.hub.map((v) => Math.asin(v / (r1 + wall)));
  const beside = rills(foot).flatMap((q) => [-1, 1].flatMap((s) => { const [a, b] = q.v, w = PLAN.rill.wall, strip = (name, from, to, y1) => { const v = (from + to) / 2, d0 = q.d0(Math.min(b, Math.max(a, v))), d1 = q.d1(Math.min(b, Math.max(a, v))), [x, z] = frame.place((d0 + d1) / 2, s * v); return { kind: 'box', name, x, z, hx: (d1 - d0) / 2, hz: (to - from) / 2, a: G, y0: DOWN, y1 }; }; return [strip('channel wall', a - w, a, q.y + PLAN.rill.top), strip('channel', a, b, q.y - DEEP), strip('channel wall', b, b + w, q.y + PLAN.rill.top)]; }));
  return [ring('hub pool wall', r0 - wall, r0, 0.55), ring('hub pool', r0, r1, LEVEL.water - DEEP), ring('hub pool wall', r1, r1 + wall, 0.55, gap, h0), ring('hub pool wall', r1, r1 + wall, 0.55, h1, 2 * Math.PI - h1), ring('hub pool wall', r1, r1 + wall, 0.55, 2 * Math.PI - h0), ...beside, ...fallSolids(fallPlan(foot))];
}
