// leasttime_mutation.test.js: node --test test/leasttime_mutation.test.js   (under the heavy-run lock; a few minutes)
// The least-time line beside the racing line (src/export/leasttime.js; its least-grip-demand start, racingline.js solveLine gripMu; the profile's own
// holds and passes, speedprofile.js holdsOf and drive; fromwords.js writes it, layouts.js lays it per layout): each mutant changes it in ONE way, by an
// exact string replacement in a temporary copy of src/, tools/, app/ and scripts/, and test/leasttime.test.js runs against the copy. "Applied" means
// the replaced string occurs EXACTLY once; "caught" means at least one of those tests FAILED on the mutant. The CONTROL runs the file on an unmutated
// copy, so a copy that is missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILE = 'leasttime.test.js', FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'F2-halfpipe-default-lap-closed.core2.json', 'F5-flat-20m-bank-30.core2.json', 'F7-hill-then-jump.core2.json'];
const LT = 'src/export/leasttime.js', RL = 'src/export/racingline.js', SP = 'src/export/speedprofile.js', FW = 'src/export/fromwords.js', LY = 'src/export/layouts.js';

const MUTANTS = [
  { id: 'L1 a line is better by its lap alone, whatever the car can no longer drive', edits: [[LT, 'const better = (a, b) => a.bad < b.bad || (a.bad === b.bad && a.lapS < b.lapS - BETTER_S);', 'const better = (a, b) => a.lapS < b.lapS - BETTER_S;']] },
  { id: 'L2 a push that is not better is kept', edits: [[LT, '} else { E.undo(k); break; }', '} else { break; }']] },
  { id: 'L3 a push rebuilds only its own stations, not the tangents and curvature beside them', edits: [[LT, 'const t1 = around(idx, 1), t2 = around(idx, 2);', 'const t1 = idx, t2 = idx;']] },
  { id: 'L4 a push does not re-read the holds', edits: [[LT, 't2.forEach(sampleAt); t2.forEach(holdOf);', 't2.forEach(sampleAt);']] },
  { id: 'L5 the lap counts stations, not metres', edits: [[LT, 'lap += step[i] / Math.max(MIN_MPS, (v[i] + v[k]) / 2);', 'lap += 1 / Math.max(MIN_MPS, (v[i] + v[k]) / 2);']] },
  { id: 'L6 the least-grip-demand start is not offered', edits: [[LT, 'const grip = RL.solveLine(stations, { closed, gripMu: car.mu });', 'const grip = racing;']] },
  { id: 'L7 the search never moves the start', edits: [[LT, 'for (const { h, d } of LEVELS) {', 'for (const { h, d } of []) {']] },
  { id: 'L8 a push leaves the edges', edits: [[LT, 'const uNew = w.map(([i, x]) => clamp(i, E.u[i] + dir * d * x));', 'const uNew = w.map(([i, x]) => E.u[i] + dir * d * x);']] },
  { id: 'L9 a push moves pinned stations', edits: [[LT, 'if (!E.free[i]) continue; let d', 'let d']] },
  { id: 'L10 the grip-demand cost subtracts a wall that pushes away', edits: [[RL, 'gripMu * Math.max(0, dot(ni, kv))', 'gripMu * dot(ni, kv)']] },
  { id: 'L11 the passes drive the steps of the path, not of the line', edits: [[LT, 'SP.drive(H.st, H.hold, H.isRoad, closed, (i) => step[i], car)', 'SP.drive(H.st, H.hold, H.isRoad, closed, (i, k) => Math.abs(S[k].s - S[i].s), car)']] },
  { id: 'L12 the file is read on the start, not on the line found', edits: [[LT, 'const line = RL.profileOn(path, segments, S, stations, Array.from(u), { car: opts.car });', 'const line = RL.profileOn(path, segments, S, stations, Array.from(best.uu), { car: opts.car });']] },
  { id: 'L13 the folder is written without the time line', edits: [[FW, "files.push(`ai/${leasttime.FILE}`);", "void 0;"]] },
  { id: 'L14 the pinned stations of a jump are ignored by the line', edits: [[RL, "(g.kind === 'gap' ? [segS0[k] - PIN_JUMP_M", "(false ? [segS0[k] - PIN_JUMP_M"]] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-time-mut-'));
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
  try { const r = runTests(dir); assert.ok(r.tests >= 9 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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
