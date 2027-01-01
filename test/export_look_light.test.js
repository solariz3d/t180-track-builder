// export_look_light.test.js: node --test test/export_look_light.test.js. The one hour that is baked into the land for the game (src/export/look/light.js), held to the hub's own numbers.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { openLight, GROUND, ROCK, SPILL, FAR_SUN } = require('../src/export/look/light.js'), { byteOf } = require('../src/export/look/vao.js'), { openLand } = require('../tools/world-ac.cjs'), SKY = fs.readFileSync(path.join(__dirname, '../app/home/world/outside/sky.js'), 'utf8');
const farSun = (share) => 3 * (byteOf(share) / 255) ** 4.4 - 1;   // what the game makes of a far point's byte in linear colour: 1 or more is the full sun
let kept = null; const light = async () => (kept = kept || (async () => { const land = await openLand(); return { land, light: await openLight(land) }; })());

test('what the ground and the rock throw back is the hub\'s own', () => { assert.ok(SKY.includes(`const GROUND = [${GROUND.join(', ')}], ROCK = [${ROCK.join(', ')}], SPILL = ${SPILL};`)); });
test('the hour is a winter noon: the sun stands in the south, 22 degrees up', async () => { const { light: l } = await light(); assert.ok(Math.abs(l.height - 21.6) < 0.3); assert.ok(l.toSun[2] < -0.9); });
test('level ground in the open keeps its colour, and a wall that faces lit sand is warmed', async () => {
  const { light: l, land } = await light(), p = [300, land.at(300, 300), 300], flat = l.bounce(p, [0, 1, 0]), wall = l.bounce([p[0], p[1] + 5, p[2]], [0, 0, 1]); assert.ok(flat.every((v) => v < 1.06), `${flat}`); assert.ok(wall[0] > 1.15 && wall[0] > wall[2], `${wall}`); });
test('a far point lies in the full sun whatever the hour that is painted, a near one carries the open sky alone', async () => {
  const { light: l, land } = await light(); let shade = 0; for (let x = -6000; x < 6000; x += 150) for (let z = -6000; z < 6000; z += 150) { const p = [x, land.at(x, z), z]; assert.equal(l.dark(p), l.open(x, z)); assert.ok(farSun(l.dark(p, true)) >= 1 && l.dark(p, true) >= l.dark(p)); if (l.lit(...p) < 0.5) shade++; }
  assert.ok(shade > 100, `${shade} of them in the painted hour's shade`); assert.ok(farSun(FAR_SUN) >= 1); });
test('an hour of night is refused', async () => { const { land } = await light(); await assert.rejects(openLight(land, { date: new Date(2026, 11, 21, 23) }), /hour of day/); });

test('a wall square to a low sun keeps its colour: no thing of the hub\'s gives back more of the sun than falls on it', () => {
  const { WORLD, litBy } = require('../src/export/look/rules.js'), { openLook } = require('../src/export/look/index.js'), look = openLook();
  for (const [style, colour] of [['scan:concrete', [0.32, 0.285, 0.24]], ['scan:cliff', [0.5, 0.215, 0.12]], ['scan:adobe', [0.48, 0.285, 0.18]], ['plain', [0.8, 0.8, 0.8]]]) look.wear(style, colour);
  assert.ok(litBy(WORLD.diffuse) < 1.01); for (const m of look.materials()) { const mean = m.samplers.some((s) => s.name === 'txDetail') ? 0.5 : 1; assert.ok(litBy(m.props.find((p) => p.name === 'ksDiffuse').value[0] * mean) < 1.01, m.name); } });
test('a cliff in shade at noon is not painted much brighter for it: the evening sun falls square on just that one', async () => { const { light: l, land } = await light(); let seen = 0; for (let x = -4000; x < 4000; x += 100) for (let z = -4000; z < 4000; z += 100) { const p = [x, land.at(x, z), z]; if (l.lit(...p) > 0.1) continue; seen++; const b = l.bounce(p, [0, 0, 1]); assert.ok(Math.max(...b) <= 1.3, `${b} at ${x}, ${z}`); } assert.ok(seen > 50, `${seen}`); });
