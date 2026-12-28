// worldshapes.js: WHAT STANDS MANY TIMES, WRITTEN ONCE, WITH A LIST OF WHERE IT STANDS. The builders of the world stand a tree, a bush or a pump from a list of places (worldplace.js); written out, each copy is all its points
// again. Here the copies are taken out of the world's own files and the shape goes into one file with its near and far versions, and beside it the list.
//
//   openShapes({ worth })     -> shapes, for one world. worldwrite.js sceneSteps takes it as `shapes`; without it the world is written as ever
//     shapes.whole(pieces, cut)      pieces through a step that cuts them (worldcover.js, worldjoins.js), and afterwards every triangle still says of which copy it is
//     shapes.take(file, group, colourOf)   the group ({ name, steps }) without the copies that are kept here from now on
//     shapes.scene(name, { dress, sceneOf, stepped, bothSides, grey })   the one file of all shapes: a node for each, named as in the list
//     shapes.lists()                 after scene, which says where each paint lies -> { index, rows: Float32Array }     index: shapes.json; rows: shapes.bin, ROW numbers a copy
//     shapes.kept(), shapes.add(it)  all that was taken, as plain data, and the same given to another store: a world written in parts, each by a program of its own, has its shapes put together from what the parts kept
//   putBack(row, v)           a point of the shape's file, where a copy has it: at + turn applied to (size * v)
//
// A COPY IS A PLACE, A TURN AND A SIZE each way of the shape's own. Nearly everything has one size all ways, and that a script, the patch's settings and its trees can all give; where a few forms are stretched (posts of two
// heights) each is a shape of its own. Only where every copy is stretched its own way (the desert's bushes) do its three sizes differ, and the index says so. What is mirrored is a shape of its own. Every copy is held against the shape point by point before it is taken: one that is cut another way, or lies farther than OFF from where the list would put it, stays written out.
// WHAT STAYS WRITTEN OUT ALWAYS: what looks as the ground it stands in does (rock in the land's beds, bare sand), marks on the ground, water, roads.
// WHERE NEAR AND FAR MEET. A copy measures its own distance, a square of the world its middle's. So where the next version is not a copy of the list, the copy stays until that square is there wherever in it the copy stands.
'use strict';
const crypto = require('node:crypto'), { coarser } = require('./worldcoarse.js'), TWIGS = require('./worldsprig.js');
const ROW = 13, COLUMNS = ['x', 'y', 'z', 'turn x', 'turn y', 'turn z', 'turn w', 'size x', 'size y', 'size z', 'sky', 'paint u', 'paint v'], OFF = 0.003, FACES = 0.998, UVS = 2e-4;   // m: a point of the world has a millimetre at most, 8 km out; the cosine two normals may differ by; of a picture
const FAR_END = 20000, CARRIED = ['lap', 'wear', 'homeL', 'homeT', 'hue'], OWN = ['materialKey', 'is', 'both', 'clear', 'sheet', 'order', 'leafy', 'wood', 'leafCut', 'made', 'lit', 'reach', 'twigs'];
// worth: copies in a file; bytes a copy, so that a draw of its own is paid for; bytes saved in a file; and how open its place is to the sky at least: the soft dark is in the points, and a copy has none, so in a canyon it would shine. Of the desert's plants 2 in 100 stand where less than 0.7 is seen: they stay written out
const WORTH = { copies: 3, each: 4000, saved: 400000, sky: 0.7 };
const MANY = 8, ALMOST = 0.002, SQUARE = 240;   // forms among one thing's copies; a stretch nobody calls one; m: the squares the rows are sorted by
const POINT = 44, CORNER = 2;

