// core_apron_tunable_mutation.test.js: node --test test/core_apron_tunable_mutation.test.js   (under the heavy-run lock: each mutant runs one row on a copy of the tree)
// D680 merge (pane C): the mutants A's role 2 did not write (p-d680-apron-tunable-A_2026-11-29.md §6), for its new lines, and for the merge's own steps. In the frame of
// apron_mutation.test.js: each mutation copies src/, tools/, app/ (without sounds/ and test/), the three test files below and the fixtures edge-preview.test.js reads to a
// temp folder, makes ONE edit to one file of the copy, and runs the named row of the named test file against it. "Applied" means the edited text occurs exactly once
// (else NOT APPLIED, a failure); "caught" means the named row FAILED, judged by its own line, run alone; a run that dies natively is NOT TESTED (test/inner_run.js),
// never a verdict. The CONTROL runs the named rows on an unmutated copy, so a copy missing a file cannot make every mutant look caught. The original tree is never touched.
//
//   A  apron.js apronSettingsOf: the three defaults, and a set field read
//   R  document.js the ranges (slope 0 to 30°, depth 1.2 to 3 m since D683): each bound, its edge, its number, and the open file's check
//   W  saved only when set: document.js serialize and the setters' null, edgelay.js edgeOptsOf
//   M  the merge's steps: edgelay.js layEdge passes the slope and the depth (M1 and M3 survived A's export row and are caught by export_apron row 30, written for
//      them); coreshell.js exportArgs passes the track's fields
//   (edgeReachM with the depth is E20 of app/test/edge-preview_mutation.test.js, re-anchored at the merge)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const IR = require('./inner_run.js');   // D352: a crashed inner run reads NOT TESTED
const ROOT = path.join(__dirname, '..');

const CORE = 'test/core_apron_tunable.test.js', EXP = 'app/test/export-apron-tunable.test.js', EDGE = 'app/test/edge-preview.test.js', XAP = 'test/export_apron.test.js';
const FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'light-hull-2026-11-02.t180track', 'level-end-2026-11-09.t180track'];
const C1 = "a track that never set the slope or the depth has neither field", C2 = 'a set slope and a set depth are kept through Save and Open',
  C3 = 'setting null takes each field off again', C4 = 'a slope or a depth outside its measured range is refused by name',
  C6 = 'the measured ranges are the ones the sweep measured', X2 = 'the export reads them:', EO = 'edge options:', R30 = 'row 30:', R31 = 'row 31:';
const DOC = 'src/core/document.js', AP = 'src/export/apron.js', EL = 'src/export/edgelay.js', SH = 'app/core/coreshell.js';
const SLOPE = 's < APRON_SLOPE_MIN_DEG || s > APRON_SLOPE_MAX_DEG)', DEPTH = 'm < UNDERSIDE_MIN_M || m > UNDERSIDE_MAX_M)';
// RE-ANCHORED BY NAME (D683): the ranges re-measured (slope 0 to 30°, depth 1.2 to 3 m); R9 and R12 test the new edges, the faults the same
const RANGES = 'const APRON_SLOPE_MIN_DEG = 0, APRON_SLOPE_MAX_DEG = 30, UNDERSIDE_MIN_M = 1.2, UNDERSIDE_MAX_M = 3;';

