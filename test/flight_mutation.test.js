// flight_mutation.test.js: node --test test/flight_mutation.test.js   (a few seconds a mutant)
// The flight model (src/validate/flight.js): each mutant changes it in ONE way, by an exact string replacement in a temporary
// copy of src/, and test/flight.test.js runs against the copy. "Applied" means the replaced string occurs EXACTLY once;
// "caught" means at least one of those tests FAILED on the mutant. The CONTROL runs the file on an unmutated copy, so a copy
// that is missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const FILE = 'flight.test.js', FL = 'src/validate/flight.js';

const MUTANTS = [
  { id: 'F1 the normal force ignores the attitude', edits: [[FL, 'const Fn = s2 * (C.k0 + C.k1 * alpha), Ft', 'const Fn = s2 * C.k0, Ft']] },
  { id: 'F2 the fall in g ignores the speed', edits: [[FL, 'return 1 + (v / C.vrefMps) ** 2 * (C.k0 + C.k1 * alpha);', 'return 1 + (C.k0 + C.k1 * alpha);']] },
  { id: 'F3 the normal force pushes straight down, not along the body', edits: [[FL, 'ax: G * (Fn * Math.sin(th) + Ft * Math.cos(th)), ay: G * (-Fn * Math.cos(th) + Ft * Math.sin(th)) - G', 'ax: G * (Ft * Math.cos(th)), ay: G * (-Fn + Ft * Math.sin(th)) - G']] },
  { id: 'F4 no gravity', edits: [[FL, 'ay: G * (-Fn * Math.cos(th) + Ft * Math.sin(th)) - G };', 'ay: G * (-Fn * Math.cos(th) + Ft * Math.sin(th)) };']] },
  { id: 'F5 the body sits above the path (attitude sign)', edits: [[FL, 'th = Math.atan2(vy, vx) - alpha * rad;', 'th = Math.atan2(vy, vx) + alpha * rad;']] },
  { id: 'F6 the thrust is ignored', edits: [[FL, 'Ft = C.thrustG * gas + C.forwardG * s2;', 'Ft = C.forwardG * s2;']] },
  { id: 'F7 the jets answer the pedal at once', edits: [[FL, 'gas: t - C.lagS >= 0 ? gasAt(t - C.lagS) : 0 }', 'gas: gasAt(t) }']] },
  { id: 'F8 the forward residual pulls back', edits: [[FL, 'Ft = C.thrustG * gas + C.forwardG * s2;', 'Ft = C.thrustG * gas - C.forwardG * s2;']] },
  { id: 'F9 the kick is ignored', edits: [[FL, 'vy: v * Math.sin(thetaRad) + kick', 'vy: v * Math.sin(thetaRad)']] },
  { id: 'F10 the lip speed is all horizontal', edits: [[FL, 'return { vh: v * Math.cos(thetaRad),', 'return { vh: v,']] },
  { id: 'F11 a flight under the landing lip counts as clear', edits: [[FL, 'clear = yD >= landingRoad[0].y;', 'clear = true;']] },
  { id: 'F12 a flight past the road\'s end is taken as landing at its end', edits: [[FL, 'if (ry === null) return { clear, touchdown: null, top };', 'if (ry === null) return { clear, top, touchdown: { t, x: n.x, vh: n.vx, vy: n.vy, bodyDeg: 0 } };']] },
  { id: 'F13 the robust window is the reachable one', edits: [[FL, 'if (min < max) robust = { min, max };', 'robust = reachable;']] },
  { id: 'F14 the window runs past the car\'s top speed', edits: [[FL, 'vHi = MACH6.vmaxKmh / 3.6,', 'vHi = 400,']] },
  { id: 'F15 the yaw waits for the brake\'s distance', edits: [[FL, 'yaw: turnAfterTouchdownM <= YAW_WITHIN_M ? turnDir : null', 'yaw: turnAfterTouchdownM <= BRAKE_WITHIN_M ? turnDir : null']] },
  { id: 'F16 the brake starts only inside 100 m, not at it', edits: [[FL, 'brakeInAir: turnAfterTouchdownM <= BRAKE_WITHIN_M }', 'brakeInAir: turnAfterTouchdownM < BRAKE_WITHIN_M }']] },
  { id: 'F17 a turn with no side is planned anyway', edits: [[FL, "if (turnDir !== 'left' && turnDir !== 'right') throw", "if (false) throw"]] },
  { id: 'F18 the window says nothing when it reaches past the checked speeds', edits: [[FL, 'const beyondChecked = !!reachable && (', 'const beyondChecked = false && (']] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-flight-mut-'));
  fs.cpSync(path.join(ROOT, 'src'), path.join(dir, 'src'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, FILE), path.join(dir, 'test', FILE));
  return dir;
}
function runTests(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT'));
  const tap = path.join(dir, '.inner-run.tap');
  const r = spawnSync(process.execPath, [...IR.reporterArgs(tap), '--test', path.join(dir, 'test', FILE)], { cwd: dir, env, encoding: 'utf8', timeout: 5 * 60 * 1000, windowsHide: true });
  const crashed = IR.crashesIn(tap);
  if (crashed.length) throw new Error(IR.notTested(crashed));
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), out };
}

test(`CONTROL: the whole of ${FILE} passes on an unmutated copy of src/`, () => {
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
