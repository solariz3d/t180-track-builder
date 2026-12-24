// app/home/world/areas/circuit_view/stand.js: THE SHAPES of the stand that looks at the Needle: five blocks of seats on a bent terrace, a short tin roof on lattice girders lifted toward
// the view, the terrace wall that holds the floor, rails at every edge, and the steel stairs up from the canyon floor. A small sister of the main stand (../circuit_pits/stand.js): the same
// tin, rust, teal and cream, the same seats. Where everything stands: layout.js.
import * as THREE from '../../../../vendor/three/build/three.webgpu.js';
import { Works } from '../circuit_pits/hands.js';
import * as L from './layout.js';

const PI = Math.PI, { R, ROWS, DEEP, STEP, TOP, BACK, spot, half, tread, roofY } = L, UP = new THREE.Vector3(0, 1, 0);
// many flat faces of four corners as one shape, each seen from the side its corners turn left round
function faces(w, wears, list) { const p = []; for (const q of list) for (const i of [0, 1, 2, 0, 2, 3]) p.push(...q[i]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); w.put(wears, g); }
// a thin bar through the points given, open at its ends
function rod(w, wears, pts, r, seg = 5) { for (let i = 0; i + 1 < pts.length; i++) { const a = new THREE.Vector3(...pts[i]), d = new THREE.Vector3(...pts[i + 1]).sub(a), long = d.length();
  w.put(wears, new THREE.CylinderGeometry(r, r, long + r, seg, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize())).translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2)); } }
// a rail on posts from a to b, both [x, y, z] at the feet
function rail(w, a, b, { gap = 2, wears = 'yellow', high = 1.05 } = {}) { const at = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap));
  for (const y of [high * 0.52, high]) rod(w, wears, [at(0, y), at(1, y)], 0.028); for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n, 0); w.box(wears, 0.05, high, 0.05, x, y, z); } }
// the same along the arc u behind the front row, from angle a0 to a1, at level y
const arcRail = (w, u, a0, a1, y, more) => { const n = Math.max(1, Math.round((a1 - a0) / STEP * 2)), at = (i) => { const [x, z] = spot(a0 + (a1 - a0) * i / n, u); return [x, y, z]; }; for (let i = 0; i < n; i++) rail(w, at(i), at(i + 1), more); };
// where a thing made in a block's own frame stands: 0 is the middle of its front row's feet line, the rows go back along -z
const stood = (a) => { const [x, z] = spot(a, 0); return { x, y: 0, z, yaw: -a }; };

// one block: its concrete steps, its seats, the low rail before its front row
function block(body, stripe) { const w = new Works(), steps = [], seats = { [body]: [], [stripe]: [] }, pitch = (2 * half(0) - L.AISLE) / L.SEATS;
  for (let i = 0; i < ROWS; i++) { const u0 = i * DEEP, u1 = u0 + DEEP, y = tread(i), under = i ? tread(i - 1) : 0, a = half(u0), b = half(u1);
    steps.push([[-a, under, -u0], [a, under, -u0], [a, y, -u0], [-a, y, -u0]], [[-a, y, -u0], [a, y, -u0], [b, y, -u1], [-b, y, -u1]]);
    for (let c = 0; c < L.SEATS; c++) { const x = (c - (L.SEATS - 1) / 2) * pitch, s = x - 0.225, e = x + 0.225, h = y + 0.42, f = -u0 - 0.4, k = -u0 - 0.775;
      seats[i === 5 || i === 6 ? stripe : body].push([[s, h + 0.03, f], [e, h + 0.03, f], [e, h, k], [s, h, k]], [[s, h, k], [e, h, k], [e, h + 0.4, k - 0.05], [s, h + 0.4, k - 0.05]]); } }
  w.sky = 0.8; faces(w, 'slab', steps); w.sky = 0.85; for (const c of Object.keys(seats)) faces(w, c, seats[c]); w.sky = 1;
  const open = half(0) - L.AISLE / 2; rail(w, [-open, tread(0), -0.06], [open, tread(0), -0.06], { wears: 'bone', high: 0.8, gap: 1.7 });
  w.box('teal', 2 * open, 0.5, 0.04, 0, 0.14, 0.02); return w; }
