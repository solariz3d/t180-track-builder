// underskin.js: the UNDERSIDE of an equation-core track is an object that casts shadows, and the inside of a closed tube is dark.
// In daylight, light leaked into the tube; it is enclosed and pitch black, and the track's bottom side is an object that casts shadows.
//
//   withUnderskin(scene, mesh, segments) -> scene      the export's scene with
//     1. an UNDERSIDE SKIN under EVERY core road cell: a second surface UNDERSKIN_OFFSET_M (0.93 m) along the road's own normal on the side AWAY from the driver
//        (below an open road; OUTWARD of a closed tube, whose normal faces in), normals facing away from the road, castShadows, its own plain dark material;
//     2. a DARK INTERIOR on the cells whose section is a CLOSED RING (a tube swept to 360, the same test as src/texture/flow.js): their material swapped for a
//        copy of itself with ksAmbient TUBE_RING_AMBIENT (0.02, from 0.45). Open roads, cups, edge curves and open tubes keep their light material.
//   the scene itself (the same object) when nothing is a core road cell: a word document's export is exactly what it was.
//
// WHY. A road is one single-sided, zero-thickness shell, so the sun's shadow pass sees only its top faces, and from the sun's side of a closed tube only its
// back faces: with the shadow bias a thin caster lets light through (inferred, not reproduced: the bands' striped edges in the screenshot read as shadow-map
// aliasing on a thin caster). A caster with THICKNESS is the usual cure on AC tracks. On a closed tube the underside skin IS the outside of the pipe wall, so the
// sun's shadow pass sees a surface facing it and everything inside is in its shadow; on an open road, a cup or a spiral it blocks light from below and the
// side, and the track is no longer see-through from underneath. One mechanism. The ambient term (0.45) lights the inside of a tube as brightly as an open road
// whatever the sun does, hence the low ambient on the ring's own material.
//
// THE SKIN IS NOT A PHYSICS SURFACE. Its meshes are named UNDERSKIN_â€¦: no leading digit and no 1ROAD prefix, so AC reads them as scenery (a physics surface is a
// mesh named for a surfaces.ini key, `1ROADâ€¦`; the soft-collision block is `MESHES=1ROAD?`), and the name never contains "seam" (acready.js weldSeams would take it
// for a zipper). Grip and collisions are the road cells', unchanged: the ROAD nodes of the scene are the ones mesh.js made (only a ring's material is the dark copy).
//
// THE SLOT ZONE (a tube closing or opening, where the section is not yet or no longer a ring): the skin runs under it like everywhere else (it is under every
// cell); the dark material only where the ring is closed, cell by cell (a cell is one 2 m chord segment, a seam row is a ring only when BOTH its segments are). At
// each end of a closed run the interior steps from dark to the road's own light over one cell.
//
// WHAT LIGHTS THE INSIDE AFTERWARDS: the ambient 0.02 (2% of the road's), whatever sun the shadow pass still lets in (ksDiffuse is as it was; nothing here proves the
// shadow holds in AC), the car's own lights if it has any, and CSP's if enabled. Whether a fully black interior needs more in AC or CSP is not settled here.
'use strict';
const { closedRing } = require('../texture/flow.js');
const { SLIVER } = require('./acready.js');

// how far the skin stands off the road surface, away from the driver (metres): the HULL's depth under the road (2026-11-01: the track has depth
// under it, not a thin slice; on the end-on cut the bottom is one smooth curve from one apron plank's tip to the other's, about 1.5 m
// under the road at the centre, following the road's sag). It follows the road's own cross-section at this depth, not a chord, so in a cup it stays under the road (a
// chord across a 57Â° cup would cut up through it); apron.js runs it on out to each plank's tip in one smooth curve. It was 0.5 m, a skin for shadows only, then for an
// hour the plank's drop (0.93 m).
const UNDERSKIN_OFFSET_M = 1.5;
// WHICH WAY THE SKIN HANGS (the apron connects straight to the other one, with no bottom thicker than needed). A
// vertex hangs along its ROW's section up (the row's centre vertex normal, the very up apron.js drops the plank along), not its own normal: hung along its own, the edge
// of a cup or a bank hung outward of the edge, and the apron's join ran from the plank's tip back in to it, a second inverted apron seen from below. Along the section's
// up the edge's skin vertex is straight under the edge at the plank's drop, level with the plank's tip, so the join is the slab's bottom run on out to the tip and
// tip, underside and tip are one bottom. A vertex turned more than SECTION_UP_DEG from the section's up (a wall, a tube's side) blends to its own normal by
// OWN_NORMAL_DEG, so it keeps standing off the surface: straight down, the offset of a surface at angle a stands only DÂ·cos a off it.
const SECTION_UP_DEG = 60, OWN_NORMAL_DEG = 80;
/** The unit direction a skin vertex hangs along (its skin vertex is p âˆ’ UNDERSKIN_OFFSET_MÂ·dir), from its own normal nv and its row's centre normal nc (neither need be unit). */
function skinDir(nv, nc) {
  const lv = Math.hypot(nv[0], nv[1], nv[2]), lc = Math.hypot(nc[0], nc[1], nc[2]);
  const v = [nv[0] / lv, nv[1] / lv, nv[2] / lv], c = [nc[0] / lc, nc[1] / lc, nc[2] / lc];
  const a = (Math.acos(Math.max(-1, Math.min(1, v[0] * c[0] + v[1] * c[1] + v[2] * c[2]))) * 180) / Math.PI;
  if (a <= SECTION_UP_DEG) return c;
  if (a >= OWN_NORMAL_DEG) return v;
  const t = (a - SECTION_UP_DEG) / (OWN_NORMAL_DEG - SECTION_UP_DEG), w = t * t * (3 - 2 * t), d = [c[0] + (v[0] - c[0]) * w, c[1] + (v[1] - c[1]) * w, c[2] + (v[2] - c[2]) * w];
  const ld = Math.hypot(d[0], d[1], d[2]);
  return [d[0] / ld, d[1] / ld, d[2] / ld];
}
// THE HULL'S EDGE (the line drawn on the end-on cut: one smooth curve from the plank's tip, down and in, into the road's sag). At one depth all across, the run from
// a plank's tip to the skin's edge under a rising edge (a bowl, a cup) is steeper at both its ends than the chord between them, so a smooth run there must make an S (a
// shoulder under the road's edge, measured on ELYSIUM's flat station). So under an edge that rises the skin hangs DEEPER (hullDepth), as the drawn line does, and eases
// back to UNDERSKIN_OFFSET_M over HULL_EDGE_SPAN_M in from the edge (C1): the chord from the tip is then steeper than the road at the edge and the run only flattens.
// The edge's depth is the default plank's drop plus its width times tan(rim + HULL_EDGE_LEAD_DEG), never under UNDERSKIN_OFFSET_M (a flat or turned-down edge keeps it)
// and never past HULL_EDGE_MAX_M (a steep cup, where the run keeps a slight S). A wall side (rim WALL_DEG or more) has no apron; its depth eases back to the
// plain one by HULL_EASE_DEG past it. A closed ring (it has no edge) keeps the plain depth.
const HULL_EDGE_SPAN_M = 4, HULL_EDGE_LEAD_DEG = 5, HULL_EDGE_MAX_M = 3, HULL_WALL_DEG = 60, HULL_EASE_DEG = 10;
const HULL_PLANK_W = 2.0, HULL_PLANK_DROP = 2.0 * Math.tan((25 * Math.PI) / 180);   // the default edge apron (apron.js APRON_WIDTH_M, APRON_SLOPE_DEG)
// (2026-11-30: the apron's slope can go down to 0, and the underside's depth can be set deeper): the hull is shaped round
// the track's OWN plank, its width and slope (apron.js apronSettingsOf), not the default's. hullDepth, edgeDepth, rowDepths, skinOf and hullScaleAt take it as `plank`
// ({ W: out across, drop: down from the edge, both in metres }), DEFAULT_PLANK when left out; the default's width and slope give the default's numbers to the bit
// (2 · tan 25° is one expression either way), so a track that sets none hangs its hull as before. A plank of no width (width 0: a side face, no run) keeps the
// default's hull, as it always had, and never lifts (NO_PLANK).
const DEFAULT_PLANK = Object.freeze({ W: HULL_PLANK_W, drop: HULL_PLANK_DROP }), NO_PLANK = Object.freeze({ ...DEFAULT_PLANK, lifts: false });   // NO_PLANK: width 0, the default's hull and no lift (no run to lift for)
/** The plank the hull is shaped round, from the apron's width (m) and slope (degrees down from the road's lateral); either left out is the default's. */
function hullPlank(widthM = HULL_PLANK_W, slopeDeg = 25, level = false, depthM = UNDERSKIN_OFFSET_M) {
  if (!(Number.isFinite(widthM) && widthM >= 0)) throw new Error(`hullPlank: the apron's width must be a number from 0 m, not ${widthM}`);
  if (!(Number.isFinite(slopeDeg) && slopeDeg >= 0 && slopeDeg < 90)) throw new Error(`hullPlank: the apron's slope must be from 0 to under 90 degrees, not ${slopeDeg}`);
  return widthM > 0 ? { W: widthM, drop: widthM * Math.tan((slopeDeg * Math.PI) / 180), ...(level ? { levelDeg: slopeDeg, fallMaxDeg: levelFallMax(depthM) } : {}) } : NO_PLANK;
}
/**
 * A SLOPE THE TRACK SETS IS MEASURED FROM LEVEL. The plank above (`level`) is laid, row by row and side by side, at its slope plus that side's roll: the angle the
 * side's outward lateral X rises above level in the section, atan2(X·up, N·up) with N the section's up and up the world's +Y in the mesh's own frame (a road cell's
 * mesh lies in its node's frame, which carries the bank: plankIn turns the world's up into it; with none given, the mesh is in the world's frame). So on a bank the high side's plank drops
 * the slope below level. The low side's plank mirrors it: it falls as far from the road as the high side's does (levelFall takes the roll's size, not its sign), so it
 * drops away from the road's edge as steeply as the high side's and never lies nearer level than the slope. On a road with no roll it is the plank itself, to the bit.
 * Where level means nothing the roll used is bounded:
 * at most LEVEL_ROLL_MAX_DEG either way (the slope range's own end), faded to none as the road rolls from LEVEL_FADE_ROLL[0] to [1] degrees (on its side or upside
 * down) and as the section turns vertical (|(X·up, N·up)| from LEVEL_FADE_UP[1] down to [0]: a loop's vertical), so the plank never steps along the road.
 * A slope the track does not set (the default) keeps the road's own lateral (apron.js apronSettingsOf).
 */
