// app/home/world/roadside/index.js: ALL THAT STANDS BESIDE THE ROADS, PUT INTO THE HUB: every maker's pieces for every road, joined by material and by square of the map.
//
//   openRoadside({ land, roads, basic, light, landMat, pics, skins }) -> { group, build, look, night, info, dispose }
//     roads     every road there is, JOINS too     basic, light    the desert's own bare material, and { U, lit, fog, haze, shadeOf, skyOf, skin }
//     landMat   the land's own material: the ground laid behind a wall wears it     skins    skins.js openSkins, or PLAIN here
//     build({ breathe, compile, tar, send, gathered })    makes it a little at a time (SPELL), each time followed by a frame, builds the shaders, then hands it over. tar: drawRoads' groups, which get
//                 their lamps; one whose userData has its road's roadBed as `bed` saves working that out again, which is the one long step left.
//                 gathered: gather's own answer, or a promise of it, where a worker has it in hand (outside/made_ask.js sides), its bags joined already (joined: true); if it fails the page does the sums itself
//     heads       every lamp's head, [{ x, y, z, power }], once it is built. power: as strong as it is on the road, for whoever is lit by it: street.js lights everything out here
//     look(eye)   near or far for each square, asked once a frame. It has the card take SEND bytes at a frame and no more: what does not fit comes at the next ones, and till then the
//                 square stays as it was     night()    the glows are drawn after dusk only
//   gather({ land, roads, bridges, river, mark, beds }) -> steps, each short; the last holds { bags, halos, dress }     pure: node counts with it. beds: a Map, a road's name to its roadBed
//   standing(got, mats)   the meshes from it, with look and night, in steps too; stand(got, mats) all at once and looked at once. A square of TILE metres is one mesh for each material near. From afar a material is one mesh for each
//                         SECTOR, and its triangles are listed anew when a square changes: few draws, and nothing twice
// On every point: position, normal, uv, aLamp (metres along to the nearest lamp, metres across, half the road, the lamp's side times its power; on a lamp itself: 0, how far up it, 0 to 1, then -1 and its power) and aMark (tint, lift, and
// two of skins.js markOf). What throws the posts', rails', lamps' and signs' shadows is handed on beside them, as casts (castshade.js). The ground behind a wall has the land's own attributes, a bridge's shadow bridgeshade.js's.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { BRIDGES, RIVER } from '../outside/network.js';
import { LAND_ORDER, dressMeet } from '../outside/landdraw.js';
import { freeze } from '../still.js';
import { mayGo } from '../letgo.js';
import { laying, tarOf, whole } from './lay.js';
import { placing, dressing } from './place.js';
import * as Rail from './rail.js';
import * as Kerb from './kerb.js';
import { clearOfGate } from './ring/kept.js';
import * as Gutter from './gutter.js';
import * as Wall from './wall.js';
import * as Net from './net.js';
import * as Bridge from './bridge.js';
import * as BridgeShade from './bridgeshade.js';
import * as Lamps from './lamps.js';
import * as Glow from './glow.js';
import * as Signs from './signs.js';
import * as Broken from './broken.js';
import { casting, SEEN } from './castshade.js';
const { Fn, float, vec3, vec4, attribute, positionLocal, positionWorld, cameraPosition, modelWorldMatrix, normalWorld, normalize, length, smoothstep } = TSL;

export const TILE = 480, SECTOR = 5760, FEW = 3000, PATCH = 240, CLOSE = 60, STREWN = 200;   // m: TILE, small enough that a climb's upper bends are not all drawn from its foot; FEW, triangles: a sector with fewer from afar is drawn with the one beside it; PATCH, the squares of small things nobody sees past CLOSE: drain holes, grates; STREWN, how far the loose stones are seen, which lie in such squares too; LIT, those of the light on the ground, which lies in the land's own fine triangles
// m from a square's own things: where near gives way to far, or to nothing; and where the far ones go too
export const NEAR = { steel: 200, lens: 200, stone: 400, concrete: 400, land: 400, net: 150, sheet: 200, shade: BridgeShade.SEEN }, GONE = { sheet: Signs.FAR.sign.gone, steel: 2000, land: 2000, net: 3500, stone: 5000 };   // at 2 km a rail is a fifth of a dot high, and the rock beside a road is lost in the wall behind it; at 3.5 a net is two dots of a little darker rock, at 5 the tallest wall is one
const POWER = 2.6, POLE = 0.5, ORDER = { land: LAND_ORDER, shade: 0.9 };   // the lamps' strength; how much darker a pole is than a rail
const SPELL = 3, SEND = 2e6, MOST = 4;   // ms of work before a frame is let through, over which the last step may run on a little; bytes the card is sent at a frame for things not seen before, and how many of them

