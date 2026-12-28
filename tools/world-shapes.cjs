// world-shapes.cjs: stand what a written track has once (world-ac.cjs --once: shapes.kn5, shapes.json, shapes.bin) in the game again, by a script of the track's own (src/export/worldlaid.js).
//
//   node tools/world-shapes.cjs <track folder>
'use strict';
const { layInto } = require('../src/export/worldlaid.js'), folder = process.argv[2];
if (!folder) { console.error('node tools/world-shapes.cjs <track folder>'); process.exitCode = 1; } else { const { files, meshes, copies } = layInto(folder); console.log(`laid in: ${files.join(', ')}; ${copies} copies in ${meshes} meshes`); }
