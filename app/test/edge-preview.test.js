// edge-preview.test.js: node --test app/test/edge-preview.test.js
// D680. The user, 2026-11-29 01:10: "one thing that sticks in my head, is the miss match between the in game export having the apron, and then it doesnt show in the
// preview in track builder". The preview draws the apron's top, its join and the underside skin from the EXPORT's own functions (src/export/edgelay.js), built off the
// page (app/preview/edgejob.js), kept and drawn by app/preview/edgelayer.js, the renderer and the preview. Registered before the code:
// exo_memory/handback/p-d680-apron-preview-O_2026-11-29.md §1. Rows:
//   1  the preview's edge IS the export's: edgejob.runJob({ doc }) against fromwords.js buildFromSegments(...shell.exportArgs)'s acScene, node by node in the kn5's order within
//      each class and material: the same chunks, the same indices, every position within 1e-6 m. A closed lap, the same lap with a 3.5 m apron, an open track (the TEST
//      export) and an open track with a pit lane
//   2  the renderer draws the edge's chunks within `far` of the eye and none beyond, in both looks; without `far`, all of them
//   3  stale: while the edge of the document on screen is being built, the last one is drawn only away from the road that changed (every chunk drawn is clear of every
//      changed batch, every chunk hidden touches one); a document with other edge options hides it all; the new edge, when it lands, is drawn whole
//   4  the preview hands the renderer the edge of the document on screen, the apron in the export's own shade of the road material the preview draws
//   lane check (D680, the ruling of 2026-11-29 15:55Z): the lane's check runs ON and is kept while every input it reads is equal; its reds are on the HUD
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const D = require('../../src/core/document.js');
const SC = require('../../src/core/sculpt.js');
const FW = require('../../src/export/fromwords.js');
const { EDGE } = require('../../src/export/edgelay.js');
const { shadeOf } = require('../../src/export/apron.js');
const { LIGHT_TOL_M } = require('../../src/export/lighthull.js');
const { createCoreShell } = require('../core/coreshell.js');
const { resolveDoc } = require('../core/overlapjob.js');
const J = require('../preview/edgejob.js');
const EL = require('../preview/edgelayer.js');
const R = require('../preview/renderer.js');
const TM = require('../preview/trackmodel.js');
const P = require('../preview/preview.js');

const FIX = path.join(__dirname, '..', '..', 'test', 'fixtures');
const fixture = (f) => D.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));

/** the export's edge nodes, grouped by class and material name, each group in the kn5's order */
function grouped(nodes, materials, clsOf, matOf) {
  const g = new Map();
  for (const n of nodes) { const k = `${clsOf(n)}|${materials[matOf(n)].name}`; if (!g.has(k)) g.set(k, []); g.get(k).push(n); }
  return g;
}
async function exported(doc) {
  const sh = await createCoreShell({ autosaveMs: 0 }); sh.adopt(doc);
  const ex = FW.buildFromSegments(...sh.exportArgs(doc.closed ? {} : { test: true })), sc = ex.acScene;
  return grouped(sc.root.children.filter((n) => n.type === 'mesh' && EDGE.test(n.name)), sc.materials, (n) => EDGE.exec(n.name)[1], (n) => n.material);
}

