// worldstream.js: WHICH FILES OF A WRITTEN TRACK MAY COME AND GO WITH THE DRIVER, and the lines that say so to the Shaders Patch. The patch's own streaming (docs.acstuff.club/tracks/kn5-streaming) keeps the meshes of the files
// it is given in a cache of its own, loads what is near and lets it go again. A streamed mesh is no longer in the scene: no script finds it and nothing that names a mesh reaches it. So the rule asks the track itself, every time,
// what is named in it: its models, its settings with all they take in, its scripts. No list of names stands here.
//
//   ruleOf(folder)              -> { files, stream, not: [{ file, why, open }], said, materials, small, look }   files: every model with its bytes, materials and points; not: what stays, with its reason; open: nothing
//                                  in the files settles it, so it stays until it was tried in the game; said: settings that name meshes and shall say what those wear; materials: { sum, names } of the streamed ones; small: what to leave out to come under MOST
//   blockOf(rule, files, reach) -> the lines for extension/ext_config.ini; reach: null or Infinity for whole files, near and far versions alike; a distance for only the pieces that are gone by then
//   twin(from, to, { files, reach }) -> { rule, files }     the same track once more, its big files second names of the first one's, with those lines and today's shapes.lua. The first is only read
//   lay(folder, { reach })      -> { rule, files, kept }   the same two files changed in the folder itself, each kept beside as <file>.before-stream. Undone by giving those two their names back (stretch.lua may stay: nothing starts it then)
//   nearOnly(folder, reach)     -> rule or null        for a folder that is being written: the lines put in anew, or, without a reach, taken out
//   readModel(file)             -> { bytes, nodes, materials, meshes: [{ name, material, points, corners, to, drawn }] }   to: from how far off it is no longer drawn; 0: never
//   nearOf(rule, files, reach)  -> { files, whole, names, points }   whole: those that stream whole at any reach; of the others only the pieces that are gone by `reach` metres, as names with ? in them; points: the bytes of both
//
// NO HOLES: the game draws a piece many times as far as it says, and the patch has let it go by then. So the track gets a script that sets the game's factor by the camera and the lens (script/stretch.lua). And two keys the patch's page does not
// name: by itself it leaves out large pieces and those that are not cut off at the far plane, which is all of the land (KEYS).
//
// WHAT STAYS, AND WHY. What is hit, and the starts and pits: a file that is streamed whole is read for its pictures only. What a script finds by name or by what it wears. What a lamp is read off. The grass that is taken out for the
// patch's own. What wears a picture made in the settings or out of an archive: the patch does not cache it. What asks to be drawn last: the order between streamed and not is not kept.
// A SETTING THAT NAMES MESHES does not reach a streamed one, one that names what they wear does. And it keeps the patch from
// streaming them at all, as far as was seen: no cache was ever written of the land, whose meshes one setting names. So where all who wear a thing are meant, that setting says the materials instead (said); where they are not, the file stays.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const KEYS = ['MAX_BSPHERE_RADIUS = 100000', 'INCLUDE_MESHES_WITHOUT_FAR_PLANE_CLIPPING = 1'], STRETCH = 'extension/stretch.lua';
const MOST = 1000;   // materials: "no more than 1k, or something like that", the patch's page says
const OPEN = '; >>> only what is near is on the card', SHUT = '; <<< only what is near is on the card', BEFORE = '.before-stream', INI = 'extension/ext_config.ini', LUA = 'extension/shapes.lua', SHAPES = 'extension/shapes/shapes.kn5';
const HEAD = /^; written by the track builder: how the hub's world looks/, LINK = 1 << 20;   // B: from here on a twin's file is a second name and not a copy

