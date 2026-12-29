// worldcarry.js: THE DRAWN PIECES OF A WRITTEN TRACK CARRIED BY A SCRIPT OF ITS OWN, near ones and far ones, so that only what is seen from where one is lies on the graphics card. The game loads every mesh of a track's models and
// keeps it there. So the pieces that are not drawn from everywhere are taken out of the models and laid beside them in small files; script/carry.lua reads those near the camera, makes their meshes and lets them go again.
//
//   intoFolder(folder, { files })   -> { files, pieces, parcels, bytes, stay }     a written track changed in itself: for a folder that is being written
//   twin(from, to, { files })       -> the same                                    the same track once more, its other files second names of the first one's (so on the same drive). The first is only read
//   planOf(folder, { files })       -> { pieces, parcels, stay }                   nothing is written: what would be carried, for heldAt
//   heldAt(plan, eye, room)         -> bytes on the card with the camera at eye, what comes into sight within `room` metres with it
//   openModel(buffer)               -> { materials, nodes, meshes }                with the place of every record in the file
//
// A PIECE IS THE GAME'S OWN POINTS, as they lie on the card, but for the order: place, light, twelve bytes (EXTRA), picture. A script may fill a block it laid out itself out of a file, and the kit puts what is larger first in such a
// block; a point is then copied by its four parts. The twelve bytes are what the Shaders Patch packs itself when it loads a model (its public shaders say how: custom/include/common.hlsl): the way the
// picture runs, and the soft dark. A script's mesh gets no soft dark from the .vao-patch, so it is packed in here (packed). The script copies the bytes and works nothing out.
// ITS PAINT stays in the model, on a triangle nobody sees (CARRIES_<n>, one for each material that lost a mesh): pictures, and whatever the settings say of that material, are loaded as before, and the made mesh takes them over.
// A NAME STANDS FOR ONE PAINT. The game finds a made mesh's paint by its name. Where the settings swap a paint's shader (a lamp that is seen from afar), and several models have a paint of that name, each with its own colours, the mesh got
// another model's: brown lamps in the hub, windows as pale as the wall. So a carried paint whose name is used elsewhere too is laid down once more under a name of its own (<name>_of_<model>), and the settings that name the one name the other.
// WHAT THE SETTINGS SAY OF A MESH through its paint does not reach a made one: it is in the list, and the script says it again (WHOLE, BOTH). One that is not known here stops the writing: it would be lost and nobody would see it.
// WHAT STAYS IN THE MODELS: all that worldstream.js keeps for its reasons (what is hit, what a script or a lamp finds); what a template of the patch dresses ([Material_...]: lamps, lit windows, water): seen in the game, a made mesh with
// such a paint is gone by day, windows and all, and shines too bright by night; and every piece that is seen from right beside it to beyond LAST: it is needed
// everywhere. A far version without an end is carried all the same, or it would come in by the game's own reckoning of distances and its near one go by the script's.
// NEVER HALF A TRACK: everything is written under another name first and read again: each mesh is in its model as it was, or in the list once, whole, with its own points. Only then the names are changed.
'use strict';
const fs = require('node:fs'), path = require('node:path'), S = require('./worldstream.js'), { readVao } = require('./look/vao.js');
const LAST = 10000, MOST = 1.5e6, POINT = 44, INI = 'extension/ext_config.ini', SCRIPT = 'carry.lua', BESIDE = 'extension/carry', LIST = 'carry.list', NAME = 'CARRIES_', ROW = 10, EXTRA = 24, ROAD = /^(roads|marks)\.kn5$/, LAID = 'extension/shapes.lua', SHAPES = 'extension/shapes/shapes.kn5';   // m; bytes in a file of pieces
const OF = '_of_', KNOWN = /^(MATERIALS|SHADER|PROP_.*|RESOURCE_.*|FILL_MISSING_TEXTURES|BLEND_MODE|CAST_SHADOWS|IS_TRANSPARENT|DISABLE_FAR_PLANE_CLIPPING|DOUBLE_FACE_SHADOW_BIASED)$/i;   // the first six are the paint's own and come with it
const OPEN = '; >>> the pieces near the camera are stood by a script', SHUT = '; <<< the pieces near the camera are stood by a script';
const LINES = [OPEN, '[SCRIPT_...]', `SCRIPT = ${SCRIPT}`, SHUT, ''].join('\r\n');

