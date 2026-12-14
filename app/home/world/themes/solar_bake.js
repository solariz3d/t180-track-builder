// app/home/world/themes/solar_bake.js (L365 O, plan part 6): THE CAR PARK'S SUN BAKES, out of solar_carpark.js so they can run again for a moving sun.
// The same maps as before (L362 C), made for any sun: the shadow map (r: past the columns, fins, ramp and trees; b: the sunlit floor, blurred, for the
// bounce; a: what stands low, the planters), the floor's AO (g, which no sun changes, so it is made once), the planting map (what the leaves at the two
// sunward edges leave of the opening) and each bay's share of sun (bayV). At the open they are made on the page, as before; every REBAKE after it in a
// worker (this same file, loaded as one), because on the page one bake held the frame for 246-263 ms (O's L365 read, 3 headless opens) and the packet's
// budget is 25 ms.
// THE SUN FROM ANY SIDE: the shaders' test (solar_carpark.js sunVis) finds where a ray back to the sun crosses the open edge, worked for a sun travelling
// toward +x and +z. A sun from another side is the same test in the room mirrored (x by sx, z by sz, the signs of its travel), so the planting map is
// made, and read, in that mirrored frame; the shadow and low maps are swept in the room's own frame.
//   F (the room, once): { HALF, S2, VIS_N, PL_W, PL_H, BN, BR (the bounce grid's cells and blur, in cells), COL_W, FIN_W, FIN_D, PAR_H, EDGE_B, CEIL, helix, HR, WELL (the planted well's radius, open under the ramp), cols: [[x, z]], fins: [[x, z, alongX]],
//                         trees: [[x, z]], tTrees: [[x, z]], planters: [[x, z, ax, az, rot]], leaves: Float32Array of x y z width length, bays: [[x, z]] }
//   sunOf(travel)       -> { hx, hz, tanE, sx, sz } (travel: the sun's light direction, y < 0)
//   bakeAO(F)           -> Uint8ClampedArray (the AO canvas, blurred)
//   bakeSun(F, s, aod)  -> { visU8, plU8, bayV }        bakeDark(F, aod) -> the same with no sun (night: no sun bake, only the AO)
// As a worker: { id, kind: 'init', F } then { id, kind: 'sun', travel } -> { id, ok, visU8, plU8, bayV } (transferred); a failure answers { id, ok: false,
// message } and the worker goes on.
(function () {
'use strict';
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const blurOf = (cv, px) => { const o = new OffscreenCanvas(cv.width, cv.height), g = o.getContext('2d'); g.filter = `blur(${px}px)`; g.drawImage(cv, 0, 0); return o; };   // one blur over a whole map, so shapes drawn apart leave no seams
const TAN_MIN = Math.tan(1 * Math.PI / 180);   // a sun under 1 deg is taken at 1 deg (a low sun's sweep is long enough already)

function sunOf(t) {
  const hl = Math.hypot(t.x, t.z) || 1e-6, hx = t.x / hl, hz = t.z / hl;
  return { hx, hz, tanE: Math.max(TAN_MIN, -t.y / hl), sx: hx < 0 ? -1 : 1, sz: hz < 0 ? -1 : 1 };
}
const pxOf = (F) => (x) => (x + F.HALF) / F.S2 * F.VIS_N;
const rect = (x, z, ax, az, rot = 0) => [[-ax, -az], [ax, -az], [ax, az], [-ax, az]].map(([u, v]) => [x + u * Math.cos(rot) + v * Math.sin(rot), z - u * Math.sin(rot) + v * Math.cos(rot)]);   // turned as rotateY(rot) (C's L365 ring planters)
const circ = (x, z, rad) => Array.from({ length: 24 }, (_, i) => [x + rad * Math.cos(i * Math.PI / 12), z + rad * Math.sin(i * Math.PI / 12)]);
const canvas = (w, h) => { const cv = new OffscreenCanvas(w, h), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#000'; return [cv, g]; };

function bakeAO(F) {
  const { VIS_N, HALF, S2, COL_W } = F, px = pxOf(F), [aoCv, ag] = canvas(VIS_N, VIS_N);
  const aoPoly = (q) => { ag.beginPath(); ag.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) ag.lineTo(px(p[0]), px(p[1])); ag.closePath(); ag.fill(); };
  for (const [x, z] of F.cols) aoPoly(rect(x, z, COL_W / 2 + 0.2, COL_W / 2 + 0.2));
  for (const [x, z] of F.trees) aoPoly(rect(x, z, 1.5, 1.5));
  for (const [x, z, ax, az, rot] of F.planters) aoPoly(rect(x, z, ax + 0.3, az + 0.3, rot));
  ag.lineWidth = VIS_N / S2 * 0.5; ag.strokeStyle = '#000'; ag.strokeRect(px(-HALF + 1.6), px(-HALF + 1.6), px(HALF - 1.6) - px(-HALF + 1.6), px(HALF - 1.6) - px(-HALF + 1.6));
  if (F.helix) { ag.beginPath(); ag.arc(px(0), px(0), F.HR / S2 * VIS_N + 1, 0, 2 * Math.PI); if (F.WELL > 0) ag.arc(px(0), px(0), (F.WELL + 0.4) / S2 * VIS_N, 0, 2 * Math.PI, true);   // under the ramp, not its well
    ag.globalAlpha = 0.6; ag.fill(); ag.globalAlpha = 1; }
  return blurOf(aoCv, 5).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data;
}

function bakeSun(F, s, aod) {
  const { VIS_N, PL_W, PL_H, HALF, S2, CEIL, PAR_H, EDGE_B, COL_W, FIN_W, FIN_D } = F, { hx, hz, tanE, sx, sz } = s, px = pxOf(F);
  // the shadow map: a footprint and its shadow swept down the sun across the floor
  const [visCv, vg] = canvas(VIS_N, VIS_N), Lsw = 3 * S2;
  const sweep = (pts) => {
    const poly = (q) => { vg.beginPath(); vg.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) vg.lineTo(px(p[0]), px(p[1])); vg.closePath(); vg.fill(); };
    poly(pts);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; poly([a, b, [b[0] + hx * Lsw, b[1] + hz * Lsw], [a[0] + hx * Lsw, a[1] + hz * Lsw]]); }
  };
  for (const [x, z] of F.cols) sweep(rect(x, z, COL_W / 2, COL_W / 2));
  for (const [x, z, alongX] of F.fins) sweep(alongX ? rect(x, z, FIN_W / 2, FIN_D / 2) : rect(x, z, FIN_D / 2, FIN_W / 2));
  if (F.helix) sweep(circ(0, 0, F.HR * 0.8));
  for (const [x, z] of F.trees) sweep(circ(x, z, 0.12));
  for (const [x, z] of F.tTrees) sweep(circ(x, z, 0.1));
  // what stands low (the planters) shades only near the floor
  const [lowCv, lg] = canvas(VIS_N, VIS_N);
  const sweepLow = (pts, h) => { const Ls = h / tanE, poly = (q) => { lg.beginPath(); lg.moveTo(px(q[0][0]), px(q[0][1])); for (const p of q.slice(1)) lg.lineTo(px(p[0]), px(p[1])); lg.closePath(); lg.fill(); };
    poly(pts); for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; poly([a, b, [b[0] + hx * Ls, b[1] + hz * Ls], [a[0] + hx * Ls, a[1] + hz * Ls]]); } };
  for (const [x, z, ax, az, rot] of F.planters) sweepLow(rect(x, z, ax, az, rot), 1.3);
  // the planting map, in the mirrored frame (the sun toward +x and +z): by place along the edge, and the height where the ray crosses it
  const ahx = Math.abs(hx) || 1e-6, ahz = Math.abs(hz) || 1e-6;
  const [plCv, pg] = canvas(PL_W, 2 * PL_H); pg.globalAlpha = 0.45;
  const entry = (x, y, z) => { const mx = x * sx, mz = z * sz, d1 = (mx + HALF) / ahx, d2 = (mz + HALF) / ahz, onX = d1 < d2, d = Math.min(d1, d2); return { onX, d, s: onX ? mz - d * ahz : mx - d * ahx, yE: y + d * tanE }; };
  const lv = F.leaves;
  for (let k = 0; k < lv.length; k += 5) { const e = entry(lv[k], lv[k + 1], lv[k + 2]); if (Math.abs(e.d) > 3) continue;
    pg.beginPath(); pg.ellipse((e.s + HALF) / S2 * PL_W, (e.onX ? 0 : PL_H) + e.yE / CEIL * PL_H, Math.max(0.6, lv[k + 3] * 0.5 / S2 * PL_W), Math.max(0.6, lv[k + 4] * 0.4 / CEIL * PL_H), 0, 0, 2 * Math.PI); pg.fill(); }
  const vis = blurOf(visCv, 0.8).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data;
  const pl = blurOf(plCv, 0.7).getContext('2d').getImageData(0, 0, PL_W, 2 * PL_H).data;
  const low = blurOf(lowCv, 1.5).getContext('2d').getImageData(0, 0, VIS_N, VIS_N).data;
  const bil = (arr, W_, H_, u, v, ch) => { const x = Math.min(W_ - 1.001, Math.max(0, u * W_ - 0.5)), y = Math.min(H_ - 1.001, Math.max(0, v * H_ - 0.5)), i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const at = (a, b) => arr[((b * W_) + a) * 4 + ch] / 255; return (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy; };
  const cpuVis = (x, y, z) => {   // the shader's sunVis, on the CPU
    const e = entry(x, y, z), d = Math.max(0, e.d), yE = y + d * tanE, win = sm(PAR_H, PAR_H + 0.2, yE) * (1 - sm(EDGE_B - 0.12, EDGE_B, yE));
    if (win <= 0 || Math.max(Math.abs(x), Math.abs(z)) > HALF) return 0;
    const pv = bil(pl, PL_W, 2 * PL_H, (e.s + HALF) / S2, (Math.min(0.999, Math.max(0, yE / CEIL)) * PL_H + (e.onX ? 0 : PL_H)) / (2 * PL_H), 0);
    const lo = bil(low, VIS_N, VIS_N, (x + HALF) / S2, (z + HALF) / S2, 0);
    return bil(vis, VIS_N, VIS_N, (x + HALF) / S2, (z + HALF) / S2, 0) * win * pv * (lo + (1 - lo) * sm(0.25, 1.0, y));
  };
  const { BN, BR } = F; if (!(BN > 1 && BR >= 1)) throw new Error(`solar_bake: the bounce grid is unsized (BN ${BN}, BR ${BR})`);
  const bArr = new Float32Array(BN * BN);   // the sunlit floor, box-blurred twice over about 4.3 m (BR cells)
  for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) bArr[j * BN + i] = cpuVis(-HALF + (i + 0.5) * S2 / BN, 0.02, -HALF + (j + 0.5) * S2 / BN);
  for (let pass = 0; pass < 2; pass++) for (const horiz of [true, false]) { const src = bArr.slice(), R = BR;
    for (let j = 0; j < BN; j++) for (let i = 0; i < BN; i++) { let t = 0, n = 0; for (let k = -R; k <= R; k++) { const a = horiz ? i + k : i, b = horiz ? j : j + k; if (a < 0 || b < 0 || a >= BN || b >= BN) continue; t += src[b * BN + a]; n++; } bArr[j * BN + i] = t / n; } }
  const visU8 = new Uint8Array(VIS_N * VIS_N * 4);
  for (let j = 0; j < VIS_N; j++) for (let i = 0; i < VIS_N; i++) { const k = (j * VIS_N + i) * 4, u = (i + 0.5) / VIS_N * BN - 0.5, v = (j + 0.5) / VIS_N * BN - 0.5;
    const a = Math.min(BN - 1.001, Math.max(0, u)), b = Math.min(BN - 1.001, Math.max(0, v)), ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
    const bv = (bArr[ib * BN + ia] * (1 - fa) + bArr[ib * BN + ia + 1] * fa) * (1 - fb) + (bArr[(ib + 1) * BN + ia] * (1 - fa) + bArr[(ib + 1) * BN + ia + 1] * fa) * fb;
    visU8[k] = vis[k]; visU8[k + 1] = aod[k]; visU8[k + 2] = Math.round(Math.min(1, bv * 2.5) * 255); visU8[k + 3] = low[k]; }
  const plU8 = new Uint8Array(pl.length); plU8.set(pl); for (let k = 3; k < plU8.length; k += 4) plU8[k] = 255;
  const bayV = F.bays.map(([bx, bz]) => { let t = 0; for (const y of [0.4, 0.8, 1.2]) for (const dx of [-1.5, 0, 1.5]) for (const dz of [-1.5, 0, 1.5]) t += cpuVis(bx + dx, y, bz + dz); return t / 27; });
  return { visU8, plU8, bayV };
}

