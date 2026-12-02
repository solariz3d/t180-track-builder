// edge-preview.test.js: node --test app/test/edge-preview.test.js
// D680. The user, 2026-11-29 01:10: "one thing that sticks in my head, is the miss match between the in game export having the apron, and then it doesnt show in the
// preview in track builder". The preview draws the apron's top, its join and the underside skin from the EXPORT's own functions (src/export/edgelay.js), built off the
// page (app/preview/edgejob.js), kept and drawn by app/preview/edgelayer.js, the renderer and the preview. Registered before the code:
// exo_memory/handback/p-d680-apron-preview-O_2026-11-29.md §1. Rows:
//   1  the preview's edge IS the export's: edgejob.runJob({ doc }) against fromwords.js buildFromSegments(...shell.exportArgs)'s acScene, node by node in the kn5's order within
//      each class and material: the same chunks, the same indices, every position within 1e-6 m. A closed lap, the same lap with a 3.5 m apron, an open track (the TEST
//      export) and an open track with a pit lane. The export is the PAGE's: the set its Export and Test export pass (app/index.html `{ textures: textureSet }`, the textures
//      panel's, asphalt by default: app/core/textures.js), so the light hull thins the underside as the kn5 holds it (B's role-3 read, §2.8: untextured, row 1 compared the
//      preview with an export the page never writes); the job gets the same set (edgerunner.js packTextures)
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
const CT = require('../core/textures.js');
const { packTextures } = require('../preview/edgerunner.js');

const FIX = path.join(__dirname, '..', '..', 'test', 'fixtures');
const fixture = (f) => D.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));

/** the export's edge nodes, grouped by class and material name, each group in the kn5's order */
function grouped(nodes, materials, clsOf, matOf) {
  const g = new Map();
  for (const n of nodes) { const k = `${clsOf(n)}|${materials[matOf(n)].name}`; if (!g.has(k)) g.set(k, []); g.get(k).push(n); }
  return g;
}
/** the set the page's textures panel announces for this track (app/core/textures.js createCoreTextures, asphalt: its default), which the page's Export passes */
function pageSet(doc, kind = 'asphalt') {
  const r = resolveDoc(doc), set = CT.createCoreTextures({ segments: () => r.segments, closed: () => !!r.closed, kind }).current();
  if (kind === 'solid') assert.equal(set, null, 'a solid colour is no set: the export lays the road undressed'); else assert.ok(set, 'the page has a texture set for this track');
  return set;
}
// A set, and its pack, hold a 5.6 MB image: an assertion that compares one WHOLE and fails renders its diff element by element and took every gigabyte the machine had
// (D680 role 4: the edge harness's mutants T2, T4 and T7, each run alone, took the free memory under 8 GB in about 25 s before any row failed; T6 to 9.2 GB). So a set is
// compared by identity, and a pack by its small fields with its images' bytes compared apart; a failure is then a short message.
const named = (x, set) => (x === null || x === undefined ? x : x === set ? 'the page\'s set' : 'another value');
const smallPack = (p) => (p ? { ...p, textures: p.textures.map((t) => ({ ...t, dds: `${t.dds.byteLength} bytes` })) } : p);
function assertSamePack(got, want, what) {
  assert.deepEqual(smallPack(got), smallPack(want), what);
  if (want) want.textures.forEach((t, i) => assert.ok(Buffer.from(got.textures[i].dds).equals(Buffer.from(t.dds)), `${what}: the image ${t.name} byte for byte`));
}
async function exported(doc, textures = null) {
  const sh = await createCoreShell({ autosaveMs: 0 }); sh.adopt(doc);
  const ex = FW.buildFromSegments(...sh.exportArgs(doc.closed ? { textures } : { textures, test: true })), sc = ex.acScene;
  return grouped(sc.root.children.filter((n) => n.type === 'mesh' && EDGE.test(n.name)), sc.materials, (n) => EDGE.exec(n.name)[1], (n) => n.material);
}

