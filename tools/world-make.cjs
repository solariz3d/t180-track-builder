// world-make.cjs: THE HUB'S WORLD AS A TRACK FOLDER, IN ONE COMMAND: painted, written, what flows and shines laid in, its pits tried, weighed, and packed by Windows. It ends at the first thing that is wrong.
//
//   node tools/world-make.cjs --out <track folder> --look <folder of the land's pictures> [--gb n] [--jobs n] [--only roads,hub] [--once [--but place_well,ring]] [--again] [--no-pack] [--no-small] [--near all|m] [--carry <track folder>]
//       --near: all: what the world is made of comes and goes with the driver, where nothing needs it (src/export/worldstream.js), so that only what is seen from where one is lies on the graphics card; a number: only what is no longer drawn from so many metres on. Off until the whole world was weighed in the game with it
//       --carry: the same world once more in that folder, on the same drive, its pieces near and far stood by a script of its own (src/export/worldcarry.js), for the least on the graphics card. Made anew at each writing; the first folder stays whole, for
//       only what changed is written again into it. Off until the whole world was looked at in the game with it. Not together with --near
//       --no-small: the track builder's own small map (app/preview/world, src/export/smallmap.js) is left as it is; else it is made anew with every writing, or the two would no longer be the same world
//       --gb: the most memory all of it may take; under 25 one hand writes. --once: what stands many times goes into one file with a list (src/export/worldshapes.js); world-shapes.cjs stands them in the game, right after the writing; --but: files that are written out all the same
//   node tools/world-make.cjs --weigh <track folder>        what it weighs: its bytes by kind, and what it takes on the drive
//                                                           (one full map may take BAR there once it is packed: more is said, and ends in an error)
//   node tools/world-make.cjs --pack <track folder>         Windows' own packing (compact, lzx): the files read back the same and take less than half. A file that is written or copied again is unpacked: run it again there
//
// SEVERAL HANDS WRITE AT ONCE (world-ac.cjs openHand), each a program of its own that stands the whole world up, and is given a part as soon as it has none. --jobs says how many at most, MOST without it. Whoever sits at
// the machine comes first: a hand goes on growing long after it has begun, so another is taken on only if SPARE stays free once each has all it will ever hold (NEED). What is written is the same for one hand or for many, and at
// the end it is said how many there were, the most they held and the least that was free.
// ONLY WHAT CHANGED IS WRITTEN AGAIN into a folder that this wrote. Beside it, in <track folder>.parts, every part has noted what it read. The code, the pictures and what lies under all of the world the same: then only the parts
// whose places read differently are written, and with them what all places are in (what is hit, the marks, the settings). Anything else changed, or --again: all of it. <track folder>.fx has what flows and shines,
// <track folder>.whole the world as it was written, .whole.still the files that stand aside in it (src/export/fxlay.js), and <track folder>.kept the pictures that were packed. None of these belongs into the game.
'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), v8 = require('node:v8'), crypto = require('node:crypto'), { fork, spawn } = require('node:child_process'), { Worker } = require('node:worker_threads');
const ROOT = path.join(__dirname, '..'), WORLD = path.join(ROOT, 'app/home/world'), GB = 2 ** 30, NEED = 11 * GB, LANDS_NEED = 2.5 * GB, SPARE = 6 * GB, MOST = 2, HEAP = 10000, BAR = 5e9, READERS = ['ground', 'marks'];
// s, as last timed, where nothing is noted: the long ones are given out first, or one hand would still write when the others are done
const TAKES = { ground: 200, roads: 50, roadside: 50, hub: 40, ring: 12, marks: 40, wild: 35, place_dam: 38, place_farms: 107, place_solartower: 37, place_grandstand: 55, place_solarfarm: 99, place_nuclear: 44, place_cave: 24, place_base: 35, place_town_streets: 106, place_circuit_pits: 54, place_circuit: 55, place_well: 68 };
const LANDS = /^land_\d+$/, AC = () => require('./world-ac.cjs'), LAY = () => require('../src/export/fxlay.js');
const json = (f) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null), keep = (f, v) => { fs.writeFileSync(`${f}.part`, JSON.stringify(v)); fs.renameSync(`${f}.part`, f); };
const sumOfFile = (f) => (fs.existsSync(f) ? crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex') : null);
const roomFor = (free, holds, more = 0, need = NEED) => free - more - holds.reduce((s, v) => s + Math.max(0, need - v), 0) >= need + SPARE;
// how many hands go into so many GB, the one that writes the land among them; never more than were asked for
const byMemory = (gb, jobs) => { if (!gb) return jobs; const n = Math.max(1, 1 + Math.floor((gb * GB - NEED - LANDS_NEED) / NEED)); return jobs ? Math.min(jobs, n) : Math.min(MOST, n); };
const LAID = 'extension/shapes';   // where world-shapes.cjs takes the file of the shapes, which models.ini does not name (src/export/worldlaid.js)
const beside = (out, what) => `${path.resolve(out)}.${what}`, clock = () => { const t0 = Date.now(); return (what) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${what}`); };

// ---- a hand: in this program, or in one of its own ----
async function hereHand(opts) { const h = await AC().openHand(opts); return { ...seenBy(h), ask: (what, ...a) => answer(h, what, a), end: async () => h.close() }; }
const seenBy = (h) => ({ tasks: h.tasks, places: h.places, failed: h.failed, under: h.under() });
const codeOf = () => Object.keys(require.cache).filter((f) => f.startsWith(ROOT) && f !== __filename);
async function answer(h, what, [task, more]) {
  if (what === 'write') { const note = await h.write(task); return { held: process.resourceUsage().maxRSS * 1024, holds: process.memoryUsage.rss(), secs: note.secs, now: h.sumOf(task, note), read: [...h.files, ...codeOf()] }; }
  if (what === 'sum') return h.sum(task, more); if (what === 'fx') { await require('./world-fx.cjs').write(more, true, h.w); return null; }
  if (what === 'join') return h.join(more.map((t) => json(path.join(task, `${t}.json`)))); throw new Error(`world-make: a hand does not know ${what}`);
}
function farHand(opts, heap, k) {
  const file = path.join(opts.parts, `hand_${k}.txt`), log = fs.openSync(file, 'w'), child = fork(__filename, ['--hand'], { cwd: ROOT, execArgv: ['--no-warnings', `--max-old-space-size=${heap}`], stdio: ['ignore', log, log, 'ipc'], windowsHide: true }); fs.closeSync(log); let wait = null;
  const over = (why) => { const w = wait; wait = null; if (w) w.no(new Error(`${why}; the last it said, in ${file}:\n${fs.readFileSync(file, 'utf8').trimEnd().split('\n').slice(-6).join('\n')}`)); };
  child.on('message', ({ is, wrong }) => { const w = wait; wait = null; if (wrong) w.no(new Error(wrong)); else w.yes(is); }); child.on('error', (e) => over(`world-make: hand ${k}: ${e.message}`)); child.on('exit', (code) => over(`world-make: hand ${k} ended, ${code}`));
  const ask = (what, ...a) => new Promise((yes, no) => { wait = { yes, no }; child.send({ what, a }); });
  return { ready: ask('open', opts), ask, end: () => new Promise((yes) => { if (child.exitCode !== null || child.signalCode) return yes(); child.once('exit', yes); return child.kill(); }) };
}
// the least memory the machine had free since then, looked at by a thread of its own: one that writes by itself is too busy to look
function leastFree(every = 500) {
  const seen = new Float64Array(new SharedArrayBuffer(16)), of = new Worker(`const { workerData: { seen, every } } = require('node:worker_threads'), os = require('node:os'); setInterval(() => { seen[0] = Math.min(seen[0], os.freemem()); seen[1]++; }, every);`, { eval: true, workerData: { seen, every } });
  seen[0] = os.freemem(); of.unref(); return { get least() { return seen[0]; }, get looks() { return seen[1]; }, end: () => of.terminate() };
}
// the other side of farHand
function serve() { let h = null; process.on('disconnect', () => process.exit(1)); process.on('message', async ({ what, a }) => { try { if (what === 'open') { const say = clock(); h = await AC().openHand({ ...a[0], say }); process.send({ is: { ...seenBy(h), holds: process.memoryUsage.rss() } }); return; } const is = await answer(h, what, a); if (what === 'write') console.log(`${a[0]}: ${is.secs.toFixed(0)} s, ${(process.memoryUsage.rss() / GB).toFixed(1)} GB held, ${(process.resourceUsage().maxRSS * 1024 / GB).toFixed(1)} at most`); process.send({ is }); } catch (e) { process.send({ wrong: e.stack }); } }); }

// ---- what the last writing stood on ----
// all of the world's own files but the places and their pictures: a place is known by what is read of it, and a picture by who read it
const underAll = () => fs.readdirSync(WORLD, { withFileTypes: true }).filter((e) => !['areas', 'assets'].includes(e.name)).flatMap((e) => (e.isDirectory() ? fs.readdirSync(path.join(WORLD, e.name), { recursive: true, withFileTypes: true }).filter((q) => q.isFile()).map((q) => path.join(q.parentPath, q.name)) : [path.join(WORLD, e.name)]));
const sums = (files) => Object.fromEntries(files.map((f) => [f, sumOfFile(f)]));
function moved(last, { cell, look, once = false, but = [] }) { if (!last) return 'nothing is noted of it'; if (last.cell !== cell || last.look !== look || !!last.once !== once || (last.but || []).join() !== but.join()) return 'it was asked for in another way'; const now = underAll(), had = new Set(last.world); if (now.length !== had.size || now.some((f) => !had.has(f))) return 'the world has other files under it'; const f = Object.keys(last.files).find((q) => sumOfFile(q) !== last.files[q]); return f ? `${path.relative(ROOT, f)} changed` : null; }

// -> { names, written }: the models in the order of models.ini, and the parts that were written now
async function writeWorld({ out, look = null, only = null, again = false, cell = 640, jobs = 0, heap = HEAP, fx = null, once = false, but = [], name = path.basename(path.resolve(out)), parts = beside(out, 'parts'), need = NEED, say = clock() }) {
  const opts = { out: path.resolve(out), parts, look: look && path.resolve(look), cell, only, once, but, name }, baseFile = path.join(parts, 'base.json'); let last = json(baseFile), all = moved(last, { cell, look: opts.look, once, but });
  if (!last && !again && fs.existsSync(out)) { const there = fs.readdirSync(out).filter((f) => f.endsWith('.kn5')); if (there.length) throw new Error(`world-make: ${there[0]}${there.length > 1 ? ` and ${there.length - 1} more are` : ' is'} already in ${out}, and nothing says how they were written; --again writes over them`); }
  fs.mkdirSync(parts, { recursive: true }); const most = jobs || MOST, hands = [], noteOf = (t) => json(path.join(parts, `${t}.json`)); let opened = 0, landToCome = false;
  const open = async () => { const k = opened++; if (most === 1) { const h = await hereHand({ ...opts, say }); hands.push(h); return h; } const h = farHand(opts, heap, k); hands.push(h); seen.hands = Math.max(seen.hands, hands.length); Object.assign(h, await h.ready); say(`hand ${k} has the world standing`); return h; };
  // is there room for one more, when those there are have grown to what they will hold?
  const seen = { hands: 0, held: 0 }, free = leastFree(); const room = () => roomFor(os.freemem(), hands.map((h) => h.holds || 0), landToCome ? LANDS_NEED : 0, need);   // (need: what a hand comes to hold; the smallest places take less)
  // (the hand that writes the land holds all of it at once)
  // as many hands as there is work and memory for; each takes the next piece as soon as it has none. The first stays for what comes after all of it
  const share = async (work, does, { last = false } = {}) => { const left = [...work], busy = new Set(); let wrong = null;
    const run = async (h) => { while (left.length && !wrong) await does(h, left.shift()); if (last && h !== hands[0]) { hands.splice(hands.indexOf(h), 1); await h.end(); } }, start = (p) => { const q = p.catch((e) => { wrong = wrong || e; }).finally(() => busy.delete(q)); busy.add(q); }; for (const h of [...hands]) start(run(h));
    while (busy.size && !wrong) { let coming = null; if (!wrong && left.length > 1 && hands.length < most && room()) coming = open(); if (coming) { let h = null; const ready = coming.then((q) => { h = q; }, (e) => { wrong = wrong || e; }); start(ready); await ready; if (h) start(run(h)); } else await Promise.race([...busy, new Promise((yes) => { setTimeout(yes, 3000).unref(); })]); }
    if (wrong) throw wrong; };
  try {
    const hand = await open(); for (const f of hand.failed) { console.log(f); process.exitCode = 1; } const tasks = hand.tasks; if (!tasks.length) throw new Error(`world-make: there is nothing called ${only}`);
    if (!all && last.under !== hand.under) all = 'what lies under all of it changed'; if (!all && last.places.join() !== hand.places.join()) { if ([...last.places].sort().join() === [...hand.places].sort().join()) hand.places = last.places; else all = 'other places stand in it'; }
    if (all && last && only) throw new Error(`world-make: ${all}, so all of ${out} has to be written, not only ${only}; a part alone goes into a new folder`);
    // (what was written before goes first, or a place that is no longer in the world would stay in its folder)
    if (all) { for (const f of fs.readdirSync(parts).filter((q) => q.endsWith('.json'))) { const n = json(path.join(parts, f)); for (const q of Array.isArray(n) ? n : Array.isArray(n.files) ? n.files.map((v) => v.name) : []) fs.rmSync(path.join(out, q), { force: true }); } for (const f of fs.readdirSync(parts)) if (/\.(json|vao|made|shapes)$/.test(f)) fs.unlinkSync(path.join(parts, f)); last = { cell, look: opts.look, once, but, under: hand.under, places: hand.places, world: underAll(), files: {} }; Object.assign(last.files, sums(last.world)); keep(baseFile, last); say(`all is written: ${all}`); }
    // which parts are as they were
    const stale = new Set(), whole = (n) => n.files.every((f) => { const at = path.join(out, f.name); if (!fs.existsSync(at)) return false; const { size, mtimeMs } = fs.statSync(at); return size === f.bytes && Math.abs(mtimeMs - f.at) < 2; }), asked = []; for (const t of tasks) { const n = noteOf(t); if (again || !n || !whole(n)) stale.add(t); else if (!READERS.includes(t) && n.calls.length) asked.push(t); }
    if (asked.length) { await share(asked, async (h, t) => { const n = noteOf(t); if (await h.ask('sum', t, n) !== n.now) { stale.add(t); say(`${t} is not as it was`); } }); say(`${asked.length} parts were read again, ${asked.filter((t) => stale.has(t)).length} of them have changed`); }
    if ([...stale].some((t) => !/^(land_\d+|roads|roadside|wild|marks|ground)$/.test(t))) for (const t of READERS) if (tasks.includes(t)) stale.add(t);
    const takes = (t) => TAKES[t] || (LANDS.test(t) ? 45 : 10), work = [...stale].sort((a, b) => takes(b) - takes(a)); if (fx && (work.length || !fs.existsSync(path.join(fx, LAY().LIST)))) work.push('fx');
    // the land's sheets are one piece: whoever writes one has to hold all of the land
    const sheets = work.filter((t) => LANDS.test(t)).sort(), pieces = [...(sheets.length ? [{ sheets }] : []), ...work.filter((t) => !LANDS.test(t))]; landToCome = sheets.length > 0;
    const part = async (h, t) => { if (t === 'fx') { await h.ask('fx', null, fx); say('what flows, steams and shines'); return; } const { secs, now, read, held, holds } = await h.ask('write', t); h.holds = holds; seen.held = Math.max(seen.held, held); const n = noteOf(t); n.now = now; keep(path.join(parts, `${t}.json`), n); let more = false; for (const f of read) if (!(f in last.files) && !f.startsWith(parts) && !f.startsWith(opts.out + path.sep)) { last.files[f] = sumOfFile(f); more = true; } if (more) keep(baseFile, last); say(`${t}, ${secs.toFixed(0)} s`); };
    await share(pieces, async (h, p) => { if (p.sheets) { for (const t of p.sheets) await part(h, t); landToCome = false; } else await part(h, p); }, { last: true });
    // the order of the files: what comes before the places, the places as the desert took them in, and what comes after
    const order = ['ground', ...Array.from({ length: 64 }, (_, k) => `land_${k}`), 'roads', 'roadside', 'hub', 'ring', ...last.places.map((p) => `place_${p}`), 'marks', 'wild', 'rock_and_water', 'other'], had = order.filter((t) => noteOf(t)); let names = json(path.join(parts, 'names.json')), rows = had.map(noteOf);
    if (work.length || !names || names.some((f) => !fs.existsSync(path.join(out, f)) && !fs.existsSync(path.join(out, LAID, f)))) { const all = await hands[0].ask('join', parts, had); names = [...all.names, ...all.more]; keep(path.join(parts, 'names.json'), names); say('what the files say together'); }
    for (const l of AC().toldOf(rows)) console.log(l); if (work.length) say(`${Math.max(1, seen.hands)} at once at most; one held ${(seen.held / GB).toFixed(1)} GB at most, and never less than ${(free.least / GB).toFixed(1)} GB of the machine was free`); return { names, written: work };
  } finally { await free.end(); await Promise.all(hands.map((h) => h.end())); }
}

// ---- what a folder weighs ----
const MB = (v) => (v / 1e6).toFixed(0).padStart(7);
function weigh(dir) {
  const files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.join(e.parentPath, e.name)), kinds = { 'what stands': 0, 'the land and its strip': 0, 'what flows and shines': 0, pictures: 0, 'what is hit': 0, 'all else': 0 }; let bytes = 0, drive = 0;
  for (const f of files) { const { size, blocks } = fs.statSync(f), name = path.basename(f); bytes += size; drive += blocks * 512; if (!name.endsWith('.kn5')) { kinds['all else'] += size; continue; } const r = AC().readBack(f), own = /^(land_\d+|roadside_land)\.kn5$/.test(name) ? 'the land and its strip' : /^fx_/.test(name) ? 'what flows and shines' : 'what stands'; let rest = size;
    const add = (k, v) => { kinds[k] += v; rest -= v; }; for (const t of r.textures) add('pictures', t.bytes); for (const m of r.meshes) add(m.drawn ? own : 'what is hit', 44 * m.points + 6 * m.triangles); kinds['all else'] += rest; }
  return { files: files.length, bytes, drive, kinds, packed: drive < 0.9 * bytes };
}
const over = (w) => w.packed && w.drive > BAR, weight = (dir) => { const w = weigh(dir); console.log(`${path.basename(dir)}: ${(w.bytes / 1e9).toFixed(2)} GB in ${w.files} files, and it takes ${(w.drive / 1e9).toFixed(2)} GB on the drive`); for (const [k, v] of Object.entries(w.kinds)) console.log(`${MB(v)} MB  ${k}`); if (over(w)) { console.log(`TOO HEAVY: packed it takes ${((w.drive - BAR) / 1e9).toFixed(2)} GB more than the ${BAR / 1e9} a map may take`); process.exitCode = 1; } return w; };
const run = (what, args, more = {}) => new Promise((yes, no) => { spawn(what, args, { stdio: 'inherit', windowsHide: true, ...more }).on('error', no).on('exit', (code) => (code ? no(new Error(`world-make: ${path.basename(what)} ${args[0]} ended with ${code}`)) : yes())); });
async function pack(dir) { if (process.platform !== 'win32') return console.log('not packed: only Windows packs a folder in place'); return run(path.join(process.env.SystemRoot || 'C:/Windows', 'System32/compact.exe'), ['/c', '/s', '/a', '/q', '/exe:lzx'], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] }); }

// ---- all of it, one after the other ----
// THE FOLDER THAT IS WRITTEN IS NOT THE ONE THAT IS PLAYED where the pictures go into one file (world-pictures.cjs): that step changes every file, and the next writing has to find its own again. Then the world is written into
// <track folder>.whole, and the track folder is made out of it anew each time something changed. Without that tool the two are one
const PICTURES = path.join(__dirname, 'world-pictures.cjs'), STANDS = path.join(__dirname, 'world-shapes.cjs');
async function make({ out, look, only, again, jobs, packed, heap, once, but, small, near, carry }) {
  const say = clock(), dir = path.resolve(out), apart = fs.existsSync(PICTURES), whole = apart ? beside(dir, 'whole') : dir, parts = beside(dir, 'parts'), fx = beside(dir, 'fx'), LIT = require('../src/export/worldglow.js'), flag = (n) => path.join(parts, n), had = (n) => { const f = flag(n), is = fs.existsSync(f); fs.rmSync(f, { force: true }); return is; }, set = (n) => fs.writeFileSync(flag(n), '');
  if (once && !fs.existsSync(STANDS)) throw new Error(`world-make: --once writes what stands many times into a list, and ${path.basename(STANDS)}, which stands it in the game, is not here`);
  if (!fs.existsSync(look) || Array.from({ length: 8 }, (_, k) => k).some((k) => ['', '_mask'].some((m) => !fs.existsSync(path.join(look, `land_${k}${m}.dds`))))) { await run(process.execPath, ['--no-warnings', path.join(__dirname, 'world-ac.cjs'), '--paint', look, '--jobs', String(Math.max(1, Math.min(2, jobs || 2, Math.floor((os.freemem() - SPARE) / (3 * GB)))))]); say('the land is painted'); }
  if (apart && fs.existsSync(dir) && fs.readdirSync(dir).length && !fs.existsSync(flag('ours'))) throw new Error(`world-make: ${dir} is there already and was not made by this; it would be made anew. Another name, or take it away`);
  if (fs.existsSync(path.join(whole, 'models.ini'))) { LAY().takeFolder(whole); say('what flows and shines is out'); }
  const lit = had('lit');   // (a run that was cut off before its lamps were laid leaves no such mark: they are laid by the next)
  const { written } = await writeWorld({ out: whole, parts, name: path.basename(dir), look, only, again, jobs, heap, once, but, fx, say }); if (process.exitCode) throw new Error('world-make: something was not built; it is named above');
  if (once && !fs.existsSync(path.join(whole, 'shapes.json'))) say('nothing in it stands many times'); else if (once) { await run(process.execPath, ['--no-warnings', STANDS, whole]); say('what stands many times stands from its list'); }
  if (written.length || !lit) { const s = LIT.litInto(whole, fx, () => {}); say(`${s.lamps} lamps light what lies round them, ${s.triangles} triangles`); } set('lit'); LAY().layFolder(fx, whole); say('what flows and shines is in');
  if (apart && (written.length || !had('done') || !fs.existsSync(dir))) { fs.rmSync(flag('done'), { force: true }); set('ours'); fs.rmSync(dir, { recursive: true, force: true }); await run(process.execPath, ['--no-warnings', PICTURES, whole, '--to', dir, '--apart', '--kept', beside(dir, 'kept')]); say('the pictures are packed, and every file has its own'); }
  if (fs.existsSync(path.join(dir, 'ground.kn5'))) { if (AC().readPits(dir).length) throw new Error('world-make: the pits'); say('the pits are tried'); }
  if (small && written.length && !only) { await run(process.execPath, ['--no-warnings', `--max-old-space-size=${heap}`, path.join(__dirname, 'world-ac.cjs'), '--small', AC().SMALL]); say('the builder\'s small map is made anew'); }
  const streamed = require('../src/export/worldstream.js').nearOnly(dir, near); if (streamed) say(`only what is near is on the card: ${streamed.stream.length} files come and go, ${streamed.not.length} stay`);   // after all that writes settings or scripts, for it asks them what they name
  if (carry) { const to = path.resolve(carry), mark = beside(to, 'carried'); if (fs.existsSync(to)) { if (!fs.existsSync(mark)) throw new Error(`world-make: ${to} is there already and was not made by this. Another name, or take it away`); fs.rmSync(to, { recursive: true, force: true }); } const c = require('../src/export/worldcarry.js').twin(dir, to); fs.writeFileSync(mark, ''); say(`${c.pieces} pieces carried in ${to}`); }
  if (packed) { await pack(dir); if (carry) await pack(path.resolve(carry)); say('packed'); } set('done'); weight(dir); say('done');
}
async function main(argv) {
  const text = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; const v = argv[i + 1]; if (!v || v.startsWith('--')) throw new Error(`world-make: --${k} needs a value`); return v; }, number = (k, d) => { const v = text(k); if (v === null) return d; if (!/^[1-9]\d*$/.test(v)) throw new Error(`world-make: --${k} ${v} is no number of them`); return Number(v); };
  if (text('weigh')) return weight(text('weigh')); if (text('pack')) { const dir = path.resolve(text('pack')); if (!fs.existsSync(path.join(dir, 'models.ini'))) throw new Error(`world-make: ${dir} is no track folder`); await pack(dir); return weight(dir); }
  // one hand writes in this very program, which has less than half of what the largest places take unless it was started with it
  const heap = number('heap', HEAP); if (v8.getHeapStatistics().heap_size_limit < heap * 0.9 * 2 ** 20) { await run(process.execPath, ['--no-warnings', `--max-old-space-size=${heap}`, __filename, ...argv]); return; }
  const out = text('out'), look = text('look'), only = text('only'); if (!out || !look) throw new Error('world-make: --out <track folder> and --look <folder of the land\'s pictures>, or --weigh or --pack <track folder>');
  const carry = text('carry'); if (carry && (text('near') || path.resolve(carry) === path.resolve(out))) throw new Error('world-make: --carry <another track folder>, and not together with --near');
  return make({ out, look, only: only && only.split(','), again: argv.includes('--again'), jobs: byMemory(number('gb', 0), number('jobs', 0)), once: argv.includes('--once'), but: (text('but') || '').split(',').filter(Boolean), heap, packed: !argv.includes('--no-pack'), small: !argv.includes('--no-small'), near: text('near') === 'all' ? Infinity : number('near', 0), carry });
}
module.exports = { writeWorld, weigh, over, pack, moved, roomFor, byMemory, leastFree };
if (require.main === module) { if (process.argv.includes('--hand')) serve(); else main(process.argv.slice(2)).then(() => process.exit(process.exitCode || 0), (e) => { console.error(e.stack); process.exit(1); }); }
