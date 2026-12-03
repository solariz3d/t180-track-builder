#!/usr/bin/env node
// test-fast.cjs: the FAST SUBSET of the suite, the one CI runs on every push and pull request (.github/workflows/ci.yml), and
// the one to run locally before pushing:
//
//   node scripts/test-fast.cjs            (prints the files it leaves out, then runs node --test on the rest)
//   node scripts/test-fast.cjs --list     (prints the files it would run, and runs nothing)
//   node scripts/test-fast.cjs --mutation (runs ONLY the mutation harnesses: CI's weekly job)
//   node scripts/test-fast.cjs --shard 2/6 (runs only the 2nd of 6 slices of the list; with --list, prints that slice. CI runs one
//                                          slice per job. The slices are balanced by WEIGHT_S, every job computes the same split,
//                                          and every file is in exactly one slice)
//
// It is every test/*.test.js and app/test/*.test.js (--test-concurrency=4) minus three groups, each left out for a
// stated reason. Every other file runs, including the page tests in headless Chrome (they skip, with the reason, where there
// is no Chrome) and the Blender rows (they skip where Blender is absent):
//   1. THE MUTATION HARNESSES (*mutation*.test.js): each copies a module, applies one patch at a time and runs inner suites
//      against it; together they are most of the full run's tens of minutes. They run weekly and on demand (--mutation).
//   2. THE FRAME-TIMING PAGES (drag-frame, release-frame, sculpt-frame): they time real frames in headless Chrome against the
//      user's 165 Hz bar (6.0 ms) and are meant to run alone under the heavy-run lock (CLAUDE.md, "Tests"); a shared CI runner's
//      speed is not that machine's, so a red there says nothing about the code.
//   3. Nothing else is left out. A file is added to these lists by name with its reason, never by a pattern that could
//      silently catch a new test.
'use strict';
const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIRS = ['test', 'app/test'];
const MUTATION = /mutation\.test\.js$/;   // group 1, by the harnesses' own naming (CLAUDE.md: "*_mutation.test.js"; app/test also has mutation.test.js and *-mutation.test.js)
const FRAME_TIMING = new Set(['app/test/drag-frame.test.js', 'app/test/release-frame.test.js', 'app/test/sculpt-frame.test.js']);   // group 2

// Seconds each slow file took on GitHub's runner (run 47065919966, 4 files at once), rounded to 10 s: only files of 60 s or more. Every
// other file counts DEFAULT_S. These only balance the slices; a wrong or missing entry makes a slice longer, never drops a file.
const DEFAULT_S = 8;
const WEIGHT_S = {
  'app/test/close-worker.test.js': 220, 'app/test/core-check-lean.test.js': 70, 'app/test/core-pieces-ui.test.js': 140,
  'app/test/core-shell.test.js': 60, 'app/test/edge-preview.test.js': 360, 'app/test/export-apron-setting.test.js': 60,
  'app/test/export.test.js': 120, 'app/test/layoutsexport.test.js': 70, 'app/test/leftcolumn-page.test.js': 950,
  'app/test/markwindow-page.test.js': 70, 'app/test/menubar-page.test.js': 1230, 'app/test/overlap-lap.test.js': 90,
  'app/test/pick-cull.test.js': 1380, 'app/test/preview-async.test.js': 1230, 'app/test/preview-close-reuse.test.js': 240,
  'app/test/preview-speed.test.js': 70, 'app/test/sculpt-drag-model.test.js': 200, 'app/test/shell-close.test.js': 140,
  'app/test/sky-caustics-aurora.test.js': 70, 'app/test/sound-bands.test.js': 850, 'app/test/validate-ui-incval.test.js': 280,
  'test/core_close_banks_lap.test.js': 810, 'test/core_close_best.test.js': 330, 'test/core_cup_export.test.js': 110,
  'test/core_cup_fixtures.test.js': 100, 'test/core_even.test.js': 100, 'test/core_finish.test.js': 80,
  'test/core_finish_bank.test.js': 80, 'test/core_finish_joints.test.js': 70, 'test/core_landing_xsec.test.js': 70,
  'test/core_piece.test.js': 220, 'test/core_sharp.test.js': 80, 'test/doc-connector.test.js': 110, 'test/doc-e2e.test.js': 130,
  'test/export_acready.test.js': 130, 'test/export_apron.test.js': 80, 'test/export_finalscene.test.js': 450,
  'test/export_words.test.js': 70, 'test/finalscene_heap.test.js': 290, 'test/lighthull.test.js': 60,
  'test/stacked_not_red.test.js': 120, 'test/texture_flow.test.js': 60, 'test/tube_cases.test.js': 150,
  'test/underskin.test.js': 140, 'test/validate_bounds.test.js': 60, 'test/validate_raygap_lean.test.js': 90,
  'test/validate_xsec.test.js': 180,
};

