// world-carry.cjs: have only what is seen from where one is on the graphics card: the drawn pieces of a written track, near and far, taken out of its models and stood by a script of its own (src/export/worldcarry.js).
//
//   node tools/world-carry.cjs <written track folder> --tell                    writes nothing: what would be carried, and the most that would lie on the card at once, along the roads and in the air over the middle
//   node tools/world-carry.cjs <written track folder> --out <new folder>        the same track once more, with its pieces carried. The first is only read; what does not change is a second name of its files, so on the same drive
//
//   --files a.kn5,b.kn5     with either: only the pieces of those models, for trying things
//
// Every piece is read back from the disk before the new folder is finished: it is in its model or in the list, once and whole, or there is no new folder.
'use strict';
const C = require('../src/export/worldcarry.js'), MB = (n) => `${(n / 1e6).toFixed(0)} MB`;
const KEEP = 350, MOST = 2, STEP = 100;   // m and how often: as in script/carry.lua, the farthest a piece is still there after it was seen, and the largest stretch. m: from one place asked to the next
// places a car or a camera comes to: over every piece of the roads, and a grid in the air over the middle of the map
function placesOf(plan) {
  const near = plan.pieces.filter((p) => p.file === 'roads.kn5' && !p.from), seen = new Set(), roads = near.map((p) => [p.ball[0], p.ball[1] + 1.5, p.ball[2]]).filter((e) => { const k = e.map((v) => Math.floor(v / STEP)).join(); return !seen.has(k) && seen.add(k); }), air = [];
  for (const y of [15, 60, 200, 600]) for (let x = -1000; x <= 1000; x += 2 * STEP) for (let z = -1000; z <= 1000; z += 2 * STEP) air.push([x, y, z]); return { 'on the roads': roads, 'in the air over the middle': air };
}
function told(plan) {
  const all = plan.parcels.reduce((s, q) => s + q.bytes, 0), out = [`CARRIED: ${plan.pieces.length} pieces in ${plan.parcels.length} files, ${MB(all)}; what stays in the models: ${MB(plan.stay)}`];
  for (const [what, eyes] of Object.entries(placesOf(plan))) if (eyes.length) for (const stretch of [1, MOST]) { const l = eyes.map((e) => [C.heldAt(plan, e, KEEP, stretch), e]).sort((a, b) => a[0] - b[0]), [most, at] = l[l.length - 1]; out.push(`ON THE CARD ${what}${stretch > 1 ? `, seen ${stretch} times as far` : ''}: ${MB(l[l.length >> 1][0])} in the middle, at most ${MB(most)} at ${at.map((v) => v.toFixed(0)).join(', ')}; ${eyes.length} places`); }
  return out.join('\n');
}
function main(argv) {
  const say = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; const v = argv[i + 1]; if (!v || v.startsWith('--')) throw new Error(`world-carry: --${k} needs a value`); return v; };
  const [folder] = argv, does = ['out', 'tell'].filter((k) => argv.includes(`--${k}`)), files = say('files') && say('files').split(',').map((f) => f.trim()).filter(Boolean); if (!folder || folder.startsWith('--') || does.length !== 1) throw new Error('world-carry: <written track folder>, and one of --tell, --out <new folder>');
  if (does[0] === 'tell') return console.log(told(C.planOf(folder, { files }))); const made = C.twin(folder, say('out'), { files });
  console.log(`${say('out')}: ${made.pieces} pieces of ${made.files.length} models carried in ${made.parcels} files, ${MB(made.bytes)}; ${made.paints} paints, ${made.pieces - made.dimmed} pieces without a soft dark of their own; every mesh read back and found once`);
}
module.exports = { told, placesOf };
if (require.main === module) { try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; } }
