// hub-sound-wind.test.js: node --test app/test/hub-sound-wind.test.js. The desert's wind (app/home/world/sound/wind.js): what nobody would hear in time. A hole or a jump
// where one piece ends and the next begins, wind behind another page or a race, a file that is not what wind.json says. No sound is made: a clock that is moved by hand,
// and gains that remember what they were told.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const Wind = require('../home/world/sound/wind.js'), DIR = path.join(__dirname, '../home/world/sound/wind'), index = JSON.parse(fs.readFileSync(path.join(DIR, 'wind.json'), 'utf8'));
const settled = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };

function clock() {
  const ctx = { currentTime: 0, state: 'suspended', sources: [], resume() { ctx.state = 'running'; return Promise.resolve(); }, suspend() { ctx.state = 'suspended'; return Promise.resolve(); }, close() { ctx.state = 'closed'; } };
  const param = (value) => { const told = []; return { told, value, setValueAtTime: (v, t) => told.push({ t, v }), linearRampToValueAtTime: (v, t) => told.push({ t, v, ramp: true }), setValueCurveAtTime: (c, t, d) => told.push({ t, curve: c, d }), setTargetAtTime(v, t) { this.goal = v; told.push({ t, v, goal: true }); }, cancelScheduledValues() {} }; };
  const node = (extra) => ({ to: [], connect(n) { this.to.push(n); }, disconnect() { this.to = []; }, ...extra });
  ctx.createGain = () => node({ gain: param(1) }); ctx.createBiquadFilter = () => node({ frequency: param(350), Q: param(1) }); ctx.destination = node({});
  ctx.createBufferSource = () => { const s = node({ start(t, at, d) { Object.assign(s, { t, at, d }); ctx.sources.push(s); }, stop() { s.stopped = true; } }); return s; }; return ctx;
}
// what a gain was at a time, by what it was told
const at = (p, t) => { let v = 0, last = null; for (const e of p.told) { if (e.curve) { if (t >= e.t) v = t >= e.t + e.d ? e.curve[32] : (() => { const x = (t - e.t) / e.d * 32, i = Math.min(31, Math.floor(x)); return e.curve[i] + (e.curve[i + 1] - e.curve[i]) * (x - i); })(); continue; }
  if (e.ramp) { if (t >= e.t) v = e.v; else if (last && t >= last.t) v = last.v + (e.v - last.v) * (t - last.t) / (e.t - last.t); } else if (t >= e.t) v = e.v; last = e; } return v; };

test('for an hour a layer has no hole and no jump, and one round lies over the end of the last', async () => {
  for (const [kind, n] of [['day', 0], ['day', 1], ['night', 0], ['night', 1]]) { const ctx = clock(), part = Wind.roundsOf(index[kind].seconds)[n], into = ctx.createGain(), asked = [], all = [];
    const l = Wind.layer({ ctx, index, piece: async (k, i) => { asked.push(i); return { i }; } }, kind, part, into, () => 0.37); const START = 8;
    for (let t = 0; t < 3600; t += 1.5) { ctx.currentTime = t; await l.look(); }
    for (const s of ctx.sources) { const g = s.to[0], r = g.to[0]; all.push({ s, g, r }); }
    const pieces = index[kind].at.length - 1; assert.ok(asked.every((i) => i >= 0 && i < pieces), 'a piece that is not in the file');
    for (let t = START; t < 3500; t += 0.37) { const by = new Map(); for (const { s, g, r } of all) if (t >= s.t && t < s.t + s.d) { const w = at(g.gain, t), from = s.buffer.i * index.piece + s.at + t - s.t; if (!by.has(r)) by.set(r, { w: 0, from: [] }); const q = by.get(r); q.w += w; q.from.push(from); }
      let power = 0; for (const [r, q] of by) { assert.ok(Math.abs(q.w - 1) < 0.01 || at(r.gain, t) < 0.12, `${kind} ${n} at ${t.toFixed(1)}: the pieces add up to ${q.w}`); assert.ok(Math.max(...q.from) - Math.min(...q.from) < 1e-6, `${kind} ${n} at ${t.toFixed(1)}: two pieces say different things`); power += at(r.gain, t) ** 2; }
      assert.ok(Math.abs(power - 1) < 0.03, `${kind} ${n} at ${t.toFixed(1)}: loudness ${power}`); } }
});

