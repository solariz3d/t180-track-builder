// app/home/world/hub/heat.js: THE HEAT OF THE DAY: the mist off the roof's upper ring (mist.js) and the shimmer far off over hot ground (outside/shimmer.js), both by the hub's own clock.
//
//   heatAt(date) -> 0..1       pure: 1 from 11:00 to 17:00 by that clock, all year, in over EASE minutes and out again; 0 the rest of the day
//   createHeat({ S, mats, sun, land, camera })   { group, bend(colour, depth), tick(dt, { on, still }), info(), dispose() }
//     on      the hub's setting (Settings, The hub, Midday heat): off takes both away
//     still   less motion is asked for: the mist hangs where it is, and there is no shimmer, for a bent picture that stands is only a fault in it
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { makeMist } from './mist.js';
import { makeShimmer } from '../outside/shimmer.js';
import { now as wind } from '../kit/wind.js';

export const HOURS = [11, 17], EASE = 12;   // the clock's hours; minutes
export function heatAt(date) {
  const t = date.getTime(); if (!Number.isFinite(t)) throw new Error('heatAt: not a date');
  const m = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60, k = Math.min(m - HOURS[0] * 60, HOURS[1] * 60 - m) / EASE;
  return Math.min(1, Math.max(0, k));
}

export function createHeat({ S, mats, sun, land, camera }) {
  const mist = makeMist({ S, mats, sun }), shimmer = makeShimmer({ land, camera, clear: S.flatR + 20, hub: { r: S.lower.r1, y: S.ring.y0 + S.ring.h } });
  const group = new THREE.Group(); group.name = 'hub-heat'; group.add(mist.group);
  let ticks = 0, strong = 1;
  const tick = (dt, { on = true, still = false } = {}) => {
    strong = on ? heatAt(sun.now()) : 0; const step = still ? 0 : Math.min(0.1, Math.max(0, dt));
    mist.step(step, strong, wind(), ticks++ > 2);   // drawn in the first frames whatever the hour, so its shader is made with all the others and not at eleven o'clock
    shimmer.step(step, still ? 0 : strong); };
  return { group, bend: shimmer.bend, tick, info: () => ({ strong, ...mist.info() }), dispose: () => { mist.dispose(); shimmer.dispose(); } };
}
