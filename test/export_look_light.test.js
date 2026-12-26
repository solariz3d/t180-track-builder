// export_look_light.test.js: node --test test/export_look_light.test.js. The one hour that is baked into the land for the game (src/export/look/light.js), held to the hub's own numbers.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { openLight, GROUND, ROCK, SPILL, FAR_SHADE, FAR_SUN } = require('../src/export/look/light.js'), { openLand } = require('../tools/world-ac.cjs'), SKY = fs.readFileSync(path.join(__dirname, '../app/home/world/outside/sky.js'), 'utf8');
let kept = null; const light = async () => (kept = kept || (async () => { const land = await openLand(); return { land, light: await openLight(land) }; })());

test('what the ground and the rock throw back is the hub\'s own', () => { assert.ok(SKY.includes(`const GROUND = [${GROUND.join(', ')}], ROCK = [${ROCK.join(', ')}], SPILL = ${SPILL};`)); });
test('the hour is a winter noon: the sun stands in the south, 22 degrees up', async () => { const { light: l } = await light(); assert.ok(Math.abs(l.height - 21.6) < 0.3); assert.ok(l.toSun[2] < -0.9); });
test('level ground in the open keeps its colour, and a wall that faces lit sand is warmed', async () => {
  const { light: l, land } = await light(), p = [300, land.at(300, 300), 300], flat = l.bounce(p, [0, 1, 0]), wall = l.bounce([p[0], p[1] + 5, p[2]], [0, 0, 1]); assert.ok(flat.every((v) => v < 1.06), `${flat}`); assert.ok(wall[0] > 1.15 && wall[0] > wall[2], `${wall}`); });
test('a far point carries the hour\'s shadow, a near one the open sky alone', async () => {
  const { light: l, land } = await light(); let shade = 0, sun = 0; for (let x = -6000; x < 6000; x += 150) for (let z = -6000; z < 6000; z += 150) { const p = [x, land.at(x, z), z], s = l.open(x, z); assert.equal(l.dark(p), s); const far = l.dark(p, true); if (l.lit(...p) < 0.5) { assert.ok(far <= FAR_SHADE); shade++; } else { assert.ok(far >= FAR_SUN); sun++; } }
  assert.ok(shade > 100 && sun > 1000, `${shade} in shade, ${sun} in the sun`); assert.ok(3 * FAR_SHADE - 1 <= 0 && 3 * FAR_SUN - 1 >= 1); });
test('an hour of night is refused', async () => { const { land } = await light(); await assert.rejects(openLight(land, { date: new Date(2026, 11, 21, 23) }), /hour of day/); });
