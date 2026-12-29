// worldonce.js: EACH PICTURE OF A WRITTEN WORLD ONCE, AND PACKED. The last step over a track folder of many kn5: the files are written as before, each with all the pictures its materials name, and this takes them out again into one
// file, pictures.kn5, that the game reads first.
//
//   await once(from, { to, only, most, kept, tell, apart, workers, say })   -> what it did (below). to: a new folder, or `from` itself. only: a list of file names, just these. kept: a folder that keeps what was packed, by what it was, for the
//                                                                  next time. tell: true writes nothing and only counts. most: how far off a packed picture may be, of 255 (rms); over that it stays as it is, and is named.
//                                                                  apart: true only packs: every file keeps all its pictures and there is no pictures.kn5
//   await each(from, { to, only, say })            -> the way back, for a world already written once(): every file gets the pictures its materials wear out of pictures.kn5 again, and that file goes. to: a new folder.
//                                                                  only: just these files; pictures.kn5 then stays for the others
//   faults(folder)                                     -> every reason why a thing in that folder would be drawn without its picture or in another's; [] when there is none
//   picturesIn(file) -> { version, textures: [{ name, at, bytes }], materials: [{ name, shader, samplers }], rest }     rest: where the file goes on after its pictures
//
// NOT FOR A MAP THAT IS PLAYED WITH THE SHADERS PATCH: seen in the game with it, a file whose pictures lie only in pictures.kn5 is drawn bright magenta, and right again once it has its own (each, or apart). What follows was read in the game's own code.
// WHY ONE FILE'S PICTURE SERVES ANOTHER. The game keeps a picture under the FOLDER its kn5 lies in and the picture's name; the file's own name is no part of it. A second file with a picture of that name does not read it again, and a
// material whose picture is not in its own file is given the folder's one of that name. The game's own cars live by it: their shapes for afar carry no pictures at all. So of one name there can be one picture only: two that differ are refused here.
// It must have been read by then, so pictures.kn5 stands first in models.ini.
// WHAT STAYS WHERE IT WAS: a picture that the track's settings (extension/*.ini, RESOURCE_TEXTURE) lay on a material stays in the files of that material as well: from where the Shaders Patch takes those is not known.
// What a file holds after its pictures (materials, shapes) is copied byte for byte.
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto'), { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');
const { writeKn5 } = require('./kn5write.js'), { packDds } = require('./worldpictures.js'), { modelsIni } = require('./trackfiles.js'), FINE = require('./bc7.js');
const ALL = 'pictures.kn5', MOST = 5.5, HEAD = 128, BLOCKS = 148, CHUNK = 1 << 26;

function picturesIn(file) {
  const fd = fs.openSync(file, 'r'); let o = 0; try {
    const read = (n) => { const b = Buffer.alloc(n); if (fs.readSync(fd, b, 0, n, o) !== n) throw new Error(`once: ${file} ends too soon`); o += n; return b; }, i32 = () => read(4).readInt32LE(0), str = () => read(i32()).toString('utf8'); if (read(6).toString('latin1') !== 'sc6969') throw new Error(`once: ${file} is no kn5`);
    const version = i32(); if (version > 5) i32(); const count = o, textures = []; for (let k = i32(); k > 0; k--) { const there = i32(); if (!there) continue; const name = str(), bytes = i32(); textures.push({ name, at: o, bytes }); o += bytes; }
    const rest = o, materials = []; for (let k = i32(); k > 0; k--) { const name = str(), shader = str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } const samplers = []; for (let s = i32(); s > 0; s--) { str(); i32(); samplers.push(str()); } materials.push({ name, shader, samplers }); }
    return { version, count, textures, materials, rest, size: fs.fstatSync(fd).size }; } finally { fs.closeSync(fd); }
}
const cutOut = (file, at, n) => { const fd = fs.openSync(file, 'r'), b = Buffer.alloc(n); try { if (fs.readSync(fd, b, 0, n, at) !== n) throw new Error(`once: ${file} ends too soon`); } finally { fs.closeSync(fd); } return b; };
const key = (name) => name.toLowerCase(), hashOf = (b) => crypto.createHash('sha1').update(b).digest('hex');
const modelsOf = (dir) => { const f = path.join(dir, 'models.ini'); if (!fs.existsSync(f)) throw new Error(`once: ${dir} is no track folder: it has no models.ini`); return [...fs.readFileSync(f, 'utf8').matchAll(/^FILE\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]); };