// the steps in an aisle, two to a row, a painted edge on each, and the first three up from the walk. 0 as a block's
function aisle() { const w = new Works(), x = L.AISLE / 2 - 0.05, top = [], edge = [], one = (y0, y, u, d) => { top.push([[-x, y, -u], [x, y, -u], [x, y, -u - d], [-x, y, -u - d]], [[-x, y0, -u], [x, y0, -u], [x, y - 0.05, -u], [-x, y - 0.05, -u]]); edge.push([[-x, y - 0.05, -u], [x, y - 0.05, -u], [x, y + 0.004, -u], [-x, y + 0.004, -u]], [[-x, y + 0.004, -u], [x, y + 0.004, -u], [x, y + 0.004, -u - 0.06], [-x, y + 0.004, -u - 0.06]]); };
  const cheeks = []; for (let i = 0; i < 2; i++) { const u = -0.6 + 0.3 * i, y = 0.3 * (i + 1); one(0.3 * i, y, u, 0.3); for (const s of [-1, 1]) { const q = [[s * x, 0, -u], [s * x, 0, -u - 0.3], [s * x, y, -u - 0.3], [s * x, y, -u]]; cheeks.push(s > 0 ? q : q.reverse()); } }
  for (let i = 0; i + 1 < ROWS; i++) { const y = tread(i), h = (tread(i + 1) - y) / 2, u = (i + 1) * DEEP; one(y, y + h, u - 0.36, 0.36); }
  w.sky = 0.8; faces(w, 'concrete', top); faces(w, 'concrete', cheeks); faces(w, 'yellow', edge); return w; }

// one of the roof's trusses, over an aisle: a lattice mast behind the gallery and a girder that reaches forward over the rows, thinner as it goes
function truss() { const w = new Works(), M = BACK + 2.1, S = BACK + 3.5, A = L.ROOF.u0 + 0.2, up = (u) => roofY(u) - 0.2, low = (u) => up(u) - 0.35 - 1.15 * Math.min(1, (u - A) / (M - A)), at = (u, y) => [0, y, -u];
  w.box('concrete', 0.8, 0.3, 2.2, 0, 0, -(M + S) / 2); w.sky = 0.8; w.box('rust', 0.24, up(M), 0.22, 0, 0, -M); w.box('rust', 0.2, up(S), 0.18, 0, 0, -S);
  const n = 6, h = low(M) / n; for (let i = 0; i < n; i++) rod(w, 'rust', [at(i % 2 ? M : S, 0.3 + i * h), at(i % 2 ? S : M, (i + 1) * h)], 0.045, 4);
  w.sky = 0.5; rod(w, 'rust', [at(A, up(A)), at(S, up(S))], 0.075); rod(w, 'rust', [at(A, low(A)), at(M, low(M))], 0.075);
  const m = 7, u = (i) => A + (M - A) * i / m; for (let i = 0; i < m; i++) { rod(w, 'rust', [at(u(i), up(u(i))), at(u(i), low(u(i)))], 0.04, 4); rod(w, 'rust', [at(u(i), low(u(i))), at(u(i + 1), up(u(i + 1)))], 0.04, 4); }
  return w; }
