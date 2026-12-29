// hub-sound-page.test.js: node --test app/test/hub-sound-page.test.js. The page to hear the hub by holds a car's own sounds, so it must never come to stand in a checkout.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const tool = path.join(__dirname, '../../tools/hub-sound-page.cjs'), { pack, track, inCheckout } = require(tool);

test('the hub\'s files are packed whole: each hands on what it exports, with no import left', () => {
  const M = new Function(`${pack()}\nreturn M;`)(); assert.equal(typeof M['sources.js'].makeSoundscape, 'function'); assert.equal(typeof M['engine.js'].makeEngine, 'function'); assert.ok(M['places.js'].placeAt([0, 1.7, 0], M['sizes.js'].hubSizes(14)).rt.every((s) => s > 0.1 && s < 10)); });
test('the page is not written inside a checkout', () => { assert.ok(inCheckout(path.join(__dirname, 'x.html'))); assert.ok(!inCheckout(path.join(os.tmpdir(), 'x.html'))); const to = path.join(__dirname, 'never.html'), r = spawnSync(process.execPath, [tool, 'no-folder', to], { encoding: 'utf8' }); assert.equal(r.status, 2); assert.ok(!fs.existsSync(to)); });
test('no sound file and no filled page stands among the hub\'s sound files', () => { const dirs = [path.join(__dirname, '../home/world/sound'), path.join(__dirname, '../../tools')]; for (const d of dirs) for (const f of fs.readdirSync(d).filter((n) => (d.endsWith('sound') && n !== 'wind' && n !== 'stick') || /^hub-sound/.test(n))) { assert.match(f, /\.(js|cjs)$/); assert.ok(fs.statSync(path.join(d, f)).size < 60000, f); }
  assert.deepEqual(fs.readdirSync(path.join(dirs[0], 'wind')).sort(), ['day.ogg', 'night.ogg', 'sources.txt', 'wind.json'], 'the desert\'s wind, free to ship, and nothing else in it');
  assert.deepEqual(fs.readdirSync(path.join(dirs[0], 'stick')).sort(), ['film.wav', 'rip.wav', 'sources.txt'], 'a graphic laid on a car and torn off it, free to ship, and nothing else in it'); });
test('the track is a loop that neither clips nor jumps where it meets itself', () => { const { x, rate } = track(22050); let top = 0, step = 0; for (let i = 0; i < x.length; i++) { top = Math.max(top, Math.abs(x[i])); if (i) step = Math.max(step, Math.abs(x[i] - x[i - 1])); } assert.ok(top <= 0.8 && top > 0.3, `${top}`); assert.ok(Math.abs(x[0] - x[x.length - 1]) <= step); assert.ok(x.length / rate > 30); });