// ---- arrays: put where they stand, cut by squares, joined ----
const WIDTH = { position: 3, normal: 3, uv: 2, aLamp: 4, aMark: 4, aNor: 4, aCover: 4, head: 4, head2: 4, aSpan: 4, aDeck: 4, aUnder: 4, aLie: 2, out: 1, corner: 2, power: 1 };
const count = (m) => m.position.length / 3;
// a model stood at its place, as its maker says: turned, stretched in height and put down
function stood({ position, normal, index, uv }, c) {
  const cos = Math.cos(c.yaw), sin = Math.sin(c.yaw), P = new Float32Array(position.length), N = new Float32Array(position.length);
  for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [position[i], position[i + 1], position[i + 2]], n = [normal[i], normal[i + 1] / c.tall, normal[i + 2]], l = Math.hypot(...n) || 1; P[i] = c.x + x * cos + z * sin; P[i + 1] = c.y + y * c.tall; P[i + 2] = c.z - x * sin + z * cos; N[i] = (n[0] * cos + n[2] * sin) / l; N[i + 1] = n[1] / l; N[i + 2] = (n[2] * cos - n[0] * sin) / l; }
  return { position: P, normal: N, index, uv };
}
// seen from behind too: the same faces again, looking the other way
function twice(m) { const n = count(m), out = { index: new Uint32Array(2 * m.index.length) }; for (const k in m) if (k !== 'index') { const A = out[k] = new Float32Array(2 * m[k].length), l = m[k].length; A.set(m[k]); A.set(m[k], l); if (k === 'normal') for (let i = l; i < A.length; i++) A[i] = -A[i]; }
  const I = out.index, l = m.index.length; I.set(m.index); for (let i = 0; i < l; i += 3) { I[l + i] = m.index[i] + n; I[l + i + 1] = m.index[i + 2] + n; I[l + i + 2] = m.index[i + 1] + n; } return out; }
// each triangle goes to the square its middle lies in
function* cut(m, size) {
  const p = m.position, ix = m.index, n = ix.length / 3, tris = new Map(); let last = NaN, own = null;
  for (let t = 0; t < n; t++) { if (t % 4096 === 4095) yield 'triangles by squares'; const a = 3 * ix[3 * t], b = 3 * ix[3 * t + 1], c = 3 * ix[3 * t + 2], i = Math.floor((p[a] + p[b] + p[c]) / 3 / size), j = Math.floor((p[a + 2] + p[b + 2] + p[c + 2]) / 3 / size), key = (i + 512) * 1024 + j + 512; if (key !== last) { last = key; own = tris.get(key); if (!own) tris.set(key, own = []); } own.push(t); }
  if (tris.size === 1) return [[last, m]];
  const to = new Int32Array(count(m)).fill(-1), out = [];
  for (const [key, list] of tris) { yield 'a square cut out'; const from = [], index = new Uint32Array(3 * list.length); let o = 0; for (const t of list) for (let q = 0; q < 3; q++) { const v = ix[3 * t + q]; if (to[v] < 0) { to[v] = from.length; from.push(v); } index[o++] = to[v]; }
    const part = { index }; for (const k in m) if (k !== 'index') { const w = WIDTH[k], S = m[k], A = part[k] = new S.constructor(from.length * w); for (let i = 0; i < from.length; i++) for (let q = 0; q < w; q++) A[i * w + q] = S[from[i] * w + q]; }
    for (const v of from) to[v] = -1; out.push([key, part]); }
  return out;
}
export const join = (list) => whole(joining(list));
function* joining(list) {
  const out = {}, n = list.reduce((s, m) => s + count(m), 0); for (const k in list[0]) if (k !== 'index') out[k] = new list[0][k].constructor(n * WIDTH[k]); out.index = new Uint32Array(list.reduce((s, m) => s + m.index.length, 0));
  let p = 0, o = 0, done = 0; for (const m of list) { if ((done += count(m)) > 8000) { done = 0; yield 'pieces joined'; } for (const k in out) if (k !== 'index') { if (!m[k] || m[k].length !== count(m) * WIDTH[k]) throw new Error(`roadside: a piece without its ${k}`); out[k].set(m[k], p * WIDTH[k]); } for (let i = 0; i < m.index.length; i++) out.index[o++] = m.index[i] + p; p += count(m); } return out;
}

