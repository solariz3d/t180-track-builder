// hub-sound-show.test.js: node --test app/test/hub-sound-show.test.js. When an engine bangs and how its turbine burns, and the two kinds of car that have no cylinders: what nobody would
// see at a glance go wrong. A flame is drawn from the same sums, so they are held here and not by ear. No sound is made, no car's file opened.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { revs, heardAt, dying } = require('../home/world/sound/engine.js'), { planOf, idleOf } = require('../home/world/sound/start.js'), { electricVoice } = require('../home/world/sound/made.js'), { struck } = require('../home/world/sound/voice.js');

const DT = 0.02, lot = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, says = (kind, jets = 1) => ({ kind, by: 'file', jets, limit: 12000, power: 2000, told: [] });
const of = (kind, seed = 5) => { const turned = kind === 'jet' || kind === 'electric', idle = turned ? idleOf(kind, 12000) : 1800, E = revs({ idle, top: turned ? 12000 : 9000 }, lot(seed), planOf({ idle, spool: true, says: says(kind) })); return { E, idle, top: turned ? 12000 : 9000 }; };
const go = (E, s, each = () => {}) => { for (let k = 0; k < Math.round(s / DT); k++) { E.step(DT); each(k * DT); } }, running = (kind, seed) => { const c = of(kind, seed); c.E.start(); go(c.E, 15); assert.equal(c.E.state, 'running'); return c; };
// a press of so many s, and the bangs of it and of the 2 s after: when each fell since the foot was lifted, and how loud
const press = (E, s) => { const out = []; let n = E.bang.n; const see = (t) => { if (E.bang.n !== n) { n = E.bang.n; out.push([t, E.bang.loud]); } }; E.press(true); go(E, s, () => see(-1)); E.press(false); go(E, 2, see); return out; };

test('a blip at low revs never bangs', () => { const { E } = running('piston'); for (let k = 0; k < 60; k++) assert.deepEqual(press(E, 0.1), []); });
test('a lift from high revs bangs often, not always, and never twice alike', () => {
  const { E } = running('piston'), lifts = Array.from({ length: 40 }, () => press(E, 0.9).filter(([t]) => t >= 0)), loud = lifts.filter((l) => l.length); assert.ok(loud.length > 15 && loud.length < 40, `${loud.length} of 40`); assert.equal(new Set(loud.map((l) => JSON.stringify(l))).size, loud.length); assert.ok(loud.flat().every(([, v]) => v > 0 && v <= 1)); });
test('the foot down again takes back the bangs that had not come yet', () => { const { E } = running('piston'); for (let k = 0; k < 40; k++) { E.press(true); go(E, 0.9); E.press(false); go(E, 0.04); E.press(true); go(E, 0.06); const n = E.bang.n, near = []; go(E, 0.2, () => near.push(E.rpm < 9000 * 0.93)); if (near.every(Boolean)) assert.equal(E.bang.n, n); E.press(false); go(E, 3); } });
test('a car with no cylinders never bangs', () => { for (const kind of ['jet', 'electric']) { const { E } = running(kind); for (let k = 0; k < 20; k++) press(E, 3); assert.equal(E.bang.n, 0, kind); } });
test('the bangs are never counted back, whatever is switched off and started again', () => { const { E } = running('piston'); let n = 0; for (let k = 0; k < 12; k++) { press(E, 1.2); assert.ok(E.bang.n >= n); n = E.bang.n; E.off(); go(E, 0.5); E.start(); go(E, 8, () => assert.ok(E.bang.n >= n)); n = E.bang.n; } assert.ok(n > 0); });
test('switched off, nothing bangs any more', () => { const { E } = running('piston'); for (let k = 0; k < 20; k++) { E.press(true); go(E, 0.9); E.press(false); E.off(); const n = E.bang.n; go(E, 3); assert.equal(E.bang.n, n); E.start(); go(E, 8); } });

test('the turbine beside an engine lights a moment after the limit is reached, and dies away when the foot lifts', () => {
  const { E, top } = running('piston'); go(E, 1); assert.equal(E.burn, 0); let reached = null, lit = null; E.press(true); go(E, 3, (t) => { if (reached === null && E.rpm > 0.9 * top) reached = t; if (lit === null && E.burn > 0.05) lit = t; }); assert.ok(reached !== null && lit > reached + 0.2, `${reached} ${lit}`); assert.ok(E.burn > 0.95); E.press(false); go(E, 3); assert.equal(E.burn, 0); });
