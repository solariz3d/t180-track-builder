// app/home/world/roadside/ring/index.js: THE RING BEFORE THE HUB: the loop in its water, the hub's own pool and all that is planted along the drive, put into the world.
//
//   openRing({ land, hubEdge }) -> { group, over, build, look, place, footprints, dispose }       hubEdge: the furthest out the hub's own wall and gate reach, m
//     over(shadeOf, U)   the land's shade with the loop's shadow in it, (P) -> vec2(sun, sky), for everything that stands in the open: road, sand, plants, rails. The loop and its
//                        water work out their own, so build() is given the shade without it
//     build({ kit, light, heads, compile, breathe, clear, parent })    the loop first, then the green. Each is made with frames between, its shaders built off the frame, and only then
//                        shown. light: the desert's { U, lit, fog, shadeOf, skyOf }. heads: where the street lamps shine from. clear(rec): takes the wild plants from under footprints. No kit: the loop alone
//     look(eye)          once a frame: which of its versions is drawn
//     place, footprints  its pools, as an area says what it stands on
//   poolSolids(hubEdge) -> [solid]     the pool round the hub's foot for the one who walks (walk/walker.js): he goes round it, or out by the gate. Pure
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../../vendor/three/build/three.tsl.js';
import { PATH } from '../../outside/land.js';
import { freeze, stand as settle } from '../../still.js';
import { LEVEL, frameOf, ringShade } from './marble.js';
import { PLAN, footOf } from './pools.js';
import { makeRing, ringSteps } from './loop.js';
import { makeBeds, frame } from './beds.js';
import { roundHubPlaces } from './round_hub.js';

const SHADE = [600, 900], GREEN = { d: 180, r: 262, away: 900 };   // m: how far from the loop its shadow is still asked for, fading between the two; the middle of the planting, out along the drive, how far its own shadow picture reaches, and from how far off its trees are the farms' far ones

export function openRing({ land, hubEdge = 0 }) {
  if (!land || typeof land.at !== 'function') throw new Error('ring: needs the land');
  const { Fn, float, vec2, uniform, length, smoothstep, mix } = TSL, stands = uniform(0), foot = footOf(hubEdge), [ax, , az] = frameOf().place([PLAN.at, 0, 0]), group = new THREE.Group(), made = [], [gx, gz] = frame.place(GREEN.d, 0); let loop = null, green = null, away = false, gone = false; group.name = 'desert-ring';
  const { r, wall, step, long: L } = PLAN, side = (s) => ({ x: s * (L.v0 + L.v1) / 2, z: (L.from + L.to) / 2, w: L.v1 - L.v0 + 2 * L.wall, d: L.to - L.from + 2 * L.wall });
  const place = { x: 0, y: 0, z: 0, heading: PATH.gate }, footprints = [{ x: 0, z: 0, r: foot.r1 + foot.wall }, { x: 0, z: PLAN.at, r: r + wall + step }, side(-1), side(1)];

  // no shadow before there is a loop to throw it
  const over = (shadeOf, U) => Fn(([P]) => { const s = shadeOf(P), far = smoothstep(...SHADE, length(P.xz.sub(vec2(ax, az)))); return vec2(s.x.mul(mix(ringShade({ U }, P), float(1), far.max(float(1).sub(stands)))), s.y); });

  // what is hidden for now (a version for another distance) is built with the rest, so no first look at it holds up a frame
  const ready = async (o, compile) => { const put = []; o.updateMatrixWorld(true); o.traverse((q) => { if (q.isLOD) { put.push([q, 'autoUpdate', q.autoUpdate]); q.autoUpdate = false; } if (!q.visible) { put.push([q, 'visible', false]); q.visible = true; } });
    try { await compile(o); } finally { for (const [q, k, was] of put) q[k] = was; } o.traverse((q) => { if (q.isLOD) q.looks = Infinity; }); };   // looks: its own way of showing both for the first few frames is not needed then
  const show = (o) => { group.add(o); settle(o); };

  const build = async ({ kit = null, heads = [], light, compile = async () => {}, breathe = async () => {}, clear = async () => {}, parent }) => {
    const steps = ringSteps({ land, hubEdge }); let s; while (!(s = steps.next()).done) { await breathe(); if (gone) return; }
    loop = makeRing({ light, land, hubEdge, arrays: s.value }); made.push(loop); await breathe(); await ready(loop.group, compile); await clear({ place, r: { footprints } }); if (gone) return;
    parent.add(group); freeze(group); show(loop.group); stands.value = 1; if (!kit) return;
    const shadow = kit.shadow({ center: [gx, 0, gz], radius: GREEN.r }), beds = await makeBeds({ kit, TSL, land, breathe, shadow, lamps: heads.filter((h) => Math.hypot(h.x - gx, h.z - gz) < GREEN.r), more: [roundHubPlaces({ land, from: foot.r1 + foot.wall })] }); if (gone) return beds.dispose(); made.push(beds);
    const both = new THREE.Group(); both.name = 'ring-green'; both.add(beds.group, shadow.ground(land.at, kit.light)); await breathe(); await kit.ready(); await ready(both, compile); if (gone) return; show(both); green = beds; };
  return { group, over, build, place, footprints, look: (eye) => { if (!loop) return; loop.look(eye); if (green) { const d = Math.hypot(eye.x - gx, eye.y, eye.z - gz); away = d > GREEN.away - (away ? 20 : 0); green.away(away); } }, dispose: () => { gone = true; made.splice(0).forEach((m) => m.dispose()); group.removeFromParent(); } };
}

const DOWN = -5, DEEP = 0.12;   // m: how far down a wall goes; the pool's floor under its water, as the garden's pool has it (walk/feet.js)
export function poolSolids(hubEdge = 0) {
  const { r0, r1, wall, gap } = footOf(hubEdge), arc = { a0: PATH.gate * Math.PI / 180 + gap, sweep: 2 * (Math.PI - gap) }, ring = (name, a, b, y1) => ({ kind: 'ring', name, r0: a, r1: b, y0: DOWN, y1, ...arc });
  return [ring('hub pool wall', r0 - wall, r0, 0.55), ring('hub pool', r0, r1, LEVEL.water - DEEP), ring('hub pool wall', r1, r1 + wall, 0.55)];
}
