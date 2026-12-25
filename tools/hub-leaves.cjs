// tools/hub-leaves.cjs: makes app/home/world/areas/farms/leaves.bin, the picture of sprigs the farms' green and the drive's are drawn with: every mip, the largest first, four bytes
// a point, pressed with gzip. Run it again (node tools/hub-leaves.cjs, some seconds) whenever paint() in areas/farms/leaves.js changes: the hub only opens the file, so that no
// frame of it goes to painting. The same code gives the same file: every random is seeded.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), FARMS = path.join(__dirname, '../app/home/world/areas/farms');
const { paint, mipsOf } = require(path.join(FARMS, 'leaves.js'));
(async () => {
  const all = Buffer.concat((await paint(async () => {})).map((m) => Buffer.from(m.data))), out = zlib.gzipSync(all, { level: 9 }); mipsOf(new Uint8Array(all));
  fs.writeFileSync(path.join(FARMS, 'leaves.bin'), out); console.log(`leaves.bin: ${(all.length / 1e6).toFixed(1)} MB, pressed ${(out.length / 1e6).toFixed(2)}`);
})();