// ---- a model ----
function openModel(b) {
  let o = 6; const i32 = () => { o += 4; return b.readInt32LE(o - 4); }, f32 = () => { o += 4; return b.readFloatLE(o - 4); }, str = () => { const n = i32(); o += n; return b.toString('utf8', o - n, o); };
  if (b.toString('latin1', 0, 6) !== 'sc6969') throw new Error('worldcarry: no kn5'); if (i32() > 5) i32(); for (let k = i32(); k > 0; k--) { i32(); str(); const n = i32(); o += n; }
  const paintsAt = o, paints = [], materials = Array.from({ length: i32() }, () => { const own = { at: o }, name = str(); own.after = o; str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); str(); } own.end = o; paints.push(own); return name; }), nodes = [], meshes = [];
  // still: nothing above it moves or turns it, so its points are where they are said to be
  const node = (up, still) => {
    const at = o, cls = i32(), name = str(), kidsAt = o, kids = i32(), active = b[o++] === 1, n = { at, cls, name, kidsAt, kids, up }; nodes.push(n);
    if (cls === 1) { for (let k = 0; k < 16; k++) if (f32() !== (k % 5 ? 0 : 1)) still = false; }
    else if (cls === 2) { n.shade = b[o] === 1; n.shown = b[o + 1] === 1; n.clear = b[o + 2] === 1; o += 3; n.points = i32(); n.pointsAt = o; o += n.points * POINT; n.corners = i32(); n.cornersAt = o; o += n.corners * 2; n.material = i32(); n.layer = i32(); n.from = f32(); n.to = f32(); n.ball = [f32(), f32(), f32(), f32()]; n.drawn = b[o++] === 1; n.still = still && active; meshes.push(n); }
    else throw new Error(`worldcarry: a node of class ${cls}`);
    n.end = o; for (let k = 0; k < kids; k++) node(n, still && active); };
  node(null, true); if (o !== b.length) throw new Error(`worldcarry: ${b.length - o} bytes left over`); return { materials, paints, paintsAt, nodes, meshes };
}
const carried = (m) => m.drawn && m.shown && m.still && !m.kids && !m.layer && m.points > 0 && m.corners > 0 && m.to > m.from && (m.from > 0 || m.to <= LAST);

