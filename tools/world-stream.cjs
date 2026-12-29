// world-stream.cjs: have only what is near on the graphics card: the files of a written track that may come and go with the driver, by the rule of src/export/worldstream.js.
//
//   node tools/world-stream.cjs <written track folder> --tell                              writes nothing: what would come and go, what stays and why, and how many materials that brings
//   node tools/world-stream.cjs <written track folder> --out <new folder> [--files a.kn5,b.kn5]   the same track once more beside the first, its big files second names of the first one's (so on the same drive), with the
//                                                                                     streaming in extension/ext_config.ini and today's extension/shapes.lua. --files: only those, also against the rule: for trying things
//   node tools/world-stream.cjs <written track folder> --lay                               those two files changed in the folder itself; the old ones stay beside them as .before-stream. To undo it, give them their names back
//
//   --reach <m>, with any of the three                                              only the pieces that are no longer drawn from <m> metres on come and go, and their far versions stay loaded: for trying things.
//                                                                                     Without it, or with all, whole files, near and far versions alike
//
//   --way script, with --tell or --out                                               the other way: the drawn pieces taken out of the models and stood by a script of our own (src/export/worldcarry.js), less on the card while one drives. Without
//                                                                                     it, or with patch, the patch's own streaming. Every piece is read back from the disk before the new folder is finished, or there is none
//
// The patch writes its cache at the first start with it, so the first start is slower than all that follow.
'use strict';
const S = require('../src/export/worldstream.js'), C = require('../src/export/worldcarry.js'), MB = (n) => `${(n / 1e6).toFixed(0)} MB`;
function told(rule, files = rule.stream, reach = null) {
  const by = new Map(rule.files.map((f) => [f.file, f])), points = (l) => l.reduce((s, f) => s + by.get(f).points, 0), all = points(rule.files.map((f) => f.file)), stays = rule.not.filter((q) => !files.includes(q.file)), out = [];
  out.push(`COMES AND GOES: ${files.length} files of ${rule.files.length}, ${MB(points(files))} of points of ${MB(all)}`, ...files.map((f) => `   ${f.padEnd(28)} ${MB(by.get(f).points).padStart(8)}  ${by.get(f).worn.size} materials`));
  out.push(`STAYS: ${stays.length} files, ${MB(points(stays.map((q) => q.file)))} of points`, ...stays.map((q) => `   ${q.file.padEnd(28)} ${MB(by.get(q.file).points).padStart(8)}  ${q.why}${q.open ? '   (NOT SETTLED by the files: try it in the game)' : ''}`));
  for (const f of files) { const q = rule.not.find((v) => v.file === f); if (q) out.push(`AGAINST THE RULE, because it was named: ${f}: ${q.why}`); }
  if (rule.said.length) out.push(`a setting that names meshes says what they wear instead, or they do not stream: ${rule.said.map((q) => `MESHES = ${q.by} (${q.worn.size} materials)`).join('; ')}`);
  const own = files.map((f) => by.get(f)), sum = own.reduce((n, f) => n + f.worn.size, 0), names = new Set(own.flatMap((f) => [...f.worn])).size;
  out.push(`MATERIALS: ${sum} counted file by file, ${names} by name; the patch's makers advise ${S.MOST} at most${sum > S.MOST ? `. OVER by ${sum - S.MOST}` : ''}`);
  if (files === rule.stream && rule.small.length) out.push(`   the cheapest way under it: leave out the ${rule.small.length} files that bring the least for their materials, ${MB(points(rule.small))} of points; ${rule.left} materials are left: ${rule.small.join(', ')}`);
  if (reach !== null && reach !== Infinity) { const near = S.nearOf(rule, files, reach); out.push(`OF THOSE ONLY THE NEAR PIECES, gone by ${reach} m: ${MB(near.points)} of points in ${near.files.length} files come and go, by ${near.names.length} names (${near.names.join(', ').length} letters); the other ${MB(all - near.points)} stay`); }
  return out.join('\n');
}
// ---- the other way ----
const { KEEP, WIDE, MOST } = C.rules(), STEP = 100;   // m: from one place asked to the next
// places a car or a camera comes to: over every piece of the roads, and a grid in the air over the middle of the map
function placesOf(plan) {
  const near = plan.pieces.filter((p) => p.file === 'roads.kn5' && !p.from), seen = new Set(), roads = near.map((p) => [p.ball[0], p.ball[1] + 1.5, p.ball[2]]).filter((e) => { const k = e.map((v) => Math.floor(v / STEP)).join(); return !seen.has(k) && seen.add(k); }), air = [];
  for (const y of [15, 60, 200, 600]) for (let x = -1000; x <= 1000; x += 2 * STEP) for (let z = -1000; z <= 1000; z += 2 * STEP) air.push([x, y, z]); return { 'on the roads': roads, 'in the air over the middle': air };
}
function carriedTold(plan) {
  const all = plan.parcels.reduce((s, q) => s + q.bytes, 0), out = [`CARRIED: ${plan.pieces.length} pieces in ${plan.parcels.length} files, ${MB(all)}; what stays in the models: ${MB(plan.stay)}`];
  for (const [what, eyes] of Object.entries(placesOf(plan))) if (eyes.length) for (const stretch of [WIDE, MOST]) { const l = eyes.map((e) => [C.heldAt(plan, e, KEEP, stretch), e]).sort((a, b) => a[0] - b[0]), [most, at] = l[l.length - 1]; out.push(`ON THE CARD ${what}${stretch > WIDE ? ' through a long lens' : ''}: ${MB(l[l.length >> 1][0])} in the middle, at most ${MB(most)} at ${at.map((v) => v.toFixed(0)).join(', ')}; ${eyes.length} places`); }
  return out.join('\n');
}
function carry(folder, does, out, files) {
  if (does === 'tell') return console.log(carriedTold(C.planOf(folder, { files }))); if (does !== 'out') throw new Error('world-stream: --way script goes with --tell or --out');
  const made = C.twin(folder, out, { files }); console.log(`${out}: ${made.pieces} pieces of ${made.files.length} models carried in ${made.parcels} files, ${MB(made.bytes)}; ${made.paints} paints, ${made.pieces - made.dimmed} pieces without a soft dark of their own; every mesh read back and found once`);
}
function main(argv) {
  const say = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; const v = argv[i + 1]; if (!v || v.startsWith('--')) throw new Error(`world-stream: --${k} needs a value`); return v; };
  const reach = say('reach') === null || say('reach') === 'all' ? Infinity : Number(say('reach')); if (!(reach > 0)) throw new Error('world-stream: --reach is a distance in metres');
  const [folder] = argv, does = ['out', 'lay', 'tell'].filter((k) => argv.includes(`--${k}`)), files = say('files'); if (!folder || folder.startsWith('--') || does.length !== 1) throw new Error('world-stream: <written track folder>, and one of --tell, --out <new folder>, --lay');
  const way = say('way') || 'patch'; if (!['patch', 'script'].includes(way)) throw new Error('world-stream: --way is patch or script'); if (way === 'script') return carry(folder, does[0], does[0] === 'out' ? say('out') : null, files && files.split(',').map((f) => f.trim()).filter(Boolean));
  if (files && does[0] !== 'out') throw new Error('world-stream: --files is for trying things, with --out');
  if (does[0] === 'tell') { const rule = S.ruleOf(folder); return console.log(told(rule, rule.stream, reach)); }
  const made = does[0] === 'out' ? S.twin(folder, say('out'), { files: files && files.split(',').map((f) => f.trim()).filter(Boolean), reach }) : S.lay(folder, { reach }); console.log(told(made.rule, made.files, reach)); console.log(does[0] === 'out' ? `the twin: ${say('out')}` : `changed in ${folder}: ${[...made.out.keys()].join(', ')}; as they were: ${made.kept.join(', ')}`);
}
module.exports = { told, carriedTold, placesOf };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
