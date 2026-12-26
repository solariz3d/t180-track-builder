// export_desertground.test.js: node --test test/export_desertground.test.js. The open land drives as firm ground, and a track that names it defines it (src/export/desertground.js).
const test = require('node:test'), assert = require('node:assert/strict');
const { KEY, FEEL, desertSurface, withDesert } = require('../src/export/desertground.js'), { surfacesIni } = require('../src/export/trackfiles.js');
const blocks = (ini) => ini.split(/^(?=\[)/m).filter((b) => b.startsWith('[')).map((b) => ({ name: /^\[(.+?)\]/.exec(b)[1], ...Object.fromEntries([...b.matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim()])) }));
const SAND = { FRICTION: 0.8, DAMPING: 0.1, SIN_HEIGHT: 0.04 };   // the game's own

test('it grips more than the game\'s sand and less than a road, and hardly holds a wheel back', () => { const [q] = blocks(desertSurface(3)); assert.equal(q.name, 'SURFACE_3'); assert.ok(+q.FRICTION > SAND.FRICTION && +q.FRICTION < 1); assert.ok(+q.DAMPING <= SAND.DAMPING / 5); assert.ok(+q.SIN_HEIGHT < SAND.SIN_HEIGHT); });
test('it keeps the dust and the sound of sand', () => { const [q] = blocks(desertSurface(0)); assert.equal(q.WAV, 'sand.wav'); assert.equal(q.DIRT_ADDITIVE, '1'); });
test('it has every line the track\'s other surfaces have', () => { const [pit] = blocks(surfacesIni({ softCollision: false })), [q] = blocks(desertSurface(1)); for (const k of Object.keys(pit)) assert.ok(k in q, k); });
test('a track\'s surfaces get it with the next number, once, before what is no surface', () => { const own = surfacesIni({ softCollision: false }), l = blocks(withDesert(`${own}\n[_SCRIPTING_PHYSICS]\nALLOW_APPS=1\n`)); assert.deepEqual(l.map((q) => q.name), ['SURFACE_0', 'SURFACE_1', '_SCRIPTING_PHYSICS']); assert.equal(l[1].KEY, KEY); assert.equal(l[0].KEY, 'PIT'); assert.equal(l[2].ALLOW_APPS, '1'); assert.throws(() => withDesert(withDesert(own)), /already/); assert.equal(blocks(withDesert(''))[0].name, 'SURFACE_0'); });
test('its figures stand in one place', () => { const [q] = blocks(desertSurface(1)); for (const [k, v] of Object.entries(FEEL)) assert.equal(+q[k], v); });