const CASES = [
  ['a closed lap (F1)', () => fixture('F1-bowl-default-lap-closed.core2.json')],
  ['the same lap with a 3.5 m apron', () => D.setEdgeApron(fixture('F1-bowl-default-lap-closed.core2.json'), 3.5)],
  // D680 merge (pane C): A's two knobs at non-default values inside their ranges (src/core/document.js APRON_SLOPE_MIN/MAX_DEG, UNDERSIDE_MIN/MAX_M), so the slope
  // and the depth are proven to reach the preview by the same call that lays them in the export (src/export/edgelay.js layEdge)
  ['the same lap with a 28° apron slope', () => D.setEdgeApronSlope(fixture('F1-bowl-default-lap-closed.core2.json'), 28)],
  ['the same lap with a 1.3 m underside', () => D.setUndersideDepth(fixture('F1-bowl-default-lap-closed.core2.json'), 1.3)],
  // D683: a flat apron over a 3 m underside, the hull shaped round the track's own plank (underskin.js hullPlank: the skin's edge raised, its edge columns kept)
  ['the same lap with a flat apron over a 3 m underside', () => D.setUndersideDepth(D.setEdgeApronSlope(fixture('F1-bowl-default-lap-closed.core2.json'), 0), 3)],
  // a slope set on a banked road is measured from level, the plank and the hull turned row by row by the roll (src/export/underskin.js plankAt)
  ['a road banked 30° with the slope set to 0°, from level (an open track, the TEST export)', () => D.setEdgeApronSlope(((X) => X.extend(X.extend(D.createDoc('bank'), { length: 100, family: 'bowl', first: { w: 20, c: 0 } }), { length: 200, transition: 120, targets: { phi: (30 * Math.PI) / 180 } }))(require('../../src/core/extend.js')), 0)],
  ['an open track, the TEST export (light-hull)', () => fixture('light-hull-2026-11-02.t180track')],
  ['an open track with a pit lane (level-end)', () => fixture('level-end-2026-11-09.t180track')],
  ['a closed lap (F1) with the road surface a solid colour (no set)', () => fixture('F1-bowl-default-lap-closed.core2.json'), 'solid'],
];
for (const [name, make, kind] of CASES) {
  test(`row 1: the preview's edge is the export's, to 1e-6 m: ${name}`, async () => {
    const doc = make(), set = pageSet(doc, kind), want = await exported(doc, set), res = J.runJob({ doc, textures: packTextures(set, doc) });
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
  // AMENDED BY NAME (D680 role 4, the librarian's ruling on B's role-3 read): the message carries the page's texture set beside the document, null with none
  assert.deepEqual(w.sent, [{ id: 1, doc, textures: null }]);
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
// AMENDED BY NAME (D680 role 4, item 4 of the librarian's ruling on B's role-3 read): level-end is an OPEN track, where a Test export lays the lane with its reds as
// warnings, so its line no longer says the export would refuse; a CLOSED lap's does (F1 with its lane on p5, 3 reds)
test('lane check: the HUD says how many problems the lane has, which a closed lap\'s export would refuse and an open track\'s Test export lists as warnings; the apron is still drawn; with none, it says nothing', async () => {
  const base = fixture('level-end-2026-11-09.t180track');
  for (const doc of [onRoad(base), base, f1Lane()]) {
    const shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
    const f = liveFake(), hud = { textContent: '' }, red = J.runJob({ doc }).lane.red;
    const p = P.createPreview({ canvas: f.canvas, shell, win: f.win, hud, edgeRun: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }) });
    f.win.step(16); await new Promise((r) => setImmediate(r)); f.win.step(16);
    assert.equal(p.view().edge.shown, 'current', 'the apron is drawn');
    assert.equal(p.view().edge.laneRed, red);
    if (doc === base) { assert.equal(red, 0); assert.doesNotMatch(hud.textContent, /pit lane/); } else {
      assert.ok(red > 0, 'the lane has reds');
      const words = doc.closed ? 'the export would refuse' : 'a Test export would list as warnings';
      assert.ok(hud.textContent.includes(` · pit lane: ${red} problems ${words}`), hud.textContent);
    }
    p.dispose && p.dispose();
  }
});

// D682 ROLE 1 (his word, 2026-11-30 08:55, "4. yes?": the checker counts the lane too; B's role-3 read §2.6 item 3: the HUD's "pit lane: 1611 problems" stood beside the
// checker panel's "0 red"). The preview announces its lane as 't180:lane' { state, red, closed, text }, text the HUD's own words; the checker panel (app/validate-ui/index.js)
// lists that line and counts it, red on a closed lap (the export refuses), amber on an open track (a Test export warns); while the edge is building or stale it says the
// lane is being checked and counts none of it. These rows mount the real panel on a fake page beside the real preview, and compare what each shows.
const fakeDom = require('./palette-fakedom.js');
/** the checker panel mounted on a fake page whose document carries events (add, remove, dispatch); the shell shows `doc`. Returns { head(), laneLine(), bus, done() } */
function checkerOn(doc, { before = null } = {}) {
  const restore = fakeDom.install(), had = { CustomEvent: global.CustomEvent, raf: global.requestAnimationFrame }, L = {};
  const make = global.document.createElement;
  global.document.createElement = (t) => { const e = make(t); let st = {}; Object.defineProperty(e, 'style', { get: () => st, set: (v) => { st = typeof v === 'string' ? { cssText: v } : v; } });
    if (t === 'canvas') e.getContext = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}) }); return e; };
  global.document.addEventListener = (k, f) => { (L[k] = L[k] || []).push(f); };
  global.document.removeEventListener = (k, f) => { L[k] = (L[k] || []).filter((g) => g !== f); };
  global.document.dispatchEvent = (e) => { for (const f of (L[e.type] || []).slice()) f(e); return true; };
  global.CustomEvent = class { constructor(type, o = {}) { this.type = type; this.detail = o.detail; } }; global.requestAnimationFrame = (f) => f();
  if (before) global.document.addEventListener('t180:lane-request', before);
  const shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
  const root = new fakeDom.Element('div'); root.dispatchEvent = () => true;
  const m = require('../validate-ui/index.js').mount(root, shell);
  const lane = () => root.querySelector('.v-lane');
  return { head: () => root.querySelector('.v-summary').textContent, laneLine: () => (lane() ? { text: lane().textContent, style: String(lane().style.cssText || '') } : null),
    send: (detail) => global.document.dispatchEvent(new global.CustomEvent('t180:lane', { detail })),
    done: () => { m.dispose(); restore(); global.CustomEvent = had.CustomEvent; global.requestAnimationFrame = had.raf; } };
}
const counts = (head) => { const m = /^(\d+) red · (\d+) amber/.exec(head); assert.ok(m, `the head counts: ${head}`); return [Number(m[1]), Number(m[2])]; };
const HUD_LANE = /pit lane: (\d+) problems (the export would refuse|a Test export would list as warnings)/;
test('checker lane: the checker panel counts the pit lane\'s problems with the HUD\'s count and words: 1611 on level-end\'s lane laid on the road (open: what a Test export warns about), 3 on F1 with its lane (closed: red)', async () => {
  const want = [];
  for (const doc of [onRoad(fixture('level-end-2026-11-09.t180track')), f1Lane()]) {
    const C = checkerOn(doc), head0 = C.head(), [red0, amber0] = counts(head0);
    assert.equal(C.laneLine(), null, 'control: no lane line before the preview has checked the lane');
    const f = liveFake(), hud = { textContent: '' };
    const p = P.createPreview({ canvas: f.canvas, shell: { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} }, win: f.win, hud,
      edgeRun: (d) => ({ promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }), onLane: (l) => C.send(l) });
    f.win.step(16); await new Promise((r) => setImmediate(r)); f.win.step(16);
    const h = HUD_LANE.exec(hud.textContent);
    assert.ok(h, `the HUD counts the lane: ${hud.textContent}`);
    const n = Number(h[1]), closed = !!resolveDoc(doc).closed, line = C.laneLine();
    want.push([n, closed]);
    assert.ok(line, 'the checker panel lists the lane');
    assert.equal(line.text, h[0], 'the checker panel\'s line is the HUD\'s, word for word');
    assert.deepEqual(counts(C.head()), closed ? [red0 + n, amber0] : [red0, amber0 + n], closed ? 'a closed lap: the lane\'s problems are counted red' : 'an open track: counted amber, as warnings');
    assert.match(line.style, closed ? /--bad-text/ : /--warn-text/, 'the line in the colour of what it counts as');
    p.dispose && p.dispose(); C.done();
  }
  assert.deepEqual(want, [[1611, false], [3, true]], 'the two lanes: 1611 problems on the open track, 3 on the closed lap');
});
test('checker lane: while the edge is being built the checker panel says the pit lane is being checked and counts none of it; a track with no pit lane shows nothing new', async () => {
  const plain = fixture('F1-bowl-default-lap-closed.core2.json'), seen = [];
  // the preview's side: a lane whose job has not landed is 'checking'; a track with no lane is 'none'
  for (const doc of [f1Lane(), plain]) {
    const f = liveFake(), got = [];
    const p = P.createPreview({ canvas: f.canvas, shell: { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} }, win: f.win, hud: { textContent: '' },
      edgeRun: () => ({ promise: new Promise(() => {}), cancel() {} }), onLane: (l) => got.push(l.state) });
    f.win.step(16); f.win.step(16);
    seen.push(got[got.length - 1]); p.dispose && p.dispose();
  }
  assert.deepEqual(seen, ['checking', 'none'], 'the preview announces a lane being checked, and no lane');
  // the panel's side, mounted after the preview: it asks for the lane at once ('t180:lane-request') and shows the answer
  const C = checkerOn(f1Lane(), { before: (e) => e.detail.reply({ state: 'checking', red: null, closed: true, text: null }) }), [red0, amber0] = counts(C.head());
  assert.deepEqual(C.laneLine() && C.laneLine().text, 'pit lane: being checked…', 'asked at mount: being checked');
  C.send({ state: 'current', red: 3, closed: true, text: 'pit lane: 3 problems the export would refuse' });
  assert.deepEqual(counts(C.head()), [red0 + 3, amber0], 'the shown lap\'s count, once it is the shown lap\'s');
  C.send({ state: 'checking', red: null, closed: true, text: null });
  assert.deepEqual([C.laneLine().text, counts(C.head())], ['pit lane: being checked…', [red0, amber0]], 'stale again: no count, being checked');
  C.done();
  const N = checkerOn(plain), head = N.head();
  N.send({ state: 'none', red: null, closed: true, text: null });
  assert.deepEqual([N.laneLine(), N.head()], [null, head], 'no pit lane: nothing new');
  N.done();
});
// D680 ROLE 4 (the librarian's ruling on B's role-3 read, exo_memory/loop/packet_t180_apron_in_preview_and_tunable_2026-11-29.md "Ruling on role 3"): the preview's edge is
// laid with the page's texture set (row 1 above), and the HUD never counts a lane that is not the shown lap's. Written before the code, each red on 1520a7d.
const tick = () => new Promise((r) => setImmediate(r));
/** F1's closed bowl lap with a pit lane on its last bowl (p5, 30 to 270 m): the lane's own check finds 3 reds; a Climb's OPEN lap (s0 745 m, r 80 m, 8e-3) finds 4 */
const f1Lane = () => D.setPitLane(fixture('F1-bowl-default-lap-closed.core2.json'), { ...D.PIT_DEFAULT, side: 'R', leave: { word: 'p5', along: 30 }, rejoin: { word: 'p5', along: 270 } });
test('row 5: the runner sends the page\'s texture set with the document, packed as the export\'s own process gets it', () => {
  const { W, made } = fakeWorkers(), r = createEdgeRunner({ WorkerCtor: W }), doc = fixture('F1-bowl-default-lap-closed.core2.json'), set = pageSet(doc);
  r.run(doc, set);
  assert.equal(made[0].sent.length, 1); assert.equal(made[0].sent[0].id, 1); assert.equal(made[0].sent[0].doc, doc);
  assertSamePack(made[0].sent[0].textures, packTextures(set, doc), 'the page\'s set, packed');
  assert.ok(made[0].sent[0].textures.slotsById.length === doc.pieces.length, 'the slots of every piece');
});
test('row 3: the layer asks for the edge with the page\'s texture set; another set for the same document asks again, the same set does not', async () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), t = TM.createTrackModel().update(resolveDoc(doc)), runs = [];
  const L = EL.createEdgeLayer({ run: (d, s) => { runs.push([d, s]); return { promise: Promise.resolve(J.runJob({ doc: d, textures: packTextures(s, d) })), cancel() {} }; } });
  const set = pageSet(doc);
  L.setTextures(set); L.update(doc, t); await tick();
  assert.deepEqual(runs.map(([d, x]) => [d === doc, named(x, set)]), [[true, 'the page\'s set']], 'the first job carries the set');
  assert.equal(L.state().shown, 'current');
  L.setTextures(pageSet(doc)); await tick();
  assert.equal(runs.length, 1, 'a set made again with the same slots: the edge is the same, nothing asked');
  L.setTextures(null);
  assert.notEqual(L.state().shown, 'current', 'the edge laid with the set is not the one for no set');
  await tick();
  assert.deepEqual(runs.map((r) => named(r[1], set)), ['the page\'s set', null], 'no set: asked again, undressed');
  assert.equal(L.state().shown, 'current');
  assert.deepEqual(L.batches().map((b) => b.positions.length), J.runJob({ doc }).chunks.map((c) => c.positions.length), 'the edge drawn is the undressed one');
});
// (D680, the chair 11:15Z on B's re-read §4.5: every open ran TWO edge jobs, the first posted with no set and about 19.5 s fresh on t02, so the underside the Export writes
// landed about 39.6 s after opening.) On the page the layer is given waitForSet: it asks for nothing until the page first announces its set, and a timer it is given lets the
// ask go undressed when no announcement comes, so the edge can never hang on a road surface that failed to start.
const waitClock = () => { const c = { fns: [], ms: [], setTimeout: (f, ms) => { c.fns.push(f); c.ms.push(ms); return c.fns.length; }, clearTimeout: (id) => { c.fns[id - 1] = null; }, fire: () => c.fns.splice(0).forEach((f) => f && f()) }; return c; };
const never = () => ({ promise: new Promise(() => {}), cancel() {} });
test('set wait: the first edge job carries the texture set the page announces after the preview\'s first update; one job at the open, not two', () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), runs = [], clock = waitClock();
  const L = EL.createEdgeLayer({ run: (d, s) => { runs.push([d, s]); return never(); }, waitForSet: { ms: 10000, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout } });
  L.update(doc, null);
  assert.equal(runs.length, 0, 'nothing is asked before the page announces its set');
  assert.equal(L.state().building, true, 'while it waits the HUD says the apron is building');
  const set = pageSet(doc); L.setTextures(set);
  assert.deepEqual(runs.map(([d, x]) => [d === doc, named(x, set)]), [[true, 'the page\'s set']], 'the first job carries the set');
  clock.fire();
  assert.equal(runs.length, 1, 'the fallback was cleared: nothing more is asked');
});
test('set wait: with no announcement the fallback asks undressed after its time, so the edge never hangs; an announced null (a solid colour) counts as an announcement', () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), runs = [], clock = waitClock();
  const L = EL.createEdgeLayer({ run: (d, s) => { runs.push(s); return never(); }, waitForSet: { ms: 10000, setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout } });
  L.update(doc, null); L.update(doc, null);
  assert.deepEqual([runs.length, clock.ms], [0, [10000]], 'waiting, with one fallback set for 10 s however often the layer is updated');
  clock.fire();
  assert.deepEqual(runs, [null], 'the fallback fired: asked once, undressed');
  const runs2 = [], clock2 = waitClock();
  const L2 = EL.createEdgeLayer({ run: (d, s) => { runs2.push(s); return never(); }, waitForSet: { ms: 10000, setTimeout: clock2.setTimeout, clearTimeout: clock2.clearTimeout } });
  L2.update(doc, null); L2.setTextures(null);
  assert.deepEqual(runs2, [null], 'a solid colour announces no set: asked at once, undressed');
  assert.throws(() => EL.createEdgeLayer({ run: never, waitForSet: { ms: 10000 } }), /waitForSet/, 'a wait with no timer is refused, loudly');
});
test('lane check: B\'s replay, a Climb on a closed lap: the drag\'s open lap starts no edge job, and the HUD never counts a lane that is not the shown lap\'s', async () => {
  const doc0 = f1Lane(), runs = [], seen = [];
  const L = EL.createEdgeLayer({ run: (d) => { runs.push(d); return { promise: new Promise((res) => setTimeout(() => res(J.runJob({ doc: d })), 5)), cancel() {} }; } });
  const settle = async () => { while (L.state().building) { seen.push(L.state().laneRed); await new Promise((r) => setTimeout(r, 10)); } };
  L.update(doc0, null); await settle();
  assert.equal(L.state().laneRed, 3, 'the closed lap\'s lane: 3 reds');
  const sh = await createCoreShell({ autosaveMs: 0 }); sh.adopt(doc0);
  sh.beginBrush({ tool: 'climb', s0: 745, r: 80 }); sh.brushTo(8e-3);
  const open = sh.getState().history.present;
  assert.equal(open.closed, false, 'the drag runs on the lap opened');
  assert.equal(J.runJob({ doc: open }).lane.red, 4, 'the open lap\'s lane has 4 reds, not the closed lap\'s 3');
  L.update(open, null, { brush: true });   // preview.js: the refresh during the drag (the shell's brush open)
  sh.endBrush(); await sh.brushRelease();
  const closed = sh.getState().history.present;
  assert.equal(closed.closed, true, 'released: closed again');
  L.update(closed, null);
  await settle();
  assert.deepEqual(runs, [doc0, closed], 'no job for the open lap: the unedited lap, then the re-closed one');
  assert.ok(!seen.includes(4), `the open lap's count never shown (counts while building: ${JSON.stringify(seen)})`);
  assert.equal(L.state().shown, 'current'); assert.equal(L.state().laneRed, J.runJob({ doc: closed }).lane.red);
});
test('lane check: while the edge is stale, no lane count; once the new edge is shown, its own', async () => {
  const doc0 = f1Lane(), next = banked(doc0, 300); let release = null;
  const L = EL.createEdgeLayer({ run: (d) => { const res = J.runJob({ doc: d }); return { promise: d === doc0 ? Promise.resolve(res) : new Promise((r) => { release = () => r(res); }), cancel() {} }; } });
  L.update(doc0, null); await tick();
  assert.equal(L.state().laneRed, 3);
  L.update(next, null);
  assert.equal(L.state().shown, 'stale'); assert.equal(L.state().laneRed, null, 'the shown edge is the last document\'s: its count is not this one\'s');
  release(); await tick(); await tick();
  assert.equal(L.state().shown, 'current'); assert.equal(L.state().laneRed, J.runJob({ doc: next }).lane.red);
});
test('lane check: the preview asks for no edge while the shell\'s brush drag is open, and asks for the document the release leaves', async () => {
  const doc = fixture('light-hull-2026-11-02.t180track'), lap = TM.createTrackModel().update(resolveDoc(doc)).path.lengthM, brush = { mode: 'rate', channel: 'kh', s0: lap / 2, r: 30 };
  const dragged = SC.sculpt(doc, { channel: 'kh', s0: brush.s0, r: brush.r, delta: 0.002 }).doc, subs = [], asked = [];
  let st = { resolved: resolveDoc(doc), history: { present: doc } };
  const shell = { getState: () => st, subscribe: (f) => { subs.push(f); return () => {}; } };
  const f = liveFake(), p = P.createPreview({ canvas: f.canvas, shell, win: f.win, edgeRun: (d) => { asked.push(d); return { promise: Promise.resolve(J.runJob({ doc: d })), cancel() {} }; } });
  const emit = async (s) => { st = s; for (const g of subs) g(s); for (let i = 0; i < 4; i++) { f.win.step(16); await tick(); } };
  await emit(st);
  assert.deepEqual(asked, [doc]);
  await emit({ resolved: resolveDoc(dragged), history: { present: dragged }, brush });
  assert.deepEqual(asked, [doc], 'the drag\'s document is not asked for');
  await emit({ resolved: resolveDoc(dragged), history: { present: dragged } });
  assert.deepEqual(asked, [doc, dragged], 'released: its document is');
  p.dispose && p.dispose();
});
test('row 4: the preview lays its edge with the texture set the page announces, and asks again when the set changes', async () => {
  const doc = fixture('F1-bowl-default-lap-closed.core2.json'), set = pageSet(doc), asked = [];
  const shell = { getState: () => ({ resolved: resolveDoc(doc), history: { present: doc } }), subscribe: () => () => {} };
  const f = liveFake(), p = P.createPreview({ canvas: f.canvas, shell, win: f.win, edgeRun: (d, s) => { asked.push(s); return { promise: Promise.resolve(J.runJob({ doc: d, textures: packTextures(s, d) })), cancel() {} }; } });
  f.win.step(16); await tick(); f.win.step(16);
  assert.deepEqual(asked, [null], 'no set announced yet: the edge laid undressed');
  p.setTextureSet(set, 'asphalt'); f.win.step(16); await tick(); f.win.step(16);
  assert.deepEqual(asked.map((x) => named(x, set)), [null, 'the page\'s set'], 'the set announced (the asphalt the preview draws as its plain road): asked again with it');
  assert.equal(p.view().edge.shown, 'current');
  p.dispose && p.dispose();
});