// THE ORDER OF THE TRIANGLES: the card works a point out again if it was not among the last few, and the game puts the meshes it loads itself in an order that spares that; a script's mesh stays as it comes. So it is done here (Sander, Nehab
// and Barczak's way, "Tipsify": go round a point, then on to the neighbour that is still at hand): the same triangles, each turned as it was. ours came at 2.4 points a triangle, and go at some 0.7
const HAND = 16;
function ordered(b, m) {
  const n = m.corners, tris = n / 3, c = new Uint16Array(n); for (let i = 0; i < n; i++) c[i] = b.readUInt16LE(m.cornersAt + 2 * i); if (!Number.isInteger(tris)) return c;
  const live = new Int32Array(m.points), first = new Int32Array(m.points + 1); for (let i = 0; i < n; i++) live[c[i]]++; for (let v = 0; v < m.points; v++) first[v + 1] = first[v] + live[v];
  const at = first.slice(0, m.points), round = new Int32Array(n), seen = new Int32Array(m.points), gone = new Uint8Array(tris), out = new Uint16Array(n), dead = []; for (let i = 0; i < n; i++) round[at[c[i]]++] = (i / 3) | 0;
  let time = HAND + 1, next = 0, o = 0, v = c[0];
  while (v >= 0) {
    const near = []; for (let k = first[v]; k < first[v + 1]; k++) { const t = round[k]; if (gone[t]) continue; gone[t] = 1; for (let q = 0; q < 3; q++) { const w = c[3 * t + q]; out[o++] = w; dead.push(w); near.push(w); live[w]--; if (time - seen[w] > HAND) seen[w] = time++; } }
    let best = -1, most = -1; for (const w of near) if (live[w] > 0) { const old = time - seen[w], p = old + 2 * live[w] <= HAND ? old : 0; if (p > most) { most = p; best = w; } }
    if (best < 0) while (dead.length) { const w = dead.pop(); if (live[w] > 0) { best = w; break; } } if (best < 0) { while (next < m.points && !live[next]) next++; best = next < m.points ? next : -1; } v = best;
  }
  return out;
}
// the points of a mesh as the patch lays them on the card (read back in the game off meshes it had loaded itself). dark: a byte a point, the root of the light that is left, as the .vao-patch has it
function packed(b, m, dark) {
  const n = m.points, out = Buffer.alloc(n * POINT + 2 * m.corners); b.copy(out, 0, m.pointsAt, m.pointsAt + n * POINT); const c = ordered(b, m); for (let i = 0; i < c.length; i++) out.writeUInt16LE(c[i], n * POINT + 2 * i);
  const byte = (v) => Math.max(0, Math.min(255, Math.floor((v * 0.5 + 0.5) * 255)));
  for (let i = 0, o = EXTRA; i < n; i++, o += POINT) { const p = m.pointsAt + i * POINT, x = byte(b.readFloatLE(p + 32)), y = byte(b.readFloatLE(p + 36)), z = byte(b.readFloatLE(p + 40)), d = dark ? dark[i] : 255; b.copy(out, o + 12, p + 24, p + 32); out[o] = x; out[o + 1] = y; out[o + 2] = z; out[o + 3] = 0; out.writeUInt32LE(0, o + 4); out[o + 8] = d; out[o + 9] = 255; out[o + 10] = 255; out[o + 11] = 0; }
  return out;
}

