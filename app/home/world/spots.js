// app/home/world/spots.js: THE ONE TABLE OF PLACES A CAR CAN BE PUT DOWN AT: the hub, the two circuits, the filling stations, the workshop in the hidden canyon and the four new stores. The game's starts and pits, its
// menu, the names that come up on the way in and the list for a server's owner are all made from it. Pure: no three.js, node reads it.
//
//   MAIN              the id of the place one starts at. A setting of the world: another id here moves the start, and nothing else has to change
//   placesOf(cars)    [{ id, name, kind, open, main, x, y, z, heading, ring: { x, z, r }, fuel: { x, z, w, d, heading } | null }], the main one first. cars: how many the hub is built for (its roof grows with them)
//     id       what a player's list of found places is kept by: never change one that has been out
//     kind     'start', 'station' or 'garage'
//     open     on the menu from the beginning; else it has to be found by driving in
//     x, y, z  where a car's middle stands, y the floor under it; heading: a bearing as in areas/plan.js (degrees from +x toward +z), the way its nose points, which is a way out
//     ring     who drives into this circle has found the place. It does not touch the tar of a road that only goes by
//     fuel     where a car that has stopped is filled: a rectangle about its middle, d along its heading and w across. null: nowhere
//   PADS              { id: { name, x, z, y, heading, w, d } }: the ground of each new store, a row as areas/stops has them: +z looks at the road, +x is to the left of who looks out. y is its floor's top, over all the land
//                     under it; the land is not cut for it. A store is built inside its pad and leaves LANE free along the front, from side to side, where the car stands and leaves by either end
//   toTeleports(places)   the text of [TELEPORT_DESTINATIONS] for a server's csp_extra_options.ini
//
// Nothing that is known elsewhere is written down again: a place is taken by its name from where it is made, and a row says only where in it the car stands, in that place's own metres.
// Test: app/test/hub-spots.test.js, which asks the land and all that stands there.
import { BESIDE, toWorld } from './areas/plan.js';
import { FLATS, ROADS, runs } from './outside/network.js';
import { ENDS } from './outside/hidden_line.js';
import { hubSizes } from './hub/sizes.js';
import { roofPlan } from './hub/roof_plan.js';

export const MAIN = 'hub';

const D2R = Math.PI / 180, named = (list, name, what) => { const q = list.find((r) => r.name === name); if (!q) throw new Error(`spots: there is no ${what} called "${name}"`); return q; };

// ---- the four new stores: each stands beside a road, s metres along it, on the side given (1: the left of who goes along it). Another s moves the store, and all that belongs to it. y: see PADS ----
export const LANE = { z0: 14, z1: 24 };
const OFF = 4, STORES = {   // OFF: m from the tar's edge to the pad
  store_north: { name: 'North Road', on: 'the north-east road', s: 430, side: 1, w: 80, d: 50, y: 6.6 },   // past the mine and the last houses, before three and a half kilometres of nothing
  store_south: { name: 'South Gap', on: 'the south loop', s: 3710, side: -1, w: 80, d: 50, y: 6.1 },       // where the road into the south gap leaves the loop
  store_east: { name: 'East Loop', on: 'the south loop', s: 11430, side: 1, w: 80, d: 50, y: 5.5 },        // on the long straight past the river, half way from the race circuit to the hub
  store_west: { name: 'West Climb', on: 'to the west climb', s: 1770, side: -1, w: 80, d: 50, y: 6.6 },    // the last level ground before the climb to the west rim
};
function padOf({ name, on, s, side, w, d, y }) {
  const R = named(ROADS, on, 'road'), len = runs(R.p), end = len[len.length - 1]; if (!(s > w / 2 && s < end - w / 2)) throw new Error(`spots: "${name}" would stand off the end of ${on} (${s} of ${Math.round(end)} m)`);
  const at = (m) => { let k = 1; while (k < len.length - 1 && len[k] < m) k++; const t = (m - len[k - 1]) / (len[k] - len[k - 1] || 1), a = R.p[k - 1], b = R.p[k]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const a = at(s - w / 2), b = at(s + w / 2), m = at(s), l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * side, (b[0] - a[0]) / l * side], out = R.w / 2 + OFF + d / 2;
  return { name, x: m[0] + n[0] * out, z: m[1] + n[1] * out, y, heading: Math.atan2(-n[1], -n[0]) / D2R, w, d };
}
export const PADS = Object.fromEntries(Object.entries(STORES).map(([id, row]) => [id, padOf(row)]));

