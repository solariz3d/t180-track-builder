// build_hub.js: Must 8, one command that rebuilds the hub's blockout from the committed scripts.
//   node blender/hub/build_hub.js --out <new folder> [--blender <blender.exe>] [--piece-rule <dir>] [--grade 0.13] [--crack 0.005]
// It writes, into a folder that must not exist yet (nothing is ever written over):
//   drive.glb     every surface a wheel touches, laid by the builder's geometry in node (drive.js)
//   layout.json   the plan's numbers and the drive mesh's own joins (layout.js, drive.js), which Blender builds from
//   pairs.json    seam-b's declared joins (drivePairs below)
//   hub.blend     the blockout: the drive mesh imported read-only, and everything no wheel touches built round it (build_hub.py)
//   hub.glb       the combined export, Y up, metres
//   seams.json    seam-b: every declared join read back from hub.blend (seams.py), each at most 1 mm
//   check.json    the readback of hub.glb (check.js): Musts 9, 10, 13, 14 and 15, the drive mesh unchanged, and seam-a with --piece-rule
// Exit 0 only when seam-b and the check both pass. --grade and --crack build the two faults the tests must see red (drive.js).
// Blender runs in the background (-b), twice, each a child that must exit 0 within BLENDER_MS.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { spawnSync } = require('child_process');
const { buildDrive, toGlbBytes } = require('./drive.js');
const { readHub, checkHub } = require('./check.js');

const BLENDER_DEFAULT = process.env.BLENDER || 'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe';
const BLENDER_MS = 10 * 60 * 1000;
const MARK = '@@JSON@@';
const BAND_M = 0.1;   // a seam's selection band: a crack of a few cm keeps its vertices in it, so the crack is measured

/** Seam-b's declared joins, in the world frame: each (a, b, sel) is "every vertex of a that sel picks lies on b's surface". */
function drivePairs(L) {
  const H = L.helix, h = L.slab.half, b = BAND_M, pairs = [], bands = L.levels.map((_, k) => k), WELL = bands.map((k) => `1WALL_well_${k}`), CORE = bands.map((k) => `1WALL_core_${k}`);
  const deckOf = (lv) => (lv.name === 'L3' ? '1ROAD_deck_L3_in' : `1ROAD_deck_${lv.name}`);
  const mouthNot = L.levels.map((lv) => ({ bearing: [lv.mouth.lo - 1e-9, lv.mouth.hi + 1e-9], y: [lv.y - 1e-3, lv.y + 1e-3] }));
  pairs.push({ id: 'helix outside edge / well wall', a: '1ROAD_spiral', b: WELL, sel: { r: [H.outsideM - b, H.outsideM + b], not: mouthNot } });
  pairs.push({ id: 'helix inside edge / core', a: '1ROAD_spiral', b: CORE, sel: { r: [H.insideM - b, H.insideM + b] } });
  for (const key of ['start', 'end']) { const e = L.helixEnds[key]; pairs.push({ id: `helix ${key} row / cross wall`, a: '1ROAD_spiral', b: '1WALL_helix_ends', sel: { bearing: [e.bearing - 1e-6, e.bearing + 1e-6], y: [e.y - 1e-3, e.y + 1e-3] } }); }
  for (const lv of L.levels) {
    pairs.push({ id: `${lv.name} mouth: landing / deck`, a: '1ROAD_spiral', b: deckOf(lv), sel: { r: [H.outsideM - b, H.outsideM + b], bearing: [lv.mouth.lo - 1e-9, lv.mouth.hi + 1e-9], y: [lv.y - 1e-3, lv.y + 1e-3] } });
    pairs.push({ id: `${lv.name} deck's hole / well wall`, a: deckOf(lv), b: WELL, sel: { r: [H.wellFaceM - b, H.wellFaceM + b] } });
    const outer = lv.name === 'L3' ? '1ROAD_deck_L3_out' : deckOf(lv);
    pairs.push({ id: `${lv.name} deck's edge / parapet`, a: outer, b: `1WALL_parapet_${lv.name}`, sel: { square: [h - b, h + b], ...(lv.name === 'P1' ? { not: [{ x: [L.pitRow.lo - 1e-3, L.pitRow.hi + 1e-3], z: [-h - b, -h + b] }] } : {}) } });
  }
  pairs.push({ id: 'P1 deck / pit road first row', a: '1ROAD_deck_P1', b: '1ROAD_pitroad', sel: { x: [L.pitRow.lo - 1e-3, L.pitRow.hi + 1e-3], z: [-h - b, -h + b] } });
  // the first 0.3 m of each side passes through the parapet: its cut face holds the road there, the pit walls beyond
  pairs.push({ id: 'pit road sides / pit walls', a: '1ROAD_pitroad', b: ['1WALL_pit', '1WALL_parapet_P1'], sel: { xAny: [[L.pitRow.lo - b, L.pitRow.lo + b], [L.pitRow.hi - b, L.pitRow.hi + b]] } });
  const zEnd = L.pit.z0 - L.pit.lengthM;
  pairs.push({ id: 'pit road end row / end wall', a: '1ROAD_pitroad', b: '1WALL_pit', sel: { z: [zEnd - b, zEnd + b] } });
  pairs.push({ id: 'ring road inside edge / L3 inner deck', a: '1ROAD_ringroad', b: '1ROAD_deck_L3_in', sel: { r: [L.ringRoad.insideM - b, L.ringRoad.insideM + b] } });
  pairs.push({ id: 'ring road outside edge / L3 outer deck', a: '1ROAD_ringroad', b: '1ROAD_deck_L3_out', sel: { r: [L.ringRoad.outsideM - b, L.ringRoad.outsideM + b] } });
  return pairs;
}