// ---- turn and size out of a matrix ----
const T = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], mul = (a, b) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[3 * r + c] = a[3 * r] * b[c] + a[3 * r + 1] * b[3 + c] + a[3 * r + 2] * b[6 + c]; return o; };
const det = (m) => m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
const inverse = (m) => { const d = det(m); return [m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4], m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5], m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3]].map((v) => v / d); };
// a matrix's nine numbers, row by row -> { turn (a proper rotation), size, form }: m = size * turn * form. form: what is stretched or mirrored, the same for every plain copy
function apart(m) {
  const d = det(m); if (!(Math.abs(d) > 1e-15)) return null; const size = Math.cbrt(Math.abs(d)); let R = m.map((v) => v / size); for (let i = 0; i < 40; i++) { const q = T(inverse(R)), next = R.map((v, k) => (v + q[k]) / 2), off = Math.max(...next.map((v, k) => Math.abs(v - R[k]))); R = next; if (off < 1e-13) break; }
  if (d < 0) R = R.map((v) => -v); return { turn: R, size, form: mul(T(R), m).map((v) => v / size) };
}
function quat(R) {
  const t = R[0] + R[4] + R[8]; let q; if (t > 0) { const s = 2 * Math.sqrt(t + 1); q = [(R[7] - R[5]) / s, (R[2] - R[6]) / s, (R[3] - R[1]) / s, s / 4]; } else if (R[0] > R[4] && R[0] > R[8]) { const s = 2 * Math.sqrt(1 + R[0] - R[4] - R[8]); q = [s / 4, (R[1] + R[3]) / s, (R[2] + R[6]) / s, (R[7] - R[5]) / s]; } else if (R[4] > R[8]) { const s = 2 * Math.sqrt(1 + R[4] - R[0] - R[8]); q = [(R[1] + R[3]) / s, s / 4, (R[5] + R[7]) / s, (R[2] - R[6]) / s]; } else { const s = 2 * Math.sqrt(1 + R[8] - R[0] - R[4]); q = [(R[2] + R[6]) / s, (R[5] + R[7]) / s, s / 4, (R[3] - R[1]) / s]; }
  const l = Math.hypot(...q) * (q[3] < 0 ? -1 : 1); return q.map((v) => v / l);
}
const unquat = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const straight = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const by3 = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];
function putBack(row, v) { const q = by3(unquat([row[3], row[4], row[5], row[6]]), v.map((c, k) => c * row[7 + k])); return [0, 1, 2].map((k) => row[k] + q[k]); }

const hashOf = (...parts) => { const h = crypto.createHash('md5'); for (const p of parts) h.update(typeof p === 'string' ? p : Buffer.from(p.buffer, p.byteOffset, p.byteLength)); return h.digest('base64'); };
// (what has pictures of its own is one shape in every paint: a paint is where its uvs lie, worldbaked.js wear)
const paintKey = (m) => m.paint.map((v) => v.toFixed(4)).join(), alikeMade = (m) => m && [m.sheet, m.lit, m.paint[3] >= 0.001, m.own ? 'own' : paintKey(m), m.paint[3] >= 0.001 || m.paint.slice(0, 3).every((v) => Math.abs(v - 1) <= 0.15)];   // (the last: whether a copy without paint wears the sheet's other picture, worldbaked.js wear)
const saidOf = (p) => OWN.map((k) => (p[k] === undefined || (p.made && k === 'materialKey') ? '' : JSON.stringify(p.made && k === 'made' ? alikeMade(p.made) : p[k]))).join('|') + `|${p.print ? p.print.what : ''}`;
// what looks as its place does, or lies on it: never kept as a copy
const ofItsPlace = (p) => !!(p.mark || p.yard || p.lap || p.earth || p.print || /^(water|road)/.test(p.materialKey));

