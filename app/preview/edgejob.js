// edgejob.js: THE EDGE the preview draws (the apron's top, its join and the underside skin), built from a track document by the EXPORT's own functions
// (src/export/edgelay.js edgeScene), off the page in app/preview/edgeworker.js (D680; the user, 2026-11-29 01:10: "the miss match between the in game export having
// the apron, and then it doesnt show in the preview"). Plain data in, transferable arrays out; no DOM, so it runs in node for the tests and in place where a page has no worker.
//
//   runJob({ doc }) -> { chunks, materials, ms }
//     the document resolved as the overlap check resolves it (app/core/overlapjob.js resolveDoc: the shell's own segments, start and offset lift), its path built as the
//     export builds it (src/export/fromwords.js buildFromSegments: step 2, closed as the track is), its mesh LEAN (the edge reads only the road's own vertices: equal
//     to the full mesh's, measured on 0ba1da9), the pit lane as the export builds it for its apron (src/export/pitlane.js laneForExport, the lane's own mesh), then edgeScene
//     with edgeOptsOf(doc): the export's options for the edge, from the document.
//     chunks:    [{ cls, material, positions, normals, uvs, indices, lo, hi, runs }], one per merged node, in the kn5's order: cls the node's class (edgelay.js EDGE), material the
//                index into `materials`, the arrays the export's own (indices as Uint16: a merged node holds at most acready.js MERGE_MAX_VERTS vertices), lo/hi its world box, runs the
//                world box of each edgelayer.js RUN_V vertices in turn ([lo xyz, hi xyz] each; app/preview/edgelayer.js tests them against the road that changed)
//     materials: the edge's materials as the export names and shades them (apron.js apronMaterial, shadeOf; underskin.js)
//     ms:        how long the job took
//   An empty track gives no chunks. A track the export's functions refuse throws their error.
'use strict';

const G = require('../../src/geom/index.js');
const { resolveDoc } = require('../core/overlapjob.js');
const { laneForExport } = require('../../src/export/pitlane.js');
const { EDGE, edgeOptsOf, edgeScene } = require('../../src/export/edgelay.js');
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

function runJob({ doc }) {
  if (!doc || !Array.isArray(doc.pieces)) throw new TypeError('edgejob: needs a track document');
  const t0 = now(), r = resolveDoc(doc), segs = r.segments;
  if (!segs.some((g) => g.kind === 'road')) return { chunks: [], materials: [], ms: Math.round(now() - t0) };
  const p0 = G.buildPath(segs, { step: 2, closed: r.closed, start: r.start }), p = typeof r.lift === 'function' ? r.lift(p0) : p0;
  const mesh = G.buildMesh(p, segs, { lean: true });
  let lane = null;
  if (doc.pitLane) {
    const pit = laneForExport(p, segs, mesh, doc.pitLane);   // the lane's self-check runs as the export's does (the librarian's ruling, 2026-11-29 14:38Z: no file of the app turns it off)
    lane = { side: doc.pitLane.side, s0: pit.lane.joins.leave.s, s1: pit.lane.joins.rejoin.s, mesh: pit.mesh };
  }
  const scene = edgeScene(mesh, segs, edgeOptsOf(doc), lane);
  const chunks = scene.root.children.map((n) => {
    const positions = Float32Array.from(n.positions), { lo, hi, runs } = boxOf(positions);
    if (positions.length / 3 > 65535) throw new Error(`edgejob: ${n.name} holds ${positions.length / 3} vertices, more than a 16-bit index reaches`);
    return { cls: EDGE.exec(n.name)[1], material: n.material, positions, normals: Float32Array.from(n.normals), uvs: n.uvs ? Float32Array.from(n.uvs) : null, indices: Uint16Array.from(n.indices), lo, hi, runs };
  });
  return { chunks, materials: scene.materials, ms: Math.round(now() - t0) };
}

/** The arrays of a job's result, for postMessage's transfer list. */
const transferOf = (res) => res.chunks.flatMap((c) => [c.positions.buffer, c.normals.buffer, c.indices.buffer, c.runs.buffer, ...(c.uvs ? [c.uvs.buffer] : [])]);

module.exports = { runJob, transferOf };
