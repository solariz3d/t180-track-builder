// edgelayer.js: what the preview draws of THE EDGE (the apron's top, its join and the underside skin), with no DOM and no GL (D680). The edge itself is the export's
// (app/preview/edgejob.js runs src/export/edgelay.js edgeScene off the page); this keeps the latest one built, asks for the next, and says which of its chunks may be drawn.
//
//   const L = createEdgeLayer({ run })     run(doc, set) -> { promise, cancel() }: the job for a document laid with the texture set `set` (app/preview/edgerunner.js on the page;
//                                          edgejob.runJob in place for tests)
//   createEdgeLayer({ run, waitForSet: { ms, setTimeout, clearTimeout } })   the page's form: nothing is asked until setTextures is first called (null counts), so the first
//                                          job carries the set the page announces after the preview mounts; if none comes within `ms` of the first update, the ask goes
//                                          undressed, so the edge never hangs on a road surface that failed to start. While it waits, state().building is true (the chair
//                                          11:15Z on B's re-read §4.5: every open ran two jobs, the first with no set, and the underside the Export writes landed about 39.6 s in)
//   L.setTextures(set)                     the page's texture set (the one its Export passes; null for none): an edge is the document's laid with it (D680 role 4), so another
//                                          set (other slots for the document's pieces) asks again, and the edge shown meanwhile is stale
//   L.update(doc, track, { brush })        on every change the preview shows: doc the document on screen, track the preview's track (trackmodel.js update) as drawn now.
//                                          A document whose edge is neither shown nor building is asked for; one job at a time (a newer document waits for the running
//                                          one and then goes, so a long track's edge still lands while the user keeps editing). Then the stale test below, ONCE, not per frame.
//                                          `brush`: the shell's brush drag is open (state.brush): nothing is asked for its document, which the release replaces (a route tool on
//                                          a closed lap drags it OPEN and closes it again; its job cost a whole lane check and showed the open lap's lane reds: B's role-3 read)
//   L.batches()                            the chunks to draw, as renderer batches (world space, the identity model): the SAME array until something changes
//   L.materials()                          the shown edge's materials (the export's names and shades), or []
//   L.state()                              { building, shown: 'none' | 'current' | 'stale', chunks, hidden, ms, error, laneRed }: hidden counts the chunks not drawn whole;
//                                          laneRed the shown edge's pit-lane reds (edgejob.js: the lane's check, which a closed lap's export refuses on) while that edge is the
//                                          CURRENT one; null with no lane, and null while stale (its count is another document's)
//
// STALE (registered before the code, U2 and U3 of exo_memory/handback/p-d680-apron-preview-O_2026-11-29.md): while the edge for the document on screen is still being built,
// the last one built is drawn only where the road beside it has not moved. Each job keeps the road batches the preview drew when it was asked for (its base); a base batch
// whose arrays are no longer drawn, or are drawn under another matrix, or moved as one piece by a drag (`xform`), is GONE. Of the last edge, the runs (RUN_V vertices each,
// boxed by edgejob.js) whose box comes within the edge's reach (src/export/edgelay.js edgeReachM: the apron's width plus the skin's depth) plus TOUCH_M of a gone
// batch's world box are hidden until the new edge arrives, and the triangles that use them: a merged chunk 400 m long goes dark only where the road changed. Further
// off, the new edge re-picks the light hull's rows on the same surface (measured within 0.0085 m of it on F1 banked; the row allows 2 x lighthull.js LIGHT_TOL_M).
// On an OPEN track the batches at its two ends count as gone too (the export closes the edge there). A document whose edge options or pit lane differ from the
// shown one's hides every chunk: the road did not move, but the edge does.
'use strict';

const { edgeOptsOf, edgeReachM } = require('../../src/export/edgelay.js');
const { LIP_SHADE } = require('../../src/export/apron.js');

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const TOUCH_M = 0.5;
const RUN_V = 256;   // the vertices one run box covers (edgejob.js builds them: a merged chunk is its cells one after another, so a run lies along a few metres of road)
// the 'words' look draws a colour per batch; the edge is no placed word, so it is a neutral grey in the export's apron shade, the skin darker
const WORD_COLOUR = Object.freeze({ apron: Object.freeze([0.55 * LIP_SHADE, 0.55 * LIP_SHADE, 0.55 * LIP_SHADE]), skin: Object.freeze([0.18, 0.18, 0.18]) });

