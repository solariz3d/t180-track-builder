// build_drivetest.js: node blender/drivetest/build_drivetest.js --out <file.glb> [--grade 0.12] [--round 1] [--ac <folder>]
// Lays the drivable test piece by the builder's own geometry (drivepiece.js) and writes it as a .glb. No Blender, no game.
//   --grade   the centre line's grade (default 0.12). 0.13 builds the piece too steep, which the test must fail.
//   --round   the length in metres of each grade change's curve (default 1).
//   --ac      also write the piece as a game track folder there: the .kn5 (src/export/kn5write.js) and every other file of the folder
//             (src/export/trackfiles.js). The folder must not exist yet. It carries NO spawn, pit or timing marker, so the game cannot start a
//             session on it as it is.
'use strict';
const fs = require('fs'), path = require('path');
const { buildDrivepiece, toGlbBytes } = require('./drivepiece.js');
const { ensureDiffuse } = require('../../src/export/acready.js');
const { validateScene } = require('../../src/export/scene.js');
const { writeKn5 } = require('../../src/export/kn5write.js');
const { writeTrackFiles } = require('../../src/export/trackfiles.js');

const KN5 = 't180b_drivetest.kn5';

function usage(message) {
  console.error(`build_drivetest.js: ${message}\nusage: node blender/drivetest/build_drivetest.js --out <file.glb> [--grade 0.12] [--round 1] [--ac <folder>]`);
  process.exit(2);
}

function parseArgs(argv) {
  const a = { grade: 0.12, round: 1, out: null, ac: null };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (!['--out', '--grade', '--round', '--ac'].includes(k)) usage(`unknown argument ${k}`);
    if (v === undefined) usage(`${k} needs a value`);
    if (k === '--out' || k === '--ac') a[k.slice(2)] = v; else a[k.slice(2)] = Number(v);
    i++;
  }
  if (!a.out) usage('--out is required');
  if (!a.out.toLowerCase().endsWith('.glb')) usage(`--out ${a.out} is not a .glb path`);
  if (!(a.grade > 0 && a.grade < 0.5)) usage(`--grade ${a.grade} is not a grade between 0 and 0.5`);
  if (!(a.round > 0)) usage(`--round ${a.round} is not a positive length`);
  return a;
}

/** The piece as a track folder: the kn5 and the folder's other files. Returns the relative paths written. */
function writeAcFolder(scene, dir) {
  if (fs.existsSync(dir)) throw new Error(`${dir} exists already; a track folder is written new, never over another`);
  const ready = ensureDiffuse(scene);
  validateScene(ready);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, KN5), writeKn5(ready));
  return [KN5, ...writeTrackFiles(dir, ready, { kn5Files: [KN5], desc: { name: 'T-180 drive test piece', description: 'A 12% ramp and a quarter of the centre helix, laid by the track builder\'s geometry.' } })];
}

if (require.main === module) {
  const a = parseArgs(process.argv.slice(2));
  const piece = buildDrivepiece({ grade: a.grade, roundM: a.round }), glb = toGlbBytes(piece.scene);
  fs.mkdirSync(path.dirname(path.resolve(a.out)), { recursive: true });
  fs.writeFileSync(a.out, glb);
  console.log(`${a.out}: ${glb.length} bytes, grade ${a.grade}, curves ${a.round} m, ${piece.scene.root.children.length} meshes, ${piece.folds.length} fold(s)`);
  if (a.ac) console.log(`${a.ac}: ${writeAcFolder(piece.scene, a.ac).join(', ')}`);
}

module.exports = { writeAcFolder, KN5 };