test('a car with no turbine burns nothing', () => { const E = revs({ idle: 1800, top: 9000 }, lot(3), planOf({ idle: 1800, says: says('piston', 0) })); E.start(); go(E, 15); E.press(true); go(E, 3); assert.equal(E.burn, 0); });
test('a jet burns with its thrust all the way, and a motor burns nothing', () => { const { E } = running('jet'), seen = []; E.press(true); go(E, 6, () => seen.push(E.burn)); assert.ok(seen.every((v, k) => !k || v >= seen[k - 1] - 1e-9)); assert.ok(seen.some((v) => v > 0.2 && v < 0.6) && seen.at(-1) > 0.9); const m = running('electric').E; m.press(true); go(m, 3); assert.equal(m.burn, 0); });

// s until it has gone nine tenths of the way
const way = (E, from, to) => { let at = null; go(E, 15, (t) => { if (at === null && Math.abs(E.rpm - from) >= 0.9 * Math.abs(to - from)) at = t; }); return at; };
test('a jet is slow up and slower down, and a motor is quick both ways', () => { const both = (kind) => { const { E, idle, top } = running(kind); E.press(true); const up = way(E, idle, top); E.press(false); return [up, way(E, top, idle)]; }, [ju, jd] = both('jet'), [eu, ed] = both('electric'); assert.ok(ju > 1.5 && jd > ju * 1.2, `${ju} ${jd}`); assert.ok(eu < 1 && ed < 0.6, `${eu} ${ed}`); });
test('neither bounces at its limit', () => { for (const kind of ['jet', 'electric']) { const { E, top } = running(kind); let last = 0; E.press(true); go(E, 10, () => { assert.ok(E.rpm >= last - 1e-6 && E.rpm <= top); last = E.rpm; }); assert.ok(last > 0.97 * top, kind); } });
test('started again as it runs down, a jet climbs from where it is', () => { const { E } = running('jet'); E.press(true); go(E, 6); E.off(); go(E, 1); let last = E.rpm; E.start(); go(E, 0.5, () => { assert.ok(E.rpm > last * 0.97); last = E.rpm; }); go(E, 15); assert.equal(E.state, 'running'); });

test('a jet that runs down falls silent before it stands still, and is not cut off', () => { const { E, idle } = running('jet'); E.off(); let last = 2, end = null; go(E, 20, () => { if (E.state === 'stopping') { const v = dying(E.spin / idle); assert.ok(v <= last && v >= 0); last = end = v; } }); assert.equal(E.state, 'still'); assert.ok(end < 0.05, String(end)); });

test('a bang is new at the very moment it sounds, and the foot and the burn move between two points', () => {
  const m = (foot, burn, n) => ({ foot, burn, bang: { n, loud: n ? 0.7 : 0 } }), marks = [[1, 8000, 'running', m(1, 0, 0)], [1.02, 8000, 'running', m(0.5, 1, 1)], [1.04, 7000, 'running', m(0, 1, 1)]];
  assert.equal(heardAt(marks, 1.019).bang.n, 0); assert.deepEqual(heardAt(marks, 1.02).bang, { n: 1, loud: 0.7 }); assert.ok(Math.abs(heardAt(marks, 1.01).foot - 0.75) < 1e-6); assert.ok(Math.abs(heardAt(marks, 1.01).burn - 0.5) < 1e-6); });
test('a short sound begins where it strikes, and silence is left as it is', () => { const x = new Float32Array(4000); x[2000] = 1; x[2001] = -0.8; const y = struck(x, 44100); assert.ok(y.findIndex((v) => v === 1) <= 0.003 * 44100); assert.equal(struck(new Float32Array(10), 44100).length, 10); assert.equal(struck(new Float32Array(0), 44100).length, 0); });

test('the made voice has no cylinder in it: nothing in it repeats slower than a motor hums, and every loop meets itself', () => {
  const v = electricVoice(says('electric')); assert.deepEqual(v.layers, []); assert.equal(Object.keys(v.pops).length, 0); assert.deepEqual(new Set(v.spool.map((l) => l.sample)), new Set(v.pcm.map((p) => p.index))); assert.equal(v.range.top, 12000);
  for (const { index, data } of v.pcm) { let most = 0, all = 0; for (let i = 1; i < data.length; i++) { most = Math.max(most, Math.abs(data[i] - data[i - 1])); all += data[i] ** 2; } assert.ok(all > 0 && Math.abs(data[0] - data.at(-1)) <= most * 1.01, `${index}: a step at its seam`); }
  for (const { data } of v.pcm.slice(0, 2)) { const h = 441, env = []; for (let o = 0; o + h <= data.length; o += h) { let a = 0; for (let i = 0; i < h; i++) a += data[o + i] ** 2; env.push(Math.sqrt(a / h)); } assert.ok(Math.max(...env) < 1.1 * Math.min(...env), 'its loudness beats'); } });
