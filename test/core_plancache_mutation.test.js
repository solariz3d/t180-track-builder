// core_plancache_mutation.test.js: node --test test/core_plancache_mutation.test.js   (under the heavy-run lock; a few minutes)
// The bank plan, once per document (src/core/adapter.js bankPlan's memo, D679): each mutant changes that code in ONE way (one exact string replacement, in a
// temporary copy of src/, tools/ and app/), and test/core_plancache.test.js runs against the copy. The wrong keys come first: a memo that answers one document
// with another's plan must turn the exactness rows red. "Applied" means the replaced string occurs EXACTLY once; "caught" means at least one test FAILED on the
// mutant. The CONTROL runs the whole file on an unmutated copy, so a copy missing a file cannot make every mutant look caught.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), os = require('os'), path = require('path');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const AD = 'core/adapter.js';

const MUTANTS = [
  { id: 'P1 the memo is keyed by the first piece', pattern: 'X1b', edits: [[AD, 'hit = keep ? PLAN_MEMO.get(doc) : undefined;', 'hit = keep ? PLAN_MEMO.get(doc.pieces[0]) : undefined;'], [AD, 'if (keep) { PLAN_MEMO.set(doc, plan);', 'if (keep) { PLAN_MEMO.set(doc.pieces[0], plan);']] },
  { id: 'P2 the memo is keyed by the document\'s name', pattern: 'X1b', edits: [[AD, 'hit = keep ? PLAN_MEMO.get(doc) : undefined;', 'hit = keep ? PLAN_MEMO.get(doc.name) : undefined;'], [AD, 'if (keep) { PLAN_MEMO.set(doc, plan);', 'if (keep) { PLAN_MEMO.set(doc.name, plan);']] },
  { id: 'P3 a document that is not frozen is kept too', pattern: 'X4|X7', edits: [[AD, 'const keep = frozenDown(doc), hit', 'const keep = true, hit']] },
  { id: 'P4 frozen at the top is taken for frozen all the way down', pattern: 'X7', edits: [[AD, 'if (!Object.isFrozen(o)) return false; for (const k of Object.keys(o)) if (!frozenDown(o[k])) return false; DOWN.add(o); return true; };', 'return Object.isFrozen(o); };']] },
  { id: 'P5 the plan is handed out unfrozen', pattern: 'X6', edits: [[AD, 'const plan = Object.freeze(planOf(doc).map((e) => Object.freeze(e)));', 'const plan = planOf(doc);']] },
  { id: 'P6 the memo never forgets a document', pattern: 'X8', edits: [[AD, ' if (PLAN_MEMO.size > PLAN_MAX) PLAN_MEMO.delete(PLAN_MEMO.keys().next().value);', '']] },
  { id: 'P7 a hit is not moved last, so a drag\'s base is forgotten as the oldest', pattern: 'X8b', edits: [[AD, 'if (hit) { PLAN_MEMO.delete(doc); PLAN_MEMO.set(doc, hit); return hit; }', 'if (hit) return hit;']] },
  { id: 'P8 the bank samples of a channel that can be written in place are kept', pattern: 'X4', edits: [[AD, 'keep = Object.isFrozen(c) && Object.isFrozen(P.knots)', 'keep = true']] },
];

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180-plancache-mut-'));
  for (const d of ['src', 'tools', 'app']) fs.cpSync(path.join(ROOT, d), path.join(dir, d), { recursive: true, filter: (p) => !/[\\/]app[\\/]test([\\/]|$)/.test(p) });
  fs.mkdirSync(path.join(dir, 'test'), { recursive: true });
  for (const f of ['core_plancache.test.js', 'even_fixtures.js']) fs.copyFileSync(path.join(__dirname, f), path.join(dir, 'test', f));
  return dir;
}
function runTests(dir, pattern) {
  const args = ['--max-old-space-size=4096', '--test', ...(pattern ? ['--test-name-pattern', pattern] : []), path.join(dir, 'test', 'core_plancache.test.js')];
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT'));
  const tap = path.join(dir, '.inner-run.tap');   // a TAP copy, the only place a dead file's exit code shows
  const r = spawnSync(process.execPath, [...IR.reporterArgs(tap), ...args], { cwd: dir, env, encoding: 'utf8', timeout: 20 * 60 * 1000, windowsHide: true });
  const crashed = IR.crashesIn(tap);   // a file that died natively counts 1 failure and ran none of its tests: NOT TESTED, never caught
  if (crashed.length) throw new Error(IR.notTested(crashed));
  const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, ''), n = (k) => Number((out.match(new RegExp(`ℹ ${k} (\\d+)`)) || [])[1]);
  return { tests: n('tests'), pass: n('pass'), fail: n('fail'), skipped: n('skipped'), out };
}
test('CONTROL: the whole of core_plancache.test.js passes on an unmutated copy of src/, tools/ and app/', () => {
  const dir = tree();
  try { const r = runTests(dir); assert.ok(r.tests >= 10 && r.fail === 0, `tests ${r.tests}, fail ${r.fail}\n${r.out.slice(-1500)}`); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test('a crashed inner run reads NOT TESTED, never a verdict (the crash stand-in)', () => {
  const m0 = MUTANTS[0], dir = tree();
  try {
    const f = path.join(dir, 'src', m0.edits[0][0]);
    fs.writeFileSync(f, IR.STANDIN + fs.readFileSync(f, 'utf8'));
    const said = IR.reading(() => { const r = runTests(dir, m0.pattern); return r.fail > 0 ? `caught: ${r.fail} of ${r.tests} failed` : `NOT CAUGHT: ${r.pass} pass, 0 fail`; });
    assert.match(said, IR.NOT_TESTED);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
for (const m of MUTANTS) {
  test(`mutant ${m.id}: applied, and caught by "${m.pattern}"`, (t) => {
    const dir = tree();
    try {
      for (const [file, from, to] of m.edits) {
        const f = path.join(dir, 'src', file), src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), n = src.split(from).length - 1;
        assert.equal(n, 1, `NOT APPLIED: the string occurs ${n} times in ${file}: ${from.slice(0, 80)}`);
        fs.writeFileSync(f, src.replace(from, () => to));
      }
      const r = runTests(dir, m.pattern);
      t.diagnostic(`${m.id}: ${r.fail} of ${r.tests - r.skipped} run tests failed`);
      assert.ok(r.tests - r.skipped > 0, `the pattern "${m.pattern}" ran no test`);
      assert.ok(r.fail > 0, `NOT CAUGHT: ${r.pass} pass, 0 fail with the pattern "${m.pattern}"`);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}
module.exports = { MUTANTS };
