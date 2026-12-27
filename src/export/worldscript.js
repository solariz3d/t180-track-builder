// worldscript.js: THE PLACES GO INTO A WRITTEN TRACK AS A SCRIPT OF ITS OWN: a name comes up where a car first drives in, a menu takes the car to a place that was found, a pump fills it.
//
//   scriptOf(places)              -> { ini, files: [{ name, data }] }   the settings' line and the files beside it: places.lua, the pump's sound, the look's pictures.   places: app/home/world/spots.js placesOf
//   withRight(surfaces)           -> the surfaces.ini text that lets the track's own script move and fill a car
//   layInto(folder, { cars })     -> [names of what was written]        both, into a track folder; laid in again it takes its own older one out first and touches nothing else
//
// ONE FILE, for a track's script is not told how to take in another: the table, then script/map.lua and script/look.lua (what it looks like; script/plain.lua alone where there is none), then script/rules.lua (what happens, and what the look is given).
// THE RIGHT. The game's patch lets a track's script move a car only where data/surfaces.ini says ALLOW_TRACK_SCRIPTS=1 in [_SCRIPTING_PHYSICS] and a surface switches extended physics on. Most servers compare that file: the
// server's copy and every player's must be the same. Without the right, or where a server takes it away, the names still come up and the menu says why it is shut.
// THE SCRIPT'S CALLS were tried outside the game only. test/worldscript_scenes.json holds what must happen in a race, a replay, online, without the right, at speed, with a broken list and more.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const PARTS = path.join(__dirname, 'script'), SCRIPT = 'places.lua', BESIDE = 'places', MARK = '; the places: their names, the menu, the pumps', D2R = Math.PI / 180;

const n = (v) => { if (!Number.isFinite(v)) throw new Error(`worldscript: ${v} is no number for a place`); return String(+v.toFixed(3)); };
const word = (s) => { if (typeof s !== 'string' || !s.trim()) throw new Error('worldscript: a place without a word where one belongs'); return `'${s.replace(/[\\']/g, '\\$&').replace(/[\r\n]+/g, ' ')}'`; };
const nose = (h) => [Math.cos(h * D2R), Math.sin(h * D2R)];
function rowOf(p) {
  if (!/^[a-z][a-z0-9_]*$/.test(p.id)) throw new Error(`worldscript: "${p.id}" cannot be the word a list is kept by`); if (!(p.ring && p.ring.r > 0)) throw new Error(`worldscript: ${p.id} has no ring to be found by`);
  const [hx, hz] = nose(p.heading), f = p.fuel, [ax, az] = f ? nose(f.heading) : [];
  return `  { id = ${word(p.id)}, name = ${word(p.name)}, kind = ${word(p.kind)}, open = ${p.open === true}, x = ${n(p.x)}, y = ${n(p.y)}, z = ${n(p.z)}, heading = ${n(p.heading)}, hx = ${n(hx)}, hz = ${n(hz)}, ring = { x = ${n(p.ring.x)}, z = ${n(p.ring.z)}, r = ${n(p.ring.r)} }${f ? `, fuel = { x = ${n(f.x)}, z = ${n(f.z)}, w = ${n(f.w)}, d = ${n(f.d)}, ax = ${n(ax)}, az = ${n(az)} }` : ''} },`;
}

// THE PUMP'S SOUND is made here, so it is nobody's: a motor's hum, the hose's hiss and the counter's tick, all of them whole waves in two seconds, so that it runs on without a seam
const RATE = 22050, LASTS = 2;
function pumpSound() {
  const N = RATE * LASTS, out = new Float64Array(N), T = 2 * Math.PI / N; let seed = 20260; const some = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tone = (hz, loud, turn = 0) => { const k = Math.round(hz * LASTS); for (let i = 0; i < N; i++) out[i] += loud * Math.sin(T * k * i + turn); };
  for (const [hz, loud] of [[48, 0.30], [96, 0.22], [144, 0.10], [192, 0.07], [288, 0.04]]) tone(hz, loud, some() * 6.28);
  for (let hz = 400; hz < 5200; hz *= 1.012) tone(hz + some() * 9, 0.016 / Math.sqrt(hz / 400), some() * 6.28);
  for (let t = 0; t < 12; t++) { const at = Math.round((t + 0.25) * N / 12); for (let i = 0; i < 500 && at + i < N; i++) out[at + i] += 0.16 * Math.exp(-i / 70) * Math.sin(i * 0.62); }
  const top = out.reduce((m, v) => Math.max(m, Math.abs(v)), 0), b = Buffer.alloc(44 + N * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) b.writeInt16LE(Math.round(out[i] / top * 0.7 * 32767), 44 + i * 2); return b;
}

