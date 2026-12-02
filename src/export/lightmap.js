/* lightmap.js: a track drawn in the Light look, smooth at any size.
 *
 * Two halves, so one drawing can serve the stream overlay (a browser canvas) and the builder's export (Node, no canvas):
 *   LightMap.layout(map, w, h, opts)  PURE: no DOM. Resamples the line at a spacing set by the output's pixel size (a
 *                                      centripetal Catmull-Rom through the map's points), fits and projects it as the
 *                                      overlay does (view yaw/tilt), and returns the samples, the core's depth runs and
 *                                      the stretches where the road passes over itself, every width in output pixels.
 *   LightMap.paint(ctx, plan, opts)   a Canvas2D painter for that plan: the casing laid as one path (no joints), the core
 *                                      in runs of similar depth (round joins and caps), and each over-pass replaced in
 *                                      place so it lies on top; then the start mark, and on request the lit stretch
 *                                      ahead of a car, its trail and the car.
 * The look's numbers are the overlay's MapWidget (stream-overlay web/overlay.js, its Light look), all in units of
 * k = max(0.55, min(w, h) / 420), so widths, glow and the lit stretch scale with the output.
 *
 * map: { pts: [[x, z, h], ...] metres, open: bool, view: { yaw, tilt } degrees }  (the overlay's map.json shape)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LightMap = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CY = [77, 232, 255], MG = [255, 61, 187], WH = [255, 255, 255], LOW = [104, 122, 134], HIGH = [228, 240, 246];
  var LOOK = {
    glowW: 9.5, glowA: 0.13,            // the cyan casing
    shadeW: 6.6, shadeA: 0.6,           // the dark casing inside it
    coreW0: 1.5, coreW1: 1.6,           // core width = (coreW0 + coreW1 * depth) k
    pad: 22,                            // margin round the drawing
    litUnderW: 8, litUnderA: 0.55, litW: 4.4, litBlur: 9,
    carR: 4.5, carBlur: 14, ringR: 10,
    trailW0: 1, trailW1: 4.5, trailBlur: 12
  };
  var BINS = 64;                        // depth steps for the core's runs: 1/64 of the colour and width range is below sight

  function mix(a, b, f) { f = Math.max(0, Math.min(1, f)); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; }

  // ------------------------------------------------------------------ layout (pure)

  // the map's points in view space: rotated by yaw, tilted by tilt. A rotation, so 3D distances are kept.
  function viewer(view) {
    var a = (view && view.yaw || 0) * Math.PI / 180, b = (view && view.tilt || 0) * Math.PI / 180;
    var cy = Math.cos(a), sy = Math.sin(a), ct = Math.cos(b), st = Math.sin(b);
    return function (p) { var x = p[0] * cy - p[1] * sy, z = p[0] * sy + p[1] * cy, h = p[2] || 0; return [x, z * ct - h * st, h * ct + z * st]; };
  }

  function dist3(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }

  // drop repeated points (a zero step has no direction, and Catmull-Rom's centripetal spacing divides by it)
  function clean(P, closed) {
    var out = [];
    for (var i = 0; i < P.length; i++) if (!out.length || dist3(out[out.length - 1], P[i]) > 1e-3) out.push(P[i]);
    if (closed) while (out.length > 2 && dist3(out[0], out[out.length - 1]) <= 1e-3) out.pop();
    return out;
  }

  // centripetal Catmull-Rom (alpha 0.5, Barry and Goldman's pyramid) between P1 and P2, at u in [0, 1]
  function catmull(P0, P1, P2, P3, u) {
    var t0 = 0, t1 = t0 + Math.sqrt(dist3(P0, P1)), t2 = t1 + Math.sqrt(dist3(P1, P2)), t3 = t2 + Math.sqrt(dist3(P2, P3));
    var t = t1 + (t2 - t1) * u, r = [0, 0, 0];
    for (var c = 0; c < 3; c++) {
      var A1 = t1 > t0 ? ((t1 - t) * P0[c] + (t - t0) * P1[c]) / (t1 - t0) : P1[c];
      var A2 = ((t2 - t) * P1[c] + (t - t1) * P2[c]) / (t2 - t1);
      var A3 = t3 > t2 ? ((t3 - t) * P2[c] + (t - t2) * P3[c]) / (t3 - t2) : P2[c];
      var B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0);
      var B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
      r[c] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
    }
    return r;
  }

  function bounds(Q) {
    var b = { x0: 1e18, x1: -1e18, y0: 1e18, y1: -1e18, e0: 1e18, e1: -1e18 };
    Q.forEach(function (q) { if (q[0] < b.x0) b.x0 = q[0]; if (q[0] > b.x1) b.x1 = q[0]; if (q[1] < b.y0) b.y0 = q[1]; if (q[1] > b.y1) b.y1 = q[1]; if (q[2] < b.e0) b.e0 = q[2]; if (q[2] > b.e1) b.e1 = q[2]; });
    return b;
  }

  function fit(b, w, h, k) {
    var pad = LOOK.pad * k, sw = Math.max(1e-6, b.x1 - b.x0), sh = Math.max(1e-6, b.y1 - b.y0);
    var s = Math.min((w - 2 * pad) / sw, (h - 2 * pad) / sh);
    return { s: s, ox: (w - sw * s) / 2 - b.x0 * s, oy: (h - sh * s) / 2 - b.y0 * s };
  }

  // THE ROTATION RULE: the map's own yaw, unless turning it so its long axis (the principal axis of its points, in plan)
  // lies along the frame's width or height fills the frame by FILL_GAIN or more; each candidate is scored by the fit of
  // its own projected shape (the tilt counted). Of two that fill alike (a half turn apart), the nearer the map's own.
  // And a turn may not show MORE over-passes than the map's own view (counted by the drawing itself): a tilted view's yaw
  // decides which stretches lie over which in the picture (the overlay chose it to be legible), so fill does not buy tangle. A plan view (tilt 0)
  // is never refused by this, since turning it in plan changes no crossing.
  var FILL_GAIN = 1.15;                  // below this a north-up map would be set crooked for a gain nobody sees (one installed track: 8° for 5 %)
  function orient(src, view, w, h, k, overAt) {
    var P = []; src.forEach(function (L) { if (L) L.forEach(function (p) { P.push(p); }); });
    var mx = 0, mz = 0; P.forEach(function (p) { mx += p[0]; mz += p[1]; }); mx /= P.length; mz /= P.length;
    var sxx = 0, szz = 0, sxz = 0; P.forEach(function (p) { var x = p[0] - mx, z = p[1] - mz; sxx += x * x; szz += z * z; sxz += x * z; });
    var th = 0.5 * Math.atan2(2 * sxz, sxx - szz) * 180 / Math.PI;   // the long axis, degrees from +x
    var score = function (yaw) { var V = viewer({ yaw: yaw, tilt: view.tilt }), C = P.map(V); return fit(bounds(C), w, h, k).s; };
    var own = score(view.yaw), best = view.yaw, bestS = own, ownT = view.tilt ? overAt(view.yaw) : 0;
    var near = function (a) { var d = ((a - view.yaw) % 360 + 540) % 360 - 180; return Math.abs(d); };
    [-th, 180 - th, 90 - th, 270 - th].forEach(function (y) {
      y = ((y % 360) + 360) % 360; var sc = score(y);
      if (sc >= own * FILL_GAIN && (sc > bestS * 1.0001 || (Math.abs(sc - bestS) <= bestS * 1e-4 && near(y) < near(best))) && (!view.tilt || overAt(y) <= ownT)) { best = y; bestS = sc; }
    });
    return best;
  }

  /**
   * The plan for one map at one output size (w × h pixels).
   * opts.spacing: the resampled line's step in output pixels (default 1.5; nothing below sight at any size).
   * opts.maxSamples: a guard against a pathological map (default 400000).
   */
  // one line's points (already in view space) resampled by centripetal Catmull-Rom, each step about `spacing` pixels at
  // fit scale s. Each piece is measured along its own curve (PROBE chords), and its steps are placed by arc length, not
  // by the curve's parameter: a tight piece's chord undercounts it, and centripetal Catmull-Rom runs at an uneven speed.
  function resample(C, closed, s, spacing, thin) {
    var n = C.length, PROBE = 32, pieces = closed ? n : n - 1, Q = [], i, j;
    var at = function (i) { if (closed) return C[((i % n) + n) % n]; if (i < 0) return [2 * C[0][0] - C[1][0], 2 * C[0][1] - C[1][1], 2 * C[0][2] - C[1][2]]; if (i >= n) return [2 * C[n - 1][0] - C[n - 2][0], 2 * C[n - 1][1] - C[n - 2][1], 2 * C[n - 1][2] - C[n - 2][2]]; return C[i]; };
    for (i = 0; i < pieces; i++) {
      var P0 = at(i - 1), P1 = at(i), P2 = at(i + 1), P3 = at(i + 2), cum = [0], prev = P1;
      for (j = 1; j <= PROBE; j++) { var c = j === PROBE ? P2 : catmull(P0, P1, P2, P3, j / PROBE); cum.push(cum[j - 1] + Math.hypot(c[0] - prev[0], c[1] - prev[1])); prev = c; }
      var L = cum[PROBE], m = Math.max(1, Math.ceil(Math.max(1, Math.ceil(L * s / spacing)) / thin)), seg = 0;
      for (j = 0; j < m; j++) {
        if (j === 0) { Q.push(P1.slice()); continue; }
        var want = L * j / m; while (seg < PROBE - 1 && cum[seg + 1] < want) seg++;
        var span = cum[seg + 1] - cum[seg], u = (seg + (span > 0 ? (want - cum[seg]) / span : 0)) / PROBE;
        Q.push(catmull(P0, P1, P2, P3, u));
      }
    }
    Q.push(closed ? Q[0].slice() : C[n - 1].slice());
    return Q;
  }

  // a rough count of the steps resample would make (the chords, at scale s), for the maxSamples guard
  function roughSteps(C, closed, s, spacing) {
    var t = 0, n = C.length;
    for (var i = 0; i < (closed ? n : n - 1); i++) { var a = C[i], b = C[(i + 1) % n]; t += Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * s * 1.5 / spacing)); }
    return t;
  }

  /**
   * The plan for one map at one output size (w × h pixels).
   * map.pts (one line, a lap unless map.open) or map.strokes (a network of open lines, the overlay's minimap maps).
   * opts.spacing: the resampled line's step in output pixels (default 1.5; nothing below sight at any size).
   * opts.maxSamples: a guard against a pathological map (default 400000).
   * opts.orient: false keeps the map's own yaw (the rotation rule above is on by default).
   * opts.widths: false keeps widths on the frame alone (the width rule above is on by default).
   * plan.k is the width unit (the frame's, times the width rule); plan.kf the frame's own; plan.view the view drawn.
   */
  function layout(map, w, h, opts) {
    opts = opts || {};
    if (!(w > 0 && h > 0)) throw new Error('lightmap: the output size must be positive, got ' + w + 'x' + h);
    var src = map && (Array.isArray(map.strokes) ? map.strokes : map.pts ? [map.pts] : null);
    if (!src || !src.some(function (L) { return L && L.length >= 2; })) throw new Error('lightmap: a map needs at least two points');
    var network = Array.isArray(map.strokes), closedOne = !network && !map.open;
    var k = Math.max(0.55, Math.min(w, h) / 420), spacing = opts.spacing || 1.5, maxS = opts.maxSamples || 400000, i;
    var view = { yaw: map.view && map.view.yaw || 0, tilt: map.view && map.view.tilt || 0 };
    // the over-passes a view would draw, by the drawing's own count (the same layout, turned to that yaw, not turned again)
    var overAt = function (yaw) { var m2 = { open: map.open, view: { yaw: yaw, tilt: view.tilt } }; if (network) m2.strokes = map.strokes; else m2.pts = map.pts; return layout(m2, w, h, { orient: false, widths: false, spacing: opts.spacing, maxSamples: opts.maxSamples }).over.length; };
    if (opts.orient !== false) view.yaw = orient(src, view, w, h, k, overAt);
    var V = viewer(view);
    // each line in view space; a line whose points are all one point is dropped (a stroke map can carry such crumbs)
    var lines = [];
    src.forEach(function (L) { if (!L || L.length < 2) return; var C = clean(L, closedOne).map(V); if (C.length >= 2) lines.push({ C: C, closed: closedOne }); });
    if (!lines.length) throw new Error('lightmap: the map\'s points are all one point');
    var all = []; lines.forEach(function (l) { all = all.concat(l.C); });
    var F0 = fit(bounds(all), w, h, k), rough = 0;
    lines.forEach(function (l) { rough += roughSteps(l.C, l.closed, F0.s, spacing); });
    var thin = rough > maxS ? rough / maxS : 1;
    lines.forEach(function (l) { l.Q = resample(l.C, l.closed, F0.s, spacing, thin); });
    // one fit and one depth range for all the lines, on the curves themselves (a curve can bow a little past its points)
    all = []; lines.forEach(function (l) { all = all.concat(l.Q); });
    var B = bounds(all), F = fit(B, w, h, k), flat = (B.e1 - B.e0) < 0.01 * Math.max(B.x1 - B.x0, B.y1 - B.y0);
    var out = lines.map(function (l) {
      var Q = l.Q, S = Q.map(function (q) { return { x: F.ox + q[0] * F.s, y: F.oy + q[1] * F.s, d: flat ? 0.6 : (q[2] - B.e0) / (B.e1 - B.e0), h: q[2], s: 0, m: 0 }; });
      for (var j = 1; j < S.length; j++) { S[j].s = S[j - 1].s + Math.hypot(S[j].x - S[j - 1].x, S[j].y - S[j - 1].y); S[j].m = S[j - 1].m + dist3(Q[j], Q[j - 1]); }
      return { closed: l.closed, samples: S, runs: coreRuns(S, 0, S.length - 1) };
    });
    var plan = { w: w, h: h, k: k, kf: k, network: network, lines: out, flat: flat, scale: F.s, view: view };
    // line 0 is also the plan's own line, for the car and the start mark
    plan.samples = out[0].samples; plan.closed = out[0].closed; plan.runs = out[0].runs;
    plan.D = density(plan);
    plan.k = opts.widths === false ? k : k * widthFactor(plan.D);
    plan.over = overPasses(plan);
    return plan;
  }

  // how much road is in the frame: the road's length in output pixels over the frame's side (the square root of its area).
  // The same at every output size, so a master and its scaled-down copy agree.
  function density(plan) {
    var len = 0; plan.lines.forEach(function (l) { len += l.samples[l.samples.length - 1].s; });
    return len / Math.sqrt(plan.w * plan.h);
  }

  // THE WIDTH RULE: line widths, glow and the car scale with the frame (k) and, outside a band, with how much road is in
  // it (D): between DBAND[0] and DBAND[1] (where the reference tracks sit) nothing changes; below, a sprawling track's
  // lines grow by sqrt(DBAND[0] / D) so it does not go hairline; above, a packed one's shrink by sqrt(DBAND[1] / D) so it
  // does not close up into a blob; both clamped to WGROW. The margin stays on the frame's k: the same on every track.
  var DBAND = [6, 10], WGROW = [0.75, 1.6];
  function widthFactor(D) {
    var f = D < DBAND[0] ? Math.sqrt(DBAND[0] / D) : D > DBAND[1] ? Math.sqrt(DBAND[1] / D) : 1;
    return Math.max(WGROW[0], Math.min(WGROW[1], f));
  }


  // the core in runs of one depth step: [first sample, last sample, depth]. Neighbouring runs share a sample.
  function coreRuns(S, a, b) {
    var runs = [], start = a, bin = -1;
    for (var i = a; i < b; i++) {
      var d = (S[i].d + S[i + 1].d) / 2, nb = Math.min(BINS - 1, Math.floor(d * BINS));
      if (nb !== bin) { if (bin >= 0) runs.push([start, i, (bin + 0.5) / BINS]); start = i; bin = nb; }
    }
    if (bin >= 0) runs.push([start, b, (bin + 0.5) / BINS]);
    return runs;
  }

  // where one stretch passes over another (2 m or more above it): the upper stretch's span, in samples, to lay on top
  // where one stretch passes over another (2 m or more above it), within a line or between two: the upper stretch's span
  // { li (its line), s0, s1 (arc length along that line), h }, to lay on top
  function overPasses(plan) {
    var k = plan.k, half = LOOK.glowW * k / 2, cell = 0, segs = [];
    plan.lines.forEach(function (l, li) { var S = l.samples; for (var i = 0; i < S.length - 1; i++) { segs.push([li, i]); cell = Math.max(cell, Math.abs(S[i + 1].x - S[i].x), Math.abs(S[i + 1].y - S[i].y)); } });
    cell = Math.max(4, cell * 2);
    var grid = {}, key = function (cx, cy) { return cx + ',' + cy; };
    segs.forEach(function (sg, id) {
      var S = plan.lines[sg[0]].samples, i = sg[1];
      var x0 = Math.floor(Math.min(S[i].x, S[i + 1].x) / cell), x1 = Math.floor(Math.max(S[i].x, S[i + 1].x) / cell);
      var y0 = Math.floor(Math.min(S[i].y, S[i + 1].y) / cell), y1 = Math.floor(Math.max(S[i].y, S[i + 1].y) / cell);
      for (var cx = x0; cx <= x1; cx++) for (var cy = y0; cy <= y1; cy++) (grid[key(cx, cy)] = grid[key(cx, cy)] || []).push(id);
    });
    var side = function (p, q, r) { return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x); };
    var seen = {}, hits = [];
    Object.keys(grid).forEach(function (g) {
      var L = grid[g];
      for (var u = 0; u < L.length; u++) for (var v = u + 1; v < L.length; v++) {
        var ia = Math.min(L[u], L[v]), ib = Math.max(L[u], L[v]), A = segs[ia], Bs = segs[ib];
        if (A[0] === Bs[0]) {                                           // one line: not its neighbours, nor across a lap's seam
          var N = plan.lines[A[0]].samples.length - 1;
          if (Bs[1] - A[1] < 2 || (plan.lines[A[0]].closed && A[1] === 0 && Bs[1] === N - 1)) continue;
        }
        var pk = ia + ':' + ib; if (seen[pk]) continue; seen[pk] = 1;
        var SA = plan.lines[A[0]].samples, SB = plan.lines[Bs[0]].samples;
        var a1 = SA[A[1]], a2 = SA[A[1] + 1], b1 = SB[Bs[1]], b2 = SB[Bs[1] + 1];
        var s1 = side(a1, a2, b1), s2 = side(a1, a2, b2), s3 = side(b1, b2, a1), s4 = side(b1, b2, a2);
        // crossing or touching (a crossing can pass exactly through a sample: both segments meeting there touch it, and
        // their two hits merge into one span below); lying along each other is not a crossing
        if (!(s1 * s2 <= 0 && s3 * s4 <= 0) || (s1 === 0 && s2 === 0) || s3 === s4 || s1 === s2) continue;
        // a line's open end that touches another road is a junction, not a crossing (a network's branches meet so)
        var endA = function (j) { var l = plan.lines[A[0]]; return !l.closed && (j === 0 || j === l.samples.length - 1); };
        var endB = function (j) { var l = plan.lines[Bs[0]]; return !l.closed && (j === 0 || j === l.samples.length - 1); };
        if ((s1 === 0 && endB(Bs[1])) || (s2 === 0 && endB(Bs[1] + 1)) || (s3 === 0 && endA(A[1])) || (s4 === 0 && endA(A[1] + 1))) continue;
        var ta = s3 / (s3 - s4), tb = s1 / (s1 - s2);
        var ha = a1.h + (a2.h - a1.h) * ta, hb = b1.h + (b2.h - b1.h) * tb;
        if (Math.abs(ha - hb) < 2) continue;                          // level with each other: neither is drawn over
        var ax = a2.x - a1.x, ay = a2.y - a1.y, bx = b2.x - b1.x, by = b2.y - b1.y, la = Math.hypot(ax, ay) || 1, lb = Math.hypot(bx, by) || 1;
        var sin = Math.abs(ax * by - ay * bx) / (la * lb), cos = Math.abs(ax * bx + ay * by) / (la * lb);
        var upA = ha > hb, s = upA ? a1.s + (a2.s - a1.s) * ta : b1.s + (b2.s - b1.s) * tb;
        // how far along the upper stretch the lower one's casing reaches, plus a margin
        var reach = half * (1 + cos) / Math.max(sin, 0.2) + 2 * k;
        hits.push({ li: upA ? A[0] : Bs[0], s0: s - reach, s1: s + reach, h: upA ? ha : hb });
      }
    });
    // merge spans on one line that touch (on a lap, a span may run past the start: it is taken round)
    hits.sort(function (p, q) { return p.li - q.li || p.s0 - q.s0; });
    var spans = [];
    hits.forEach(function (x) {
      var last = spans[spans.length - 1];
      if (last && last.li === x.li && x.s0 <= last.s1 + 2 * half) { last.s1 = Math.max(last.s1, x.s1); last.h = Math.max(last.h, x.h); } else spans.push({ li: x.li, s0: x.s0, s1: x.s1, h: x.h });
    });
    spans.sort(function (p, q) { return p.h - q.h; });               // lowest first, so the highest is laid last
    return spans;
  }

  // the samples between two arc lengths along one line ({ samples, closed }: a plan.lines entry, or a plan for its line 0);
  // a lap is taken round its start, an open line is cut at its ends
  function stretch(plan, s0, s1) {
    var S = plan.samples, N = S.length - 1, total = S[N].s, out = [];
    if (!plan.closed) { s0 = Math.max(0, s0); s1 = Math.min(total, s1); }
    if (s1 <= s0) return out;
    var lap = Math.floor(s0 / total), base = lap * total, i = idx(S, s0 - base);
    out.push(pt(S, s0 - base, i));
    for (;;) {
      i++;
      if (i > N) { if (!plan.closed) break; i = 1; base += total; }
      if (S[i].s + base >= s1) break;
      out.push(S[i]);
    }
    out.push(pt(S, s1 - base, idx(S, Math.min(total, s1 - base))));
    return out;
  }
  function idx(S, s) { var lo = 0, hi = S.length - 1; while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (S[mid].s <= s) lo = mid; else hi = mid; } return lo; }
  function pt(S, s, i) { var a = S[i], b = S[Math.min(S.length - 1, i + 1)], f = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0; f = Math.max(0, Math.min(1, f)); return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, d: a.d + (b.d - a.d) * f, h: a.h + (b.h - a.h) * f, s: s, m: a.m + (b.m - a.m) * f }; }

  // ------------------------------------------------------------------ the Canvas2D painter

  function path(g, P, a, b, close) { g.beginPath(); g.moveTo(P[a].x, P[a].y); for (var i = a + 1; i <= b; i++) g.lineTo(P[i].x, P[i].y); if (close) g.closePath(); }

  function casing(g, k, cap) {
    g.lineJoin = 'round'; g.lineCap = cap;
    g.strokeStyle = rgba(CY, LOOK.glowA); g.lineWidth = LOOK.glowW * k; g.stroke();
    g.strokeStyle = rgba([3, 8, 14], LOOK.shadeA); g.lineWidth = LOOK.shadeW * k; g.stroke();
  }

  function cores(g, k, P, runs) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    runs.forEach(function (r) { path(g, P, r[0], r[1], false); g.strokeStyle = rgba(mix(LOW, HIGH, r[2]), 1); g.lineWidth = (LOOK.coreW0 + LOOK.coreW1 * r[2]) * k; g.stroke(); });
  }

  /**
   * Paint a plan. ctx is a canvas of plan.w × plan.h output pixels (times opts.ratio, which the caller has set as its
   * transform). It must start see-through where the drawing goes: an over-pass is laid by clearing what lies under it.
   * opts.canvas(w, h): makes a scratch canvas (default: document.createElement('canvas')).
   * opts.car: { s (output-pixel arc length) | f (0..1 of the line), kmh, trail: [{ f, age (0 new .. 1 old), kmh }] }
   */
  function paint(g, plan, opts) {
    opts = opts || {};
    var k = plan.k, R = opts.ratio || 1;
    var mk = opts.canvas || function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    g.save();
    // every line's casing in one path (so where lines meet, the see-through casing is not laid twice), then each line's
    // core in depth runs. An A-to-B road ends square; a lap and a network's branches (which meet at junctions) end round.
    g.beginPath();
    plan.lines.forEach(function (l) { var P = l.samples; g.moveTo(P[0].x, P[0].y); for (var i = 1; i < P.length; i++) g.lineTo(P[i].x, P[i].y); if (l.closed) g.closePath(); });
    casing(g, k, plan.network || plan.closed ? 'round' : 'butt');
    plan.lines.forEach(function (l) { cores(g, k, l.samples, l.runs); });
    // each over-pass: clear its casing's shape, lay it again there, then its core a little past both ends
    plan.over.forEach(function (sp) {
      var line = plan.lines[sp.li], P = stretch(line, sp.s0, sp.s1), ext = LOOK.glowW * k / 2 + k, E = stretch(line, sp.s0 - ext, sp.s1 + ext);
      if (P.length < 2) return;
      var m = LOOK.glowW * k, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      E.forEach(function (p) { if (p.x < x0) x0 = p.x; if (p.y < y0) y0 = p.y; if (p.x > x1) x1 = p.x; if (p.y > y1) y1 = p.y; });
      x0 = Math.floor(x0 - m); y0 = Math.floor(y0 - m); x1 = Math.ceil(x1 + m); y1 = Math.ceil(y1 + m);
      var cw = Math.max(1, Math.round((x1 - x0) * R)), ch = Math.max(1, Math.round((y1 - y0) * R));
      var M = mk(cw, ch), mg = M.getContext('2d');
      mg.setTransform(R, 0, 0, R, -x0 * R, -y0 * R); path(mg, P, 0, P.length - 1, false);
      mg.lineJoin = 'round'; mg.lineCap = 'round'; mg.strokeStyle = '#fff'; mg.lineWidth = LOOK.glowW * k; mg.stroke();
      var L = mk(cw, ch), lg = L.getContext('2d');
      // the over-pass is laid past the mask's ends (the road carries on there, so no cap of its own may show inside them)
      lg.setTransform(R, 0, 0, R, -x0 * R, -y0 * R); path(lg, E, 0, E.length - 1, false); casing(lg, k, 'round');
      cores(lg, k, E, coreRuns(E, 0, E.length - 1));
      lg.setTransform(1, 0, 0, 1, 0, 0); lg.globalCompositeOperation = 'destination-in'; lg.drawImage(M, 0, 0);
      // what was there × (1 − mask) + the over-pass × mask: added, not laid over, so the mask's soft edge blends exactly
      // (laid over, the edge let the backdrop through as a pale outline round each over-pass)
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'destination-out'; g.drawImage(M, x0 * R, y0 * R);
      g.globalCompositeOperation = 'lighter'; g.drawImage(L, x0 * R, y0 * R);
      g.restore();
    });
    if (!plan.network) start(g, plan);                                  // a network's branches have no start
    if (opts.car) car(g, plan, opts.car, mk, R);
    g.restore();
  }

  // where the lap starts (and, on an A-to-B road, where it ends)
  function start(g, plan) {
    var S = plan.samples, k = plan.k, a0 = S[0], a1 = S[Math.min(S.length - 1, 1)];
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.lineCap = 'butt';
    if (!plan.closed) {
      g.lineWidth = 1.5 * k; g.beginPath(); g.arc(a0.x, a0.y, 5 * k, 0, Math.PI * 2); g.stroke();
      var en = S[S.length - 1]; g.fillRect(en.x - 4 * k, en.y - 4 * k, 8 * k, 8 * k);
    } else {
      var far = stretch(plan, 0, 6 * k), b = far[far.length - 1], nx = -(b.y - a0.y), ny = b.x - a0.x, nl = Math.hypot(nx, ny) || 1;
      g.lineWidth = 2 * k; g.beginPath(); g.moveTo(a0.x - nx / nl * 7 * k, a0.y - ny / nl * 7 * k); g.lineTo(a0.x + nx / nl * 7 * k, a0.y + ny / nl * 7 * k); g.stroke();
    }
  }

  function speedColour(kmh, vmax) { var f = kmh / vmax; return f < 0.5 ? mix(CY, WH, f * 2) : mix(WH, MG, (f - 0.5) * 2); }

  function arcAt(plan, c) { var S = plan.samples, T = S[S.length - 1].s; return c.s !== undefined ? c.s : Math.max(0, Math.min(1, c.f)) * T; }

  // the lit stretch ahead, the trail behind, the car
  function car(g, plan, c, mk, R) {
    var S = plan.samples, k = plan.k, s0 = arcAt(plan, c), kmh = c.kmh || 0, vmax = Math.max(150, c.vmax || 0, kmh);
    // ahead: as far as four seconds at this speed (120 to 1500 m), as one stroke fading along its length
    var lapM = S[S.length - 1].m, lapS = S[S.length - 1].s, sm = plan.closed ? ((s0 % lapS) + lapS) % lapS : Math.max(0, Math.min(lapS, s0));
    var p0 = pt(S, sm, idx(S, sm)), reach = Math.max(120, Math.min(1500, kmh / 3.6 * 4)), ahead = [p0], m0 = p0.m;
    var A = stretch(plan, s0, s0 + reach * plan.scale * 3), last = 0;
    for (var i = 1; i < A.length; i++) { var dm = A[i].m - m0; if (dm < 0) dm += lapM; if (dm > reach) break; ahead.push(A[i]); last = i; }
    if (ahead.length > 1) {
      var e = ahead[ahead.length - 1], fade = function (col, a0) {
        var gd = g.createLinearGradient(p0.x, p0.y, e.x, e.y);
        gd.addColorStop(0, rgba(col, a0)); gd.addColorStop(0.55, rgba(col, a0 * 0.6)); gd.addColorStop(1, rgba(col, 0));
        return gd;
      };
      path(g, ahead, 0, ahead.length - 1, false); g.lineJoin = 'round'; g.lineCap = 'butt';
      g.strokeStyle = fade([0, 0, 0], LOOK.litUnderA); g.lineWidth = LOOK.litUnderW * k; g.stroke();
      g.shadowColor = 'rgba(170,240,255,0.85)'; g.shadowBlur = LOOK.litBlur * k * R;
      g.strokeStyle = fade(WH, 1); g.lineWidth = LOOK.litW * k; g.stroke();
      g.shadowBlur = 0; g.shadowColor = 'transparent';
    }
    // behind: light added to what is there, coloured by speed; laid on a dark scratch canvas in opaque runs (so no joint
    // shows), its brightness then turned into alpha (so the black adds nothing, not even opacity: on a see-through layer a
    // black scratch added with 'lighter' made the whole layer opaque black, D687), then added in one go
    var T = c.trail || [];
    if (T.length > 1) {
      var W = Math.round(plan.w * R), H = Math.round(plan.h * R), L = mk(W, H), lg = L.getContext('2d', { willReadFrequently: true });
      var bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      lg.fillStyle = '#000'; lg.fillRect(0, 0, W, H); lg.setTransform(R, 0, 0, R, 0, 0); lg.lineJoin = 'round'; lg.lineCap = 'round';
      var B = 32, runs = [], cur = null;
      for (i = 1; i < T.length; i++) {
        var fr = 1 - (T[i].age + T[i - 1].age) / 2, b = Math.max(0, Math.min(B - 1, Math.floor(fr * B)));
        if (!cur || cur.b !== b) { cur = { b: b, pts: [T[i - 1]], kmh: 0, n: 0 }; runs.push(cur); }
        cur.pts.push(T[i]); cur.kmh += T[i].kmh; cur.n++;
      }
      runs.forEach(function (r) {
        var f = (r.b + 0.5) / B; if (f <= 0) return;
        var col = speedColour(r.kmh / r.n, vmax), a = f * f, P = r.pts.map(function (q) { return pt(S, q.f * lapS, idx(S, q.f * lapS)); });
        P.forEach(function (q) { bx0 = Math.min(bx0, q.x); by0 = Math.min(by0, q.y); bx1 = Math.max(bx1, q.x); by1 = Math.max(by1, q.y); });
        path(lg, P, 0, P.length - 1, false);
        if (f > 0.65) { lg.shadowColor = rgba(col.map(function (v) { return v * 0.9; }), 1); lg.shadowBlur = LOOK.trailBlur * k * R; } else lg.shadowBlur = 0;
        lg.strokeStyle = rgba(col.map(function (v) { return v * a; }), 1); lg.lineWidth = (LOOK.trailW0 + LOOK.trailW1 * f) * k; lg.stroke();
      });
      var pad = (LOOK.trailW0 + LOOK.trailW1 + 2 * LOOK.trailBlur) * k + 2;
      var x0 = Math.max(0, Math.floor((bx0 - pad) * R)), y0 = Math.max(0, Math.floor((by0 - pad) * R));
      var x1 = Math.min(W, Math.ceil((bx1 + pad) * R)), y1 = Math.min(H, Math.ceil((by1 + pad) * R));
      if (x1 > x0 && y1 > y0) {
        var id = lg.getImageData(x0, y0, x1 - x0, y1 - y0), d = id.data;
        for (var j = 0; j < d.length; j += 4) {
          var a8 = Math.max(d[j], d[j + 1], d[j + 2]);
          if (a8) { d[j] = Math.round(d[j] * 255 / a8); d[j + 1] = Math.round(d[j + 1] * 255 / a8); d[j + 2] = Math.round(d[j + 2] * 255 / a8); }
          d[j + 3] = a8;
        }
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter';
        lg.putImageData(id, x0, y0); g.drawImage(L, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0); g.restore();
      }
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    g.shadowColor = 'rgba(255,255,255,0.95)'; g.shadowBlur = LOOK.carBlur * k * R; g.fillStyle = '#fff';
    g.beginPath(); g.arc(p0.x, p0.y, LOOK.carR * k, 0, Math.PI * 2); g.fill();
    g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1 * k;
    g.beginPath(); g.arc(p0.x, p0.y, LOOK.ringR * k, 0, Math.PI * 2); g.stroke();
    g.restore();
  }

  /**
   * The car alone (its lit stretch ahead, its trail, the dot and its ring), for a caller that caches the road once and draws
   * only the car each frame. Same options as paint's opts.car, opts.ratio and opts.canvas.
   */
  function paintCar(g, plan, c, opts) {
    opts = opts || {};
    var mk = opts.canvas || function (w, h) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
    g.save(); car(g, plan, c, mk, opts.ratio || 1); g.restore();
  }

  return { layout: layout, paint: paint, paintCar: paintCar, stretch: stretch, LOOK: LOOK, widthFactor: widthFactor };
});
