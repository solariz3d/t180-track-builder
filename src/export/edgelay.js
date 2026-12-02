// edgelay.js: THE EDGE the export lays beside and under an equation-core road, as ONE composition the export and the preview share (D680).
// The user, 2026-11-29 01:10: "one thing that sticks in my head, is the miss match between the in game export having the apron, and then it doesnt show in the preview
// in track builder". So the preview draws the apron's top, its join and the underside skin from THESE functions, never from a second drawing of them; where they cannot
// run per frame the preview keeps their output (app/preview/edgejob.js builds it off the page), and a row compares the two vertex for vertex
// (app/test/edge-preview.test.js row 1: the preview's edge against fromwords.js buildFromSegments' acScene, to 1e-6 m).
//
//   edgeOptsOf(doc)                       the export options a track document sets for its edge, set fields only ({} for a track that set none): `edgeApronM`, `edgeApronSlopeDeg`,
//                                         `undersideDepthM` (the last two from A's D680 role 2; the export and the preview read all three since the merge)
//                                         (Track ▸ Edge apron, coreshell.js exportArgs). A field a document adds for its edge is read HERE, so the export and the preview get it at once.
//   layEdge(scene, mesh, segs, o, lane)   the scene with the edge laid, exactly the export's step (fromwords.js, after the pit boxes and before the catch): the underside skin
//                                         (underskin.js withUnderskin) at the track's depth, the apron at its width and slope (apron.js apronSettingsOf: `edgeApronM`,
//                                         `edgeApronSlopeDeg`, `undersideDepthM`, each the default when unset) with the pit lane's span `lane` (apron.js withApron),
//                                         and the hull's bottom redrawn light (lighthull.js withLightHull) unless `o.lightHull === false`. `o` is the export's own options object.
//   edgeScene(mesh, segs, o, lane, road)  the edge alone, as the kn5 holds it: layEdge over `road` (the road's scene; mesh.scene when not given), then the export's flattenForAc,
//                                         weldSeams and weldApronJoints over the whole scene (the welds read the road beside the edge), then only the EDGE classes, merged by the
//                                         export's mergeForAc. The export lays the edge on the road as the texture set dresses it (fromwords.js: withTextureSet first), and the
//                                         light hull keeps every row where the texture coordinates jump, which an undressed road's do every 2 m; so a caller drawing what the
//                                         export writes passes the dressed road (app/preview/edgejob.js, D680 role 4: B's read found the preview's underside 0.0194 m off the page's).
//                                         -> { materials, root: { children: [mesh nodes] } } in world space.
//   edgeReachM(o)                         how far from the road the edge reaches: the apron's width plus the skin's depth (`undersideDepthM`, default UNDERSKIN_OFFSET_M)
//   EDGE                                  the node names that are the edge: 1ROAD_APRON_ / 1GRIPnnn_APRON_ (the apron's top, physics), APRONSIDE_ (the side face, width 0),
//                                         APRONLIP_ (the older lip's name), UNDERSKIN_ (the skin, which holds the join under the apron: apron.js withRuns).
'use strict';

const { withUnderskin } = require('./underskin.js');
const { withApron, apronSettingsOf } = require('./apron.js');
const { withLightHull } = require('./lighthull.js');
const { flattenForAc, weldSeams, weldApronJoints, mergeForAc } = require('./acready.js');

const EDGE = /^(1(?:ROAD|GRIP\d{3})_APRON_|APRONSIDE_|APRONLIP_|UNDERSKIN_)/;

// the document's edge fields, by the keys the export reads them by (the same names in the document and the export's options; apron.js apronSettingsOf from the merge
// with A's D680 role 2, agreed through the librarian 2026-11-29: "an object carrying any of edgeApronM / edgeApronSlopeDeg / undersideDepthM")
const EDGE_FIELDS = Object.freeze(['edgeApronM', 'edgeApronSlopeDeg', 'undersideDepthM']);
function edgeOptsOf(doc) {
  if (!doc || typeof doc !== 'object') throw new TypeError('edgeOptsOf: needs a track document');
  const o = {};
  for (const k of EDGE_FIELDS) if (doc[k] !== undefined) o[k] = doc[k];
  return o;
}

/** How far from the road the edge laid with options `o` reaches: the apron's width out plus the skin's depth under (metres). A change to the road moves the edge only
 *  within this of it (measured on F1 banked: the farthest vertex moved more than 0.04 m lay 1.996 m from the changed road, the apron's 2 m); further off, the light hull
 *  re-picks its rows (lighthull.js, stretches of up to LIGHT_CHUNK_CELLS) on the same surface. app/preview/edgelayer.js hides a stale edge this close to changed road. */
function edgeReachM(o = {}) { const a = apronSettingsOf(o); return a.widthM + a.depthM; }

function layEdge(scene, mesh, segs, o = {}, lane = null) {
  // the merge of A's D680 role 2 (pane C): the width, the slope and the underside's depth, each the default when unset, read in the one place the export reads them
  const a = apronSettingsOf(o);
  // D683: the skin is shaped round the track's own plank (underskin.js hullPlank), so it is handed the width and the slope as well as the depth
  // and whether the slope is measured from level (a slope the track sets), so the skin and the plank are laid round the same plank, row by row
  const aproned = withApron(withUnderskin(scene, mesh, segs, { depthM: a.depthM, widthM: a.widthM, slopeDeg: a.slopeDeg, level: a.level }), mesh, segs, { widthM: a.widthM, slopeDeg: a.slopeDeg, depthM: a.depthM, level: a.level, lane });
  return o.lightHull !== false ? withLightHull(aproned, mesh, segs) : aproned;
}

function edgeScene(mesh, segs, o = {}, lane = null, road = null) {
  if (!mesh || !mesh.scene) throw new TypeError('edgeScene: needs a mesh from src/geom buildMesh');
  const welded = weldApronJoints(weldSeams(flattenForAc(layEdge(road || mesh.scene, mesh, segs, o, lane))));
  const edge = welded.root.children.filter((n) => n.type === 'mesh' && EDGE.test(n.name));
  return mergeForAc({ ...welded, root: { ...welded.root, children: edge } });
}

module.exports = { EDGE, edgeOptsOf, edgeReachM, layEdge, edgeScene };
