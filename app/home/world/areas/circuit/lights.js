// app/home/world/areas/circuit/lights.js: THE RACE CIRCUIT BY NIGHT. Lamps on masts where a driver needs to see: before and in the hard stops, round the hairpins, where the lap crosses itself, and
// down a way cut between two walls of rock. Between them it is dark. Every marshal post has a lamp under its roof and its light panel burns green.
//
//   await lampsOf(Q, E, at, rest) -> { masts, brackets, lamps }     sums only, node runs it. Q the lap, E what edge.js gave for it, at(x, z) the land's height
//     masts      [{ x, y, z, yaw }]     behind the wall, never in the run-off; -z toward the track, as edge.js's copies
//     brackets   the same, on a face of rock; y is the lamp's own height
//     lamps      [{ x, y, z, small }]   every light there is: the heads of those, and small: true for a post's
//   await lightsOf(ctx, kit, L, E, Q) -> { S, tar, group, tick(eye), dispose(), stats }
//     S          { at, lampsOn }: give it where the kit takes a shadow, as its `shadow`: whatever wears it is lit by the lamps, and costs no draw
//     tar        the same for the tar itself (laid.js), whose driven part gives back SHEEN times as much; its line, kerb and verge do not
//     group      what glows (one draw), its glare (one), the light on the open ground (one for each square of LAND.tile that has any)
//
// WHERE is asked of the lap and of edge.js, never written down here: move the line and the lamps move with it. No wall and no rock on either side: no lamp there.
// HOW A SURFACE KNOWS ITS LAMPS. A picture of the ground, CELL metres to a point, holds the numbers of the three lamps that matter most there; a second one holds where each lamp is. So a point on the tar
// works out three lamps, however many there are, and the light has no seam where a lamp hangs over two pieces of tar.
import { halos, haloNodes } from '../../roadside/glow.js';
import { pace } from '../aqueduct/mesh.js';
import { HEAD, POST } from './parts.js';
import { needleOf } from '../circuit_needle/shape.js';

const HARD = 18, HARDER = 25, HAIRPIN = 30, EARLY = 70, OUT = 34, APART = 38, LEDGE = { first: 14, each: 56 };   // m/s lost before a bend that gets lamps; and for one more, EARLY m before it; a bend this tight has one at its way out too, OUT m on; no two nearer along the lap, m; round the Needle one every so many m, each halfway between two of the lamps that light the tower
const BACK = 1.3, DEEP = 16, ROCK = { reach: 14, over: 26, up: 5.2, each: 55, least: 60 };   // m: a mast behind the wall; the most room before it, or its light falls short; how near rock counts, and how near on the side across from it, which may lean back; how high a lamp hangs on it, how far apart they hang, the least way between two walls
const MAST = { h: 10, reach: 36, k: 0.7 }, SMALL = { h: 2.1, reach: 9, k: 0.5 };   // h: at this distance, straight under it, the light is k
const WARM = [1, 0.88, 0.70], BULB = [1, 0.70, 0.40], GREEN = [0.06, 1, 0.24], CELL = 6;
const LAND = { step: 2.5, tile: 800, reach: 1300, wide: 34, sand: [0.45, 0.25, 0.145], rock: [0.2, 0.09, 0.05] }, SHEEN = 4;   // m; the colours the light falls on; how much more of it a driver gets back from tar than its dull colour says, for he sees it nearly edge on
const fin = Number.isFinite;

