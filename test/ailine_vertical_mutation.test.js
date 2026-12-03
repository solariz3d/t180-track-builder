// ailine_vertical_mutation.test.js: node --test test/ailine_vertical_mutation.test.js   (under the heavy-run lock; a few minutes)
// A road through vertical (src/export/ailine.js clearVertical: points moved until every tangent clears CLEAR_UP, VERTICAL_TANGENT where none can; src/export/fromwords.js and layouts.js leave the file out;
// app/core/exportwords.js says so): each mutant changes it in ONE way, by an exact string replacement in a temporary copy of src/, tools/, app/ and scripts/,
// and test/ailine_vertical.test.js runs against the copy. "Applied" means the replaced string occurs EXACTLY once; "caught" means at least one of those
// tests FAILED on the mutant. The CONTROL runs the file on an unmutated copy, so a copy that is missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILE = 'ailine_vertical.test.js', FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'elysium-2026-10-22.t180track', 'F5-flat-20m-bank-30.core2.json', 'F7-hill-then-jump.core2.json'];

const MUTANTS = [
  { id: 'V1 the line is never cleared (points stay on vertical)', edits: [['src/export/ailine.js', '  clearVertical(pts, keep, (i) => onSection(secs[i], tt[i]), st, !!opts.open);', '']] },
  // AMENDED BY NAME (2026-11-21): the bar is now 1.93e-4 (TEST TRACK 100's line, 1.424e-4 at least, crashed AC under the old 1e-4); the anchors follow it, and V2b is the old bar.
  { id: 'V2 the bar is 1e-6 (the value that crashed AC), not 1.93e-4', edits: [['src/export/ailine.js', 'const CLEAR_UP = 1.93e-4;', 'const CLEAR_UP = 1e-6;']] },
  { id: 'V2b the bar is the old 1e-4 (TEST TRACK 100 cleared it and still crashed AC)', edits: [['src/export/ailine.js', 'const CLEAR_UP = 1.93e-4;', 'const CLEAR_UP = 1e-4;']] },
  { id: 'V3 the bar is 1e-2 (it moves points of a line AC loads)', edits: [['src/export/ailine.js', 'const CLEAR_UP = 1.93e-4;', 'const CLEAR_UP = 1e-2;']] },
  { id: 'V4 only the tangent to the next point is read (not across both neighbours)', edits: [['src/export/ailine.js', '[[k - 1, k], [k, k + 1], [k - 1, k + 1], [k - 2, k], [k, k + 2]]', '[[k - 1, k], [k, k + 1]]']] },
  { id: 'V10 a stretch that stays vertical is not refused (the line is written on it)', edits: [['src/export/ailine.js', 'if (h(a, b) < CLEAR_UP) throw', 'if (false) throw']] },
  { id: 'V5 the export does not catch the refusal (it fails instead of finishing)', edits: [['src/export/fromwords.js', "catch (e) { if (e.code !== 'VERTICAL_TANGENT') throw e; warnings.push(`${NO_AI_LINE} (${e.message})`); }", 'catch (e) { throw e; }']] },
  { id: 'V6 the export finishes without saying why', edits: [['src/export/fromwords.js', 'warnings.push(`${NO_AI_LINE} (${e.message})`);', '']] },
  { id: 'V7 the folder writes an AI line it does not have', edits: [['src/export/fromwords.js', "  if (b.ai) {   // none when the road goes vertical (buildFromSegments)", '  if (true) {']] },
  { id: 'V8 the layout folder lists an AI line it does not have', edits: [['src/export/layouts.js', "...(b.ai ? { [`${L}/ai/fast_lane.ai`]: b.ai } : {}),", '[`${L}/ai/fast_lane.ai`]: b.ai,']] },
  { id: 'V9 the banner shows the builders\' note, not the words', edits: [['app/core/exportwords.js', "if (/^no-ai-line:/.test(s)) return 'this track goes vertical, so it has no AI line; it drives and times normally';", '']] },
  // L283 (2026-12-02): the ends of an open line sit END_IN_M into the road (src/export/ailine.js endsIn); fixtures F5 and F7 are copied for its rows
  { id: 'V11 END_IN_M is 0 (an open line\'s ends sit on the road\'s first and last rows, where AC crashed)', edits: [['src/export/ailine.js', 'const END_IN_M = 1.5;', 'const END_IN_M = 0;']] },
  { id: 'V12 END_IN_M is 0.6 (the bare reach of the look: no doubt at the edge, no margin)', edits: [['src/export/ailine.js', 'const END_IN_M = 1.5;', 'const END_IN_M = 0.6;']] },
  { id: 'V13 the ends are not moved at all (the open line is laid as before)', edits: [['src/export/ailine.js', '  if (opts.open) keep = endsIn(keep, st);', '']] },
  { id: 'V14 a closed line\'s ends are moved too', edits: [['src/export/ailine.js', '  if (opts.open) keep = endsIn(keep, st);', '  keep = endsIn(keep, st);']] },
  { id: 'V15 the line starts one station short of END_IN_M', edits: [['src/export/ailine.js', 'const first = st.findIndex((x) => x.s - s0 >= END_IN_M);', 'const first = Math.max(0, st.findIndex((x) => x.s - s0 >= END_IN_M) - 1);']] },
  { id: 'V16 the last point is not pulled back from the road\'s end', edits: [['src/export/ailine.js', 'if (keep[keep.length - 1] > last) out.push(last); else if', 'if (false) out.push(last); else if']] },
  { id: 'V17 a road too short for both ends is not refused', edits: [['src/export/ailine.js', 'if (first < 0 || last <= first) throw', 'if (false) throw']] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-vertical-mut-'));
  for (const d of ['src', 'tools', 'app', 'scripts']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: (p) => !/[\\/]app[\\/]test([\\/]|$)/.test(p) });
  fs.mkdirSync(path.join(dir, 'test', 'fixtures'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, FILE), path.join(dir, 'test', FILE));
  for (const f of FIXTURES) fs.copyFileSync(path.join(__dirname, 'fixtures', f), path.join(dir, 'test', 'fixtures', f));
  return dir;
}
function runTests(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT'));
  const tap = path.join(dir, '.inner-run.tap');
  const r = spawnSync(process.execPath, [...IR.reporterArgs(tap), '--test', path.join(dir, 'test', FILE)], { cwd: dir, env, encoding: 'utf8', timeout: 10 * 60 * 1000 });
  const crashed = IR.crashesIn(tap);
  if (crashed.length) throw new Error(IR.notTested(crashed));
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), out };
}

test(`CONTROL: the whole of ${FILE} passes on an unmutated copy of src/, tools/, app/ and scripts/`, () => {
  const dir = tree();
  try { const r = runTests(dir); assert.ok(r.tests >= 8 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
for (const m of MUTANTS) {
  test(`mutant ${m.id}: applied, and caught by ${FILE}`, (t) => {
    const dir = tree();
    try {
      for (const [file, from, to] of m.edits) {
        const f = path.join(dir, file), src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), n = src.split(from).length - 1;
        assert.equal(n, 1, `NOT APPLIED: the string occurs ${n} times in ${file}: ${from.slice(0, 80)}`);
        fs.writeFileSync(f, src.replace(from, () => to));
      }
      const r = runTests(dir);
      t.diagnostic(`${m.id}: ${r.fail} of ${r.tests} tests failed`);
      assert.ok(r.tests > 0, 'no test ran');
      assert.ok(r.fail > 0, `NOT CAUGHT: ${r.pass} pass, 0 fail`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
module.exports = { MUTANTS };