// ---- every road's pieces ----
const levelOf = ({ seen }) => (seen[1] === Infinity ? 'far' : seen[1] <= CLOSE ? 'close' : 'near');
const bytes = (A, w) => { const out = new Int8Array(A.length / w * 4); for (let i = 0; i < A.length / w; i++) { for (let q = 0; q < w; q++) out[4 * i + q] = Math.round(127 * A[w * i + q]); out[4 * i + 3] = 127; } return out; };   // the land's own normals; the fourth: believe this one
export function* gather({ land, roads, bridges = BRIDGES, river = RIVER, mark = null, beds = null }) {
  const bags = new Map(), halos = [], casts = [], dress = new Map(), shape = Lamps.shapes().lamp, tar = tarOf(roads); yield 'the lamps\' shapes';
  const bag = function* (mat, level, m) { for (const [key, part] of yield* cut(m, level === 'close' ? PATCH : TILE)) { const k = `${mat} ${level} ${key}`; if (!bags.has(k)) bags.set(k, { mat, level, key, list: [] }); bags.get(k).list.push(part); } };
  for (const road of roads) {
    const line = yield* laying(road, { land, bridges, roads, river, near: tar, bed: beds && beds.get(road.name) }); yield road.name; const spots = yield* placing(line), tools = { land, river, plans: new Map(), rock: yield* Wall.rock(line, spots) }, half = line.half;
    const lamps = Lamps.make(line, spots).copies, lampAt = (s) => Glow.beside(line, lamps, [s, 0]);
    const put = function* (piece, level, m, aLamp, { lift = 1, tint = piece.tint || 0 } = {}) { const n = count(m), aMark = new Float32Array(4 * n), more = mark && (mark.steps ? yield* mark.steps(piece, m, lamps) : mark(piece, m, lamps)); for (let i = 0, o = 0; i < n; i++) { aMark[o++] = tint; aMark[o++] = lift; aMark[o++] = more ? more[2 * i] : 0; aMark[o++] = more ? more[2 * i + 1] : 1; }
      const whole = { position: m.position, normal: m.normal, uv: m.uv, aLamp, aMark, index: m.index }; if (n > 2000) yield 'a piece marked'; yield* bag(piece.mat, level, piece.both && piece.mat !== 'net' ? twice(whole) : whole); };
    const all = (n, one) => { const A = new Float32Array(4 * n); for (let i = 0; i < n; i++) A.set(one, 4 * i); return A; }, up = (m, c, s) => { const uv = new Float32Array(2 * count(m)); for (let i = 0; i < uv.length; i += 2) uv.set([s, m.position[1.5 * i + 1] - c.y], i); return uv; };

    const throws = {}; for (const M of [Rail, Kerb, Gutter, Wall, Net, Bridge, Signs, Broken]) {
      const made = yield* M.making(line, spots, tools); if (M === Rail) throws.rail = made; if (M === Signs) throws.signs = made;
      let few = 0; for (const e of made.strips) for (const m of e.parts || [e]) { if (++few % 4 === 0) yield 'pieces put by';
        const level = e.level || levelOf(e), n = count(m);
        if (e.mat === 'land') { yield* bag('land', level, { position: m.position, aNor: bytes(m.normal, 3), aCover: m.cover || new Uint8Array(4 * n), index: m.index }); continue; }
        const near = yield* Glow.besides(line, lamps, m.sv), aLamp = new Float32Array(4 * n); for (let i = 0; i < 2 * n; i += 2) { aLamp[2 * i] = near[i]; aLamp[2 * i + 1] = m.sv[i + 1]; aLamp[2 * i + 2] = half; aLamp[2 * i + 3] = near[i + 1]; }
        yield* put(e, level, m, aLamp, { lift: e.lift === false ? 0 : 1 }); }
      // the single things: where along the road each stands is asked of the stations, from the last one's on, since they come in order
      const st = line.stations; let n = 0; for (const c of made.copies) { let i = -1; for (const p of c.at) { if (++n % 8 === 0) yield 'single things';
        const off = (k) => Math.hypot(st[k].x - p.x, st[k].z - p.z), among = (a, b) => { let best = a; for (let k = a; k <= b; k++) if (off(k) < off(best)) best = k; return best; };
        if (i >= 0) i = among(Math.max(0, i - 8), Math.min(st.length - 1, i + 8)); if (i < 0 || off(i) > half + 16) i = among(0, st.length - 1);
        const q = st[i], [ds, tone] = lampAt(q.s), v = (p.x - q.x) * q.n[0] + (p.z - q.z) * q.n[1], m = stood(c.model, p); m.uv = up(m, p, q.s); yield* put(c, levelOf(c), m, all(count(m), [ds, v, half, tone])); } }
      yield road.name;
    }
    for (const c of lamps) for (const level in shape) for (const part in shape[level]) { yield 'the lamps'; const m = stood(shape[level][part], c), piece = { name: 'lamp', mat: part, tint: part === 'steel' ? POLE : 0 }; m.uv = up(m, c, c.s); const own = all(count(m), [0, 0, -1, c.power]); for (let i = 0; 4 * i < own.length; i++) own[4 * i + 1] = Math.min(1, Math.max(0, (m.position[3 * i + 1] - c.y) / (c.head[1] - c.y))); yield* put(piece, level, m, own); }
    yield road.name; for (const c of yield* casting(line, throws, lamps)) casts.push(c);
    for (const { position, normal, aSpan, aDeck, aUnder, aLie, index } of (yield* BridgeShade.making(line, spots, tools)).strips) yield* bag('shade', 'near', { position, normal, aSpan, aDeck, aUnder, aLie, index });
    halos.push(...Glow.headsOf(lamps)); dress.set(road.name, yield* Glow.toning(line, lamps, yield* dressing(line, { lamps }, roads))); yield road.name;
  }
  return { bags: [...bags.values()], halos, dress, casts };
}