// ---- which pieces lie in one file ----
// what is seen from about as far off and stands close together is read in one go
function parcelsOf(pieces) {
  const squares = new Map(), out = [];
  for (const p of pieces) { const side = Math.max(60, Math.min(600, p.to / 3)), key = [p.file, Math.round(Math.log2(p.to) * 2), Math.round(Math.log2(p.from + 1) * 2), Math.floor(p.ball[0] / side), Math.floor(p.ball[2] / side)].join(); if (!squares.has(key)) squares.set(key, []); squares.get(key).push(p); }
  for (const list of squares.values()) { let own = null; for (const p of list) { if (!own || own.bytes + p.bytes > MOST) { own = { file: p.file, bytes: 0, pieces: [] }; out.push(own); } p.at = own.bytes; own.bytes += p.bytes + (p.bytes % 4 ? 2 : 0); own.pieces.push(p); } }
  return out;
}
function filesOf(folder, only) {
  const rule = S.ruleOf(folder), no = (only || []).filter((f) => !rule.stream.includes(f)); if (no.length) throw new Error(`worldcarry: ${no.join(', ')}: not among the models whose pieces may come and go`);
  return { rule, files: only || rule.stream };
}
// keep: (the name of its paint, the mesh, its file) -> true where it stays for a reason of the caller's
function staysOf(folder, keep = () => false) { const by = S.settingsOf(folder).filter((s) => /^Material_(?!ADJUSTMENT)/i.test(s.name)).flatMap((s) => s.keys.filter(([k]) => /^materials?$/i.test(k)).map(([, v]) => S.filterOf(v.split(',').map((q) => `{ material:${q.trim()} }`).join(',')) || (() => true))); return (n, m, f) => by.some((is) => is('', n)) || keep(n, m, f); }
function takenFrom(file, b, stays) { const model = openModel(b), pieces = model.meshes.filter((m) => carried(m) && !stays(model.materials[m.material], m, file)).map((m) => ({ file, m, name: m.name, from: m.from, to: m.to, ball: m.ball, bytes: m.points * POINT + 2 * m.corners })); return { model, pieces, parcels: parcelsOf(pieces) }; }
function planOf(folder, { files: only = null, keep } = {}) {
  const { rule, files } = filesOf(folder, only), stays = staysOf(folder, keep), uncut = S.uncutBy(S.wornNotNamed(fs.readFileSync(path.join(folder, INI), 'utf8'), rule)), pieces = [], parcels = []; let stay = 0;
  for (const f of files) { const t = takenFrom(f, fs.readFileSync(path.join(folder, f)), stays), taken = new Set(t.pieces.map((p) => p.m)); for (const p of t.pieces) p.whole = uncut(t.model.materials[p.m.material]); pieces.push(...t.pieces); parcels.push(...t.parcels); stay += t.model.meshes.filter((m) => !taken.has(m)).reduce((s, m) => s + m.points * POINT + 2 * m.corners, 0); }
  return { pieces, parcels, stay: stay + rule.files.filter((f) => !files.includes(f.file)).reduce((s, f) => s + f.points, 0) };
}
// the rule of script/carry.lua: a file of pieces is there while one of its pieces is seen from within `room` metres; stretch: how much farther all is seen than it says
const apart = (p, eye) => Math.hypot(p.ball[0] - eye[0], p.ball[1] - eye[1], p.ball[2] - eye[2]);
let land = 0; const LAND = () => (land ||= Number(/^local LAND = ([\d.]+)\s/m.exec(scriptOf())[1]));   // the land's own stretch, as the script has it
const heldAt = (plan, eye, room = 0, stretch = 1) => plan.parcels.reduce((s, q) => s + (q.pieces.some((p) => { const d = apart(p, eye), by = p.whole ? Math.max(stretch, LAND()) : stretch; return d >= p.from * by - room && d < p.to * by + room; }) ? q.bytes : 0), 0);

