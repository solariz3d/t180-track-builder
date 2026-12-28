// worldparts.js: THE WORLD IN PARTS THAT CAN BE WRITTEN SIDE BY SIDE. tools/world-ac.cjs writes one part at a time (a place, a sheet of the land, the roads), each as if it were alone; what the files say together is put
// together from what every part noted down, in the order of the files and not of their writing. So it does not matter how many are written at once, nor in which order they are done.
//
//   digest(...values) -> text       a sum over numbers, lists, points and matrices, whatever they are kept in. Two readings of a thing that has not changed have the same
//   openWatch(w) -> watch           stands between a part and the world (worldwhole.js openWhole's w) and notes where the eye went and what was read there:
//     watch.w                       the same world, watched      watch.start(), watch.stop() -> { calls, sum }
//     watch.again(calls) -> sum     goes to the same spots and reads the same things once more, or null where one is no longer there. The same sum: the part would be written with the same bytes
//     watch.files                   Set: every file somebody read outside of the world's own reading: pictures, sheets, tables. (openFiles must have been called first)
//   openCells() -> { note(piece, worn), list }      which paint of what was made with pictures of its own (worldbaked.js) lies in which cell, in the order they came
//   madeOf(parts, own) -> [mesh]     parts: [{ cells, meshes }] in the order of the files; own: worldbaked.js openMade's, or who else wears for it. Each part counted its cells from nought; here they are counted through, as one that
//                                   wrote the world in one go would have. After it `own` has the materials, the pictures and what the settings are to say
//   partIni(text), iniOf(parts, { air, lit, says }) -> text    a settings file taken apart, and one out of many: a section is said once, where it is first said
//   vaoOf(zips) -> bytes            the soft dark of all parts in one file
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const { readVao, writeVao } = require('./look/vao.js'), { openMade } = require('./worldbaked.js');

function digest(...values) {
  const h = crypto.createHash('sha1'), met = new Map(); let text = [], long = 0; const flush = () => { if (text.length) h.update(text.join('\n') + '\n'); text = []; long = 0; }, say = (s) => { text.push(s); if ((long += s.length) > 1e5) flush(); }, raw = (kind, a) => { say(`${kind}${a.length}`); flush(); h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); };
  const walk = (v) => {
    if (v === null || typeof v !== 'object') return say(typeof v === 'function' ? `f${v}` : typeof v === 'string' ? `s${JSON.stringify(v)}` : `${typeof v}${Object.is(v, -0) ? '-0' : String(v)}`);
    if (ArrayBuffer.isView(v)) return raw(v.constructor.name, v instanceof DataView ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : v); if (met.has(v)) return say(`@${met.get(v)}`); met.set(v, met.size);
    if (Array.isArray(v)) { say(`[${v.length}`); if (v.length && v.every((q) => typeof q === 'number')) return raw('n', Float64Array.from(v)); if (v.length && v.every((q) => q && q.isMatrix4)) { const a = new Float64Array(16 * v.length); v.forEach((q, i) => a.set(q.elements, 16 * i)); return raw('m', a); } for (const q of v) walk(q); return undefined; }
    if (v.isMatrix4) return raw('m', Float64Array.from(v.elements)); if (v instanceof Map) { say(`{${v.size}`); for (const [k, q] of v) { walk(k); walk(q); } return undefined; } if (v instanceof Set) return walk([...v]);
    // (of a shape as three keeps it, its points: it has a number of its own as well, another in every program)
    if (v.isBufferAttribute) { say(`a${v.itemSize}`); return walk(v.array); } if (v.isBufferGeometry) return walk([Object.keys(v.attributes).sort().map((k) => [k, v.attributes[k]]), v.index]);
    const keys = Object.keys(v).sort(); say(`(${keys.length}`); for (const k of keys) { say(k); walk(v[k]); } return undefined; };
  for (const v of values) walk(v); flush(); return h.digest('hex');
}

