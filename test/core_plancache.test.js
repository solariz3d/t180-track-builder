// core_plancache.test.js: node --test test/core_plancache.test.js
// THE BANK PLAN, ONCE PER DOCUMENT (D679; lighthouse exo_memory/loop/packet_t180_bankplan_cache_on_D_2026-11-28.md). src/core/adapter.js bankPlan answers a
// document frozen all the way down from a memo keyed by the document itself: an Even drag step asked it 9 times of 4 documents (D679 hand-back 1.1). The memo is
// only worth having if it is INVISIBLE: every plan it answers must equal the plan of the same document copied UNFROZEN (structuredClone: never keyed, and
// planned afresh with no cache under it), number for number (Object.is: -0 and 0 differ, NaN equals NaN). Rows:
//   X1  on every fixture and start Even's rows drive (test/even_fixtures.js), and on Even's results there: the plan, asked twice, equals the unfrozen copy's
//   X1b two documents that share every piece but one, differing in that piece's bank (and in nothing else, the name and the first piece included), each get their own
//   X2  toSegments on the frozen document equals toSegments on its unfrozen copy, segment for segment
//   X3  Even's drag, step after step on one base as the shell runs it, equals Even on the base copied unfrozen: the same bytes, the same pieces changed, the same shift
//   X4  a document that is NOT frozen, written in place after a plan, is planned afresh
//   X5  an Undo/Redo walk through the shell: at every document, the plan equals its unfrozen copy's
//   X6  the plan is frozen (the array and every entry), so a reader that writes into a shared one throws instead of changing another caller's
//   X7  a document frozen all the way down is planned once (asked again, the same plan comes back); one that is not is planned at every ask
//   X8  only the documents asked most recently are kept (a plan holds its runs' samples, and the undo history keeps every document alive)
//   X8b the one asked most recently is kept longest: a drag's base, asked at every step among the step's new documents, is planned once
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('util');
const D = require('../src/core/document.js');
const AD = require('../src/core/adapter.js');
const EV = require('../src/core/even.js');
const F = require('./even_fixtures.js');

const thaw = (doc) => structuredClone(doc);   // the same document, unfrozen: the memo never keys it
const FIXTURES = ['flat', ...Object.keys(F.BANKED)];
const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };

/** The plan's differences from the plan of the document's unfrozen copy: [] when equal (each key, each null, and every value every 0.5 m and at both ends). */
function planDiff(doc, got) {
  const want = AD.bankPlan(thaw(doc)), out = [];
  if (got.length !== want.length) return [`${got.length} entries, want ${want.length}`];
  got.forEach((e, i) => {
    const w = want[i], P = doc.pieces[i];
    if (e.key !== w.key) out.push(`piece ${i}: key differs`);
    if (!e.fn !== !w.fn) { out.push(`piece ${i}: fn ${e.fn ? 'set' : 'null'}, want ${w.fn ? 'set' : 'null'}`); return; }
    if (!e.fn) return;
    const L = P.length, ss = []; for (let s = 0; s < L; s += 0.5) ss.push(s); ss.push(L);
    const bad = ss.find((s) => !Object.is(e.fn(s), w.fn(s)));
    if (bad !== undefined) out.push(`piece ${i}: at ${bad} m ${e.fn(bad)}, want ${w.fn(bad)}`);
  });
  return out;
}
/** Even's run of 16 m on `doc` with `hold`, or null where Even refuses it by name. */
function evened(doc, hold, value = 16) {
  try { return EV.even(doc, { ...F.runPieces(doc), value, hold }); } catch (e) { if (e && e.code) return null; throw e; }
}

let DOCS = null;
/** Every fixture and start (frozen, as the shell holds them), and Even's results on each with each hold: { what, doc }. */
async function docs() {
  if (DOCS) return DOCS;
  DOCS = [];
  for (const fx of FIXTURES) for (const st of F.STARTS) {
    const d = F.present(await F.startOf(F.fixture(fx), st));
    DOCS.push({ what: `${fx} ${st}`, doc: d });
    for (const hold of EV.HOLDS) { const r = evened(d, hold); if (r) DOCS.push({ what: `${fx} ${st} Even ${hold}`, doc: r.doc }); }
  }
  return DOCS;
}

