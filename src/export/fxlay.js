// fxlay.js: WHAT FLOWS, STEAMS AND SHINES, LAID INTO A TRACK FOLDER AND TAKEN OUT AGAIN. It lies in files of its own; the folder's own text files get one marked block each, and once that is taken out they are,
// byte for byte, what they were.
//
//   layModels(text, names) -> text      models.ini with the models named after its own. A folder that has STILL (falling water standing still) has the first of them in its place meanwhile: the game reads the list without a gap
//   takeModels(text) -> { text, names } names: what was laid in; [] where nothing was
//   layIni(text or null) -> text        ext_config.ini with a line that takes in SETTINGS, and one for the street lamps, STREET, unless the track lights its own; null: there is no such file
//   takeIni(text) -> text or null       null: there was no such file
//   layFolder(from, folder) -> names    from: what writeFx (worldfx.js) wrote. What was laid in before is taken out first
//   takeFolder(folder) -> names
'use strict';
const fs = require('node:fs'), path = require('node:path');
const SETTINGS = 'world_fx.ini', STREET = 'world_fx_street.ini', STILL = 'still_falls.kn5', LIST = 'fx.json', OPEN = '; >>> what flows, steams and shines', SHUT = '; <<< what flows, steams and shines', JOINED = ' (the line before had no end)', STOOD = '; in the place of ';

const eol = (t) => (/\r\n/.test(t) ? '\r\n' : '\n'), quoted = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
  const last = Math.max(...[...text.matchAll(/^\[MODEL_(\d+)\]/gm)].map((m) => +m[1])), stands = own.includes(STILL), host = stands ? text.replace(new RegExp(`^(FILE\\s*=\\s*)${quoted(STILL)}`, 'm'), (_, k) => k + names[0]) : text, rest = stands ? names.slice(1) : names;
  return block(host, [...(stands ? [`${STOOD}${STILL}: ${names[0]}`] : []), ...rest.flatMap((n, i) => [`[MODEL_${last + 1 + i}]`, `FILE=${n}`, 'POSITION=0,0,0', 'ROTATION=0,0,0', ''])]);
}
function takeModels(text) {
  const { before, inside } = split(text); if (!inside) return { text, names: [] }; const stood = inside.map((l) => (l.startsWith(STOOD) ? l.slice(STOOD.length).split(': ') : null)).find(Boolean), rest = named(inside.join('\n')); if (!stood) return { text: before, names: rest };
  const [was, now] = stood, re = new RegExp(`^(FILE\\s*=\\s*)${quoted(now)}`, 'm'); if (!re.test(before)) throw new Error(`fx: ${was} had ${now} in its place, and that is gone: models.ini was changed by hand`); return { text: before.replace(re, (_, k) => k + was), names: [now, ...rest] };
}
const layIni = (text) => { if (text !== null && split(text).inside) throw new Error('fx: it is laid in already'); return block(text || '', [...(text === null ? ['; (made for it)'] : []), ...(/common\/conditions\.ini/.test(text || '') ? [] : ['[INCLUDE: common/conditions.ini]']), `[INCLUDE: ${SETTINGS}]`, ...(/^DESCRIPTION = street lamps/m.test(text || '') ? [] : [`[INCLUDE: ${STREET}]`])]); };
const takeIni = (text) => { const { before, inside } = split(text); return inside && inside.includes('; (made for it)') && !before ? null : before; };

// a folder's files may be second names of files elsewhere: a text is put down as a new file under the old name, never written into the old one
const put = (file, data) => { const t = `${file}.new`; fs.writeFileSync(t, data); fs.renameSync(t, file); }, read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'latin1') : null), bytes = (t) => Buffer.from(t, 'latin1');
const set = (from, to) => { try { fs.linkSync(from, to); } catch (e) { if (!['EXDEV', 'EPERM', 'ENOTSUP', 'EMLINK', 'EISDIR', 'UNKNOWN'].includes(e.code)) throw e; fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL); } };
const places = (dir) => ({ models: path.join(dir, 'models.ini'), ext: path.join(dir, 'extension'), ini: path.join(dir, 'extension/ext_config.ini'), list: path.join(dir, 'extension', LIST) });

function takeFolder(dir) {
  const at = places(dir), models = read(at.models); if (models === null) throw new Error(`fx: ${dir} is no track folder: it has no models.ini`); const m = takeModels(models), ini = read(at.ini), list = read(at.list); if (!m.names.length && list === null) return [];
  const own = list === null ? { models: m.names, beside: [SETTINGS, STREET] } : JSON.parse(list); if (m.names.length) put(at.models, bytes(m.text)); if (ini !== null) { const t = takeIni(ini); if (t === null) fs.unlinkSync(at.ini); else if (t !== ini) put(at.ini, bytes(t)); }
  for (const f of [...own.models.map((n) => path.join(dir, path.basename(n))), ...own.beside.map((n) => path.join(at.ext, path.basename(n))), at.list]) if (fs.existsSync(f)) fs.unlinkSync(f); if (fs.existsSync(at.ext) && !fs.readdirSync(at.ext).length) fs.rmdirSync(at.ext); return own.models;
}
function layFolder(from, dir) {
  const own = JSON.parse(fs.readFileSync(path.join(from, LIST), 'utf8')); takeFolder(dir); const at = places(dir), models = layModels(read(at.models), own.models), ini = layIni(read(at.ini)), files = [...own.models.map((n) => [path.join(from, n), path.join(dir, n)]), ...own.beside.map((n) => [path.join(from, n), path.join(at.ext, n)])];
  for (const [a, b] of files) { if (!fs.existsSync(a)) throw new Error(`fx: ${a} is not there`); if (fs.existsSync(b)) throw new Error(`fx: the track has a ${path.basename(b)} of its own`); }   // all is asked before anything is changed
  fs.mkdirSync(at.ext, { recursive: true }); put(at.list, JSON.stringify(own)); for (const [a, b] of files) set(a, b); put(at.ini, bytes(ini)); put(at.models, bytes(models)); return own.models;
}
module.exports = { layModels, takeModels, layIni, takeIni, layFolder, takeFolder, SETTINGS, STREET, STILL, LIST };
