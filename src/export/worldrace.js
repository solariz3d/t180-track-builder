// worldrace.js: CAN OPPONENTS RACE ON THE WORLD'S RACE CIRCUIT? Worked out over the circuit's own line, widths and leans (app/home/world/outside/circuit_line.js) by the car maker's own driving rule
// (opponentlap.js), for the weakest, the middle and the strongest of them. Nothing is started.
//
//   await raceOf()   -> { holds, laps: [{ skill, round, off, flights, ... }], line }     line: the road's middle, with the road's edges beside it
//   NO_RACE          the sentence the world's writer lays at ai/no_line.txt while it does not hold: the hub reads it to the player when he asks for a race there (src-tauri/src/raceline.rs)
//
// TODAY IT DOES NOT HOLD. They look 350 m ahead at most, so at the end of the long straights they brake too late for the hairpin (metre 1,700) and the bend at metre 8,800, and run metres wide of the tar; and over the
// crests near metre 6,250 and 6,550 they leave the road when little presses them to it. Moving the line and its side distances was tried: weaves on the straights slow them, but of fifteen drivers nine still left the
// road. When it holds one day, the world needs more than the line: a layout of its own, with a start on the circuit, for the world's start is on the hub's drive.
'use strict';
const path = require('node:path'), { pathToFileURL } = require('node:url'), { lapOf } = require('./opponentlap.js');

const HOLD = 16;   // m/s2 at 100 m/s: taken low on purpose
const NO_RACE = 'Opponents cannot race here yet: they brake too late for the bends of the race circuit and leave the road.';

async function raceOf() {
  const home = path.join(__dirname, '../../app/home/world/outside'), open = (f) => import(pathToFileURL(path.join(home, f)));
  const { layCircuit, tarAt } = await open('circuit_line.js'), { layRoad } = await open('roadline.js'), Q = layCircuit(layRoad), n = Q.p.length - 1;   // the lap's last point is its first once more
  const road = { p: Q.p.slice(0, n), w: Q.w, tar: (i, v) => tarAt(Q, i, v) }, half = Array.from({ length: n }, (_, i) => Q.w[i] / 2);
  const line = { x: road.p.map((q) => q[0]), y: road.p.map((_, i) => tarAt(Q, i, 0)), z: road.p.map((q) => q[1]), left: half, right: half };
  const laps = [-1, 0, 1].map((skill) => ({ skill, ...lapOf(road, line, { skill, hold: HOLD }) }));
  return { holds: laps.every((l) => l.round), laps, line };
}

module.exports = { raceOf, NO_RACE };