const LEVEL_ROLL_MAX_DEG = 30, LEVEL_FADE_ROLL = [60, 90], LEVEL_FADE_UP = [0.2, 0.4];
/**
 * THE CAP: the roll never takes a level plank further from the road than the underside's depth allows (levelFallMax). Past it the hull under the plank (rowDepths, hullDepth) no longer
 * runs only down and in from the tip (test/export_apron.test.js row 31: at 20° on a 30° bank the plank fell 50° from the road and its run rose into the skin). Measured,
 * not picked: row 31's checks (rows 2, 23, 25, 29) on its banked bowl, the largest fall
 * from the road that passes. It did not move with the bank (10°, 20°, 30° and 55° gave the same figure at each depth) but it moves with the underside's depth, so the
 * cap is read from LEVEL_FALL_TABLE, [depth m, the largest fall that passed, the lowest over every whole-degree slope from 0 to 30°, on a 30° bank], at the deepest
 * row not deeper than the track's underside, LEVEL_FALL_MARGIN_DEG under it. Where it binds the plank is shallower than the slope set, and Track ▸ Edge apron and the
 * status line say so (apron.js levelCapOf). A slope already past the cap keeps its own fall from the road; on a road with no roll nothing changes.
 */
const LEVEL_FALL_TABLE = Object.freeze([[1.2, 27.75], [1.3, 30], [1.4, 32], [1.5, 34], [1.6, 36], [1.7, 37.75], [1.8, 39.5], [1.9, 41.25], [2, 42.75], [2.1, 44.25], [2.2, 45.75], [2.3, 47], [2.4, 48.25], [2.5, 49.5], [2.6, 50.75], [2.7, 51.75], [2.8, 53], [2.9, 54], [3, 55.25]].map(Object.freeze)), LEVEL_FALL_MARGIN_DEG = 3;
/** the most a level plank may fall from the road, in degrees, over an underside depthM deep (LEVEL_FALL_TABLE) */
function levelFallMax(depthM = UNDERSKIN_OFFSET_M) { let f = LEVEL_FALL_TABLE[0][1]; for (const [d, x] of LEVEL_FALL_TABLE) if (d <= depthM + 1e-9) f = x; return f - LEVEL_FALL_MARGIN_DEG; }
/**
 * a level plank's fall from the road, in degrees, on a side its roll turns by rc: slopeDeg + |rc|, never past maxDeg (or the slope itself, if that is further). The roll's
 * size, not its sign: the high side (rc above 0) falls to the slope below level, and the low side mirrors it, the same fall from the road the other way.
 */
function levelFall(slopeDeg, rc, maxDeg = levelFallMax()) { const f = slopeDeg + Math.abs(rc), top = Math.max(slopeDeg, maxDeg); return f > top ? { fallDeg: top, capped: true } : { fallDeg: f, capped: false }; }
/** the roll, in degrees, a level plank is turned by on the side whose outward lateral is X, under the section's up Nc (bounded and faded, as above) */
function levelRoll(X, Nc, up = null) {
  const xu = up ? dot3(X, up) : X[1], nu = up ? dot3(Nc, up) : Nc[1], r = Math.hypot(xu, nu);
  if (!(r > LEVEL_FADE_UP[0])) return 0;
  const rho = (Math.atan2(xu, nu) * 180) / Math.PI, a = Math.abs(rho);
  if (!(a < LEVEL_FADE_ROLL[1])) return 0;
  const fRoll = a <= LEVEL_FADE_ROLL[0] ? 1 : (LEVEL_FADE_ROLL[1] - a) / (LEVEL_FADE_ROLL[1] - LEVEL_FADE_ROLL[0]);
  const fUp = r >= LEVEL_FADE_UP[1] ? 1 : (r - LEVEL_FADE_UP[0]) / (LEVEL_FADE_UP[1] - LEVEL_FADE_UP[0]);
  return Math.max(-LEVEL_ROLL_MAX_DEG, Math.min(LEVEL_ROLL_MAX_DEG, rho)) * fRoll * fUp;
}
/** the plank as laid on one side of one row: `plank` itself unless it is a level plank turned by a roll (levelRoll); then { W, drop } at its slope plus that roll's size (levelFall) */
function plankAt(plank, X, Nc) {
  if (plank.levelDeg === undefined) return plank;
  const rc = levelRoll(X, Nc, plank.up || null);
  if (!(Math.abs(rc) >= 1e-6)) return plank;
  const lf = levelFall(plank.levelDeg, rc, plank.fallMaxDeg);   // capped by the underside's depth (levelFallMax)
  return { W: plank.W, drop: plank.W * Math.tan((lf.fallDeg * Math.PI) / 180), turned: true, baseDrop: plank.drop, ...(lf.capped ? { capped: true } : {}), ...(plank.lifts === false ? { lifts: false } : {}) };
}
/** a level plank for a mesh in a node whose matrix is M (kn5's order: the world's +Y in the node's frame is M[1], M[5], M[9]); any other plank as it is */
const plankIn = (plank, M) => (plank.levelDeg === undefined || !M ? plank : { ...plank, up: unit3([M[1], M[5], M[9]]) });
/** does a level plank lift the skin on either side of any of a piece's R rows (liftsHull per side; a plank that is not level: liftsHull itself) */
function liftsAny(P, N, K, R, mid, D, plank) {
  if (plank.levelDeg === undefined) return liftsHull(plank, D);
  for (let r = 0; r < R; r++) { const Nc = unit3(colAt(N, r * K, mid)); for (const { X } of rowEdges(P, N, r * K, K, mid)) if (liftsHull(plankAt(plank, X, Nc), D)) return true; }
  return false;
}
/**
 * The deepest the skin hangs under a rising edge, under an underside D deep: HULL_EDGE_MAX_M, or as far under a deeper underside as that is under today's
 * UNDERSKIN_OFFSET_M (1.5 m more). At an underside of 3 m an edge that rises steeply (a 57° cup) had no room left to deepen at the absolute cap, and its run made an S
 * (export_apron row 25: it steepened 4.2° going in at 30° over 3 m); at today's depth and under it, it is HULL_EDGE_MAX_M.
 */
