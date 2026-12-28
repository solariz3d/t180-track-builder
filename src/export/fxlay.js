// fxlay.js: WHAT FLOWS, STEAMS AND SHINES, LAID INTO A TRACK FOLDER AND TAKEN OUT AGAIN. It lies in files of its own; the folder's own text files get one marked block each, and once that is taken out they are,
// byte for byte, what they were.
//
// FALLING WATER THAT STANDS STILL is part of a place's own file, and water that moves would hide inside it. So such a file is dried: a copy takes its name, in which the triangles that lie on the hub's falling water have no size.
// Every point, name and length in it stays, so whatever else belongs to the file (the soft dark, streaming) fits it as before. The file itself waits outside the folder, for the game
// never reads it and it is as large as the copy: in a folder beside the track's, of the same name with KEPT after it, or where `spares` says, and then the record in the track says where and of which track they are:
// a copy of the track has the same record, and would take the first one's away. Folders laid before that have it in themselves, as <file>.still, and
// are taken out the same way.
//
//   layModels(text, names) -> text      models.ini with the models named after its own
//   takeModels(text) -> { text, names } names: what was laid in; [] where nothing was
//   layIni(text or null) -> text        ext_config.ini with a line that takes in SETTINGS, and one for the street lamps, STREET, unless the track lights its own; null: there is no such file
//   takeIni(text) -> text or null       null: there was no such file
//   layFolder(from, folder, { spares }) -> names    from: what writeFx (worldfx.js) wrote. What was laid in before is taken out first
//   takeFolder(folder, { spares }) -> names         spares: a folder that has them, for a copy of the track that was brought elsewhere without them: they are copied out of it and stay there. Where one is missing it throws, and nothing has been changed
//   sparesOf(folder) -> the folder a track's spares lie in unless something else is said
// THE PLAIN CARS of the hall and the ring (STOOD) are taken out of the world's own files in the same way, since here each is a thing by itself that can turn and make room.
//   dry(kn5, wet, only) -> n            the triangles emptied in the bytes handed in; wet: [x, y, z, ...] the points of the hub's falling water, in the world's metres; only: a pattern the name of what they wear must fit.
//                                       WORN has it for a file whose water hangs a hand off its stone, or the stone would go with it
'use strict';
const fs = require('node:fs'), path = require('node:path');
const SETTINGS = 'world_fx.ini', STREET = 'world_fx_street.ini', LIST = 'fx.json', STILL = 'fx_still.json', STOOD = 'fx_stood.json', KEPT = '.still', OPEN = '; >>> what flows, steams and shines', SHUT = '; <<< what flows, steams and shines', JOINED = ' (the line before had no end)';

const eol = (t) => (/\r\n/.test(t) ? '\r\n' : '\n');
const block = (text, lines) => { const n = eol(text), open = !text || text.endsWith('\n'); return `${text}${open ? '' : n}${[`${OPEN}${open ? '' : JOINED}`, ...lines, SHUT].join(n)}${n}`; };
// { before, inside }: the text without the block, and the block's lines
function split(text) {
  const a = text.indexOf(OPEN); if (a < 0) return { before: text, inside: null }; const b = text.indexOf(SHUT, a); if (b < 0) throw new Error('fx: a block was begun in this file and never ended: it was changed by hand');
  let after = b + SHUT.length; if (text.startsWith('\r\n', after)) after += 2; else if (text[after] === '\n') after += 1;
  const inside = text.slice(a, b).split(/\r?\n/), joined = inside[0].endsWith(JOINED); let head = text.slice(0, a); if (joined) head = head.replace(/\r?\n$/, ''); return { before: head + text.slice(after), inside: inside.slice(1, -1) };
}
const named = (text) => [...text.matchAll(/^FILE\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]);

function layModels(text, names) {
  if (split(text).inside) throw new Error('fx: it is laid in already'); if (!names.length) throw new Error('fx: no model to lay in'); const own = named(text); if (!own.length) throw new Error('fx: models.ini names no model'); const twice = names.filter((n) => own.includes(n)); if (twice.length) throw new Error(`fx: the track has a ${twice[0]} of its own`);
  const last = Math.max(...[...text.matchAll(/^\[MODEL_(\d+)\]/gm)].map((m) => +m[1])); return block(text, names.flatMap((n, i) => [`[MODEL_${last + 1 + i}]`, `FILE=${n}`, 'POSITION=0,0,0', 'ROTATION=0,0,0', '']));
}
const takeModels = (text) => { const { before, inside } = split(text); return { text: before, names: inside ? named(inside.join('\n')) : [] }; };
const layIni = (text) => { if (text !== null && split(text).inside) throw new Error('fx: it is laid in already'); return block(text || '', [...(text === null ? ['; (made for it)'] : []), ...(/common\/conditions\.ini/.test(text || '') ? [] : ['[INCLUDE: common/conditions.ini]']), `[INCLUDE: ${SETTINGS}]`, ...(/^DESCRIPTION = street lamps/m.test(text || '') ? [] : [`[INCLUDE: ${STREET}]`])]); };
const takeIni = (text) => { const { before, inside } = split(text); return inside && inside.includes('; (made for it)') && !before ? null : before; };

