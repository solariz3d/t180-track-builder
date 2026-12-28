// layers_mutation.test.js: node --test --test-concurrency=4 test/layers_mutation.test.js
// Each mutation copies src/layers (with src/texmaker and src/texture, which it uses) to a temp folder, applies ONE source patch, and runs test/layers.test.js against the
// mutant (LAYERS_DIR). "Applied" = the patch text was found; "caught" = the NAMED test failed.
// A CONTROL comes first: the unmutated copy must pass every test, or a catch means nothing.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const IR = require('./inner_run.js');   // a crashed inner run reads NOT TESTED
const SRC = path.join(__dirname, '..', 'src', 'layers');

const MUTATIONS = [
  { id: "Y1 a change is told one pixel too small", file: "tiles.js", from: "x1: o.x0 + x1, y1: o.y0 + y1 }, all)",
    to: "x1: o.x0 + x1 - 1, y1: o.y0 + y1 }, all)", caughtBy: "view, undo and file:" },
  { id: "Y2 a change under a blur is not spread", file: "render.js", from: "return n ? out.flatMap(",
    to: "return false ? out.flatMap(", caughtBy: "view: a change under a blur" },
  { id: "Y3 what lies under the active layer is kept when it changed", file: "render.js", from: "below.layers.every((l, i) => l === doc.layers[i])",
    to: "true", caughtBy: "view, undo and file:" },
  { id: "Y4 a moved thing is not taken away where it was", file: "render.js", from: "boundsOf(a, doc).concat(boundsOf(b, doc))",
    to: "boundsOf(b, doc)", caughtBy: "view, undo and file:" },
  { id: "Y5 the brush writes the tile it was given", file: "tiles.js", from: "if (t) return t.slice();",
    to: "if (t) return t;", caughtBy: "view, undo and file:" },
  { id: "Y6 the soft edge of a repeating picture is cut", file: "render.js", from: "  if (doc.wrap) {\n    for (const p of S.pieces(r, doc)) {",
    to: "  if (false) {\n    for (const p of S.pieces(r, doc)) {", caughtBy: "repeat:" },
  { id: "Y7 a shape is not carried on at the other side", file: "render.js", from: "if (!doc.wrap) return S.meet(box, r)",
    to: "if (true) return S.meet(box, r)", caughtBy: "repeat:" },
  { id: "Y8 the blend forgets how clear the backdrop is", file: "blend.js", from: "(1 - ab) * s + ab * each(b, s)",
    to: "each(b, s)", caughtBy: "blend: half clear" },
  { id: "Y9 burn asks for the source first", file: "blend.js", from: "(b >= 1 ? 1 : s === 0 ? 0 :",
    to: "(s === 0 ? 0 : b >= 1 ? 1 :", caughtBy: "blend: dodge and burn" },
  { id: "Y10 no drawing back of a colour out of range", file: "blend.js", from: "if (x > 1) o[i] =",
    to: "if (false) o[i] =", caughtBy: "blend: a colour that would leave" },
  { id: "Y11 the sum of the file is not looked at", file: "file.js", from: "if (crc32(b, 0, end) !== v.getUint32(end, true))",
    to: "if (false)", caughtBy: "file: cut short or changed" },
  { id: "Y12 a newer file is tried anyway", file: "file.js", from: "if (version > VERSION)",
    to: "if (false)", caughtBy: "file: a newer version" },
  { id: "Y13 a value no layer has is let in", file: "schema.js", from: "for (const k of Object.keys(l)) if (!COMMON.includes(k) && !Object.hasOwn(keys, k))",
    to: "for (const k of Object.keys(l)) if (false)", caughtBy: "file: whole by its sum" },
  { id: "Y14 a small step of colour is packed one off", file: "file.js", from: "if (dr >= -2 && dr < 2 &&",
    to: "if (dr >= -2 && dr < 3 &&", caughtBy: "file: packing loses nothing" },
  { id: "Y15 the file format changes without a new version", file: "file.js", from: "const spot = (r, g, b, a) => (r * 3",
    to: "const spot = (r, g, b, a) => (r * 1", caughtBy: "file: today's file" },
  { id: "Y16 the history knows no limit", file: "history.js", from: "held - bytesOf(doc) > historyBytes",
    to: "false", caughtBy: "history: the limit holds" },
  { id: "Y17 dropped steps are still counted", file: "history.js", from: "for (const s of steps.splice(at + 1)) drop(s.doc);",
    to: "steps.splice(at + 1);", caughtBy: "history: a step costs only" },
  { id: "Y18 a second drag joins the first", file: "history.js", from: "if (k === null) key = null;",
    to: "if (k === null) return now();", caughtBy: "history: one drag" },
  { id: "Y19 a stroke darkens where it crosses itself", file: "brush.js", from: "from = before.tiles.get(key) || empty",
    to: "from = sheet.tiles.get(key) || empty", caughtBy: "brush: a stroke that crosses" },
  { id: "Y20 the brush does not look at the selection", file: "brush.js", from: "a = k[i] * strength * (s ? s[i] / 255 : 1)",
    to: "a = k[i] * strength", caughtBy: "brush: only where the selection" },
  { id: "Y21 the way left over between two moves is forgotten", file: "brush.js", from: "{ rest += len - done; break; }",
    to: "{ rest = 0; break; }", caughtBy: "brush: it comes out the same" },
  { id: "Y22 a kept texture is laid over black", file: "render.js", from: "if (!l.cut) b = maker.makeTexture(l.texture, doc.width, doc.height).rgba;",
    to: "if (!l.cut) b = maker.makeTexture({ ...JSON.parse(l.texture), base: '#000000' }, doc.width, doc.height).rgba;", caughtBy: "made: a kept texture" },
  { id: "Y23 clear parts darken a blur", file: "adjust.js", from: "buf[i + c] * buf[i + 3];",
    to: "buf[i + c] * 255;", caughtBy: "blur: a flat picture" },
  { id: "Y24 the holes of letters are filled", file: "path.js", from: "edges.push(y0 < y1 ? { x: q[i], y0, y1, s: (q[j] - q[i]) / (y1 - y0), d: 1 } : { x: q[j], y0: y1, y1: y0, s: (q[i] - q[j]) / (y0 - y1), d: -1 });",
    to: "edges.push(y0 < y1 ? { x: q[i], y0, y1, s: (q[j] - q[i]) / (y1 - y0), d: 1 } : { x: q[j], y0: y1, y1: y0, s: (q[i] - q[j]) / (y0 - y1), d: -1 }); if (q.length < 9) continue; edges[edges.length - 1].d = Math.abs(edges[edges.length - 1].d);", caughtBy: "text: its letters" },
];

