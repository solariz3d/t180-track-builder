// smallmap.js: THE WORLD SMALL ENOUGH TO LIE UNDER THE BUILDER'S ROAD, ALL OF IT AT ONCE: every place, road, wire and large tree where it stands in the game, in plain colours, with no small things. Made by the game's own writer, out of
// the very shapes a car hits there (worldwrite.js metOf), so that what is clear of a road here is clear of it there. tools/world-ac.cjs --small writes it; app/preview/smallview.js draws it.
//
//   gather(w)                      an async generator of { name, kinds: [[kind, [piece]]], lines, spots }: w is worldwhole.js openWhole's. A piece has its `colour`, linear. lines: [x, y, z, x, y, z, ...], two ends a piece of wire
//   landOf(land, S, open, points)  what the land itself has to be told, for the builder draws it from the app's own land file, by the same points the game's land is hit by: { lower: [tile, point, cm, ...], holes: [tile, ...], pieces }:
//                                  so much lower under the roads; the tiles with a mouth in them, which are drawn from here
//   thinned(group)                 -> [level]: the group's triangles from LEVELS' first to its last, each { positions, indices, colours (one a point, 565) }
//   openPack()                     { add(name, levels, kind), wires(lines), bytes(more), size }     the file, before it is pressed: see below. app/preview/smallfile.js opens it, in the page and in node
//   lay(folder, bytes)             pressed and cut in parts, with small.json, which names them
'use strict';
const WRITE = require('./worldwrite.js'), PLACE = require('./worldplace.js'), LAND = require('./worldland.js'), THIN = require('./worldthin.js');

const TAR = [0.17, 0.15, 0.13], EARTH = [0.475, 0.28, 0.17], SAND = [0.58, 0.34, 0.2], WATER = [0.05, 0.12, 0.14], LEAF = [0.09, 0.13, 0.045];   // linear
const LOOSE = 1, TREE = 2.5, CLUMP = 2.2;   // m: a heap of things smaller than this every way is left out; so high over the land must leaves be to be a tree's; how wide a clump a crown is made of

const colourOf = (p, table) => (p.verge ? SAND : p.materialKey === 'road' ? (p.what === 'earth' ? EARTH : TAR) : /^yard-/.test(p.materialKey) ? (/^yard-earth/.test(p.materialKey) ? EARTH : TAR) : p.materialKey === 'water' ? WATER : (WRITE.colourOf(p.materialKey.replace(/\+clear/, ''), table) || { colour: WRITE.GREY }).colour);
const slim = (p, table) => ({ positions: p.positions, indices: p.indices, materialKey: p.materialKey, what: p.what, both: !!p.both, colour: colourOf(p, table), ...(p.verge ? { verge: true } : {}) });

// THE CROWNS of large trees, out of all their leaves: a leaf stops no car, and thousands of them are what a tree weighs. Where leaves lie close together there is a clump, a ball of eight sides as wide as they reach
function crowns(leaves, at) {
  const cells = new Map(); for (const p of leaves) { const { positions: P, indices: I } = p; for (let t = 0; t < I.length; t += 3) { const c = [0, 1, 2].map((k) => (P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3), key = c.map((v) => Math.floor(v / CLUMP)).join(); let q = cells.get(key); if (!q) cells.set(key, q = { lo: [...c], hi: [...c], n: 0, colour: [0, 0, 0] }); q.n++; for (let k = 0; k < 3; k++) { if (c[k] < q.lo[k]) q.lo[k] = c[k]; if (c[k] > q.hi[k]) q.hi[k] = c[k]; q.colour[k] += p.colour[k]; } } }
  const by = new Map(); for (const { lo, hi, n, colour } of cells.values()) { const m = lo.map((v, k) => (v + hi[k]) / 2), r = lo.map((v, k) => Math.max(0.15, (hi[k] - v) / 2)); if (n < 4 || m[1] - at(m[0], m[2]) < TREE) continue; const c = colour.map((v) => Math.round(v / n * 40) / 40), key = c.join(); let g = by.get(key); if (!g) by.set(key, g = { P: [], I: [], c }); const v = g.P.length / 3;
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) g.P.push(m[0] + 1.2 * x * r[0], m[1] + 1.2 * y * r[1], m[2] + 1.2 * z * r[2]); for (const [a, b, c2] of [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]]) g.I.push(v + a, v + b, v + c2); }
  return [...by.values()].map(({ P, I, c }) => ({ positions: Float32Array.from(P), indices: Uint32Array.from(I), materialKey: 'crown', what: 'crown', both: false, colour: c.some((v) => v > 0) ? c : LEAF }));
}
const isLeaf = (p) => p.leafy || p.leafCut !== undefined || /leaf|leaves|plant|palm|green|frond/i.test(`${p.is || ''} ${p.what || ''}`), OUT = /sign|litter|pebble|bush|grass|weed/i;