export async function lampsOf(Q, E, at, rest = async () => {}) {
  if (!Q || !Q.p || !Q.bend || !Q.w || !E || !E.room || !E.speed || !E.posts) throw new Error('the circuit\'s lights need the lap and what edge.js gives for it: room, speed, posts');
  const n = Q.p.length - 1, all = Q.s[n], I = (i) => ((i % n) + n) % n, P = Q.p, v = E.speed, half = (i) => Q.w[i] / 2, on = (i, k) => { const d = Q.s[k] - Q.s[i]; return d < 0 ? d + all : d; }, lapwise = (i, k) => Math.min(on(i, k), on(k, i));
  const T = P.slice(0, n).map((_, i) => { const a = P[I(i - 1)], b = P[I(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const out = (i, d) => [P[i][0] - T[i][1] * d, P[i][1] + T[i][0] * d], yawOf = (i, g) => (g > 0 ? Math.atan2(-T[i][1], T[i][0]) : Math.atan2(T[i][1], -T[i][0])), walk = (i, m) => { let k = i; const s = Math.sign(m); while ((s > 0 ? on(i, k) : on(k, i)) < Math.abs(m)) k = I(k + s); return k; };
  const pits = (i) => (Q.pits || []).some(([a, b]) => Q.s[i] >= a && Q.s[i] <= b);
  // clear: no leg of the lap has its tar or its run-off there. Two legs more than 9 m apart in height do not share ground
  const clear = (x, z, i) => { for (let k = 0; k < n; k++) { if (Math.abs(Q.y[k] - Q.y[i]) > 9) continue; const dx = x - P[k][0], dz = z - P[k][1]; if (dx * dx + dz * dz > 4900 || Math.abs(dx * T[k][0] + dz * T[k][1]) > 3) continue; const lat = dz * T[k][0] - dx * T[k][1], r = E.room[lat > 0 ? 1 : 0][k]; if (Math.abs(lat) < half(k) + (fin(r) ? r + 0.8 : 1.2)) return false; } return true; };
  const rock = (i, g, reach = ROCK.reach) => { for (let d = 1; d <= reach; d += 0.5) { const [x, z] = out(i, g * (half(i) + d)); if (at(x, z) > Q.y[i] + ROCK.up + 0.4) return d; } return NaN; };

  // THE PLACES that want light, the ones that matter most first
  const want = [], masts = [], brackets = [], lamps = [], put = [];
  for (let i = 0; i < n; i++) { if (!(v[I(i - 1)] > v[i] && v[I(i + 1)] >= v[i])) continue; let a = i; while (on(a, i) < 700 && v[I(a - 1)] > v[a]) a = I(a - 1); const lost = v[a] - v[i], tight = Math.abs(Q.bend[i]) > 1 / HAIRPIN; if (lost < HARD && !tight) continue;
    let c = i; while (c !== a && Math.abs(Q.bend[c]) > 1 / 500) c = I(c - 1);   // where the bend begins
    want.push([0, i], [1, c]); if (tight) want.push([1, walk(i, OUT)]); if (lost >= HARDER) want.push([2, walk(c, -EARLY)]); }
  await rest();
  // where one leg goes over another: the lower one is lit before and after, the upper one at each end
  const over = []; for (let i = 0; i < n; i += 2) { if (i % 64 === 0) await rest(); for (let k = 0; k < n; k++) { if (Q.y[i] - Q.y[k] < 9 || Math.hypot(P[i][0] - P[k][0], P[i][1] - P[k][1]) > 5 || lapwise(i, k) < 90 || over.some(([, q]) => lapwise(q, k) < 60)) continue; over.push([i, k]); } }
  for (const [hi, lo] of over) want.push([0, walk(lo, -22)], [0, walk(lo, 22)], [1, walk(hi, -62)], [1, walk(hi, 62)]);
  // round the Needle, all the way down: the tower takes the moon from the road there, and it is the part that is watched
  const needle = needleOf(Q); if (needle) for (let m = Q.s[needle.round] + LEDGE.first; m < Q.s[needle.low] - 60; m += LEDGE.each) want.push([0, walk(needle.round, m - Q.s[needle.round])]);
  // a way between two walls of rock
  const cut = []; for (let i = 0; i < n; i++) { if (i % 128 === 0) await rest(); cut.push(!pits(i) && ((fin(rock(i, 1)) && fin(rock(i, -1, ROCK.over))) || (fin(rock(i, -1)) && fin(rock(i, 1, ROCK.over))))); }
  for (let i = 0; i < n; i++) { if (!cut[i] || cut[I(i - 1)]) continue; let e = i; while (cut[I(e + 1)] && e - i < n) e++; const long = on(i, I(e)); if (long < ROCK.least) continue; const m = Math.max(1, Math.round(long / ROCK.each)); for (let q = 0; q < m; q++) want.push([1, walk(i, long * (q + 0.5) / m), true]); }

  want.sort((a, b) => a[0] - b[0]); let turn = 1;
  for (const [, mid, rocky] of want) { await rest(); let best = null;
    for (const shift of [0, 8, -8, 16, -16]) { const i = walk(mid, shift || 1e-6); if (pits(i) || put.some((k) => lapwise(k, i) < APART)) continue;
      for (const g of rocky ? [turn, -turn] : [1, -1]) { const r = E.room[g > 0 ? 1 : 0][i], d = rock(i, g);
        if (fin(r) && r <= DEEP && !rocky) { const [x, z] = out(i, g * (half(i) + r + BACK)), y = at(x, z); if (Math.abs(y - Q.y[i]) > 4 || !clear(x, z, i)) continue; const cost = r + Math.abs(shift) * 0.2; if (!best || cost < best.cost) best = { cost, i, g, list: masts, at: { x, y, z, yaw: yawOf(i, g) } }; }
        else if (fin(d) && (rocky || !fin(r))) { const [x, z] = out(i, g * (half(i) + d)), cost = d + Math.abs(shift) * 0.2 + (rocky && g !== turn ? 6 : 0); if (!best || cost < best.cost) best = { cost, i, g, list: brackets, at: { x, y: Q.y[i] + ROCK.up, z, yaw: yawOf(i, g) } }; } } }
    if (!best) continue; put.push(best.i); best.list.push(best.at); if (rocky) turn = -best.g;
    const q = best.at, far = best.list === masts ? HEAD.mast : HEAD.bracket; lamps.push({ x: q.x + far[2] * Math.sin(q.yaw), y: q.y + far[1], z: q.z + far[2] * Math.cos(q.yaw), small: false }); }
  for (const q of E.posts) lamps.push({ x: q.x + POST.bulb[2] * Math.sin(q.yaw), y: q.y + POST.bulb[1], z: q.z + POST.bulb[2] * Math.cos(q.yaw), small: true });
  if (lamps.length > 255) throw new Error(`the circuit's lights: ${lamps.length} lamps, and a point of the ground's picture can name 255`);
  return { masts, brackets, lamps };
}

export async function lightsOf(ctx, kit, L, E, Q, rest = pace(ctx.breathe)) {
  const { THREE, TSL } = ctx, { Fn, If, float, int, ivec2, vec3, vec4, attribute, positionLocal, positionWorld, normalWorld, cameraPosition, modelWorldMatrix, normalize, dot, length, smoothstep, textureLoad, uv, fract, mix } = TSL;
  const light = kit.light, { lamps } = L, group = new THREE.Group(), own = [], squares = [], stats = { masts: L.masts.length, brackets: L.brackets.length, lamps: lamps.length, tris: 0, draws: 0, shown: 0 }; group.name = 'circuit-lights';
  const reachOf = (l) => (l.small ? SMALL : MAST).reach;
  // the two pictures
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const l of lamps) { const r = reachOf(l) + 2 * CELL; x0 = Math.min(x0, l.x - r); x1 = Math.max(x1, l.x + r); z0 = Math.min(z0, l.z - r); z1 = Math.max(z1, l.z + r); }
  if (!lamps.length) { x0 = z0 = 0; x1 = z1 = 2 * CELL; }
  const W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL), names = new Uint8Array(4 * W * H), most = new Float32Array(3 * W * H), where = new Float32Array(4 * 256);
  for (const [k, l] of lamps.entries()) { if (k % 8 === 0) await rest(); const kind = l.small ? SMALL : MAST, r = kind.reach; where.set([l.x, l.y, l.z, l.small ? 1 : 0], 4 * (k + 1));
    for (let j = Math.floor((l.z - r - z0) / CELL); j <= Math.floor((l.z + r - z0) / CELL); j++) for (let i = Math.floor((l.x - r - x0) / CELL); i <= Math.floor((l.x + r - x0) / CELL); i++) {
      const dx = Math.max(0, x0 + i * CELL - l.x, l.x - x0 - (i + 1) * CELL), dz = Math.max(0, z0 + j * CELL - l.z, l.z - z0 - (j + 1) * CELL), d = Math.hypot(dx, dz, kind.h); if (Math.hypot(dx, dz) > r) continue;
      let p = kind.k * (kind.h / d) ** 3, name = k + 1; const c = j * W + i; for (let q = 0; q < 3; q++) if (p > most[3 * c + q]) { [p, most[3 * c + q]] = [most[3 * c + q], p]; [name, names[4 * c + q]] = [names[4 * c + q], name]; } } }
  const pic = (data, w, h, type) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; own.push(t); return t; }, ground = pic(names, W, H, THREE.UnsignedByteType), table = pic(where, 256, 1, THREE.FloatType);
  const dusk = smoothstep(0.35, 0.8, light.U.night), clearAir = () => float(1).sub(light.haze(positionWorld));
  // the light of the lamps at P on a face that looks along N, over pi as all light here is: straight under a lamp h away it is k; nothing above the lamp's own height, nothing past its reach
  const field = TSL.uniform(new THREE.Vector4(x0, z0, W, H));   // (handed over, not written in: the circuit and the drift track share their shaders)
  const sum = Fn(([P, N]) => { const c = vec3(0).toVar(), g = P.xz.sub(field.xy).div(CELL);
    If(light.U.night.greaterThan(0.35).and(g.x.greaterThan(0)).and(g.y.greaterThan(0)).and(g.x.lessThan(field.z)).and(g.y.lessThan(field.w)), () => { const ids = textureLoad(ground, ivec2(int(g.x), int(g.y))).mul(255).add(0.5).toVar();
      for (const a of ['x', 'y', 'z']) If(ids[a].greaterThan(1), () => { const l = textureLoad(table, ivec2(int(ids[a]), int(0))).toVar(), to = l.xyz.sub(P).toVar(), d = length(to).max(0.3).toVar(), dir = to.div(d), pick = (key) => mix(float(MAST[key]), float(SMALL[key]), l.w);
        c.addAssign(mix(vec3(...WARM), vec3(...BULB), l.w).mul(pick('k')).mul(pick('h').div(d).pow(2).min(1.6)).mul(dot(N, dir).mul(0.85).add(0.15).max(0)).mul(smoothstep(-0.05, 0.4, dir.y)).mul(smoothstep(pick('reach'), pick('reach').mul(0.35), d))); }); });
    return c.mul(dusk); });
  const S = { at: () => float(1), lampsOn: (P, N) => sum(P, N) }, tar = { at: S.at, lampsOn: (P, N) => { const A = attribute('aLap', 'vec4'); return sum(P, N).mul(mix(float(SHEEN), float(1), smoothstep(-0.34, -0.26, A.x.abs().sub(A.z)))); } };

  // WHAT GLOWS: the lamps' glass, the panels, the posts' bulbs, all in one shape. aGlow: colour times power; its fourth is 1 for a panel, which is a field of small lights
  const pos = [], glow = [], spot = [], index = [], copies = [], tint = [];
  const face = (q, cx, cy, cz, w, h, colour, power, dots, down) => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), o = pos.length / 3; for (const [a, b] of [[1, -1], [-1, -1], [-1, 1], [1, 1]]) { const x = cx + a * w / 2, y = down ? cy : cy + b * h / 2, z = down ? cz - b * h / 2 : cz; pos.push(q.x + x * c + z * s, q.y + y, q.z - x * s + z * c); glow.push(...colour.map((k) => k * power), dots); spot.push((a + 1) / 2 * w / 0.07, (b + 1) / 2 * h / 0.07); } index.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const glare = (q, [x, y, z], power, colour) => { copies.push({ x: q.x + x * Math.cos(q.yaw) + z * Math.sin(q.yaw), y: q.y + y, z: q.z - x * Math.sin(q.yaw) + z * Math.cos(q.yaw), power }); for (let k = 0; k < 4; k++) tint.push(...colour); };
  for (const [list, h] of [[L.masts, HEAD.mast], [L.brackets, HEAD.bracket]]) for (const q of list) { face(q, h[0], h[1], h[2], 0.62, 0.3, WARM, 7, 0, true); face(q, h[0], h[1] + 0.05, h[2] - 0.17, 0.62, 0.07, WARM, 4, 0, false); glare(q, h, 0.9, WARM); }
  for (const q of E.posts) { const [x, y, z] = POST.panel; face(q, x, y, z - 0.034, 0.74, 0.47, GREEN, 1.7, 1, false); glare(q, [x, y, z - 0.1], 0.42, GREEN); const b = POST.bulb; face(q, b[0], b[1], b[2], 0.9, 0.09, BULB, 4, 0, true); }
  const basic = (name, more) => { const m = new THREE.MeshBasicNodeMaterial(more); m.name = `circuit-${name}`; m.setupEnvironment = () => null; own.push(m); return m; }, adds = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const shape = (lists, ix) => { const g = new THREE.BufferGeometry(); for (const [name, a, k] of lists) g.setAttribute(name, new THREE.BufferAttribute(a instanceof Float32Array ? a : Float32Array.from(a), k)); g.setIndex(new THREE.BufferAttribute(ix instanceof Uint32Array ? ix : Uint32Array.from(ix), 1)); g.computeBoundingSphere(); own.push(g); return g; };
  const add = (g, m, name, order) => { const o = new THREE.Mesh(g, m); o.name = `circuit-${name}`; o.renderOrder = order; o.userData.noShadow = true; group.add(o); stats.tris += g.index.count / 3; stats.draws++; return o; };
  if (pos.length) {
    const lit = basic('glow', { side: THREE.DoubleSide }); lit.colorNode = Fn(() => { const a = attribute('aGlow', 'vec4'), f = fract(uv()).sub(0.5), dot1 = smoothstep(0.48, 0.3, length(f)).mul(1.9).add(0.06), near = smoothstep(26, 9, length(positionWorld.sub(cameraPosition))), k = mix(float(1), dot1, near.mul(a.w)); return light.fog(a.xyz.mul(k).mul(dusk).add(vec3(0.02)), positionWorld); })();
    add(shape([['position', pos, 3], ['uv', spot, 2], ['aGlow', glow, 4]], index), lit, 'glow', 0);
    const h = halos(copies), haze = basic('glare', adds), node = haloNodes(TSL); haze.vertexNode = node.vertex; haze.colorNode = Fn(() => attribute('aTint', 'vec3').mul(node.shape).mul(dusk).mul(clearAir()))();
    add(shape([['position', h.position, 3], ['corner', h.corner, 2], ['power', h.power, 1], ['aTint', tint, 3]], h.index), haze, 'glare', 5).frustumCulled = false;
  }

  // THE OPEN GROUND, ADDED over the land and hidden by whatever lies on it (the tar, the gravel, the service road take the light themselves). The land's points stand 2.5, 5, 10 or 20 m apart on one grid,
  // each square split the same way, so squares of 2.5 m split so lie in its very triangles and cut into nothing
  const G = LAND.step, covered = new Set(), found = new Set(), bags = new Map(), name = (i, j) => (i + 4096) * 8192 + j + 4096;
  for (let i = 0; i + 1 < Q.p.length; i++) { if (i % 128 === 0) await rest(); const [ax, az] = Q.p[i], [bx, bz] = Q.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, r = Q.w[i] / 2 - 2; if (ctx.land.at(ax, az) < Q.y[i] - 3) continue; for (let u = 0; u < l; u += 1.2) for (let v = -r; v <= r; v += 1.2) covered.add(name(Math.floor((ax + ((bx - ax) * u - (bz - az) * v) / l) / G), Math.floor((az + ((bz - az) * u + (bx - ax) * v) / l) / G))); }
  for (const l of lamps) { const r = l.small ? SMALL.reach : LAND.wide; await rest(); for (let j = Math.floor((l.z - r) / G); j <= Math.floor((l.z + r) / G); j++) for (let i = Math.floor((l.x - r) / G); i <= Math.floor((l.x + r) / G); i++) {
    const x = (i + 0.5) * G, z = (j + 0.5) * G, k = name(i, j); if (found.has(k) || covered.has(k) || Math.hypot(x - l.x, z - l.z) > r) continue; const y = ctx.land.at(x, z); if (y > l.y + 6 || y < l.y - 26) continue; found.add(k);
    const key = `${Math.floor(x / LAND.tile)},${Math.floor(z / LAND.tile)}`; if (!bags.has(key)) bags.set(key, { p: [], n: [], ix: [], made: new Map() }); const B = bags.get(key);
    const G2 = G / 2, h = (a, b) => ctx.land.at(a * G2, b * G2);
    // counted in half squares: where the land is finer than 2.5 m (the Needle) its points between do not lie on the square, and the light takes them too, or it stands off the rock in wedges
    const point = (a, b) => { const q = (a + 16384) * 32768 + b + 16384; if (!B.made.has(q)) { B.made.set(q, B.p.length / 3); B.p.push(a * G2, h(a, b), b * G2); B.n.push(...ctx.land.normalAt(a * G2, b * G2, G)); } return B.made.get(q); };
    const square = (a, b, w) => { const A = point(a, b), C = point(a + w, b), D = point(a, b + w), F = point(a + w, b + w); B.ix.push(A, D, C, C, D, F); };
    const a = 2 * i, b = 2 * j, hA = h(a, b), hC = h(a + 2, b), hD = h(a, b + 2), hF = h(a + 2, b + 2), off = Math.max(Math.abs(h(a + 1, b) - (hA + hC) / 2), Math.abs(h(a, b + 1) - (hA + hD) / 2), Math.abs(h(a + 2, b + 1) - (hC + hF) / 2), Math.abs(h(a + 1, b + 2) - (hD + hF) / 2), Math.abs(h(a + 1, b + 1) - (hC + hD) / 2));
    if (off > 0.05) for (const [u, w] of [[0, 0], [1, 0], [0, 1], [1, 1]]) square(a + u, b + w, 1); else square(a, b, 2); } }
  if (bags.size) { const m = basic('light-on-land', { ...adds, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    // lifted with the distance, for far land is drawn in fewer points, and always less than the tar is (laid.js), so it never comes out over a road
    m.positionNode = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).sub(60).max(0).mul(0.0005).add(0.03), 0));
    m.colorNode = Fn(() => sum(positionWorld, normalize(normalWorld)).mul(mix(vec3(...LAND.rock), vec3(...LAND.sand), smoothstep(0.3, 1, normalize(normalWorld).y))).mul(clearAir()))();
    for (const [key, b] of bags) { const g = shape([['position', b.p, 3], ['normal', b.n, 3]], b.ix), o = add(g, m, `light-on-land-${key}`, 2), s = g.boundingSphere; squares.push({ o, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius }); await rest(); } }
  stats.ground = { tris: squares.reduce((a, q) => a + q.o.geometry.index.count / 3, 0), draws: squares.length };
  return { S, tar, group, stats,
    tick(eye) { const dark = light.U.night.value > 0.35; group.visible = dark; if (!dark) { stats.shown = 0; return; } let n = 0; for (const q of squares) { q.o.visible = Math.hypot(eye.x - q.x, eye.y - q.y, eye.z - q.z) - q.r < LAND.reach; if (q.o.visible) n++; } stats.shown = n; },
    dispose() { for (const q of own) q.dispose(); } };
}