const MUTATIONS = [
  // A: apronSettingsOf, the one place the export, the shell's guard, the checker and the preview read the settings
  { id: 'A1 the width\'s default moved', file: AP, from: 'widthM: o && o.edgeApronM !== undefined ? o.edgeApronM : APRON_WIDTH_M,', to: 'widthM: o && o.edgeApronM !== undefined ? o.edgeApronM : 2.5,', test: CORE, caughtBy: C1 },
  { id: 'A2 the slope\'s default moved', file: AP, from: 'o.edgeApronSlopeDeg : APRON_SLOPE_DEG,', to: 'o.edgeApronSlopeDeg : 27,', test: CORE, caughtBy: C1 },
  { id: 'A3 the depth\'s default moved', file: AP, from: 'o.undersideDepthM : UNDERSKIN_OFFSET_M,', to: 'o.undersideDepthM : 1.4,', test: CORE, caughtBy: C1 },
  { id: 'A4 a set width is read as the default', file: AP, from: 'widthM: o && o.edgeApronM !== undefined ? o.edgeApronM : APRON_WIDTH_M,', to: 'widthM: APRON_WIDTH_M,', test: CORE, caughtBy: C2 },
  { id: 'A5 a set slope is read as the default', file: AP, from: 'slopeDeg: o && o.edgeApronSlopeDeg !== undefined ? o.edgeApronSlopeDeg : APRON_SLOPE_DEG,', to: 'slopeDeg: APRON_SLOPE_DEG,', test: CORE, caughtBy: C2 },
  { id: 'A6 a set depth is read as the default', file: AP, from: 'depthM: o && o.undersideDepthM !== undefined ? o.undersideDepthM : UNDERSKIN_OFFSET_M,', to: 'depthM: UNDERSKIN_OFFSET_M,', test: CORE, caughtBy: C2 },
  // R: the measured ranges
  { id: 'R1 no lower bound on the slope', file: DOC, from: SLOPE, to: 's > APRON_SLOPE_MAX_DEG)', test: CORE, caughtBy: C4 },
  { id: 'R2 no upper bound on the slope', file: DOC, from: SLOPE, to: 's < APRON_SLOPE_MIN_DEG)', test: CORE, caughtBy: C4 },
  { id: 'R3 no lower bound on the depth', file: DOC, from: DEPTH, to: 'm > UNDERSIDE_MAX_M)', test: CORE, caughtBy: C4 },
  { id: 'R4 no upper bound on the depth', file: DOC, from: DEPTH, to: 'm < UNDERSIDE_MIN_M)', test: CORE, caughtBy: C4 },
  { id: 'R5 the slope\'s lowest value refused', file: DOC, from: SLOPE, to: 's <= APRON_SLOPE_MIN_DEG || s > APRON_SLOPE_MAX_DEG)', test: CORE, caughtBy: C2 },
  { id: 'R6 the slope\'s highest value refused', file: DOC, from: SLOPE, to: 's < APRON_SLOPE_MIN_DEG || s >= APRON_SLOPE_MAX_DEG)', test: CORE, caughtBy: C2 },
  { id: 'R7 the depth\'s lowest value refused', file: DOC, from: DEPTH, to: 'm <= UNDERSIDE_MIN_M || m > UNDERSIDE_MAX_M)', test: CORE, caughtBy: C2 },
  { id: 'R8 the depth\'s highest value refused', file: DOC, from: DEPTH, to: 'm < UNDERSIDE_MIN_M || m >= UNDERSIDE_MAX_M)', test: CORE, caughtBy: C2 },
  { id: 'R9 the slope may go under 0°', file: DOC, from: RANGES, to: RANGES.replace('APRON_SLOPE_MIN_DEG = 0', 'APRON_SLOPE_MIN_DEG = -1'), test: CORE, caughtBy: C6 },
  { id: 'R10 the slope may go up to 31°', file: DOC, from: RANGES, to: RANGES.replace('APRON_SLOPE_MAX_DEG = 30', 'APRON_SLOPE_MAX_DEG = 31'), test: CORE, caughtBy: C6 },
  { id: 'R11 the depth may go up from 1.1 m', file: DOC, from: RANGES, to: RANGES.replace('UNDERSIDE_MIN_M = 1.2', 'UNDERSIDE_MIN_M = 1.1'), test: CORE, caughtBy: C6 },
  { id: 'R12 the depth may go down to 3.1 m', file: DOC, from: RANGES, to: RANGES.replace('UNDERSIDE_MAX_M = 3', 'UNDERSIDE_MAX_M = 3.1'), test: CORE, caughtBy: C6 },
  { id: 'R13 an opened document\'s slope is not checked', file: DOC, from: '  if (doc.edgeApronSlopeDeg !== undefined) checkEdgeApronSlope(doc.edgeApronSlopeDeg);\n', to: '', test: CORE, caughtBy: C4 },
  { id: 'R14 an opened document\'s depth is not checked', file: DOC, from: '  if (doc.undersideDepthM !== undefined) checkUndersideDepth(doc.undersideDepthM);\n', to: '', test: CORE, caughtBy: C4 },
  // W: saved only when set
  { id: 'W1 the file always carries a slope', file: DOC, from: '...(doc.edgeApronSlopeDeg !== undefined ? [', to: '...(true ? [', test: CORE, caughtBy: C1 },
  { id: 'W2 the file always carries a depth', file: DOC, from: '...(doc.undersideDepthM !== undefined ? [', to: '...(true ? [', test: CORE, caughtBy: C1 },
  { id: 'W3 setting the slope to null keeps it', file: DOC, from: 'checkDoc(s == null ? rest : { ...rest, edgeApronSlopeDeg:', to: 'checkDoc(s == null ? doc : { ...rest, edgeApronSlopeDeg:', test: CORE, caughtBy: C3 },
  { id: 'W4 setting the depth to null keeps it', file: DOC, from: 'checkDoc(m == null ? rest : { ...rest, undersideDepthM:', to: 'checkDoc(m == null ? doc : { ...rest, undersideDepthM:', test: CORE, caughtBy: C3 },
  { id: 'W5 the edge options carry fields the track never set', file: EL, from: 'for (const k of EDGE_FIELDS) if (doc[k] !== undefined) o[k] = doc[k];', to: 'for (const k of EDGE_FIELDS) o[k] = doc[k];', test: EDGE, caughtBy: EO },
  // M: the merge's steps (the export lays the edge by edgelay.js layEdge since the merge; the preview's equality row cannot see an edit to it, A's export row can)
  // RE-ANCHORED BY NAME (D683): layEdge hands the skin the plank too (the hull is shaped round it); M1's fault is the same, M5 is the plank's
  // M1, M5, M2 and M3's anchors gained the level flag layEdge now hands on (src/export/edgelay.js); each mutation is the one it was
  { id: 'M1 layEdge lays the skin at the default depth', file: EL, from: 'withUnderskin(scene, mesh, segs, { depthM: a.depthM, widthM: a.widthM, slopeDeg: a.slopeDeg, level: a.level })', to: 'withUnderskin(scene, mesh, segs, { widthM: a.widthM, slopeDeg: a.slopeDeg, level: a.level })', test: XAP, caughtBy: R30 },
  { id: 'M5 layEdge shapes the hull round the default plank', file: EL, from: 'withUnderskin(scene, mesh, segs, { depthM: a.depthM, widthM: a.widthM, slopeDeg: a.slopeDeg, level: a.level })', to: 'withUnderskin(scene, mesh, segs, { depthM: a.depthM })', test: XAP, caughtBy: R31 },
  { id: 'M2 layEdge lays the apron at the default slope', file: EL, from: '{ widthM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level: a.level, lane }', to: '{ widthM: a.widthM, depthM: a.depthM, level: a.level, lane }', test: EXP, caughtBy: X2 },
  { id: 'M3 layEdge lays the apron at the default depth', file: EL, from: '{ widthM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level: a.level, lane }', to: '{ widthM: a.widthM, slopeDeg: a.slopeDeg, level: a.level, lane }', test: XAP, caughtBy: R30 },
  { id: 'M4 the export is not given the track\'s edge fields', file: SH, from: "opts = { ...require('../../src/export/edgelay.js').edgeOptsOf(doc()), ...opts };", to: 'opts = { ...opts };', test: EXP, caughtBy: X2 },
];