const NEAR = 0.002, LIFTED = [[-0.01, 0.12], [0.49, 0.56]];   // m: how far a point may be off the hub's; how far over it the world's writer lays a sheet, near by and in the shape for afar (worldwrite.js LIFT)
const WORN = { 'ring.kn5': /water/i };
function dry(b, wet, only = null) {
  const cell = (x, z) => `${Math.round(x / NEAR)},${Math.round(z / NEAR)}`, at = new Map(); for (let i = 0; i < wet.length; i += 3) { const k = cell(wet[i], wet[i + 2]); if (!at.has(k)) at.set(k, []); at.get(k).push(wet[i + 1]); }
  const metre = (x, z) => (Math.floor(x) + 1e5) * 1e6 + Math.floor(z) + 1e5, about = new Set(); for (let i = 0; i < wet.length; i += 3) for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) about.add(metre(wet[i] + dx, wet[i + 2] + dz));   // most of a place is nowhere near it
  const lies = (x, y, z) => { if (!about.has(metre(x, z))) return false; for (const dx of [0, -NEAR, NEAR]) for (const dz of [0, -NEAR, NEAR]) for (const h of at.get(cell(x + dx, z + dz)) || []) if (LIFTED.some(([a, b]) => y - h >= a && y - h <= b)) return true; return false; };
  let o = 6, n = 0; const i32 = () => { o += 4; return b.readInt32LE(o - 4); }, str = () => { const l = i32(); o += l; return b.toString('utf8', o - l, o); }; if (b.toString('latin1', 0, 6) !== 'sc6969') throw new Error('fx: this is no kn5'); if (i32() > 5) i32();
  for (let k = i32(); k > 0; k--) { i32(); str(); const l = i32(); o += l; } const worn = []; for (let k = i32(); k > 0; k--) { worn.push(str()); str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); str(); } }
  const node = (plain) => { const cls = i32(); str(); const kids = i32(); o += 1; let own = plain; if (cls === 1) { for (let k = 0; k < 16; k++) if (b.readFloatLE(o + 4 * k) !== (k % 5 ? 0 : 1)) own = false; o += 64; } else if (cls === 2) { o += 3; const points = i32(), P = o; o += points * 44; const all = i32(), I = o; o += all * 2; if (plain && (!only || only.test(worn[b.readInt32LE(o)]))) { const wets = new Uint8Array(points); for (let k = 0; k < points; k++) wets[k] = lies(b.readFloatLE(P + 44 * k), b.readFloatLE(P + 44 * k + 4), b.readFloatLE(P + 44 * k + 8)) ? 1 : 0;
      for (let t = 0; t < all; t += 3) { const v = [0, 1, 2].map((k) => b.readUInt16LE(I + 2 * (t + k))); if (!v.every((q) => wets[q])) continue; b.writeUInt16LE(v[0], I + 2 * t + 2); b.writeUInt16LE(v[0], I + 2 * t + 4); n++; } } o += 33; } else throw new Error(`fx: a node of class ${cls} in this kn5`); for (let k = 0; k < kids; k++) node(own); };
  node(true); if (o !== b.length) throw new Error(`fx: ${b.length - o} bytes left over in this kn5`); return n;
}

// a folder's files may be second names of files elsewhere: a text is put down as a new file under the old name, never written into the old one
const put = (file, data) => { const t = `${file}.new`; fs.writeFileSync(t, data); fs.renameSync(t, file); }, read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'latin1') : null), bytes = (t) => Buffer.from(t, 'latin1');
const set = (from, to) => { try { fs.linkSync(from, to); } catch (e) { if (!['EXDEV', 'EPERM', 'ENOTSUP', 'EMLINK', 'EISDIR', 'UNKNOWN'].includes(e.code)) throw e; fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL); } };
const sparesOf = (dir) => path.resolve(dir) + KEPT;
const places = (dir) => ({ models: path.join(dir, 'models.ini'), ext: path.join(dir, 'extension'), ini: path.join(dir, 'extension/ext_config.ini'), list: path.join(dir, 'extension', LIST) });