// ---- what is written ----
// the model without its carried meshes, and a small triangle for each material that lost one. shared: the names that other models use too; own: what such a paint is called now
const ownName = (name, file) => `${name}${OF}${path.basename(file, '.kn5')}`;
function lighter(b, model, taken, first, shared, file) {
  const gone = new Set(taken.map((p) => p.m)), wears = [...new Set(taken.map((p) => p.m.material))], out = [], less = new Map(); for (const m of gone) less.set(m.up, (less.get(m.up) || 0) + 1);
  const root = model.nodes[0]; if (root.cls !== 1) throw new Error('worldcarry: the first node is a mesh');
  const again = wears.filter((mat) => shared.has(model.materials[mat])), count = Buffer.alloc(4); count.writeInt32LE(model.materials.length + again.length); out.push(b.subarray(0, model.paintsAt), count, b.subarray(model.paintsAt + 4, root.at));
  for (const mat of again) { const name = Buffer.from(ownName(model.materials[mat], file)), n = Buffer.alloc(4), p = model.paints[mat]; n.writeInt32LE(name.length); out.push(n, name, b.subarray(p.after, p.end)); }
  const tokens = wears.map((mat, k) => { const nm = Buffer.from(NAME + (first + k)), h = Buffer.alloc(4 + 4 + nm.length + 4 + 1 + 3 + 4 + 3 * POINT + 4 + 6 + 8 + 8 + 16 + 1); let o = h.writeInt32LE(2, 0); o = h.writeInt32LE(nm.length, o); o += nm.copy(h, o); o = h.writeInt32LE(0, o); h[o++] = 1; h[o++] = 0; h[o++] = 1; h[o++] = 0; o = h.writeInt32LE(3, o);
    for (const [x, z] of [[0, 0], [0.01, 0], [0, 0.01]]) { for (const v of [x, -900, z, 0, 1, 0, 0, 0, 1, 0, 0]) o = h.writeFloatLE(v, o); } o = h.writeInt32LE(3, o); for (const v of [0, 2, 1]) o = h.writeUInt16LE(v, o); o = h.writeInt32LE(again.includes(mat) ? model.materials.length + again.indexOf(mat) : mat, o); o = h.writeInt32LE(0, o); for (const v of [0, 0, 0, -900, 0, 0.02]) o = h.writeFloatLE(v, o); h[o] = 1; return h; });
  for (const n of model.nodes) { if (gone.has(n)) continue; const kids = n.kids - (less.get(n) || 0) + (n === root ? tokens.length : 0); if (kids === n.kids && n !== root) { out.push(b.subarray(n.at, n.end)); continue; } const c = Buffer.alloc(4); c.writeInt32LE(kids); out.push(b.subarray(n.at, n.kidsAt), c, b.subarray(n.kidsAt + 4, n.end)); if (n === root) out.push(...tokens); }
  if (gone.has(root)) throw new Error('worldcarry: the first node is a mesh'); return { parts: out, wears, again: again.map((mat) => model.materials[mat]) };
}
// the list as the script reads it, all of it floats: how many paints, files and pieces; a file: its first piece, how many, its bytes; a piece: the middle and how far from it it is seen, where it lies in the file, its points, its corners, its paint, and
// whether it throws a shade (1; a setting that takes the shade off what wears a paint does not reach a script's mesh, so it is asked here), lets light through (2), is a road seen from afar (4), is not cut off at the far plane by the settings (8) and throws its shade with both its faces by them (16)
function listOf(paints, parcels) {
  const rows = [], heads = []; for (const q of parcels) { heads.push(rows.length / ROW, q.pieces.length, q.bytes); for (const p of q.pieces) rows.push(p.ball[0], p.ball[1], p.ball[2], p.from, p.to, p.at, p.m.points, p.m.corners, p.paint, (p.m.shade && !p.shadeless ? 1 : 0) + (p.m.clear || p.clear ? 2 : 0) + (ROAD.test(p.file) && p.from > 0 ? 4 : 0) + (p.whole ? 8 : 0) + (p.both ? 16 : 0)); }
  return Buffer.from(Float32Array.from([paints, parcels.length, rows.length / ROW, ...heads].concat(rows)).buffer);
}
// the settings with the new names in them, texts: file -> what it says, of all the track's own; again: old name -> its new ones. A section says of both or of neither
function saidOfBoth(folder, texts, again) {
  const olds = [...again.keys()], both = (text) => text.split(/\r?\n/).map((l) => { const m = /^(\s*materials?\s*=\s*)([^;]*?)(\s*(?:;.*)?)$/i.exec(l); if (!m) return l; const has = m[2].split(',').map((q) => q.trim().toLowerCase()), more = olds.filter((n) => has.includes(n.toLowerCase())).map((n) => `${n}${OF}?`).filter((n) => !has.includes(n.toLowerCase())); return more.length ? `${m[1]}${[m[2], ...more].join(', ')}${m[3]}` : l; }).join('\r\n'), out = new Map([...texts].map(([f, t]) => [f, both(t)]));
  for (const s of S.settingsOf(folder, out)) for (const [k, v] of s.keys) if (/^materials?$/i.test(k)) { const is = S.filterOf(v.split(',').map((q) => (/[{}]/.test(q) ? q : `{ material:${q.trim()} }`)).join(',')); if (!is) continue; for (const [n, l] of again) for (const own of l) if (is('', n) !== is('', own)) throw new Error(`worldcarry: [${s.name}] ${k} = ${v} reaches ${is('', n) ? n : own} and not ${is('', n) ? own : n}: nothing was changed`); }
  return out;
}
// a setting of a mesh that the script could not say again
function knownOnly(folder, texts, worn) {
  for (const s of S.settingsOf(folder, texts)) { if (!/^SHADER_REPLACEMENT/i.test(s.name)) continue; const odd = s.keys.find(([k]) => !KNOWN.test(k)), of = s.keys.find(([k]) => /^materials$/i.test(k)); if (!odd || !of) continue;
    const is = S.filterOf(of[1].split(',').map((q) => (/[{}]/.test(q) ? q : `{ material:${q.trim()} }`)).join(',')), hit = [...worn].find((n) => !is || is('', n)); if (hit) throw new Error(`worldcarry: the settings say ${odd[0]} = ${odd[1]} of ${hit}, and a made mesh would not know it: nothing was changed`); }
}
const nameOf = (k) => `${String(k).padStart(5, '0')}.bin`;