const CASES = [
  ['a closed lap (F1)', () => fixture('F1-bowl-default-lap-closed.core2.json')],
  ['the same lap with a 3.5 m apron', () => D.setEdgeApron(fixture('F1-bowl-default-lap-closed.core2.json'), 3.5)],
  // D680 merge (pane C): A's two knobs at non-default values inside their ranges (src/core/document.js APRON_SLOPE_MIN/MAX_DEG, UNDERSIDE_MIN/MAX_M), so the slope
  // and the depth are proven to reach the preview by the same call that lays them in the export (src/export/edgelay.js layEdge)
  ['the same lap with a 28° apron slope', () => D.setEdgeApronSlope(fixture('F1-bowl-default-lap-closed.core2.json'), 28)],
  ['the same lap with a 1.3 m underside', () => D.setUndersideDepth(fixture('F1-bowl-default-lap-closed.core2.json'), 1.3)],
  ['an open track, the TEST export (light-hull)', () => fixture('light-hull-2026-11-02.t180track')],
  ['an open track with a pit lane (level-end)', () => fixture('level-end-2026-11-09.t180track')],
];
for (const [name, make] of CASES) {
  test(`row 1: the preview's edge is the export's, to 1e-6 m: ${name}`, async () => {
    const doc = make(), want = await exported(doc), res = J.runJob({ doc });
    const got = grouped(res.chunks, res.materials, (c) => c.cls, (c) => c.material);
    assert.ok(want.size > 0 && [...want.keys()].some((k) => k.startsWith('UNDERSKIN_')) && [...want.keys()].some((k) => /APRON_/.test(k)), `the export lays a skin and an apron here (${[...want.keys()].join(', ')})`);
    assert.deepEqual([...got.keys()].sort(), [...want.keys()].sort(), 'the same classes and materials');
    let worst = 0, verts = 0;
    for (const [k, xs] of want) {
      const ps = got.get(k);
      assert.equal(ps.length, xs.length, `${k}: the same number of chunks`);
      xs.forEach((x, i) => {
        const p = ps[i];
        assert.equal(p.positions.length, x.positions.length, `${k} #${i}: the same vertices`);
        assert.deepEqual(Array.from(p.indices), Array.from(x.indices), `${k} #${i}: the same triangles`);
        for (let j = 0; j < x.positions.length; j++) worst = Math.max(worst, Math.abs(p.positions[j] - x.positions[j]));
        verts += x.positions.length / 3;
      });
    }
    assert.ok(worst <= 1e-6, `every position within 1e-6 m (worst ${worst} over ${verts} vertices)`);
  });
}

// the renderer's fake GL (as preview-lod.test.js): the positions of every surface draw
function fakeGL() {
  const drawn = [], bound = {}, data = new Map(); let id = 0, since = [];
  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4, ARRAY_BUFFER: 5, ELEMENT_ARRAY_BUFFER: 6, STATIC_DRAW: 7,
    COLOR_BUFFER_BIT: 8, DEPTH_BUFFER_BIT: 16, DEPTH_TEST: 9, CULL_FACE: 10, TRIANGLES: 11, FLOAT: 12, UNSIGNED_SHORT: 13, TEXTURE_2D: 19, TEXTURE0: 20, RGBA: 21, UNSIGNED_BYTE: 22,
    BLEND: 14, LINES: 15, SRC_ALPHA: 17, ONE_MINUS_SRC_ALPHA: 18, depthMask() {}, blendFunc() {}, disableVertexAttribArray() {},
    createShader: () => ({ id: ++id }), shaderSource() {}, compileShader() {}, getShaderParameter: () => true, getShaderInfoLog: () => '',
    createProgram: () => ({ id: ++id }), attachShader() {}, linkProgram() {}, getProgramParameter: () => true, getProgramInfoLog: () => '',
    getAttribLocation: () => 0, getUniformLocation: (p, n) => n, useProgram() {}, viewport() {}, clearColor() {}, clear() {}, enable() {}, disable() {},
    uniformMatrix4fv() {}, uniform3f() {}, uniform1f() {}, uniform1i() {}, uniform2f() {}, enableVertexAttribArray() {}, vertexAttribPointer() {},
    createTexture: () => ({ id: ++id }), bindTexture() {}, texImage2D() {}, texParameteri() {}, activeTexture() {}, deleteTexture() {}, pixelStorei() {}, generateMipmap() {},
    createBuffer: () => ({ id: ++id }), bindBuffer(t, b) { bound[t] = b; if (t === 5) since.push(b); }, bufferData(t, arr) { data.set(bound[t], arr); }, deleteBuffer() {}, deleteProgram() {},
    drawElements() { drawn.push(data.get(since[0])); since = []; },
    drawArrays() { since = []; },
  };
  return { gl, drawn };
}
// the document's edge options, by the keys the export reads (A's apronSettingsOf: "an object carrying any of edgeApronM / edgeApronSlopeDeg / undersideDepthM (a document, or the
// export's options)", agreed through the librarian 2026-11-29); and how far a change of road can move the edge, which grows with the underside's depth
test("edge options: the document's set edge fields by the export's keys, no others; the stale reach is the apron's width plus the underside's depth", () => {
  const { edgeOptsOf, edgeReachM } = require('../../src/export/edgelay.js'), { APRON_WIDTH_M } = require('../../src/export/apron.js'), { UNDERSKIN_OFFSET_M } = require('../../src/export/underskin.js');
  assert.deepEqual(edgeOptsOf({ pieces: [] }), {}, 'nothing set, nothing passed');
  assert.deepEqual(edgeOptsOf({ pieces: [], edgeApronM: 3, edgeApronSlopeDeg: 20, undersideDepthM: 2.5, name: 'x' }), { edgeApronM: 3, edgeApronSlopeDeg: 20, undersideDepthM: 2.5 });
  assert.deepEqual(edgeOptsOf({ pieces: [], undersideDepthM: 0.5 }), { undersideDepthM: 0.5 }, 'one field alone');
  assert.throws(() => edgeOptsOf(null), TypeError);
  assert.equal(edgeReachM({}), APRON_WIDTH_M + UNDERSKIN_OFFSET_M, 'the defaults');
  assert.equal(edgeReachM({ edgeApronM: 3, undersideDepthM: 4 }), 7, 'a deeper underside reaches further');
  assert.equal(edgeReachM({ undersideDepthM: 0.5 }), APRON_WIDTH_M + 0.5);
});
const SIZE = { width: 800, height: 600 };
const poseAt = (eye) => ({ eye, target: [eye[0], eye[1] - 1, eye[2] + 10], up: [0, 1, 0], fov: 1 });
/** the edge of an open track as the layer hands it to the renderer */
function edgeBatches(doc) {
  const L = EL.createEdgeLayer({ run: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }) });
  return { L, ready: (async () => { L.update(doc, { batches: [] }); await new Promise((r) => setImmediate(r)); return L.batches(); })() };
}
const near = (b, eye) => { let s = 0; for (let d = 0; d < 3; d++) { const v = eye[d] < b.lo[d] ? b.lo[d] - eye[d] : eye[d] > b.hi[d] ? eye[d] - b.hi[d] : 0; s += v * v; } return Math.sqrt(s); };

