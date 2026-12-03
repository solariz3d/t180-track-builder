// lightthumb.js: a track's Light thumbnail, the picture Content Manager shows for it (ui/outline.png, src/export/trackfiles.js outlinePng).
//
//   lightRgba(road, w, h) -> Buffer of w × h × 4 bytes, straight-alpha RGBA on transparent (trackfiles.js encodePng takes it)
//
// road is the build's path (src/geom/path.js buildPath: samples { pos: [x, y, z] } at the export's own steps, closed or not): the
// builder's EXACT centreline and heights, in the scene's own frame (the frame map.png is drawn in). It is drawn in the Light look
// by src/export/lightmap.js (one renderer, the stream overlay's), still and with no car, on src/export/softcanvas.js, since the
// export has no canvas: drawn at RATIO times the size and halved (each pixel the mean of a 2 × 2 block), so its thin lines and
// joins are smooth at the size it is written.
//
// The view is the overlay's rule (stream-overlay mapmaker.py choose_view, ported line for line below): straight above, unless the
// track has real height and a tilted view clears enough of the road lying over itself. lightmap.js then turns it (its rotation
// rule) and sizes the lines (its width rule) to the frame. The same road gives the same bytes every time: nothing here is random,
// and nothing reads the clock.
'use strict';
const LightMap = require('./lightmap.js');
const { SoftCanvas } = require('./softcanvas.js');

const RATIO = 2;

// ── the view: stream-overlay mapmaker.py choose_view, with its project, clutter and resample ────────────────────────────
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** m points at equal steps along the line -> { pts, L } (mapmaker.py resample). */
function resample(P, m, opened) {
  const Q = opened ? P.slice() : P.concat([P[0]]), s = [0];
  for (let i = 0; i < Q.length - 1; i++) s.push(s[s.length - 1] + dist(Q[i], Q[i + 1]));
  const L = s[s.length - 1], out = [];
  let j = 0;
  for (let k = 0; k < m; k++) {
    const t = L * k / (opened ? m - 1 : m);
    while (j < Q.length - 2 && s[j + 1] < t) j++;
    const f = s[j + 1] === s[j] ? 0 : (t - s[j]) / (s[j + 1] - s[j]);
    out.push([0, 1, 2].map((c) => Q[j][c] + (Q[j + 1][c] - Q[j][c]) * f));
  }
  return { pts: out, L };
}
/** The track turned by yaw and tilted from straight above -> screen points (mapmaker.py project). */
function project(P, yawDeg, tiltDeg) {
  const cy = Math.cos(yawDeg * Math.PI / 180), sy = Math.sin(yawDeg * Math.PI / 180), ct = Math.cos(tiltDeg * Math.PI / 180), st = Math.sin(tiltDeg * Math.PI / 180);
  return P.map(([x, z, h]) => { const rx = x * cy - z * sy, rz = x * sy + z * cy; return [rx, rz * ct - h * st]; });
}
/** The share of the line that lies on top of, or right beside, a different stretch of it in this view, 0 to 1 (mapmaker.py clutter). */
function clutter(R, L, opened, yawDeg, tiltDeg, eps = 0.022) {
  const S = project(R, yawDeg, tiltDeg), xs = S.map((p) => p[0]), ys = S.map((p) => p[1]);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1, m = R.length;
  const near = Math.max(3, Math.ceil(3 * eps * span / (L / m))), cell = eps * span, grid = new Map(), keys = [];
  S.forEach(([x, y], i) => { const k = [Math.floor(x / cell), Math.floor(y / cell)]; keys.push(k); const id = k[0] + ',' + k[1]; if (!grid.has(id)) grid.set(id, []); grid.get(id).push(i); });
  const lim = cell * cell; let hit = 0;
  S.forEach(([x, y], i) => {
    const [cx, cz] = keys[i];
    let found = false;
    for (let dx = -1; dx <= 1 && !found; dx++) for (let dz = -1; dz <= 1 && !found; dz++) for (const j of grid.get((cx + dx) + ',' + (cz + dz)) || []) {
      let gap = Math.abs(i - j); if (!opened) gap = Math.min(gap, m - gap);
      if (gap > near && (S[j][0] - x) ** 2 + (S[j][1] - y) ** 2 < lim) { found = true; break; }
    }
    hit += found ? 1 : 0;
  });
  return hit / m;
}
/** The view: straight above unless the track has real height (over 5 % of its size) and tilting takes at least ten points and
 *  30 % off the overlap (mapmaker.py choose_view). P: [x, z, h] points. -> { yaw, tilt } degrees. */
function chooseView(P, opened) {
  const { pts: R, L } = resample(P, 420, opened);
  const flat = clutter(R, L, opened, 0, 0);
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];   // a loop, not Math.max(...): a long lap has tens of thousands of points
  for (const p of P) for (let c = 0; c < 3; c++) { if (p[c] < lo[c]) lo[c] = p[c]; if (p[c] > hi[c]) hi[c] = p[c]; }
  const span = Math.max(hi[0] - lo[0], hi[1] - lo[1]) || 1, rise = hi[2] - lo[2];
  if (rise / span <= 0.05 || flat < 0.10) return { yaw: 0, tilt: 0 };
  let best = [9, 0, 0];
  for (const tilt of [20, 30, 40, 50, 60]) for (let yaw = 0; yaw < 360; yaw += 15) { const c = clutter(R, L, opened, yaw, tilt) + 0.0004 * tilt; if (c < best[0]) best = [c, yaw, tilt]; }
  const tilted = clutter(R, L, opened, best[1], best[2]), use = flat - tilted >= 0.10 && tilted <= 0.7 * flat;
  return { yaw: use ? best[1] : 0, tilt: use ? best[2] : 0 };
}

/** The road's points as the map lightmap.js draws: [x, z, height] in metres (the mapmaker's shape: AC's x, z and y). */
function mapOf(road) {
  if (!road || !Array.isArray(road.samples) || road.samples.length < 2) throw new Error('lightthumb: the road needs at least two samples (the build\'s path)');
  let pts = road.samples.map((s) => [s.pos[0], s.pos[2], s.pos[1]]);
  // a closed path's last sample is its first again (stations() in fromwords.js drops it the same way)
  if (road.closed && pts.length > 2 && dist(pts[0], pts[pts.length - 1]) < 1e-6) pts = pts.slice(0, -1);
  if (pts.some((p) => !p.every(Number.isFinite))) throw new Error('lightthumb: the road has a point that is not a number');
  const open = !road.closed;
  return { pts, open, view: chooseView(pts, open) };
}

/** The Light drawing of the road at w × h, straight-alpha RGBA on transparent. */
function lightRgba(road, w, h) {
  const map = mapOf(road), plan = LightMap.layout(map, w, h);
  const c = new SoftCanvas(w * RATIO, h * RATIO), g = c.getContext('2d');
  g.setTransform(RATIO, 0, 0, RATIO, 0, 0);
  LightMap.paint(g, plan, { ratio: RATIO, canvas: (cw, ch) => new SoftCanvas(cw, ch) });
  return c.shrink(RATIO).rgba8();
}

module.exports = { lightRgba, chooseView, mapOf, RATIO };
