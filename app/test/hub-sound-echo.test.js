// hub-sound-echo.test.js: node --test app/test/hub-sound-echo.test.js. The hub's echo (app/home/world/sound/places.js, echo.js) for 1, 14 and 30 cars: the
// ring, the spiral, the roof and outside sound different, nothing jumps on the way between them, and what makes the echo rings as long as it is told, moves
// and cuts without a click or a bend in pitch, and dies away. Nothing here plays: every sound is numbers in memory.
// HUB_SIZES: another address for hub/sizes.js, for a copy of these files that stands without the rest of the app.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const FS = 48000, NS = [1, 14, 30], ECHO = path.join(__dirname, '../home/world/sound/echo.js');
// what an ear can just tell apart, as ISO 3382-1 has it for a hall: 5 % of the time it rings, 1 dB of level
const JND = { rt: 1.05, dB: 1 };
let Z, P, E;
test.before(async () => { Z = await import(process.env.HUB_SIZES || '../home/world/hub/sizes.js'); P = await import('../home/world/sound/places.js'); E = await import('../home/world/sound/echo.js'); });

const dB = (x) => 20 * Math.log10(Math.max(x, 1e-12)), polar = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)], EAR = 1.6;
const spots = (S) => { const Q = S.spiral; return { ring: polar(S.rr, S.bays[0], EAR), spiral: polar(Q.rc, Q.a0 + Math.PI, Q.y(Q.turn / 2) + EAR), roof: polar((S.ring.r1 + S.edgeR) / 2, 1, S.deckY + EAR), outside: polar(S.edge + 30, S.gate.a, S.sand + EAR) }; };
const pairs = (o) => Object.keys(o).flatMap((a) => Object.keys(o).filter((b) => b !== a).map((b) => [a, b]));

test('ring, spiral, roof and outside differ by more than an ear can miss', (t) => { for (const N of NS) { let least = [99, '']; const S = Z.hubSizes(N), at = Object.fromEntries(Object.entries(spots(S)).map(([k, p]) => [k, P.placeAt(p, S)]));
  for (const [a, b] of pairs(at)) { const rt = Math.max(at[a].rt[1] / at[b].rt[1], at[b].rt[1] / at[a].rt[1]), lv = Math.abs(dB(at[a].level) - dB(at[b].level));
    const steps = Math.max(Math.log(rt) / Math.log(JND.rt), lv / JND.dB); if (steps < least[0]) least = [steps, `${a} and ${b}, rt x${rt.toFixed(2)}, ${lv.toFixed(1)} dB`];
    assert.ok(rt > JND.rt ** 3 || lv > 3 * JND.dB, `${N} cars, ${a} and ${b}: the ring's length differs ${rt.toFixed(2)} times and the level ${lv.toFixed(1)} dB`); }
  t.diagnostic(`${N} cars, the two most alike: ${least[1]}: ${least[0].toFixed(1)} times what an ear can just tell`); } });