// ---- what is in a model ----
// only what names things comes into memory: the ground alone is a gigabyte
function readModel(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, held = Buffer.alloc(1 << 16); let o = 0, from = 0, to = 0;
    const take = (n) => { if (o < from || o + n > to) { if (n < 0 || o + n > size || n > held.length) throw new Error(`${path.basename(file)} ends too soon`); from = o; to = o + fs.readSync(fd, held, 0, Math.min(held.length, size - o), o); if (o + n > to) throw new Error(`${path.basename(file)} could not be read`); } o += n; return o - n - from; };
    const i32 = () => held.readInt32LE(take(4)), str = () => { const n = i32(), at = take(n); return held.toString('utf8', at, at + n); }, magic = take(6);
    if (held.toString('latin1', magic, magic + 6) !== 'sc6969') throw new Error(`${path.basename(file)} is no kn5`); if (i32() > 5) i32();
    for (let k = i32(); k > 0; k--) { i32(); str(); const n = i32(); o += n; }
    const materials = []; for (let k = i32(); k > 0; k--) { materials.push(str()); str(); o += 6; for (let p = i32(); p > 0; p--) { str(); o += 40; } for (let s = i32(); s > 0; s--) { str(); i32(); str(); } }
    const nodes = [], meshes = [], node = () => {
      const cls = i32(), name = str(), kids = i32(); o += 1;
      if (cls === 1) { o += 64; nodes.push(name); }
      else if (cls === 2) { o += 3; const points = i32(); o += points * 44; const corners = i32(); o += corners * 2; const material = materials[i32()]; o += 8; const to = held.readFloatLE(take(4)); o += 16; const drawn = held[take(1)] === 1; meshes.push({ name, material, points, corners, to, drawn }); }
      else throw new Error(`${path.basename(file)} has a node of class ${cls}`);
      for (let k = 0; k < kids; k++) node(); };
    node(); if (o !== size) throw new Error(`${path.basename(file)} has ${size - o} bytes left over`); return { bytes: size, nodes, materials, meshes };
  } finally { fs.closeSync(fd); }
}
const modelsOf = (folder) => { const at = path.join(folder, 'models.ini'); if (!fs.existsSync(at)) throw new Error(`worldstream: ${folder} is no track of ours: it has no models.ini`); return sectionsOf(fs.readFileSync(at, 'utf8')).filter((s) => /^MODEL_/i.test(s.name)).map((s) => ({ file: value(s, 'FILE'), moved: ['POSITION', 'ROTATION'].some((k) => /[1-9]/.test(value(s, k) || '')) })); };

