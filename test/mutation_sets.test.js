// mutation_sets.test.js: node --test test/mutation_sets.test.js
// scripts/mutation-sets.cjs: which mutation harnesses a change reaches, read from each harness's own mutant list, and the npm scripts
// that run them. A harness is reached by a change to the harness itself, to a file one of its mutants is planted in, or to a file it
// names (its inner tests, their helpers and fixtures). A change that only reaches a harness through what its tests load (their
// require closure) reaches none. A harness the reader cannot read is always selected. npm test runs every test file except the
// harnesses. Rows 1-4 read the real tree; rows 5-8 build small trees in a temp folder.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const MS = require('../scripts/mutation-sets.cjs');
const { MUTATION } = require('../scripts/test-fast.cjs');

const ROOT = path.join(__dirname, '..');
const names = (sel) => sel.map((s) => s.harness).sort();

// the static require closure of one file: every relative require, followed (what a test loads without naming it)
function closure(root, rel) {
  const seen = new Set(), todo = [rel];
  while (todo.length) {
    const f = todo.pop(); if (seen.has(f)) continue; seen.add(f);
    const src = fs.readFileSync(path.join(root, f), 'utf8');
    for (const m of src.matchAll(/require\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g)) {
      let r = path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]));
      if (!r.endsWith('.js') && !r.endsWith('.cjs') && !r.endsWith('.json')) r += '.js';
      if (fs.existsSync(path.join(root, r)) && fs.statSync(path.join(root, r)).isFile()) todo.push(r);
    }
  }
  return seen;
}

test('row 1: a change to the file a mutant is planted in selects its harness, and not every harness', () => {
  const sel = MS.select(['src/export/apron.js'], { root: ROOT });
  assert.ok(names(sel).includes('test/apron_mutation.test.js'), `apron.js selected ${JSON.stringify(names(sel))}`);
  const why = sel.find((s) => s.harness === 'test/apron_mutation.test.js').why;
  assert.deepStrictEqual(why, [{ file: 'src/export/apron.js', as: 'planted' }]);
  const all = MS.harnesses(ROOT);
  assert.ok(sel.length < all.length, `a planted file selects ${sel.length} of ${all.length} harnesses`);
  const p = MS.select(['app/core/panel.js'], { root: ROOT });
  assert.ok(names(p).includes('app/test/core-xsec-mutation.test.js'), `panel.js selected ${JSON.stringify(names(p))}`);
});

test('row 2: a change to a test file a harness runs selects that harness', () => {
  const sel = MS.select(['test/export_apron.test.js'], { root: ROOT });
  assert.ok(names(sel).includes('test/apron_mutation.test.js'), `export_apron.test.js selected ${JSON.stringify(names(sel))}`);
  assert.deepStrictEqual(sel.find((s) => s.harness === 'test/apron_mutation.test.js').why, [{ file: 'test/export_apron.test.js', as: 'named' }]);
  const x = MS.select(['app/test/core-xsec.test.js'], { root: ROOT });
  assert.ok(names(x).includes('app/test/core-xsec-mutation.test.js'), `core-xsec.test.js selected ${JSON.stringify(names(x))}`);
  const h = MS.select(['test/apron_mutation.test.js'], { root: ROOT });
  assert.deepStrictEqual(h.find((s) => s.harness === 'test/apron_mutation.test.js').why, [{ file: 'test/apron_mutation.test.js', as: 'harness' }]);
});

test('row 3: a change to a file the tests only load (the require closure) selects no harness', () => {
  // src/export/trackfiles.js (the track's files, the outline picture among them) is loaded by the apron's export test, and no harness
  // plants in it or names it
  const F = 'src/export/trackfiles.js';
  assert.ok(closure(ROOT, 'test/export_apron.test.js').has(F), `${F} is in export_apron.test.js's require closure`);
  const sel = MS.select([F], { root: ROOT });
  assert.deepStrictEqual(names(sel), [], `${F} selected ${JSON.stringify(names(sel))}`);
  assert.deepStrictEqual(names(MS.select([], { root: ROOT })), [], 'no change selects nothing while every harness reads');
});

test('row 4: every harness in the tree is read, and each has a planted file and a test it runs', () => {
  const all = MS.harnesses(ROOT);
  assert.strictEqual(all.length, all.filter((f) => MUTATION.test(f)).length);
  assert.ok(all.length >= 43, `${all.length} harnesses`);
  const unread = [];
  for (const h of all) {
    const r = MS.readHarness(ROOT, h);
    if (!r.ok) { unread.push(`${h}: ${r.reason}`); continue; }
    assert.ok(r.planted.length > 0, `${h}: no planted file`);
    assert.ok([...r.planted, ...r.named].some((f) => f.endsWith('.test.js') && f !== h), `${h}: no test file it runs`);
  }
  assert.deepStrictEqual(unread, []);
});