// a block's piece of the roof: tin in three courses, some of it changed since, cream underneath, purlins, ribs, and the painted board along its front edge
function roof(changed) { const w = new Works(), { u0, u1 } = L.ROOF, n = 3, c = (u1 - u0) / n, P = (s, u, y) => [s * half(u), y, -u];
  for (let j = 0; j < n; j++) for (const s of [-1, 1]) { const a = u0 + j * c, b = a + c + (j < n - 1 ? 0.15 : 0), lap = -j * 0.012, m = (u) => [0, roofY(u) + lap, -u], e = (u) => P(s, u, roofY(u) + lap); w.plate((j * 2 + (s > 0 ? 1 : 0)) === changed ? 'rusty' : (j + changed) % 3 === 0 && s > 0 ? 'silver' : 'tin', [m(a), e(a), e(b), m(b)], 0.04); }
  w.sky = 0.42; faces(w, 'canvas', [[P(-1, u1, roofY(u1) - 0.07), P(1, u1, roofY(u1) - 0.07), P(1, u0, roofY(u0) - 0.07), P(-1, u0, roofY(u0) - 0.07)]]);
  for (let j = 0; j <= 4; j++) { const u = u0 + 0.25 + j * (u1 - u0 - 0.5) / 4; w.box('rust', 2 * half(u), 0.14, 0.08, 0, roofY(u) - 0.21, -u); }
  w.sky = 1; for (let i = 0; i < 12; i++) { const s = (i + 0.5) / 6 - 1; rod(w, 'tin', [P(s, u0, roofY(u0) + 0.03), P(s, u1, roofY(u1) + 0.03)], 0.045, 4); }
  const f = 2 * half(u0) + 0.04; w.box('teal', f, 0.62, 0.07, 0, roofY(u0) - 0.6, -u0 + 0.05); w.box('cream', f, 0.12, 0.075, 0, roofY(u0) - 0.72, -u0 + 0.05); w.box('seat1', f, 0.09, 0.08, 0, roofY(u0) - 0.81, -u0 + 0.05); w.box('tin', f, 0.09, 0.18, 0, roofY(u0) - 0.02, -u0 + 0.1);
  return w; }
// a lamp for the rows, hung behind the roof's front board and turned back and down at the seats: its case and the board stand between it and every road. 0 is where it hangs
function lamp() { const w = new Works(); w.box('dark', 0.05, 0.35, 0.05, 0, -0.35, 0); w.at(0, -0.45, 0, { rx: -0.75 }, () => { w.box('dark', 0.6, 0.34, 0.2, 0, -0.17, 0.1); w.box('dark', 0.64, 0.03, 0.3, 0, 0.17, -0.1); w.at(0, 0, -0.012, PI, () => w.box('flood', 0.5, 0.26, 0.02, 0, -0.13, 0)); }); return w; }
// a pole with a flag standing in the wind
function flag(colour) { const w = new Works(), n = 7, one = [], at = (i, y) => [0.07 + i * 0.3, y - 0.007 * i * i, 0.15 * Math.sin(i * 1.15) * Math.min(1, i / 2)]; w.cyl('silver', 0.05, 0.03, 4.6, 0, 0, 0, { seg: 7 }); w.ball('yellow', 0.08, 0, 4.64, 0, 1);
  for (let i = 0; i < n; i++) { const q = [at(i, 3.2), at(i + 1, 3.2), at(i + 1, 4.5), at(i, 4.5)]; one.push(q, q.slice().reverse()); } faces(w, colour, one); return w; }
// a low lamp beside the way up: a post to the knee and a hood, the light under it
function guide() { const w = new Works(); w.box('dark', 0.09, 0.85, 0.09, 0, 0, 0); w.box('dark', 0.3, 0.05, 0.3, 0, 0.85, 0); w.box('bulb', 0.2, 0.04, 0.2, 0, 0.8, 0); return w; }

