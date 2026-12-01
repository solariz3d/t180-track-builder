// edgejob.js: THE EDGE the preview draws (the apron's top, its join and the underside skin), built from a track document by the EXPORT's own functions
// (src/export/edgelay.js edgeScene), off the page in app/preview/edgeworker.js (D680; the user, 2026-11-29 01:10: "the miss match between the in game export having
// the apron, and then it doesnt show in the preview"). Plain data in, transferable arrays out; no DOM, so it runs in node for the tests and in place where a page has no worker.
//
//   runJob({ doc, textures }, { laneCache }) -> { chunks, materials, lane, ms }
//     textures: the page's texture set as plain data (app/preview/edgerunner.js packTextures, the export's own packing), or null: the road is dressed with it
//     (src/texture/set.js withTextureSet) before the edge is laid, as the export does, so the light hull thins the underside as the kn5 holds it (D680 role 4)
//     the document resolved as the overlap check resolves it (app/core/overlapjob.js resolveDoc: the shell's own segments, start and offset lift), its path built as the
//     export builds it (src/export/fromwords.js buildFromSegments: step 2, closed as the track is), its mesh LEAN (the edge reads only the road's own vertices: equal
//     to the full mesh's, measured on 0ba1da9), the pit lane as the export builds it for its apron (src/export/pitlane.js laneForExport, the lane's own mesh), then edgeScene
//     with edgeOptsOf(doc): the export's options for the edge, from the document.
//     chunks:    [{ cls, material, positions, normals, uvs, indices, lo, hi, runs }], one per merged node, in the kn5's order: cls the node's class (edgelay.js EDGE), material the
//                index into `materials`, the arrays the export's own (indices as Uint16: a merged node holds at most acready.js MERGE_MAX_VERTS vertices), lo/hi its world box, runs the
//                world box of each edgelayer.js RUN_V vertices in turn ([lo xyz, hi xyz] each; app/preview/edgelayer.js tests them against the road that changed)
//     materials: the edge's materials as the export names and shades them (apron.js apronMaterial, shadeOf; underskin.js)
//     lane:      { red, kept } with a pit lane, else null: red the count of the lane check's reds (a closed lap's export refuses on them; the apron is drawn all the same),
//                kept whether the lane came from `laneCache` (createLaneCache; see laneOf below) instead of a fresh check
//     ms:        how long the job took
//   An empty track gives no chunks. A track the export's functions refuse throws their error.
'use strict';

const G = require('../../src/geom/index.js');
const { resolveDoc } = require('../core/overlapjob.js');
const { laneForExport } = require('../../src/export/pitlane.js');
const { EDGE, edgeOptsOf, edgeScene } = require('../../src/export/edgelay.js');
const { withTextureSet } = require('../../src/texture/set.js');
const { unpackSet } = require('../export/exportjob.js');
const { RUN_V } = require('./edgelayer.js');

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function boxOf(P) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], runs = new Float32Array(Math.ceil(P.length / 3 / RUN_V) * 6);
  for (let k = 0, r = -1; k < P.length; k += 3) {
    if ((k / 3) % RUN_V === 0) { r++; runs.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], r * 6); }
    for (let d = 0; d < 3; d++) { const v = P[k + d]; if (v < lo[d]) lo[d] = v; if (v > hi[d]) hi[d] = v; if (v < runs[r * 6 + d]) runs[r * 6 + d] = v; if (v > runs[r * 6 + 3 + d]) runs[r * 6 + 3 + d] = v; }
  }
  return { lo, hi, runs };
}