// ---- the rows. of: the place's own frame; at: [x, z] in it, turn: degrees from the way it faces (-90: its +x); ring [x, z, r]; fuel [x, z, w, d]; floor: m the floor lies over the place's level ----
const flat = (name) => named(FLATS, name, 'flat ground');
const ROWS = {
  circuit: { name: 'Race Circuit', kind: 'start', open: true, of: BESIDE.circuit_pits, at: [10, 20], turn: -90, ring: [-60, 60, 150] },   // in the pit lane, nose to its exit
  drift: { name: 'Drift Circuit', kind: 'start', open: true, of: BESIDE.drift_paddock, at: [4, -6.4], turn: -90, ring: [0, 0, 23], floor: 0.08 },   // the lane between its two rows of parked cars
  longhaul: { name: 'Long Haul', kind: 'station', of: flat('station west'), at: [-28, 16], turn: 0, ring: [0, 5, 45], fuel: [0, 5, 43, 17] },
  lastgas: { name: 'Last Gas', kind: 'station', of: flat('station town'), at: [-16, 15], turn: 0, ring: [0, 5, 45], fuel: [0, 6.3, 12, 11] },
  halo: { name: 'Halo', kind: 'station', of: flat('station east'), at: [-14, 17.8], turn: 90, ring: [0, 3, 45], fuel: [-3.1, 1.2, 28, 17] },
  visitors: { name: 'Visitors', kind: 'station', of: flat('visitors'), at: [16, 18], turn: 0, ring: [0, 8, 32], fuel: [-8, 8.6, 15, 12] },
  workshop: { name: 'The Workshop', kind: 'garage', of: { ...ENDS.shed, y: 6.9 }, at: [0, 18.5], turn: 0, ring: [0, 10, 24], fuel: [0, 21, 12, 12] },   // the racer's, at the end of the hidden canyon's west arm: on the sand before its door
  ...Object.fromEntries(Object.entries(PADS).map(([id, pad]) => [id, { name: pad.name, kind: 'station', of: pad, at: [-12, 19], turn: -90, ring: [0, 0, pad.d / 2], fuel: [0, 0, 40, 26] }])),
};
function placeOf(id, { name, kind, open = false, of, at, turn, ring, fuel = null, floor = 0 }) {
  const [x, z] = toWorld(of, ...at), [rx, rz] = toWorld(of, ring[0], ring[1]), f = fuel && toWorld(of, fuel[0], fuel[1]);
  return { id, name, kind, open, main: id === MAIN, x, y: of.y + floor, z, heading: of.heading + turn, ring: { x: rx, z: rz, r: ring[2] }, fuel: f && { x: f[0], z: f[1], w: fuel[2], d: fuel[3], heading: of.heading } };
}
// the hub: a bay of the open roof, in the outer row under the upper ring, the one nearest to where the lane off the spiral comes out; its nose to the lane
function hubPlace(cars) {
  const S = hubSizes(cars), P = roofPlan(S), row = P.rows[0], from = S.spiral.landing.a + Math.PI, off = (a) => Math.abs(Math.atan2(Math.sin(a - from), Math.cos(a - from))), a = row.open.reduce((b, q) => (off(q) < off(b) ? q : b)), r = (row.r0 + row.r1) / 2;
  return { id: 'hub', name: 'The Hub', kind: 'start', open: true, main: MAIN === 'hub', x: r * Math.cos(a), y: P.deckY, z: r * Math.sin(a), heading: a / D2R + 180, ring: { x: 0, z: 0, r: P.edgeR }, fuel: null };
}
const turned = (h) => ((h + 180) % 360 + 360) % 360 - 180;
export function placesOf(cars) {
  if (!Number.isInteger(cars) || cars < 1) throw new Error(`spots: how many cars is the hub built for? (${cars})`);
  const all = [hubPlace(cars), ...Object.entries(ROWS).map(([id, row]) => placeOf(id, row))].map((p) => ({ ...p, heading: turned(p.heading) })), main = all.find((p) => p.main); if (!main) throw new Error(`spots: the main place "${MAIN}" is in no row`);
  return [main, ...all.filter((p) => p !== main)];
}

// ---- for who runs a server ----
// the heading there is taken to be the one the game's patch tells of a car: 0 north (-z in the game's metres), 90 east (+x), up to 360. Not said anywhere in so many words: look at one place on a server first
const compass = (h) => ((Math.round(h) + 90) % 360 + 360) % 360, GROUP = { start: 'Circuits and hub', station: 'Stations', garage: 'Garages' };
export function toTeleports(places) {
  if (!Array.isArray(places) || !places.length) throw new Error('spots: no places to list');
  return ['[TELEPORT_DESTINATIONS]', ...places.flatMap((p, i) => [`POINT_${i} = ${p.name}`, `POINT_${i}_GROUP = ${GROUP[p.kind]}`, `POINT_${i}_POS = ${[p.x, p.y, p.z].map((v) => v.toFixed(2)).join(', ')}`, `POINT_${i}_HEADING = ${compass(p.heading)}`]), ''].join('\r\n');
}
