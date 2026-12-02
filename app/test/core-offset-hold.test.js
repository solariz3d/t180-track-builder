// core-offset-hold.test.js: node --test app/test/core-offset-hold.test.js
// THE OFFSETS HOLD AFTER A GRAB (src/core/extend.js holdO). A sideways nudge, a hill or a width grab that reaches the open end leaves the height and sideways
// offsets (h, l) still changing there, and Extend with every field left as shown used to carry that slope along the whole new piece (v + m*s): one 2 m sideways
// brush at the head took a 1,000 m piece 42 m sideways, and a width grab near the head took a 100 m piece 13 m sideways and 1.6 m up. Now an offset with no target,
// at a head where it is still changing, is brought to rest at the head's own value within the hold's ramp (the first knot span, as the width's), and stays there.
// What the road itself does carries on: the turn and climb are not offsets, so a circle stays a circle, a clothoid stays a clothoid and Turn by lays the same turn.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../../src/core/document.js');
const { extend } = require('../../src/core/extend.js');
const TB = require('../../src/core/turnby.js');
const SC = require('../../src/core/sculpt.js');
const G = require('../../src/geom/index.js');
const ZG = require('../core/zonegrab.js');
const { createCoreShell } = require('../core/coreshell.js');
const { extendOptions } = require('../core/panel.js');

const BLANK = { turn: '', climb: '', bank: '', width: '', cup: '', edge: '', edgeR: '', widthR: '', start: '', tube: '' };
const present = (s) => s.getState().history.present;
const lastOf = (s) => present(s).pieces.at(-1);
/** The hold's ramp on a piece of this length: its first knot span, as extend's startRampM. */
const rampOf = (L) => { const K = D.evenKnots(L); return K.length ? K[0] : L; };
/** Two 1,000 m bowl pieces, then a local brush of 2 m on `channel` ('lateral' or 'height') at s 1980, radius 60: the open end sits on its falloff. */
async function nudgedAtHead(channel = 'lateral') {
  const s = await createCoreShell({ autosaveMs: 0 }); s.extend({ family: 'bowl', length: 1000 }); s.extend({ family: 'bowl', length: 1000 });
  s.beginBrush({ mode: 'local', channel, s0: 1980, r: 60 }); s.brushTo(2); s.endBrush();
  return s;
}
const extendAsShown = (s, length) => { const n = present(s).pieces.length; s.extend(extendOptions({ ...BLANK, length, head: s.headState() })); assert.equal(present(s).pieces.length, n + 1, `Extend laid: ${s.getState().message}`); };
/** The most `ch` is off `v` on P from metre `from` to its end, every 0.5 m. */
const mostOff = (P, ch, v, from = 0, to = P.length) => { let m = 0; for (let x = from; x <= to + 1e-9; x += 0.5) m = Math.max(m, Math.abs(D.channelAt(P, ch, Math.min(x, P.length)).v - v)); return m; };
const at = (doc, ch, s) => { const off = SC.pieceOffsets(doc); for (let i = 0; i < doc.pieces.length; i++) { const P = doc.pieces[i]; if (P.type === 'road' && s >= off[i] - 1e-9 && s <= off[i] + P.length + 1e-9) return D.channelAt(P, ch, Math.min(P.length, Math.max(0, s - off[i]))).v; } return NaN; };

for (const [channel, ch] of [['lateral', 'l'], ['height', 'h']]) {
  test(`after a ${channel} nudge at the head, Extend as shown ends a 100 m and a 1,000 m piece at the head's ${ch}, level, and is on it from the ramp's end`, async () => {
    for (const len of [100, 1000]) {
      const s = await nudgedAtHead(channel), head = D.endState(present(s))[ch];
      assert.ok(Math.abs(head.m) > 0.04, `the nudge leaves the head still changing: ${head.m} m per m`);
      extendAsShown(s, len);
      const P = lastOf(s);
      assert.deepEqual(D.pieceEnd(P)[ch], { v: head.v, m: 0 }, `${len} m: ends at the head's ${ch}, level`);
      assert.ok(mostOff(P, ch, head.v, rampOf(len)) <= 1e-9, `${len} m: on the head's ${ch} from ${rampOf(len)} m: ${mostOff(P, ch, head.v, rampOf(len))} m off`);
    }
  });
}