async function* gather(w) {
  const table = {}, at = (x, z) => w.land.at(x, z);
  for await (const { name, pieces, spots = [], other = [], soft = [] } of WRITE.metOf(w, { table })) {
    const own = (l) => l.map((p) => slim(p, table)), tree = crowns(own(soft.filter((p) => p.materialKey !== 'water' && isLeaf(p) && !OUT.test(p.what || ''))), at), wet = own(soft.filter((p) => p.materialKey === 'water'));
    // (what no car comes to is drawn all the same: the upper floors, the roofs)
    yield { name, kinds: WRITE.hitKinds(pieces.map((p) => ({ ...slim(p, table), ...(p.earth ? { earth: true } : {}) }))), rest: own(other), soft: [...tree, ...wet], spots };
  }
  // the desert's own trees, and the wires, which the hub draws as lines
  for (const o of w.rest) if (/^wild-joshua/.test(o.name || '')) { const l = PLACE.piecesOf(w.read(o, { table, far: true, d: 330 })).map((p) => ({ ...slim(p, table), wood: p.wood, leafy: p.leafy })); yield { name: `TREES_${o.name.replace(/\W/g, '_')}`, kinds: [], rest: l.filter((p) => p.wood), soft: crowns(l.filter((p) => !p.wood), at), spots: [] }; }
  const lines = []; w.scene.traverse((o) => { if (!o.isLine || !o.material || o.material.name !== 'wires') return; o.updateWorldMatrix(true, false); const P = o.geometry.attributes.position, v = new w.W.THREE.Vector3(); for (let i = 0; i < P.count; i++) lines.push(...v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray()); });
  if (!lines.length) throw new Error('smallmap: no wire hangs in this world'); yield { name: 'WIRES', kinds: [], rest: [], soft: [], lines: Float32Array.from(lines), spots: [] };
}

function landOf(land, S, open, points) {
  const low = LAND.lowered(land, points), lower = [], holes = [], pieces = [];
  land.tiles.forEach((t, k) => { const l = low.get(t); if (t.keep === 'all') { const { hit } = LAND.tileMeshes(land, t, S, { open, lower: l, hitOnly: true }); holes.push(k); pieces.push({ positions: hit.positions, indices: Uint32Array.from(hit.indices), materialKey: 'land', what: 'land', both: false, colour: SAND }); } else if (l) l.forEach((v, i) => { if (v > 0) lower.push(k, i, Math.ceil(v * 100 - 1e-6)); }); });
  return { lower, holes, pieces };
}

// ---- fewer triangles, in LEVELS copies ----
// from: m from which a copy is shown; the first is what a car hits, within worldthin.js BOUNDS (what tyres and the upper floors may be off more is OFTEN and UPPER); a coarser one is about a dot off where it comes in. least: what is shorter than this every way is not in it
const OFTEN = { road: 0.005, slope: 1 / 100, edge: 0.005, top: 0.03, stiff: 0.5 }, UPPER = { road: 0.03, slope: 0.1, edge: 0.03, top: 0.05, wall: 0.05, speck: 0.3 };
const LEVELS = [{ from: 0 }, { from: 260, least: 0.8, bounds: { road: 0.12, slope: 0.3, edge: 0.12, top: 0.2, wall: 0.2, turn: 0.3, rubber: 0.25, stiff: 0.2, small: 3, speck: 0.8 } }, { from: 1100, least: 3, bounds: { road: 0.6, slope: 1, edge: 0.6, top: 0.9, wall: 0.9, turn: 0, rubber: 0.9, stiff: 0, small: 12, speck: 3 } }];
const OWN = 1;   // the colour that stands for the ground's own, out of the picture of it
const linear565 = (c) => { if (c.every((v, k) => v === SAND[k])) return OWN; const v = c.map((q) => { const l = Math.max(0, Math.min(1, q)); return l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055; }); return Math.round(v[0] * 31) << 11 | Math.round(v[1] * 63) << 5 | Math.round(v[2] * 31); };