function openShapes({ worth = {}, sky = () => 1, staysOut = () => false, solid = () => false } = {}) {
  const W = { ...WORTH, ...worth }, kept = new Map(), stayed = new Map(), files = new Set();
  const stay = (why, bytes) => stayed.set(why, (stayed.get(why) || 0) + bytes);

  const colours = new Map();
  // the number of its copy goes with every point, as one of the numbers a cut carries along and this piece does not use itself
  function whole(pieces, cut) {
    if (!pieces.some((p) => p.stands)) return cut(pieces); const marked = pieces.map((p) => { if (!p.stands) return p; const free = CARRIED.find((k) => !p[k]), n = p.positions.length / 3, own = new Float32Array(4 * n); if (!free) throw new Error(`worldshapes: ${p.what} has no number free`); for (let i = 0; i < n; i++) own.fill(Math.floor(i / p.stands.nv), 4 * i, 4 * i + 4); return { ...p, [free]: own, stands: { ...p.stands, free } }; });
    return cut(marked).map((p) => { if (!p.stands || !p.stands.free) return p; const { free, ...stands } = p.stands, own = p[free], whose = new Uint32Array(p.indices.length / 3); for (let t = 0; t < whose.length; t++) whose[t] = Math.round(own[4 * p.indices[3 * t]]); const { [free]: _, ...rest } = p; return { ...rest, stands: { ...stands, whose } }; });
  }

  // every copy of a family (the pieces that stand by one list, over all steps) as { form, turn, size, at } and its triangles in each piece
  function trianglesOf({ indices: I, stands: { nv, at, whose } }) {
    const n = at.length, nt = I.length / 3, first = new Uint32Array(n + 1), of = whose ? (t) => whose[t] : (t) => Math.floor(I[3 * t] / nv); for (let t = 0; t < nt; t++) first[of(t) + 1]++; for (let i = 0; i < n; i++) first[i + 1] += first[i]; const next = first.slice(), list = new Uint32Array(nt); for (let t = 0; t < nt; t++) list[next[of(t)]++] = t; return { first, list, of };
  }
  // a copy's own part of a piece in the shape's own frame: at the origin, unturned, size 1
  function shapeOf(p, tris, i, how) {
    const { stands: { nv, local } } = p, I = p.indices, ids = new Map(), from = [], indices = new Uint32Array(3 * (tris.first[i + 1] - tris.first[i])), back = T(how.turn); let o = 0; for (let k = tris.first[i]; k < tris.first[i + 1]; k++) for (let c = 0; c < 3; c++) { const v = I[3 * tris.list[k] + c]; let id = ids.get(v); if (id === undefined) { ids.set(v, id = from.length); from.push(v); } indices[o++] = id; }
    const n = from.length, positions = new Float32Array(3 * n), normals = new Float32Array(3 * n), uvs = new Float32Array(2 * n), P = p.positions, N = p.normals, plain = local && !p.print; let exact = plain;
    // from the builder's own shape where the copy is that and nothing else: the world's points have lost what lies under a millimetre
    if (plain) for (const v of from) { if (v >= nv * p.stands.at.length) continue; const l = v - nv * i, q = by3(how.turn, by3(how.form, [local[3 * l], local[3 * l + 1], local[3 * l + 2]]).map((v, c) => v * how.size[c])); for (let c = 0; c < 3; c++) if (Math.abs(how.at[c] + q[c] - P[3 * v + c]) > OFF) exact = false; }
    from.forEach((v, j) => { const l = v - nv * i, q = exact && l >= 0 && l < nv ? by3(how.form, [local[3 * l], local[3 * l + 1], local[3 * l + 2]]) : by3(back, [0, 1, 2].map((c) => P[3 * v + c] - how.at[c])).map((x, c) => x / how.size[c]), m = straight(by3(back, [N[3 * v], N[3 * v + 1], N[3 * v + 2]]).map((x, c) => x * how.size[c])); positions.set(q, 3 * j); normals.set(m, 3 * j); uvs[2 * j] = p.uvs[2 * v]; uvs[2 * j + 1] = p.uvs[2 * v + 1]; });
    const out = { positions, normals, uvs, indices, what: p.what }; for (const k of [...OWN, 'print']) if (p[k] !== undefined) out[k] = p[k]; for (const k of [...CARRIED, 'told']) if (p[k]) { const w = p[k].length / (P.length / 3), a = new Float32Array(w * n); from.forEach((v, j) => { for (let c = 0; c < w; c++) a[w * j + c] = p[k][w * v + c]; }); out[k] = a; } return out;
  }
  // how far the farthest point of a copy lies from where the shape would put it; Infinity where it is another shape
  function farOff(s, p, tris, i, how) {
    const I = p.indices, P = p.positions, N = p.normals, U = p.uvs, a = tris.first[i], b = tris.first[i + 1], S = s.indices; if (3 * (b - a) !== S.length) return Infinity; const R = how.turn, [zx, zy, zz] = how.size, plain = zx === zy && zy === zz, [X, Y, Z] = how.at; let most = 0;
    for (let k = a, o = 0; k < b; k++) for (let c = 0; c < 3; c++, o++) { const v = I[3 * tris.list[k] + c], w = S[o], x = s.positions[3 * w] * zx, y = s.positions[3 * w + 1] * zy, q = s.positions[3 * w + 2] * zz, dx = X + R[0] * x + R[1] * y + R[2] * q - P[3 * v], dy = Y + R[3] * x + R[4] * y + R[5] * q - P[3 * v + 1], dz = Z + R[6] * x + R[7] * y + R[8] * q - P[3 * v + 2], d = dx * dx + dy * dy + dz * dz; if (d > most) { most = d; if (most > OFF * OFF) return Infinity; }
      let nx = s.normals[3 * w], ny = s.normals[3 * w + 1], nz = s.normals[3 * w + 2]; if (!plain) { nx /= zx; ny /= zy; nz /= zz; const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; } if ((R[0] * nx + R[1] * ny + R[2] * nz) * N[3 * v] + (R[3] * nx + R[4] * ny + R[5] * nz) * N[3 * v + 1] + (R[6] * nx + R[7] * ny + R[8] * nz) * N[3 * v + 2] < FACES) return Infinity; if (Math.abs(s.uvs[2 * w] - U[2 * v]) > UVS || Math.abs(s.uvs[2 * w + 1] - U[2 * v + 1]) > UVS) return Infinity; }
    return Math.sqrt(most);
  }
  const bytesOf = (s) => (s.both ? 2 : 1) * (s.positions.length / 3 * POINT + s.indices.length * CORNER);

  const inOf = (s, i, half) => (!i || !half ? s.from : Math.ceil(s.edge ? s.from + half : Math.max(s.from, half + 100)));   // as worldwrite.js has it (CLEAR)
  function take(file, group, colourOf = () => null) {
    const { steps } = group, families = new Map(); steps.forEach((s, si) => s.pieces.forEach((p) => { const { stands } = p; if (!stands || (stands.at.length < 2 && !p.made)) return; if (ofItsPlace(p) || staysOut(p)) { stay('looks as the ground it stands in, or lies on it', p.indices.length / 3 * (3 * CORNER) + p.positions.length / 3 * POINT); return; }
      const m = new Float32Array(16 * stands.at.length); stands.at.forEach((q, i) => q.elements.forEach((v, k) => { m[16 * i + k] = Math.fround(v); })); const key = `${hashOf(m)}|${p.reach || ''}`; if (!families.has(key)) families.set(key, { at: stands.at, items: [] }); families.get(key).items.push({ si, p }); }));
    const halfOf = (s) => (s.cell && s.cell !== Infinity ? s.cell * Math.SQRT1_2 : 0); let wide = null; const half = (s) => { if (halfOf(s)) return halfOf(s); if (wide === null) { const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const q of steps) for (const { positions: P } of q.pieces) for (let i = 0; i < P.length; i += 3) { lo[0] = Math.min(lo[0], P[i]); hi[0] = Math.max(hi[0], P[i]); lo[1] = Math.min(lo[1], P[i + 2]); hi[1] = Math.max(hi[1], P[i + 2]); } wide = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2; } return wide; };
    // the copies of all families, by the shape they are
    const found = new Map(); for (const f of families.values()) {
      const tris = f.items.map(({ p }) => trianglesOf(p)), used = [...new Set(f.items.map((q) => q.si))].sort((a, b) => a - b); if (used.some((s, k) => k && s !== used[k - 1] + 1)) { stay('is there near and far and not between', 0); continue; }
      const first = used[0], last = used[used.length - 1], from = first ? Math.max(0, Math.floor(inOf(steps[first], first, halfOf(steps[first])) - half(steps[first - 1]))) : steps[0].from, to = last + 1 < steps.length ? Math.ceil(inOf(steps[last + 1], last + 1, halfOf(steps[last + 1])) + half(steps[last + 1])) : steps[last].to, spans = used.map((s, k) => [k ? steps[s].from : from, k + 1 < used.length ? steps[used[k + 1]].from : to, !!steps[s].shadows, !!steps[s].low]), alike = new Map();
      const paints = new Set(f.items.filter(({ p }) => p.made).map(({ p }) => paintKey(p.made))), paint = paints.size === 1 ? f.items.find(({ p }) => p.made).p.made.paint : null, made = ({ made: m }) => (m ? { made: { ...m, own: !!paint } } : {}), said = f.items.map(({ si, p }) => `${si - first}:${saidOf({ ...p, ...made(p) })}`).join('\n');   // (two paints on one copy: then no one paint is the copy's, and they are the shape's)
      const hows = f.at.map(({ elements: e }) => { const a = apart([e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]); return a && { ...a, size: [a.size, a.size, a.size], at: [e[12], e[13], e[14]] }; }), formOf = (h) => h.form.map((v) => Math.round(v * 5000)).join(), forms = new Set(hows.filter(Boolean).map(formOf)).size;
      // every one stretched its own way, or so little that it is no form of its own: then the sizes say it, and the form is the shape as its builder made it
      const own = forms > MANY && forms > hows.length / 3; for (const h of hows) { if (!h || !(own || [0, 4, 8].every((k) => Math.abs(Math.abs(h.form[k]) - 1) < ALMOST)) || [1, 2, 3, 5, 6, 7].some((k) => Math.abs(h.form[k]) > 1e-4)) continue; h.size = h.size.map((v, k) => v * Math.abs(h.form[4 * k])); h.form = h.form.map((v, k) => (k % 4 ? 0 : Math.sign(v))); }
      for (let i = 0; i < f.at.length; i++) { const counts = tris.map((q) => q.first[i + 1] - q.first[i]); const how = hows[i]; if (!how || !counts.some(Boolean)) continue; const key = `${counts.join()}|${formOf(how)}`; if (!alike.has(key)) alike.set(key, []); const list = alike.get(key);
        let mine = null; for (const r of list.slice(0, 6)) { let most = 0; for (let k = 0; k < f.items.length && most < Infinity; k++) most = Math.max(most, farOff(r.parts[k], f.items[k].p, tris[k], i, how)); if (most < Infinity) { mine = r; mine.off = Math.max(mine.off, most); break; } }
        if (!mine) { mine = { parts: f.items.map(({ p }, k) => ({ ...shapeOf(p, tris[k], i, how), ...made(p), twigs: TWIGS.IS.test(file) })), copies: [], off: 0 }; list.push(mine); } mine.copies.push({ i, how }); }
      for (const list of alike.values()) for (const r of list) { const sizes = Float32Array.from([]), key = hashOf(said, JSON.stringify(spans), ...r.parts.flatMap((s) => [Int32Array.from(s.positions, (v) => Math.round(v * 2000)), Int32Array.from(s.uvs, (v) => Math.round(v * 4096)), s.indices]), sizes); if (!found.has(key)) found.set(key, { key, spans, versions: used.map((si, k) => ({ from: spans[k][0], to: spans[k][1], shadows: spans[k][2], low: spans[k][3], pieces: r.parts.filter((_, j) => f.items[j].si === si && r.parts[j].indices.length) })), off: 0, of: [] }); const g = found.get(key); g.off = Math.max(g.off, r.off); g.of.push({ f, tris, copies: r.copies, paint }); } }
    const gone = new Map(); for (const g of found.values()) { const n = g.of.reduce((s, q) => s + q.copies.length, 0), each = g.versions.reduce((s, v) => s + v.pieces.reduce((q, p) => q + bytesOf(p), 0), 0), had = kept.get(g.key); if (!each) continue;
      if (each < W.each) { stay('is too small for a draw of its own', n * each); continue; } if (had ? false : n < W.copies || (n - 1) * each < W.saved) { stay(n < W.copies ? 'stands once or twice in its shape' : 'would save too little', n * each); continue; }
      const s = had || { key: g.key, name: '', what: [...new Set(g.versions.flatMap((v) => v.pieces.map((p) => p.what.replace(/^[^:]*: /, ''))))], versions: g.versions, copies: [], files: new Map(), each, off: 0, paint: g.of[0].paint, hit: g.versions[0].pieces.some(solid) }; let took = 0;
      for (const p of g.versions.flatMap((v) => v.pieces)) if (!colours.has(p.materialKey)) colours.set(p.materialKey, colourOf(p.materialKey)); for (const { f, tris, copies, paint } of g.of) { const out = []; for (const { i, how } of copies) { const open = sky(how.at[0], how.at[2]); if (open < W.sky) { stay('stands in the soft dark', each); continue; } s.copies.push([...how.at, ...quat(how.turn), ...how.size, open, paint]); out.push(i); took++; } if (out.length) f.items.forEach(({ p }, k) => { if (!gone.has(p)) gone.set(p, { of: tris[k].of, copies: new Uint8Array(f.at.length) }); for (const i of out) gone.get(p).copies[i] = 1; }); }
      if (!took) continue; s.off = Math.max(s.off, g.off); s.files.set(file, (s.files.get(file) || 0) + took); files.add(file); kept.set(g.key, s); }
    if (!gone.size) return group;
    return { ...group, steps: steps.map((s) => ({ ...s, pieces: s.pieces.flatMap((p) => { const g = gone.get(p); if (!g) return [p]; const ix = []; for (let t = 0; t < p.indices.length / 3; t++) if (!g.copies[g.of(t)]) ix.push(p.indices[3 * t], p.indices[3 * t + 1], p.indices[3 * t + 2]); return ix.length ? [{ ...p, stands: undefined, indices: Uint32Array.from(ix) }] : []; }) })) };
  }

  function add(it) {
    for (const [k, c] of it.colours) if (!colours.has(k)) colours.set(k, c); for (const [why, v] of it.stayed) stay(why, v); for (const s of it.shapes) { const had = kept.get(s.key); if (!had) { kept.set(s.key, { ...s, copies: s.copies.slice(), files: new Map(s.files) }); continue; } had.copies.push(...s.copies); had.off = Math.max(had.off, s.off); for (const [f, n] of s.files) had.files.set(f, (had.files.get(f) || 0) + n); }
    named = null;
  }
  const plain = () => ({ shapes: [...kept.values()].map(({ meshes, cells, ...s }) => s), colours: [...colours], stayed: [...stayed] });

  // ---- the file of the shapes ----
  // the shape lies in its file in the size most of its copies have, so that most rows say 1
  let named = null; const all = () => { if (named && named.length === kept.size) return named; named = [...kept.values()].sort((a, b) => b.each * b.copies.length - a.each * a.copies.length); named.forEach((s, i) => { s.name = `SHAPE_${String(i).padStart(4, '0')}`; s.stretched = s.copies.some((c) => Math.abs(c[7] / c[8] - 1) > ALMOST || Math.abs(c[9] / c[8] - 1) > ALMOST); s.size = [7, 8, 9].map((q) => { const by = new Map(); for (const c of s.copies) { const k = Math.round(c[q] * 1000); by.set(k, (by.get(k) || 0) + 1); } const [most, n] = [...by].sort((a, b) => b[1] - a[1])[0], sizes = s.copies.map((c) => c[q]).sort((a, b) => a - b); return n > 1 && !s.stretched ? s.copies.find((c) => Math.round(c[q] * 1000) === most)[q] : sizes[sizes.length >> 1]; }); }); return named; };
  const grown = (p, by) => { const normals = p.normals.slice(); if (by[0] !== by[1] || by[1] !== by[2]) for (let i = 0; i < normals.length; i += 3) normals.set(straight([0, 1, 2].map((k) => normals[i + k] / by[k])), i); return { ...p, normals, positions: p.positions.map((v, i) => v * by[i % 3]) }; }, same = (a, b) => a.shadows === b.shadows && a.low === b.low && a.pieces.length === b.pieces.length && a.pieces.every((p, i) => saidOf(p) === saidOf(b.pieces[i]) && p.indices.length === b.pieces[i].indices.length && p.positions.length === b.pieces[i].positions.length && p.positions.every((v, k) => v === b.pieces[i].positions[k]) && p.uvs.every((v, k) => v === b.pieces[i].uvs[k]));
  // its versions from near to far, one where two are the same
  const versionsOf = (s) => s.versions.reduce((out, v) => { const was = out[out.length - 1]; if (was && same(was, v)) was.to = v.to; else out.push({ ...v }); return out; }, []);
  // what wears pictures of its own is dear and seen as such only from near (worldlook.js apart)
  const DEAR = { at: 60, triangles: 2000 };
  function eased(v) { const n = v.pieces.reduce((s, p) => s + p.indices.length / 3, 0); if (v.from > 0 || n < DEAR.triangles || !(v.to > 1.5 * DEAR.at) || !v.pieces.every((p) => p.made)) return [v]; const less = v.pieces.map((p) => coarser(p, { cell: 0.2, crowd: 0.3 })).filter(Boolean), is = less.reduce((s, p) => s + p.indices.length / 3, 0); return is && is < 0.7 * n ? [{ ...v, to: DEAR.at }, { ...v, from: DEAR.at, pieces: less }] : [v]; }
  function meshesOf(s, { stepped, bothSides, wear }) { return stepped(s.name, versionsOf(s).flatMap(eased).map((v) => ({ pieces: v.pieces.map((p) => grown(p, s.size)), from: v.from, to: v.to, shadows: v.shadows, low: v.low })), { bothSides, wear, same: () => true }); }

  // grey: the colour of what says none. one: only the shapes whose names it has
  function scene(name, { dress, sceneOf, stepped, bothSides, grey = [0.35, 0.33, 0.31], one = null }) {
    const list = all().filter((s) => !one || one.includes(s.name)); if (!list.length) return null; const own = dress.open('shapes'), wear = (p) => own.wear(p, (k) => (colours.get(k) || { colour: grey }).colour), meshes = list.flatMap((s) => { const l = meshesOf(s, { stepped, bothSides, wear }); s.meshes = l; return l; });
    // where each paint lies in the picture of paints, told by a uv of nought
    for (const s of list) { const m = s.versions.flatMap((v) => v.pieces).find((p) => p.made); s.cells = new Map(); if (m && s.paint) for (const [, , , , , , , , , , , paint] of s.copies) { const k = paint.join(); if (!s.cells.has(k)) { const { uvs } = wear({ ...m, made: { ...m.made, paint }, uvs: new Float32Array(2), indices: new Uint32Array(0) })[0]; s.cells.set(k, [uvs[0], uvs[1]]); } } }
    // what has pictures of its own takes them from where the whole world's lie (worldbaked.js openMade): it is asked with one small face of each, which is not written there
    const made = [...new Set(list.flatMap((s) => s.versions.flatMap((v) => v.pieces)).filter((p) => p.made).map((p) => wear(p)[0].materialKey))], ask = made.map((material) => ({ name: PROBE, material, lodIn: 0, lodOut: 1, positions: new Float32Array(9), indices: new Uint16Array(3) })); if (ask.length) dress.apart(ask); let theirs = { materials: [], textures: [] };
    if (ask.length) dress.madeScene(name, (_, l, materials, textures) => { theirs = { materials, textures }; for (let i = l.length - 1; i >= 0; i--) if (l[i].name === PROBE) l.splice(i, 1); return null; });
    const out = own.scene(meshes, (n, l, materials, textures) => sceneOf(n, l, [...materials, ...theirs.materials], [...textures, ...theirs.textures.filter((t) => !textures.some((q) => q.name === t.name))])), nodes = new Map(list.map((s) => [s.name, { type: 'dummy', name: s.name, matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [] }]));
    for (const m of out.root.children) nodes.get(m.name.slice(0, 10)).children.push(m); return { ...out, root: { ...out.root, children: [...nodes.values()] } };
  }

  // what a copy has not got that the written-out thing has, in words
  function loses(s) {
    const out = [], skies = s.copies.map((c) => c[10]), least = Math.min(...skies), lean = Math.max(...s.copies.map((c) => Math.acos(Math.min(1, unquat(c.slice(3, 7))[4])) * 180 / Math.PI)), sizes = s.copies.map((c) => Math.cbrt(c[7] * c[8] * c[9] / s.size[0] / s.size[1] / s.size[2])), lo = Math.min(...sizes), hi = Math.max(...sizes);
    if (least < 0.95) out.push(`the soft dark of its place: ${skies.filter((v) => v < 0.95).length} of ${skies.length} copies stand where less than 0.95 of the sky is seen, the darkest ${least.toFixed(2)}`); if (lean > 1) out.push(`it leans, by ${lean.toFixed(0)} degrees at most: a tree of the patch's stands upright`); if (hi - lo > 0.01) out.push(`its size goes from ${lo.toFixed(2)} to ${hi.toFixed(2)}: a file placed by models.ini has one size`); if (s.stretched) out.push(`stretched its own way, up to ${Math.max(...s.copies.map((c) => { const z = [0, 1, 2].map((k) => c[7 + k] / s.size[k]); return Math.max(...z) / Math.min(...z); })).toFixed(2)} times as far one way as another: a list with one size cannot say it, and a normal turned by the plain matrix leans`); const paints = new Set(s.copies.map((c) => (c[11] ? c[11].join() : ''))).size; if (paints > 1) out.push(`${paints} paints: a plain copy has the first. Another is the two last numbers of its row, added to every uv`); return out;
  }
  const shiftOf = (s, c) => { const to = c[11] && s.cells && s.cells.get(c[11].join()), from = to && s.cells.get(s.paint.join()); return to ? [to[0] - from[0], to[1] - from[1]] : [0, 0]; };
  function lists() {
    const list = all(), n = list.reduce((s, q) => s + q.copies.length, 0), rows = new Float32Array(ROW * n); let at = 0; const mb = (v) => +(v / 1e6).toFixed(3);
    const shapes = list.map((s) => { const first = at, squareOf = (c) => [Math.floor(c[0] / SQUARE), Math.floor(c[2] / SQUARE)]; s.copies.sort((a, b) => { const p = squareOf(a), q = squareOf(b); return p[0] - q[0] || p[1] - q[1] || a[0] - b[0] || a[2] - b[2]; }); for (const c of s.copies) { rows.set([...c.slice(0, 7), c[7] / s.size[0], c[8] / s.size[1], c[9] / s.size[2], c[10], ...shiftOf(s, c)], ROW * at); at++; } const near = (s.meshes || []).filter((m) => m.lodIn === 0 || m.lodIn === s.versions[0].from), kinds = new Map(); for (const p of s.versions.flatMap((v) => v.pieces)) { const c = colours.get(p.materialKey), k = (p.is || p.materialKey).replace(/\+(both|clear)/g, ''); if (!kinds.has(k)) kinds.set(k, { made_of: k, colour: c && c.colour ? c.colour : null, ...(p.made ? { paint: p.made.paint } : {}) }); }
      return { name: s.name, what: s.what, files: Object.fromEntries(s.files), copies: s.copies.length, first, hit: s.hit, mb: { now: mb(s.each * s.copies.length), once: mb(s.each) }, draws: near.length, versions: (s.meshes ? [...new Set(s.meshes.map((m) => m.lodIn))].sort((a, b) => a - b).map((from) => { const l = s.meshes.filter((m) => m.lodIn === from); return { from, to: Math.max(...l.map((m) => m.lodOut)), triangles: l.reduce((q, m) => q + m.indices.length / 3, 0), points: l.reduce((q, m) => q + m.positions.length / 3, 0), shadows: l.some((m) => m.castShadows) }; }) : s.versions.map((v) => ({ from: v.from, to: v.to }))), meshes: (s.meshes || []).map((m) => ({ name: m.name, material: m.material })), wears: [...kinds.values()], off_mm: +(s.off * 1000).toFixed(2), sky: ((l) => ({ least: +Math.min(...l).toFixed(3), mean: +(l.reduce((q, v) => q + v, 0) / l.length).toFixed(3), most: +Math.max(...l).toFixed(3) }))(s.copies.map((c) => c[10])), stretched: s.stretched, loses: loses(s) }; });
    return { index: { says: `a copy: at + turn applied to (size * a point of its shape), and its normal is turn applied to (normal / size), made one long. turn: a quaternion. first: its first row in shapes.bin, 32-bit floats, little end first. A shape's rows are sorted by squares of ${SQUARE} m, floor(x / ${SQUARE}) and then floor(z / ${SQUARE})`, file: 'shapes.kn5', rows: 'shapes.bin', columns: COLUMNS, shapes, stayed: Object.fromEntries([...stayed].map(([k, v]) => [k, mb(v)])) }, rows };
  }
  return { kept: plain, add, whole, take, scene, lists, all, get size() { return kept.size; } };
}
const PROBE = 'ASK_FOR_ITS_PICTURES';
module.exports = { openShapes, putBack, apart, quat, unquat, ROW, COLUMNS, WORTH, OFF, FAR_END };