test('row 2: the renderer draws the edge\'s chunks within `far` of the eye and none beyond, in both looks; without `far`, all of them', async () => {
  const bs = await edgeBatches(fixture('light-hull-2026-11-02.t180track')).ready;
  assert.ok(bs.length >= 4, `an edge of several chunks (${bs.length})`);
  const first = bs[0].box, eye = [first.lo[0], first.hi[1] + 2, first.lo[2]], far = 150;
  const within = new Set(bs.filter((b) => near(b.box, eye) < far - 1).map((b) => b.positions)), beyond = bs.filter((b) => near(b.box, eye) > far + 1);
  assert.ok(within.size >= 1 && beyond.length >= 1, `chunks within ${within.size}, beyond ${beyond.length}`);
  const roadMat = { name: 't180b_road', shader: 'ksPerPixel', alphaTested: false, samplers: [], props: [{ name: 'ksAmbient', value: [0.5] }, { name: 'ksDiffuse', value: [0.5] }, { name: 'ksSpecular', value: [0] }, { name: 'ksSpecularEXP', value: [1] }, { name: 'ksEmissive', value: [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }] };
  for (const look of ['words', 'ac']) {
    const f = fakeGL(), r = R.createRenderer(f.gl), materialOf = () => roadMat;
    r.draw([], poseAt(eye), SIZE, { look, ...(look === 'ac' ? { materialOf } : {}), edge: { batches: bs, materialOf: look === 'ac' ? (b) => b.material : null, far } });
    const drawnVerts = f.drawn.reduce((a, p) => a + p.length / 3, 0), wantVerts = bs.filter((b) => near(b.box, eye) < far).reduce((a, b) => a + b.positions.length / 3, 0);
    assert.equal(drawnVerts, wantVerts, `${look}: the vertices of the chunks within ${far} m, and only those`);
    const g = fakeGL(); R.createRenderer(g.gl).draw([], poseAt(eye), SIZE, { look, ...(look === 'ac' ? { materialOf } : {}), edge: { batches: bs, materialOf: look === 'ac' ? (b) => b.material : null } });
    assert.equal(g.drawn.reduce((a, p) => a + p.length / 3, 0), bs.reduce((a, b) => a + b.positions.length / 3, 0), `${look}: without far, every chunk`);
  }
});

// the distance from a point to the new edge's surface (its triangles, by a 2 m grid of their boxes)
function ptTri(p, a, b, c) {   // Ericson, Real-Time Collision Detection 5.1.5, closest point on a triangle
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]], dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  const at = (q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  if (d1 <= 0 && d2 <= 0) return at(a);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return at(b);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return at([a[0] + v * ab[0], a[1] + v * ab[1], a[2] + v * ab[2]]); }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return at(c);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return at([a[0] + w * ac[0], a[1] + w * ac[1], a[2] + w * ac[2]]); }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return at([b[0] + w * (c[0] - b[0]), b[1] + w * (c[1] - b[1]), b[2] + w * (c[2] - b[2])]); }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return at([a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w]);
}
function surfaceOf(chunks, cellM = 2) {
  const grid = new Map(), tris = [];
  for (const c of chunks) { const P = c.positions, I = c.indices; for (let t = 0; t < I.length; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]].map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]), id = tris.push(v) - 1;
    const lo = [0, 1, 2].map((d) => Math.floor(Math.min(v[0][d], v[1][d], v[2][d]) / cellM)), hi = [0, 1, 2].map((d) => Math.floor(Math.max(v[0][d], v[1][d], v[2][d]) / cellM));
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = `${x},${y},${z}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(id); }
  } }
  /** the distance from p to the surface, or Infinity beyond `upTo` metres */
  return (p, upTo = 1) => { let best = Infinity; const r = Math.ceil(upTo / cellM), c0 = p.map((v) => Math.floor(v / cellM)), seen = new Set();
    for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) { const L = grid.get(`${c0[0] + x},${c0[1] + y},${c0[2] + z}`); if (L) for (const id of L) { if (seen.has(id)) continue; seen.add(id); const d = ptTri(p, ...tris[id]); if (d < best) best = d; } }
    return best; };
}
/** the chunks drawn while stale with a DRAWN vertex (one a drawn triangle uses) farther than `tol` from the new document's edge: the stale apron off the road (U2) */
const offNew = (drawn, newEdge, tol) => { const to = surfaceOf(newEdge.chunks); return drawn.filter((c) => { const P = c.positions, seen = new Set(); for (const v of c.indices) { if (seen.has(v)) continue; seen.add(v); if (!(to([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], 3 * tol + 2) <= tol)) return true; } return false; }); };
const tris = (bs) => bs.reduce((a, c) => a + c.indices.length / 3, 0);
for (const [name, file, open, w] of [['an open track grows by a piece (light-hull)', 'light-hull-2026-11-02.t180track', true], ['a closed lap banked in its middle (F1)', 'F1-bowl-default-lap-closed.core2.json', false], ['the same with a 3.5 m apron', 'F1-bowl-default-lap-closed.core2.json', false, 3.5]]) {
  test(`row 3: while the new edge is built, the last one is drawn only where it is still the new one; the rest stays drawn: ${name}`, async () => {
    const after = w ? D.setEdgeApron(fixture(file), w) : fixture(file);
    // before: the open track less its last piece; the closed lap banked 0.15 rad more over 80 m round s = 300 m (the core's own sculpt, as a brush makes it)
    const before = open ? { ...after, pieces: after.pieces.slice(0, -1) } : SC.sculpt(after, { channel: 'phi', s0: 300, r: 40, delta: 0.15 }).doc;
    let release = null; const runs = [];
    const L = EL.createEdgeLayer({ run: (d) => { runs.push(d); const res = J.runJob({ doc: d }); return { promise: d === after ? new Promise((r) => { release = () => r(res); }) : Promise.resolve(res), cancel() {} }; } });
    const tm = TM.createTrackModel(), tA = tm.update(resolveDoc(before));
    L.update(before, tA); await new Promise((r) => setImmediate(r));
    assert.equal(L.state().shown, 'current'); const all = L.batches().length, allTris = tris(L.batches());
    const tB = tm.update(resolveDoc(after)); L.update(after, tB);
    assert.deepEqual(runs, [before, after], 'the new document was asked for');
    const st = L.state(), drawn = L.batches(), newEdge = J.runJob({ doc: after });
    assert.equal(st.shown, 'stale'); assert.ok(st.building);
    assert.deepEqual(offNew(drawn, newEdge, 2 * LIGHT_TOL_M).map((c) => c.key), [], `every vertex drawn lies within ${2 * LIGHT_TOL_M} m of the new edge (twice the light hull's own tolerance, which re-picks its rows): U2, no stale apron off the road`);
    assert.ok(st.hidden >= 1, `the changed part is hidden (${st.hidden} of ${all})`);
    assert.ok(tris(drawn) >= allTris / 2, `most of the edge stays drawn (${tris(drawn)} of ${allTris} triangles, ${drawn.filter((c) => !c.part).length} of ${all} chunks whole): no blink along the whole track (U3)`);
    assert.ok(tris(drawn) < allTris, 'and something is hidden');
    release(); await new Promise((r) => setImmediate(r));
    assert.equal(L.state().shown, 'current'); assert.equal(L.batches().length, newEdge.chunks.length, 'the new edge, when it lands, is drawn whole');
  });
}
test('row 3: during a sculpt drag, the edge is drawn only where it is still the dragged road\'s; the rest stays drawn', async () => {
  const doc = fixture('light-hull-2026-11-02.t180track'), tm = TM.createTrackModel(), tA = tm.update(resolveDoc(doc)), lap = tA.path.lengthM;
  const brush = { mode: 'rate', channel: 'kh', s0: lap / 2, r: 30 }, dragged = SC.sculpt(doc, { channel: 'kh', s0: brush.s0, r: brush.r, delta: 0.002 }).doc;
  const L = EL.createEdgeLayer({ run: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }) });
  L.update(doc, tA); await new Promise((r) => setImmediate(r));
  const all = L.batches().length, allTris = tris(L.batches());
  const fr = tm.update(resolveDoc(dragged), { drag: brush });
  assert.equal(fr.how, 'drag'); assert.equal(fr.drag.moved, true, 'the road after the window moved');
  L.update(doc, fr);   // the document on screen is still the one the drag began on; the road is drawn moved
  const drawn = L.batches(), newEdge = J.runJob({ doc: dragged });
  assert.deepEqual(offNew(drawn, newEdge, 2 * LIGHT_TOL_M).map((c) => c.key), [], `every vertex drawn lies within ${2 * LIGHT_TOL_M} m of the dragged road's edge: U2, for every frame of the drag`);
  assert.ok(tris(drawn) < allTris, 'the moved part is hidden');
  assert.ok(tris(drawn) >= allTris / 4, `some of the edge stays drawn (${tris(drawn)} of ${allTris} triangles, ${all} chunks)`);
  L.update(doc, fr); assert.equal(L.batches(), drawn, 'the same frame of the drag is not judged again (memo)');
});
test('row 3: a document with other edge options hides the last edge; one job at a time, the newest waiting', async () => {
  const doc = fixture('light-hull-2026-11-02.t180track'), runs = []; let release = null;
  const L = EL.createEdgeLayer({ run: (d) => { runs.push(d); const res = J.runJob({ doc: d }); return { promise: runs.length === 2 ? new Promise((r) => { release = () => r(res); }) : Promise.resolve(res), cancel() {} }; } });
  const t = TM.createTrackModel().update(resolveDoc(doc));
  L.update(doc, t); await new Promise((r) => setImmediate(r)); assert.ok(L.batches().length >= 1);
  const w3 = D.setEdgeApron(doc, 3), w4 = D.setEdgeApron(doc, 4);
  L.update(w3, t); assert.equal(L.batches().length, 0, 'a 3 m apron on the same road: the 2 m one is not drawn');
  L.update(w4, t); assert.equal(runs.length, 2, 'the 4 m document waits for the running 3 m one');
  release(); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  assert.deepEqual(runs, [doc, w3, w4], 'then the newest is asked for');
  assert.equal(L.state().shown, 'current'); assert.equal(L.batches().length, J.runJob({ doc: w4 }).chunks.length, 'the 4 m edge drawn');
});