// SMALL THINGS GO: what hangs together by its corners is a body; bodies shorter than LOOSE that lie by one another are a heap, and a heap that is itself no larger, or lies flat on the ground, is left out. (So a wall of tyres stays, and a tyre goes)
function loosened(kinds, least = LOOSE) {
  const list = kinds.flatMap(([, l]) => l), ids = new Map(), up = [], root = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; }, own = list.map(({ positions: P }) => { const o = new Int32Array(P.length / 3); for (let i = 0; i < o.length; i++) { const k = `${P[3 * i]},${P[3 * i + 1]},${P[3 * i + 2]}`; let v = ids.get(k); if (v === undefined) { ids.set(k, v = up.length); up.push(v); } o[i] = v; } return o; }); ids.clear();
  list.forEach(({ indices: I }, q) => { for (let t = 0; t < I.length; t += 3) { const r = root(own[q][I[t]]); up[root(own[q][I[t + 1]])] = r; up[root(own[q][I[t + 2]])] = r; } });
  const box = new Map(); list.forEach(({ positions: P }, q) => { for (let i = 0; i < own[q].length; i++) { const r = root(own[q][i]); let b = box.get(r); if (!b) box.set(r, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]); for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], P[3 * i + k]); b[3 + k] = Math.max(b[3 + k], P[3 * i + k]); } } });
  const long = (b) => Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]), cells = new Map(), heap = new Map(), head = (r) => { while (heap.get(r) !== r) r = heap.get(r); return r; }; for (const [r, b] of box) if (long(b) < least) { heap.set(r, r); for (let i = Math.floor(2 * b[0]); i <= Math.floor(2 * b[3]); i++) for (let j = Math.floor(2 * b[1]); j <= Math.floor(2 * b[4]); j++) for (let k = Math.floor(2 * b[2]); k <= Math.floor(2 * b[5]); k++) { const c = `${i},${j},${k}`, o = cells.get(c); if (o === undefined) cells.set(c, r); else { const a = head(o), d = head(r); if (a !== d) heap.set(d, a); } } }
  const whole = new Map(); for (const r of heap.keys()) { const h = head(r), b = box.get(r), w = whole.get(h); whole.set(h, w ? w.map((v, k) => (k < 3 ? Math.min(v, b[k]) : Math.max(v, b[k]))) : [...b]); } const gone = (r) => { if (!heap.has(r)) return false; const b = whole.get(head(r)); return long(b) < least || b[4] - b[1] < 0.35; };
  let n = 0; return kinds.map(([kind, l]) => [kind, l.map((p) => { const o = own[n++], I = p.indices, out = []; for (let t = 0; t < I.length; t += 3) if (!gone(root(o[I[t]]))) out.push(I[t], I[t + 1], I[t + 2]); return { ...p, indices: Uint32Array.from(out) }; }).filter((p) => p.indices.length)]);
}

// one list of points and triangles out of pieces: a point is one with another of the same place and colour
function joined(pieces) {
  const ids = new Map(), P = [], C = [], I = []; for (const p of pieces) { const c = linear565(p.colour), own = new Int32Array(p.positions.length / 3).fill(-1); for (const v of p.indices) { if (own[v] < 0) { const x = p.positions[3 * v], y = p.positions[3 * v + 1], z = p.positions[3 * v + 2], k = `${Math.round(x * 128)},${Math.round(y * 128)},${Math.round(z * 128)},${c}`; let id = ids.get(k); if (id === undefined) { ids.set(k, id = C.length); P.push(x, y, z); C.push(c); } own[v] = id; } I.push(own[v]); } }
  const out = []; for (let t = 0; t < I.length; t += 3) if (I[t] !== I[t + 1] && I[t + 1] !== I[t + 2] && I[t] !== I[t + 2]) out.push(I[t], I[t + 1], I[t + 2]); return { positions: Float64Array.from(P), colours: Uint16Array.from(C), indices: Uint32Array.from(out) };
}
function thinned({ name, kinds, rest = [], soft = [] }) {
  // (a road and the sand beside it are kinds apart, or a flat triangle would grow over the line between them in the one's colour)
  kinds = kinds.flatMap(([kind, l]) => [[kind, l.filter((p) => !p.verge)], [kind, l.filter((p) => p.verge)]].filter(([, own]) => own.length));
  const flat = (k) => k.flatMap(([, l]) => l); let hit = loosened(THIN.thinned(kinds, { bounds: OFTEN })), high = rest.length ? loosened(THIN.thinned(WRITE.hitKinds(rest), { bounds: UPPER })) : [];
  return LEVELS.map(({ bounds, least }, i) => { if (i) { hit = loosened(THIN.thinned(hit, { bounds }), least); if (high.length) high = loosened(THIN.thinned(high, { bounds }), least); } return joined([...flat(hit), ...flat(high), ...soft]); });
}