// THE LANE'S CHECK, KEPT WHILE ITS INPUTS ARE THE SAME (D680, the librarian's ruling of 2026-11-29 15:55Z: the check cost about 4 s a job on his biggest laps and showed
// nothing). laneForExport runs with its self-check ON, as everywhere in the app; laneOf keeps its WHOLE result while every input it reads is equal, compared value by value
// (copies, no hash), so a kept lane is the result of a check run on inputs equal to these. What it reads (src/export/pitlane.js, src/geom/pitlane.js, by reading at 2269b4d):
//   the lane's fields; every segment's id and length and the path's first s (the anchors and starts); along the road, the path's samples, the segments and the mesh's cells
//   from WINDOW_M before the lane leaves to WINDOW_M after it rejoins (spanGaps reads 10 m, infill 4 m, buildPitLane between the ends); and by place, every road triangle
//   laneCheck can reach (its lane triangles' boxes, and each lane vertex's normal segment REACH_M each way), with the s the self-check's soup gives it: a bridge over the lane
//   is far in s. The region taken is every cell whose box meets the lane mesh's box grown by REACH_M: more than laneCheck reaches, which costs a miss, never a stale lane.
const WINDOW_M = 10, REACH_M = 2;

/** One cache: the inputs of the last lane checked, and its result. A worker holds one; a test makes its own. */
const createLaneCache = () => ({ inputs: null, pit: null });

/** the soup's s for a cell's vertices (src/geom/bvh.js soup: a seam carries its seam's s, a cell its rows' s) */
function cellS(mesh, k) {
  const rec = mesh.cells[k], st = mesh._state, m = mesh.scene.root.children[k].children[0];
  if (rec.seam) return Float64Array.of(st.seams[rec.piece].s);
  return Float64Array.from(st.pieces[rec.piece].cells[Number(m.name.slice(m.name.lastIndexOf('_') + 1))].rowS);
}
function nodeBox(node) {
  const M = node.matrix, P = node.children[0].positions, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    for (let d = 0; d < 3; d++) { const w = x * M[d] + y * M[4 + d] + z * M[8 + d] + M[12 + d]; if (w < lo[d]) lo[d] = w; if (w > hi[d]) hi[d] = w; }
  }
  return { lo, hi };
}
/** every input the lane's check reads, for the lane `pit` checked last (its ends set the window, its mesh the region): strings and typed arrays, compared exactly */
function laneInputs(pit, p, segs, mesh, pitLane) {
  const out = [`lane ${JSON.stringify(pitLane)}`, `starts ${JSON.stringify([p.samples[0].s, segs.map((g) => [g.id, g.length])])}`];
  const a = pit.lane.joins.leave.s - WINDOW_M, b = pit.lane.joins.rejoin.s + WINDOW_M, S = p.samples;
  let i0 = S.findIndex((x) => x.s >= a); if (i0 < 0) i0 = S.length - 1;
  let i1 = i0; while (i1 < S.length - 1 && S[i1].s <= b) i1++;
  for (let i = Math.max(0, i0 - 1); i <= Math.min(S.length - 1, i1 + 1); i++) out.push(`sample ${i} ${JSON.stringify(S[i])}`);
  let s = S[0].s; segs.forEach((g, k) => { if (s <= b && s + g.length >= a) out.push(`segment ${k} ${JSON.stringify(g)}`); s += g.length; });
  const lb = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
  for (const n of pit.mesh.scene.root.children) { const x = nodeBox(n); for (let d = 0; d < 3; d++) { lb.lo[d] = Math.min(lb.lo[d], x.lo[d] - REACH_M); lb.hi[d] = Math.max(lb.hi[d], x.hi[d] + REACH_M); } }
  const kids = mesh.scene.root.children;
  for (let k = 0; k < kids.length; k++) {
    const rec = mesh.cells[k], inWindow = rec.s1 >= a && rec.s0 <= b;
    if (!inWindow) { const x = nodeBox(kids[k]); if ([0, 1, 2].some((d) => x.hi[d] < lb.lo[d] || x.lo[d] > lb.hi[d])) continue; }
    const m = kids[k].children[0];
    out.push(`cell ${k} ${JSON.stringify(rec)} ${m.name}`, Float64Array.from(kids[k].matrix), Float32Array.from(m.positions), Float32Array.from(m.normals), m.uvs ? Float32Array.from(m.uvs) : 'no uvs', Uint32Array.from(m.indices), cellS(mesh, k));
  }
  return out;
}
function sameInputs(x, y) {
  if (!x || !y || x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) {
    const u = x[i], v = y[i];
    if (typeof u === 'string' || typeof v === 'string') { if (u !== v) return false; continue; }
    if (u.constructor !== v.constructor || u.length !== v.length) return false;
    for (let j = 0; j < u.length; j++) if (u[j] !== v[j]) return false;
  }
  return true;
}
/** the export's lane for these inputs: { pit: laneForExport's result, kept }. Kept from `cache` while every input it reads is equal; otherwise checked again and stored. */
function laneOf(cache, p, segs, mesh, pitLane) {
  if (cache && cache.pit && sameInputs(laneInputs(cache.pit, p, segs, mesh, pitLane), cache.inputs)) return { pit: cache.pit, kept: true };
  const pit = laneForExport(p, segs, mesh, pitLane);   // the lane's self-check runs as the export's does (the librarian's ruling, 2026-11-29 14:38Z: no file of the app turns it off)
  if (cache) { cache.pit = pit; cache.inputs = laneInputs(pit, p, segs, mesh, pitLane); }
  return { pit, kept: false };
}

