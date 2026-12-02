// export-apron-tunable.test.js: node --test app/test/export-apron-tunable.test.js. D680 (the user, 2026-11-29 01:10: "it comes normal how it is, but then can be
// tweaked in different ways from there, from how much room is on the edge for it to catch a tire like how it does now, to even how thick the bottom underside is"):
// Track ▸ Edge apron's SLOPE and UNDERSIDE DEPTH beside its width. The shell sets each as one undo step; every export the page makes reads them, on the page and in the
// export's own process; a track that never set them exports byte for byte as before; the pass-clearance guard measures with them; the help line says when a setting
// gives up the D563 wheel (exo_memory/handback/p-d563-wheel-under-O_2026-10-30.md: 0.86 m past the edge, the apron under it within 0.1 m).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const MI = require('../menubar/items.js');
const C = require('../core/coreshell.js');
const D = require('../../src/core/document.js');
const AP = require('../../src/export/apron.js');
const FW = require('../../src/export/fromwords.js');
const EJ = require('../export/exportjob.js');
const { extend } = require('../../src/core/extend.js');
const { extendTurnBy } = require('../../src/core/turnby.js');
const { close } = require('../../src/core/close.js');
const { makeExporter } = require('../export/export.js');
const { loadCjs } = require('../lib/cjs.js');

const REPO = path.resolve(__dirname, '..', '..'), get = async (p) => fs.readFileSync(path.join(REPO, p), 'utf8');
const R = 180, Q = (Math.PI * R) / 2, TURN = 1 / R, DEG = Math.PI / 180;
function lap(name) {
  let d = extend(D.createDoc(name), { length: 300, family: 'bowl' });
  for (let i = 0; i < 4; i++) d = extend(d, { length: Q, transition: 40, targets: { kh: TURN } });
  d = extend(d, { length: 60, transition: 40, targets: { kh: 0 } });
  const r = close(d, { edited: [0] }); assert.equal(r.converged, true, r.report); return r.doc;
}
const LAP = lap('Apron Lap');
const kn5Of = (out) => Buffer.from(out.folders[0].files.find((f) => f.path.endsWith('.kn5')).bytes);
let exporter;
const shellWith = async (d) => { exporter = exporter || await makeExporter(get); const sh = await C.createCoreShell({ exporter, autosaveMs: 0 }); sh.adopt(d); return sh; };
const present = (sh) => sh.getState().history.present;
// every mesh of the scene the kn5 is written from, by name: { name: [material, positions, normals, uvs, indices] as one Buffer }
function nodesOf(sh) {
  const [segs, meta, o] = sh.exportArgs({}), r = FW.buildFromSegments(segs, meta, o), out = new Map();
  const walk = (n) => { if (n.type === 'mesh') out.set(n.name, Buffer.concat([Buffer.from(String(n.material)), ...[n.positions, n.normals, n.uvs, n.indices].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))])); for (const c of n.children || []) walk(c); };
  walk(r.acScene.root); return out;
}
const kind = (n) => (/^1(ROAD|GRIP\d{3})_APRON_/.test(n) ? 'plank' : /SKIN/.test(n) ? 'skin' : /APRON/.test(n) ? 'apronOther' : 'other');
function changed(a, b) { const o = { plank: 0, skin: 0, apronOther: 0, other: 0, plankSame: 0, skinSame: 0, otherSame: 0 }; for (const [n, v] of a) { const k = kind(n); if (!b.has(n) || !b.get(n).equals(v)) o[k]++; else if (o[`${k}Same`] !== undefined) o[`${k}Same`]++; } return o; }