const edgeMaxM = (D) => Math.max(HULL_EDGE_MAX_M, D + HULL_EDGE_MAX_M - UNDERSKIN_OFFSET_M);
/** The skin's depth under a road edge whose last segment rises rimDeg above the section's lateral, under the plank `plank` (the default's when left out). */
function hullDepth(rimDeg, D = UNDERSKIN_OFFSET_M, plank = DEFAULT_PLANK) {
  if (!(rimDeg < HULL_WALL_DEG + HULL_EASE_DEG)) return D;
  // Deepened for the track's own plank, but never more than for the default's. Under a plank whose tip sits deeper than the default's (wider, or steeper) the
  // plank's own lead deepened even a flat edge, so the skin rose from its edge inward and the run arrived going up (export_apron row 23 on a flat road, measured red
  // where 3e4c4e4 was green: a 3 m apron at today's 25° and 1.5 m, a 2 m one at 30° over 1.2 m); under a shallower one it deepens less, so a flat apron's skin is not pulled down
  // and the cap is as far under a deeper underside as HULL_EDGE_MAX_M is under today's (edgeMaxM)
  const lead = (p) => p.drop + p.W * Math.tan(((rimDeg + HULL_EDGE_LEAD_DEG) * Math.PI) / 180);
  // a plank turned by the roll (plankAt) hangs the unturned plank's depth plus whatever further its tip falls (never less): on a bank's high side a level plank falls up to
  // 60° from the road, its tip 3.5 m under a 2 m apron's edge, and a skin held at the default's depth or the cap folded the run up into it (the final-scene check found folds and open edges).
  // The further fall is added to the unturned plank's lead and its cap, before the floor at D, so the depth runs on through a roll of 0 without a step and an edge
  // at the plain depth stays there until the lead itself passes it (its own lead alone stepped 0.2 m where a bank began; added after the floor, 0.05 m)
  const ex = plank.turned ? Math.max(0, plank.drop - plank.baseDrop) : 0, base = plank.turned ? { W: plank.W, drop: plank.baseDrop } : plank;
  const deep = Math.min(edgeMaxM(D) + ex, Math.max(D, Math.min(lead(DEFAULT_PLANK), lead(base)) + ex));
  // past the wall (no apron there) eased back to the plain depth over HULL_EASE_DEG, so an edge that steepens into a wall along the road does not step the skin by metres
  const w = Math.min(1, (HULL_WALL_DEG + HULL_EASE_DEG - rimDeg) / HULL_EASE_DEG), e = w * w * (3 - 2 * w);
  return D + (deep - D) * e;
}
/**
 * The section's up a skin vertex hangs by (skinDir's centre): the normal at the middle of a road row of K vertices from `base` in N. With K odd that is the middle
 * vertex's own (as it always was, untouched); with K even it is the mean of the middle two, normalised. It was the vertex at floor(K / 2), half a column off the
 * middle when K is even, so two rows at one station with K of either parity hung their skins differently in skinDir's blend: 19 mm apart across a 401 | 402
 * seam on a tube, a crack (the tube test)
 */
/**
 * Where a piece's grid crosses its centre line, as a column number: its columns' u (`Us`) run from the right edge to the left, and the centre line is u = 0, so
 * i where u is 0 at column i, else i + t between columns i and i + 1 (t = 0.5 exactly when the two lie evenly either side). Column Math.floor(K / 2) is the
 * centre only when the columns lie evenly either side and K is odd: an edge zone on one side puts it metres off (7 m on a 15Â° cup with a 35Â° edge on one side),
 * an even K half a column, and there a cup has turned the normal. With no `Us`, the middle by count, as before.
 */
function centreColumn(piece) {
  const U = piece && piece.Us, K = piece && piece.K;
  if (!U || U.length !== K) return Math.floor(K / 2);
  for (let i = 0; i < K; i++) {
    if (U[i] === 0) return i;
    if (i + 1 < K && U[i] < 0 && U[i + 1] > 0) return i + (U[i] === -U[i + 1] ? 0.5 : -U[i] / (U[i + 1] - U[i]));
  }
  return Math.floor(K / 2);
}
/** A vertex attribute (3 a vertex, from row offset `base`) at a column that may lie between two (centreColumn): the two blended by its fraction */
function colAt(A, base, c) {
  const i = Math.floor(c), t = c - i, a = [A[(base + i) * 3], A[(base + i) * 3 + 1], A[(base + i) * 3 + 2]];
  if (t === 0) return a;
  const b = [A[(base + i + 1) * 3], A[(base + i + 1) * 3 + 1], A[(base + i + 1) * 3 + 2]];
  return [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t, a[2] * (1 - t) + b[2] * t];
}
/** The section's up at one road row: its centre line column's normal (`mid`, centreColumn); without `mid`, the middle by count (two columns averaged when K is even). */
function sectionUp(N, base, K, mid) {
  const at = (i) => [N[(base + i) * 3], N[(base + i) * 3 + 1], N[(base + i) * 3 + 2]];
  if (mid !== undefined && mid !== (K - 1) / 2) { const n = colAt(N, base, mid), l = Math.hypot(n[0], n[1], n[2]); return l > 0 ? [n[0] / l, n[1] / l, n[2] / l] : n; }   // (at the middle by count: as below, to the bit)
  if (K % 2) return at((K - 1) / 2);
  const a = at(K / 2 - 1), b = at(K / 2), m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]], l = Math.hypot(m[0], m[1], m[2]);
  return l > 0 ? [m[0] / l, m[1] / l, m[2] / l] : b;
}
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit3 = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
/** One road row's two edges (K vertices from `base` in P, N; side 0 the first vertex, side 1 the last): [{ E, X, rim }] with rim in degrees, as apron.js sideRows reads it. */
function rowEdges(P, N, base, K, mid = Math.floor(K / 2)) {
  const p = (k) => [P[(base + k) * 3], P[(base + k) * 3 + 1], P[(base + k) * 3 + 2]];
  const Cv = colAt(P, base, mid), Nc = unit3(colAt(N, base, mid));
  return [[0, 1], [K - 1, K - 2]].map(([i0, i1]) => {
    const E = p(i0), lat = sub3(E, Cv), l = dot3(lat, Nc), X = unit3([lat[0] - Nc[0] * l, lat[1] - Nc[1] * l, lat[2] - Nc[2] * l]), d = sub3(E, p(i1));
    return { E, X, rim: (Math.atan2(dot3(d, Nc), dot3(d, X)) * 180) / Math.PI };
  });
}
/**
 * THE HULL EASED OUT WHERE THE APRON STOPS (the jag at a tube's opening). A side of a cell gets its apron only when no row of it is a wall (rim
 * HULL_WALL_DEG or more: apron.js apronOf, WALL_DEG) and it is not a closed ring; where a side has none, nothing closes the skin's deepened edge to the road, and at a
 * tube's opening the skin hung up to HULL_EDGE_MAX_M under an edge with no plank above it, a fin, and stepped by metres where the planks began. So the deepening is
 * kept only on a side whose apron runs on both ways: it eases (smoothstep) from none at a cell side with no apron to all of it HULL_ALONG_M along the road away from
 * one. `hullEase(mesh, segments)` -> at(side, s) (side 0 the cells' first column, the right; 1 the last, the left), from 0 to 1.
 */