// what stands once and is bent with the terrace: the floor, the wall under its edge, the gallery with its back, the two ends, the rails
function terrace(w) { const { u0, u1 } = L.FLOOR, E = L.EDGE, n = 12, P = (a, u) => spot(a, u), arc = (u, a0 = -E, a1 = E) => Array.from({ length: n + 1 }, (_, i) => P(a0 + (a1 - a0) * i / n, u));
  w.plan('concrete', [...arc(u0), ...arc(u1).reverse()], 0.25, -0.25);
  const wall = (p, q, top = 0) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ry = -Math.atan2(q[1] - p[1], q[0] - p[0]); w.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, ry, () => { w.box('sandstone', l + 0.08, L.WALL.deep + top - 0.3, L.WALL.thick, 0, -L.WALL.deep, 0); w.box('slab', l + 0.16, 0.36, L.WALL.thick + 0.16, 0, top - 0.3, 0); }); };
  const front = arc(u0); for (let i = 0; i < n; i++) wall(front[i], front[i + 1], 0.06); for (const s of [-1, 1]) wall(P(s * E, u0), P(s * E, u1), 0.06);
  for (let i = 1; i < n; i += 2) { const a = -E + 2 * E * i / n, [x, z] = P(a, u0 - 0.5); w.at(x, 0, z, -a, () => w.side('sandstone', [[-0.7, -L.WALL.deep], [0, -L.WALL.deep], [0, -0.9], [-0.25, -0.9]], 0.8, 0, 0, 0, { ry: PI / 2 })); }   // buttresses, wider at the foot
  arcRail(w, u0 + 0.12, -E, E, 0.06, { gap: 1.9 });
  // the gallery behind the last row, open below where the wall is not seen; its back is a painted wall with the family's teal along its foot
  const A = L.END, g1 = L.GALLERY.u1, k = L.BLOCKS * 2; for (let i = 0; i < k; i++) { const a = -A + 2 * A * i / k, b = a + 2 * A / k, m = (a + b) / 2, l = 2 * (R + g1) * Math.tan(A / k), [x, z] = P(m, g1); w.at(x, 0, z, -m, () => { w.box('concrete', l + 0.03, 0.22, g1 - BACK, 0, TOP - 0.22, (g1 - BACK) / 2); w.box('bone', l + 0.04, TOP + 1.15, 0.22, 0, 0, 0); w.box('teal', l + 0.05, 0.9, 0.26, 0, 0, 0); w.box('teal', l + 0.05, 0.12, 0.3, 0, TOP + 1.15, 0); }); }
  // the ends of the rows: a closed gable under them, its slope painted, and a rail down it
  for (const s of [-1, 1]) { const at = (u, y) => { const [x, z] = P(s * A, u); return [x, y, z]; }; for (let i = 0; i < ROWS; i++) { const a = at(i * DEEP, 0), b = at((i + 1) * DEEP, 0), q = [a, b, at((i + 1) * DEEP, tread(i)), at(i * DEEP, tread(i))]; faces(w, 'slab', [s > 0 ? q : q.slice().reverse()]); }
    { const q = [at(BACK, 0), at(g1, 0), at(g1, TOP), at(BACK, TOP)]; faces(w, 'slab', [s > 0 ? q : q.reverse()]); }
    for (let i = 0; i < ROWS; i += 3) { const j = Math.min(ROWS - 1, i + 3); rail(w, at(i * DEEP + 0.1, tread(i)), at(j * DEEP + (j === ROWS - 1 ? DEEP : 0.1), tread(j)), { gap: 2.6 }); } rail(w, at(BACK, TOP), at(g1, TOP), { gap: 1.9 }); }
  // the floor's two ends: railed but where the way up comes in on the north
  for (const s of [-1, 1]) { const at = (u) => { const [x, z] = P(s * (E - 0.12 / R), u); return [x, 0.06, z]; }; rail(w, at(s < 0 ? u0 + 0.35 + L.WAY_WIDE : u0), at(u1), { gap: 2 }); } }