function hub(day = 1) {
  const S = { edge: 45, ceil: 7.4, deckY: 7.85 }, ctx = clock(), h = { ctx, day, opened: 0 };
  h.wind = Wind.makeWind({ S, day: () => h.day, volume: () => 0.5, open: async () => { h.opened++; return { ctx, index, piece: async (k, i) => ({ k, i }) }; } }); return h;
}
test('nothing is opened before the world stands, and it is silent behind another page and once the hub is closed', async () => {
  const h = hub(); h.wind.here(true); await settled(); assert.equal(h.opened, 0, 'the opening waits for no wind');
  h.wind.start(); await settled(); assert.equal(h.opened, 1); assert.ok(h.wind.sounding()); const { out } = h.wind.room(); assert.equal(out.hush.gain.goal, 1); assert.ok(h.ctx.sources.length >= 2, 'two layers');
  h.wind.here(false); assert.equal(out.hush.gain.goal, 0); assert.ok(!h.wind.sounding()); await new Promise((r) => setTimeout(r, 300)); assert.equal(h.ctx.state, 'suspended', 'and nothing is worked on');
  h.wind.here(true); assert.equal(out.hush.gain.goal, 1); h.wind.volume(0); assert.ok(!h.wind.sounding(), 'a slider at nothing puts it to sleep'); h.wind.volume(0.5); assert.ok(h.wind.sounding());
  h.wind.dispose(); assert.equal(out.hush.gain.goal, 0); await new Promise((r) => setTimeout(r, 300)); assert.equal(h.ctx.state, 'closed');
});
test('left while it was being fetched, it stays silent', async () => { const h = hub(); h.wind.here(true); h.wind.start(); h.wind.here(false); await settled(); assert.ok(!h.wind.sounding()); assert.equal(h.ctx.sources.length, 0); h.wind.dispose(); });

test('by day only the day\'s, by night only the night\'s, at dusk both and no louder', async () => {
  assert.deepEqual(Wind.mixOf(1), [1, 0]); assert.deepEqual(Wind.mixOf(0), [0, 1]); for (const d of [0.1, 0.5, 0.9]) { const [a, b] = Wind.mixOf(d); assert.ok(a > 0 && b > 0 && Math.abs(a * a + b * b - 1) < 1e-9); }
  for (const [d, k] of [[1, 'day'], [0, 'night']]) { const h = hub(d); h.wind.here(true); h.wind.start(); await settled(); assert.deepEqual([...new Set(h.ctx.sources.map((s) => s.buffer.k))], [k]); h.wind.dispose(); }
});
test('it is quieter in the hall than outside it and on its roof', () => { const S = { edge: 45, ceil: 7.4, deckY: 7.85 }; assert.equal(Wind.hallOf([10, 1.7, 5], S), 1); assert.equal(Wind.hallOf([200, 1.7, 0], S), 0); assert.equal(Wind.hallOf([10, 12, 5], S), 0); });

test('the files are what wind.json says, each piece an Ogg of its own, under 6 MB together, with maker and licence beside them', () => {
  let all = 0; const told = fs.readFileSync(path.join(DIR, 'sources.txt'), 'utf8'); for (const k of ['day', 'night']) { const { file, at: from, seconds } = index[k], b = fs.readFileSync(path.join(DIR, file)); all += b.length;
    assert.equal(from.at(-1), b.length); assert.equal(from.length - 1, Math.ceil(seconds / index.piece)); for (const o of from.slice(0, -1)) assert.equal(b.toString('latin1', o, o + 4), 'OggS'); assert.ok(told.includes(file)); }
  assert.ok(all < 6e6, `${all}`); assert.match(told, /Public Domain Mark 1\.0/);
});