function bakeDark(F, aod) {   // night: no sun, so no sun bake; only the AO is kept (g), the rest left lit (r, a) and the bounce dark (b)
  const { VIS_N, PL_W, PL_H } = F, visU8 = new Uint8Array(VIS_N * VIS_N * 4);
  for (let k = 0; k < visU8.length; k += 4) { visU8[k] = 255; visU8[k + 1] = aod[k]; visU8[k + 2] = 0; visU8[k + 3] = 255; }
  return { visU8, plU8: new Uint8Array(PL_W * 2 * PL_H * 4).fill(255), bayV: F.bays.map(() => 0) };
}

const api = { sunOf, bakeAO, bakeSun, bakeDark };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {   // loaded as the re-bake worker
  let F = null, aod = null;
  self.onmessage = (e) => {
    const m = e.data;
    try {
      if (m.kind === 'init') { F = m.F; aod = bakeAO(F); self.postMessage({ id: m.id, ok: true }); return; }
      if (m.kind !== 'sun') throw new Error(`solar_bake: no kind '${m.kind}'`);
      if (!F) throw new Error('solar_bake: a sun asked before init');
      const r = bakeSun(F, sunOf(m.travel), aod);
      self.postMessage({ id: m.id, ok: true, ...r }, [r.visU8.buffer, r.plU8.buffer]);
    } catch (err) { self.postMessage({ id: m.id, ok: false, message: (err && err.message) || String(err) }); }
  };
} else if (typeof self !== 'undefined') self.T180SolarBake = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