// the same triangles, in whatever order, each turned the same way round
function sameFaces(a, i, b, j, n) {
  const keys = (x, o) => { const l = new Float64Array(n / 3); for (let t = 0; t < l.length; t++) { const p = x.readUInt16LE(o + 6 * t), q = x.readUInt16LE(o + 6 * t + 2), r = x.readUInt16LE(o + 6 * t + 4); l[t] = p * 4294967296 + q * 65536 + r; } return l.sort(); }; if (n % 3) return a.compare(b, j, j + 2 * n, i, i + 2 * n) === 0;
  const x = keys(a, i), y = keys(b, j); for (let t = 0; t < x.length; t++) if (x[t] !== y[t]) return false; return true;
}
// read again from the disk: every mesh of the old model is in the new one as it was, or once among the pieces, whole and with its own points
function proved(old, file, folder, beside, list, shared) {
  const b = fs.readFileSync(old), model = openModel(b), c = fs.readFileSync(file), now = openModel(c), L = new Float32Array(new Uint8Array(list).buffer), [, nParcels] = L, rows = 3 + 3 * nParcels, left = new Map(), same = (x, a, y, d, n) => x.compare(y, d, d + n, a, a + n) === 0; let count = 0;
  const keyOf = (x, m) => `${m.name}|${m.points}|${m.corners}`, bad = (m, why) => { throw new Error(`worldcarry: ${path.basename(old)}: ${m.name} ${why}: nothing was changed`); };
  for (const m of now.meshes) if (!m.name.startsWith(NAME)) { const k = keyOf(c, m); if (!left.has(k)) left.set(k, []); left.get(k).push(m); }
  const paints = new Map(now.meshes.filter((m) => m.name.startsWith(NAME)).map((m) => [Number(m.name.slice(NAME.length)), now.materials[m.material]])), out = new Map();
  for (const { k, pieces } of beside) { const data = fs.readFileSync(path.join(folder, nameOf(k))), [first, n, bytes] = L.subarray(3 + 3 * k, 6 + 3 * k); if (n !== pieces.length || bytes !== data.length) throw new Error(`worldcarry: ${nameOf(k)} is not what the list says: nothing was changed`);
    for (let i = 0; i < n; i++) { const r = L.subarray(rows + ROW * (first + i), rows + ROW * (first + i + 1)), m = pieces[i].at0; if (out.has(m)) bad(pieces[i].m, 'is in the list twice'); out.set(m, { data, r, name: pieces[i].name }); } }
  for (const m of model.meshes) {
    const p = out.get(m.at), kept = left.get(keyOf(b, m)), i = kept ? kept.findIndex((q) => q.end - q.at === m.end - m.at && same(b, m.at, c, q.at, m.end - m.at)) : -1; if (!p === (i < 0)) bad(m, p ? 'is carried and still in its model' : 'is lost'); count++;
    if (!p) { kept.splice(i, 1); continue; } const { data, r } = p, at = r[5]; if (r[6] !== m.points || r[7] !== m.corners || r[3] !== m.from || r[4] !== m.to || m.ball.slice(0, 3).some((v, q) => v !== r[q])) bad(m, 'is not whole in the list'); const is = model.materials[m.material]; if (paints.get(r[8]) !== (shared.has(is) ? ownName(is, old) : is)) bad(m, 'wears another paint');
    for (let q = 0; q < m.points; q++) if (!same(b, m.pointsAt + q * POINT, data, at + q * POINT, 24) || !same(b, m.pointsAt + q * POINT + 24, data, at + q * POINT + EXTRA + 12, 8)) bad(m, `has another point ${q}`); if (!sameFaces(b, m.cornersAt, data, at + m.points * POINT, m.corners)) bad(m, 'has other corners');
  }
  const more = [...left.values()].flat(); if (more.length) bad(more[0], 'was not there before'); const n = model.materials.length, whole = (x, p) => x.subarray(p.after, p.end), own = now.materials.slice(n); if (model.materials.join() !== now.materials.slice(0, n).join() || new Set(now.materials).size !== now.materials.length && new Set(model.materials).size === n || model.paints.some((p, i) => !whole(b, p).equals(whole(c, now.paints[i])))) throw new Error('worldcarry: the materials changed: nothing was changed');
  own.forEach((name, i) => { const k = model.materials.findIndex((q) => ownName(q, old) === name); if (k < 0 || !whole(b, model.paints[k]).equals(whole(c, now.paints[n + i]))) throw new Error(`worldcarry: ${name} is not the paint it was made from: nothing was changed`); }); return count;
}