// the walk: across the ring to the way in, up the spiral, off it over the roof, over the rim and down on to the sand; and the other way out, through the gate
function walks(S) {
  const Q = S.spiral, out = [], to = (pts, q) => { const p = pts.at(-1), n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 0.1); for (let i = 1; i <= n; i++) pts.push(p.map((c, k) => c + (q[k] - c) * i / n)); };
  const A = [polar(S.rr, S.wayIn.a, EAR)]; to(A, polar(Q.rc, S.wayIn.a, EAR)); to(A, polar(Q.rc, Q.a0, Q.y(0) + EAR));
  { const n = Math.ceil(Q.turn / 0.099); for (let i = 1; i <= n; i++) { const s = Q.turn * i / n; A.push(polar(Q.rc, Q.a0 + s / Q.rc, Q.y(s) + EAR)); } }
  { const a = Q.landing.a, d = [-Math.sin(a), Math.cos(a)], p = polar(Q.rc, a, S.deckY + EAR); to(A, p); to(A, [p[0] + d[0] * (S.edge - 2), p[1], p[2] + d[1] * (S.edge - 2)]); }
  { const p = A.at(-1), r = Math.hypot(p[0], p[2]), k = (q) => [p[0] * q / r, p[2] * q / r], up = S.lower.y0 + S.lower.h + EAR; let q = k(S.lower.r0 + 1); to(A, [q[0], up, q[1]]); q = k(S.lower.r1 + 1); to(A, [q[0], up, q[1]]); to(A, [q[0], S.sand + EAR, q[1]]); q = k(S.flatR); to(A, [q[0], S.sand + EAR, q[1]]); q = k(S.flatR + 300); to(A, [q[0], 40, q[1]]); }
  const B = [polar(0.5, S.gate.a, EAR)]; to(B, polar(S.flatR, S.gate.a, S.sand + EAR));
  const D = [polar(4, 0.4, EAR)]; to(D, polar(4, 0.4, 30)); to(D, polar(S.edge + 40, 0.4, 30)); to(D, polar(S.edge + 40, 0.4, 0.5));   // a camera: up through the opening, over the roof and down outside
  out.push(['ring, spiral, roof, outside', A], ['the middle out through the gate', B], ['a camera up through the opening and over', D]); return out;
}
test('no value jumps along a walk in 0.1 m steps', (t) => { for (const N of NS) { const S = Z.hubSizes(N); for (const [name, pts] of walks(S)) {
  let p = null, w = { rt: 1, dB: 0, pre: 0, bright: 1 }, all = 0;
  for (const at of pts) { const q = P.placeAt(at, S); assert.ok([...q.rt, q.level, q.pre, q.bright].every((x) => Number.isFinite(x) && x >= 0), `${N} cars, ${name}: a value is not a number at ${at}`);
    if (p) { for (let b = 0; b < 3; b++) w.rt = Math.max(w.rt, q.rt[b] / p.rt[b], p.rt[b] / q.rt[b]); w.dB = Math.max(w.dB, Math.abs(dB(q.level) - dB(p.level))); w.pre = Math.max(w.pre, Math.abs(q.pre - p.pre)); w.bright = Math.max(w.bright, q.bright / p.bright, p.bright / q.bright); } p = q; all++; }
  t.diagnostic(`${N} cars, ${name}, ${all} points: largest step rt x${w.rt.toFixed(4)}, level ${w.dB.toFixed(3)} dB, pre ${(w.pre * 1000).toFixed(2)} ms, bright x${w.bright.toFixed(4)}`);
  assert.ok(w.rt < JND.rt && w.dB < JND.dB && w.pre < 0.003 && w.bright < JND.rt, `${N} cars, ${name}: a step of 0.1 m can be heard (${JSON.stringify(w)})`); } } });

// ---- the echo itself ----
const render = (e, input, moves = {}, block = 128) => { const L = new Float32Array(input.length), R = new Float32Array(input.length); for (let i = 0; i < input.length; i += block) { for (const k of Object.keys(moves)) if (+k >= i && +k < i + block) e.set(moves[k]); const j = Math.min(input.length, i + block); e.run(input.subarray(i, j), L.subarray(i, j), R.subarray(i, j)); } return [L, R]; };
const sine = (f, s, amp = 0.5) => Float32Array.from({ length: Math.round(s * FS) }, (_, i) => amp * Math.sin(2 * Math.PI * f * i / FS) * Math.min(1, i / (0.05 * FS)));
// one band out of a sound, two poles each way; then the fall of what is still to come, -5 to -35 dB, as a time for 60
function fallTime(x, f0) { const w = 2 * Math.PI * f0 / FS, al = Math.sin(w) / (2 * 1.4), a0 = 1 + al, c = [al / a0, -2 * Math.cos(w) / a0, (1 - al) / a0]; let y = Float64Array.from(x);
  for (let k = 0; k < 2; k++) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; y = y.map((v) => { const o = c[0] * (v - x2) - c[1] * y1 - c[2] * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; return o; }); }
  let s = 0; const left = new Float64Array(y.length); for (let i = y.length - 1; i >= 0; i--) { s += y[i] * y[i]; left[i] = s; } const at = (d) => left.findIndex((v) => v < s * 10 ** (d / 10)); return 2 * (at(-35) - at(-5)) / FS; }

