// world-stream.cjs: have only what is near on the graphics card: the files of a written track that may come and go with the driver, by the rule of src/export/worldstream.js.
//
//   node tools/world-stream.cjs <written track folder> --tell                              writes nothing: what would come and go, what stays and why, and how many materials that brings
//   node tools/world-stream.cjs <written track folder> --out <new folder> [--files a.kn5,b.kn5]   the same track once more beside the first, its big files second names of the first one's (so on the same drive), with the
//                                                                                     streaming in extension/ext_config.ini and today's extension/shapes.lua. --files: only those, also against the rule: for trying things
//   node tools/world-stream.cjs <written track folder> --lay --reach <m>                   those two files changed in the folder itself; the old ones stay beside them as .before-stream. To undo it, give them their names back
//
//   --reach <m>, with any of the three                                              only the pieces that are no longer drawn from <m> metres on come and go; the far versions stay loaded. Without it whole files do, and
//                                                                                     then a far version was seen missing from about a kilometre on: so --lay will not go without it (--reach all: whole all the same)
//
// The patch writes its cache at the first start with it, so the first start is slower than all that follow.
'use strict';
const S = require('../src/export/worldstream.js'), MB = (n) => `${(n / 1e6).toFixed(0)} MB`;
function told(rule, files = rule.stream, reach = null) {
  const by = new Map(rule.files.map((f) => [f.file, f])), points = (l) => l.reduce((s, f) => s + by.get(f).points, 0), all = points(rule.files.map((f) => f.file)), stays = rule.not.filter((q) => !files.includes(q.file)), out = [];
  out.push(`COMES AND GOES: ${files.length} files of ${rule.files.length}, ${MB(points(files))} of points of ${MB(all)}`, ...files.map((f) => `   ${f.padEnd(28)} ${MB(by.get(f).points).padStart(8)}  ${by.get(f).worn.size} materials`));
  out.push(`STAYS: ${stays.length} files, ${MB(points(stays.map((q) => q.file)))} of points`, ...stays.map((q) => `   ${q.file.padEnd(28)} ${MB(by.get(q.file).points).padStart(8)}  ${q.why}${q.open ? '   (NOT SETTLED by the files: try it in the game)' : ''}`));
  for (const f of files) { const q = rule.not.find((v) => v.file === f); if (q) out.push(`AGAINST THE RULE, because it was named: ${f}: ${q.why}`); }
  if (rule.again.length) out.push(`said once more of what is worn, since a name does not reach a streamed mesh: ${rule.again.map((q) => `${q.keys.map((k) => k.join(' = ')).join(', ')} (${q.worn.size} materials)`).join('; ')}`);
  const own = files.map((f) => by.get(f)), sum = own.reduce((n, f) => n + f.worn.size, 0), names = new Set(own.flatMap((f) => [...f.worn])).size;
  out.push(`MATERIALS: ${sum} counted file by file, ${names} by name; the patch's makers advise ${S.MOST} at most${sum > S.MOST ? `. OVER by ${sum - S.MOST}` : ''}`);
  if (files === rule.stream && rule.small.length) out.push(`   the cheapest way under it: leave out the ${rule.small.length} files that bring the least for their materials, ${MB(points(rule.small))} of points; ${rule.left} materials are left: ${rule.small.join(', ')}`);
  if (reach !== null && reach !== Infinity) { const near = S.nearOf(rule, files, reach); out.push(`OF THOSE ONLY THE NEAR PIECES, gone by ${reach} m: ${MB(near.points)} of points in ${near.files.length} files come and go, by ${near.names.length} names (${near.names.join(', ').length} letters); the other ${MB(all - near.points)} stay`); }
  return out.join('\n');
}
function main(argv) {
  const say = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; const v = argv[i + 1]; if (!v || v.startsWith('--')) throw new Error(`world-stream: --${k} needs a value`); return v; };
  const reach = say('reach') === null ? null : say('reach') === 'all' ? Infinity : Number(say('reach')); if (argv.includes('--lay') && reach === null) throw new Error('world-stream: --lay needs --reach <m>: of a file that is streamed whole the far versions go missing (--reach all: whole all the same)'); if (reach !== null && !(reach > 0)) throw new Error('world-stream: --reach is a distance in metres');
  const [folder] = argv, does = ['out', 'lay', 'tell'].filter((k) => argv.includes(`--${k}`)), files = say('files'); if (!folder || folder.startsWith('--') || does.length !== 1) throw new Error('world-stream: <written track folder>, and one of --tell, --out <new folder>, --lay');
  if (files && does[0] !== 'out') throw new Error('world-stream: --files is for trying things, with --out');
  if (does[0] === 'tell') { const rule = S.ruleOf(folder); return console.log(told(rule, rule.stream, reach)); }
  const made = does[0] === 'out' ? S.twin(folder, say('out'), { files: files && files.split(',').map((f) => f.trim()).filter(Boolean), reach }) : S.lay(folder, { reach }); console.log(told(made.rule, made.files, reach)); console.log(does[0] === 'out' ? `the twin: ${say('out')}` : `changed in ${folder}: ${[...made.out.keys()].join(', ')}; as they were: ${made.kept.join(', ')}`);
}
module.exports = { told };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