// ---- what a part read ----
const FILES = { on: null, quiet: 0 };
function openFiles() { if (FILES.on) return; FILES.on = new Set(); const real = fs.readFileSync; fs.readFileSync = function readFileSync(f, ...how) { if (!FILES.quiet && typeof f === 'string') FILES.on.add(path.resolve(f)); return real.call(this, f, ...how); }; }
const quietly = async (f) => { FILES.quiet++; try { return await f(); } finally { FILES.quiet--; } };
function openWatch(w) {
  const { read, look } = w; let log = null; const plain = (opt) => Object.fromEntries(Object.entries(opt || {}).filter(([, v]) => typeof v !== 'object'));
  const nameOf = (o) => { const p = w.places.find((q) => q.group === o); if (p) return { place: p.name }; for (let i = 0; i < w.rest.length; i++) { const r = w.rest[i], deep = r === o || !o.name ? null : r.getObjectByName(o.name); if (r === o || deep === o) return { rest: i, name: r.name, ...(deep ? { in: o.name } : {}) }; } return null; },   // (`in`: a thing that hangs in one of them)
    find = (q) => { if (q.place) return (w.places.find((p) => p.name === q.place) || {}).group; const r = w.rest[q.rest]; return r && r.name === q.name ? (q.in ? r.getObjectByName(q.in) : r) : null; };
  const whole = (o) => { let all = true; o.traverse((q) => { if (!q.visible) all = false; }); return all; };   // (the race circuit is read with all of it shown: worldwrite.js allOf)
  // a thing's colours lie beside it in a table that several readings share: only those it wears count here
  const sum = (drawn, table) => digest(drawn, drawn.flatMap((d) => d.runs.map((r) => [r.key, table[r.key] || null])));
  const own = { look: async (x, y, z) => { if (log) log.calls.push({ look: [x, y, z] }); return quietly(() => look(x, y, z)); }, read: (o, opt = {}) => { const table = opt.table || {}, shown = log && whole(o), out = read(o, { ...opt, table }); if (log) { log.calls.push({ read: nameOf(o), whole: shown, opt: plain(opt) }); log.sums.push(sum(out, table)); } return out; } };
  Object.assign(w, own);   // on the world itself, for a part is handed the world and keeps things on it
  return { w, files: FILES.on || new Set(), start() { log = { calls: [], sums: [] }; }, stop() { const { calls, sums } = log; log = null; return { calls, sum: digest(sums) }; },
    async again(calls) { const sums = []; for (const c of calls) { if (c.look) { await quietly(() => look(...c.look)); continue; } const o = c.read && find(c.read); if (!o) return null; if (c.whole) o.traverse((q) => { q.visible = true; }); const table = {}; sums.push(sum(read(o, { ...c.opt, table, leftOut: [] }), table)); } return digest(sums); } };
}

// ---- what was made with pictures of its own ----
const shiftOf = (is, was) => Math.round((is - was) / 2), cellAt = (v) => Math.round((v - 0.5) / 2);   // worldbaked.js lays a sheet two sheets' widths further for each cell, and a uv runs no farther than 0.4 off its sheet
function openCells() {
  const list = [], had = new Set(); return { list, note(p, worn) { const { sheet, paint, lit = null } = p.made, k = JSON.stringify([sheet, [...paint], lit]); if (had.has(k)) return; had.add(k); list.push({ sheet, paint: [...paint], lit, cell: [shiftOf(worn.uvs[0], p.uvs[0]), shiftOf(worn.uvs[1], p.uvs[1])] }); } };
}
function madeOf(parts, own = openMade()) {
  const meshes = []; for (const { cells, meshes: l } of parts) { const to = new Map();
    for (const { sheet, paint, lit, cell } of cells) { const at = new Float32Array([0.5, 0.5]), { uvs } = own.wear({ made: { sheet, paint, lit }, what: sheet, uvs: at }), now = [shiftOf(uvs[0], at[0]), shiftOf(uvs[1], at[1])], had = to.get(cell.join()); if (had && had.join() !== now.join()) throw new Error(`worldparts: two paints of ${sheet} in one cell`); to.set(cell.join(), now); }
    for (const m of l) { const uvs = new Float32Array(m.uvs.length); for (let i = 0; i < uvs.length; i += 2) { const u = m.uvs[i], v = m.uvs[i + 1], a = cellAt(u), b = cellAt(v), n = to.get(`${a},${b}`); if (!n) throw new Error(`worldparts: ${m.name} has a point in cell ${a},${b}, where no paint was laid`); uvs[i] = u + 2 * (n[0] - a); uvs[i + 1] = v + 2 * (n[1] - b); } meshes.push({ ...m, uvs }); } }
  return meshes;
}

// ---- the settings and the soft dark ----
const BETWEEN = '\r\n\r\n', HEAD = /^(;|\[INCLUDE\]|\[LIGHTING\])/, MADE = /^\[MATERIAL_ADJUSTMENT_\.\.\.\]\r\nMATERIALS = made_/;
// text: what a dress of one part says with no lamps and no air (worldlook.js ini): its head, what its materials ask for, what the made ones do (`says`: only who has them all together says that), and one line for all
function partIni(text) { const l = text.trimEnd().split(/\r\n\r\n(?=\[)/); let k = 1; while (k < l.length && HEAD.test(l[k])) k++; return { head: l.slice(0, k).join(BETWEEN), sections: l.slice(k, -1).filter((s) => !MADE.test(s)), says: l.slice(k, -1).filter((s) => MADE.test(s)), last: l[l.length - 1] }; }
function iniOf(parts, { air = [], lit = '', says = [] } = {}) { if (!parts.length) throw new Error('worldparts: nothing was dressed'); return [parts[0].head, ...air.map((s) => s.trim()), ...new Set(parts.flatMap((p) => p.sections)), ...says, parts[0].last, ...(lit ? [lit] : [])].join(BETWEEN) + '\r\n'; }
const vaoOf = (zips) => writeVao(zips.flatMap((z) => readVao(z).map(({ name, first, bytes }) => ({ name, positions: { 0: first[0], 1: first[1], 2: first[2], length: 3 * bytes.length }, open: Float64Array.from(bytes, (v) => (v / 255) ** 2) }))));

module.exports = { openMade, quietly, digest, openFiles, openWatch, openCells, madeOf, partIni, iniOf, vaoOf };
