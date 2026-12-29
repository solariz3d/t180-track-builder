// worldlaid.js: WHAT STANDS MANY TIMES STANDS IN THE GAME AGAIN. worldshapes.js wrote each shape once and a list of its copies; here the list becomes a plan of a few thousand meshes, and a script of the track's own
// (script/shapes.lua) makes them out of the shapes, only those near the camera, and lets them go again behind it: what is drawn is what the written-out files held, the disk holds the shape once, and the card what is near.
//
//   layInto(folder)            -> { files, meshes, copies }   into a written track that has shapes.kn5, shapes.json and shapes.bin; laid in again it takes its own older one out first
//   planOf(parts, index, rows) -> { groups, meshes, rows }    what is welded to what, and between which distances it is drawn
//   partsOf(kn5)               -> [{ name, paint, points, corners, shade, from, to }]   the meshes in the file of the shapes
//   listOf(plan)               -> Buffer                      the plan as the script reads it: 32-bit floats, little end first
//
// WHY WELDED. Tried in the game, ten thousand bushes: a file named again and again in models.ini, or a copy hung in by the script, is a draw of its own each and takes 5 to 6 ms of a frame; welded by square they take what the
// written-out ones do. THE PAINT: a made mesh has none until it carries its paint's own name and is then given it by setMaterialsFrom; assignMaterialFrom says nothing and leaves it black.
//
// NEAR AND FAR. A welded square changes from one version to the next all at once, and it changes when its NEAREST copy may: none is seen plainer than it would be alone, some stay fine a little longer. So the squares are small
// (NEAR) where the versions are near ones and wide (WIDE) from FAR on, where small ones would be thousands of draws. The two meet by a gate: a wide square and the small ones in it are shown by one and the same question, so no
// copy is ever drawn twice or not at all.
// WHAT IS LOST: the soft dark of a copy's place (worldshapes.js keeps no copy that stands in much of it), and without the Shaders Patch nothing in the list stands. A shape that will not load leaves its places empty and says so
// in the game's log.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { ROW } = require('./worldshapes.js');
const NEAR = 120, WIDE = 240, FAR = 200, LONG = 1000, MOST = 60000, ALWAYS = 1e9;   // m; m; m; m: one version seen farther than this is no near one; points in a mesh (its corners are 16 bits)
const SCRIPT = 'shapes.lua', BESIDE = 'shapes', LIST = 'shapes.list', MODEL = 'shapes.kn5', INI = '; what stands many times\r\n[SCRIPT_...]\r\nSCRIPT = shapes.lua\r\n';

function partsOf(b) {
  let o = 6; const i32 = () => { o += 4; return b.readInt32LE(o - 4); }, f32 = () => { o += 4; return b.readFloatLE(o - 4); }, str = () => { const n = i32(); o += n; return b.toString('utf8', o - n, o); };
  if (b.toString('latin1', 0, 6) !== 'sc6969') throw new Error('worldlaid: the file of the shapes is no kn5'); if (i32() > 5) i32(); for (let k = i32(); k > 0; k--) { i32(); str(); const n = i32(); o += n; }
  const paints = Array.from({ length: i32() }, () => { const name = str(); str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); str(); } return name; }), out = [];
  const node = () => { const cls = i32(), name = str(), kids = i32(); o += 1; if (cls === 1) o += 64; else if (cls === 2) { const shade = b[o] === 1; o += 3; const points = i32(); o += points * 44; const corners = i32(); o += corners * 2; const paint = paints[i32()]; i32(); const from = f32(), to = f32(); o += 17; out.push({ name, paint, points, corners, shade, from, to }); } else throw new Error(`worldlaid: a node of class ${cls} among the shapes`); for (let k = 0; k < kids; k++) node(); };
  node(); return out;
}

const middle = (rows, list) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const i of list) for (let c = 0; c < 3; c++) { const v = rows[ROW * i + c]; lo[c] = Math.min(lo[c], v); hi[c] = Math.max(hi[c], v); } const at = lo.map((v, c) => (v + hi[c]) / 2); let r = 0; for (const i of list) r = Math.max(r, Math.hypot(...at.map((v, c) => rows[ROW * i + c] - v))); return { at, r: r + 0.5 }; };
const push = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };

