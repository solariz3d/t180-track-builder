// export_haze.test.js: node --test test/export_haze.test.js. What the track itself says of its place and its haze (src/export/air/haze.js). Nothing here has been seen in the game.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), H = require('../src/export/air/haze.js'), T = require('../src/export/air/table.js'), { gather } = require('../src/export/air/style.js'), { openLook } = require('../src/export/look/index.js'), { openFx } = require('../src/export/look/fx.js'), { WORLD, litBy } = require('../src/export/look/rules.js');
let kept = null; const said = () => (kept = kept || gather());

test('the track lies on the hub\'s own latitude, with its sky turned half round', async () => { const A = await said(), ini = H.placeIni(A); assert.match(ini, /^\[WEATHER_FX\]\r\n/); assert.match(ini, new RegExp(`LATITUDE = ${A.lat}\\r`)); assert.match(ini, /HEADING_ANGLE = 180\r/); });
test('a place without a latitude is refused', () => { assert.throws(() => H.placeIni({}), /lies nowhere/); });
test('the haze is as thick as the hub\'s at a winter noon', async () => { const A = await said(), row = H.rowsOf(A).at(-1); assert.equal(row[0], T.at(A.sky, 20).fogK); });
test('no share of the horizon\'s colour runs away when the sun is low', async () => { for (const r of H.rowsOf(await said())) for (const v of r.slice(1)) assert.ok(v > 0 && v <= 2.5, `${v}`); });
test('the script the settings name is the file that is written, and holds no number that is none', async () => { const h = H.hazeOf(await said()), lua = String(h.files[0].data); assert.match(h.ini, new RegExp(`SCRIPT = ${h.files[0].name}\\r`)); assert.ok(!/NaN|undefined|Infinity/.test(lua)); });
test('where our own air runs the track lays no second haze', async () => { const lua = String(H.hazeOf(await said()).files[0].data); assert.ok(lua.indexOf("style:find('t180b_', 1, true) then return") < lua.indexOf('render.on(')); });
test('a fountain is dimmer than a white wall by day and gets its night\'s light back from the settings', () => { const look = openLook(), fx = openFx(look), G = 9.81, along = (j, t) => [j.from[0] + j.go[0] * t, j.from[1] + j.go[1] * t - G / 2 * t * t, j.from[2]]; const all = fx.jets('J', [{ from: [0, 0, 0], go: [2, 10, 0], cord: 0.2 }], { along }); assert.equal(all.length, 2);
  for (const m of all) { const day = look.materials().find((q) => q.name === m.material).props.find((p) => p.name === 'ksDiffuse').value[0], night = +new RegExp(`MATERIALS = ${m.material}\r\nKEY_0 = ksAmbient\r\nVALUE_0 = \\S+\r\nKEY_1 = ksDiffuse\r\nVALUE_1 = (\\S+)`).exec(look.ini())[1];
  assert.ok(litBy(day) < litBy(WORLD.diffuse), m.material); assert.ok(Math.abs(litBy(night) / litBy(WORLD.diffuse) - 1.5) < 0.02, m.material); } });
