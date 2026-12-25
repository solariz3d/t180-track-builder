// app/test/landfile.js: THE BAKED LAND FOR THE TESTS, read in one place. On disk it is pressed and cut into three files (outside/landfile.js); a test wants it at once.
//   FILES             where they lie, in their order
//   landBytes()       a fresh ArrayBuffer of the opened land, as parseLand takes it
//   openedLand(mouths)   that, parsed
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { parseLand } = require('../home/world/outside/land.js'), { HALVES } = require('../home/world/outside/landfile.js');
const FILES = HALVES.map((n) => path.join(__dirname, '../home/world/outside', n));
const landBytes = () => { const b = zlib.gunzipSync(Buffer.concat(FILES.map((f) => fs.readFileSync(f)))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
module.exports = { FILES, landBytes, openedLand: (mouths) => parseLand(landBytes(), mouths) };
