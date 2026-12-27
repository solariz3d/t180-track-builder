'use strict';
// tools/world-crossings.cjs: WHAT ASSETTO CORSA SHOWS OF EACH EFFECT IN THE HUB, and the rows that say so (src/export/look/crossings_rows.js).
//   node tools/world-crossings.cjs                        what is wrong with the rows, and what is still missing in the game
//   node tools/world-crossings.cjs look <file> [<commit>] the formula lines that changed since its row was last written, or since a commit
//   node tools/world-crossings.cjs set <file> [--how crosses|"stands in"|missing|"not the land"] [--hub "what one sees"] [--game "what the game shows, and what is lost"] [--same]
//                                                         writes its row against the formula as it is now. --same: you have looked, and what the row says still holds
//   node tools/world-crossings.cjs drop <file>            takes out the row of a file that draws nothing any more
// Files are named from app/home/world: outside/landskin.js
const { execFileSync } = require('node:child_process'), path = require('node:path');
const { HOW, readRows, writeRows, worldFiles, readWorld, wrong } = require('../src/export/look/crossings.js'), { openFormulas } = require('../src/export/look/formulas.js');
const git = (...a) => execFileSync('git', ['-C', path.join(__dirname, '..'), ...a], { encoding: 'utf8', maxBuffer: 1 << 27, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
const [verb, file, ...rest] = process.argv.slice(2), rows = readRows(), row = rows.find((r) => r.file === file), fail = (s) => { console.error(s); process.exit(1); };
const flag = (n) => { const i = rest.indexOf(`--${n}`); if (i < 0) return undefined; const v = rest[i + 1]; if (!v || v.startsWith('--')) fail(`--${n} needs its words after it`); return v; };

if (!verb) {
  const bad = wrong({ rows, files: worldFiles(), read: readWorld }), of = (h) => rows.filter((r) => r.how === h);
  console.log(`${rows.length} files draw by a formula: ${Object.keys(HOW).map((h) => `${of(h).length} ${h}`).join(', ')}\n\nmissing in the game:\n${of('missing').map((r) => `  ${r.file}: ${r.hub}. ${r.game}`).join('\n')}\n\n${bad.length ? `TO DO, ${bad.length}:\n${bad.map((s) => `  ${s}`).join('\n')}` : 'every formula has its row'}`);
  process.exitCode = bad.length ? 1 : 0;
} else if (verb === 'look') {
  if (!file) fail('which file?'); const now = openFormulas(readWorld).of(file);
  let since = rest[0]; if (!since) { if (!row) fail(`${file} has no row yet: all of its formula is new`); since = git('log', '-1', '--format=%h', `-S"mark":"${row.mark}"`, '--', 'src/export/look/crossings_rows.js').trim() || 'HEAD'; }
  const was = openFormulas((f) => { try { return git('show', `${since}:app/home/world/${f}`); } catch { return null; } }); let old = null; try { old = was.of(file); } catch { /* the file was not there then: every line is new */ }
  const a = new Set(old ? old.lines : []), b = new Set(now ? now.lines : []); console.log([`${file} since ${since}`, row ? `the row says: ${row.how}. ${row.game}` : 'no row', ...[...a].filter((l) => !b.has(l)).map((l) => `- ${l}`), ...[...b].filter((l) => !a.has(l)).map((l) => `+ ${l}`)].join('\n'));
} else if (verb === 'set') {
  if (!file || !worldFiles().includes(file)) fail(`${file} is no file under app/home/world`); const now = openFormulas(readWorld).of(file); if (!now) fail(`${file} draws by no formula: it needs no row`);
  const said = { how: flag('how'), hub: flag('hub'), game: flag('game') }; if (said.how && !Object.hasOwn(HOW, said.how)) fail(`--how is one of: ${Object.keys(HOW).join(', ')}`);
  if (!rest.includes('--same') && !said.how && !said.hub && !said.game) fail('say what the game shows now (--game "…"), or --same if you have looked and the row still holds');
  const next = { file, how: said.how || row?.how, hub: said.hub || row?.hub, game: said.game || row?.game, mark: now.mark }; if (!next.how || !next.hub || !next.game) fail('a new row needs --how, --hub and --game');
  writeRows([...rows.filter((r) => r.file !== file), next]); console.log(`written: ${file}, ${next.how}`);
} else if (verb === 'drop') { if (!row) fail(`${file} has no row`); if (worldFiles().includes(file) && openFormulas(readWorld).of(file)) fail(`${file} still draws by a formula: its row stays`); writeRows(rows.filter((r) => r !== row)); console.log(`taken out: ${file}`); } else fail('look, set or drop: see the head of this file');
