// there.js: ARE THE LOOKS IN IT? Asked of a finished track folder, by its files alone: a look that was painted and then lost on the way (a picture nobody wears, a script the settings do not name) is missing, whatever was written.
//
//   node src/export/look/there.js <track folder>        a line a look; ends 1 when one is missing
//   looksIn(folder) -> [{ look, there, what }]
'use strict';
const fs = require('node:fs'), path = require('node:path');
// a kn5's materials, each with its pictures and how many drawn triangles wear it. Read a piece at a time: a file of the world is up to a gigabyte
function wornIn(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size, B = 1 << 20; let at = 6, buf = Buffer.alloc(0), from = 0; const get = (n) => { if (at < from || at + n > from + buf.length) { buf = Buffer.alloc(Math.min(Math.max(B, n), size - at)); fs.readSync(fd, buf, 0, buf.length, at); from = at; } const b = buf.subarray(at - from, at - from + n); at += n; return b; };
  const i32 = () => get(4).readInt32LE(0), str = () => { const n = i32(); if (n < 0 || n > 4096) throw new Error(`there: ${path.basename(file)} is no kn5 as we know it`); return get(n).toString('utf8'); };
  try { if (i32() > 5) i32(); const held = new Set(); for (let k = i32(); k > 0; k--) { i32(); held.add(str()); const n = i32(); at += n; } const worn = []; for (let k = i32(); k > 0; k--) { const m = { name: str(), pictures: [], triangles: 0 }; str(); at += 6; for (let p = i32(); p > 0; p--) { str(); at += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); m.pictures.push(str()); } worn.push(m); }
    const node = () => { const cls = i32(); str(); const kids = i32(); at += 1; if (cls === 1) at += 64; else { if (cls !== 2) throw new Error(`there: a node of class ${cls} in ${path.basename(file)}`); at += 3; const p = i32(); at += 44 * p; const n = i32(); at += 2 * n; const m = worn[i32()]; at += 28; if (get(1)[0]) m.triangles += n / 3; } for (let k = 0; k < kids; k++) node(); }; node(); return { held, worn }; } finally { fs.closeSync(fd); }
}
function looksIn(folder) {
  const read = (f) => (fs.existsSync(path.join(folder, f)) ? fs.readFileSync(path.join(folder, f), 'utf8') : ''), files = [...read('models.ini').matchAll(/^FILE\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]), main = read('extension/ext_config.ini'), ini = [main, ...[...main.matchAll(/^\[INCLUDE:\s*(.+?)\s*\]/gm)].map((m) => read(`extension/${m[1]}`))].join('\n'), all = files.map((f) => wornIn(path.join(folder, f))), held = new Set(all.flatMap((a) => [...a.held])), worn = all.flatMap((a) => a.worn).filter((m) => m.triangles > 0);
  if (!files.length) throw new Error(`there: ${folder} names no models`);
  const on = (re) => { const l = worn.filter((m) => re.test(m.name)), lost = l.flatMap((m) => m.pictures).filter((p) => !held.has(p)); return { n: l.reduce((s, m) => s + m.triangles, 0), lost }; }, script = (name, needs) => new RegExp(`^SCRIPT\\s*=\\s*${name.replace('.', '\\.')}\\s*$`, 'm').test(ini) && read(`extension/${name}`).includes(needs);
  const wears = (look, re, more = true) => { const { n, lost } = on(re); return { look, there: n > 0 && !lost.length && more, what: lost.length ? `its picture ${lost[0]} is in no file` : !n ? 'nothing wears it' : more ? `${n} triangles wear it` : 'the settings or a script do not know of it' }; }, runs = (look, name, needs) => { const yes = script(name, needs); return { look, there: yes, what: yes ? `extension/${name}` : `the settings do not name ${name}, or it is not whole` }; };
  return [wears('worn edges and dirt', /^look_worn_/), runs('beams in the hall', 'beams.lua', 'fullscreenPass'), wears('marble in blocks', /^look_marble_cut/), wears('lit rooms', /^look_room_lit$/, /^MATERIALS = look_room_lit\s*$/m.test(ini)), runs('lamps that pulse', 'lamps.lua', 'ksEmissive')];
}
module.exports = { looksIn, wornIn };
if (require.main === module) { const l = looksIn(process.argv[2]); for (const q of l) console.log(`${q.there ? 'there  ' : 'MISSING'}  ${q.look}: ${q.what}`); process.exitCode = l.every((q) => q.there) ? 0 : 1; }