test('an impulse falls 60 dB in the time it was given, in each band', (t) => { for (const rt of [[0.4, 0.4, 0.3], [1.2, 1.1, 0.7], [2.6, 2.4, 1.1], [4, 3.5, 1.5]]) { const e = E.makeEcho(FS); e.set({ rt, level: 0.3, pre: 0.03, bright: 0.8 });
  const x = new Float32Array(Math.ceil(FS * (rt[0] * 1.6 + 0.3))); x[0] = 1; const [L] = render(e, x), got = [250, 1000, 4000].map((f) => fallTime(L, f)); t.diagnostic(`asked ${rt.join(' ')} s, got ${got.map((g) => g.toFixed(2)).join(' ')}`);
  got.forEach((g, b) => assert.ok(Math.abs(g / rt[b] - 1) < 0.1, `band ${b}: asked ${rt[b]} s, got ${g.toFixed(3)}`)); } });

test('level says how loud a steady sound comes back, however long it rings; pre how long it waits', () => {
  let s = 7; const noise = Float32Array.from({ length: 6 * FS }, () => ((s = Math.imul(s, 1103515245) + 12345 >>> 0) / 4294967296 - 0.5) * 0.5), band = (x) => { let a = 0, b = 0, m = 0; for (let i = 0; i < x.length; i++) { a += 0.19 * (x[i] - a); b += 0.077 * (a - b); if (i > 4 * FS) m += (a - b) ** 2; } return m; };
  for (const rt of [0.4, 1.5, 3]) { const e = E.makeEcho(FS); e.set({ rt: [rt, rt, rt], level: 0.2, pre: 0.05, bright: 1 }); const [L, R] = render(e, noise), got = dB(Math.sqrt((band(L) + band(R)) / band(noise)) / 0.2); assert.ok(Math.abs(got) < 1.5, `${rt} s: ${got.toFixed(2)} dB off its level`); }
  for (const pre of [0.05, 0.2]) { const e = E.makeEcho(FS); e.set({ rt: [1, 1, 1], level: 0.2, pre, bright: 1 }); const x = new Float32Array(FS / 2); x[0] = 1; const first = render(e, x)[0].findIndex((v) => v !== 0) / FS; assert.ok(Math.abs(first - pre) < 0.001, `asked ${pre} s, began at ${first.toFixed(4)}`); } });

// a click, or a bend in pitch: with one steady tone going in, sound anywhere but round that tone. A window of 0.34 s slid over the move, a slow bell so that the
// tone's own swell stays near it; the loudest of the frequencies more than 60 Hz off the tone, against the tone
const TONE = 440, WIN = 16384;
function stray(x, from, to) { const bell = Float64Array.from({ length: WIN }, (_, i) => { const p = 2 * Math.PI * i / WIN; return 0.35875 - 0.48829 * Math.cos(p) + 0.14128 * Math.cos(2 * p) - 0.01168 * Math.cos(3 * p); });
  const power = (o, f) => { const c = 2 * Math.cos(2 * Math.PI * f / FS); let a = 0, b = 0; for (let i = 0; i < WIN; i++) { const q = x[o + i] * bell[i] + c * a - b; b = a; a = q; } return Math.sqrt(Math.max(0, a * a + b * b - c * a * b)); };
  const offs = [-160, -110, -60, 60, 110, 160, 260, 460, 960, 2560, 5560, 9560]; let worst = 0, tone = 0; for (let o = from; o + WIN <= to; o += 4096) { tone = Math.max(tone, power(o, TONE)); for (const d of offs) worst = Math.max(worst, power(o, TONE + d)); } return dB(worst / tone); }