const HULL_ALONG_M = 10;
function hullEase(mesh, segments) {
  const shut = [[], []], st = mesh && mesh._state;
  if (!st) return { at: () => 1 };
  const rings = ringCells(mesh, segments);
  let L = 0, closed = false;
  mesh.cells.forEach((cell, k) => {
    L = Math.max(L, cell.s1);
    if (cell.seam) { if (cell.piece === 0) closed = true; return; }
    const seg = segments[cell.piece], pc = st.pieces[cell.piece];
    if (!seg || seg.word !== 'core' || !pc) { shut[0].push([cell.s0, cell.s1]); shut[1].push([cell.s0, cell.s1]); return; }
    if (rings.has(k)) { shut[0].push([cell.s0, cell.s1]); shut[1].push([cell.s0, cell.s1]); return; }
    const m = mesh.scene.root.children[k].children[0], K = pc.K, R = m.positions.length / 3 / K;
    if (!(K >= 3)) { shut[0].push([cell.s0, cell.s1]); shut[1].push([cell.s0, cell.s1]); return; }
    const wall = [false, false];
    const mid = centreColumn(pc);
    for (let r = 0; r < R; r++) rowEdges(m.positions, m.normals, r * K, K, mid).forEach((e, j) => { if (e.rim >= HULL_WALL_DEG) wall[j] = true; });
    wall.forEach((w, j) => { if (w) shut[j].push([cell.s0, cell.s1]); });
  });
  // each side's shut spans sorted and merged, so a station finds its nearest by bisection
  const merged = shut.map((l) => l.sort((x, y) => x[0] - y[0]).reduce((o, [a, b]) => { const t = o[o.length - 1]; if (t && a <= t[1] + 1e-9) t[1] = Math.max(t[1], b); else o.push([a, b]); return o; }, []));
  const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
  const gap = (s, [a, b]) => { if (s >= a && s <= b) return 0; const g = s < a ? a - s : s - b; return closed && L > 0 ? Math.min(g, L - g) : g; };
  return {
    at(side, s) {
      const sp = merged[side]; if (!sp.length) return 1;
      let lo = 0, hi = sp.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (sp[mid][0] <= s) lo = mid; else hi = mid - 1; }
      // the span starting at or before s, the one after it, and on a closed lap the first and the last (across the start)
      const d = Math.min(gap(s, sp[lo]), lo + 1 < sp.length ? gap(s, sp[lo + 1]) : Infinity, gap(s, sp[0]), gap(s, sp[sp.length - 1]));
      return ease(d / HULL_ALONG_M);
    },
  };
}
/** The skin's depth at each vertex of one road row (K vertices from `base` in P, N): UNDERSKIN_OFFSET_M, deepened toward each edge that rises (hullDepth) when `hull`,
 *  by each side's share `keep` ([side 0, side 1], hullEase). */
function rowDepths(P, N, base, K, hull = true, keep = [1, 1], scale = 1, mid = Math.floor(K / 2), D = UNDERSKIN_OFFSET_M, plank = DEFAULT_PLANK) {
  const out = new Float64Array(K).fill(D);
  if (scale !== 1) { const d = rowDepths(P, N, base, K, hull, keep, 1, mid, D, plank); for (let k = 0; k < K; k++) out[k] = d[k] * scale; return out; }   // the twisted zone's thinner hull (twistZone)
  if (!hull || K < 3) return out;
  const p = (k) => [P[(base + k) * 3], P[(base + k) * 3 + 1], P[(base + k) * 3 + 2]], dot = dot3, sub = sub3, Nc = plank.levelDeg === undefined ? null : unit3(colAt(N, base, mid));
  for (const [j, { E, X, rim }] of rowEdges(P, N, base, K, mid).entries()) {
    // a level plank is this side's own, and lifts by its own test (liftsHull), the one the unturned plank meets where the roll begins
    const pk = Nc ? plankAt(plank, X, Nc) : plank, lifts = liftsHull(pk, D);
    const dMax = keep[j] === 1 ? hullDepth(rim, D, pk) : D + (hullDepth(rim, D, pk) - D) * keep[j];   // the rim, as apron.js sideRows reads it
    let dE;
    if (dMax > D) {
      // read from the plank's tip only where the section's middle is not the middle by count (an edge zone on one side): there the re-lean moved the plank, and only
      // there hullDepth's depth no longer meets it (a symmetric section, a tube's opening, keeps hullDepth's to the bit)
      dE = rim < HULL_WALL_DEG && Math.abs(mid - (K - 1) / 2) > 0.5 ? edgeDepth(P, N, base, K, j, E, X, mid, dMax, D, pk) : dMax;
    } else if (lifts && rim < HULL_WALL_DEG) {
      // under a plank that sits high over the underside, the skin's edge raised until the run bends as the default's does (liftDepth), by this side's share
      dE = D + (liftDepth(P, N, base, K, j, E, mid, D, pk) - D) * keep[j];
      if (!(dE < D)) continue;
    } else continue;
    for (let k = 0; k < K; k++) { const t = dot(sub(E, p(k)), X); if (t < HULL_EDGE_SPAN_M) { const x = 1 - Math.max(0, t) / HULL_EDGE_SPAN_M; out[k] += (dE - D) * x * x; } }
  }
  return out;
}
/**
 * The road point RUN_ARRIVE_M along a row in from one of its edges (j 0: from column 0; 1: from column K − 1), between the two columns either side of it: { p, n (unit),
 * k0, k1, w }. The hull's run arrives at the skin's edge heading for the skin under this point (apron.js), and the edge's depth is read from it (edgeDepth). A distance,
 * not a column: two pieces meeting at a joint keep different columns (their K differ), and aimed at a column their runs on the one shared row parted by 11 mm.
 */
const RUN_ARRIVE_M = 1;
function rowPointIn(P, N, base, K, j, dist = RUN_ARRIVE_M) {
  const at = (A, k) => [A[(base + k) * 3], A[(base + k) * 3 + 1], A[(base + k) * 3 + 2]], st = j === 0 ? 1 : -1;
  let k = j === 0 ? 0 : K - 1, gone = 0;
  while (k + st > 0 && k + st < K - 1) {
    const a = at(P, k), b = at(P, k + st), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (gone + l >= dist && l > 0) { const w = (dist - gone) / l, na = at(N, k), nb = at(N, k + st), n = [0, 1, 2].map((c) => na[c] + (nb[c] - na[c]) * w), ln = Math.hypot(...n);
      return { p: [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * w), n: n.map((x) => x / ln), k0: k, k1: k + st, w }; }
    gone += l; k += st;
  }
  return null;
}
/**
 * The skin's depth under one edge that rises (rowDepths), READ FROM THE PLANK'S TIP: hullDepth's (`dMax`) wherever the hull's run under the plank turns no more than
 * EDGE_TURN_MAX_DEG on its way from the plank's tip into the skin; where it would turn more, the deepest depth from `dMax` up toward UNDERSKIN_OFFSET_M at which it does
 * not (or, if none, the one where it turns least). Of the depths from UNDERSKIN_OFFSET_M to `dMax` (hullDepth's, the deepest it may
 * go), the one at which the hull's run under the default plank (HULL_PLANK_W out, HULL_PLANK_DROP down, from the section's own middle) turns least on its way from the
 * plank's tip into the skin: twice the angle, in the section, between its chord (tip to the skin's edge vertex) and the skin's first span (to its vertex one decimated
 * column in, skinColumns), the turn of an arc (apron.js hullRun). hullDepth alone, its rim read at the section's true middle, set the skin 0.48 m deeper under TEST 10's
 * right edge at s 3,725 than the plank's run could meet without a 49Â° turn; at 1.9 m it turns 7Â° (export_apron row 29). A wall side (rim at HULL_WALL_DEG or more) has
 * no plank and keeps hullDepth's. `j`: 0 the edge at column 0, 1 the one at column K âˆ’ 1. Scanned in EDGE_DEPTH_STEPS from dMax down, so a depth that is already best stays.
 */
