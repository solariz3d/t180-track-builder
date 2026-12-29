// world-pictures.cjs: each picture of a written world once, and packed (src/export/worldonce.js). The last step before a track folder goes to the game: after everything that writes a .kn5 or a setting, before the folder is packed.
//
//   node tools/world-pictures.cjs <track folder> --tell                                 writes nothing: how many megabytes of pictures there are and would be
//   node tools/world-pictures.cjs <track folder> --to <new folder> [--only a.kn5,b.kn5]  the track once more, its pictures in pictures.kn5
//   node tools/world-pictures.cjs <track folder> --here                                 the same in the folder itself, a file at a time: each is whole at every moment, and there is no way back but to write the world again
//   node tools/world-pictures.cjs <track folder> --faults                               whether every material there finds its picture
//   node tools/world-pictures.cjs <track folder> --each <new folder> [--only a.kn5,b.kn5] the way back: every file has its own pictures again, taken out of pictures.kn5, and that file goes. The world itself is not touched.
//   --apart          only packs: every file keeps all its pictures, and there is no pictures.kn5
//   --kept <folder>  what was packed is kept there by what it was, so the next world packs only what is new     --most 5.5  how far off a packed picture may be, of 255
'use strict';
const { once, each, faults, MOST } = require('../src/export/worldonce.js');
async function main(argv) {
  const say = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; if (argv[i + 1] === undefined || argv[i + 1].startsWith('--')) throw new Error(`world-pictures: --${k} needs a value`); return argv[i + 1]; }, from = argv[0]; if (!from || from.startsWith('--')) throw new Error('world-pictures: which track folder?');
  const has = (k) => argv.includes(`--${k}`), M = (v) => (v / 1e6).toFixed(1); if (['tell', 'to', 'here', 'each', 'faults'].filter(has).length !== 1) throw new Error('world-pictures: one of --tell, --to <folder>, --here, --each <folder>, --faults');
  if (has('faults')) { const wrong = faults(from); console.log(wrong.length ? `WRONG:\n   ${wrong.join('\n   ')}` : 'every material finds its picture'); if (wrong.length) process.exitCode = 1; return; }
  const most = say('most') === null ? MOST : Number(say('most')); if (!(most >= 0)) throw new Error('world-pictures: --most is a number'); const only = say('only');
  if (has('each')) { const r = await each(from, { to: say('each'), only: only && only.split(','), say: (t) => console.log(t) }); console.log(`OWN PICTURES: ${r.files} files were given ${r.given} pictures, ${M(r.bytes)} MB; the models ${M(r.before)} MB before, ${M(r.after)} after`); return; }
  const r = await once(from, { tell: has('tell'), apart: has('apart'), to: has('here') ? from : say('to'), only: only && only.split(','), kept: say('kept'), most, say: (t) => console.log(t) });
  console.log(`PICTURES: ${M(r.before)} MB in ${r.files} files; each once ${M(r.different)}; ${has('apart') ? 'packed, every file with its own' : `packed ${M(r.once)}, and ${M(r.stay)} that the settings lay on stay in their own files as well`}: ${M(r.after)} MB`);
  const off = r.pictures.filter((p) => p.packed).sort((a, b) => b.rms - a.rms).slice(0, 5); if (off.length) console.log(`furthest off, of 255: ${off.map((p) => `${p.name} ${p.rms.toFixed(1)}`).join(', ')}`); for (const p of r.pictures.filter((q) => q.why)) console.log(`   left as it is: ${p.name}, ${M(p.bytes)} MB: ${p.why}`);
}
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.stack); process.exitCode = 1; });