// the settings' own pictures: [{ like: does this material wear them, names }]
function laidOn(dir) {
  const ext = path.join(dir, 'extension'), out = []; if (!fs.existsSync(ext)) return out;
  for (const f of fs.readdirSync(ext).filter((n) => /\.ini$/i.test(n))) for (const s of fs.readFileSync(path.join(ext, f), 'utf8').split(/^\s*(?=\[)/m)) {
    const names = [...s.matchAll(/^\s*RESOURCE_TEXTURE_\w+\s*=\s*([^;\r\n]+)/gm)].map((m) => key(m[1].trim())); if (!names.length) continue; const said = /^\s*MATERIALS\s*=\s*([^;\r\n]+)/m.exec(s);
    const like = said && said[1].split(',').map((t) => new RegExp(`^${t.trim().replace(/[.*+^${}()|[\]\\]/g, '\\$&').replace(/\?/g, '.*')}$`, 'i')); out.push({ names, like: like ? (m) => like.some((r) => r.test(m)) : () => true }); }
  return out;
}
const staysIn = (file, laid) => new Set(laid.filter((l) => file.materials.some((m) => l.like(m.name))).flatMap((l) => l.names));

const isRaw = (b) => b.length > HEAD && b.toString('latin1', 0, 4) === 'DDS ' && b.readUInt32LE(80) === 0x41 && b.readUInt32LE(88) === 32 && b.readUInt32LE(92) === 0x00ff0000;
const whole = (b) => b.readUInt32LE(16) % 4 === 0 && b.readUInt32LE(12) % 4 === 0, SMALL = 1 << 12;   // SMALL: bytes; under that nothing is won
if (!isMainThread && workerData && workerData.worldonce) parentPort.on('message', ({ id, data }) => { const { bytes, rms, worst } = packDds(Buffer.from(data), { fine: true }); parentPort.postMessage({ id, bytes, rms, worst }); });
// jobs: [{ data }] -> each gets { bytes, rms, worst }; the largest first, a program thread each
function packAll(jobs, workers) {
  const wait = [...jobs].sort((a, b) => a.data.length - b.data.length); let left = jobs.length; if (!left) return Promise.resolve();
  return new Promise((yes, no) => { const crew = Array.from({ length: Math.min(workers, left) }, () => new Worker(__filename, { workerData: { worldonce: true } })), end = (e) => { for (const w of crew) w.terminate(); if (e) no(e); else yes(); };
    for (const w of crew) { let job = null; const next = () => { job = wait.pop(); if (job) w.postMessage({ id: 0, data: job.data }); }; w.on('error', end); w.on('message', (m) => { job.is = { bytes: Buffer.from(m.bytes.buffer, m.bytes.byteOffset, m.bytes.length), rms: m.rms, worst: m.worst }; if (--left) next(); else end(); }); next(); } });
}

// two pictures of one name are the same one if one of them is only the other packed. Their dots, full size:
function dotsOf(b) {
  const h = b.readUInt32LE(12), w = b.readUInt32LE(16), out = new Uint8Array(4 * w * h); if (isRaw(b)) { for (let i = 0; i < 4 * w * h; i += 4) { out[i] = b[HEAD + i + 2]; out[i + 1] = b[HEAD + i + 1]; out[i + 2] = b[HEAD + i]; out[i + 3] = b[HEAD + i + 3]; } return { w, h, out }; }
  if (b.toString('latin1', 84, 88) !== 'DX10' || b.readUInt32LE(128) !== 98) return null; const T = new Uint8Array(64); for (let y = 0, o = BLOCKS; y < h; y += 4) for (let x = 0; x < w; x += 4, o += 16) { FINE.unpack(b, o, T); for (let j = 0; j < 4 && y + j < h; j++) for (let i = 0; i < 4 && x + i < w; i++) for (let c = 0; c < 4; c++) out[4 * ((y + j) * w + x + i) + c] = T[4 * (4 * j + i) + c]; } return { w, h, out };
}
function samePicture(a, b) { const p = dotsOf(a), q = dotsOf(b); if (!p || !q || p.w !== q.w || p.h !== q.h) return false; let s = 0; for (let i = 0; i < p.out.length; i++) s += (p.out[i] - q.out[i]) ** 2; return Math.sqrt(s / p.out.length) < 3; }

const i32 = (v) => { const b = Buffer.alloc(4); b.writeInt32LE(v); return b; };
// a kn5 anew: its head, these pictures, and the rest of it as it was
function writeWith(from, info, textures, to) {
  const part = `${to}.part`, out = fs.openSync(part, 'w'), src = fs.openSync(from, 'r'); try {
    const copy = (at, end) => { const b = Buffer.alloc(Math.min(CHUNK, Math.max(0, end - at))); while (at < end) { const n = fs.readSync(src, b, 0, Math.min(b.length, end - at), at); if (!n) throw new Error(`once: ${from} ends too soon`); fs.writeSync(out, b, 0, n); at += n; } };
    copy(0, info.count); fs.writeSync(out, i32(textures.length)); for (const t of textures) { const n = Buffer.from(t.name, 'utf8'); fs.writeSync(out, Buffer.concat([i32(1), i32(n.length), n, i32(t.data.length)])); fs.writeSync(out, t.data); } copy(info.rest, info.size);
  } finally { fs.closeSync(out); fs.closeSync(src); } fs.renameSync(part, to);
}
// the file that has them all: one triangle, far under the ground and never near enough to be drawn, wears the first
function writeAll(textures, to) {
  const t = textures[0], mesh = { type: 'mesh', name: 'PICTURES', material: 0, positions: new Float32Array([0, -900, 0, 0, -900, 0.01, 0.01, -900, 0]), normals: new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), uvs: new Float32Array([0, 0, 0, 1, 1, 0]), indices: new Uint16Array([0, 1, 2]), castShadows: false, visible: true, transparent: false, renderable: true, lodIn: 0, lodOut: 1 };
  const own = `${to}.own`; fs.writeFileSync(own, writeKn5({ textures: [{ name: t.name, data: t.data }], materials: [{ name: 'pictures', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [['ksAmbient', 0.4], ['ksDiffuse', 0.4], ['ksSpecular', 0], ['ksSpecularEXP', 1]].map(([name, v]) => ({ name, value: [v] })), samplers: [{ name: 'txDiffuse', slot: 0, texture: t.name }] }], root: { type: 'dummy', name: 'pictures', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [mesh] } }));
  try { writeWith(own, picturesIn(own), textures, to); } finally { fs.unlinkSync(own); }
}

