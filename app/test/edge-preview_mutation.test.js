// edge-preview_mutation.test.js: node --test app/test/edge-preview_mutation.test.js
// D680. Each mutant copies src/, tools/, app/ (of app/test only edge-preview.test.js) and the fixtures that file reads into a temp folder, makes ONE edit to the code the
// preview's edge is drawn by (app/preview/edgejob.js, edgelayer.js, edgerunner.js, renderer.js, preview.js; src/export/edgelay.js), and runs the row of
// app/test/edge-preview.test.js named for it: the mutant is caught when that row FAILS. "Applied" means the edited text occurs exactly once (else NOT APPLIED, a failure);
// a run that dies natively is NOT TESTED (test/inner_run.js), never a verdict. The originals are never touched.
// Only edits on the PREVIEW's side are used for row 1 (the equality row): once the export lays its edge through the same src/export/edgelay.js (the merge with A's
// branch), an edit to the shared composition moves both sides at once, and the equality row cannot and should not see it.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const IR = require('../../test/inner_run.js');
const ROOT = path.join(__dirname, '..', '..');
const FILE = 'edge-preview.test.js';
const FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'light-hull-2026-11-02.t180track', 'level-end-2026-11-09.t180track'];

const ROW1_F1 = "to 1e-6 m: a closed lap \\(F1\\)", ROW1_W = 'to 1e-6 m: the same lap with a 3.5 m apron', ROW1_PIT = 'to 1e-6 m: an open track with a pit lane';
const MUTANTS = [
  // row 1: the preview's edge is the export's
  // (a first E1, the path at step 4 instead of the export's 2, was EQUIVALENT: the mesh takes each piece's exact start frame from the path, so the edge was the same to
  // 0 m on two fixtures and three of his tracks. It tested nothing and was replaced, 2026-11-29.)
  { id: 'E1 the job builds a closed lap\'s path open', pattern: ROW1_F1, file: 'app/preview/edgejob.js', from: 'G.buildPath(segs, { step: 2, closed: r.closed,', to: 'G.buildPath(segs, { step: 2, closed: false,' },
  { id: 'E2 the preview\'s composition skips the apron\'s joint weld', pattern: ROW1_F1, file: 'src/export/edgelay.js', from: 'weldApronJoints(weldSeams(flattenForAc(', to: '((weldSeams(flattenForAc(' },
  { id: 'E3 the job ignores the pit lane', pattern: ROW1_PIT, file: 'app/preview/edgejob.js', from: '  if (doc.pitLane) {', to: '  if (false) {' },
  { id: 'E4 the job ignores the document\'s apron width', pattern: ROW1_W, file: 'app/preview/edgejob.js', from: 'edgeScene(mesh, segs, edgeOptsOf(doc), lane, road)', to: 'edgeScene(mesh, segs, {}, lane, road)' },
  { id: 'E5 the job\'s positions are off by a tenth of a millimetre', pattern: ROW1_F1, file: 'app/preview/edgejob.js', from: 'const positions = Float32Array.from(n.positions),', to: 'const positions = Float32Array.from(n.positions, (v) => v + 1e-4),' },
  // row 2: the renderer's cut
  { id: 'E6 the renderer draws the edge at any distance', pattern: 'row 2', file: 'app/preview/renderer.js', from: '      if (boxDistance(c, pose.eye) >= far) continue;\n', to: '' },
  { id: 'E7 the renderer draws no edge in the AC look', pattern: 'row 2', file: 'app/preview/renderer.js', from: 'if (acLook) drawAc(near, vp, pose, images, false); else', to: 'if (acLook) {} else' },
  // row 3: stale
  // E8 is caught by the drag case, where the road after the window moves; a bank change moves only road inside the window, and there the boxes' slack hides it
  { id: 'E8 a stale edge is hidden only within TOUCH_M of changed road, not the edge\'s reach', pattern: 'sculpt drag', file: 'app/preview/edgelayer.js', from: 'const reach = edgeReachM(edgeOptsOf(shown.doc)) + TOUCH_M;', to: 'const reach = TOUCH_M;' },
  { id: 'E9 an open track\'s old ends do not count as changed', pattern: 'grows by a piece', file: 'app/preview/edgelayer.js', from: 'if (doc !== shown.doc) for (const b of shown.base.batches)', to: 'if (false) for (const b of shown.base.batches)' },
  { id: 'E10 other edge options keep the last edge drawn', pattern: 'other edge options', file: 'app/preview/edgelayer.js', from: 'if (inputsOf(doc) !== shown.inputs) { out = []; hidden = shown.batches.length; return; }', to: '' },
  { id: 'E11 a stale chunk is hidden whole wherever a run of it touches changed road', pattern: 'banked in its middle \\(F1\\)', file: 'app/preview/edgelayer.js', from: '  if (any === nRuns) return null;', to: '  return null;' },
  { id: 'E12 a drag frame is drawn as the document\'s current edge', pattern: 'sculpt drag', file: 'app/preview/edgelayer.js', from: 'if (same && !drag) {', to: 'if (same) {' },
  { id: 'E13 a drag frame is judged again on every update', pattern: 'sculpt drag', file: 'app/preview/edgelayer.js', from: 'memo = drag ? { shown, base: drag.base, key: dragKey, out } : null;', to: 'memo = null;' },
  // row 4: the preview
  { id: 'E14 the preview draws the apron in the export\'s own material, not shaded from the road it draws', pattern: 'row 4', file: 'app/preview/preview.js', from: "m.name === 't180b_apron' ? apronMaterial(road) :", to: "m.name === 't180b_apron' ? m :" },
  { id: 'E15 the preview cuts the edge at another distance', pattern: 'row 4', file: 'app/preview/preview.js', from: 'materialOf: L ? edgeMaterialOf(L) : null, far: LOD_FAR }', to: 'materialOf: L ? edgeMaterialOf(L) : null, far: 1e9 }' },
  { id: 'E16 the preview never tells the layer the document', pattern: 'row 4', file: 'app/preview/preview.js', from: 'if (edgeLayer) edgeLayer.update(st.history && st.history.present, track, { brush: !!st.brush }); ', to: '' },
  // row 5: the runner and the failed document
  { id: 'E17 the runner takes another job\'s answer', pattern: 'warm worker', file: 'app/preview/edgerunner.js', from: 'if (settled || m.id !== id) return;', to: 'if (settled) return;' },
  { id: 'E18 cancel() keeps the busy worker', pattern: 'warm worker', file: 'app/preview/edgerunner.js', from: "job.cancel = () => fail(Object.assign(new Error('cancelled'), { cancelled: true }), true);", to: "job.cancel = () => fail(Object.assign(new Error('cancelled'), { cancelled: true }), false);" },
  // the edge options by the agreed keys (A's apronSettingsOf), and the stale reach that grows with the underside's depth
  { id: 'E20 the stale reach ignores the underside\'s depth', pattern: 'edge options', file: 'src/export/edgelay.js', from: 'return a.widthM + a.depthM;', to: 'return a.widthM + apronSettingsOf({}).depthM;' },   // RE-ANCHORED (the D680 merge, pane C): edgeReachM reads apronSettingsOf since the merge; the same fault
  { id: 'E21 the document\'s edge options drop the slope and the depth', pattern: 'edge options', file: 'src/export/edgelay.js', from: "['edgeApronM', 'edgeApronSlopeDeg', 'undersideDepthM']", to: "['edgeApronM']" },
  { id: 'E19 a failed document is asked for again', pattern: 'is not asked for again', file: 'app/preview/edgelayer.js', from: 'const has = is(shown) || is(job) || is(failed);', to: 'const has = is(shown) || is(job);' },
  // the lane's check, kept while its inputs are the same (the ruling of 2026-11-29 15:55Z): a stale key, a useless one, and the reds on the HUD
  { id: 'L1 the key leaves out the road near the lane by place (a pass over it)', pattern: 'far pass rolled', file: 'app/preview/edgejob.js', from: 'if (!inWindow) { const x = nodeBox(kids[k]); if ([0, 1, 2].some((d) => x.hi[d] < lb.lo[d] || x.lo[d] > lb.hi[d])) continue; }', to: 'if (!inWindow) continue;' },
  { id: 'L2 the key leaves out the lane\'s fields', pattern: 'offsetM 12 to 0', file: 'app/preview/edgejob.js', from: 'const out = [`lane ${JSON.stringify(pitLane)}`, ', to: 'const out = [' },
  { id: 'L3 the key compares the road\'s arrays by length only', pattern: 'far pass rolled', file: 'app/preview/edgejob.js', from: '    for (let j = 0; j < u.length; j++) if (u[j] !== v[j]) return false;\n', to: '' },
  { id: 'L4 any inputs keep the lane', pattern: 'banked at s 500', file: 'app/preview/edgejob.js', from: '  if (!x || !y || x.length !== y.length) return false;', to: '  return true;' },
  { id: 'L5 the lane is never kept', pattern: 'keeps the lane', file: 'app/preview/edgejob.js', from: 'if (cache && cache.pit && sameInputs(', to: 'if (cache && cache.pit && false && sameInputs(' },
  { id: 'L6 the job does not count the lane\'s reds', pattern: 'offsetM 12 to 0', file: 'app/preview/edgejob.js', from: 'laneState = { red: pit.red.length, kept };', to: 'laneState = { red: 0, kept };' },
  { id: 'L7 the layer drops the lane\'s reds', pattern: 'the HUD says', file: 'app/preview/edgelayer.js', from: 'laneRed: res.lane ? res.lane.red : null,', to: 'laneRed: null,' },
  // L8 and H4 RE-ANCHORED BY NAME (D682 role 1): the HUD's lane words moved into edgelayer.js laneText, which the checker panel's line shares (preview.js laneNow)
  { id: 'L8 the HUD does not say the lane\'s reds', pattern: 'the HUD says', file: 'app/preview/preview.js', from: "${lane.text ? ` · ${lane.text}` : ''}", to: '' },
  // D680 ROLE 4 (the librarian's ruling on B's role-3 read). E4, E12, E16, E19 and L8 above were RE-ANCHORED BY NAME with it: the same edits, on the lines as they now read
  // (edgeScene takes the dressed road; the layer holds the set beside the document and the brush; the HUD's words for an open track). The edge laid with the page's set:
  { id: 'T1 the job lays the edge on the undressed road', pattern: ROW1_F1, file: 'app/preview/edgejob.js', from: 'const road = textures ? withTextureSet(mesh.scene, mesh, segs, unpackSet(textures)) : mesh.scene;', to: 'const road = mesh.scene;' },
  { id: 'T2 the runner sends no set', pattern: 'sends the page', file: 'app/preview/edgerunner.js', from: 'mine.postMessage({ id, doc, textures: packTextures(set, doc) });', to: 'mine.postMessage({ id, doc, textures: null });' },
  { id: 'T3 the pack carries no piece\'s slots', pattern: ROW1_F1, file: 'app/preview/edgerunner.js', from: 'packSet(set, (doc && doc.pieces) || [])', to: 'packSet(set, [])' },
  { id: 'T4 the layer asks for every edge without the set', pattern: 'another set for the same document', file: 'app/preview/edgelayer.js', from: 'try { handle = run(doc, set); }', to: 'try { handle = run(doc, null); }' },
  { id: 'T5 the layer holds an edge by its document alone', pattern: 'another set for the same document', file: 'app/preview/edgelayer.js', from: 'is = (x) => !!x && x.doc === doc && x.dress === dress;', to: 'is = (x) => !!x && x.doc === doc;' },
  // T6 RE-ANCHORED BY NAME (D680, the chair 11:15Z): setTextures now ends the first-set wait (endWait) before it asks again; the mutant still drops the ask
  { id: 'T6 a new set asks for nothing until the next edit', pattern: 'another set for the same document', file: 'app/preview/edgelayer.js', from: 'setTextures(set) { textures = set || null; endWait(); if (last) update(last.doc, last.track, { brush: last.brush }); },', to: 'setTextures(set) { textures = set || null; endWait(); },' },
  { id: 'T7 the preview never gives the layer the set', pattern: 'lays its edge with the texture set', file: 'app/preview/preview.js', from: 'if (edgeLayer) edgeLayer.setTextures(set); ', to: '' },
  { id: 'T8 an edge laid with another set is drawn as current', pattern: 'another set for the same document', file: 'app/preview/edgelayer.js', from: 'const same = doc === shown.doc && dressOf(textures, doc) === shown.dress;', to: 'const same = doc === shown.doc;' },
  // the HUD's lane count and the drag's open lap
  { id: 'H1 the drag\'s open lap is asked for', pattern: 'B\'s replay', file: 'app/preview/edgelayer.js', from: 'if (!has && !brush) {', to: 'if (!has) {' },
  { id: 'H2 a stale edge\'s lane count is shown', pattern: 'while the edge is stale', file: 'app/preview/edgelayer.js', from: "laneRed: shown && state === 'current' ? shown.laneRed : null", to: 'laneRed: shown ? shown.laneRed : null' },
  { id: 'H3 the preview does not say the brush is open', pattern: 'brush drag is open', file: 'app/preview/preview.js', from: '{ brush: !!st.brush }', to: '{ brush: false }' },
  { id: 'H4 an open track\'s line says the export would refuse', pattern: 'the HUD says', file: 'app/preview/edgelayer.js', from: "closed ? 'the export would refuse' : 'a Test export would list as warnings'", to: "'the export would refuse'" },
  // L9, registered as run-to-see (hand-back §1.3), was NOT CAUGHT by the first rows and found a stale lane: a piece renamed to the lane's word moves the lane with nothing
  // else changed (src/geom/pitlane.js anchorS); the row 'renamed to the lane' was written for it. L10 (the window's cells by s left out) and L11 (a 4 m window) were
  // NOT CAUGHT and are EQUIVALENT by reading: the window's cells are built from its samples and segments, which the key compares, and the lane's reds are kept to 2 m
  // of it with the ray reaching 1 m (src/export/pitlane.js spanGaps, src/validate/raygap.js), so road read 4-10 m out cannot change a kept result; the soundness row
  // stayed exact under both. They were run once (2026-11-29) and removed, as E1 was.
  { id: 'L9 the key leaves out the piece ids, their lengths and the first s', pattern: 'renamed to the lane', file: 'app/preview/edgejob.js', from: '`starts ${JSON.stringify([p.samples[0].s, segs.map((g) => [g.id, g.length])])}`', to: '`starts`' },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-edge-mut-'));
  for (const d of ['src', 'tools', 'app']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: (p) => !/[\\/]app[\\/]test([\\/]|$)/.test(p) });
  fs.mkdirSync(path.join(dir, 'app', 'test')); fs.copyFileSync(path.join(__dirname, FILE), path.join(dir, 'app', 'test', FILE));
  fs.mkdirSync(path.join(dir, 'test', 'fixtures'), { recursive: true }); for (const f of FIXTURES) fs.copyFileSync(path.join(ROOT, 'test', 'fixtures', f), path.join(dir, 'test', 'fixtures', f));
  fs.copyFileSync(path.join(ROOT, 'test', 'geom_fixtures.js'), path.join(dir, 'test', 'geom_fixtures.js'));   // the lane-check rows' crossing (self-contained)
  // AMENDED BY NAME (D682 role 1b, pane O): the checker-lane rows (ec5864a) require ./palette-fakedom.js (it requires nothing); without it the copy of
  // edge-preview.test.js did not load and this harness's control was red from ec5864a on (P's landing suite found it)
  fs.copyFileSync(path.join(__dirname, 'palette-fakedom.js'), path.join(dir, 'app', 'test', 'palette-fakedom.js'));
  return dir;
}
function runTests(dir, pattern) {
  const args = ['--max-old-space-size=4096', '--test', ...(pattern ? ['--test-name-pattern', pattern] : []), path.join(dir, 'app', 'test', FILE)];
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT'));
  const tap = path.join(dir, '.inner-run.tap');
  const r = spawnSync(process.execPath, [...IR.reporterArgs(tap), ...args], { cwd: dir, env, encoding: 'utf8', timeout: 20 * 60 * 1000 });
  const crashed = IR.crashesIn(tap);
  if (crashed.length) throw new Error(IR.notTested(crashed));
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), skipped: n('skipped'), out };
}
test(`CONTROL: the whole of ${FILE} passes on an unmutated copy`, () => {
  const dir = tree();
  try { const r = runTests(dir); assert.ok(r.tests >= 15 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a crashed inner run reads NOT TESTED, never a verdict (the crash stand-in, D352)', () => {
  const m0 = MUTANTS[0], dir = tree();
  try {
    const f = path.join(dir, m0.file); fs.writeFileSync(f, IR.STANDIN + fs.readFileSync(f, 'utf8'));
    const said = IR.reading(() => { const r = runTests(dir, m0.pattern); return r.fail > 0 ? `caught: ${r.fail} of ${r.tests}` : `not caught: ${r.pass} pass`; });
    assert.match(said, IR.NOT_TESTED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
for (const m of MUTANTS) {
  test(`mutant ${m.id}: applied, and caught by "${m.pattern}"`, (t) => {
    const dir = tree();
    try {
      const f = path.join(dir, m.file), src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), n = src.split(m.from).length - 1;
      assert.equal(n, 1, `NOT APPLIED: the string occurs ${n} times in ${m.file}: ${m.from.slice(0, 80)}`);
      fs.writeFileSync(f, src.replace(m.from, () => m.to));
      const r = runTests(dir, m.pattern);
      t.diagnostic(`${m.id}: ${r.fail} of ${r.tests - r.skipped} run tests failed`);
      assert.ok(r.tests - r.skipped > 0, `the pattern "${m.pattern}" ran no test`);
      assert.ok(r.fail > 0, `NOT CAUGHT: ${r.pass} pass, 0 fail with the pattern "${m.pattern}"`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