// a small tree: src/a.js (requires src/c.js), src/b.js, test/a.test.js (requires src/a.js), and harnesses written per row
function tree(harnesses) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-sets-'));
  const w = (rel, s) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), s); };
  w('src/a.js', "'use strict';\nconst c = require('./c.js');\nmodule.exports = () => 1 + c;\n");
  w('src/b.js', "'use strict';\nmodule.exports = 2;\n");
  w('src/c.js', "'use strict';\nmodule.exports = 3;\n");
  w('test/a.test.js', "'use strict';\nconst test = require('node:test');\nconst a = require('../src/a.js');\ntest('a', () => {});\n");
  for (const [rel, s] of Object.entries(harnesses)) w(rel, s);
  return dir;
}
const GOOD = "'use strict';\nconst test = require('node:test');\nconst path = require('path');\nconst MUTATIONS = [\n  { id: 'M1', file: 'src/a.js', from: '1 + c', to: '1 - c' },\n];\n" +
  "const TEST = 'a.test.js';\ntest('mutants', () => { throw new Error('never run by the reader'); });\n";

test('row 5: in a small tree, the planted file and the named test select the harness; the closure and an unrelated file do not', (t) => {
  const dir = tree({ 'test/good_mutation.test.js': GOOD }); t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const r = MS.readHarness(dir, 'test/good_mutation.test.js');
  assert.deepStrictEqual([r.ok, r.mutants, r.planted, r.named], [true, 1, ['src/a.js'], ['test/a.test.js']]);
  assert.deepStrictEqual(r.byMutant, [{ id: 'M1', text: '1 + c', files: ['src/a.js'] }]);
  assert.deepStrictEqual(names(MS.select(['src/a.js'], { root: dir })), ['test/good_mutation.test.js']);
  assert.deepStrictEqual(names(MS.select(['test/a.test.js'], { root: dir })), ['test/good_mutation.test.js']);
  assert.deepStrictEqual(names(MS.select(['src/c.js'], { root: dir })), [], 'src/c.js is in the closure only');
  assert.deepStrictEqual(names(MS.select(['src/b.js'], { root: dir })), []);
});

test('row 6: a harness the reader cannot read is selected by every change, with the reason', (t) => {
  const dir = tree({
    'test/good_mutation.test.js': GOOD,
    'test/nolist_mutation.test.js': "'use strict';\nconst test = require('node:test');\ntest('x', () => {});\n",
    'test/moved_mutation.test.js': GOOD.replace("from: '1 + c'", "from: '1 + d'"),
    'test/throws_mutation.test.js': "'use strict';\nthrow new Error('broken at load');\n",
  });
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const unread = ['test/moved_mutation.test.js', 'test/nolist_mutation.test.js', 'test/throws_mutation.test.js'];
  for (const change of [['src/b.js'], ['src/c.js'], []]) assert.deepStrictEqual(names(MS.select(change, { root: dir })), unread, JSON.stringify(change));
  assert.deepStrictEqual(names(MS.select(['src/a.js'], { root: dir })), ['test/good_mutation.test.js', ...unread]);
  for (const h of unread) {
    const r = MS.readHarness(dir, h);
    assert.strictEqual(r.ok, false, h); assert.match(r.reason, /\S/, h);
    assert.deepStrictEqual(MS.select(['src/b.js'], { root: dir }).find((s) => s.harness === h).why, [{ file: null, as: 'unread', reason: r.reason }]);
  }
  assert.match(MS.readHarness(dir, 'test/moved_mutation.test.js').reason, /M1/);
});

test('row 7: npm test runs every test file except the mutation harnesses', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const pats = [...pkg.scripts.test.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(pats.length > 0, pkg.scripts.test);
  const ran = new Set(pats.flatMap((p) => fs.globSync(p, { cwd: ROOT })).map((f) => f.split(path.sep).join('/')));
  const all = ['test', 'app/test'].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith('.test.js')).map((f) => `${d}/${f}`));
  assert.deepStrictEqual([...ran].sort(), all.filter((f) => !MUTATION.test(f)).sort());
  assert.ok(ran.has('test/mutation_sets.test.js'));
});

test('row 8: the npm scripts run named harnesses, every harness, or the ones a change reaches', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.strictEqual(pkg.scripts['test:mutation'], 'node scripts/mutation-sets.cjs run');
  assert.strictEqual(pkg.scripts['test:mutation:all'], 'node scripts/mutation-sets.cjs run --all');
  assert.strictEqual(pkg.scripts['test:mutation:changed'], 'node scripts/mutation-sets.cjs select --run');
  assert.deepStrictEqual(MS.resolveNames(ROOT, ['apron', 'app/test/core-xsec-mutation.test.js', 'core-mutation']), ['test/apron_mutation.test.js', 'app/test/core-xsec-mutation.test.js', 'app/test/core-mutation.test.js']);
  assert.throws(() => MS.resolveNames(ROOT, ['no-such-set']), /no-such-set/);
  assert.deepStrictEqual(MS.runArgs(['--test-reporter=tap', 'apron'], ROOT), { files: ['test/apron_mutation.test.js'], node: ['--test-reporter=tap'] });
  assert.deepStrictEqual(MS.runArgs(['--all'], ROOT).files, MS.harnesses(ROOT));
  assert.throws(() => MS.runArgs([], ROOT), /names no harness/);
});