async function once(from, { to = null, only = null, most = MOST, kept = null, tell = false, apart = false, workers = Math.max(1, Math.min(8, os.cpus().length - 4)), say = () => {} } = {}) {
  if (!to && !tell) throw new Error('once: say where to, or tell'); const named = modelsOf(from); if (named.includes(ALL)) throw new Error(`once: ${from} has its pictures once already`);
  const files = named.filter((f) => !only || only.includes(f)); if (!files.length) throw new Error('once: no file to work on'); const laid = laidOn(from), info = new Map(files.map((f) => [f, picturesIn(path.join(from, f))])), by = new Map(); let before = 0, count = 0;
  for (const f of files) for (const t of info.get(f).textures) { before += t.bytes; count++; const data = cutOut(path.join(from, f), t.at, t.bytes), h = hashOf(data), had = by.get(key(t.name)); if (!had) by.set(key(t.name), { name: t.name, data, hash: h, files: [f] }); else { had.files.push(f); if (had.hash !== h && !(had.also || []).includes(h)) { if (!samePicture(had.data, data)) throw new Error(`once: two different pictures are called ${t.name}, in ${had.files[0]} and ${f}: the game would show one of them on both`); (had.also ||= []).push(h); if (isRaw(data) && !isRaw(had.data)) Object.assign(had, { data, also: [...had.also, had.hash], hash: h }); } } }
  const all = [...by.values()], jobs = [], rawBytes = all.reduce((s, t) => s + (isRaw(t.data) ? t.data.length : 0), 0), different = all.reduce((s, t) => s + t.data.length, 0); say(`${count} pictures, ${(before / 1e6).toFixed(0)} MB; ${all.length} different, ${(different / 1e6).toFixed(0)} MB, ${(rawBytes / 1e6).toFixed(0)} of it not packed`);
  for (const t of all) { if (!isRaw(t.data) || t.data.length < SMALL) continue; if (!whole(t.data)) { t.why = 'its sides are no whole number of blocks'; continue; } const f = kept && path.join(kept, `${t.hash}.dds`); if (f && fs.existsSync(f)) { const b = fs.readFileSync(f), n = b.length - 8; t.is = { bytes: b.subarray(0, n), rms: b.readFloatLE(n), worst: b.readFloatLE(n + 4) }; } else jobs.push(t); }
  const t0 = Date.now(); await packAll(jobs, workers); if (kept) { fs.mkdirSync(kept, { recursive: true }); for (const t of jobs) { const tail = Buffer.alloc(8); tail.writeFloatLE(t.is.rms); tail.writeFloatLE(t.is.worst, 4); fs.writeFileSync(path.join(kept, `${t.hash}.dds`), Buffer.concat([t.is.bytes, tail])); } } if (jobs.length) say(`${jobs.length} packed in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  for (const t of all) if (t.is) { if (t.is.rms > most) t.why = `packed it would be ${t.is.rms.toFixed(1)} of 255 off`; else { t.packed = true; t.data = t.is.bytes; } }
  const report = { count, before, different, files: files.length, shared: all.length, pictures: all.map((t) => ({ name: t.name, bytes: t.data.length, files: t.files.length, packed: !!t.packed, rms: t.is ? t.is.rms : null, worst: t.is ? t.is.worst : null, why: t.why || null })), stay: 0, stayed: [] };
  const stays = new Map(files.map((f) => { const s = apart ? { has: () => true } : staysIn(info.get(f), laid); return [f, info.get(f).textures.map((t) => by.get(key(t.name))).filter((t) => s.has(key(t.name)))]; })); for (const [f, l] of stays) for (const t of l) { report.stay += t.data.length; report.stayed.push(`${f}: ${t.name}`); }
  report.once = apart ? 0 : all.reduce((s, t) => s + t.data.length, 0); report.after = report.once + report.stay; if (tell) return report;
  fs.mkdirSync(to, { recursive: true }); const here = path.resolve(to) === path.resolve(from); if (!here && fs.readdirSync(to).length) throw new Error(`once: ${to} is not empty`);
  if (!apart) writeAll(all, path.join(to, ALL)); for (const f of files) writeWith(path.join(from, f), info.get(f), stays.get(f), path.join(to, f));
  if (!here) for (const d of fs.readdirSync(from, { withFileTypes: true })) if (d.isDirectory() || (!/\.kn5(\.|$)/i.test(d.name) && d.name !== 'models.ini')) fs.cpSync(path.join(from, d.name), path.join(to, d.name), { recursive: true });
  // first the pictures; what else models.ini says stays, each number one higher
  const ini = path.join(from, 'models.ini'), old = fs.readFileSync(ini, 'latin1'), first = apart ? [] : [ALL], text = only ? modelsIni([...first, ...files]) : apart ? old : `${modelsIni([ALL])}\n${old.replace(/^\[MODEL_(\d+)\]/gm, (_, n) => `[MODEL_${+n + 1}]`)}`, put = path.join(to, 'models.ini'); fs.writeFileSync(`${put}.new`, text, 'latin1'); fs.renameSync(`${put}.new`, put);
  const wrong = faults(to); if (wrong.length) throw new Error(`once: ${wrong.slice(0, 8).join('; ')}`); return report;
}

function faults(dir) {
  const laid = laidOn(dir), wrong = [], read = new Map(); for (const f of modelsOf(dir)) { const file = path.join(dir, f); if (!fs.existsSync(file)) { wrong.push(`models.ini names ${f}, which is not there`); continue; } const q = picturesIn(file);
    for (const t of q.textures) { const h = hashOf(cutOut(file, t.at, t.bytes)), had = read.get(key(t.name)); if (!had) read.set(key(t.name), { h, f }); else if (had.h !== h) wrong.push(`${t.name} is one picture in ${had.f} and another in ${f}`); }
    for (const m of q.materials) for (const s of m.samplers) if (s && !read.has(key(s))) wrong.push(`${f}: ${m.name} wears ${s}, which is in no file read by then`);
    const own = new Set(q.textures.map((t) => key(t.name))); for (const l of laid) for (const m of q.materials) if (l.like(m.name)) for (const n of l.names) if (!own.has(n)) wrong.push(`${f}: the settings lay ${n} on ${m.name}, and it is not in that file`); }
  return [...new Set(wrong)];
}
async function each(from, { to = null, only = null, say = () => {} } = {}) {
  if (!to) throw new Error('each: say where to'); const named = modelsOf(from); if (!named.includes(ALL)) throw new Error(`each: ${from} has no ${ALL}: its files have their own pictures`);
  const files = named.filter((f) => f !== ALL), strange = (only || []).filter((f) => !files.includes(f)); if (strange.length) throw new Error(`each: models.ini names no ${strange.join(', ')}`);
  const store = path.join(from, ALL), pool = new Map(picturesIn(store).textures.map((t) => [key(t.name), t])), info = new Map(files.map((f) => [f, picturesIn(path.join(from, f))])), work = files.filter((f) => !only || only.includes(f)), plan = new Map();
  for (const f of work) { const q = info.get(f), own = new Set(q.textures.map((t) => key(t.name))), miss = [...new Set(q.materials.flatMap((m) => m.samplers).filter(Boolean).map(key))].filter((n) => !own.has(n)), no = miss.filter((n) => !pool.has(n)); if (no.length) throw new Error(`each: ${f} wears ${no.slice(0, 5).join(', ')}, which is neither in it nor in ${ALL}`); plan.set(f, miss); }
  if (path.resolve(to) === path.resolve(from)) throw new Error('each: to is a new folder, never the world itself'); fs.mkdirSync(to, { recursive: true }); if (fs.readdirSync(to).length) throw new Error(`each: ${to} is not empty`);
  const report = { files: work.length, given: 0, bytes: 0, before: 0, after: 0 }; for (const f of work) { const src = path.join(from, f), q = info.get(f), list = [...q.textures.map((t) => ({ name: t.name, data: cutOut(src, t.at, t.bytes) })), ...plan.get(f).map((n) => { const t = pool.get(n); report.given++; report.bytes += t.bytes; return { name: t.name, data: cutOut(store, t.at, t.bytes) }; })]; writeWith(src, q, list, path.join(to, f)); say(`${f}: ${plan.get(f).length} given`); }
  for (const d of fs.readdirSync(from, { withFileTypes: true })) if (d.name !== 'models.ini' && !work.includes(d.name) && (only || d.name !== ALL)) fs.cpSync(path.join(from, d.name), path.join(to, d.name), { recursive: true });
  // without the shared file every number of models.ini after it is one lower again
  const old = fs.readFileSync(path.join(from, 'models.ini'), 'latin1'), its = new RegExp(`^FILE\\s*=\\s*${ALL.replace('.', '\\.')}\\s*$`, 'm'); let k = 0; const text = only ? old : old.split(/^(?=\[MODEL_\d+\])/m).filter((s) => !its.test(s)).map((s) => s.replace(/^\[MODEL_\d+\]/, () => `[MODEL_${k++}]`)).join(''); if (!only && k !== files.length) throw new Error(`each: models.ini has ${files.length} files besides ${ALL}, and ${k} were written`); fs.writeFileSync(path.join(to, 'models.ini'), text, 'latin1');
  const wrong = [...faults(to), ...work.flatMap((f) => { const q = picturesIn(path.join(to, f)), own = new Set(q.textures.map((t) => key(t.name))); return q.materials.flatMap((m) => m.samplers.filter((s) => s && !own.has(key(s))).map((s) => `${f}: ${m.name} wears ${s}, which is not in that file`)); })]; if (wrong.length) throw new Error(`each: ${wrong.slice(0, 8).join('; ')}`);
  const size = (dir) => modelsOf(dir).reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0); report.before = size(from); report.after = size(to); return report;
}
module.exports = { once, each, faults, picturesIn, ALL, MOST };