test('the held offset joins the nudged road with no kink and swings past the head\'s value by no more than its second control point', async () => {
  const s = await nudgedAtHead('lateral'), head = D.endState(present(s)).l;
  extendAsShown(s, 300);
  const P = lastOf(s), K0 = P.knots[0], j = D.channelAt(P, 'l', 0);
  assert.equal(j.v, head.v, 'the joint starts at the head\'s value');
  assert.ok(Math.abs(j.d1 - head.m) <= 6e-4, `the joint keeps the head's slope (the document's joint rule): ${j.d1} against ${head.m}`);
  assert.ok(mostOff(P, 'l', head.v, 0, rampOf(300)) <= Math.abs(head.m) * K0 / 3 + 1e-4, `inside the ramp within ${Math.abs(head.m) * K0 / 3 + 1e-4} m: ${mostOff(P, 'l', head.v, 0, rampOf(300))}`);
});

test('the held joint is the head\'s value and slope rounded once, also after a piece whose last knot span is not the new piece\'s first', async () => {
  // a 437 m piece ends on a knot span of its own, not 20 m, so the hold's knot insertion would carry the head's pair onto the new first knot rounded a second time
  // (one 0.1 mm step off at the second control point, on this head); the hold sets the pair again from the head
  const s = await createCoreShell({ autosaveMs: 0 }); s.extend({ family: 'bowl', length: 437 });
  s.beginBrush({ mode: 'local', channel: 'lateral', s0: 422, r: 40 }); s.brushTo(1.3); s.endBrush();
  const head = D.endState(present(s)).l;
  extendAsShown(s, 47);
  const P = lastOf(s), q = (x) => Number(x.toFixed(4)) + 0;
  assert.deepEqual(P.channels.l.slice(0, 2), [q(head.v), q(head.v + (head.m * P.knots[0]) / 3)], 'the first two control points are the head\'s pair, rounded once');
});

test('after a width grab near the head (both offsets left changing), the next 100 m piece ends at the head\'s width, line and height, all level', async () => {
  const FLAT = [{ length: 200, turn: 0 }, ...[1, 2, 3, 4].map(() => ({ length: 60, turn: 30 })), { length: 150, turn: 0 }];
  let d = D.createDoc('grab'); for (const p of FLAT) d = TB.extendCorner(d, extendOptions({ length: p.length, turn: p.turn, climb: 0, bank: 0, width: 12, turnAs: 'corner' }));
  const s = await createCoreShell({}); s.commitDoc(d); s.setSculpt(true);
  const rs = s.getState().resolved, pathB = G.buildPath(rs.segments, { step: 1, closed: false, ...(rs.start ? { start: rs.start } : {}) });
  const fr = ZG.frameAt(pathB, rs.segments, 575, -1), e = 16 - at(present(s), 'w', 575), delta = ZG.follow(fr.R.map((k) => -k * e), fr, {});
  s.beginFollow({ s0: fr.s, r: 30 }); s.brushTo(delta); s.endBrush(); s.setSculpt(false);
  const E = D.endState(present(s));
  assert.ok(Math.abs(E.l.m) > 0.1 && Math.abs(E.h.m) > 0.01, `the grab leaves both offsets changing at the head: l ${E.l.m}, h ${E.h.m} m per m`);
  s.extend(extendOptions({ length: 100 }));
  const end = D.pieceEnd(lastOf(s));
  for (const ch of ['w', 'l', 'h']) assert.deepEqual(end[ch], { v: E[ch].v, m: 0 }, `${ch} ends at the head's value, level`);
});