// ---- the meshes ----
const SMALL = { aNor: true, aCover: true };   // handed over as bytes, 0 to 1
// WHAT SAYS NOTHING IS HELD ONCE. Rock and stones have three points of their own to a face, so their list of triangles is 0, 1, 2 and on, and most ground is neither pale nor
// worn, so its cover is noughts: every such mesh has a view of the same two arrays here. Any other list is 16 bits wide where that can name its points
const WIDE = 65535, IN_TURN = Uint16Array.from({ length: WIDE }, (_, i) => i), NOUGHTS = new Uint8Array(4 * WIDE);
// Told in two halves, for the first can be done where the page is not (outside/made.js) and be kept: slimmed() leaves out what says nothing and tells how large the mesh is, held() gives it its views here
export const slimmed = (m) => { const n = count(m), { index, aCover } = m, out = { ...m, ball: ballOf(m.position) }; if (n > WIDE) return out; if (index.length <= WIDE && index.every((v, i) => v === i)) { out.index = null; out.turn = index.length; } else out.index = Uint16Array.from(index); if (aCover && aCover.every((v) => v === 0)) out.aCover = null; return out; };
const held = (m) => { const { turn, ...out } = m; if (out.index === null) out.index = IN_TURN.subarray(0, turn); if (out.aCover === null) out.aCover = NOUGHTS.subarray(0, 4 * count(m)); return out; };
// a mesh's box and the ball round it, as three works them out: [the box's six, the ball's radius about its middle]
export function ballOf(p) { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
  const c = a.map((v, k) => (v + b[k]) * 0.5); let r = 0; for (let i = 0; i < p.length; i += 3) { const x = c[0] - p[i], y = c[1] - p[i + 1], z = c[2] - p[i + 2]; r = Math.max(r, x * x + y * y + z * z); } return [...a, ...b, Math.sqrt(r)]; }
function* geometry({ ball = null, ...m }) { const g = new THREE.BufferGeometry(); for (const k in m) if (k !== 'index') g.setAttribute(k, new THREE.BufferAttribute(m[k], WIDTH[k] || 1, !!SMALL[k])); g.setIndex(new THREE.BufferAttribute(m.index, 1)); if (ball) { setBall(g, ball); return g; } const long = count(m) > 8000; if (long) yield 'a mesh'; g.computeBoundingBox(); if (long) yield 'a mesh\'s box'; g.computeBoundingSphere(); yield 'a mesh\'s ball'; return g; }
// ONE THAT IS NOT READ YET: the shape as it will be, with its bounds, how many points it has and the few it is known by (outside/points.js), and no numbers. It stays the same shape for as long as the hub stands, for
// whoever keeps lists of what is hidden (outside/behind.js) knows it by that; only its numbers come (wake) and go (sleep)
const KINDS = { Float32Array, Int8Array, Uint8Array }, setBall = (g, ball) => { g.boundingBox = new THREE.Box3(new THREE.Vector3(...ball.slice(0, 3)), new THREE.Vector3(...ball.slice(3, 6))); g.boundingSphere = new THREE.Sphere(g.boundingBox.getCenter(new THREE.Vector3()), ball[6]); };
export function asleep(l) { const g = new THREE.BufferGeometry(), none = (K, size, small, n) => { const a = new THREE.BufferAttribute(new K(0), size, small); a.count = n; return a; };
  for (const k in l.kinds) g.setAttribute(k, none(KINDS[l.kinds[k]], WIDTH[k] || 1, !!SMALL[k], l.count)); g.setIndex(none(l.wide ? Uint32Array : Uint16Array, 1, false, l.index)); setBall(g, l.ball); g.userData.points = l.points; return g; }
