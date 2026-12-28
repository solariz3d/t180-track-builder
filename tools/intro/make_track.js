// tools/intro/make_track.js: THE TRACK THE INTRO DRIVES, made in the builder's own core (src/core) and written down for the hub: node tools/intro/make_track.js
//
// One stretch: left, right, a rise, left, right, a fall. Every left has its right, so it ends the way it began, only farther on: laid end to end it never stops. Written every STEP
// metres: where the road's middle is, which way its left and its up point, its width and its cup, all as the core has them; the hub bends the cross-section from those
// (app/home/intro/road.js), as cupProfile does.
'use strict';
const fs = require('fs'), path = require('path');
const { extend } = require('../../src/core/extend.js'), D = require('../../src/core/document.js'), A = require('../../src/core/adapter.js');
const STEP = 2, RAD = Math.PI / 180, OUT = path.join(__dirname, '../../app/home/intro/track.js');
const REST = { c: 46, w: 21 }, ROUND = { c: 66, w: 24 };

function makeDoc() {
  let doc = extend(D.createDoc('intro'), { length: 40, first: { ...REST }, targets: { c: REST.c, w: REST.w } });
  const go = (length, targets, transition = length) => { doc = extend(doc, { length, transition, targets: { kh: 0, kv: 0, phi: 0, ...REST, ...targets } }); };
  const bend = (way, r, hold, ramp) => { go(ramp + hold, { kh: way / r, phi: -way * 34 * RAD, ...ROUND }, ramp); go(ramp, {}); };
  const hill = (way) => { for (const k of [1, 0, -1, 0]) go(20, { kv: k * way / 150 }); };
  bend(1, 78, 70, 80); bend(-1, 78, 70, 80); hill(1); bend(1, 66, 34, 70); bend(-1, 66, 34, 70); hill(-1);
  return doc;
}
/** Along the road every STEP m: { p, L, U, w, c }, and the last one, which is the first of the next stretch. */
function samplesOf(doc) {
  const { segments, path: way } = A.toPath(doc, { cupRuns: false }), out = [], S = way.samples, n = Math.round(way.lengthM / STEP);
  const starts = []; let at = 0; for (const s of segments) { starts.push(at); at += s.length; }
  let i = 0, piece = 0, from = 0;
  for (let k = 0; k <= n; k++) {
    const s = k * way.lengthM / n; while (i < S.length - 1 && S[i + 1].s <= s + 1e-6) i++;
    while (piece < doc.pieces.length - 1 && s > from + doc.pieces[piece].length + 1e-9) from += doc.pieces[piece++].length;
    const P = doc.pieces[piece], q = S[i]; out.push({ p: [...q.pos], L: [...q.L], U: [...q.U], T: [...q.T], w: D.channelValue(P, 'w', s - from), c: D.channelValue(P, 'c', s - from) });
  }
  return { samples: out, length: way.lengthM };
}
function check({ samples }) {
  const a = samples[0], b = samples[samples.length - 1], off = Math.max(...['L', 'U'].flatMap((k) => a[k].map((v, i) => Math.abs(v - b[k][i]))), Math.abs(a.w - b.w), Math.abs(a.c - b.c) / 57);
  if (off > 1e-3) throw new Error(`the stretch does not end the way it began: off by ${off}`);
  return { off, step: b.p.map((v, i) => v - a.p[i]) };
}
if (require.main === module) {
  const doc = makeDoc(), t = samplesOf(doc), { off, step } = check(t), n = t.samples.length, f = new Float32Array(n * 11);
  t.samples.forEach((s, i) => f.set([...s.p, ...s.L, ...s.U, s.w, s.c * RAD], i * 11));
  fs.writeFileSync(OUT, `// app/home/intro/track.js: made by tools/intro/make_track.js in the builder's own core; not written by hand. One stretch of ${Math.round(t.length)} m; what the numbers are: road.js.\n(function (root) { const t = { length: ${t.length}, n: ${n}, data: '${Buffer.from(f.buffer).toString('base64')}' }; if (typeof module !== 'undefined' && module.exports) module.exports = t; else root.T180IntroTrack = t; })(typeof self !== 'undefined' ? self : this);\n`);
  const hi = Math.max(...t.samples.map((s) => s.p[1])), lo = Math.min(...t.samples.map((s) => s.p[1]));
  console.log(`${n} rows, ${t.length} m, ends the way it began to ${off.toExponential(1)}, ${step.map((v) => v.toFixed(1))} m farther on, ${lo.toFixed(1)} to ${hi.toFixed(1)} m high, ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
}
module.exports = { makeDoc, samplesOf, check };