function planOf(parts, index, rows) {
  const by = new Map(parts.map((p, i) => [p.name, i])), families = new Map(); let copies = 0;
  for (const s of index.shapes) {
    const own = s.meshes.map((m) => { const i = by.get(m.name); if (i === undefined) throw new Error(`worldlaid: ${m.name} is in the list and not in the file of the shapes`); return i; }); if (!own.length) throw new Error(`worldlaid: ${s.name} has nothing to stand`);
    for (const i of own) { const { from, to } = parts[i]; if (!(to > from) || parts[i].points > MOST) throw new Error(`worldlaid: ${parts[i].name} is drawn from ${from} to ${to} m and has ${parts[i].points} points`) }
    // (a part may stay while another one of the same shape changes: a version is what is there between two distances where anything changes)
    const ends = [...new Set(own.flatMap((i) => [parts[i].from, parts[i].to]))].sort((a, b) => a - b), versions = ends.slice(1).map((to, k) => ({ from: ends[k], to, parts: own.filter((i) => parts[i].from <= ends[k] && parts[i].to >= to) })), hole = versions.find((v) => !v.parts.length); if (hole) throw new Error(`worldlaid: ${s.name} is not there between ${hole.from} and ${hole.to} m`);
    const family = push(families, versions.map((v) => `${v.from}-${v.to}`).join(' '), () => ({ spans: versions.map(({ from, to }) => ({ from, to })), squares: new Map() })); copies += s.copies;
    for (let i = s.first; i < s.first + s.copies; i++) { for (let c = 0; c < ROW; c++) if (!Number.isFinite(rows[ROW * i + c])) throw new Error(`worldlaid: copy ${i} of ${s.name} stands nowhere`); push(family.squares, `${Math.floor(rows[ROW * i] / WIDE)},${Math.floor(rows[ROW * i + 2] / WIDE)}`, () => []).push([i, versions]); }
  }
  const groups = [], meshes = [];
  for (const { spans, squares } of families.values()) {
    const wide = spans.findIndex((v) => v.from >= FAR || v.to > LONG), gate = wide < 0 ? spans.length : wide;   // the versions from here on lie in wide squares
    for (const list of squares.values()) {
      const { at, r } = middle(rows, list.map(([i]) => i)), first = meshes.length;
      const weld = (own, k, side, circle) => { const open = new Map(), { from, to } = spans[k], lo = side === 2 && k === gate ? 0 : k ? from + circle.r : Math.max(0, from - circle.r), hi = side === 1 && k === gate - 1 ? ALWAYS : to + circle.r;
        for (const [i, versions] of own) for (const p of versions[k].parts) { const { paint, shade, points, corners } = parts[p], key = `${paint}|${shade}`; let m = open.get(key); if (!m || m.points + points > MOST) { m = { group: groups.length, at: circle.at, lo, hi, side, shade, paint: p, points: 0, corners: 0, runs: [] }; open.set(key, m); meshes.push(m); } m.runs.push([p, i]); m.points += points; m.corners += corners; } };
      if (gate) { const small = new Map(); for (const c of list) push(small, `${Math.floor(rows[ROW * c[0]] / NEAR)},${Math.floor(rows[ROW * c[0] + 2] / NEAR)}`, () => []).push(c); for (const own of small.values()) { const circle = middle(rows, own.map(([i]) => i)); for (let k = 0; k < gate; k++) weld(own, k, gate < spans.length ? 1 : 0, circle); } }
      for (let k = gate; k < spans.length; k++) weld(list, k, gate ? 2 : 0, { at, r });
      groups.push({ at, gate: gate && gate < spans.length ? spans[gate].from + r : 0, first, count: meshes.length - first }); } }
  return { groups, meshes, rows, copies };
}
// side 0: its own distances alone; 1: while its group is near; 2: once its group is far
function listOf({ groups, meshes, rows }) {
  const out = [groups.length, meshes.length, meshes.reduce((n, m) => n + m.runs.length, 0), rows.length / ROW]; for (const g of groups) out.push(...g.at, g.gate, g.first, g.count);
  for (const m of meshes) out.push(...m.at, m.lo, m.hi, m.side, m.shade ? 1 : 0, m.paint, m.runs.length, m.points, m.corners); for (const m of meshes) for (const [p, i] of m.runs) out.push(p, i);
  const a = new Float32Array(out.length + rows.length); a.set(out); a.set(rows, out.length); return Buffer.from(a.buffer);
}

function scriptOf(parts) { return fs.readFileSync(path.join(__dirname, 'script', SCRIPT), 'utf8').replace('--[[PARTS]]', () => parts.map((p) => { if (!/^\w+$/.test(p.name)) throw new Error(`worldlaid: "${p.name}" is no name for a shape`); return `'${p.name}'`; }).join(', ')); }

function layInto(folder) {
  const ini = path.join(folder, 'extension/ext_config.ini'), at = (f) => path.join(folder, f), beside = (f) => path.join(folder, 'extension', BESIDE, f), model = fs.existsSync(at(MODEL)) ? at(MODEL) : beside(MODEL);
  for (const f of [ini, at('shapes.json'), at('shapes.bin'), model]) if (!fs.existsSync(f)) throw new Error(`worldlaid: ${f} is not there; the world is written first, with its shapes once`);
  const index = JSON.parse(fs.readFileSync(at('shapes.json'), 'utf8')), raw = fs.readFileSync(at('shapes.bin')), n = index.shapes.reduce((s, q) => s + q.copies, 0); if (raw.length !== 4 * ROW * n) throw new Error(`worldlaid: shapes.bin holds ${raw.length / 4 / ROW} copies and shapes.json says ${n}`);
  const rows = new Float32Array(ROW * n); for (let i = 0; i < rows.length; i++) rows[i] = raw.readFloatLE(4 * i); const parts = partsOf(fs.readFileSync(model)), plan = planOf(parts, index, rows), script = scriptOf(parts), had = fs.readFileSync(ini, 'utf8').split(INI).join('').trimEnd();   // all that can fail comes before the first write
  fs.mkdirSync(beside(''), { recursive: true }); fs.writeFileSync(beside(LIST), listOf(plan)); if (model !== beside(MODEL)) fs.renameSync(model, beside(MODEL)); fs.writeFileSync(at(`extension/${SCRIPT}`), script); fs.writeFileSync(ini, `${had}\r\n\r\n${INI}`);
  return { files: [SCRIPT, `${BESIDE}/${MODEL}`, `${BESIDE}/${LIST}`], meshes: plan.meshes.length, copies: plan.copies };
}
module.exports = { layInto, planOf, partsOf, listOf, scriptOf, NEAR, WIDE, FAR, MOST };