export function wake(g, piece) { const { ball, ...m } = held(piece); if (count(m) !== g.attributes.position.count || m.index.length !== g.index.count) throw new Error('roadside: a piece that is not the one it was said to be'); for (const k in g.attributes) g.attributes[k].array = m[k]; g.index.array = m.index; }
export function sleep(g) { g.dispose(); for (const a of [...Object.values(g.attributes), g.index]) a.array = new a.array.constructor(0); }
export function stand(got, mats) { const it = whole(standing(got, mats)); it.look(new THREE.Vector3(0, 2, 0)); return it; }
// later: { list, read(i) } (outside/made_ask.js): pieces seen from close by that are read when the eye is AHEAD m from needing them, and let go once it has been twice that away for REST ms. Until one is there its square is
// drawn as from afar, and whole() says that something is still to come
const AHEAD = 150, READS = 4, REST = 10000;   // READS: at a time, the nearest first
export function* standing({ bags: here, halos, later = null }, mats) {
  const bags = later ? [...here, ...later.list.map((l, i) => ({ mat: l.mat, level: l.level, key: l.key, told: l, piece: i }))] : here;
  const group = new THREE.Group(), squares = new Map(), sectors = new Map(), geos = []; group.name = 'desert-roadside';
  const mesh = (g, mat, name) => { if (!mats[mat]) throw new Error(`roadside: no material for ${mat}`); const o = new THREE.Mesh(g, mats[mat]); o.renderOrder = ORDER[mat] || 0; o.name = `roadside-${name}`; geos.push(g); group.add(o); return o; };
  for (const b of [...bags].sort((p, q) => p.key - q.key)) {
    const close = b.level === 'close', k = `${b.mat} ${close ? 'close ' : ''}${b.key}`, m = b.told ? null : b.joined ? b.list[0] : yield* joining(b.list); if (!squares.has(k)) squares.set(k, { mat: b.mat, most: close ? (b.mat === 'land' ? STREWN : CLOSE) : NEAR[b.mat], box: new THREE.Box3(), near: null, far: null, at: '', deep: null }); const q = squares.get(k);
    yield 'a square';   // (one that came joined has no rest of its own on the way: some twenty of them were one go of 20 ms)
    if (b.told) { q.near = mesh(asleep(b.told), b.mat, `${k} near`); q.near.visible = false; q.deep = { piece: b.piece, state: 'out', since: 0 }; q.box.union(q.near.geometry.boundingBox); }
    else if (b.level !== 'far') { const thin = held(b.slim ? m : slimmed(m)); yield 'a square slimmed'; q.near = mesh(yield* geometry(thin), b.mat, `${k} near`); q.near.visible = false; q.box.union(q.near.geometry.boundingBox); }
    else { const side = SECTOR / TILE, at = [Math.floor((Math.floor(b.key / 1024) - 512) / side + 0.5), Math.floor((b.key % 1024 - 512) / side + 0.5)], s = `${b.mat} ${at.join(' ')}`; if (!sectors.has(s)) sectors.set(s, { mat: b.mat, name: s, at, size: 0, list: [], squares: [] }); const S = sectors.get(s); S.size += m.index.length / 3; S.list.push(m); S.squares.push(q); q.box.union(new THREE.Box3().setFromArray(m.position)); }
  }
  // a draw for a handful of triangles costs as much as one for thousands: a sector with few is joined to the largest beside it that has more
  for (const S of [...sectors.values()].sort((a, b) => a.size - b.size)) { if (S.size >= FEW) break; let to = null; for (const o of sectors.values()) if (o !== S && o.mat === S.mat && o.size >= S.size && Math.max(Math.abs(o.at[0] - S.at[0]), Math.abs(o.at[1] - S.at[1])) <= 1 && (!to || o.size > to.size)) to = o;
    if (to) { to.list.push(...S.list); to.squares.push(...S.squares); to.size += S.size; sectors.delete(S.name); } }
  for (const S of sectors.values()) { S.mesh = mesh(yield* geometry(yield* joining(S.list)), S.mat, `${S.name} far`); S.mesh.visible = false; const all = S.mesh.geometry.index.array.slice(); let o = 0; S.squares.forEach((q, i) => { q.far = { of: S, index: all.subarray(o, o += S.list[i].index.length) }; q.listed = true; }); S.stale = true; delete S.list; }
  const h = Glow.halos(halos), glow = halos.length ? mesh(yield* geometry({ position: h.position, corner: h.corner, power: h.power, index: h.index }), 'halo', 'glow') : null; if (glow) { glow.frustumCulled = false; glow.renderOrder = 5; }

  // what the card has not had yet is let through a few at a time, once `most` is given: left is what this frame may still take, and one alone may always go, however large. A thing let
  // through is drawn that once wherever it lies, or all that came in behind the eye would be sent together when it turns
  let left = Infinity, most = Infinity; const sent = new Set(), fresh = [];
  const send = (o) => { if (most === Infinity || sent.has(o)) return true; const G = o.geometry, n = Object.values(G.attributes).reduce((s, a) => s + a.array.byteLength, G.index.array.byteLength); if (left < most && n > left) return false; left -= Math.max(n, most / MOST); sent.add(o); if (o.frustumCulled) { o.frustumCulled = false; fresh.push(o); } return true; };
  const show = (q) => { if (q.near) q.near.visible = q.at === 'near'; };
  // WHAT IS HELD IS NOT DRAWN YET (hold): each square of land's things wait together until they may be seen (areas/arrive.js), so nothing beside a road comes in before the eye
  const hold = (wait) => { const by = new Map(); for (const q of squares.values()) { const c = q.box.getCenter(new THREE.Vector3()), k = `${Math.floor(c.x / TILE)} ${Math.floor(c.z / TILE)}`; if (!by.has(k)) by.set(k, []); by.get(k).push(q); q.held = true; }
    for (const list of by.values()) { const box = new THREE.Box3(); for (const q of list) box.union(q.box); const { center: { x, y, z }, radius: r } = box.getBoundingSphere(new THREE.Sphere()); wait({ x, y, z, r, near: r + CLOSE, box, small: true }, () => { for (const q of list) q.held = false; }); } };
  const holds = (eye, m) => { for (const q of squares.values()) if (q.held && q.box.distanceToPoint(eye) < m) return true; return false; };
  let reading = 0, closed = false; const read = async (q) => { const D = q.deep, g = q.near.geometry; D.state = 'coming'; reading++;
    try { const piece = await later.read(D.piece); if (closed) return; wake(g, piece); D.state = 'in'; D.since = 0; mayGo(g); } catch (e) { if (closed) return; D.state = 'lost'; console.error(`${q.near.name} is seen from afar only: ${e && e.message || e}`); } finally { reading--; } };
  const readNear = (eye) => { const want = []; for (const q of squares.values()) { const D = q.deep; if (!D) continue; const d = q.box.distanceToPoint(eye);
      if (D.state === 'out' && d < q.most + AHEAD) want.push([d - q.most, q]);
      else if (D.state === 'in') { if (q.at === 'near' || d < q.most + 2 * AHEAD) D.since = 0; else { const now = performance.now(); if (!D.since) D.since = now; else if (now - D.since > REST) { sleep(q.near.geometry); sent.delete(q.near); D.state = 'out'; } } } }
    if (want.length && reading < READS) for (const [, q] of want.sort((a, b) => a[0] - b[0]).slice(0, READS - reading)) read(q); };
  let owed = 0; const look = (eye, budget = Infinity) => { left = most = budget; owed = 0; for (const o of fresh.splice(0)) o.frustumCulled = true; if (later) readNear(eye);
    for (const q of squares.values()) { const d = q.box.distanceToPoint(eye), slack = (is) => (q.at === is ? 1.04 : 1); let at = q.held ? 'none' : q.near && d < q.most * slack('near') ? 'near' : q.far && d < (GONE[q.mat] || Infinity) * slack('far') ? 'far' : 'none';
      if (at === 'near' && q.deep && q.deep.state !== 'in') { if (q.deep.state !== 'lost') owed++; at = q.far && d < (GONE[q.mat] || Infinity) * slack('far') ? 'far' : 'none'; }
      if (at === q.at) continue; if (!(at === 'near' ? send(q.near) : at === 'none' || send(q.far.of.mesh))) owed++; else { if (q.far && (at === 'far' || q.at === 'far')) q.far.of.stale = true; q.at = at; show(q); } }
    // a sector's list is written, and sent, only from the first square that changed
    for (const S of sectors.values()) if (S.stale) { S.stale = false; const g = S.mesh.geometry, ix = g.index; let o = 0, from = -1; for (const q of S.squares) { const on = q.at === 'far'; if (from < 0 && on !== q.listed) from = o; q.listed = on; if (on) { if (from >= 0) ix.array.set(q.far.index, o); o += q.far.index.length; } }
      if (from >= 0 && from < o) { let to = o; for (const r of ix.updateRanges) { from = Math.min(from, r.start); to = Math.max(to, r.start + r.count); } ix.clearUpdateRanges(); ix.addUpdateRange(from, to - from); ix.needsUpdate = true; } g.setDrawRange(0, o); S.mesh.visible = o > 0; } };
  const night = (yes) => { if (glow) glow.visible = yes; };
  if (glow) glow.visible = false;
  return { group, look, hold, holds, night, whole: () => owed === 0, deep: () => { const n = { out: 0, coming: 0, in: 0, lost: 0 }; for (const q of squares.values()) if (q.deep) n[q.deep.state]++; return n; }, dispose: () => { closed = true; geos.forEach((g) => g.dispose()); } };
}