function liveFake() {
  const on = (t) => (k, f) => { (t[k] = t[k] || []).push(f); }, off = () => {}, winL = {}, canL = {}, docL = {};
  const gl = new Proxy({ getShaderParameter: () => true, getProgramParameter: () => true, createShader: () => ({}), createProgram: () => ({}), createBuffer: () => ({}), createTexture: () => ({}), getUniformLocation: (p, n) => n, getAttribLocation: () => 0 }, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^[A-Z_0-9]+$/.test(k) ? 1 : () => {}) });
  let q = [], t = 0;
  const win = { devicePixelRatio: 1, document: { hidden: false, activeElement: null, body: {}, addEventListener: on(docL), removeEventListener: off }, addEventListener: on(winL), removeEventListener: off,
    requestAnimationFrame: (f) => q.push(f), cancelAnimationFrame: () => {}, step(ms = 100) { t += ms; const f = q; q = []; for (const g of f) g(t); } };
  const canvas = { clientWidth: 800, clientHeight: 500, width: 0, height: 0, getContext: () => gl, addEventListener: on(canL), removeEventListener: off };
  return { win, canvas };
}
test('row 4: the preview hands the renderer the edge of the document on screen, the apron in the export\'s own shade of the road material it draws', async () => {
  const doc = fixture('light-hull-2026-11-02.t180track'), want = J.runJob({ doc });
  const shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
  const f = liveFake(), p = P.createPreview({ canvas: f.canvas, shell, win: f.win, edgeRun: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }) });
  let got = null; const draw = p.renderer.draw; p.renderer.draw = (...a) => { got = a[3]; return draw.apply(p.renderer, a); };
  f.win.step(16); await new Promise((r) => setImmediate(r)); f.win.step(16);
  assert.ok(got && got.edge, 'the frame hands the renderer an edge');
  assert.equal(got.edge.batches.length, want.chunks.length, 'every chunk of the document\'s edge');
  assert.deepEqual(got.edge.batches.map((b) => b.positions.length), want.chunks.map((c) => c.positions.length));
  assert.equal(got.edge.far, R.LOD_FAR, 'cut at the far LOD distance');
  const L = p.lookNow(), road = L.materialOf(p.view().track.batches.find((b) => /^1ROAD/.test(b.key))), apron = got.edge.batches.find((b) => /APRON_/.test(b.cls));
  const m = got.edge.materialOf(apron);
  assert.equal(m.name, 't180b_apron');
  assert.deepEqual(m.props, shadeOf(road).props, 'the apron is the road material the preview draws, in the export\'s shade');
  assert.deepEqual(m.samplers, road.samplers, 'with the road\'s own samplers');
  assert.equal(p.view().edge.shown, 'current');
});