test('the shell sets the slope and the depth as one undo step each; a value out of range is refused in words and nothing changes', async () => {
  const sh = await shellWith(LAP);
  assert.equal(sh.edgeApronSlope(), 25, 'a track that never set it reads the default'); assert.equal(sh.undersideDepth(), 1.5);
  const past = sh.getState().history.past.length;
  // the values sit inside the measured ranges (slope 25-35°, depth 1.2-1.5 m; src/core/document.js); they were 20° and 2 m before the sweep measured them
  sh.setEdgeApronSlope(30);
  assert.equal(present(sh).edgeApronSlopeDeg, 30); assert.equal(sh.edgeApronSlope(), 30); assert.equal(sh.getState().history.past.length, past + 1, 'one step');
  sh.setUndersideDepth(1.3);
  assert.equal(present(sh).undersideDepthM, 1.3); assert.equal(sh.undersideDepth(), 1.3); assert.equal(sh.getState().history.past.length, past + 2, 'one step');
  sh.setUndersideDepth(1.3); assert.equal(sh.getState().history.past.length, past + 2, 'the same value again is no step');
  sh.undo(); assert.equal(present(sh).undersideDepthM, undefined, 'one Ctrl+Z takes the depth back'); assert.equal(present(sh).edgeApronSlopeDeg, 30, 'and only the depth');
  sh.undo(); assert.equal(present(sh).edgeApronSlopeDeg, undefined, 'the next takes the slope back');
  const before = present(sh);
  assert.match(sh.setEdgeApronSlope(D.APRON_SLOPE_MAX_DEG + 1).message, /edge apron's slope must be from/); assert.equal(present(sh), before);
  assert.match(sh.setUndersideDepth(D.UNDERSIDE_MAX_M + 1).message, /underside's depth must be from/); assert.equal(present(sh), before);
});

test('the export reads them: a track set to today\'s values is byte for byte one that never set them; a slope moves only the planks, a depth only the underside', async () => {
  const old = await shellWith(LAP), same = await shellWith(D.setUndersideDepth(D.setEdgeApronSlope(LAP, 25), 1.5));
  assert.equal(old.exportArgs({})[2].edgeApronSlopeDeg, undefined, 'no field: the exporter\'s own default'); assert.equal(old.exportArgs({})[2].undersideDepthM, undefined);
  assert.ok(kn5Of(old.buildExport({})).equals(kn5Of(same.buildExport({}))), 'no fields and today\'s values are the same kn5');
  const n0 = nodesOf(old);
  const s = changed(n0, nodesOf(await shellWith(D.setEdgeApronSlope(LAP, 30))));
  assert.ok(s.plank > 0 && s.other === 0 && s.otherSame > 0, `a slope of 30 moves the planks and leaves the road: ${JSON.stringify(s)}`);
  const d = changed(n0, nodesOf(await shellWith(D.setUndersideDepth(LAP, 1.3))));
  assert.ok(d.skin > 0 && d.plank === 0 && d.plankSame > 0 && d.other === 0, `a depth of 2 m moves the underside and leaves every physics surface: ${JSON.stringify(d)}`);
});

test('the export\'s own process gets them too: the job carries the slope and the depth, and its kn5 is the page\'s', async () => {
  const sh = await shellWith(D.setUndersideDepth(D.setEdgeApronSlope(LAP, 30), 1.3)), [segments, meta, opts] = sh.exportArgs({});
  const job = JSON.parse(JSON.stringify(EJ.packJob(segments, { ...meta, liftDoc: present(sh) }, opts)));   // as buildExportAsync packs it; what crosses is plain data
  assert.equal(job.opts.edgeApronSlopeDeg, 30); assert.equal(job.opts.undersideDepthM, 1.3);
  const env = await EJ.loadEnv(loadCjs, get);
  assert.ok(kn5Of(EJ.runJob(env, job)).equals(kn5Of(sh.buildExport({}))), 'the same kn5 in its own process as on the page');
});

test('the pass-clearance guard measures with the track\'s depth: a crossing that fits only under a thinner underside is placed, and the default depth set back is refused by name, nothing changing', async () => {
  // REBUILT (D680): the depth's measured range only went thinner (1.2-1.5 m), so no setting could be refused for being deeper (D683: it goes to 3 m now, and the
  // deepest, D.UNDERSIDE_MAX_M, is refused here as 1.5 m is); the second pass of
  // app/test/core-pass-clearance.test.js row 2's crossing, climbing at 1.6° and back, does not fit under today's 1.5 m and does under 1.2 m (measured, 2026-11-29)
  const cross = (doc) => { let d = extendTurnBy(doc, { length: 240, climbDeg: 1.6 }, 135 * DEG); d = extendTurnBy(d, { length: 240, climbDeg: -1.6 }, 135 * DEG); return d; };
  const start = extend(D.createDoc('crossing'), { length: 200, family: 'bowl' });
  const deep = await shellWith(cross(start)); deep.extend({ length: 300 });
  assert.match(deep.getState().message || '', /^PASS_CLEARANCE:/, 'control: under today\'s 1.5 m the crossing is refused');
  const sh = await shellWith(cross(D.setUndersideDepth(start, 1.2))); sh.extend({ length: 300 });
  assert.equal(present(sh).pieces.length, 4, sh.getState().message || 'under 1.2 m it is placed'); assert.equal(sh.undersideDepth(), 1.2);
  const before = present(sh), past = sh.getState().history.past.length;
  sh.setUndersideDepth(D.UNDERSIDE_MAX_M);
  assert.match(sh.getState().message || '', /^PASS_CLEARANCE: too close to another pass of the road/, 'refused by the guard, in its words');
  assert.equal(present(sh), before, 'the same document'); assert.equal(sh.getState().history.past.length, past, 'no undo step');
});

test('Track ▸ Edge apron: Slope and Underside depth beside the width, each showing the track\'s value and its measured range, setting what is typed, showing the kept value when one is refused', async () => {
  const sh = await shellWith(LAP), made = [];
  const doc = { createElement: (tag) => { const e = { tag, children: [], attrs: {}, value: '', textContent: '', append(...c) { this.children.push(...c); }, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(e); return e; } };
  const node = MI.apronField(doc, sh), inputs = made.filter((e) => e.tag === 'input'), [w, s, m] = inputs;
  assert.equal(inputs.length, 3, 'width, slope, depth');
  assert.ok(inputs.every((i) => node.children.includes(i)), 'each a field of the one node');
  assert.equal(w.value, '2'); assert.equal(s.value, '25'); assert.equal(m.value, '1.5');
  assert.equal(s.min, String(D.APRON_SLOPE_MIN_DEG)); assert.equal(s.max, String(D.APRON_SLOPE_MAX_DEG)); assert.equal(m.min, String(D.UNDERSIDE_MIN_M)); assert.equal(m.max, String(D.UNDERSIDE_MAX_M));
  assert.equal(s.attrs['aria-label'], 'edge apron slope from level in degrees');   // the slope is measured from level
  assert.equal(m.attrs['aria-label'], 'underside depth in metres');
  s.value = '30'; s.onchange(); assert.equal(sh.edgeApronSlope(), 30);
  m.value = '1.3'; m.onchange(); assert.equal(sh.undersideDepth(), 1.3);
  s.value = String(D.APRON_SLOPE_MAX_DEG + 5); s.onchange(); assert.equal(sh.edgeApronSlope(), 30, 'refused'); assert.equal(s.value, '30', 'the field shows the slope kept');
  m.value = ''; m.onchange(); assert.equal(sh.undersideDepth(), 1.3, 'a blank is no depth'); assert.equal(m.value, '1.3');
});

test('the help line says in plain words what each knob does and its range, and says when a setting gives up the wheel the default catches; the default does not', async () => {
  const help = (sh) => { const made = []; const doc = { createElement: (tag) => { const e = { tag, children: [], attrs: {}, value: '', textContent: '', append(...c) { this.children.push(...c); }, setAttribute(k, v) { this.attrs[k] = v; } }; made.push(e); return e; } }; const node = MI.apronField(doc, sh); return { made, node, text: made.filter((e) => /apron-help/.test(e.className || '')).map((e) => e.textContent).join(' | ') }; };
  const at = async (d) => help(await shellWith(d)).text, warn = /no longer catches/;
  const t0 = await at(LAP);
  assert.ok(t0.includes(MI.APRON_HELP), 'width 0\'s line stays');
  assert.ok(t0.includes(MI.apronRangeHelp((await shellWith(LAP)).edgeApronLimits())), 'the ranges, in plain words'); assert.match(t0, new RegExp(String(D.APRON_SLOPE_MAX_DEG) + '°')); assert.match(t0, new RegExp(String(D.UNDERSIDE_MAX_M) + ' m'));
  assert.doesNotMatch(t0, warn, 'today\'s apron catches the wheel');
  assert.match(await at(D.setEdgeApronSlope(LAP, Math.min(D.APRON_SLOPE_MAX_DEG, 30))), warn, 'a steeper apron gives it up, and says so');
  assert.match(await at(D.setEdgeApron(LAP, 0.5)), warn, 'an apron narrower than the wheel went gives it up, and says so');
  assert.doesNotMatch(await at(D.setUndersideDepth(LAP, 1.3)), warn, 'the depth does not move what a wheel rides');
  // D683 (the user, 2026-11-30 23:51: "People could make a flat apron on the top of the crest of the banking"): the range line says, always, in plain words, that a
  // flat apron catches no dropping wheel, from the export's own bound (apron.js WHEEL_SLOPE_MIN_DEG, 13.72°, rounded down); and a flat or shallow one says so on its own
  assert.match(t0, /Under 13\.7° the apron does not catch a wheel that drops off the edge: a flat apron is runoff, not a catch\./, 'a flat apron is runoff, in plain words');
  for (const sl of [0, 10, 13.7]) assert.match(await at(D.setEdgeApronSlope(LAP, sl)), /no longer catches[^|]*a flatter one is runoff/, `a ${sl}° apron gives it up, and says so`);
  assert.doesNotMatch(await at(D.setEdgeApronSlope(LAP, 13.8)), warn, 'from 13.8° it catches it');
  // it follows the field: typed in, the line changes at once
  const sh = await shellWith(LAP), h = help(sh), s = h.made.filter((e) => e.tag === 'input')[1];
  s.value = String(Math.min(D.APRON_SLOPE_MAX_DEG, 30)); s.onchange();
  assert.match(h.made.filter((e) => /apron-help/.test(e.className || '')).map((e) => e.textContent).join(' | '), warn);
});

test('the wheel the help line speaks of is the export\'s own: 0.86 m out the exported plank lies at most 0.1 m under where the D563 wheel fell exactly when wheelCaught says so', async () => {
  for (const [w, s] of [[2, 25], [2, 25.4], [2, 25.6], [2, 28], [2, 30], [0.8, 25], [1, 25], [10, 25], [2, 0], [2, 13.6], [2, 13.8]]) {   // D683: 0 to 13.8° (13.6, not 13.7: 13.7 lies 0.1004 m off, inside this row's 1 mm tolerance of the bound)
    if (s < D.APRON_SLOPE_MIN_DEG || s > D.APRON_SLOPE_MAX_DEG) continue;
    const sh = await shellWith(D.setEdgeApronSlope(D.setEdgeApron(LAP, w), s)), [segs, meta, o] = sh.exportArgs({}), r = FW.buildFromSegments(segs, meta, o);
    let worst = -Infinity, rows = 0;
    const walk = (n) => {
      if (n.type === 'mesh' && /^1ROAD_APRON_/.test(n.name)) {
        const P = n.positions;
        for (let i = 0; i + 1 < P.length / 3; i += 2) {
          const E = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], O = [P[i * 3 + 3], P[i * 3 + 4], P[i * 3 + 5]], across = Math.hypot(O[0] - E[0], O[2] - E[2]);
          if (!(across > 1e-6)) continue;
          // AMENDED BY NAME (D683): how far off where the wheel fell, above or below (wheelCaught reads both sides); while the slope stayed 25° or more the
          // plank could only lie under it, so the one-sided measure was the same; a flat one lies 0.31 m over it
          rows++; worst = Math.max(worst, across < 0.86 ? Infinity : Math.abs((E[1] - O[1]) * 0.86 / across - 0.31));
        }
      }
      for (const c of n.children || []) walk(c);
    };
    walk(r.acScene.root);
    assert.ok(rows > 0, `control: planks at ${w} m, ${s}°`);
    assert.equal(worst <= 0.1 + 1e-3, AP.wheelCaught({ widthM: w, slopeDeg: s }), `${w} m at ${s}°: the plank lies ${worst.toFixed(3)} m off where the wheel fell, against wheelCaught`);
  }
});