// ---- the file ----
// All of it is pressed with gzip and cut in parts, for no file that is pushed may be 10 MB. Opened: 'T180SMALL2' and two bytes, the length of what follows as text (JSON, padded to 4), and then its arrays, where the text says.
//   chunks   ROW numbers each, 64 bits: which copy, which square, what (KIND), its corner x, y, z and the metres a step, first point, points, first number of its triangles, how many, and its box
//   points   x, y, z in steps from the corner, and the colour (565): 16 bits each. Kept as what each differs by from the one before, the low bytes first and then the high ones, a number after the other: so it is pressed to less than half
//   index    a triangle's points, 16 bits, counted back from the newest point there is so far (that one is 1), 0 for one more; kept the same way
const CELL = 480, FULL = 65000, ROW = 17, KIND = { thing: 0, land: 1, road: 2 }, STEP = 1 / 128, PART = 9.5e6;
const planes = (a) => { const o = new Uint8Array(2 * a.length); for (let i = 0; i < a.length; i++) { o[i] = a[i] & 255; o[a.length + i] = a[i] >> 8; } return o; };
function openPack() {
  const chunks = [], points = [], index = [], lines = []; let nP = 0, nI = 0;
  const put = (level, square, kind, P, C, tris) => { const ids = new Map(), order = [], ix = new Uint16Array(tris.length); let top = 0; tris.forEach((v, i) => { const id = ids.get(v); if (id === undefined) { ids.set(v, top++); order.push(v); ix[i] = 0; } else ix[i] = top - id; });
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const v of order) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[3 * v + k]); hi[k] = Math.max(hi[k], P[3 * v + k]); }
    let step = STEP; while (Math.max(...hi.map((v, k) => v - lo[k])) / step > 65000) step *= 2; const at = lo.map((v) => Math.floor(v / step) * step), four = [0, 1, 2, 3].map(() => new Uint16Array(order.length)), was = [0, 0, 0, 0]; order.forEach((v, i) => { for (let k = 0; k < 4; k++) { const n = k < 3 ? Math.round((P[3 * v + k] - at[k]) / step) : C[v]; four[k][i] = (n - was[k]) & 65535; was[k] = n; } });
    chunks.push(level, square, kind, ...at, step, nP, order.length, nI, ix.length, ...lo, ...hi); points.push(four); index.push(ix); nP += order.length; nI += ix.length; };
  return {
    // (of the roads the strip of sand beside them is no road: where the two lie level, the road is to be seen)
    add(name, levels, kind = KIND.thing) { levels.forEach(({ positions: P, colours: C, indices: I }, level) => { const by = new Map(); for (let t = 0; t < I.length; t += 3) { const [x, z] = [0, 2].map((k) => Math.floor((P[3 * I[t] + k] + P[3 * I[t + 1] + k] + P[3 * I[t + 2] + k]) / 3 / CELL) + 64), k = (128 * z + x) * 4 + (kind === KIND.road && C[I[t]] === OWN ? KIND.thing : kind); let l = by.get(k); if (!l) by.set(k, l = []); l.push(t); }
      for (const [key, l] of by) { const square = key >> 2, kind = key & 3; let tris = [], seen = new Set(); for (const t of l) { if (seen.size > FULL) { put(level, square, kind, P, C, tris); tris = []; seen = new Set(); } for (let k = 0; k < 3; k++) { tris.push(I[t + k]); seen.add(I[t + k]); } } if (tris.length) put(level, square, kind, P, C, tris); } }); },
    wires(l) { for (const v of l) lines.push(v); },
    bytes({ lower = [], holes = [], ground = new Uint8Array(0), ...more } = {}) {
      const all = (k) => { const o = new Uint16Array(nP); let at = 0; for (const f of points) { o.set(f[k], at); at += f[k].length; } return planes(o); }, ix = new Uint16Array(nI); { let at = 0; for (const a of index) { ix.set(a, at); at += a.length; } } const low = [0, 1, 2].map((k) => planes(Uint16Array.from({ length: lower.length / 3 }, (_, i) => (k === 1 && i && lower[3 * i] === lower[3 * i - 3] ? lower[3 * i + 1] - lower[3 * i - 2] : lower[3 * i + k]) & 65535)));
      const arrays = { chunks: Float64Array.from(chunks), x: all(0), y: all(1), z: all(2), colour: all(3), index: planes(ix), lines: Float32Array.from(lines), lowTile: low[0], lowPoint: low[1], lowBy: low[2], holes: Uint16Array.from(holes), ground }, where = {}; let at = 0; for (const [k, a] of Object.entries(arrays)) { where[k] = [at, a.byteLength]; at += (a.byteLength + 7) & ~7; }
      let head = JSON.stringify({ ...more, levels: LEVELS.map((l) => l.from), row: ROW, points: nP, index: nI, where }); while ((16 + Buffer.byteLength(head)) % 8) head += ' '; const h = Buffer.from(head), out = Buffer.alloc(16 + h.length + at); out.write('T180SMALL2', 0, 'latin1'); out.writeUInt32LE(h.length, 12); h.copy(out, 16); for (const [k, a] of Object.entries(arrays)) Buffer.from(a.buffer, a.byteOffset, a.byteLength).copy(out, 16 + h.length + where[k][0]); return out; },
    get size() { return { chunks: chunks.length / ROW, points: nP, triangles: nI / 3 }; },
  };
}
// pressed, in parts, with a page that names them
function lay(folder, bytes) {
  const fs = require('node:fs'), path = require('node:path'), pressed = require('node:zlib').gzipSync(bytes, { level: 9 }), n = Math.ceil(pressed.length / PART), size = Math.ceil(pressed.length / n), files = []; fs.mkdirSync(folder, { recursive: true }); for (const f of fs.readdirSync(folder)) if (/^small_\d+\.bin$/.test(f)) fs.unlinkSync(path.join(folder, f));
  for (let i = 0; i < n; i++) { files.push(`small_${i + 1}.bin`); fs.writeFileSync(path.join(folder, files[i]), pressed.subarray(i * size, (i + 1) * size)); } fs.writeFileSync(path.join(folder, 'small.json'), JSON.stringify({ files, bytes: bytes.length, pressed: pressed.length }) + '\n'); return { files, bytes: bytes.length, pressed: pressed.length };
}

