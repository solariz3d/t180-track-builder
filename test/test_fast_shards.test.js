// test_fast_shards.test.js: node --test test/test_fast_shards.test.js
// scripts/test-fast.cjs --shard i/N: CI runs the fast list as N jobs, each computing the same split from the same checkout and
// keeping slice i. The split is right only if every file is in exactly one slice, every job cuts the same, and the files kept
// APART never share a slice. Rows 1-4 read the real list; rows 5-7 use small made-up lists and the command line.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path'), { spawnSync } = require('child_process');
const TF = require('../scripts/test-fast.cjs');

const ROOT = path.join(__dirname, '..');
const fast = () => TF.files().filter((f) => !TF.MUTATION.test(f) && !TF.FRAME_TIMING.has(f));

test('1. for 1 to 12 slices, the slices of the fast list hold every file exactly once', () => {
  const list = fast();
  for (let n = 1; n <= 12; n++) {
    const all = TF.shards(list, n).flat();
    assert.strictEqual(all.length, list.length, `n=${n}: ${all.length} files in the slices, ${list.length} in the list`);
    assert.deepStrictEqual([...all].sort(), [...list].sort(), `n=${n}`);
  }
});

test('2. the same list cuts the same way twice, whatever order it arrives in', () => {
  const list = fast();
  assert.deepStrictEqual(TF.shards([...list].reverse(), 6), TF.shards(list, 6));
});

test('3. the files kept apart sit in different slices for 2 to 12 slices', () => {
  const list = fast();
  for (const f of TF.APART) assert.ok(list.includes(f), `${f} is kept apart but is not in the fast list`);
  for (let n = TF.APART.size; n <= 12; n++) {
    const where = [...TF.APART].map((f) => TF.shards(list, n).findIndex((s) => s.includes(f)));
    assert.strictEqual(new Set(where).size, where.length, `n=${n}: slices ${where}`);
  }
});

test('4. every slice of six is non-empty', () => {
  for (const s of TF.shards(fast(), 6)) assert.ok(s.length > 0);
});

test('5. a file the weight table does not know lands in exactly one slice', () => {
  const list = [...fast(), 'test/zz_not_weighed.test.js'];
  const hits = TF.shards(list, 6).filter((s) => s.includes('test/zz_not_weighed.test.js'));
  assert.strictEqual(hits.length, 1);
});

test('6. --shard refuses anything but i/N with 1 <= i <= N', () => {
  for (const bad of ['0/6', '7/6', '2', 'a/b', '1/0', undefined]) {
    assert.throws(() => TF.parseShard(['--shard', ...(bad === undefined ? [] : [bad])]), /--shard takes i\/N/, String(bad));
  }
  assert.deepStrictEqual(TF.parseShard(['--list', '--shard', '2/6']), { i: 2, n: 6 });
  assert.strictEqual(TF.parseShard(['--list']), null);
});

test('7. more slices than files leaves a slice empty, and the command refuses it', () => {
  assert.ok(TF.shards(['a.test.js', 'b.test.js'], 3).some((s) => s.length === 0));
  const n = fast().length + 1;
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'test-fast.cjs'), '--list', '--shard', `${n}/${n}`], { cwd: ROOT, encoding: 'utf8' });
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /has no files; use fewer shards/);
});