const EDGE_DEPTH_STEPS = 48, EDGE_TURN_MAX_DEG = 30;   // 30Â°: an arc that turns that much bends about 2.5Â° where it meets the skin and 3.5Â° in 0.3 m
function edgeDepth(P, N, base, K, j, E, X, mid, dMax, D = UNDERSKIN_OFFSET_M, plank = DEFAULT_PLANK) {
  const ke = j === 0 ? 0 : K - 1, rp = rowPointIn(P, N, base, K, j);
  if (!rp) return dMax;
  const nc = sectionUp(N, base, K, mid), at = (A, k) => [A[(base + k) * 3], A[(base + k) * 3 + 1], A[(base + k) * 3 + 2]];
  const to2 = (v) => [dot3(v, X), dot3(v, nc)], O = [plank.W, -plank.drop], sE = to2(skinDir(at(N, ke), nc));
  const pk = to2(sub3(rp.p, E)), sk = to2(skinDir(rp.n, nc)), tk = -pk[0], x = Math.max(0, 1 - Math.max(0, tk) / HULL_EDGE_SPAN_M);
  const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const turn = (d) => {
    const S = [-d * sE[0], -d * sE[1]], dk = D + (d - D) * x * x, Nx = [pk[0] - dk * sk[0], pk[1] - dk * sk[1]];
    let t = dir(O, S) - dir(S, Nx); while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI; return 2 * Math.abs(t);
  };
  const bar = (EDGE_TURN_MAX_DEG * Math.PI) / 180, step = (dMax - D) / EDGE_DEPTH_STEPS;
  if (turn(dMax) <= bar) return dMax;   // hullDepth's itself, when its run turns within the bar
  let best = dMax, bestTurn = Infinity;
  for (let s = 1; s <= EDGE_DEPTH_STEPS; s++) {
    const d = dMax - step * s, t = turn(d);
    if (t <= bar) {   // the boundary between this depth (within) and the one before (not), found exactly: the depth moves smoothly along the road, not in steps
      let lo = d, hi = d + step; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (turn(m) <= bar) lo = m; else hi = m; }
      return lo;
    }
    if (t < bestTurn - 1e-12) { bestTurn = t; best = d; }
  }
  return best;
}
/**
 * THE SKIN'S EDGE RAISED UNDER A SHALLOW PLANK. The run under a plank arrives along the skin's own first span as an arc (apron.js hullRun), so it turns twice
 * the angle between its chord (the plank's tip to the skin's edge) and that span. Under a plank whose tip sits high over the underside for its width (a flat apron
 * over a deep hull) that angle is large: at 0° over 1.5 m the run turned 74° in about 2.7 m, 9.3° in 0.3 m against export_apron row 29's 5°. Where the track's plank
 * sits higher over the underside, for its width, than the default's does over UNDERSKIN_OFFSET_M (liftsHull), the skin's edge is raised (liftDepth) just until the
 * run bends no more than the default's does on a flat road, in all (HULL_LIFT_TURN, its turn from tip to skin) and for its length (HULL_LIFT_BEND, its turn per metre
 * of arc: a narrow plank's run is short); the skin then eases back down to its depth over
 * HULL_EDGE_SPAN_M, as it eases back up from a deepened edge (rowDepths). The default's own plank and depth never lift (the test is its own number against itself),
 * so a track that sets none keeps its skin to the bit. `liftDepth` is the deepest depth, from the plank's tip down to D, at which the run bends within both
 * (the run's turn from edgeDepth's section model, and per metre of an arc on its chord), or D when the run there already does.
 */
const HULL_RUN_TAN = (UNDERSKIN_OFFSET_M - HULL_PLANK_DROP) / HULL_PLANK_W;   // the default run's chord, down per metre in, on a flat road
const arcBend = (half, chord) => (half > 0 ? (2 * half) / ((chord * half) / Math.sin(half)) : 2 * half);   // an arc turning 2·half over a chord: its turn per metre of arc
const HULL_LIFT_TURN = 2 * Math.atan(HULL_RUN_TAN), HULL_LIFT_BEND = arcBend(Math.atan(HULL_RUN_TAN), Math.hypot(HULL_PLANK_W, UNDERSKIN_OFFSET_M - HULL_PLANK_DROP));
const LIFT_STEPS = 40;
/** Does the hull lift its edge under `plank` at depth D: the plank's tip higher over D, for its width, than the default's over UNDERSKIN_OFFSET_M. */
const liftsHull = (plank, D) => plank.lifts !== false && plank.W > 0 && (D - plank.drop) / plank.W > HULL_RUN_TAN;
function liftDepth(P, N, base, K, j, E, mid, D, plank) {
  const ke = j === 0 ? 0 : K - 1, rp = rowPointIn(P, N, base, K, j);
  if (!rp) return D;
  const nc = sectionUp(N, base, K, mid), at = (A, k) => [A[(base + k) * 3], A[(base + k) * 3 + 1], A[(base + k) * 3 + 2]];
  const lat = sub3(at(P, ke), colAt(P, base, mid)), l = dot3(lat, nc), X = unit3([lat[0] - nc[0] * l, lat[1] - nc[1] * l, lat[2] - nc[2] * l]);
  const to2 = (v) => [dot3(v, X), dot3(v, nc)], O = [plank.W, -plank.drop], sE = to2(skinDir(at(N, ke), nc));
  const pk = to2(sub3(rp.p, E)), sk = to2(skinDir(rp.n, nc)), tk = -pk[0], x = Math.max(0, 1 - Math.max(0, tk) / HULL_EDGE_SPAN_M);
  const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const bend = (d) => {
    const S = [-d * sE[0], -d * sE[1]], dk = D + (d - D) * x * x, Nx = [pk[0] - dk * sk[0], pk[1] - dk * sk[1]];
    let t = dir(O, S) - dir(S, Nx); while (t > Math.PI) t -= 2 * Math.PI; while (t < -Math.PI) t += 2 * Math.PI;
    return 2 * t <= HULL_LIFT_TURN && arcBend(t, Math.hypot(S[0] - O[0], S[1] - O[1])) <= HULL_LIFT_BEND;
  };
  if (bend(D)) return D;
  let lo = Math.max(0, plank.drop), hi = D;
  if (!bend(lo)) return D;
  for (let i = 0; i < LIFT_STEPS; i++) { const m = (lo + hi) / 2; if (bend(m)) lo = m; else hi = m; }
  return lo;
}
/**
 * The road columns a grid cell's skin keeps: every `step`-th and the last, about SKIN_COLUMNS across. With `edges` (a skin whose edges are lifted, liftsHull),
 * also every column inside its first and last step: the run under a plank arrives along the skin's span from its edge to RUN_ARRIVE_M in (apron.js hullRun), and
 * under a lifted edge the skin bends there (it eases down from the raised edge), so a first span of several columns (2.8 m on a 25 m road cupped 10°) met the run
 * 4° off its arrival (export_apron row 29's bar is 3°); kept whole, the first span is one road column, as long as that arrival.
 */
function skinColumns(K, edges = false) {
  const step = Math.max(1, Math.ceil((K - 1) / (SKIN_COLUMNS - 1))), cols = [];
  for (let k = 0; k < K; k += step) cols.push(k);
  if (cols[cols.length - 1] !== K - 1) cols.push(K - 1);
  if (!edges || step === 1) return cols;
  const keep = new Set(cols); for (let k = 1; k < step && k < K - 1; k++) { keep.add(k); keep.add(K - 1 - k); }
  return [...keep].sort((a, b) => a - b);
}
const TUBE_RING_AMBIENT = 0.02;    // ksAmbient of a closed ring's interior (an open road's is 0.45, src/geom/mesh.js)
const SKIN_AMBIENT = 0.05, SKIN_DIFFUSE = 0.1;   // the skin's own plain dark material: seen only from outside the pipe or below the road
// The skin only has to CAST A SHADOW, so a road cell's skin keeps about this many of the road's vertices across (a closed tube's rows carry 392; a full-size copy
// of a tube doubled the kn5). Chord sagitta at 32 columns round a 6.4 m radius ring is R(1 âˆ’ cos(Ï€/32)) = 3.1 cm against the 0.93 m offset, so the skin stays on the far
// side of the road. A seam row keeps all its vertices: its zipper is not a grid.
const SKIN_COLUMNS = 32;
// A cell whose road normals turn more than this from one row to the next, at any column, keeps every column (withUnderskin). Decimated, a skin quad spans
// about K / SKIN_COLUMNS road columns; where the section changes fast along the road (a tube's abrupt opening or closing: a column rises 2 m in one 2 m row) such a
// quad twists across it and folds along its diagonal, 22Â° to 37Â° on the tube test where the road itself bends at most 12.5Â° (the jag outside an abrupt opening).
// The export's own normals there turn past this; on an open road far less (a 25 km track: no cell of more than 32 columns reaches 1Â°). The zone takes
// SKIN_TWIST_PAD cells more each way along the road, where the section has begun to turn but not yet past the threshold (a 25Â° fold in the cell before it)
const SKIN_TWIST_DEG = 8, SKIN_TWIST_PAD = 2;