function runMutant(m) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't180b-layers-mut-')), tm = path.join(dir, 'src', 'layers');
  try {
    for (const d of ['layers', 'texmaker', 'texture']) fs.cpSync(path.join(SRC, '..', d), path.join(dir, 'src', d), { recursive: true });
    const f = path.join(tm, m.file), src = fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'), applied = m.from === null || src.includes(m.from);
    if (applied && m.from !== null) fs.writeFileSync(f, src.replace(m.from, m.to));
    const tap = path.join(dir, '.inner-run.tap');   // a TAP copy, the only place a dead file's exit code shows
    const r = spawnSync(process.execPath, ['--test', ...IR.reporterArgs(tap), '--test-concurrency=4', path.join(__dirname, 'layers.test.js')],
      { env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'NODE_TEST_CONTEXT')), LAYERS_DIR: tm }, encoding: 'utf8', timeout: 300000 });
    if (r.error) throw r.error;
    const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, '');
    if (!/ℹ tests \d+/.test(out)) throw new Error('the mutant test run printed no summary:\n' + out.slice(0, 2000));
    // a todo's failure is not a failure, and "✖ failing tests:" is only the summary's header
    const failed = out.split('\n').filter((l) => /^✖ /.test(l) && !/^✖ failing tests:/.test(l) && !/# TODO/.test(l)).map((l) => l.slice(2));
    // a file that died natively ran none of its tests; its own ✖ line is no catch, and a run with no catch but a dead file tested nothing
    const crashed = IR.crashesIn(tap), caught = failed.some((l) => !crashed.some((c) => l.startsWith(c.file + ' (')) && l.includes(m.caughtBy));
    if (crashed.length && !caught) throw new Error(IR.notTested(crashed));
    // a crash after a failing row leaves no trace in the TAP, only the named test's silence; a file that exited on its own (a module that
    // threw on load, exit 1) reads as before, and a control (from: null) names no test
    // a file's own exit is a verdict only when the run had one file; in a run of more, another file's load throw
    // says nothing about the named test's file, so the silence reads NOT TESTED and names the files that ended on their own
    if (!caught && m.from !== null && !IR.reported(out, m.caughtBy)) {
      const exits = IR.fileExitsIn(tap);
      if (!exits.length || 1 > 1) throw new Error(IR.neverReported(crashed, exits, 1));
    }
    return { applied, caught, failed: [...new Set(failed)] };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test('control: the unmutated copy passes every test of the engine', () => {
  const r = runMutant({ file: 'render.js', from: null, to: null, caughtBy: '(no test is named this)' });
  assert.deepEqual(r.failed, [], `the unmutated copy fails: ${r.failed.join(' | ')}`);
});
// A crashed inner run is no verdict. The stand-in puts the machine's crash (test/inner_run.js STANDIN) at the top of the first mutant's file;
// it looks for '.test.js', which every dead file's own ✖ line contains, so a dead file's line must not count as the catch
test('a crashed inner run reads NOT TESTED, never a verdict (the crash stand-in, D352)', () => {
  const m0 = MUTATIONS[0], first = fs.readFileSync(path.join(SRC, m0.file), 'utf8').split(/\r?\n/)[0];
  const said = IR.reading(() => { const r = runMutant({ ...m0, id: 'crash stand-in', caughtBy: '.test.js', from: first, to: IR.STANDIN + first }); return r.caught ? 'caught' : `NOT CAUGHT; failing tests on the mutant: ${r.failed.join(' | ') || 'none'}`; });
  assert.match(said, IR.NOT_TESTED);
});
// A crash AFTER an unrelated failing row leaves no file-level entry in the TAP, so only the named test's silence shows it. The second
// stand-in (test/inner_run.js STANDIN_AFTER_FAIL) fails a row and then dies, in every file that loads the first mutant's file; caughtBy is the real one
test('a crash after an unrelated failing row reads NOT TESTED, never NOT CAUGHT (the second stand-in, D353)', () => {
  const m0 = MUTATIONS[0], first = fs.readFileSync(path.join(SRC, m0.file), 'utf8').split(/\r?\n/)[0];
  const said = IR.reading(() => { const r = runMutant({ ...m0, id: 'crash after a failing row', from: first, to: IR.STANDIN_AFTER_FAIL + first }); return r.caught ? 'caught' : `NOT CAUGHT; failing tests on the mutant: ${r.failed.join(' | ') || 'none'}`; });
  assert.match(said, IR.NOT_TESTED_ANY);
});
// A mutant that makes a module throw on load, in a run of one file, is a verdict as before: NOT CAUGHT, naming the file. This row
// guards the exemption for a run of one file (M2: without it the row reads NOT TESTED)
test('a load throw in a run of one file reads NOT CAUGHT as before, never NOT TESTED (the load-throw stand-in, D354)', () => {
  const m0 = MUTATIONS[0], first = fs.readFileSync(path.join(SRC, m0.file), 'utf8').split(/\r?\n/)[0];
  const said = IR.reading(() => { const r = runMutant({ ...m0, id: 'load throw', from: first, to: IR.LOAD_THROW + first }); return r.caught ? 'caught' : `NOT CAUGHT; failing tests on the mutant: ${r.failed.join(' | ') || 'none'}`; });
  assert.match(said, IR.NOT_CAUGHT_LOAD);
});
for (const m of MUTATIONS) {
  test(`mutation ${m.id}: applied, and caught by "${m.caughtBy}…"`, () => {
    const r = runMutant(m);
    assert.ok(r.applied, `NOT APPLIED: "${m.from}" is not in src/layers/${m.file}`);
    assert.ok(r.caught, `NOT CAUGHT; failing tests on the mutant: ${r.failed.join(' | ') || 'none'}`);
  });
}
module.exports = { MUTATIONS, runMutant };
