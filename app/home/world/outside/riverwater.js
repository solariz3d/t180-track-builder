// app/home/world/outside/riverwater.js: THE RIVER'S WATER, from the dam's sill to where it goes under the south-east wall (rivergate.js). Its line, level and width are the network's RIVER;
// where it meets its banks is asked of the land itself, row by row, so the edge is as uneven as the ground is and a bridge's footing narrows it.
//
//   layRiver(land, river)      { rows, nc, pos, water, edges }: the strip as numbers, no GPU, nc points a row; water: metres across, tau, depth, speed; edges: broken, metres in from the edge. rows [{ s, x, z, tx, tz, level, left, right, speed, broken, tau }]
//   drawRiver({ laid, mat })   a group of meshes, each a few hundred metres, so what is out of the frame is not drawn
//   inRiver(rows)              (x, z) -> is there water over the ground there
//   riverLook({ mirror, fog, lit, shadeOf, night })   the material's colour: { colour, alpha }, for a see-through material
//
// HOW IT SEEMS TO MOVE. After the hub it falls half a metre in a kilometre, so nothing shows by its slope. Every point carries tau, the seconds water takes to get
// there from the dam, and every pattern on it is a function of tau minus the clock: it runs at the water's own pace everywhere, drawn out where the river is quick
// and close where it is slow, and is never sheared, however long it runs.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { RIVER, runs } from './network.js';
import { noise } from '../hub/noise.js';

const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const STEP = 5, WET = 3.6, PIECE = 90;   // m between rows; m of damp sand past the water's edge; rows in a mesh
const ACROSS = [0.94, 0.78, 0.5];               // the points between the middle and the edge, as shares of the way
const FILM = 0.03;                              // m the damp sand's sheet lies over the ground

