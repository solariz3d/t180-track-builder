// racingline_mutation.test.js: node --test test/racingline_mutation.test.js   (under the heavy-run lock; a few minutes)
// The racing line beside the AI line (src/export/racingline.js; the speed profile read on it over its own step lengths, speedprofile.js; fromwords.js
// writes it, layouts.js lays it per layout): each mutant changes it in ONE way, by an exact string replacement in a temporary copy of src/, tools/,
// app/ and scripts/ (fromwords.js reads its kn5 back with tools/kn5.cjs), and test/racingline.test.js runs against the copy. "Applied" means the
// replaced string occurs EXACTLY once; "caught" means at least one of those tests FAILED on the mutant. The CONTROL runs the file on an unmutated
// copy, so a copy that is missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILE = 'racingline.test.js', FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'F2-halfpipe-default-lap-closed.core2.json', 'F5-flat-20m-bank-30.core2.json', 'F7-hill-then-jump.core2.json'];
const RL = 'src/export/racingline.js', SP = 'src/export/speedprofile.js';

const MUTANTS = [
  { id: 'R1 the cost reads the curvature along the normal, not in the surface\'s plane', edits: [[RL, 'Lh = unit(cross(ni, unit(sub(pc, pa))));', 'Lh = ni;']] },
  { id: 'R2 the step leaves the edges', edits: [[RL, '(free[i] ? Math.min(stations[i].hi, Math.max(stations[i].lo, v + delta[i])) : v)', '(free[i] ? v + delta[i] : v)']] },
  { id: 'R3 the second difference ignores the step lengths (a ring is pulled in)', edits: [[RL, '    const ca = 2 / (h0 * (h0 + h1)), cc = 2 / (h1 * (h0 + h1)), cb = -(ca + cc), Lh', '    const ca = 0.5, cc = 0.5, cb = -(ca + cc), Lh']] },
  { id: 'R4 the damping takes any step, better or worse', edits: [[RL, '      if (nJ < J) { damp', '      if (true) { damp']] },
  { id: 'R5 one Gauss-Newton step only', edits: [[RL, '    if (moved < STOP_M) break;', '    break;']] },
  { id: 'R6 a closed lap is solved as open', edits: [[RL, 'j >= 0 && j < n ? j : closed ? (j + n) % n : -1;', 'j >= 0 && j < n ? j : -1;']] },
  { id: 'R7 the margin is not kept', edits: [[RL, 'lo = P.u[0] + marginM, hi = P.u[P.u.length - 1] - marginM;', 'lo = P.u[0], hi = P.u[P.u.length - 1];']] },
  { id: 'R8 no station is pinned at a jump', edits: [[RL, "(g.kind === 'gap' ? [segS0[k] - PIN_JUMP_M", "(false ? [segS0[k] - PIN_JUMP_M"]] },
  { id: 'R9 the profile is read over the centreline\'s step lengths', edits: [[RL, '{ car: opts.car, stepM: step }', '{ car: opts.car }']] },
  { id: 'R10 the speed profile ignores the steps it is given', edits: [[SP, 'const step = opts.stepM ? (i) => opts.stepM[i] : (i, k) => ds(i, k);', 'const step = (i, k) => ds(i, k);']] },
  { id: 'R11 the line\'s samples are the centreline\'s (only the offset column moves)', edits: [[RL, '    if (stations[i].pin || !stations[i].at) return sm;', '    return sm;']] },
  { id: 'R12 the offset column is the station\'s, not the metre\'s', edits: [[RL, 'return { ...r, u: u[i] + (u[k] - u[i]) * t };', 'return { ...r, u: u[i] };']] },
  { id: 'R13 the folder is written without the racing line', edits: [['src/export/fromwords.js', '  if (b.racingLineCsv) {', '  if (false) {']] },
  { id: 'R14 the margin is not checked', edits: [[RL, 'if (!(Number.isFinite(marginM) && marginM >= 0)) throw', 'if (false) throw']] },
  { id: 'R15 the offset is written in centimetres', edits: [[RL, '${r.holds ? 1 : 0},${m(r.u)}', '${r.holds ? 1 : 0},${m(r.u * 100)}']] },
  { id: 'R16 after a landing the pin runs only PIN_JUMP_M, not through the landing road the window reads', edits: [[RL, 'const PIN_AFTER_M = LANDING_SEARCH_M + PIN_JUMP_M;', 'const PIN_AFTER_M = PIN_JUMP_M;']] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-racing-mut-'));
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
  try { const r = runTests(dir); assert.ok(r.tests >= 10 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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