const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function copyTree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-apron-tunable-mut-'));
  for (const d of ['src', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  fs.cpSync(path.join(ROOT, 'app'), path.join(dir, 'app'), { recursive: true, filter: (p) => !/[\\/]app[\\/](sounds|test)([\\/]|$)/.test(p) });
  fs.mkdirSync(path.join(dir, 'test', 'fixtures'), { recursive: true }); fs.mkdirSync(path.join(dir, 'app', 'test'));
  for (const f of [CORE, EXP, EDGE, XAP]) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  for (const f of FIXTURES) fs.copyFileSync(path.join(ROOT, 'test', 'fixtures', f), path.join(dir, 'test', 'fixtures', f));
  // AMENDED BY NAME (D680 role 4, pane O): EDGE's lane-check rows require test/geom_fixtures.js (added at 398f130, self-contained); without it the copy of EDGE did not
  // load and this harness's control was red from 398f130 on (found by the role-4 run; edge-preview_mutation.test.js tree() already copies it)
  fs.copyFileSync(path.join(ROOT, 'test', 'geom_fixtures.js'), path.join(dir, 'test', 'geom_fixtures.js'));
  // AMENDED BY NAME (D682 role 1b, pane O): the checker-lane rows (ec5864a) require ./palette-fakedom.js (it requires nothing); without it the copy of
  // edge-preview.test.js did not load and this harness's control was red from ec5864a on (P's landing suite found it)
  fs.copyFileSync(path.join(ROOT, 'app', 'test', 'palette-fakedom.js'), path.join(dir, 'app', 'test', 'palette-fakedom.js'));
  return dir;
}
function runOnce(dir, file, pattern) {
  const tap = path.join(dir, '.inner-run.tap');
  const r = spawnSync(process.execPath, ['--max-old-space-size=4096', '--test', ...IR.reporterArgs(tap), `--test-name-pattern=^${escapeRe(pattern)}`, path.join(dir, file)],
    { env: Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')), encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26, windowsHide: true });
  if (r.error) throw r.error;
  return { out: (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), crashed: IR.crashesIn(tap) };
}
function verdictOf(out, name) {
  let v = null;
  for (const l of out.split('\n')) if (/^[✔✖] /.test(l) && l.slice(2).startsWith(name)) { if (l[0] === '✖') return 'fail'; v = 'pass'; }
  return v;
}

test('control: on the unmutated copy every row the mutants name passes', () => {
  const dir = copyTree();
  try {
    for (const [file, row] of [...new Map(MUTATIONS.map((m) => [`${m.test}|${m.caughtBy}`, [m.test, m.caughtBy]])).values()]) {
      const { out, crashed } = runOnce(dir, file, row);
      if (crashed.length) throw new Error(IR.notTested(crashed));
      assert.equal(verdictOf(out, row), 'pass', `the unmutated copy: "${row}" (${file}) did not pass\n${out.slice(-1200)}`);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
for (const m of MUTATIONS) {
  test(`mutation ${m.id}: applied, and caught by "${m.caughtBy}…"`, () => {
    const dir = copyTree();
    try {
      const p = path.join(dir, m.file), raw = fs.readFileSync(p, 'utf8'), eol = raw.includes('\r\n') ? '\r\n' : '\n';
      const from = m.from.replace(/\n/g, eol), n = raw.split(from).length - 1;
      assert.equal(n, 1, `NOT APPLIED: the patch text occurs ${n} times in ${m.file}`);
      fs.writeFileSync(p, raw.replace(from, () => m.to.replace(/\n/g, eol)));
      const { out, crashed } = runOnce(dir, m.test, m.caughtBy), v = verdictOf(out, m.caughtBy);
      if (v === null && crashed.length) throw new Error(IR.notTested(crashed));
      assert.equal(v, 'fail', `NOT CAUGHT: "${m.caughtBy}" ${v === null ? 'never reported' : 'passed'} on the mutant\n${out.slice(-1200)}`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
