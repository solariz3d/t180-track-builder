// app/test/landfile.js: THE BAKED LAND FOR THE TESTS, read in one place. app/home/world/outside/land.bin is pressed (outside/landfile.js); a test wants it at once.
//   FILE              where it lies
//   landBytes()       a fresh ArrayBuffer of the opened land, as parseLand takes it
//   openedLand(mouths)   that, parsed
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { parseLand } = require('../home/world/outside/land.js');
const FILE = path.join(__dirname, '../home/world/outside/land.bin');
const landBytes = () => { const b = zlib.gunzipSync(fs.readFileSync(FILE)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
module.exports = { FILE, landBytes, openedLand: (mouths) => parseLand(landBytes(), mouths) };