function blender(exe, args, tag) {
  const r = spawnSync(exe, args, { encoding: 'utf8', windowsHide: true, timeout: BLENDER_MS, maxBuffer: 256 << 20 });
  const line = (r.stdout || '').split(/\r?\n/).find((l) => l.startsWith(MARK));
  if (r.error) throw new Error(`${tag}: Blender did not run: ${r.error.message}`);
  if (r.status !== 0 || !line) throw new Error(`${tag}: Blender exited ${r.status} with${line ? '' : 'out'} a result line\n${(r.stderr || '').slice(-3000)}\n${(r.stdout || '').slice(-3000)}`);
  return JSON.parse(line.slice(MARK.length));
}
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const out = arg('--out'); if (!out) throw new Error('usage: build_hub.js --out <new folder> [--blender <exe>] [--piece-rule <dir>] [--grade g] [--crack m]');
  if (fs.existsSync(out)) throw new Error(`${out} exists; build_hub.js writes only into a new folder`);
  const exe = arg('--blender') || BLENDER_DEFAULT;
  if (!fs.existsSync(exe)) throw new Error(`no Blender at ${exe}`);
  const opts = {}; if (arg('--grade')) opts.grade = Number(arg('--grade')); if (arg('--crack')) opts.crackM = Number(arg('--crack'));
  fs.mkdirSync(out, { recursive: true });
  const f = (n) => path.join(out, n);
  const d = buildDrive(opts);
  if (d.folds.length) throw new Error(`the mesher reports ${d.folds.length} fold(s): ${JSON.stringify(d.folds.slice(0, 3))}`);
  fs.writeFileSync(f('drive.glb'), toGlbBytes(d.scene));
  fs.writeFileSync(f('layout.json'), JSON.stringify(d.layout, null, 1));
  fs.writeFileSync(f('pairs.json'), JSON.stringify(drivePairs(d.layout), null, 1));
  const here = __dirname;
  const built = blender(exe, ['-b', '--factory-startup', '--python', path.join(here, 'build_hub.py'), '--', '--layout', f('layout.json'), '--drive', f('drive.glb'), '--blend', f('hub.blend'), '--glb', f('hub.glb')], 'build');
  if (!built.ok) throw new Error(`build: Blender did not save or export: ${JSON.stringify(built).slice(0, 500)}`);
  const seams = blender(exe, ['-b', '--factory-startup', f('hub.blend'), '--python', path.join(here, 'seams.py'), '--', '--pairs', f('pairs.json')], 'seams');
  fs.writeFileSync(f('seams.json'), JSON.stringify(seams, null, 1));
  const bytes = fs.readFileSync(f('hub.glb')), meshes = readHub(bytes), drive = readHub(fs.readFileSync(f('drive.glb')));
  let aRule, aScene;
  if (arg('--piece-rule')) {
    const dir = path.resolve(arg('--piece-rule'));
    aRule = require(path.join(dir, 'blender/testpiece/measure.js'));
    const { sceneFromGlb } = require(path.join(dir, 'blender/testpiece/glbscene.js')), { flattenForAc } = require(path.join(dir, 'src/export/acready.js'));
    aScene = flattenForAc(sceneFromGlb(bytes));
  }
  const check = checkHub(meshes, d.layout, { drive, aRule, aScene });
  fs.writeFileSync(f('check.json'), JSON.stringify(check, null, 1));
  const files = Object.fromEntries(['drive.glb', 'hub.blend', 'hub.glb'].map((n) => [n, { bytes: fs.statSync(f(n)).size, sha256: sha(f(n)) }]));
  const summary = { ok: seams.ok && check.ok, seamB: seams.pairs.map((p) => [p.id, p.n, p.maxM === null ? null : +(p.maxM * 1000).toFixed(4), p.ok]), failures: check.failures, files, objects: built.objects.length };
  console.log(JSON.stringify(summary, null, 1));
  return summary.ok ? 0 : 1;
}

if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 2; }
}
module.exports = { drivePairs, BAND_M };