const sameModel = (a, b) => { if (a === b) return true; for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false; return true; };
const localBox = new WeakMap();   // positions array -> { lo, hi } in its own frame
function worldBox(b) {
  let L = localBox.get(b.positions);
  if (!L) {
    const P = b.positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < P.length; k += 3) for (let d = 0; d < 3; d++) { const v = P[k + d]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; }
    L = { lo, hi }; localBox.set(b.positions, L);
  }
  const M = b.model || IDENTITY, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let c = 0; c < 8; c++) {
    const x = c & 1 ? L.hi[0] : L.lo[0], y = c & 2 ? L.hi[1] : L.lo[1], z = c & 4 ? L.hi[2] : L.lo[2];
    const w = [x * M[0] + y * M[4] + z * M[8] + M[12], x * M[1] + y * M[5] + z * M[9] + M[13], x * M[2] + y * M[6] + z * M[10] + M[14]];
    for (let d = 0; d < 3; d++) { if (w[d] < lo[d]) lo[d] = w[d]; if (w[d] > hi[d]) hi[d] = w[d]; }
  }
  return { lo, hi };
}
const touches = (a, b, m) => a.lo[0] - m <= b.hi[0] && b.lo[0] - m <= a.hi[0] && a.lo[1] - m <= b.hi[1] && b.lo[1] - m <= a.hi[1] && a.lo[2] - m <= b.hi[2] && b.lo[2] - m <= a.hi[2];
// the part of a stale chunk clear of every gone box: its triangles whose three vertices lie in runs that touch none (run r holds vertices r*RUN_V..). The chunk itself
// when nothing touches it, null when nothing is left. Computed once per update (decide), never per frame
function clearPart(c, gone, m) {
  const near = gone.filter((g) => touches(c.box, g, m));
  if (!near.length) return c;
  const R = c.runs; if (!R) return null;
  const nRuns = R.length / 6, bad = new Uint8Array(nRuns); let any = 0;
  for (let r = 0; r < nRuns; r++) { const box = { lo: [R[r * 6], R[r * 6 + 1], R[r * 6 + 2]], hi: [R[r * 6 + 3], R[r * 6 + 4], R[r * 6 + 5]] }; if (near.some((g) => touches(box, g, m))) { bad[r] = 1; any++; } }
  if (!any) return c;
  if (any === nRuns) return null;
  const I = c.indices, keep = new Uint16Array(I.length); let n = 0;
  for (let t = 0; t < I.length; t += 3) if (!bad[(I[t] / RUN_V) | 0] && !bad[(I[t + 1] / RUN_V) | 0] && !bad[(I[t + 2] / RUN_V) | 0]) { keep[n++] = I[t]; keep[n++] = I[t + 1]; keep[n++] = I[t + 2]; }
  return n ? { ...c, key: `${c.key}_part`, indices: keep.slice(0, n), part: true } : null;
}
const inputsOf = (doc) => JSON.stringify([edgeOptsOf(doc), doc.pitLane || null]);
// what of the texture set the edge of `doc` reads: the set's materials and each piece's slots (src/texture/set.js withTextureSet, flow.js). Two sets with the same key lay
// the same edge; another key re-picks the light hull's rows, on the same surface to within its LIGHT_TOL_M, so the shown edge stays drawn (stale) while the new one builds
// the pit lane's line, in the words the HUD shows and the checker panel lists (D682): a closed lap's export refuses on the lane's reds; an open track's Test export lays the lane
// and lists them as warnings
const laneText = (red, closed) => `pit lane: ${red} problems ${closed ? 'the export would refuse' : 'a Test export would list as warnings'}`;
const dressOf = (set, doc) => (set ? JSON.stringify([set.materials, doc.pieces.map((p) => set.bySegment(p.id))]) : 'no set');

