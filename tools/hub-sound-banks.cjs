'use strict';
/* hub-sound-banks.cjs: which of the installed T-180s' sound banks read, and which hold a starter, an idle, revs and a switching off.
 *
 *   node tools/hub-sound-banks.cjs <game folder> <out folder>           writes <out folder>/banks.json, one row a car, and prints it as a table
 *   node tools/hub-sound-banks.cjs <game folder> --decode <n> <folder>  writes car n's parts there as plain sound files, and parts.json: how each is played
 *
 * <game folder> is the one that holds content/cars. LABELS ONLY: a car is "car 1" to "car N", in the order they are found; no name, id, path or sample's name
 * is printed or written, and an error of the disk is given by its code (its words hold the path). It reads the game and writes nothing there.
 * What it decodes is the car's maker's own sound: it stays on this machine and is never committed. It plays nothing. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { readBank } = require('../app/home/world/sound/bank.js');
const { recipeOf, partsOf } = require('../app/home/world/sound/recipe.js');

// a T-180 is told by its id, its name or its tags, as the app tells it
const ext = (f) => path.extname(f).toLowerCase(), low = (a, b) => a.toLowerCase().localeCompare(b.toLowerCase());
function findCars(game) {
  const dir = path.join(game, 'content', 'cars');
  const isT180 = (id) => {
    if (/t180/i.test(id)) return true;
    const f = path.join(dir, id, 'ui', 'ui_car.json'); if (!fs.existsSync(f)) return false;
    try { const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); return /t-?180/i.test(String(j.name || '')) || (Array.isArray(j.tags) && j.tags.some((t) => /^t-?180$/i.test(String(t).trim()))); } catch (e) { if (e instanceof SyntaxError) return false; throw e; }
  };
  const bodies = (id) => fs.readdirSync(path.join(dir, id)).filter((f) => ext(f) === '.kn5' && f.toLowerCase() !== 'collider.kn5').length;
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(low).filter(isT180).filter((id) => bodies(id) === 1).map((id) => path.join(dir, id, 'sfx'));
}
function bankOf(sfx) {
  const all = fs.existsSync(sfx) ? fs.readdirSync(sfx).filter((f) => ext(f) === '.bank') : [];
  if (all.length !== 1) throw new Error(all.length ? `${all.length} banks in its sfx folder, and which is the car's is not known` : 'no bank in its sfx folder');
  const b = fs.readFileSync(path.join(sfx, all[0])); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const plain = (e) => (e.code && e.syscall ? `the disk said ${e.code}` : e.message);

// ---- a plain sound file, 16 bits, and a reader of its own to hold it to what the bank's header said ----
function wav(chans, freq) {
  const n = chans[0].length, c = chans.length, b = Buffer.alloc(44 + n * c * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22);
  b.writeUInt32LE(freq, 24); b.writeUInt32LE(freq * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40);
  for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(chans[k][i] * 32768))), o);
  return b;
}
const wavSays = (b) => ({ freq: b.readUInt32LE(24), chans: b.readUInt16LE(22), count: (b.length - 44) / b.readUInt16LE(32) });
function decode(bank, i) {
  const s = bank.samples[i], b = wav(bank.pcm(i), s.freq), is = wavSays(b);
  for (const k of ['freq', 'chans', 'count']) if (is[k] !== s[k]) throw new Error(`sample ${i} decodes to ${k} ${is[k]} and its header says ${s[k]}`);
  return b;
}

function rowOf(sfx, n, seen) {
  const row = { car: `car ${n}`, reads: false, why: null, sameBankAs: null, codec: null, samples: 0, decoded: 0, engine: null };
  const part = (list) => ({ has: list.length > 0, count: list.length });
  try {
    const buf = bankOf(sfx), hash = crypto.createHash('sha256').update(new Uint8Array(buf)).digest('hex');
    if (seen.has(hash)) row.sameBankAs = seen.get(hash); else seen.set(hash, row.car);
    const bank = readBank(buf); row.codec = bank.codec; row.samples = bank.samples.length;
    const recipe = recipeOf(buf), p = partsOf(bank, recipe), events = Object.keys(recipe.events);
    row.engine = p.engine && { event: events.indexOf(p.engine) + 1, of: events.length, empty: Object.values(recipe.events).filter((e) => e.empty).length };
    Object.assign(row, { starter: part(p.starter), idle: part(p.idle), revs: part(p.revs), overrun: part(p.overrun), off: part(p.off), told: p.why, notes: recipe.notes });
    for (const s of bank.samples) { decode(bank, s.index); row.decoded++; }
    row.reads = true;
  } catch (e) { row.why = plain(e); }
  return row;
}

function decodeCar(sfx, to) {
  const buf = bankOf(sfx), bank = readBank(buf), p = partsOf(bank, recipeOf(buf)), files = new Map();
  fs.mkdirSync(to, { recursive: true });
  const file = (part) => (i) => { if (!files.has(i)) { files.set(i, `${part}-${[...files.values()].filter((f) => f.startsWith(part + '-')).length + 1}.wav`); fs.writeFileSync(path.join(to, files.get(i)), decode(bank, i)); } return files.get(i); };
  const layers = (part, list) => list.map((l) => ({ file: file(part)(l.sample), ...l }));
  const out = { starter: p.starter.map(file('starter')), idle: layers('idle', p.idle), revs: layers('revs', p.revs), off: p.off.map(file('off')), overrun: p.overrun.map((l) => p.revs.indexOf(l)), why: p.why };
  fs.writeFileSync(path.join(to, 'parts.json'), JSON.stringify(out, null, 1));
  return files.size;
}

function main(args) {
  const at = args.indexOf('--decode'), [game, outTo] = at < 0 ? args : args.slice(0, at), usage = 'node tools/hub-sound-banks.cjs <game folder> <out folder> | <game folder> --decode <n> <folder>';
  const [n, folder] = at < 0 ? [] : [Number(args[at + 1]), args[at + 2]];
  if (!game || (at < 0 ? !outTo : !folder)) throw new Error(usage);
  for (const f of [outTo, folder].filter(Boolean)) { const r = path.relative(path.resolve(game), path.resolve(f)); if (!r.startsWith('..') && !path.isAbsolute(r)) throw new Error('it writes nothing in the game\'s folder'); }
  const cars = findCars(game);
  if (at >= 0) {
    if (!Number.isInteger(n) || n < 1 || n > cars.length) throw new Error(`there are cars 1 to ${cars.length}`);
    console.log(`car ${n}: ${decodeCar(cars[n - 1], folder)} sound files written, and parts.json`);
  }
  if (!outTo) return;
  const seen = new Map(), rows = cars.map((c, i) => rowOf(c, i + 1, seen)), yes = (p) => (p ? (p.has ? `yes ${p.count}` : 'no') : '-');
  fs.mkdirSync(outTo, { recursive: true }); fs.writeFileSync(path.join(outTo, 'banks.json'), JSON.stringify(rows, null, 1));
  const line = (...c) => console.log(c.map((x, i) => String(x).padEnd([8, 7, 9, 9, 10, 9, 9, 9, 9, 9, 0][i])).join(''));
  line('car', 'reads', 'codec', 'samples', 'engine', 'starter*', 'idle', 'revs', 'overrun', 'off*', 'same bank as, or why not');
  for (const r of rows) line(r.car, r.reads ? 'yes' : 'no', r.codec || '-', r.samples, r.engine ? `${r.engine.event} of ${r.engine.of}` : 'none', yes(r.starter), yes(r.idle), yes(r.revs), yes(r.overrun), yes(r.off), r.why || r.sameBankAs || '');
  console.log(`${rows.filter((r) => r.reads).length} of ${rows.length} read; ${seen.size} different banks. * told by a sample's name alone: "told" in banks.json says what plays it`);
}

if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(plain(e)); process.exitCode = 1; } }
module.exports = { wav, wavSays, decode, findCars };
