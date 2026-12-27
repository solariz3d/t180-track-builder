// world-places.cjs: lay the places' script (src/export/worldscript.js) into a track folder that world-ac.cjs has written, without writing the world again.
//
//   node tools/world-places.cjs <track folder> --cars <n>      cars: how many the hub in it was built for (hub/stand.js CARS where nobody said)
//   node tools/world-places.cjs --try <folder>                 the script alone, over the made-up places of test/worldscript_scenes.json, for playing those scenes outside the game
'use strict';
const fs = require('node:fs'), path = require('node:path'), { layInto, scriptOf } = require('../src/export/worldscript.js');
const [folder, flag, n] = process.argv.slice(2), told = (l) => console.log(`laid in: ${l.join(', ')}`);
if (folder === '--try' && flag) { const { files } = scriptOf(JSON.parse(fs.readFileSync(path.join(__dirname, '../test/worldscript_scenes.json'), 'utf8')).places); for (const f of files) { const to = path.join(path.resolve(flag), f.name); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, f.data); } told(files.map((f) => f.name)); } else if (!folder || flag !== '--cars' || !(Number(n) >= 1)) { console.error('node tools/world-places.cjs <track folder> --cars <n>   or   --try <folder>'); process.exit(2); } else layInto(path.resolve(folder), { cars: Number(n) }).then(told, (e) => { console.error(e.message); process.exit(1); });