// ---- what the settings and the scripts name ----
const bare = (l) => l.replace(/(^|\s);.*$/, '').trim(), value = (s, key) => (s.keys.find(([k]) => k.toUpperCase() === key) || [])[1];
function sectionsOf(text) { const out = []; for (const raw of text.split(/\r?\n/)) { const l = bare(raw), head = /^\[(.+)\]$/.exec(l); if (head) { out.push({ name: head[1].trim(), keys: [] }); continue; } const i = l.indexOf('='); if (i > 0 && out.length) out[out.length - 1].keys.push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); } return out; }
const listed = (v) => (v || '').split(',').map((q) => q.trim().replace(/^(['"])(.*)\1$/, '$2')).filter(Boolean);
// all sections, with those of the files the settings take in; the patch's own common files are not the track's
// texts: file -> what it is to say, where that is not written yet. from: the file a section stands in
function settingsOf(folder, texts = new Map()) {
  const ext = path.join(folder, 'extension'), seen = new Set(), out = [];
  const read = (name) => { if (seen.has(name)) return; seen.add(name); const at = path.join(ext, name); if (!fs.existsSync(at)) { if (/^common[\\/]/.test(name)) return; throw new Error(`worldstream: the settings take in ${name}, and it is not there`); }
    for (const s of sectionsOf(texts.has(name) ? texts.get(name) : fs.readFileSync(at, 'utf8'))) { const other = /^INCLUDE(?:\s*:\s*(.+))?$/i.exec(s.name); if (other) for (const f of [...listed(other[1]), ...listed(value(s, 'INCLUDE'))]) read(f); else out.push({ ...s, from: name }); } };
  read('ext_config.ini'); return out;
}
// every text in a script that could be the name of a thing: the names lie in tables as often as in the call itself. One that is put together ('LAMP_' .. i) counts by how it begins
function saidIn(folder, name, seen = new Set()) {
  if (seen.has(name)) return []; seen.add(name); const at = path.join(folder, 'extension', name); if (!fs.existsSync(at)) throw new Error(`worldstream: the settings start ${name}, and it is not there`);
  const lua = fs.readFileSync(at, 'utf8').replace(/--(?!\[\[).*$/gm, ''), out = []; if (!/\bfind(?:Meshes|Nodes|Any|SkinnedMeshes|ByClass)\b|\brequire\b/.test(lua)) return out;   // it looks for nothing
  if (/\bac\.find(?:Meshes|Nodes|Any|SkinnedMeshes)\s*\(\s*(['"])\?\1/.test(lua)) out.push({ by: name, all: true });
  for (const m of lua.matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1(\s*\.\.)?/g)) out.push({ by: name, says: m[2] + (m[3] && /^[A-Za-z]\w{2,}$/.test(m[2]) ? '?' : '') });
  for (const m of lua.matchAll(/\brequire\s*\(?\s*(['"])([^'"]+)\1/g)) if (fs.existsSync(path.join(folder, 'extension', `${m[2]}.lua`))) out.push(...saidIn(folder, `${m[2]}.lua`, seen)); return out;
}
// a filter as the patch reads it, as far as we write any: names with commas between, ? for any piece of a name, { material:name }. Anything else is told by null
function filterOf(text) {
  const name = (q) => new RegExp(`^${q.replace(/[.*+^${}()|[\]\\]/g, '\\$&').replace(/\?/g, '.*')}$`, 'i'), tests = [];
  for (const q of listed(text)) { const worn = /^\{\s*material:([\w.?]+)\s*\}$/.exec(q); if (worn) { const re = name(worn[1]); tests.push((n, m) => m !== undefined && re.test(m)); } else if (/^[\w.? -]+$/.test(q)) { const re = name(q); tests.push((n) => re.test(n)); } else return null; }
  return tests.length ? (n, m) => tests.some((t) => t(n, m)) : null;
}

// what the settings say of a mesh by what it wears: not cut off at the far plane, throws no shade
const wornWith = (key, says) => (ini) => { const l = sectionsOf(ini).filter((s) => value(s, key) === says && value(s, 'MATERIALS')).map((s) => filterOf(value(s, 'MATERIALS').split(',').map((m) => `{ material:${m.trim()} }`).join(','))).filter(Boolean); return (m) => l.some((is) => is('', m)); };
const uncutBy = wornWith('DISABLE_FAR_PLANE_CLIPPING', '1'), shadelessBy = wornWith('CAST_SHADOWS', '0'), bothFacesBy = wornWith('DOUBLE_FACE_SHADOW_BIASED', '1'), clearBy = wornWith('IS_TRANSPARENT', '1');

// ---- the rule ----
function ruleOf(folder) {
  const ini = path.join(folder, INI); if (!fs.existsSync(ini) || !HEAD.test(fs.readFileSync(ini, 'utf8'))) throw new Error(`worldstream: ${folder} is no track of ours: its settings were not written by the track builder`);
  const sections = settingsOf(folder); if (sections.some((s) => /^KN5_STREAMING/i.test(s.name))) throw new Error(`worldstream: ${folder} is streamed already`);
  const files = modelsOf(folder).map(({ file, moved }) => { try { const m = readModel(path.join(folder, file)), drawn = m.meshes.filter((q) => q.drawn); return { file, moved, ...m, worn: new Set(m.meshes.map((q) => q.material)), points: drawn.reduce((s, q) => s + 44 * q.points + 2 * q.corners, 0) }; } catch (e) { if (e.code) throw e; return { file, moved, unread: e.message, bytes: fs.statSync(path.join(folder, file)).size, nodes: [], meshes: [], materials: [], worn: new Set(), points: 0 }; } });
  if (!files.length) throw new Error(`worldstream: ${folder} lists no models`);
  const kept = new Map(), keep = (f, why, open = false) => { const had = kept.get(f.file); if (!had || (had.open && !open)) kept.set(f.file, { file: f.file, why, open }); };
  const wearing = (names, why, open) => { const is = filterOf(names); for (const f of files) if (!is) keep(f, `${why}, by a filter that is not read here: ${names}`, true); else { const m = [...f.worn].find((w) => is(w)); if (m) keep(f, `${why}: ${m}`, open); } };
  const named = (names, why, open) => { const is = filterOf(names); for (const f of files) if (!is) keep(f, `${why}, by a filter that is not read here: ${names}`, true); else { const m = f.meshes.find((q) => is(q.name, q.material)); if (m) keep(f, `${why}: ${m.name}`, open); } };

  for (const f of files) {
    if (f.unread) { keep(f, `it cannot be read: ${f.unread}`, true); continue; }
    if (f.moved) keep(f, 'models.ini moves or turns it, and the patch does not say what becomes of that', true);
    const hit = f.meshes.find((m) => !m.drawn || /^\d/.test(m.name)), spot = f.nodes.find((n) => /^AC_/.test(n)); if (hit) keep(f, `what is hit lies in it: ${hit.name}`); if (spot) keep(f, `starts and pits lie in it: ${spot}`);
  }
  // the scripts: a text that is the name of a thing in a file keeps that file
  for (const s of sections.filter((q) => /^SCRIPT_/i.test(q.name))) for (const name of [value(s, 'SCRIPT')].filter(Boolean)) {
    const said = saidIn(folder, name), exact = new Map(), loose = [];
    for (const q of said) { if (q.all) { for (const f of files) keep(f, `${q.by} asks for every mesh there is`); continue; } if (/^\?*$/.test(q.says)) continue; if (/^[\w. -]+$/.test(q.says)) exact.set(q.says.toLowerCase(), q.by); else { const is = filterOf(q.says); if (is) loose.push({ is, by: q.by }); } }
    for (const f of files) { let found = null; for (const [n, m] of [...f.nodes.map((v) => [v]), ...f.meshes.map((v) => [v.name, v.material])]) { const by = exact.get(n.toLowerCase()) || (loose.find((q) => q.is(n, m)) || {}).by; if (by) { found = `${by} finds a thing in it: ${n}`; break; } } if (found) keep(f, found); }
  }
  // the settings
  const said = [];
  for (const s of sections) {
    const kind = s.name.replace(/_(?:\.\.\.|\d+)$/, '');
    for (const [k, v] of s.keys) if (/^ORIGINAL_GRASS_MATERIALS$/i.test(k)) wearing(v, 'grass the patch takes out for its own'); else if (/^LIGHT/i.test(kind) && /^MATERIALS?$/i.test(k)) wearing(v, 'a lamp is read off what wears it'); else if (/(^|_)(MESHES|MESH|NODES|NODE)$/i.test(k) && !/^\d+$/.test(v) && v) {
      if (/^LIGHT/i.test(kind)) { named(v, 'a lamp is read off it'); continue; }
      const is = filterOf(v), all = files.flatMap((f) => f.meshes), own = is ? all.filter((m) => is(m.name, m.material)) : [], worn = new Set(own.map((m) => m.material));
      if (kind.toUpperCase() === 'SHADER_REPLACEMENT' && k.toUpperCase() === 'MESHES' && is && !value(s, 'MATERIALS') && all.every((m) => !worn.has(m.material) || is(m.name, m.material))) { if (own.length) said.push({ worn, by: v }); }
      else named(v, `[${s.name}] names a mesh of it, and that does not reach a streamed one`, true);
    }
    const mats = value(s, 'MATERIALS'); if (!mats) continue;
    if (value(s, 'RENDER_LAST') === '1') wearing(mats, 'it asks to be drawn last, and the order between streamed and not is not kept', true);
    if (s.keys.some(([k, v]) => /^RESOURCE_COLOR/i.test(k) || (/^RESOURCE_TEXTURE/i.test(k) && /\.zip|^rgb/i.test(v)))) wearing(mats, 'it wears a picture made in the settings or out of an archive, which is not cached');
  }
  const stream = files.filter((f) => !kept.has(f.file)), count = (l) => ({ sum: l.reduce((n, f) => n + f.worn.size, 0), names: new Set(l.flatMap((f) => [...f.worn])).size }), materials = count(stream);
  // over MOST: what brings the fewest bytes for each of its materials goes out first
  const small = []; let left = materials.sum; for (const f of [...stream].sort((a, b) => a.points / a.worn.size - b.points / b.worn.size)) { if (left <= MOST) break; small.push(f); left -= f.worn.size; }
  for (const f of [...small].sort((a, b) => b.points - a.points)) if (left + f.worn.size <= MOST) { small.splice(small.indexOf(f), 1); left += f.worn.size; }   // and what fits after all comes back
  return { files, said, stream: stream.map((f) => f.file), not: files.filter((f) => kept.has(f.file)).map((f) => kept.get(f.file)), materials, small: small.map((f) => f.file), left };
}

// ---- the near pieces alone ----
// For trying things: only the pieces stream that are gone by a reach, and the far versions stay loaded.
// The names of our meshes go from the large to the small (PLACE_dam_0_17: the first, near version's 17th piece), so a beginning that only near pieces have stands for all of them. What brings less than WORTH by a name of its own is
// left: it stays loaded, which is never wrong
const WORTH = 1e5, bytesOf = (m) => 44 * m.points + 2 * m.corners;
function nearOf(rule, only, reach) {
  const all = rule.files.filter((f) => only.includes(f.file)).flatMap((f) => f.meshes.map((m) => ({ ...m, file: f.file }))), far = new Set(all.filter((m) => !(m.to > 0 && m.to <= reach)).map((m) => m.name)), names = [], files = new Set(); let points = 0;
  // a minus in a name (LAND_x-640_...) was not read by the patch, as far as was seen: no cache was written by such names, and one was by ?. So ? stands for it, unless that would take a far piece too
  const sayable = (name) => { if (!name.includes('-')) return name; const wide = name.replace(/-/g, '?'), is = filterOf(wide); return [...far].some((n) => is(n)) ? null : wide; };
  const go = (head, list) => {
    const near = list.filter((m) => !far.has(m.name)), bytes = near.reduce((n, m) => n + bytesOf(m), 0); if (bytes < WORTH) return;
    if (near.length === list.length) { const name = sayable(list.every((m) => m.name === list[0].name) ? list[0].name : `${head}?`); if (name === null) return; names.push(name); points += bytes; for (const m of near) files.add(m.file); return; }
    const by = new Map(); for (const m of list) { const next = m.name.slice(head.length).match(/^[^_]*_?/)[0], to = head + next; if (!by.has(to)) by.set(to, []); by.get(to).push(m); }
    // a name that ends here has the longer ones after it under its own beginning ("A_1", "A_1_L"): it is taken by itself
    for (const [to, l] of by) { const own = l.filter((m) => m.name === to), more = l.filter((m) => m.name !== to); if (own.length) go(to, own); if (more.length) go(to, more); } };
  go('', all); return { files: only.filter((f) => files.has(f)), names, points };
}

// ---- the lines ----
function blockOf(rule, only = rule.stream, reach = null) {
  const near = reach === null || reach === Infinity ? { files: only, names: ['?'] } : nearOf(rule, only, reach); if (!near.files.length) throw new Error('worldstream: no file of this track may be streamed');
  return [OPEN, '[KN5_STREAMING_...]', `FILES = ${near.files.join(', ')}`, `MESHES = ${near.names.join(', ')}`, ...KEYS, 'LAYOUT_SPECIFIC = 0', 'INCLUDE_PHYSICS_MESHES = 0', '', '[SCRIPT_...]', `SCRIPT = ${path.basename(STRETCH)}`, SHUT, ''].join('\r\n');
}
const withBlock = (text, block) => `${text}${text.endsWith('\n') ? '' : '\r\n'}\r\n${block}`;
const without = (text) => { const a = text.indexOf(OPEN); if (a < 0) return text; const b = text.indexOf(SHUT, a); if (b < 0) throw new Error('worldstream: the lines were begun in the settings and never ended: they were changed by hand'); return text.slice(0, a).replace(/\r\n$/, '') + text.slice(b + SHUT.length).replace(/^\r?\n/, ''); };
// a folder's files may be second names of another's: a new file takes the old name, nothing is written into the old one
const put = (file, data) => { const t = `${file}.new`; fs.writeFileSync(t, data); fs.renameSync(t, file); };
// a section that names meshes, of whose materials no other mesh wears one, says the materials instead
function wornNotNamed(text, rule) { for (const { by, worn } of rule.said) { const line = text.split(/\r?\n/).find((l) => /^\s*MESHES\s*=/.test(l) && bare(l).replace(/^MESHES\s*=\s*/, '') === by); if (!line) throw new Error(`worldstream: MESHES = ${by} stands in a file the settings take in: it is changed by hand there`); text = text.replace(line, () => `MATERIALS = ${[...worn].join(', ')}`); } return text; }
const stretchOf = () => fs.readFileSync(path.join(__dirname, 'script', path.basename(STRETCH)), 'utf8');
// the files as they shall be, worked out before anything is written
function madeFor(folder, only, reach) {
  const rule = ruleOf(folder), files = only || rule.stream, no = files.filter((f) => !rule.files.some((q) => q.file === f)); if (no.length) throw new Error(`worldstream: ${no.join(', ')}: not among the track's models`);
  const out = new Map([[INI, withBlock(wornNotNamed(fs.readFileSync(path.join(folder, INI), 'utf8'), rule), blockOf(rule, files, reach))], [STRETCH, stretchOf()]]);
  if (fs.existsSync(path.join(folder, LUA))) { const L = require('./worldlaid.js'), shapes = path.join(folder, SHAPES); if (!fs.existsSync(shapes)) throw new Error(`worldstream: ${folder} has ${LUA} and not ${SHAPES}`); out.set(LUA, L.scriptOf(L.partsOf(fs.readFileSync(shapes)))); }
  return { rule, files, out };
}
const walk = (dir, d = '') => fs.readdirSync(path.join(dir, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(dir, path.join(d, e.name)) : [path.join(d, e.name)]));
function copyOf(from, to) {   // the same track under another name: its soft dark is found by the folder's name
  const a = path.resolve(from), b = path.resolve(to), own = path.basename(a), name = path.basename(b); if (fs.existsSync(b)) throw new Error(`worldstream: ${to} is there already`); if (`${b}${path.sep}`.toLowerCase().startsWith(`${a}${path.sep}`.toLowerCase())) throw new Error(`worldstream: ${to} lies inside the track itself`);
  const LAY = require('./fxlay.js'), one = (f, t) => { fs.mkdirSync(path.dirname(t), { recursive: true }); if (fs.statSync(f).size < LINK) fs.copyFileSync(f, t); else { try { fs.linkSync(f, t); } catch (e) { throw new Error(`worldstream: ${t} cannot be a second name of ${f} (${e.code}): the new folder must be on the same drive`); } } };
  for (const f of walk(a)) one(path.join(a, f), path.join(b, f === `${own}.vao-patch` ? `${name}.vao-patch` : f));
  const spares = LAY.sparesOf(a); if (fs.existsSync(spares)) for (const f of walk(spares)) one(path.join(spares, f), path.join(LAY.sparesOf(b), f));   // or the first one's would be taken for the twin's
}
function twin(from, to, { files = null, reach = null } = {}) { const made = madeFor(from, files, reach); copyOf(from, to); for (const [f, data] of made.out) put(path.join(to, f), data); return made; }
function lay(folder, { reach = null } = {}) {
  const made = madeFor(folder, null, reach), kept = [...made.out.keys()].filter((f) => fs.existsSync(path.join(folder, f))).map((f) => f + BEFORE), had = kept.find((f) => fs.existsSync(path.join(folder, f))); if (had) throw new Error(`worldstream: ${had} is there already: it was laid before, or was not cleared away`);
  for (const f of kept) fs.copyFileSync(path.join(folder, f.slice(0, -BEFORE.length)), path.join(folder, f), fs.constants.COPYFILE_EXCL);
  for (const [f, data] of [...made.out].reverse()) put(path.join(folder, f), data); return { ...made, kept };
}
function nearOnly(folder, reach) { const at = path.join(folder, INI), text = fs.readFileSync(at, 'utf8'), plain = without(text); if (plain !== text) put(at, plain); if (!reach) { fs.rmSync(path.join(folder, STRETCH), { force: true }); return null; } const rule = ruleOf(folder); put(path.join(folder, STRETCH), stretchOf()); put(at, withBlock(wornNotNamed(plain, rule), blockOf(rule, rule.stream, reach))); return rule; }

module.exports = { ruleOf, blockOf, nearOf, twin, copyOf, lay, nearOnly, readModel, filterOf, settingsOf, uncutBy, shadelessBy, bothFacesBy, clearBy, without, wornNotNamed, MOST, BEFORE };
