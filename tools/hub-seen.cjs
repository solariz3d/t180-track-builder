'use strict';
// tools/hub-seen.cjs: PACKS THE TABLE OF WHAT THE LAND HIDES from each cell of the hub's room (app/home/world/outside/seen.js) into app/home/world/outside/seen_from.json.
//   node tools/hub-seen.cjs <measured.json>     { mark, places, hidden, always }, as the card answered on this very land, with seen.js's own places and keys
//   node tools/hub-seen.cjs --check             only says whether the table is of the land as it is baked. If not, the hub does without it and draws more
// To measure: open the hub, and from every one of seen.js's places draw the bare land alone, LOWER m lower than it stands, then every piece of the desert against that; a piece is hidden there
// when it was drawn and not one sample of it got through. always: seen.js's wordOf for all that behind.js's sums hide, without a table (createBehind, find, pieces). After every bake of the land.
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../app/home/world/outside/seen_from.json');
(async () => {
  const S = await import('../app/home/world/outside/seen.js'), land = require('../app/test/landfile.js').openedLand(), it = S.markOf(land.at); let s; while (!(s = it.next()).done); const mark = s.value;
  if (process.argv[2] === '--check') { const t = JSON.parse(fs.readFileSync(OUT, 'utf8')); console.log(t.mark === mark ? `${Object.keys(t.keys).length} pieces, of this land` : 'the table is of another land: measure it again'); process.exitCode = t.mark === mark ? 0 : 1; return; }
  if (!process.argv[2]) throw new Error('which measured file?'); const got = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); if (got.mark !== mark) throw new Error('it was measured on another land than the one baked here');
  if (JSON.stringify(got.places) !== JSON.stringify(S.places())) throw new Error('it was not measured from all of seen.js\'s places'); if (!Array.isArray(got.always)) throw new Error('it does not say what the sums hide'); const t = S.packed(got); fs.writeFileSync(OUT, JSON.stringify(t) + '\n');
  console.log(`${Object.keys(got.hidden).length} pieces hidden from somewhere, ${Object.keys(t.keys).length} from a whole cell, ${t.always.length} from the whole room; ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
