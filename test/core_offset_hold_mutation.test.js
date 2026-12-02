// core_offset_hold_mutation.test.js: node --test test/core_offset_hold_mutation.test.js   (under the heavy-run lock, --max-old-space-size=4096)
// THE OFFSETS HOLD AFTER A GRAB (src/core/extend.js holdO and layHold): each mutant changes the offset hold's lines in ONE way (one exact string replacement, in a
// temporary copy of src/, tools/ and app/ without its tests), and the hold's rows (app/test/core-offset-hold.test.js) run against the copy, whole. "Applied" means
// the replaced string occurs EXACTLY once; "caught" means at least one row FAILED on the mutant. The CONTROL runs the file on an unmutated copy, so a copy that is
// missing a file cannot make every mutant look caught. Built as core_width_hold_mutation.test.js is.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const EX = 'src/core/extend.js';

const MUTANTS = [
  { id: "O1 the offsets are never held: they go on at the grab's slope, as before", edits: [[EX, 'const holdO = held ? D.OFFSETS.filter((ch) => !given(targets[ch]) && from[ch].m !== 0) : [];', 'const holdO = [];']] },
  { id: "O2 a typed offset is held at the head's value instead of reached", edits: [[EX, '!given(targets[ch]) && from[ch].m !== 0', 'from[ch].m !== 0']] },
  { id: 'O3 only the sideways offset is held, the height goes on', edits: [[EX, 'const holdO = held ? D.OFFSETS.filter(', "const holdO = held ? ['l'].filter("]] },
  { id: 'O4 the turn is held too (a clothoid brought to rest like an offset)', edits: [[EX, 'const holdO = held ? D.OFFSETS.filter(', "const holdO = held ? [...D.OFFSETS, 'kh'].filter("]] },
  { id: "O5 a level head is held too (the hold's knots inserted after every head)", edits: [[EX, '!given(targets[ch]) && from[ch].m !== 0', '!given(targets[ch])']] },
  { id: 'O6 an offsets-only hold ramps over the whole piece, not the first knot span', edits: [[EX, '{ R: startRampM(length, knotM), sub }', '{ R: length, sub }']] },
  { id: 'O7 Turn by is told only of the width, not the offsets', edits: [[EX, "if (opts.widthHold === 'plan') return hold;", "if (opts.widthHold === 'plan') return holdWidth;"]] },
  { id: 'O8 layHold never lays the offsets', edits: [[EX, 'for (const o of h.offsets || [])', 'for (const o of [])']] },
  { id: 'O9 the held pair is not set again on the new first knot', edits: [[EX, 'c[0] = Number(o.from.v.toFixed(dec)) + 0; c[1] = Number((o.from.v + (o.from.m * K0) / 3).toFixed(dec)) + 0;', '']] },
  { id: "O10 the joint is not held: rampControl overwrites the head's value and slope too", edits: [[EX, 'rampControl(Q, o.ch, o.from, o.from.v, h.R, true, h.sub);', 'rampControl(Q, o.ch, o.from, o.from.v, h.R, false, h.sub);']] },
  { id: "O11 the offsets come to rest at 0, not at the head's value", edits: [[EX, 'rampControl(Q, o.ch, o.from, o.from.v,', 'rampControl(Q, o.ch, o.from, 0,']] },
];
const FILES = [['app/test', 'core-offset-hold.test.js']];
function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-offset-mut-'));
  for (const d of ['src', 'tools']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true });
  fs.cpSync(path.join(ROOT, 'app'), path.join(dir, 'app'), { recursive: true, filter: (p) => !/[\\/]app[\\/](test|node_modules)([\\/]|$)/.test(p) });
  for (const [d, f] of FILES) { fs.mkdirSync(path.join(dir, d), { recursive: true }); fs.copyFileSync(path.join(ROOT, d, f), path.join(dir, d, f)); }
  return dir;
}
function runTests(dir) {
  const args = ['--max-old-space-size=4096', '--test', ...FILES.map(([d, f]) => path.join(dir, d, f))];
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT'));
  const tap = path.join(dir, '.inner-run.tap');   // a TAP copy, the only place a dead file's exit code shows
  const r = spawnSync(process.execPath, [...IR.reporterArgs(tap), ...args], { cwd: dir, env, encoding: 'utf8', timeout: 20 * 60 * 1000 });
  const crashed = IR.crashesIn(tap);   // a file that died natively counts 1 failure and ran none of its tests: NOT TESTED, never caught
  if (crashed.length) throw new Error(IR.notTested(crashed));
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), skipped: n('skipped'), out };
}
test('CONTROL: the offset hold\'s row file passes on an unmutated copy of src/, tools/ and app/', () => {
  const dir = tree();
  try { const r = runTests(dir); assert.ok(r.tests >= 5 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
// a crashed inner run is no verdict. The stand-in puts the machine's crash (test/inner_run.js STANDIN) at the top of the first mutant's file
test('a crashed inner run reads NOT TESTED, never a verdict (the crash stand-in)', () => {
  const m0 = MUTANTS[0], dir = tree();
  try {
    const f = path.join(dir, m0.edits[0][0]);
    fs.writeFileSync(f, IR.STANDIN + fs.readFileSync(f, 'utf8'));
    const said = IR.reading(() => { const r = runTests(dir); return r.fail > 0 ? `caught: ${r.fail} of ${r.tests} failed` : `NOT CAUGHT: ${r.pass} pass, 0 fail`; });
    assert.match(said, IR.NOT_TESTED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
for (const m of MUTANTS) {
  test(`mutant ${m.id}: applied, and caught`, (t) => {
    const dir = tree();
    try {
      for (const [file, from, to] of m.edits) {
        const f = path.join(dir, file), src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), n = src.split(from).length - 1;
        assert.equal(n, 1, `NOT APPLIED: the string occurs ${n} times in ${file}: ${from.slice(0, 80)}`);
        fs.writeFileSync(f, src.replace(from, () => to));
      }
      const r = runTests(dir);
      t.diagnostic(`${m.id}: ${r.fail} of ${r.tests - r.skipped} run tests failed`);
      assert.ok(r.tests - r.skipped > 0, 'no test ran');
      assert.ok(r.fail > 0, `NOT CAUGHT: ${r.pass} pass, 0 fail`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
module.exports = { MUTANTS };