// ---- the way up ----
// the walk's line as [x, y, z] in the own frame, foot first: layout.js WAY, a landing just outside the floor's north end, and that end
export function wayLine(place, toLocal) { const p = L.WAY.map(([x, z, y]) => { const q = toLocal(place, x, z); return [q[0], y - place.y, q[1]]; }), u = L.FLOOR.u0 + 0.35 + L.WAY_WIDE / 2, end = (out) => { const [x, z] = spot(-L.EDGE - out / R, u); return [x, 0.03, z]; }; return [...p, end(2.3), end(-0.2)]; }
// ground(x, z) is the land's height in the own frame. -> the places of the low lamps. Each leg is flights of steps with a landing before each, on posts that reach the ground wherever it lies
function way(w, line, ground) { const W = L.WAY_WIDE, LAND = 1.7, lamps = [];
  for (let k = 0; k + 1 < line.length; k++) { const a = line[k], b = line[k + 1], long = Math.hypot(b[0] - a[0], b[2] - a[2]), rise = b[1] - a[1], ry = -Math.atan2(b[2] - a[2], b[0] - a[0]), n = Math.ceil(rise / 3 - 0.01), each = (long - LAND * n) / n, up = rise / n, at = (s) => [a[0] + (b[0] - a[0]) * s / long, a[2] + (b[2] - a[2]) * s / long];
    const side = (s, e) => { const [x, z] = at(s); return [x + Math.sin(ry) * e, z + Math.cos(ry) * e]; }, post = (s, y) => { for (const e of [-1, 1]) { const [x, z] = side(s, e * (W / 2 - 0.08)), g = ground(x, z); if (y - g > 0.25) w.box('rust', 0.14, y - g + 0.5, 0.14, x, g - 0.5, z); } if (y - Math.min(ground(...side(s, W / 2)), ground(...side(s, -W / 2))) > 3) { const p = side(s, W / 2 - 0.08), q = side(s, 0.08 - W / 2), lo = Math.max(ground(...p), ground(...q)); if (y - lo > 1.5) rod(w, 'rust', [[p[0], lo + 0.2, p[1]], [q[0], y - 0.2, q[1]]], 0.04, 4); } };
    if (!n) { const [x, z] = at(0); w.at(x, a[1], z, ry, () => { w.box('steel', long, 0.08, W, long / 2, -0.08, 0); for (const e of [-1, 1]) rail(w, [W / 2, 0, e * W / 2], [long - 0.3, 0, e * W / 2], { gap: 1.2 }); }); post(0.2, a[1] - 0.08); }   // a level piece
    for (let i = 0; i < n; i++) { const s0 = i * (LAND + each), y0 = a[1] + up * i, [x, z] = at(s0), m = Math.ceil(up / 0.17), run = each / m, h = up / m;
      w.at(x, y0, z, ry, () => { w.box('steel', LAND + (i ? 0 : W / 2), 0.08, W, LAND / 2 - (i ? 0 : W / 4), -0.08, 0); const t = []; for (let j = 0; j < m; j++) { const p = LAND + j * run - 0.02, q = LAND + (j + 1) * run + 0.02, y = (j + 1) * h, e = W / 2; t.push([[p, y, e], [q, y, e], [q, y, -e], [p, y, -e]], [[p, y - 0.05, -e], [p, y - 0.05, e], [p, y, e], [p, y, -e]], [[p, y - 0.05, -e], [q, y - 0.05, -e], [q, y - 0.05, e], [p, y - 0.05, e]]); } faces(w, 'steel', t);
        for (const e of [-1, 1]) { const o = e * W / 2; w.side('teal', [[LAND - 0.1, -0.1], [LAND + 0.2, -0.1], [LAND + each, up - 0.28], [LAND + each, up + 0.02], [LAND + each - 0.1, up + 0.02], [LAND - 0.1, 0.14]], 0.06, 0, 0, o);
          rail(w, [LAND, h, o], [LAND + each, up, o], { gap: 2.4 }); if (i) rail(w, [0, 0, o], [LAND, 0, o], { gap: 1.7 }); } });
      post(s0 + 0.1, y0 - 0.08); post(s0 + LAND - 0.1, y0 - 0.08); if (each > 4.5) post(s0 + LAND + each / 2, y0 + up / 2 - 0.25);
      if (i === 0 || i === Math.floor(n / 2)) { const [lx, lz] = side(s0 + LAND / 2, W / 2 - 0.22); lamps.push({ x: lx, y: y0, z: lz, yaw: ry }); } }
    // where it turns, the landing's outer sides are railed: what is not the way in or the way on
    if (k) { const p = line[k - 1], l = Math.hypot(a[0] - p[0], a[2] - p[2]), din = [(a[0] - p[0]) / l, (a[2] - p[2]) / l], dout = [(b[0] - a[0]) / long, (b[2] - a[2]) / long], turn = Math.sign(din[0] * dout[1] - din[1] * dout[0]) || 1, r = W / 2, c = (d, e) => [a[0] + d[0] * e, a[2] + d[1] * e], out = (d) => [d[1] * turn, -d[0] * turn], p1 = c(din, 0), o1 = out(din), o2 = out(dout), A = [a[0] + o1[0] * r, a[1], a[2] + o1[1] * r], C = [a[0] + o2[0] * r, a[1], a[2] + o2[1] * r], B = [p1[0] + (o1[0] + o2[0]) * r / (1 + o1[0] * o2[0] + o1[1] * o2[1] + 0.15), a[1], p1[1] + (o1[1] + o2[1]) * r / (1 + o1[0] * o2[0] + o1[1] * o2[1] + 0.15)];
      w.put('steel', new THREE.CylinderGeometry(r + 0.05, r + 0.05, 0.08, 16).translate(a[0], a[1] - 0.045, a[2])); rail(w, A, B, { gap: 1.2 }); rail(w, B, C, { gap: 1.2 }); } }
  return lamps; }

