// roadside-hill.test.js: node --test app/test/roadside-hill.test.js
// THE BROKEN ROCK BESIDE A ROAD (app/home/world/roadside/broken.js) AND THE HILL IT BELONGS TO. Two made-up roads, alike but for the land beside them: one lies in a level top, cut in by less
// than a metre, the other at the foot of a hillside. Read from the arrays that are handed on.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js'), { layLine } = require('../home/world/roadside/lay.js'), { places } = require('../home/world/roadside/place.js'), Broken = require('../home/world/roadside/broken.js');

const BANK = 0.9, BED = 6.9;   // m: how far the level top stands over the road; half the width of the ground dug for it
// beside: the land's height over the bed, `out` metres past the bed's edge
function built(beside) {
  const p = Array.from({ length: 126 }, (_, i) => [4 * i, 14 * Math.sin(i / 11)]), y = p.map(() => 40);
  const off = (x, z) => { const i = Math.min(124, Math.max(0, Math.floor(x / 4))), u = Math.min(1, Math.max(0, x / 4 - i)), [ax, az] = p[i], [bx, bz] = p[i + 1]; return Math.abs(z - az - (bz - az) * u) * Math.abs(bx - ax) / Math.hypot(bx - ax, bz - az); };
  const land = { at: (x, z) => 39.85 + beside(Math.max(0, off(x, z) - BED)), normalAt: () => [0, 1, 0] }, road = { name: 'through a top', kind: 'paved', w: 8.6, wall: true, rough: true, p, y }, line = layLine(road, { land, roads: [road], bridges: [], river: null });
  const high = [], far = []; for (const e of Broken.make(line, places(line)).strips) { if (e.name !== 'broken rock') continue; for (const m of e.parts) for (let i = 0; i < m.position.length; i += 3) { high.push(m.position[i + 1] - 40); far.push(Math.abs(m.sv[2 * i / 3 + 1]) - road.w / 2); } }
  return { rows: high.length, high: Math.max(...high), far: Math.max(...far) };
}
const top = built((out) => BANK * Math.min(1, out)), hill = built((out) => 0.9 * out);

test('rock beside a road through a level top stands little higher than the top does', () => { assert.ok(top.rows > 500, `${top.rows} points`); assert.ok(top.high < BANK + 1.6, `${top.high.toFixed(1)} m over the tar, where the top stands ${BANK} m`); });
test('its back comes down to the ground within some metres, and does not run on over the top as a slab', () => { assert.ok(top.far < 14, `${top.far.toFixed(1)} m from the tar`); });
test('at the foot of a hill it is as tall as it was, up to more than 3 m', () => { assert.ok(hill.high > 3, `${hill.high.toFixed(1)} m`); });