// Files that never share a slice while there are slices enough: the two page files whose mount waits are longest on a runner drawing
// in software. Together they slow each other and every neighbour (one run with longer waits had both alive at once for 45 min).
const APART = new Set(['app/test/leftcolumn-page.test.js', 'app/test/markwindow-page.test.js']);

/** --shard i/N from argv, or null when absent; anything but 1 <= i <= N throws */
function parseShard(argv) {
  const k = argv.indexOf('--shard'); if (k < 0) return null;
  const m = /^(\d+)\/(\d+)$/.exec(argv[k + 1] || '');
  if (!m || +m[2] < 1 || +m[1] < 1 || +m[1] > +m[2]) throw new Error(`test-fast: --shard takes i/N with 1 <= i <= N, got ${JSON.stringify(argv[k + 1])}`);
  return { i: +m[1], n: +m[2] };
}

/** the list cut into n slices: longest first, each onto the slice with the least time so far (an APART file onto the least among the
 *  slices holding no other APART file, when there is one); ties by name, so every job cuts the same */
function shards(list, n) {
  const w = (f) => WEIGHT_S[f] ?? DEFAULT_S, bins = Array.from({ length: n }, () => ({ s: 0, files: [], apart: false }));
  for (const f of [...list].sort((a, b) => w(b) - w(a) || (a < b ? -1 : a > b ? 1 : 0))) {
    const free = APART.has(f) ? bins.filter((x) => !x.apart) : [], from = free.length ? free : bins;
    let b = from[0]; for (const x of from) if (x.s < b.s) b = x;
    if (APART.has(f)) b.apart = true;
    b.s += w(f); b.files.push(f);
  }
  return bins.map((b) => b.files.sort());
}

function files() {
  const all = [];
  for (const d of DIRS) for (const f of fs.readdirSync(path.join(ROOT, d)).sort()) if (f.endsWith('.test.js')) all.push(`${d}/${f}`);
  return all;
}

function main(argv) {
  const all = files(), mutation = all.filter((f) => MUTATION.test(f));
  for (const f of FRAME_TIMING) if (!all.includes(f)) throw new Error(`test-fast: ${f} is listed as frame-timing but does not exist; update the list`);
  const fast = all.filter((f) => !MUTATION.test(f) && !FRAME_TIMING.has(f));
  const whole = argv.includes('--mutation') ? mutation : fast, sh = parseShard(argv);
  const run = sh ? shards(whole, sh.n)[sh.i - 1] : whole;
  if (sh && run.length === 0) throw new Error(`test-fast: shard ${sh.i}/${sh.n} has no files; use fewer shards`);
  if (sh && !argv.includes('--list')) console.log(`test-fast: shard ${sh.i}/${sh.n}, ${run.length} of ${whole.length} files`);
  if (argv.includes('--list')) { for (const f of run) console.log(f); return 0; }
  if (!argv.includes('--mutation')) {
    console.log(`test-fast: ${fast.length} of ${all.length} test files; left out: ${mutation.length} mutation harnesses (weekly), ${FRAME_TIMING.size} frame-timing pages (${[...FRAME_TIMING].map((f) => path.basename(f)).join(', ')})`);
  } else console.log(`test-fast --mutation: the ${mutation.length} mutation harnesses`);
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=4', ...run], { cwd: ROOT, stdio: 'inherit' });
  if (r.error) throw r.error;
  return r.status === null ? 1 : r.status;
}

if (require.main === module) process.exit(main(process.argv.slice(2)));
module.exports = { files, MUTATION, FRAME_TIMING, APART, shards, parseShard };