function takeFolder(dir, { spares = null } = {}) {
  const at = places(dir), models = read(at.models); if (models === null) throw new Error(`fx: ${dir} is no track folder: it has no models.ini`); const m = takeModels(models), ini = read(at.ini), list = read(at.list), tidy = () => { if (fs.existsSync(at.ext) && !fs.readdirSync(at.ext).length) fs.rmdirSync(at.ext); };
  const own = list === null ? { models: m.names, beside: [SETTINGS, STREET], dried: [] } : JSON.parse(list), lies = own.spares && own.spares.of === path.resolve(dir) ? own.spares.at : sparesOf(dir), dried = (own.dried || []).map((n) => path.basename(n)), spareOf = (n) => [spares && path.join(path.resolve(spares), n), path.join(lies, n), path.join(dir, n + KEPT)].find((f) => f && fs.existsSync(f));
  // the two texts are written last when it is laid in and first when it is taken out: while one of them has its block every spare must be there, and with neither a file without one was never touched
  const gone = m.names.length || (ini !== null && split(ini).inside) ? dried.filter((n) => !spareOf(n)) : []; if (gone.length) throw new Error(`fx: ${gone.join(', ')} of ${dir} cannot be given back: not in ${spares ? path.resolve(spares) : lies}. Say where with spares; nothing was changed`);
  for (const f of [at.models, at.ini, at.list]) if (fs.existsSync(`${f}.new`)) fs.unlinkSync(`${f}.new`); if (!m.names.length && list === null) { tidy(); return []; }
  if (m.names.length) put(at.models, bytes(m.text)); if (ini !== null) { const t = takeIni(ini); if (t === null) fs.unlinkSync(at.ini); else if (t !== ini) put(at.ini, bytes(t)); }
  for (const n of dried) { const f = path.join(dir, n), was = spareOf(n); if (fs.existsSync(`${f}.new`)) fs.unlinkSync(`${f}.new`); if (!was) continue; if (spares && path.dirname(was) === path.resolve(spares)) { fs.copyFileSync(was, `${f}.new`); fs.renameSync(`${f}.new`, f); } else fs.renameSync(was, f); }
  for (const f of [...own.models.map((n) => path.join(dir, path.basename(n))), ...own.beside.map((n) => path.join(at.ext, path.basename(n)))]) if (fs.existsSync(f)) fs.unlinkSync(f); if (fs.existsSync(lies) && !fs.readdirSync(lies).length) fs.rmdirSync(lies); if (fs.existsSync(at.list)) fs.unlinkSync(at.list); tidy(); return own.models;
}
function layFolder(from, dir, { spares = null } = {}) {
  const own = JSON.parse(fs.readFileSync(path.join(from, LIST), 'utf8')), still = read(path.join(from, STILL)), wet = still === null ? {} : JSON.parse(still), cars = read(path.join(from, STOOD)), stood = cars === null ? {} : JSON.parse(cars); takeFolder(dir); const at = places(dir), lies = spares ? path.resolve(spares) : sparesOf(dir), models = layModels(read(at.models), own.models), ini = layIni(read(at.ini)), files = [...own.models.map((n) => [path.join(from, n), path.join(dir, n)]), ...own.beside.map((n) => [path.join(from, n), path.join(at.ext, n)])];
  for (const [a, b] of files) { if (!fs.existsSync(a)) throw new Error(`fx: ${a} is not there`); if (fs.existsSync(b)) throw new Error(`fx: the track has a ${path.basename(b)} of its own`); }   // all is asked before anything is changed
  const dried = [...new Set([...Object.keys(wet), ...Object.keys(stood)])].filter((n) => fs.existsSync(path.join(dir, n))); for (const n of dried) for (const f of [path.join(dir, n + KEPT), path.join(lies, n)]) if (fs.existsSync(f)) throw new Error(`fx: ${f} is there already, and nothing says why`);
  fs.mkdirSync(at.ext, { recursive: true }); put(at.list, JSON.stringify({ ...own, dried, ...(spares ? { spares: { at: lies, of: path.resolve(dir) } } : {}) }));   // the record first: a lay-in that is cut off can be taken out like a whole one
  try { for (const n of dried) { const b = fs.readFileSync(path.join(dir, n)); if (wet[n] && !dry(b, wet[n], WORN[n])) throw new Error(`fx: no falling water was found in ${n}: it is of another world than these`); if (stood[n] && !dry(b, stood[n])) throw new Error(`fx: no plain car was found in ${n}: it is of another world than these`); fs.writeFileSync(path.join(dir, `${n}.new`), b); } } catch (e) { takeFolder(dir); throw e; }
  if (dried.length) fs.mkdirSync(lies, { recursive: true }); for (const n of dried) { const f = path.join(dir, n); fs.renameSync(f, path.join(lies, n)); fs.renameSync(`${f}.new`, f); } for (const [a, b] of files) set(a, b); put(at.ini, bytes(ini)); put(at.models, bytes(models)); return own.models;
}
module.exports = { layModels, takeModels, layIni, takeIni, dry, layFolder, takeFolder, sparesOf, SETTINGS, STREET, STILL, STOOD, KEPT, LIST };
