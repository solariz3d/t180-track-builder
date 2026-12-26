'use strict';
// tools/shot-sees.cjs: PACKS THE LISTS OF WHAT EACH IDLE SHOT NEVER SEES (app/home/world/outside/shotsees.js) into app/home/world/outside/shotsees.json.
//   node tools/shot-sees.cjs <measured.json>    { mark, room, wide, shots: { name: { mid, way, fov, never, less } } }, as the card answered on this very land
//   node tools/shot-sees.cjs --check            only says whether the lists are of the land as it is baked, and which shots have none. If not, the hub does without them and draws more
// To measure: open the hub with as many cars as it is to have, go along every shot's way in short steps, draw all that is solid and stands still, then everything against that; a piece is never seen when not one sample of it got through at any step.
// Twice: with the hub itself among what hides (never), and without it (less), for a hub of another size.
// Anew after every bake of the land, and after a place or a road that stands in a shot was changed: a thing taken away uncovers what it hid.
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../app/home/world/outside/shotsees.json');
(async () => {
  const S = await import('../app/home/world/outside/shotsees.js'), { markOf } = await import('../app/home/world/outside/seen.js'), land = require('../app/test/landfile.js').openedLand(), it = markOf(land.at); let s; while (!(s = it.next()).done); const mark = s.value;
  if (process.argv[2] === '--check') { const t = JSON.parse(fs.readFileSync(OUT, 'utf8')), ok = !!S.opened(t, mark), none = require('../app/home/world/idleshots.js').SHOTS.filter((x) => x.family !== 'car' && !t.shots[x.name]).map((x) => x.name); console.log(ok ? `${Object.keys(t.shots).length} shots, of this land` : 'the lists are of another land: measure them again'); if (none.length) console.log('without a list: ' + none.join('; ')); process.exitCode = ok ? 0 : 1; return; }
  if (!process.argv[2]) throw new Error('which measured file?'); const got = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); if (got.mark !== mark) throw new Error('it was measured on another land than the one baked here');
  const t = S.packed(got); fs.writeFileSync(OUT, JSON.stringify(t) + '\n'); console.log(`${Object.keys(t.shots).length} shots, ${t.words.length} pieces, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