const skinMaterial = () => ({
  name: 't180b_underskin', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0,
  props: [{ name: 'ksAmbient', value: [SKIN_AMBIENT] }, { name: 'ksDiffuse', value: [SKIN_DIFFUSE] }, { name: 'ksSpecular', value: [0] },
    { name: 'ksSpecularEXP', value: [1] }, { name: 'ksEmissive', value: [0, 0, 0] }, { name: 'ksAlphaRef', value: [0] }],
  samplers: [],
});
/** The material with its ambient lowered (the same samplers and every other property): the closed ring's interior. */
const darkOf = (m) => ({ ...m, name: `${m.name}_dark`, props: m.props.map((p) => (p.name === 'ksAmbient' ? { ...p, value: [TUBE_RING_AMBIENT] } : p)) });

/** Which of `mesh.cells` are core road cells (every one gets a skin): Set of cell indexes. */
function skinCells(mesh, segments) {
  const out = new Set();
  if (!mesh._state) return out;
  mesh.cells.forEach((cell, k) => { const seg = segments[cell.piece]; if (seg && seg.word === 'core') out.add(k); });
  return out;
}
/** Which of `mesh.cells` are closed-ring cells (the dark interior): a road cell when its segment is a ring; a seam row when both neighbours are. */
function ringCells(mesh, segments) {
  const st = mesh._state, out = new Set();
  mesh.cells.forEach((cell, k) => {
    if (!st) return;
    const seg = segments[cell.piece];
    if (!seg || seg.word !== 'core' || !closedRing(seg)) return;
    if (cell.seam) { const ia = cell.piece === 0 ? st.pieces.length - 1 : cell.piece - 1; if (!closedRing(segments[ia])) return; }
    out.add(k);
  });
  return out;
}

/**
 * The skin of one road mesh: its vertices UNDERSKIN_OFFSET_M away from the driver along skinDir (their row's section up; their own normal on a wall), normals the
 * reverse of that direction (facing away from the road), triangle winding reversed. `K` is the vertices across of a grid cell (R rows of K): the skin keeps every
 * `step`-th column and the last, so about SKIN_COLUMNS across; without K (a seam row) it keeps every vertex and the road's own triangles, reversed. A seam row is two
 * road rows, `seamKa` vertices of the piece before and then the piece's own (src/geom/mesh.js meshSeam); each row's centre is its own section's up.
 */
