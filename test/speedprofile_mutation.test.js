// speedprofile_mutation.test.js: node --test test/speedprofile_mutation.test.js   (under the heavy-run lock; a few minutes)
// The speed profile beside the AI line (src/export/speedprofile.js; fromwords.js writes it and names its infeasible stretches, layouts.js lays it per
// layout): each mutant changes it in ONE way, by an exact string replacement in a temporary copy of src/, tools/, app/ and scripts/ (fromwords.js reads its kn5 back with tools/kn5.cjs), and test/speedprofile.test.js runs
// against the copy. "Applied" means the replaced string occurs EXACTLY once; "caught" means at least one of those tests FAILED on the mutant. The CONTROL
// runs the file on an unmutated copy, so a copy that is missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILE = 'speedprofile.test.js', FIXTURES = ['F1-bowl-default-lap-closed.core2.json', 'F7-hill-then-jump.core2.json'];
const SP = 'src/export/speedprofile.js';

const MUTANTS = [
  { id: 'S1 the grip ignores the side force (only the push must hold)', edits: [[SP, '  return Math.min(N, car.mu * N - Math.abs(F));', '  return N;']] },
  { id: 'S2 the downforce is not counted in the hold', edits: [[SP, 'N = st.kn * v * v + d * v + G * st.Uy, F = st.kl * v * v + G * st.Ly;\n  return Math.min', 'N = st.kn * v * v + G * st.Uy, F = st.kl * v * v + G * st.Ly;\n  return Math.min']] },
  { id: 'S3 gravity\'s share along the road\'s left is dropped', edits: [[SP, 'F = st.kl * v * v + G * st.Ly;\n  return Math.min', 'F = st.kl * v * v;\n  return Math.min']] },
  { id: 'S4 the curvature into the road is dropped from the push', edits: [[SP, 'N = st.kn * v * v + d * v + G * st.Uy, F = st.kl * v * v + G * st.Ly;\n  return Math.min', 'N = d * v + G * st.Uy, F = st.kl * v * v + G * st.Ly;\n  return Math.min']] },
  { id: 'S5 nothing-holds is marked as holding', edits: [[SP, 'return { floor: best, ceiling: best, holds: false };', 'return { floor: best, ceiling: best, holds: true };']] },
  { id: 'S6 the floor is always 0', edits: [[SP, '  return { floor, ceiling: v, holds: true };', '  return { floor: 0, ceiling: v, holds: true };']] },
  { id: 'S7 the braking pass is gone', edits: [[SP, '    if (allow < v[i]) v[i] = allow;', '']] },
  { id: 'S8 the brakes\' cap is not applied', edits: [[SP, 'return Math.min(car.brakeMps2, grip > Math.abs(F)', 'return Math.max(car.brakeMps2, grip > Math.abs(F)']] },
  { id: 'S9 the forward pass is gone', edits: [[SP, '    if (next < v[i]) v[i] = next;', '']] },
  { id: 'S10 an open track does not start at rest', edits: [[SP, '  if (!closed) v[0] = 0;', '']] },
  { id: 'S11 the thrust factor is ignored', edits: [[SP, 'car.thrustK * accelAt(MACH6, cur)', 'accelAt(MACH6, cur)']] },
  { id: 'S12 the jump window does not replace the lip\'s hold', edits: [[SP, '    hold[j.take] = j.min !== null && j.max !== null ?', '    if (false) hold[j.take] = j.min !== null && j.max !== null ?']] },
  { id: 'S13 the window\'s top is the car\'s top speed (no bisection)', edits: [[SP, ' max = lo; }', ' }']] },
  { id: 'S14 a speed under the floor is not named', edits: [[SP, 'v[i] < hold[i].floor - EDGE_MPS ?', 'false ?']] },
  { id: 'S15 no metre is in the air', edits: [[SP, 'const inAir = (s) => flights.some(', 'const inAir = (s) => false && flights.some(']] },
  { id: 'S16 the car\'s numbers are not checked', edits: [[SP, 'if (!(Number.isFinite(car[k]) && car[k] >= 0)) throw', 'if (false) throw']] },
  { id: 'S17 the export does not name the infeasible stretches', edits: [['src/export/fromwords.js', 'for (const x of sp.infeasible) warnings.push(', 'for (const x of []) warnings.push(']] },
  { id: 'S18 the folder is written without the profile', edits: [['src/export/fromwords.js', '  if (b.profile) {', '  if (false) {']] },
  { id: 'S19 a layout folder is written without the profile', edits: [['src/export/layouts.js', '      ...(b.profile ? { [`${L}/ai/${FILE}`]: b.profile } : {}),', '']] },
  { id: 'S20 the speeds are written in m/s, not km/h', edits: [[SP, 'const k = (x) => (x * 3.6).toFixed(1)', 'const k = (x) => x.toFixed(1)']] },
  { id: 'S21 a closed lap is braked once around, not twice', edits: [[SP, 'for (let lap = 0; lap < (closed ? 2 : 1); lap++) for (let i = n - 1;', 'for (let lap = 0; lap < 1; lap++) for (let i = n - 1;']] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-profile-mut-'));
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