const LIMIT = -60;                             // dB: a sound halved in one sample reads over -54 and a slid delay over -40 (the next test holds the measure to that)

test('the measure hears a click and a slid delay', () => { const x = sine(TONE, 2), cut = x.map((v, i) => (i < FS + 27 ? v : v * 0.5)), slid = x.map((_, i) => { const d = 480 + 1920 * Math.min(1, Math.max(0, (i - FS) / (0.25 * FS))), k = Math.floor(i - d); return k < 1 ? 0 : x[k] + (x[k + 1] - x[k]) * (i - d - k); });
  const a = [x, cut, slid].map((y) => stray(y, FS / 2, 2 * FS)); assert.ok(a[0] < -90, `a tone alone reads ${a[0].toFixed(1)} dB`); assert.ok(a[1] > LIMIT + 6, `a halving in one sample reads ${a[1].toFixed(1)} dB`); assert.ok(a[2] > LIMIT + 20, `a slid delay reads ${a[2].toFixed(1)} dB`); });

test('a cut between any two places, both ways, while a tone runs: no click and no bend in pitch', (t) => { const x = sine(TONE, 2.2); let worst = [-999, ''];
  for (const N of NS) { const S = Z.hubSizes(N), at = spots(S); for (const [a, b] of pairs(at)) { const e = E.makeEcho(FS); e.set(P.placeAt(at[a], S)); const [L, R] = render(e, x, { [FS]: P.placeAt(at[b], S) });
    for (const y of [L, R]) { const q = stray(y, FS - WIN + 4096, x.length); if (q > worst[0]) worst = [q, `${N} cars, ${a} to ${b}`]; } } }
  t.diagnostic(`the loudest stray sound: ${worst[0].toFixed(1)} dB under the tone's own echo (${worst[1]})`); assert.ok(worst[0] < LIMIT, `${worst[1]}: ${worst[0].toFixed(1)} dB`); });

test('walking the whole way while a tone runs: no click', (t) => { const S = Z.hubSizes(14), pts = walks(S)[0][1], e = E.makeEcho(FS), secs = 8, x = sine(TONE, secs), moves = {}, frames = secs * 60; e.set(P.placeAt(pts[0], S));
  for (let f = 1; f < frames; f++) moves[Math.round(f * FS / 60)] = P.placeAt(pts[Math.floor(f / frames * pts.length)], S);   // far faster than a person: a camera's flight
  const [L] = render(e, x, moves), q = stray(L, FS / 2, x.length); t.diagnostic(`${(pts.length / 10 / secs).toFixed(0)} m/s: ${q.toFixed(1)} dB`); assert.ok(q < LIMIT, `${q.toFixed(1)} dB`); });

test('the output stays finite and dies away, whatever is played in or asked for', () => { const S = Z.hubSizes(14), at = Object.values(spots(S)).map((p) => P.placeAt(p, S)), e = E.makeEcho(FS), x = new Float32Array(12 * FS); let s = 3;
  for (let i = 0; i < 2 * FS; i++) x[i] = ((s = Math.imul(s, 1103515245) + 12345 >>> 0) / 4294967296 - 0.5) * 2; x[FS] = NaN; x[FS + 1] = Infinity;
  e.set(at[0]); const moves = {}; for (let f = 1; f < 100; f++) moves[f * 960] = at[f % at.length]; moves[50 * 960] = { rt: [NaN, 1e9, -1], level: NaN, pre: Infinity, bright: -3 }; moves[51 * 960] = null; moves[2 * FS] = at[0];
  const [L, R] = render(e, x, moves, 100); assert.ok(L.every(Number.isFinite) && R.every(Number.isFinite), 'a sample is not a number'); const peak = (y, a, b) => { let m = 0; for (let i = a; i < b; i++) m = Math.max(m, Math.abs(y[i])); return m; };
  assert.ok(peak(L, 0, 2 * FS) < 2, 'it swells'); assert.ok(peak(L, 0, 2 * FS) > 0.005, 'there is no echo to die away'); assert.ok(peak(L, 11 * FS, 12 * FS) < 1e-5 && peak(R, 11 * FS, 12 * FS) < 1e-5, `it still sounds at ${peak(L, 11 * FS, 12 * FS)}`); });