export async function near(rest, { line, ground }) { const w = new Works(), copies = [], add = (name, one, places) => copies.push({ name, w: one, places });
  terrace(w); await rest(); const guides = way(w, line, ground); await rest();
  const blocks = Array.from({ length: L.BLOCKS }, (_, b) => stood(L.blockAt(b))), ways = Array.from({ length: L.BLOCKS + 1 }, (_, k) => stood((k - L.BLOCKS / 2) * STEP));
  add('seats-1', block('seat1', 'seat2'), blocks.filter((_, b) => b % 2 === 0)); add('seats-2', block('seat3', 'seat2'), blocks.filter((_, b) => b % 2)); await rest();
  add('aisle', aisle(), ways.slice(1, -1)); add('truss', truss(), ways); await rest();
  add('roof-1', roof(1), blocks.filter((_, b) => b % 2 === 0)); add('roof-2', roof(4), blocks.filter((_, b) => b % 2)); await rest();
  add('lamp', lamp(), blocks.flatMap((_, b) => [-0.25, 0.25].map((t) => { const a = L.blockAt(b) + t * STEP, [x, z] = spot(a, L.ROOF.u0 + 0.35); return { x, y: roofY(L.ROOF.u0) - 0.25, z, yaw: -a }; })));
  [['seat1', 0], ['yellow', 2.5], ['seat3', 5]].forEach(([c, k], i) => { const a = (k - L.BLOCKS / 2) * STEP * 0.96, [x, z] = spot(a, L.ROOF.u1 - 1); add(`flag-${i + 1}`, flag(c), [{ x, y: roofY(L.ROOF.u1 - 1), z, yaw: -0.6 }]); });
  add('guide', guide(), guides); w.at(0, 0, 0, 0, () => w.brush('cream', 'THE NEEDLE', 0.44, 0, roofY(L.ROOF.u0) - 0.52, spot(0, L.ROOF.u0)[1] + 0.1)); await rest();
  return { w, copies, guides }; }