test('X1: on every fixture and start, and on Even\'s results there, the plan asked twice of a document frozen all the way down equals its unfrozen copy\'s', async () => {
  const all = await docs();
  assert.ok(all.length >= 60, `${all.length} documents`);
  for (const { what, doc } of all) {
    assert.ok(Object.isFrozen(doc) && doc.pieces.every(Object.isFrozen), `${what}: the shell's document is frozen`);
    for (const ask of ['first', 'second']) assert.deepEqual(planDiff(doc, AD.bankPlan(doc)), [], `${what}, asked a ${ask} time`);
  }
});

test('X1b: two documents that differ only in one piece\'s bank, with the same name and the same first piece, each get their own plan', async () => {
  for (const fx of FIXTURES) {
    const d = F.fixture(fx), k = d.pieces.findIndex((P, i) => i > 0 && P.type === 'road' && P.channels.phi.length > 4);
    assert.ok(k > 0, `${fx}: a piece to change`);
    const P = d.pieces[k], phi = P.channels.phi.map((v, i) => (i === 2 ? v + 0.05 : v));
    const d2 = deepFreeze(D.checkDoc({ ...d, pieces: d.pieces.map((Q, i) => (i === k ? { ...P, channels: { ...P.channels, phi } } : Q)) }));
    assert.equal(d2.name, d.name); assert.equal(d2.pieces[0], d.pieces[0]);
    const a = AD.bankPlan(d), b = AD.bankPlan(d2);
    assert.deepEqual(planDiff(d, a), [], `${fx}: the first`);
    assert.deepEqual(planDiff(d2, b), [], `${fx}: the one with piece ${k}'s bank changed`);
    assert.deepEqual(planDiff(d, AD.bankPlan(d)), [], `${fx}: the first, asked again after the second`);
  }
});

test('X2: toSegments on a frozen document equals toSegments on its unfrozen copy, segment for segment', async () => {
  for (const { what, doc } of (await docs()).filter((x) => !/^flat/.test(x.what))) {
    for (const ask of ['first', 'second']) {
      const got = AD.toSegments(doc), want = AD.toSegments(thaw(doc));
      assert.equal(got.length, want.length, `${what}: segment count`);
      const bad = got.findIndex((g, i) => !isDeepStrictEqual(g, want[i]));
      assert.equal(bad, -1, `${what}, asked a ${ask} time: segment ${bad} differs`);
    }
  }
});

test('X3: Even\'s drag, step after step on one base, equals Even on the base copied unfrozen: the same bytes, the same pieces changed, the same shift', async () => {
  for (const fx of ['flat', 'B-', 'B+', 'Bhold']) for (const st of ['T1', 'T2b']) {
    const base = F.present(await F.startOf(F.fixture(fx), st));
    for (const hold of ['left', 'right', 'centre']) {
      for (const value of [15, 15.5, 16, 15.5, 14]) {
        const a = evened(base, hold, value), b = evened(thaw(base), hold, value), what = `${fx} ${st} ${hold} ${value} m`;
        assert.equal(!a, !b, `${what}: refused on one side only`);
        if (!a) continue;
        assert.equal(D.serialize(a.doc), D.serialize(b.doc), `${what}: the document`);
        assert.deepEqual(a.changed, b.changed, `${what}: the pieces changed`);
        const ss = []; for (let s = Math.ceil(a.window.w0); s <= a.window.w1; s += 5) ss.push(s);
        const bad = ss.find((s) => !Object.is(a.shiftAt(s), b.shiftAt(s)));
        assert.equal(bad, undefined, `${what}: the shift at ${bad}`);
      }
    }
  }
});

test('X4: a document that is not frozen, written in place after a plan, is planned afresh', () => {
  for (const fx of ['B-', 'B+']) {
    const d = thaw(F.fixture(fx)), k = d.pieces.findIndex((P, i) => i > 0 && P.type === 'road' && P.channels.phi.length > 4);
    const before = AD.bankPlan(d);
    assert.deepEqual(planDiff(d, before), [], `${fx}: before the write`);
    d.pieces[k].channels.phi[2] += 0.05;
    const after = AD.bankPlan(d);
    assert.deepEqual(planDiff(d, after), [], `${fx}: after piece ${k}'s bank was written in place`);
    assert.notEqual(after[k].key, before[k].key, `${fx}: the control: the write changes piece ${k}'s plan`);
  }
});