test('a hill that ends short of the head leaves Extend as it was: the new piece on its own knots, its height 0', async () => {
  const s = await createCoreShell({ autosaveMs: 0 }); s.extend({ family: 'bowl', length: 1000 }); s.extend({ family: 'bowl', length: 1000 });
  s.beginBrush({ mode: 'local', channel: 'height', s0: 1500, r: 200 }); s.brushTo(2); s.endBrush();
  assert.deepEqual(D.endState(present(s)).h, { v: 0, m: 0 }, 'the head is level');
  extendAsShown(s, 300);
  const P = lastOf(s);
  assert.deepEqual(P.knots, D.evenKnots(300).map((k) => +k.toFixed(4)), 'no hold knots inserted');
  assert.ok(P.channels.h.every((v) => v === 0) && P.channels.l.every((v) => v === 0), 'the offsets stay 0');
});

test('a constant turn extended as shown stays a circle, on the piece\'s own knots', async () => {
  const s = await createCoreShell({ autosaveMs: 0 }); s.extend(extendOptions({ ...BLANK, length: 200, turn: 30 }));
  const k = D.endState(present(s)).kh.v;
  for (const len of [100, 200, 300]) {
    extendAsShown(s, len);
    const P = lastOf(s);
    assert.deepEqual(P.knots, D.evenKnots(len).map((x) => +x.toFixed(4)), `${len} m: no hold knots inserted`);
    assert.ok(P.channels.kh.every((v) => v === k), `${len} m: the turn is the head's ${k} rad per m at every control point`);
  }
});

test('a rate brush on the turn at the head carries on: the next piece keeps turning harder (a clothoid stays a clothoid)', async () => {
  const s = await createCoreShell({ brushFn: null, autosaveMs: 0 });
  s.commitDoc(extend(extend(D.createDoc('turn'), { length: 120, first: { w: 19.1 }, targets: { kh: 0 } }), { length: 300, transition: 60, targets: { kh: 1 / 400 } }));
  const L = present(s).pieces.reduce((a, P) => a + P.length, 0);
  s.beginBrush({ mode: 'rate', channel: 'kh', s0: L - 5, r: 20 }); s.brushTo(0.002); s.endBrush();
  const head = D.endState(present(s)).kh;
  assert.ok(head.m !== 0, `the head's turn is still changing: ${head.m}`);
  extendAsShown(s, 300);
  const end = D.pieceEnd(lastOf(s)).kh;
  assert.ok(Math.abs(end.v - (head.v + head.m * 300)) < 1e-8 && end.m === head.m, `the turn goes on as v + m*s: ${end.v} against ${head.v + head.m * 300}`);
});

test('Turn by after a sideways nudge at the head lays the turn it lays with no nudge, and the line comes to rest', async () => {
  const kh = async (nudge) => {
    const s = nudge ? await nudgedAtHead('lateral') : await (async () => { const t = await createCoreShell({ autosaveMs: 0 }); t.extend({ family: 'bowl', length: 1000 }); t.extend({ family: 'bowl', length: 1000 }); return t; })();
    const d = TB.extendCorner(present(s), extendOptions({ ...BLANK, length: 200, turn: 90, turnAs: 'corner', head: s.headState() })), P = d.pieces.at(-1), out = [];
    for (let x = 0; x <= 200; x += 0.25) out.push(D.channelAt(P, 'kh', x).v);
    return { out, l: D.pieceEnd(P).l, head: D.endState(present(s)).l };
  };
  const a = await kh(false), b = await kh(true);
  assert.ok(a.out.every((v, i) => Math.abs(v - b.out[i]) <= 1e-9), `the turn within its stored step: ${Math.max(...a.out.map((v, i) => Math.abs(v - b.out[i])))}`);
  assert.deepEqual(b.l, { v: b.head.v, m: 0 }, 'the line ends at the head\'s value, level');
});

test('a typed offset target is not held: it is reached', async () => {
  const s = await nudgedAtHead('lateral');
  const d = extend(present(s), { length: 200, targets: { l: 0 } });
  const end = D.pieceEnd(d.pieces.at(-1)).l;   // the typed ramp is fitted, so its end slope is the fit's rounding, not 0 exactly
  assert.ok(end.v === 0 && Math.abs(end.m) < 1e-4, `the line ends at the typed 0, not the head's value: ${end.v} m, ${end.m} m per m`);
});
