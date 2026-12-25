// hub-river.test.js: node --test app/test/hub-river.test.js. The river's water (app/home/world/outside/riverwater.js) as it is laid on the baked land: between its
// banks, over its bed, and falling all the way. How it looks is seen in stills.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const N = require('../home/world/outside/network.js');
const land = require('./landfile.js').openedLand();

function wrong({ rows }) {
  const bad = [];
  rows.forEach((r, k) => { const at = (v) => land.at(r.x - r.tz * v, r.z + r.tx * v), say = (what) => bad.push(`${Math.round(r.s)} m: ${what}`);
    if (k && !(r.level < rows[k - 1].level)) say('does not fall');
    if (!(at(0) < r.level)) say('lies under its bed');
    for (const [side, e] of [[-1, r.left], [1, r.right]]) if (!(at(side * (e + 0.05)) > r.level - 0.12)) say(`has no bank to the ${side < 0 ? 'left' : 'right'}`); });
  return bad;
}

test('the water lies over its bed and under its banks from the dam to the gap, and falls at every point; a metre raised out of its bed is found', async () => {
  const { layRiver } = await import('../home/world/outside/riverwater.js');
  assert.deepEqual(wrong(layRiver(land)), []);
  const high = structuredClone(N.RIVER); for (let i = 300; i < 310; i++) high.p[i][1] += 9;
  const found = wrong(layRiver(land, high)); assert.ok(found.some((q) => /no bank/.test(q)) && found.some((q) => /does not fall/.test(q)), found.slice(0, 5).join('; '));
});