// the runner (app/preview/edgerunner.js) on a fake Worker: what the page's worker would answer, by hand
const { createEdgeRunner } = require('../preview/edgerunner.js');
function fakeWorkers() {
  const made = [];
  function W(url) { this.url = url; this.sent = []; this.terminated = false; made.push(this); }
  W.prototype.postMessage = function (m) { this.sent.push(m); };
  W.prototype.terminate = function () { this.terminated = true; };
  return { W, made };
}
test('row 5: the runner answers a job from its one warm worker, ignores an answer that is not the current job\'s, and cancel() replaces the worker', async () => {
  const { W, made } = fakeWorkers(), r = createEdgeRunner({ WorkerCtor: W });
  assert.equal(made.length, 1, 'the worker is made with the runner'); assert.equal(made[0].url, 'preview/edgeworker.js');
  const doc = { pieces: [] }, a = r.run(doc), w = made[0];
  assert.deepEqual(w.sent, [{ id: 1, doc }]);
  w.onmessage({ data: { id: 99, ok: true, result: 'not mine' } });   // a stale answer
  w.onmessage({ data: { id: 1, ok: true, result: { chunks: [], materials: [], ms: 3 } } });
  assert.deepEqual(await a.promise, { chunks: [], materials: [], ms: 3 });
  assert.equal(made.length, 1, 'kept between jobs');
  const b = r.run(doc); b.cancel();
  await assert.rejects(b.promise, (e) => e.cancelled === true);
  assert.equal(made.length, 2); assert.ok(made[0].terminated, 'the old worker is terminated'); assert.equal(r.worker(), made[1]);
});
test('row 5: a track the export refuses rejects with its reason and keeps the worker; a worker that fails is replaced; a second run cancels the first', async () => {
  const { W, made } = fakeWorkers(), r = createEdgeRunner({ WorkerCtor: W });
  const a = r.run({ pieces: [] }); made[0].onmessage({ data: { id: 1, ok: false, error: 'JOINT: piece 3' } });
  await assert.rejects(a.promise, /JOINT: piece 3/); assert.equal(made.length, 1, 'the worker is fine');
  const b = r.run({ pieces: [] }); made[0].onerror({ message: 'boom' });
  await assert.rejects(b.promise, /boom/); assert.equal(made.length, 2, 'a failed worker is replaced');
  const c = r.run({ pieces: [] }), d = r.run({ pieces: [] });
  await assert.rejects(c.promise, (e) => e.cancelled === true);
  made[2].onmessage({ data: { id: 4, ok: true, result: 'd' } }); assert.equal(await d.promise, 'd');
});
test('row 5: a page with no Web Worker: the runner throws, and the preview shows no edge and says why in its HUD', async () => {
  assert.throws(() => createEdgeRunner({ win: {} }), /no Web Worker/);
  const doc = fixture('light-hull-2026-11-02.t180track'), shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
  const f = liveFake(), hud = { textContent: '' }, p = P.createPreview({ canvas: f.canvas, shell, win: f.win, hud, edgeRun: () => ({ promise: Promise.reject(new Error('this page has no Web Worker')), cancel() {} }) });
  f.win.step(16); await new Promise((r) => setImmediate(r)); f.win.step(16);
  assert.equal(p.view().edge.shown, 'none'); assert.match(p.view().edge.error, /no Web Worker/);
  assert.match(hud.textContent, /apron not shown: this page has no Web Worker/);
});
test('row 5: a document whose edge failed is not asked for again on the next refresh; the next document is', async () => {
  const asked = [], L = EL.createEdgeLayer({ run: (d) => { asked.push(d); return { promise: Promise.reject(new Error('refused')), cancel() {} }; } });
  const a = { pieces: [] }, b = { pieces: [] };
  L.update(a, { batches: [] }); await new Promise((r) => setImmediate(r));
  L.update(a, { batches: [] }); L.update(a, { batches: [] });
  assert.equal(asked.length, 1); assert.equal(L.state().error, 'refused');
  L.update(b, { batches: [] }); assert.equal(asked.length, 2);
});
// THE LANE CHECK, KEPT WHILE ITS INPUTS ARE THE SAME (D680, the librarian's ruling of 2026-11-29 15:55Z; registered before the code in
// exo_memory/handback/p-d680-apron-lanecheck-O_2026-11-29.md §1). The export's lane check (src/export/pitlane.js laneForExport) runs ON in the edge job, as everywhere in the
// app; the job keeps its whole result while every input it reads is equal (edgejob.js laneOf), and reports the lane's reds on the HUD without hiding the apron.
const G = require('../../src/geom/index.js');
const PL = require('../../src/export/pitlane.js');
const GF = require('../../test/geom_fixtures.js');
const { DEFAULTS: PIT } = require('../../src/doc/pitlane.js');
const banked = (doc, s) => SC.sculpt(doc, { channel: 'phi', s0: s, r: 40, delta: 0.15 }).doc;
/** two job results' edges are the same: the same chunks, every array equal */
function sameEdge(a, b) {
  assert.equal(a.chunks.length, b.chunks.length, 'the same chunk count');
  a.chunks.forEach((c, i) => { const d = b.chunks[i]; assert.equal(c.cls, d.cls); assert.deepEqual(c.indices, d.indices, `chunk ${i}: the same indices`); assert.deepEqual(c.positions, d.positions, `chunk ${i}: the same positions`); });
}
const onRoad = (d) => D.setPitLane(d, { ...d.pitLane, offsetM: 0 });   // the lane laid on the road: its check finds reds
for (const [name, edit, kept, reds] of [
  ['an edit away from the lane (level-end banked at s 2000, its lane 100-900 m) keeps the lane', (d) => banked(d, 2000), true],
  ['an edit at the lane (banked at s 500) runs the check again', (d) => banked(d, 500), false],
  ['a lane field changed (offsetM 12 to 0, onto the road) runs the check again, and counts its reds', onRoad, false, true],
]) {
  test(`lane check: ${name}; the edge is a fresh job's, exactly`, () => {
    const doc = fixture('level-end-2026-11-09.t180track'), cache = J.createLaneCache();
    const first = J.runJob({ doc }, { laneCache: cache });
    assert.deepEqual(first.lane, { red: 0, kept: false }, 'the first job runs the check');
    const next = edit(doc), got = J.runJob({ doc: next }, { laneCache: cache });
    assert.equal(got.lane.kept, kept, kept ? 'kept: no input the check reads changed' : 'run again: an input the check reads changed');
    const fresh = J.runJob({ doc: next });
    sameEdge(got, fresh);
    assert.equal(got.lane.red, fresh.lane.red, 'the reds a fresh job counts');
    if (reds) assert.ok(got.lane.red > 0, `the lane on the road has reds: ${got.lane.red}`);
  });
}
/** the crossing of test/stacked_not_red.test.js with a 400 m lead and a lane beside it from 150 to 380 m; `roll` rolls only the far pass (s 517.8 m on), which crosses over the lane */
function crossingLane(roll) {
  const segs = GF.crossing(1.5, { lead: 400, tailRoll: roll }), p = G.buildPath(segs, { step: 2 }), m = G.buildMesh(p, segs, { lean: true });
  return { p, segs, m, lane: { ...PIT, side: 'R', leave: { word: 'lead', along: 150 }, rejoin: { word: 'lead', along: 380 } } };
}
test('lane check: the road\'s far pass rolled down onto the lane (outside the lane\'s window by s, over it by place) runs the check again, and finds its reds', () => {
  const cache = J.createLaneCache(), a = crossingLane(0), b = crossingLane(0.15);
  const ka = J.laneOf(cache, a.p, a.segs, a.m, a.lane);
  assert.equal(ka.kept, false); assert.equal(ka.pit.red.filter((x) => x.reason === 'self-intersection').length, 0, 'the lane clear of the pass above it');
  const again = J.laneOf(cache, a.p, a.segs, a.m, a.lane);
  assert.equal(again.kept, true, 'the same inputs keep the lane');
  const kb = J.laneOf(cache, b.p, b.segs, b.m, b.lane), fresh = PL.laneForExport(b.p, b.segs, b.m, b.lane);
  assert.equal(kb.kept, false, 'the pass over the lane changed: run again');
  assert.ok(kb.pit.red.some((x) => x.reason === 'self-intersection'), 'the pass meets the lane: red');
  assert.equal(kb.pit.red.length, fresh.red.length, 'the reds a fresh check finds');
});
test('lane check: a piece far before the lane renamed to the lane\'s word moves the lane to it (src/geom/pitlane.js anchorS takes the word\'s first piece): run again', () => {
  const two = (first) => { const segs = [{ id: first, kind: 'road', length: 400, profile: GF.FLAT }, { id: 'b', kind: 'road', length: 400, profile: GF.FLAT }], p = G.buildPath(segs, { step: 2 }); return { p, segs, m: G.buildMesh(p, segs, { lean: true }) }; };
  const lane = { ...PIT, side: 'R', leave: { word: 'b', along: 50 }, rejoin: { word: 'b', along: 350 } }, cache = J.createLaneCache(), a = two('a'), b = two('b');
  assert.equal(J.laneOf(cache, a.p, a.segs, a.m, lane).pit.lane.joins.leave.s, 450, 'the lane leaves on the second piece');
  const got = J.laneOf(cache, b.p, b.segs, b.m, lane), fresh = PL.laneForExport(b.p, b.segs, b.m, lane);
  assert.equal(got.kept, false, 'the word now names the first piece: run again');
  assert.equal(got.pit.lane.joins.leave.s, fresh.lane.joins.leave.s); assert.equal(got.pit.lane.joins.leave.s, 50, 'the lane moved to the first piece');
});
test('lane check: over a run of edits, every lane the job uses is the one a fresh check gives (the reds and the lane\'s mesh)', () => {
  const doc = fixture('level-end-2026-11-09.t180track'), cache = J.createLaneCache();
  const seq = [doc, banked(doc, 2000), banked(banked(doc, 2000), 500), D.setPitLane(doc, { ...doc.pitLane, width: doc.pitLane.width + 1 }), onRoad(doc), onRoad(doc), doc, banked(doc, 2600)];
  const keptAt = [];
  for (const d of seq) {
    const r = resolveDoc(d), p0 = G.buildPath(r.segments, { step: 2, closed: r.closed, start: r.start }), p = typeof r.lift === 'function' ? r.lift(p0) : p0, m = G.buildMesh(p, r.segments, { lean: true });
    const got = J.laneOf(cache, p, r.segments, m, d.pitLane), fresh = PL.laneForExport(p, r.segments, m, d.pitLane);
    keptAt.push(got.kept);
    assert.deepEqual(got.pit.red.map((x) => x.reason + x.detail), fresh.red.map((x) => x.reason + x.detail), 'the same reds');
    const pos = (x) => x.mesh.scene.root.children.map((n) => Array.from(n.children[0].positions));
    assert.deepEqual(pos(got.pit), pos(fresh), 'the same lane mesh');
  }
  assert.deepEqual(keptAt, [false, true, false, false, false, true, false, true], 'kept exactly where no input changed');
});
test('lane check: the HUD says how many problems the export would refuse in the lane, and the apron is still drawn; with none, it says nothing', async () => {
  const base = fixture('level-end-2026-11-09.t180track');
  for (const doc of [onRoad(base), base]) {
    const shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
    const f = liveFake(), hud = { textContent: '' }, red = J.runJob({ doc }).lane.red;
    const p = P.createPreview({ canvas: f.canvas, shell, win: f.win, hud, edgeRun: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }) });
    f.win.step(16); await new Promise((r) => setImmediate(r)); f.win.step(16);
    assert.equal(p.view().edge.shown, 'current', 'the apron is drawn');
    assert.equal(p.view().edge.laneRed, red);
    if (doc !== base) { assert.ok(red > 0, 'the lane on the road has reds'); assert.ok(hud.textContent.includes(` · pit lane: ${red} problems the export would refuse`), hud.textContent); } else { assert.equal(red, 0); assert.doesNotMatch(hud.textContent, /pit lane/); }
    p.dispose && p.dispose();
  }
});