export function layRiver(land, river = RIVER) {
  const line = river.p.map((q) => [q[0], q[2]]), run = runs(line), all = run[run.length - 1], n = Math.round(all / STEP), rows = [], ground = land.floorAt || land.at; let i = 0;   // ground: in a mouth in the rock its floor
  for (let k = 0; k <= n; k++) { const s = all * k / n; while (i < line.length - 2 && run[i + 1] < s) i++; const t = (s - run[i]) / (run[i + 1] - run[i]), v = (a) => mix(a[i], a[i + 1], t);
    rows.push({ s, x: mix(line[i][0], line[i + 1][0], t), z: mix(line[i][1], line[i + 1][1], t), level: mix(river.p[i][1], river.p[i + 1][1], t), half: v(river.half), bed: v(river.bed) }); }
  // the way it runs, eased over a few rows, so the strip does not fold at the line's own corners
  rows.forEach((r, k) => { const a = rows[Math.max(0, k - 2)], b = rows[Math.min(n, k + 2)], l = Math.hypot(b.x - a.x, b.z - a.z); r.tx = (b.x - a.x) / l; r.tz = (b.z - a.z) / l; });
  // its pace, from its fall and its depth (Manning's rule), and where it breaks: on a steep bed, and on the plain where it draws in out of a wide reach
  let tau = 0; rows.forEach((r, k) => { const a = rows[Math.max(0, k - 5)], b = rows[Math.min(n, k + 5)], fall = Math.max(1e-4, (a.level - b.level) / (b.s - a.s)), draw = (a.half - b.half) / (b.s - a.s);
    r.broken = Math.min(1, ss(0.006, 0.024, fall) + 0.55 * ss(0.05, 0.16, draw)); r.speed = Math.min(4, Math.max(0.45, Math.pow(r.bed, 2 / 3) * Math.sqrt(fall) / 0.032 * (1 + 0.5 * ss(12, 7, r.half))));
    if (k) tau += (r.s - rows[k - 1].s) / ((r.speed + rows[k - 1].speed) / 2); r.tau = tau; });
  // the edge on each side: out from the middle to the first ground that stands over the water, to within a hand's breadth
  const edge = (r, side) => { const dry = (v) => ground(r.x - r.tz * v * side, r.z + r.tx * v * side) >= r.level, far = r.half * 1.6 + 8; let a = 0, b = r.half * 0.4; while (b < far && !dry(b)) { a = b; b += 1.5; } if (b >= far) return far; for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (dry(m)) b = m; else a = m; } return b; };
  const nc = 2 * (ACROSS.length + 4) + 1, pos = new Float32Array(rows.length * nc * 3), water = new Float32Array(rows.length * nc * 4), edges = new Float32Array(rows.length * nc * 2);
  for (const r of rows) { r.left = edge(r, -1); r.right = edge(r, 1); }
  // and between two rows as well: a tongue of land that reaches out there would stand through the water, so both rows' water is drawn only as far as it reaches; left and right stay where the bank is. (Where they draw in too far the damp sheet lies on the water's own height, and its colour goes by the depth: nothing shows. No further than the damp sheet still covers, though: rock that stands far out stands in the water)
  const BETWEEN = [0.2, 0.4, 0.6, 0.8], IN_BY = WET / 2, drawn = new Map(rows.map((r) => [r, { left: r.left, right: r.right }])); for (let k = 0; k < n; k++) { const a = rows[k], b = rows[k + 1]; for (const [name, side] of [['left', -1], ['right', 1]]) { let over = 0; for (const t of BETWEEN) { const far = edge({ x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), tx: mix(a.tx, b.tx, t), tz: mix(a.tz, b.tz, t), level: mix(a.level, b.level, t), half: mix(a.half, b.half, t) }, side); over = Math.max(over, mix(drawn.get(a)[name], drawn.get(b)[name], t) - far); }
    if (over > 0) for (const r of [a, b]) drawn.get(r)[name] = Math.max(drawn.get(r)[name] - over, r[name] - IN_BY); } }
  rows.forEach((r, k) => { const { left, right } = drawn.get(r), cols = [];
    for (const [side, e] of [[-1, left], [1, right]]) { const c = [e + WET, e + WET * 0.55, e + WET * 0.2, e, ...ACROSS.map((q) => q * e)].map((v) => v * side); cols.push(...(side < 0 ? [...c, 0] : c.reverse())); }
    cols.forEach((v, q) => { const o = k * nc + q, x = r.x - r.tz * v, z = r.z + r.tx * v, y = ground(x, z), wet = v >= -left && v <= right; pos.set([x, wet ? r.level : Math.max(r.level, y) + FILM, z], o * 3); water.set([v, r.tau, r.level - y, r.speed], o * 4); edges.set([r.broken, Math.min(v + left, right - v)], o * 2); }); });
  // the damp sheet lies over the ground between its own points too, along its lines and inside its triangles (drawRiver): where the ground stands higher, the points round it go up by as much. Three times, for a point that went up leaves less for the next
  const dampAt = (q) => q < 4 || q >= nc - 4, IN = [[0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.75, 0.25, 0], [0.25, 0.75, 0], [0, 0.75, 0.25], [0, 0.25, 0.75], [0.75, 0, 0.25], [0.25, 0, 0.75], [0.34, 0.33, 0.33], [0.6, 0.2, 0.2], [0.2, 0.6, 0.2], [0.2, 0.2, 0.6]];
  for (let turn = 0; turn < 3; turn++) { const up = new Float32Array(rows.length * nc);
    for (let k = 0; k + 1 < rows.length; k++) for (let q = 0; q + 1 < nc; q++) { if (!dampAt(q) && !dampAt(q + 1)) continue; const o = k * nc + q;
      for (const t of [[o, o + 1, o + nc], [o + 1, o + nc + 1, o + nc]]) for (const w of IN) { const at = (n) => w[0] * pos[t[0] * 3 + n] + w[1] * pos[t[1] * 3 + n] + w[2] * pos[t[2] * 3 + n], over = ground(at(0), at(2)) + FILM * 0.7 - at(1); if (over > 0) t.forEach((p, n) => { if (w[n] && dampAt(p % nc)) up[p] = Math.max(up[p], Math.min(1, over)); }); } }
    for (let o = 0; o < up.length; o++) pos[o * 3 + 1] += o % nc === 3 || o % nc === nc - 4 ? Math.min(0.3, up[o]) : up[o]; }   // the water's own edge a little only
  return { rows, nc, pos, water, edges };
}

