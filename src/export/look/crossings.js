// crossings.js: HOW EACH EFFECT OF THE HUB REACHES THE GAME. crossings_rows.js holds a row for every file under app/home/world that draws by a formula of its own (formulas.js says which do):
//   { file, how, hub, game, mark }     how: one of HOW. hub: what one sees by it. game: what makes it there, and what is lost. mark: the formula the row was written against
//
//   readRows()                         -> [row]
//   wrong({ rows, files, read })       -> [sentence]: each says which file and what to do; none when every formula has a row that somebody wrote against that very formula
//     files     every .js of the world, from app/home/world. read(file) -> its text or null
//   worldFiles(), readWorld(file)      the same of this checkout
// tools/world-crossings.cjs shows what changed and writes a row. A row says what is so; it does not prove that the exporter does it.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { openFormulas } = require('./formulas.js');
const WORLD = path.join(__dirname, '../../../app/home/world'), ROWS = path.join(__dirname, 'crossings_rows.js'), EXPORT = path.join(__dirname, '..');
const HOW = { crosses: 'the game shows the same', 'stands in': 'something else in its place, and what is lost', missing: 'the game shows nothing of it yet', 'not the land': 'the cars, the other rooms, or how the picture is made: no part of the world that is written' };
const TELL = 'node tools/world-crossings.cjs';

const readRows = () => require(ROWS);
const writeRows = (rows) => fs.writeFileSync(ROWS, `// crossings_rows.js: what Assetto Corsa shows of each effect in the hub, a row a file: crossings.js says what is in a row. Written by tools/world-crossings.cjs\n'use strict';\nmodule.exports = [\n${[...rows].sort((a, b) => (a.file < b.file ? -1 : 1)).map((r) => JSON.stringify(r)).join(',\n')}\n];\n`);
const under = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'assets' ? [] : under(path.join(d, e.name))) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
const worldFiles = () => under(WORLD).map((f) => path.relative(WORLD, f).replace(/\\/g, '/')).sort();
const readWorld = (file) => { const at = path.join(WORLD, file); return fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : null; };
// the exporter's own files a row names: worldfx, look/vao, air/style
const namedIn = (text) => [...String(text).matchAll(/\b(world[a-z]+|look\/[a-z]+|air\/[a-z]+)(?:\.js)?\b/g)].map((m) => m[1]).filter((n) => n !== 'worlds');

function wrong({ rows, files, read }) {
  const out = [], by = new Map(), there = new Set(files), formulas = openFormulas(read);
  for (const r of rows) {
    if (by.has(r.file)) out.push(`${r.file} has two rows in src/export/look/crossings_rows.js: keep one.`); by.set(r.file, r);
    if (!Object.hasOwn(HOW, r.how) || !r.hub || !r.game) out.push(`${r.file}: its row must say how it crosses (${Object.keys(HOW).join(', ')}), what one sees in the hub, and what the game shows.`);
    for (const n of namedIn(r.game)) if (!fs.existsSync(path.join(EXPORT, `${n}.js`))) out.push(`${r.file}: its row says ${n} makes it in Assetto Corsa, and src/export/${n}.js is not there.`);
    if (!there.has(r.file) || !formulas.of(r.file)) out.push(`${r.file} draws by no formula any more: see that nothing of it is left in the game, then ${TELL} drop ${r.file}`);
  }
  for (const f of files) {
    const now = formulas.of(f), r = by.get(f); if (!now) continue;
    if (!r) out.push(`${f} draws something new in the hub and nobody has said what Assetto Corsa shows of it: make it there or say it is missing, then ${TELL} set ${f} --how … --hub "…" --game "…"`);
    else if (r.mark !== now.mark) out.push(`${f} draws by a changed formula: see what changed with ${TELL} look ${f}, carry it into the game or say what is lost, then ${TELL} set ${f} --game "…" (or --same if the row still holds)`);
  }
  return out;
}
module.exports = { HOW, ROWS, WORLD, readRows, writeRows, worldFiles, readWorld, wrong };