// what stands many times has a script of its own (worldlaid.js); a map written before that one learned to let go gets today's
const shapesOf = (folder) => { const L = require('./worldlaid.js'), at = path.join(folder, SHAPES); if (!fs.existsSync(path.join(folder, LAID))) return null; if (!fs.existsSync(at)) throw new Error(`worldcarry: ${folder} has ${LAID} and not ${SHAPES}`); return L.scriptOf(L.partsOf(fs.readFileSync(at))); };
const scriptOf = () => fs.readFileSync(path.join(__dirname, 'script', SCRIPT), 'utf8');
function intoFolder(folder, { files: only = null, keep } = {}) {
  const { rule, files } = filesOf(folder, only), stays = staysOf(folder, keep), at = (f) => path.join(folder, f), beside = at(BESIDE), fresh = `${beside}.new`, text = fs.readFileSync(at(INI), 'utf8'); if (text.includes(OPEN) || fs.existsSync(beside)) throw new Error(`worldcarry: ${folder} has its pieces carried already`);
  const own = fs.readdirSync(folder).filter((f) => f.endsWith('.vao-patch')), dark = new Map(); if (own.length) { const f = own.find((v) => v === `${path.basename(path.resolve(folder))}.vao-patch`) || own[0]; for (const q of readVao(fs.readFileSync(at(f)))) dark.set(q.name, q); }
  const shadeOf = (b, m) => { const q = dark.get(m.name); return q && q.bytes.length === m.points && q.first.every((v, k) => Math.abs(v - b.readFloatLE(m.pointsAt + 4 * k)) < 1e-3) ? q.bytes : null; };
  const MAIN = path.basename(INI), texts = new Map([[MAIN, S.wornNotNamed(text, rule)]]); for (const { from } of S.settingsOf(folder)) if (!texts.has(from)) texts.set(from, fs.readFileSync(at(`extension/${from}`), 'utf8'));
  const said = [...texts.values()].join('\r\n'), uncut = S.uncutBy(said), shadeless = S.shadelessBy(said), both = S.bothFacesBy(said), clear = S.clearBy(said), others = [], laid = shapesOf(folder), all = [], changed = [], worn = new Set(), again = new Map(); let paints = 0, dimmed = 0, ini = null;
  const used = new Map(); for (const l of [...rule.files.map((f) => f.materials), ...(fs.existsSync(at(SHAPES)) ? [S.readModel(at(SHAPES)).materials] : [])]) for (const n of new Set(l)) used.set(n, (used.get(n) || 0) + 1); const shared = new Set([...used].filter(([, k]) => k > 1).map(([n]) => n));
  fs.rmSync(fresh, { recursive: true, force: true }); fs.mkdirSync(fresh, { recursive: true });
  try {
    for (const f of files) {
      const b = fs.readFileSync(at(f)), { model, pieces, parcels } = takenFrom(f, b, stays); if (!pieces.length) continue; const { parts, wears, again: anew } = lighter(b, model, pieces, paints, shared, f); for (const mat of wears) worn.add(model.materials[mat]);
      for (const n of anew) { const own = ownName(n, f); if (used.has(own)) throw new Error(`worldcarry: there is a paint ${own} already: nothing was changed`); if (!again.has(n)) again.set(n, []); again.get(n).push(own); }
      const whole = new Set(model.materials.map((n, i) => (uncut(n) ? i : -1))); for (const p of pieces) { p.whole = whole.has(p.m.material); const name = model.materials[p.m.material]; p.shadeless = shadeless(name); p.both = both(name); p.clear = clear(name); p.paint = paints + wears.indexOf(p.m.material); p.at0 = p.m.at; } paints += wears.length;
      const mine = parcels.map((q) => { const data = Buffer.alloc(q.bytes); for (const p of q.pieces) { const d = shadeOf(b, p.m); if (d) dimmed++; packed(b, p.m, d).copy(data, p.at); } const k = all.length; fs.writeFileSync(path.join(fresh, nameOf(k)), data); all.push(q); return { k, pieces: q.pieces }; });
      const fd = fs.openSync(at(`${f}.new`), 'w'); try { for (const part of parts) fs.writeSync(fd, part); } finally { fs.closeSync(fd); } changed.push({ f, mine });
    }
    if (!all.length) throw new Error('worldcarry: no piece of these models may be carried'); knownOnly(folder, texts, worn); const now = saidOfBoth(folder, texts, again); ini = `${now.get(MAIN).trimEnd()}\r\n\r\n${LINES}`; for (const [f, t] of now) if (f !== MAIN && again.size && t !== texts.get(f).split(/\r?\n/).join('\r\n')) others.push([`extension/${f}`, t]);
    const list = listOf(paints, all); fs.writeFileSync(path.join(fresh, LIST), list); for (const { f, mine } of changed) proved(at(f), at(`${f}.new`), fresh, mine, fs.readFileSync(path.join(fresh, LIST)), shared);
    fs.writeFileSync(at(`${INI}.new`), ini); for (const [f, t] of others) fs.writeFileSync(at(`${f}.new`), t); fs.writeFileSync(at(`extension/${SCRIPT}.new`), scriptOf()); if (laid) fs.writeFileSync(at(`${LAID}.new`), laid);
  } catch (e) { fs.rmSync(fresh, { recursive: true, force: true }); for (const f of [...files, INI, LAID, `extension/${SCRIPT}`, ...others.map(([o]) => o)]) fs.rmSync(at(`${f}.new`), { force: true }); throw e; }
  fs.renameSync(fresh, beside); for (const f of [...changed.map((q) => q.f), `extension/${SCRIPT}`, ...(laid ? [LAID] : []), ...others.map(([o]) => o), INI]) fs.renameSync(at(`${f}.new`), at(f));   // the settings last: until then nothing starts the script
  const pieces = all.flatMap((q) => q.pieces); return { files: changed.map((q) => q.f), pieces: pieces.length, parcels: all.length, paints, dimmed, renamed: [...again.values()].flat().length, bytes: all.reduce((s, q) => s + q.bytes, 0), plan: { pieces, parcels: all } };
}
function twin(from, to, { files = null, keep } = {}) { filesOf(from, files); S.copyOf(from, to); try { return intoFolder(to, { files, keep }); } catch (e) { fs.rmSync(to, { recursive: true, force: true }); throw e; } }

// the figures the script goes by: said there, read here
const rules = () => Object.fromEntries([...scriptOf().matchAll(/^local (\w+), (\w+) = ([\d.]+), ([\d.]+)\s/gm)].flatMap(([, a, b, x, y]) => [[a, Number(x)], [b, Number(y)]]));
module.exports = { rules, intoFolder, twin, planOf, heldAt, openModel, packed, parcelsOf, listOf, scriptOf, LAST, MOST, NAME, BESIDE };