export function drawRiver({ laid, mat }) {
  const { rows, nc, pos, water, edges } = laid, group = new THREE.Group(); group.name = 'desert-river';
  for (let a = 0; a + 1 < rows.length; a += PIECE) { const b = Math.min(rows.length - 1, a + PIECE), g = new THREE.BufferGeometry(), ix = [], put = (n, A, k) => g.setAttribute(n, new THREE.BufferAttribute(A.slice(a * nc * k, (b + 1) * nc * k), k));
    for (let i = 0; i < b - a; i++) for (let q = 0; q + 1 < nc; q++) { const o = i * nc + q; ix.push(o, o + 1, o + nc, o + 1, o + nc + 1, o + nc); }
    put('position', pos, 3); put('aWater', water, 4); put('aEdge', edges, 2); g.setIndex(ix); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = `desert-river-${a / PIECE}`; m.renderOrder = 0.5; group.add(m); }
  return group;
}

/** Is there water over the ground at (x, z)? For whatever grows or lies about, which keeps out of it. rows: layRiver's */
export function inRiver(rows) {
  const CELL = 40, cells = new Map(); for (const r of rows) { const k = `${Math.round(r.x / CELL)},${Math.round(r.z / CELL)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); }
  return (x, z) => { const i = Math.round(x / CELL), j = Math.round(z / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const r of cells.get(`${i + a},${j + b}`) || []) { const u = x - r.x, w = z - r.z, v = w * r.tx - u * r.tz; if (Math.abs(u * r.tx + w * r.tz) <= STEP && v > -r.left && v < r.right) return true; } return false; };
}

/** `mirror(P, v, N, sh, colour)` is the hub's own water (desert.js): { face, mirror, deep }. The river adds the current, the shallows, the broken water and the damp edge */
export function riverLook({ mirror, fog, lit, shadeOf, night }) {
  const { vec3, float, attribute, positionWorld, cameraPosition, length, normalize, smoothstep, max, abs, time } = TSL, mixN = TSL.mix;
  const P = positionWorld, V = P.sub(cameraPosition), d = length(V), v = V.div(d), W = attribute('aWater', 'vec4'), E = attribute('aEdge', 'vec2'), shore = E.y, sh = shadeOf(P), near = smoothstep(260, 40, d), close = smoothstep(70, 12, d);
  const t = W.y.sub(time), quick = smoothstep(0.6, 3.2, W.w), n = (across, along, slow, k) => noise(vec3(W.x.mul(across), t.mul(along), time.mul(slow).add(k))).toVar();
  // where the bed breaks it the white stands still, in patches some 7 m across and 20 long, and the water runs through them; between them dark tongues. So this one noise knows no clock
  const stands = noise(vec3(W.x.mul(0.15), W.y.mul(0.21), 41)).add(noise(vec3(W.x.mul(0.37), W.y.mul(0.5), 57)).mul(0.45)).toVar(), rough = E.x.mul(smoothstep(-0.10, 0.42, stands).mul(0.9).add(0.1)).toVar();
  // seams: long lanes of faster and slower water; swirls: what the bed throws up; ripples and glitter: close to the eye only
  const seam = n(0.34, 0.075, 0, 3), swirl = noise(vec3(W.x.mul(0.42).add(seam.mul(0.9)), t.mul(0.42), time.mul(0.09))).toVar(), swirl2 = n(0.42, 0.42, 0.09, 29), wave = n(1.6, 1.45, 0.35, 5), ripple = n(4.3, 4.1, 0.6, 11).mul(near).toVar(), glitter = n(11, 10, 0.9, 17).mul(close).toVar();
  const deep = W.z.add(seam.mul(0.10)).add(wave.mul(0.05)).add(ripple.mul(0.03)).toVar();   // m of water here, its edge made uneven
  const tilt = float(0.042).add(quick.mul(0.035)).add(rough.mul(0.10)).div(float(1).add(d.mul(0.0028))), fine = ripple.mul(0.8).add(glitter.mul(0.5)), N = normalize(vec3(swirl.add(wave.mul(0.7)).add(fine).mul(tilt), 1, swirl2.sub(wave.mul(0.6)).add(fine.mul(0.8)).mul(tilt)));
  // brown over sand in the shallows, dark where it is deep and slow. Silt goes by in clouds: seen from above, where no sky is mirrored, it is what shows the current
  const silt = smoothstep(-0.12, 0.5, swirl.add(seam.mul(0.5)).add(wave.mul(0.45)).add(ripple.mul(0.25))), colour = mixN(mixN(vec3(0.105, 0.080, 0.046), vec3(0.018, 0.038, 0.031), smoothstep(0.15, 1.3, deep)), vec3(0.092, 0.074, 0.044), silt.mul(0.62)), M = mirror(P, v, N, sh, colour);
  // white where the bed breaks it (by night, when the only light is a deep blue sky, much less of it, or it stands out as if it shone): threads, where two noises pass through nought, torn finer the nearer one is. From far off only how much of it there is
  const thread = (q, k) => float(1).sub(abs(q).mul(k)).max(0), lace = thread(swirl.add(wave.mul(0.35)), 3.2).mul(0.55).add(thread(wave.add(ripple.mul(0.5)), 3.4).mul(0.42)).add(ripple.mul(0.42)).add(glitter.mul(0.35)).add(seam.mul(0.25)), need = mixN(float(1.05), float(0.52), rough);
  const white = mixN(rough.mul(0.42), smoothstep(need, need.add(0.34), lace), smoothstep(700, 160, d)).mul(smoothstep(0.04, 0.3, rough)).mul(smoothstep(0.0, 0.2, deep)), fleck = smoothstep(0.86, 1.12, lace).mul(smoothstep(-0.1, 0.3, seam)).mul(0.42).mul(smoothstep(500, 120, d)), scum = smoothstep(1.1, 0.5, shore).mul(smoothstep(0.62, 1.0, lace)).mul(0.28).mul(near), foam = max(white, max(scum, fleck)).clamp(0, 1);
  const wet = smoothstep(-0.02, 0.04, deep), body = smoothstep(0.0, 0.8, deep).mul(0.40).add(0.57), top = mixN(mixN(M.deep, M.mirror, M.face), lit(mixN(vec3(0.56, 0.60, 0.59), vec3(0.20, 0.165, 0.13), smoothstep(0.35, 0.9, night)).mul(ripple.mul(0.5).add(wave.mul(0.3)).add(1)), normalize(vec3(wave.mul(0.5), 1, swirl2.mul(0.5))), P, sh), foam);
  // past the edge the sand is dark with water and dries outward, in lobes
  const damp = lit(vec3(0.10, 0.052, 0.030), vec3(0, 1, 0), P, sh), dries = smoothstep(-2.9, -0.2, shore.add(seam.mul(0.9)).add(noise(vec3(P.x.mul(0.7), P.z.mul(0.7), 2)).mul(1.1))).mul(smoothstep(float(WET).negate(), float(WET).negate().add(0.7), shore)).mul(0.60);
  return { colour: fog(mixN(damp, top, wet), P), alpha: mixN(dries, max(body, max(M.face, foam)).clamp(0, 1), wet) };
}