// ---- in the hub ----
// what a road wears until its lamps are known: no line, no lamp anywhere near
export const bare = (road, rows) => { const out = new Float32Array(4 * rows.length); for (let i = 0; i < rows.length; i++) out[4 * i + 1] = 1000; return out; };
export function openRoadside({ land, roads, basic, light, landMat, pics = null, skins = PLAIN, hubEdge = 0, thrown }) {   // hubEdge: as desert.js has it; the drive's kerb ends at the hub's gate
  const { U, haze, skin, lit, shadeOf } = light, dusk = smoothstep(0.35, 0.8, U.night).mul(POWER), warm = vec3(...Glow.COLOUR);
  const group = new THREE.Group(); group.name = 'desert-roadside'; let it = null, coat = null, gone = false, closed = false, stood = false;   // stood: all near the eye has come in once, and its shadows are drawn from then on
  const halfway = () => { if (gone) throw new Error('roadside: closed while it was built'); };

  function materials(open) {
    // toward the eye as the road is (landdraw.js roadLift), all but what must not be: aMark's second
    const place = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).mul(0.0006).add(0.04).mul(attribute('aMark', 'vec4').y), 0));
    coat = open({ basic, light, pics, place }); if (hubEdge > 0) coat.mats.stone.maskNode = clearOfGate(positionWorld, hubEdge); const adds = (m) => Object.assign(m, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    // a bridge's shadow: what the light there is with the bridge in its way, as a share of what it is without. On water only what lies under the mirror and the haze grows dark
    const shade = basic(); Object.assign(shade, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    const lie = attribute('aLie', 'vec2'); shade.positionNode = positionLocal.add(vec3(0, length(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.sub(cameraPosition)).mul(0.0006).add(0.05).mul(lie.x).mul(lie.y.mul(2).clamp(0, 1)), 0));   // over deep water only: on the cut between land and water it stays where it is, or from low down a gap shows there
    shade.colorNode = Fn(() => { const P = positionWorld, N = normalize(normalWorld), sh = shadeOf(P), k = BridgeShade.shadeNodes(P, vec3(U.toSun), { span: attribute('aSpan', 'vec4'), deck: attribute('aDeck', 'vec4'), under: attribute('aUnder', 'vec4') });
      const far = length(P.sub(cameraPosition)), left = lit(vec3(1), N, P, TSL.vec2(sh.x.mul(float(1).sub(k.sun)), sh.y.mul(float(1).sub(k.sky)))).div(lit(vec3(1), N, P, sh).max(1e-4)).clamp(0, 1);
      return TSL.mix(vec3(1), left, TSL.mix(float(1), float(0.7), lie.x.mul(smoothstep(0, 0.8, lie.y))).mul(float(1).sub(haze(P))).mul(smoothstep(BridgeShade.SEEN, BridgeShade.SEEN * 0.75, far))); })();
    const halo = adds(basic()), nodes = Glow.haloNodes(TSL); halo.vertexNode = nodes.vertex; halo.colorNode = Fn(() => warm.mul(nodes.shape).mul(dusk).mul(float(1).sub(haze(positionWorld))))();
    return { ...coat.mats, land: landMat, shade, halo };
  }
  // each length of road takes its own rows' lamps
  // It is only written here; what was written is sent with `lit` (below), or the roads would light up a length at a time
  function* dressTar(tar, dress, written) { for (const g of tar) for (const o of g.children) { const { road, row, across, mouth } = o.userData, a = o.geometry.attributes.aDress, d = dress.get(road); if (!a || !d) throw new Error(`roadside: ${road} cannot take its lamps`); if (mouth && mouth.meet) { dressMeet({ road, on: mouth.on, made: mouth.meet }, (name) => dress.get(name), a.array); Glow.lampsOver(mouth.meet, (k) => dress.get(k ? mouth.on : road), a.array); written.push(a); yield 'a road\'s lamps'; continue; } for (let i = 0; i < a.count; i++) { const k = 4 * (row + Math.floor(i / across)); a.array.set(d.subarray(k, k + 4), 4 * i); } written.push(a); yield 'a road\'s lamps'; } }

  const build = async ({ breathe = async () => {}, compile = async () => {}, tar = [], send = async () => {}, gathered = null, unseen = null, told = () => {}, lit: lamps = () => {} } = {}) => {   // told(heads): where the lamps shine from, known before they are lit. lit(heads): they are lit now
    const t0 = performance.now(), { openSkins, markOf = null } = typeof skins === 'function' ? { openSkins: skins } : skins, longest = { ms: 0, at: '' }; let from = t0;
    // the time runs from one frame let through to the next, over however many steps that is
    const rest = async (at) => { const ms = performance.now() - from; if (ms > longest.ms) Object.assign(longest, { ms, at }); await breathe(); halfway(); from = performance.now(); };
    const go = async (steps) => { for (;;) { const step = steps.next(); if (step.done) return step.value; if (performance.now() - from > SPELL) await rest(step.value); } };
    const beds = new Map(); for (const g of tar) for (const { userData: u } of g.children) if (u.bed) { beds.set(u.road, u.bed); delete u.bed; }
    let got = null; if (gathered) { try { got = await gathered; } catch (e) { console.error(`the roads' sides are worked out on the page: ${e && e.message || e}`); } halfway(); from = performance.now(); }
    if (!got) got = await go(gather({ land, roads, mark: markOf, beds })); await rest('the last road'); const mats = materials(openSkins); await rest('the skins'); if (coat.ready) await (typeof coat.ready === 'function' ? coat.ready() : coat.ready); if (coat.pics) await send(coat.pics); await breathe(); halfway(); from = performance.now();
    const made = await go(standing(got, mats)); it = made; await rest('the last mesh');
    thrown.fill(got.casts); await rest('the shadows');
    // one of each kind through the shaders before any is shown, or the first of its kind to come near would hold up a frame: the smallest, for the card is sent it whole
    const one = new THREE.Group(), kinds = new Map(), size = (o) => o.geometry.attributes.position.count; for (const o of made.group.children) if (o.geometry.index.array.length && (!kinds.has(o.material) || size(o) < size(kinds.get(o.material)))) kinds.set(o.material, o); for (const o of kinds.values()) { const c = new THREE.Mesh(o.geometry, o.material); c.renderOrder = o.renderOrder; one.add(c); }
    one.updateMatrixWorld(true); await compile(one); await breathe(); halfway(); from = performance.now(); const written = []; await go(dressTar(tar, got.dress, written)); await rest('the last road\'s lamps');
    api.heads = got.halos.map((h) => ({ ...h, power: h.power * POWER })); told(api.heads);
    // THE LAMPS ARE LIT TOGETHER, once they may be (unseen): their glow, their light on the road and on all that lies beside it. They are before every eye, so they wait as a ball round the whole land
    const light = async () => { group.add(made.group); group.updateMatrixWorld(true); freeze(group); lamps(api.heads); for (let i = 0; i < written.length; i++) { written[i].needsUpdate = true; if (i % 8 === 7) await breathe(); } };
    if (unseen) { made.hold(unseen); await unseen({ name: 'the street lamps', x: 0, y: 0, z: 0, r: 9000 }, light); } else await light(); halfway();
    api.info = { meshes: made.group.children.length, ms: Math.round(performance.now() - t0), longest: Math.round(longest.ms), at: longest.at, lamps: got.halos.length }; };
  const api = { group, build, info: null, heads: [], look: (eye) => { if (it && group.children.length) { it.look(eye, SEND); it.night(U.night.value > 0.35); if (!stood) stood = !it.holds(eye, SEEN); } }, get stood() { return stood; }, whole: () => !it || it.whole(), deep: () => it && it.deep(),
    dispose: () => { if (closed) return; closed = gone = true; if (it) it.dispose(); if (coat && coat.dispose) coat.dispose(); group.removeFromParent(); } };
  return api;
}

// ---- plain stand-ins, one flat colour each ----
export const PLAIN = ({ basic, light: { lit, fog }, place }) => {
  const mark = attribute('aMark', 'vec4'), flat = (colour, more = {}) => { const m = basic(); m.positionNode = place; Object.assign(m, more); m.colorNode = Fn(() => { const P = positionWorld, c = vec3(...colour).mul(float(1).sub(mark.x)); return fog(lit(c, normalize(normalWorld), P), P); })(); return m; };
  return { mats: { steel: flat([0.36, 0.36, 0.35]), concrete: flat([0.42, 0.39, 0.35]), stone: flat([0.47, 0.33, 0.24]), net: flat([0.16, 0.11, 0.08], { side: THREE.DoubleSide }), sheet: flat([0.5, 0.45, 0.3]), lens: flat([0.9, 0.85, 0.7]) }, ready: null, dispose() {} };
};
