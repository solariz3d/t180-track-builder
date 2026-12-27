// world-air.cjs: the hub's sun, sky, haze and tone as a weather style for the Shaders Patch (src/export/air/style.js).
//   node tools/world-air.cjs --out <folder>     writes the style's files there; the folder's name is the style's name, t180b_ and small letters. Not over a folder that is there, unless --again
// It writes nothing into the game and changes no setting: a style is chosen in the player's own settings.
const fs = require('node:fs'), path = require('node:path'), { gather, styleOf } = require('../src/export/air/style.js');
async function main(argv) {
  const i = argv.indexOf('--out'), to = i >= 0 && argv[i + 1]; if (!to || to.startsWith('--')) throw new Error('world-air: --out <folder>');
  const dir = path.resolve(to); if (!/^t180b_[a-z0-9_]+$/.test(path.basename(dir))) throw new Error(`world-air: ${path.basename(dir)} is no name for a style: t180b_ and small letters`);
  if (fs.existsSync(dir) && !argv.includes('--again')) throw new Error(`world-air: ${dir} is there already; --again writes over it`);
  const files = styleOf(await gather()); fs.mkdirSync(dir, { recursive: true }); for (const f of files) fs.writeFileSync(path.join(dir, f.name), f.data); console.log(`${dir}: ${files.map((f) => f.name).join(', ')}`);
}
main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