function skinOf(m, name, K = null, seamKa = null, hull = true, keep = null, full = false, mids = {}, D = UNDERSKIN_OFFSET_M, plank = DEFAULT_PLANK) {
  const P = m.positions, N = m.normals, base = { type: 'mesh', name, material: -1, castShadows: true, visible: true, transparent: false, renderable: true };
  const at = (i) => [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
  if (!K) {
    const n = P.length / 3, Ka = seamKa, Kb = n - Ka;
    if (!(Ka >= 1 && Kb >= 1)) throw new Error(`skinOf: the seam ${name} has ${n} vertices, not two rows (${Ka} of the piece before)`);
    const positions = new Float32Array(P.length), normals = new Float32Array(N.length), indices = new Uint16Array(m.indices.length);
    const ncA = sectionUp(N, 0, Ka, mids.a), ncB = sectionUp(N, Ka, Kb, mids.b), depA = rowDepths(P, N, 0, Ka, hull, keep ? keep(0) : undefined, keep ? keep(0)[2] : 1, mids.a, D, plank), depB = rowDepths(P, N, Ka, Kb, hull, keep ? keep(1) : undefined, keep ? keep(1)[2] : 1, mids.b, D, plank);
    for (let i = 0; i < n; i++) { const d = skinDir(at(i), i < Ka ? ncA : ncB), dep = i < Ka ? depA[i] : depB[i - Ka]; for (let a = 0; a < 3; a++) { positions[i * 3 + a] = P[i * 3 + a] - dep * d[a]; normals[i * 3 + a] = -d[a]; } }
    for (let t = 0; t < m.indices.length; t += 3) { indices[t] = m.indices[t]; indices[t + 1] = m.indices[t + 2]; indices[t + 2] = m.indices[t + 1]; }
    // THE SEAM'S ZIPPER IS DROPPED WHERE IT IS A SLIVER (the tube test: 441 to 561 slivers at every piece joint). A seam's two rows lie at one station,
    // so its triangles are zero-width strips wherever the rows meet; the road's own are dropped by acready.js weldSeams (by name), the skin's (named JOIN) were not. A
    // triangle thinner than acready.js SLIVER is dropped here the same way; one bridging a real gap is kept. The rows' grid cells beside a seam keep every column
    // (withUnderskin), so what is left meets them vertex for vertex, and the two rows meet each other within float precision where nothing is kept
    const keepT = [];
    for (let t = 0; t < indices.length; t += 3) {
      const v = [0, 1, 2].map((j) => [positions[indices[t + j] * 3], positions[indices[t + j] * 3 + 1], positions[indices[t + j] * 3 + 2]]);
      const e1 = sub3(v[1], v[0]), e2 = sub3(v[2], v[0]), e3 = sub3(v[2], v[1]), x = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const longest = Math.max(Math.hypot(...e1), Math.hypot(...e2), Math.hypot(...e3));
      if (longest > 0 && Math.hypot(...x) / longest >= SLIVER) keepT.push(indices[t], indices[t + 1], indices[t + 2]);
    }
    // only the vertices a kept triangle uses (one no triangle uses is dropped by an importer: Blender's count of the skin then differs); `roadIndex`: each one's road
    // vertex in the seam (apron.js pitSkins reads a seam's skin vertex by it)
    const used = [...new Set(keepT)].sort((a, b) => a - b), re = new Map(used.map((v, i) => [v, i]));
    const pick = (A, w) => { const o = new Float32Array(used.length * w); used.forEach((v, i) => { for (let a = 0; a < w; a++) o[i * w + a] = A[v * w + a]; }); return o; };
    return { ...base, positions: pick(positions, 3), normals: pick(normals, 3), uvs: pick(m.uvs, 2), indices: Uint16Array.from(keepT.map((v) => re.get(v))), roadIndex: Int32Array.from(used) };
  }
  // `full`: the rows that keep every column (withUnderskin: a row on a seam, or every row of a cell whose section turns fast, and its neighbours' shared rows). Such a row keeps EVERY column: its
  // decimated columns are the grid's own vertices and the others (K âˆ’ C a row) are appended after the grid, so the grid's R Ã— C layout is untouched for apron.js withRuns and
  // pitSkins (`gridColumns`, `fullRows`) and no vertex goes unused (a vertex no triangle uses is dropped by an importer: Blender's count of the skin then differs); and the strip beside it is a zipper from it to the decimated row 2 m on
  // (its triangles a column wide and a row long): so the row is the seam's own, vertex for vertex. Decimated there, its chords stood up to 3 cm off a tube's ring
  // against the seam's every-vertex row: a crack of sky at every joint (the tube test, 301 open edges each)
  const R = P.length / 3 / K, lifted = hull && (plank.liftAll === true || liftsAny(P, N, K, R, mids.grid === undefined ? Math.floor(K / 2) : mids.grid, D, plank)), cols = skinColumns(K, lifted), fr =   // a lifted skin keeps its edges' first spans whole (skinColumns)
    [...new Set((full || []).filter((r) => r >= 0 && r < R))].sort((a, b) => a - b);
  const C = cols.length, nV = R * C + fr.length * (K - C), positions = new Float32Array(nV * 3), normals = new Float32Array(nV * 3), uvs = new Float32Array(nV * 2), idx = [];
  const hang = (r, k, d) => {   // road vertex (r, k) hung into skin vertex d, by its row's depths and section's up (sectionUp, as apron.js sideRows reads it)
    const s = (r * K + k) * 3, dir = skinDir(at(r * K + k), rowUp[r]);
    for (let a = 0; a < 3; a++) { positions[d * 3 + a] = P[s + a] - rowDep[r][k] * dir[a]; normals[d * 3 + a] = -dir[a]; }
    uvs[d * 2] = m.uvs[(r * K + k) * 2]; uvs[d * 2 + 1] = m.uvs[(r * K + k) * 2 + 1];
  };
  const rowDep = [], rowUp = [];
  for (let r = 0; r < R; r++) { rowDep.push(rowDepths(P, N, r * K, K, hull, keep ? keep(r) : undefined, keep ? keep(r)[2] : 1, mids.grid, D, plank)); rowUp.push(sectionUp(N, r * K, K, mids.grid)); }
  for (let r = 0; r < R; r++) cols.forEach((k, c) => hang(r, k, r * C + c));
  const extra = []; for (let k = 0, c = 0; k < K; k++) { if (c < C && cols[c] === k) { c++; continue; } extra.push(k); }   // the columns a full row adds
  const colOf = new Map(cols.map((k, c) => [k, c])), extraOf = new Map(extra.map((k, x) => [k, x]));
  fr.forEach((r, j) => { for (const k of extra) hang(r, k, R * C + j * extra.length + extraOf.get(k)); });
  // the road's quads are (A, C, B) and (B, C, D) with A = this vertex, B = the next across, C = the next row's; the skin's are wound the other way: (L_i, L_i+1, U_j)
  // and (L_i+1, U_j+1, U_j) for a lower row L and the upper row U
  const full_ = (r) => fr.indexOf(r), at_ = (r, i) => (full_(r) < 0 ? r * C + i : colOf.has(i) ? r * C + colOf.get(i) : R * C + full_(r) * extra.length + extraOf.get(i));   // i: a column (full row) or a grid column (decimated)
  for (let r = 0; r < R - 1; r++) {
    const lf = full_(r) >= 0, uf = full_(r + 1) >= 0, L = (i) => at_(r, i), U = (i) => at_(r + 1, i);
    if (lf === uf) { const n = lf ? K : C; for (let c = 0; c < n - 1; c++) idx.push(L(c), L(c + 1), U(c), L(c + 1), U(c + 1), U(c)); continue; }
    for (let c = 0; c < C - 1; c++) {
      const k0 = cols[c], k1 = cols[c + 1];
      if (uf) { for (let k = k0; k < k1; k++) idx.push(L(c), U(k + 1), U(k)); idx.push(L(c), L(c + 1), U(k1)); }   // the full row above: a fan at L(c), then one across
      else { for (let k = k0; k < k1; k++) idx.push(L(k), L(k + 1), U(c)); idx.push(L(k1), U(c + 1), U(c)); }      // the full row below: a fan at U(c), then one across
    }
  }
  if (nV > 65535) throw new Error(`skinOf: ${name} has ${nV} vertices, past a kn5 mesh's 16-bit indices`);
  return { ...base, positions, normals, uvs, indices: Uint16Array.from(idx), gridColumns: C, fullRows: fr, ...(lifted ? { skinCols: cols } : {}) };
}

/**
 * THE TWISTED ZONE (the jag at a tube's abrupt opening, the tube test row 2): the grid cells whose section turns fast, by the scene's own road normals
 * (`kids`, the export scene's root children, one per mesh cell): a cell of more than SKIN_COLUMNS columns, not a closed ring, where some column's normal turns more than
 * SKIN_TWIST_DEG from one row to the next; widened SKIN_TWIST_PAD cells each way along an unbroken run of cells that meet. In the zone the skin keeps every column
 * (withUnderskin), and the hull is thinner: a skin hung 1.5 m off a road that twists that fast lies on the concave side of the twist and folds several times sharper than
 * the road (15Â° to 22Â° where the road bends 5Â°; at 0.5 m it bends within the road's own). So the whole hull's depth there scales to HULL_TWIST_DEPTH, easing back to 1
 * over HULL_TWIST_EASE_M of road either side of the zone (`at(s)`), on the skin and on every edge piece that meets it (apron.js). On a road with no such cell (the 25 km
 * track above) `at` is 1 everywhere and nothing changes.
 * Returns { list (the grid cells by s), zone (per list entry), meets(a, b), at(s) }.
 */
const HULL_TWIST_DEPTH = 1 / 3, HULL_TWIST_EASE_M = 10;
function twistZone(kids, mesh, segments) {
  const cosTwist = Math.cos((SKIN_TWIST_DEG * Math.PI) / 180), rings = ringCells(mesh, segments);
  const list = mesh.cells.map((c, j) => j).filter((j) => !mesh.cells[j].seam).sort((a, b) => mesh.cells[a].s0 - mesh.cells[b].s0);
  const twisted = list.map((j) => {
    const K = mesh._state.pieces[mesh.cells[j].piece].K, m = kids[j] && kids[j].children && kids[j].children[0];
    if (!m || !(K > SKIN_COLUMNS) || rings.has(j)) return false;
    const Nn = m.normals, R = Nn.length / 3 / K, n = (i) => [Nn[i * 3], Nn[i * 3 + 1], Nn[i * 3 + 2]];
    for (let r = 0; r + 1 < R; r++) for (let k = 0; k < K; k++) { const a = n(r * K + k), b = n((r + 1) * K + k), l = Math.hypot(...a) * Math.hypot(...b); if (l > 0 && dot3(a, b) / l < cosTwist) return true; }
    return false;
  });
  const meets = (a, b) => Math.abs(mesh.cells[a].s1 - mesh.cells[b].s0) < 1e-6;   // b starts where a ends
  const zone = twisted.slice();
  twisted.forEach((t, i) => { if (!t) return; for (let d = 1; d <= SKIN_TWIST_PAD; d++) { if (i - d >= 0 && meets(list[i - d], list[i - d + 1])) zone[i - d] = true; else break; } for (let d = 1; d <= SKIN_TWIST_PAD; d++) { if (i + d < list.length && meets(list[i + d - 1], list[i + d])) zone[i + d] = true; else break; } });
  const spans = []; list.forEach((j, i) => { if (!zone[i]) return; const c = mesh.cells[j], t = spans[spans.length - 1]; if (t && c.s0 <= t[1] + 1e-6) t[1] = Math.max(t[1], c.s1); else spans.push([c.s0, c.s1]); });
  const at = (s) => {
    if (!spans.length) return 1;
    let d = Infinity; for (const [a, b] of spans) { if (s >= a && s <= b) return HULL_TWIST_DEPTH; d = Math.min(d, s < a ? a - s : s - b); }
    const x = Math.min(1, d / HULL_TWIST_EASE_M), e = x * x * (3 - 2 * x);
    return HULL_TWIST_DEPTH + (1 - HULL_TWIST_DEPTH) * e;
  };
  return { list, zone, meets, at };
}

/**
 * The hull's depth scale at main s: the twisted zone's (twistZone `at`), but never so thin that a plank's tip hangs below the bottom: where an apron runs (hullEase's
 * share of the default plank, as apron.js tapers it) the hull keeps HULL_TWIST_CLEAR_M under that plank's drop. A wall's side has no plank (share 0), so there the
 * zone's full thinning holds. Outside the zone, exactly 1. Shared by the skin (withUnderskin) and every edge piece that meets it (apron.js).
 */
const HULL_TWIST_CLEAR_M = 0.4;
function hullScaleAt(he, tz, s, D = UNDERSKIN_OFFSET_M, plank = DEFAULT_PLANK) {
  const t = tz.at(s); if (t === 1) return 1;
  // a level plank drops at most its slope plus LEVEL_ROLL_MAX_DEG on its high side, capped (levelFall); that is the drop kept clear (no roll, no twisted zone: unchanged)
  const drop = (plank.levelDeg === undefined ? plank.drop : plank.W * Math.tan((Math.min(85, levelFall(plank.levelDeg, LEVEL_ROLL_MAX_DEG, plank.fallMaxDeg).fallDeg) * Math.PI) / 180)) * Math.max(he.at(0, s), he.at(1, s));
  return Math.max(t, Math.min(1, (drop + HULL_TWIST_CLEAR_M) / D));
}

function withUnderskin(scene, mesh, segments, opts = {}) {
  const D = opts.depthM === undefined ? UNDERSKIN_OFFSET_M : opts.depthM;
  if (!(Number.isFinite(D) && D > 0)) throw new Error(`the underside's depth must be a number above 0 m, not ${D}`);
  let plank = hullPlank(opts.widthM, opts.slopeDeg, !!opts.level, D);   // a set slope from level; the hull shaped round the track's own plank (edgelay.js layEdge hands both)
  if (!mesh || !mesh.cells || !mesh.scene) return scene;
  const skinned = skinCells(mesh, segments);
  if (!skinned.size) return scene;
  const rings = ringCells(mesh, segments), kids = scene.root.children, orig = mesh.scene.root.children, he = hullEase(mesh, segments), tz = twistZone(kids, mesh, segments);
  // where the roll turns a level plank anywhere on the track, every skin keeps its edges' first spans whole (skinColumns, as a lifted skin does), so two cells
  // meeting at a row cut their columns alike: decided cell by cell, the first rolled cell kept them and its unrolled neighbour did not, and their shared row opened
  // 10 mm. A track with no roll keeps the decision it had
  if (plank.levelDeg !== undefined && plank.W > 0) {
    const pcs = mesh._state.pieces, turns = mesh.cells.some((cell, k) => {
      if (cell.seam || !skinned.has(k)) return false;
      const m = orig[k] && orig[k].children[0], K = pcs[cell.piece] && pcs[cell.piece].K; if (!m || !K) return false;
      const pk = plankIn(plank, orig[k].matrix), mid = centreColumn(pcs[cell.piece]), R = m.positions.length / 3 / K;
      for (let r = 0; r < R; r++) { const Nc = unit3(colAt(m.normals, r * K, mid)); for (const { X } of rowEdges(m.positions, m.normals, r * K, K, mid)) if (plankAt(pk, X, Nc) !== pk) return true; }
      return false;
    });
    if (turns) plank = { ...plank, liftAll: true };
  }
  // the grid cells beside a seam: the piece before's last cell and the seam's own piece's first (by s along the piece: the cells are not listed in road order there)
  const firstOf = new Map(), lastOf = new Map(), np = mesh._state.pieces.length;
  mesh.cells.forEach((c, j) => { if (c.seam) return; if (!firstOf.has(c.piece) || c.s0 < mesh.cells[firstOf.get(c.piece)].s0) firstOf.set(c.piece, j); if (!lastOf.has(c.piece) || c.s1 > mesh.cells[lastOf.get(c.piece)].s1) lastOf.set(c.piece, j); });
  const seamRows = new Map(), mark = (j, which) => { if (!seamRows.has(j)) seamRows.set(j, []); seamRows.get(j).push(which); };   // cell -> its full rows: 'first' / 'last' / 'all'
  // the cells of the twisted zone (twistZone) keep every row whole, and the grid cell before and after the zone along the road its row beside it
  {
    const { list, zone, meets } = tz;
    list.forEach((j, i) => { if (!zone[i]) return; mark(j, 'all'); if (i > 0 && !zone[i - 1] && meets(list[i - 1], j)) mark(list[i - 1], 'last'); if (i + 1 < list.length && !zone[i + 1] && meets(j, list[i + 1])) mark(list[i + 1], 'first'); });
  }
  mesh.cells.forEach((c) => { if (!c.seam) return; const ia = c.piece === 0 ? np - 1 : c.piece - 1; if (lastOf.has(ia)) mark(lastOf.get(ia), 'last'); if (firstOf.has(c.piece)) mark(firstOf.get(c.piece), 'first'); });
  const materials = scene.materials.slice(), dark = new Map(), skinIndex = materials.push(skinMaterial()) - 1;
  const darkIndex = (i) => { if (!dark.has(i)) dark.set(i, materials.push(darkOf(scene.materials[i])) - 1); return dark.get(i); };
  const skins = [];
  const children = kids.map((c, k) => {
    if (!skinned.has(k)) return c;
    const m = c.children && c.children[0], o = orig[k] && orig[k].children[0];
    if (!m || !o || m.name !== o.name) throw new Error(`withUnderskin: scene node ${k} is not the mesh's cell ${k} (${m && m.name} against ${o && o.name})`);
    const cell = mesh.cells[k], name = m.name.replace(/^1ROAD/, 'UNDERSKIN').replace(/seam/gi, 'join'), pcs = mesh._state.pieces;
    let seamKa = null, mids = {};
    if (cell.seam) {   // the seam's first row is the piece before's last (a closed lap's seam at piece 0 follows the last piece)
      const before = pcs[cell.piece === 0 ? pcs.length - 1 : cell.piece - 1], own = pcs[cell.piece];
      if (!before || !own || before.K + own.K !== m.positions.length / 3) throw new Error(`withUnderskin: the seam ${m.name} has ${m.positions.length / 3} vertices, not its two pieces' rows (${before && before.K} + ${own && own.K})`);
      seamKa = before.K; mids = { a: centreColumn(before), b: centreColumn(own) };
    }
    // each row's share of the hull's deepening on either side (hullEase), by its main s: a grid cell's rows evenly from s0 to s1, a seam's two rows at its ends
    const Rr = cell.seam ? 2 : m.positions.length / 3 / pcs[cell.piece].K, keep = (r) => { const sr = cell.s0 + (Rr > 1 ? (cell.s1 - cell.s0) * r / (Rr - 1) : 0); return [he.at(0, sr), he.at(1, sr), hullScaleAt(he, tz, sr, D, plank)]; };   // and the hull's depth scale (twistZone, hullScaleAt)
    // a grid cell beside a seam keeps every column, so its row there is the seam's row vertex for vertex (decimated, its chords stood up to 3 cm off a tube's ring, a
    // crack of sky at every joint: the tube test, 301 open edges each); a seam whose zipper was all sliver has no skin of its own
    const full = cell.seam || !seamRows.has(k) ? null : seamRows.get(k).flatMap((w) => (w === 'all' ? Array.from({ length: Rr }, (_, r) => r) : [w === 'first' ? 0 : Rr - 1]));
    if (!cell.seam) mids = { grid: centreColumn(pcs[cell.piece]) };
    const sk = skinOf(m, name, cell.seam ? null : pcs[cell.piece].K, seamKa, !rings.has(k), keep, full, mids, D, plankIn(plank, c.matrix)); sk.material = skinIndex;   // level in the cell's own frame
    if (sk.indices.length) skins.push({ type: 'dummy', name: c.name.replace(/^CELL_/, 'SKIN_').replace(/^SEAM_/, 'JOIN_'), matrix: c.matrix, children: [sk] });
    return rings.has(k) ? { ...c, children: [{ ...m, material: darkIndex(m.material) }, ...c.children.slice(1)] } : c;
  });
  return { ...scene, materials, root: { ...scene.root, children: [...children, ...skins] } };
}

module.exports = { plankAt, plankIn, levelRoll, levelFall, levelFallMax, LEVEL_FALL_TABLE, LEVEL_FALL_MARGIN_DEG, LEVEL_ROLL_MAX_DEG, withUnderskin, skinCells, ringCells, skinOf, skinDir, sectionUp, centreColumn, colAt, rowPointIn, RUN_ARRIVE_M, twistZone, hullScaleAt, HULL_TWIST_DEPTH, hullDepth, hullPlank, DEFAULT_PLANK, liftsHull, HULL_LIFT_TURN, HULL_LIFT_BEND, hullEase, HULL_ALONG_M, rowDepths, skinColumns, HULL_EDGE_SPAN_M, darkOf, UNDERSKIN_OFFSET_M, TUBE_RING_AMBIENT, SKIN_AMBIENT, SKIN_DIFFUSE, SKIN_COLUMNS };