function scriptOf(places, { parts = PARTS } = {}) {
  if (!Array.isArray(places) || !places.length) throw new Error('worldscript: no places'); const ids = places.map((p) => p.id), twice = ids.find((id, i) => ids.indexOf(id) !== i); if (twice) throw new Error(`worldscript: "${twice}" is there twice`);
  const read = (f) => fs.readFileSync(path.join(parts, f), 'utf8').replace(/\r\n/g, '\n').trimEnd(), look = fs.existsSync(path.join(parts, 'look.lua')) ? 'look.lua' : 'plain.lua', map = look === 'look.lua' && fs.existsSync(path.join(parts, 'map.lua')) ? [read('map.lua')] : [], pictures = path.join(parts, 'pictures');
  const text = [`-- written by the track builder: ${places.length} places, ${look}, rules.lua`, 'local PLACES = {', ...places.map(rowOf), '}', ...map, 'local LOOK = (function ()', read(look), 'end)()', read('rules.lua'), ''].join('\n');
  const beside = fs.existsSync(pictures) ? fs.readdirSync(pictures).sort().map((f) => ({ name: `${BESIDE}/${f}`, data: fs.readFileSync(path.join(pictures, f)) })) : [];
  return { ini: `${MARK}\r\n[SCRIPT_...]\r\nSCRIPT = ${SCRIPT}\r\n`, files: [{ name: SCRIPT, data: Buffer.from(text) }, { name: `${BESIDE}/pump.wav`, data: pumpSound() }, ...beside] };
}

function withRight(ini) {
  if (!/^WAV_PITCH=extended-/m.test(ini)) throw new Error('worldscript: no surface switches extended physics on, so no script could move a car');
  const l = ini.replace(/\r\n/g, '\n'), HEAD = '[_SCRIPTING_PHYSICS]', at = l.search(/^\[_SCRIPTING_PHYSICS\]/m); if (at < 0) return `${l.trimEnd()}\n\n${HEAD}\nALLOW_TRACK_SCRIPTS=1\n`;
  const from = at + HEAD.length, next = l.slice(from).search(/^\[/m), end = next < 0 ? l.length : from + next, block = l.slice(from, end), line = /^ALLOW_TRACK_SCRIPTS\s*=.*$/m;
  return l.slice(0, from) + (line.test(block) ? block.replace(line, 'ALLOW_TRACK_SCRIPTS=1') : `\nALLOW_TRACK_SCRIPTS=1${block}`) + l.slice(end);
}

async function layInto(folder, { cars, parts } = {}) {
  const ext = path.join(folder, 'extension/ext_config.ini'), surfaces = path.join(folder, 'data/surfaces.ini'); for (const f of [ext, surfaces]) if (!fs.existsSync(f)) throw new Error(`worldscript: ${f} is not there; the world is written first`);
  const { placesOf } = await import('../../app/home/world/spots.js'), { ini, files } = scriptOf(placesOf(cars), { parts }), right = withRight(fs.readFileSync(surfaces, 'utf8')), had = fs.readFileSync(ext, 'utf8').split(ini).join('').trimEnd();   // all that can fail comes before the first write
  for (const f of files) { const to = path.join(folder, 'extension', f.name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, f.data); }
  fs.writeFileSync(surfaces, right); fs.writeFileSync(ext, `${had}\r\n\r\n${ini}`); return files.map((f) => f.name);
}
module.exports = { scriptOf, withRight, layInto, pumpSound, SCRIPT, BESIDE, RATE };