function createEdgeLayer({ run, waitForSet = null }) {
  if (typeof run !== 'function') throw new TypeError('edgelayer: needs run(doc) -> { promise, cancel }');
  if (waitForSet && !(waitForSet.ms > 0 && typeof waitForSet.setTimeout === 'function' && typeof waitForSet.clearTimeout === 'function')) {
    throw new TypeError('edgelayer: waitForSet needs { ms > 0, setTimeout, clearTimeout }: a wait with no timer could hang the edge');
  }
  let shown = null;     // { doc, dress, inputs, base, batches, materials, ms }
  let job = null;       // { doc, dress, base, handle }
  let want = null;      // { doc, base }: the document asked for while a job ran
  let last = null;      // { doc, track, brush }: the latest update
  let textures = null;  // the page's texture set (setTextures)
  let out = [], hidden = 0, state = 'none', error = null, memo = null, failed = null;   // failed: { doc, dress } whose job failed (not asked for again)
  let waiting = !!waitForSet, waitTimer = null;   // waiting for the page's first set announcement; waitTimer the fallback that ends the wait
  const endWait = () => { if (waitTimer !== null) { waitForSet.clearTimeout(waitTimer); waitTimer = null; } waiting = false; };
  function start(doc, base) {
    let handle;
    const set = textures, dress = dressOf(set, doc);
    try { handle = run(doc, set); } catch (e) { error = String((e && e.message) || e); failed = { doc, dress }; return; }
    const mine = { doc, dress, base, handle }; job = mine; error = null;
    handle.promise.then((res) => {
      if (job !== mine) return;
      job = null;
      shown = { doc, dress, inputs: inputsOf(doc), base, materials: res.materials, ms: res.ms, laneRed: res.lane ? res.lane.red : null, batches: res.chunks.map((c, i) => {
        const m = res.materials[c.material], skin = c.cls === 'UNDERSKIN_';
        return { key: `EDGE_${i}`, edge: true, cls: c.cls, materialIndex: c.material, material: m, positions: c.positions, normals: c.normals, uvs: c.uvs, indices: c.indices,
          model: IDENTITY, segId: null, colour: skin ? WORD_COLOUR.skin : WORD_COLOUR.apron, box: { lo: c.lo, hi: c.hi }, runs: c.runs || null };
      }) };
      next(); decide();
    }, (e) => {
      if (job !== mine) return;
      job = null; error = String((e && e.message) || e); if (!(e && e.cancelled)) failed = { doc, dress }; next(); decide();
    });
  }
  function next() { if (!job && want) { const w = want; want = null; start(w.doc, w.base); } }
  function decide() {
    if (!shown || !last) { out = []; hidden = 0; state = 'none'; return; }
    const { doc, track } = last, drag = track && track.drag ? track.drag : null;
    // a sculpt drag moves the drawn road before the document changes (trackmodel.js dragFrame): its frames are tested like a new document's, once per drag window
    const same = doc === shown.doc && dressOf(textures, doc) === shown.dress;
    if (same && !drag) { out = shown.batches; hidden = 0; state = 'current'; return; }
    state = same ? 'current' : 'stale';
    if (inputsOf(doc) !== shown.inputs) { out = []; hidden = shown.batches.length; return; }
    const dragKey = drag ? [drag.window && drag.window.from, drag.window && drag.window.to, drag.moved] : null;
    if (drag && memo && memo.shown === shown && memo.base === drag.base && memo.key.every((v, i) => v === dragKey[i])) { out = memo.out; hidden = shown.batches.length - out.length; return; }
    const now = new Map();
    for (const b of (track && track.batches) || []) if (!b.xform) now.set(b.positions, b.model || IDENTITY);
    const gone = [];
    for (const b of shown.base.batches) { const m = now.get(b.positions); if (!m || !sameModel(m, b.model || IDENTITY)) gone.push(worldBox(b)); }
    // an OPEN track's ends: the export closes the edge there (its end faces), so another document changes the edge at the old ends though no road batch moved (an append keeps
    // every placed batch; measured, the edge changed up to 12.6 m from the old end point on two fixtures and one of his tracks). The batches holding the old ends count as gone
    if (doc !== shown.doc) for (const b of shown.base.batches) { const w = worldBox(b); if (shown.base.ends.some((p) => touches(w, { lo: p, hi: p }, TOUCH_M))) gone.push(w); }
    const reach = edgeReachM(edgeOptsOf(shown.doc)) + TOUCH_M;
    out = gone.length ? shown.batches.map((c) => clearPart(c, gone, reach)).filter(Boolean) : shown.batches;
    hidden = shown.batches.length - out.filter((c) => !c.part).length;   // chunks not drawn whole
    memo = drag ? { shown, base: drag.base, key: dragKey, out } : null;
  }
  function update(doc, track, { brush = false } = {}) {
      if (!doc) return;
      last = { doc, track, brush };
      const sm = track && track.path && !track.path.closed && track.path.samples && track.path.samples.length ? track.path.samples : null;
      const base = { batches: (track && track.batches ? track.batches : []).filter((b) => !b.xform), ends: sm ? [sm[0].pos.slice(), sm[sm.length - 1].pos.slice()] : [] };
      if (waiting) {
        if (waitTimer === null) waitTimer = waitForSet.setTimeout(() => { waitTimer = null; endWait(); if (last) update(last.doc, last.track, { brush: last.brush }); }, waitForSet.ms);
        decide(); return;
      }
      const dress = dressOf(textures, doc), is = (x) => !!x && x.doc === doc && x.dress === dress;
      const has = is(shown) || is(job) || is(failed);
      if (!has && !brush) { if (job) want = { doc, base }; else start(doc, base); }
      decide();
  }
  return {
    update,
    setTextures(set) { textures = set || null; endWait(); if (last) update(last.doc, last.track, { brush: last.brush }); },
    batches: () => out,
    materials: () => (shown ? shown.materials : []),
    state: () => ({ building: !!job || (waiting && !!last), shown: state, chunks: out.length, hidden, ms: shown ? shown.ms : null, error, laneRed: shown && state === 'current' ? shown.laneRed : null }),
    dispose() { endWait(); if (job) { try { job.handle.cancel(); } catch (e) { /* gone already */ } } job = null; want = null; },
  };
}

module.exports = { createEdgeLayer, laneText, worldBox, clearPart, TOUCH_M, RUN_V, WORD_COLOUR };