test('any block length gives the same sound', () => { const x = sine(300, 0.5), p = { rt: [2, 2, 1], level: 0.3, pre: 0.02, bright: 0.7 }, one = (n) => { const e = E.makeEcho(FS); e.set(p); return render(e, x, {}, n)[0]; }; assert.deepEqual(one(128), one(37)); });

test('echo.js is one plain file, and a worklet where there can be one', async () => { const text = fs.readFileSync(ECHO, 'utf8').replace(/\/\/.*$/gm, ''); for (const bad of [/\bimport\b/, /\beval\b/, /\bnew\s+Function\b/, /\bFunction\s*\(/, /\bblob:|\bdata:/, /\brequire\s*\(/]) assert.ok(!bad.test(text), `it holds ${bad}`);
  let made = null; const G = globalThis; G.registerProcessor = (name, K) => { made = { name, K }; }; G.AudioWorkletProcessor = class { constructor() { this.port = { onmessage: null }; } }; G.sampleRate = FS;
  try { await import('../home/world/sound/echo.js?worklet'); assert.equal(made && made.name, 'hub-echo'); const k = new made.K(), out = [new Float32Array(128), new Float32Array(128)], x = new Float32Array(128).fill(0.5);
    k.port.onmessage({ data: { rt: [1, 1, 1], level: 0.5, pre: 0, bright: 1 } }); let on = false, heard = 0; for (let i = 0; i < 40; i++) { on = k.process([[x]], [out]); heard = Math.max(heard, Math.abs(out[0][0])); } assert.ok(on && heard > 0, 'the worklet gives no sound'); assert.equal(k.process([[]], [out]), true, 'nothing plugged in'); k.port.onmessage({ data: null }); assert.equal(k.process([[]], [out]), false, 'it is let go'); }
  finally { delete G.registerProcessor; delete G.AudioWorkletProcessor; delete G.sampleRate; } });

test('the cost: seconds worked for a second of sound, the worst block, and placeAt', (t) => { const S = Z.hubSizes(30), at = Object.values(spots(S)).map((p) => P.placeAt(p, S)), e = E.makeEcho(FS), x = sine(TONE, 128 / FS), l = new Float32Array(128), r = new Float32Array(128), n = 5 * 375, took = [];
  for (let i = 0; i < n + 750; i++) { const t0 = performance.now(); if (i % 6 === 0) e.set(at[Math.floor(i / 60) % 4]); e.run(x, l, r); if (i >= 750) took.push(performance.now() - t0); }
  const all = took.reduce((a, b) => a + b, 0), order = took.slice().sort((a, b) => a - b), p0 = performance.now(); let k = 0; for (let i = 0; i < 1e5; i++) k += P.placeAt([i % 70, 1.6, 3], S).level; const each = (performance.now() - p0) / 1e5;
  t.diagnostic(`${(all / 5).toFixed(2)} ms for a second of sound (${(all / 500).toFixed(3)} ms for 10 ms); a block of 128: middle ${order[n >> 1].toFixed(4)} ms, worst ${order.at(-1).toFixed(3)} ms of 2.7; placeAt ${(each * 1000).toFixed(2)} us`);
  assert.ok(order[n >> 1] < 0.27, 'the middle block takes over a tenth of its time'); assert.ok(each < 0.05 && k > 0, 'placeAt is slow'); });