// from far off: the raked seats as sloping faces, the roof over its shadow, the wall, and the way up as one bent plank
export function far(line) { const w = new Works(), A = (b) => (b - L.BLOCKS / 2) * STEP, P = (a, u, y) => { const [x, z] = spot(a, u); return [x, y, z]; }, E = L.EDGE, { u0, u1 } = L.FLOOR, D = -L.WALL.deep;
  for (let b = 0; b < L.BLOCKS; b++) { const p = A(b), q = A(b + 1), at = (i) => [i * DEEP, tread(i) + 0.42]; for (const [i, j, c] of [[0, 5, b % 2 ? 'seat3' : 'seat1'], [5, 7, 'seat2'], [7, ROWS, b % 2 ? 'seat3' : 'seat1']]) { const [ui, yi] = at(i), [uj, yj] = at(j); w.sky = i ? 0.6 : 0.85; faces(w, c, [[P(p, ui, yi), P(q, ui, yi), P(q, uj, yj), P(p, uj, yj)]]); } w.sky = 1;
    faces(w, 'slab', [[P(p, 0, 0), P(q, 0, 0), P(q, 0, 1.3), P(p, 0, 1.3)]]); faces(w, 'bone', [[P(q, L.GALLERY.u1, 0), P(p, L.GALLERY.u1, 0), P(p, L.GALLERY.u1, TOP + 1.2), P(q, L.GALLERY.u1, TOP + 1.2)], [P(p, L.GALLERY.u1 - 0.2, TOP), P(q, L.GALLERY.u1 - 0.2, TOP), P(q, L.GALLERY.u1 - 0.2, TOP + 1.2), P(p, L.GALLERY.u1 - 0.2, TOP + 1.2)]]);
    w.plate('tin', [P(p, L.ROOF.u0, roofY(L.ROOF.u0)), P(q, L.ROOF.u0, roofY(L.ROOF.u0)), P(q, L.ROOF.u1, roofY(L.ROOF.u1)), P(p, L.ROOF.u1, roofY(L.ROOF.u1))], 0.12); faces(w, 'teal', [[P(p, L.ROOF.u0 - 0.1, 10), P(q, L.ROOF.u0 - 0.1, 10), P(q, L.ROOF.u0 - 0.1, 10.9), P(p, L.ROOF.u0 - 0.1, 10.9)]]);
    faces(w, 'sandstone', [[P(p, u0, D), P(q, u0, D), P(q, u0, 0.06), P(p, u0, 0.06)]]); }
  for (const s of [-1, 1]) { const a = s * L.END, g = [P(a, 0, 0), P(a, L.GALLERY.u1, 0), P(a, L.GALLERY.u1, TOP), P(a, 0, 0.9)], e = [P(s * E, u0, D), P(s * E, u1, D), P(s * E, u1, 0.06), P(s * E, u0, 0.06)], f = [P(a, u0, D), P(s * E, u0, D), P(s * E, u0, 0.06), P(a, u0, 0.06)]; faces(w, 'slab', [s > 0 ? g : g.reverse()]); faces(w, 'sandstone', [s > 0 ? e : e.reverse(), s > 0 ? f : f.reverse()]); }
  w.plan('concrete', [[...spot(-E, u0)], [...spot(0, u0)], [...spot(E, u0)], [...spot(E, u1)], [...spot(0, u1)], [...spot(-E, u1)]], 0.25, -0.25);
  for (let b = 0; b <= L.BLOCKS; b++) { const [x, z] = spot(A(b), BACK + 2.8); w.at(x, 0, z, -A(b), () => w.box('rust', 0.3, 8.6, 1.5)); }
  for (let k = 0; k + 1 < line.length; k++) { const a = line[k], b = line[k + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), ex = -(b[2] - a[2]) / l, ez = (b[0] - a[0]) / l; w.plate('teal', [[a[0] + ex, a[1], a[2] + ez], [b[0] + ex, b[1], b[2] + ez], [b[0] - ex, b[1], b[2] - ez], [a[0] - ex, a[1], a[2] - ez]], 0.3); }
  return w; }