// THE GROUND'S COLOURS, seen from above: the paint the game's land is given (worldskin.js), `side` dots each way over all of it, z growing downward. In blocks, with its smaller copies
async function groundPicture(land, side = 2048) {
  const SKIN = require('./worldskin.js'), { encodeDds } = require('../texture/dds.js'), { packDds } = require('./worldpictures.js'), HALF = 7680, dot = 2 * HALF / side, V = land.TILE_N + 1, where = new Map(); for (const t of land.tiles) for (let j = Math.floor(t.z0 / 160); j * 160 < t.z0 + t.size; j++) for (let i = Math.floor(t.x0 / 160); i * 160 < t.x0 + t.size; i++) where.set(1000 * j + i, t);
  const at = (u, v) => { const x = (u - 0.5) * 2 * HALF, z = (0.5 - v) * 2 * HALF, t = where.get(1000 * Math.floor(z / 160) + Math.floor(x / 160)), k = 2 * (Math.min(V - 1, Math.round((z - t.z0) / t.step)) * V + Math.min(V - 1, Math.round((x - t.x0) / t.step))); return { x, y: land.at(x, z), z, n: land.normalAt(x, z, dot / 2), cover: t.cover ? [t.cover[k] / 255, t.cover[k + 1] / 255] : [0, 0] }; };
  const { bytes } = packDds(encodeDds(SKIN.bake({ width: side, height: side, at, dot, maskEvery: 4 }).base)), copies = Math.max(1, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length).readUInt32LE(28)); return { bytes: Uint8Array.from(bytes.subarray(148)), side, copies };
}
// ---- all of it, out of a world that stands (worldwhole.js openWhole's w) and its land ----
async function write(w, { land, S, open, folder, say = () => {} }) {
  const pack = openPack(), low = WRITE.tarPoints(w), told = []; for await (const g of gather(w)) { for (const v of g.spots) low.push(v); if (g.lines) { pack.wires(g.lines); continue; } const levels = thinned(g); pack.add(g.name, levels, g.name === 'ROADS' ? KIND.road : KIND.thing); told.push({ name: g.name, triangles: levels.map((l) => l.indices.length / 3) }); say(`the small map: ${g.name}, ${levels.map((l) => l.indices.length / 3).join(', ')} triangles`); }
  const L = landOf(land, S, open, low); pack.add('LAND', [joined(L.pieces)], KIND.land); const picture = await groundPicture(land), r = lay(folder, pack.bytes({ lower: L.lower, holes: L.holes, ground: picture.bytes, picture: { side: picture.side, copies: picture.copies } })); say(`the small map: ${JSON.stringify({ ...pack.size, ...r })}`); return { ...pack.size, ...r, told };
}

module.exports = { groundPicture, write, gather, landOf, crowns, loosened, joined, thinned, openPack, lay, KIND, LEVELS, ROW, CELL, TAR, EARTH, SAND, LOOSE };