function runJob({ doc, textures = null }, { laneCache = null } = {}) {
  if (!doc || !Array.isArray(doc.pieces)) throw new TypeError('edgejob: needs a track document');
  const t0 = now(), r = resolveDoc(doc), segs = r.segments;
  if (!segs.some((g) => g.kind === 'road')) return { chunks: [], materials: [], ms: Math.round(now() - t0) };
  const p0 = G.buildPath(segs, { step: 2, closed: r.closed, start: r.start }), p = typeof r.lift === 'function' ? r.lift(p0) : p0;
  const mesh = G.buildMesh(p, segs, { lean: true });
  let lane = null, laneState = null;
  if (doc.pitLane) {
    const { pit, kept } = laneOf(laneCache, p, segs, mesh, doc.pitLane);
    lane = { side: doc.pitLane.side, s0: pit.lane.joins.leave.s, s1: pit.lane.joins.rejoin.s, mesh: pit.mesh };
    laneState = { red: pit.red.length, kept };   // the lane's reds, which a closed lap's export refuses on: reported on the HUD, the apron still drawn (a TEST export lays it)
  }
  // the road as the export dresses it before it lays the edge (fromwords.js buildFromSegments: withTextureSet, then layEdge); the lane check above reads the undressed mesh, as the export's does
  const road = textures ? withTextureSet(mesh.scene, mesh, segs, unpackSet(textures)) : mesh.scene;
  const scene = edgeScene(mesh, segs, edgeOptsOf(doc), lane, road);
  const chunks = scene.root.children.map((n) => {
    const positions = Float32Array.from(n.positions), { lo, hi, runs } = boxOf(positions);
    if (positions.length / 3 > 65535) throw new Error(`edgejob: ${n.name} holds ${positions.length / 3} vertices, more than a 16-bit index reaches`);
    return { cls: EDGE.exec(n.name)[1], material: n.material, positions, normals: Float32Array.from(n.normals), uvs: n.uvs ? Float32Array.from(n.uvs) : null, indices: Uint16Array.from(n.indices), lo, hi, runs };
  });
  return { chunks, materials: scene.materials, lane: laneState, ms: Math.round(now() - t0) };
}

/** The arrays of a job's result, for postMessage's transfer list. */
const transferOf = (res) => res.chunks.flatMap((c) => [c.positions.buffer, c.normals.buffer, c.indices.buffer, c.runs.buffer, ...(c.uvs ? [c.uvs.buffer] : [])]);

module.exports = { runJob, transferOf, createLaneCache, laneOf, WINDOW_M, REACH_M };