test('X5: an Undo/Redo walk through the shell, at every document the plan equals its unfrozen copy\'s', async () => {
  const sh = await F.shellOn(F.fixture('B-')), seen = [F.present(sh)];
  const run = F.runPieces(F.present(sh)), note = (what) => { const d = F.present(sh); assert.notEqual(d, seen[seen.length - 1], `${what} made a new document: ${sh.getState().message}`); seen.push(d); };
  F.grab(sh, 245, 16); note('the grab at 245');
  F.widthStroke(sh, 335, 17); note('the width stroke at 335');
  for (const [hold, value] of [['left', 16], ['right', 15]]) {
    sh.selectPiece(run.from); sh.selectPiece(run.to, { extend: true });
    sh.evenRun({ value, hold }); if (sh.whenEvenChecked) await sh.whenEvenChecked();
    note(`Even ${hold} ${value} m`);
  }
  F.grab(sh, 305, 17); note('the grab at 305');
  const walk = [];
  for (const d of seen) assert.deepEqual(planDiff(d, AD.bankPlan(d)), [], 'on the way out');
  for (let k = 0; k < seen.length - 1; k++) { sh.undo(); walk.push(F.present(sh)); }
  for (let k = 0; k < seen.length - 1; k++) { sh.redo(); walk.push(F.present(sh)); }
  for (const [k, d] of walk.entries()) assert.deepEqual(planDiff(d, AD.bankPlan(d)), [], `step ${k} of the walk`);
  assert.equal(walk[seen.length - 2], seen[0], 'undo walks back to the first document');
  assert.equal(walk[walk.length - 1], seen[seen.length - 1], 'redo walks forward to the last');
});

test('X6: the plan is frozen, the array and every entry, so a reader that writes into one throws', () => {
  for (const d of [F.fixture('B-'), thaw(F.fixture('B-'))]) {
    const p = AD.bankPlan(d);
    assert.ok(Object.isFrozen(p) && p.every(Object.isFrozen), `${Object.isFrozen(d) ? 'frozen' : 'unfrozen'} document: the plan is frozen`);
    assert.throws(() => { 'use strict'; p[0].key = 'x'; }, TypeError);
    assert.throws(() => { 'use strict'; p.push({}); }, TypeError);
  }
});

test('X7: a document frozen all the way down is planned once; one that is not is planned at every ask', () => {
  const d = F.fixture('B-'), u = thaw(d);
  assert.equal(AD.bankPlan(d), AD.bankPlan(d), 'the frozen document: the same plan comes back');
  assert.notEqual(AD.bankPlan(u), AD.bankPlan(u), 'the unfrozen copy: a new plan at every ask');
  // frozen at the top but not all the way down: a channel array that can still be written
  const half = Object.freeze({ ...u, pieces: Object.freeze(u.pieces.map((P) => Object.freeze({ ...P }))) });
  assert.notEqual(AD.bankPlan(half), AD.bankPlan(half), 'frozen at the top only: planned at every ask');
});

test('X8: only the documents asked most recently are kept: after 20 others a document is planned afresh, and its plan still equals its unfrozen copy\'s', () => {
  const d = F.fixture('B-'), first = AD.bankPlan(d);
  assert.equal(AD.bankPlan(d), first, 'asked again at once: kept');
  for (let k = 0; k < 20; k++) AD.bankPlan(deepFreeze({ ...thaw(d), name: `other ${k}` }));
  const again = AD.bankPlan(d);
  assert.notEqual(again, first, 'after 20 other documents: planned afresh');
  assert.deepEqual(planDiff(d, again), []);
});

test('X8b: a drag\'s base, asked at every step among 3 new documents a step, is planned once over 10 steps', () => {
  const base = F.fixture('B-'), first = AD.bankPlan(base);
  for (let step = 0; step < 10; step++) {
    for (let k = 0; k < 3; k++) AD.bankPlan(deepFreeze({ ...thaw(base), name: `step ${step} doc ${k}` }));
    assert.equal(AD.bankPlan(base), first, `step ${step}: the base's plan is the one made at the first`);
  }
});
