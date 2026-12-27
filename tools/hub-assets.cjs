// tools/hub-assets.cjs: ONE COMMAND REBUILDS AN AREA'S FILES from its own scripts, and says what they weigh.
//
//   node tools/hub-assets.cjs <area> [script ...] [--check]     e.g.  node tools/hub-assets.cjs kit tank
//
// It runs each tools/blender/<area>/*.py in Blender with no window (`-- <out folder> <downloads folder>`), packs every .glb they wrote, gives each new
// file its row in app/home/world/assets/<area>/manifest.json, and prints the sizes against the caps. Scripts whose names end in _still are pictures
// for the eye, not files the app ships, and are left out. --check runs nothing: it only reads the folder and says what is wrong with it.
//   downloads   tools/blender/<area>/fetch.json, a list of { "to": "<folder>/<file>", "url", "unzip": true }: scans fetched once into the downloads
//               folder (HUB_DOWNLOADS, else a folder in the system's temp), never into the repo. Allowed: Poly Haven and ambientCG, both CC0
//   Blender     HUB_BLENDER, else where Steam puts it
//   packing     the exporter writes masks in 16 or 32 bits and normals in 32; they go to 8 and 16 (glTF's own KHR_mesh_quantization)
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), ASSETS = path.join(ROOT, 'app/home/world/assets'), SCRIPTS = path.join(__dirname, 'blender');
const BLENDER = process.env.HUB_BLENDER || 'C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe';
const HOSTS = /^https:\/\/(dl\.polyhaven\.org|ambientcg\.com)\//;
// THE CAPS, in bytes. The whole map with every surface: measured with the hub open and its nine places visited (1600 x 900, no installed cars), the page holds 3.4 GB on the card, of it
// 1.6 GB frames and shadows, 1.0 GB shapes, 0.8 GB pictures, and these files are 0.1 GB. Measured again when every place had its things from Blender (324 MB of these): the page asks 2.5 GB of the card with
// the hub open and 2.9 GB after those nine places, 0.14 and 0.26 more than before, so a card of 8 GB keeps the room it had but for that. The cap stands just over what is used: whoever adds a sheet looks here first. An area carries shapes and
// at most a picture or two of its own, for the kit's surfaces are already paid for; a family of things with a sheet of its own (kit/baked.js) may ask for `most`.
const CAPS = { whole: { fileBytes: 340e6, videoBytes: 340e6 }, area: { fileBytes: 5e6, videoBytes: 5e6 }, most: { fileBytes: 25e6, videoBytes: 25e6 }, kit: { fileBytes: 30e6, videoBytes: 30e6 } };
const LICENCES = ['CC0-1.0', 'own'];
// CC BY 4.0 as well, but only with its page, its credit line and what was changed in the row, and the credit in README.md, where whoever takes the program reads it
const credited = (r, readme) => r.licence === 'CC-BY-4.0' && /^https:\/\//.test(r.source || '') && !!r.credit && !!r.changes && readme().includes(r.credit);
const readmeText = () => fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');

function readGlb(b) {
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a .glb file');
  const n = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + n).toString('utf8')), at = 20 + n;
  return { json, bin: at + 8 <= b.length ? b.subarray(at + 8, at + 8 + b.readUInt32LE(at)) : Buffer.alloc(0) };
}
function writeGlb(json, bin) {
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - j.length % 4) % 4, 0x20)]); const b = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const h = Buffer.alloc(20), c = Buffer.alloc(8); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + b.length, 8); h.writeUInt32LE(j.length, 12); h.writeUInt32LE(0x4e4f534a, 16);
  c.writeUInt32LE(b.length, 0); c.writeUInt32LE(0x004e4942, 4); return Buffer.concat([h, j, c, b]);
}
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, COUNT = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
// a .glb with shapes only -> the same shapes, smaller. Packing twice changes nothing
function packGlb(buf) {
  const { json, bin } = readGlb(buf);
  if ((json.images || []).length || (json.textures || []).length) throw new Error('a picture inside the .glb: pictures are files of their own');
  if ((json.buffers || []).some((b) => b.uri)) throw new Error('the .glb reaches for another file');
  const role = new Map(); for (const m of json.meshes || []) for (const p of m.primitives) { if (p.indices !== undefined) role.set(p.indices, 'INDEX'); for (const [k, i] of Object.entries(p.attributes)) role.set(i, k); }
  const parts = [], views = []; let at = 0, quant = false;
  const read = (a) => { const v = json.bufferViews[a.bufferView], n = COUNT[a.type], s = SIZE[a.componentType], step = v.byteStride || n * s, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n);
    const get = { 5120: 'readInt8', 5121: 'readUInt8', 5122: 'readInt16LE', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }[a.componentType];
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = bin[get](o + i * step + c * s); return out; };
  json.accessors.forEach((a, i) => { const r = role.get(i), n = COUNT[a.type]; const data = read(a); let out, stride;
    const top = { 5121: 255, 5123: 65535 }[a.componentType] || 1, floats = a.componentType === 5126, clamp = (x, lo) => Math.max(lo, Math.min(1, x));
    if (r === 'INDEX') { let top = 0; for (const x of data) if (x > top) top = x; const small = top < 65535; a.componentType = small ? 5123 : 5125; out = Buffer.from((small ? Uint16Array : Uint32Array).from(data).buffer); }
    else if (a.componentType !== 5121 && /^COLOR_/.test(r)) { const m = new Uint8Array(a.count * 4).fill(255); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) m[k * 4 + c] = Math.round(clamp(data[k * n + c] / top, 0) * 255); out = Buffer.from(m.buffer); a.type = 'VEC4'; a.componentType = 5121; a.normalized = true; }
    else if (floats && r === 'NORMAL') { const m = new Int16Array(a.count * 4); for (let k = 0; k < a.count; k++) for (let c = 0; c < 3; c++) m[k * 4 + c] = Math.round(clamp(data[k * 3 + c], -1) * 32767); out = Buffer.from(m.buffer); a.componentType = 5122; a.normalized = true; stride = 8; quant = true; }
    else { const v = json.bufferViews[a.bufferView], n1 = n * SIZE[a.componentType], step = v.byteStride || n1, o = (v.byteOffset || 0) + (a.byteOffset || 0); stride = v.byteStride; out = Buffer.from(bin.subarray(o, Math.min(o + a.count * step, bin.length))); }
    if (r !== 'POSITION') { delete a.min; delete a.max; }
    const pad = (4 - out.length % 4) % 4; views.push({ buffer: 0, byteOffset: at, byteLength: out.length, ...(stride ? { byteStride: stride } : {}), target: r === 'INDEX' ? 34963 : 34962 }); parts.push(out, Buffer.alloc(pad)); at += out.length + pad;
    a.bufferView = i; delete a.byteOffset; });
  json.bufferViews = views; const whole = Buffer.concat(parts); json.buffers = [{ byteLength: whole.length }];
  if (quant) for (const k of ['extensionsUsed', 'extensionsRequired']) json[k] = [...new Set([...(json[k] || []), 'KHR_mesh_quantization'])];
  return writeGlb(json, whole);
}

// what is in one area's folder and what is wrong with it (empty: nothing)
function checkArea(dir, area) {
  const wrong = [], mf = path.join(dir, 'manifest.json'), say = (s) => wrong.push(`${area}: ${s}`), out = { area, fileBytes: 0, videoBytes: 0, wrong, files: [] };
  if (!fs.existsSync(mf)) { say('no manifest.json'); return out; }
  let m; try { m = JSON.parse(fs.readFileSync(mf, 'utf8')); } catch (e) { say(`manifest.json does not read (${e.message})`); return out; }
  if (m.area !== area) say(`the manifest is for "${m.area}"`);
  const rows = new Map(); for (const r of m.files || []) { if (rows.has(r.file)) say(`${r.file} has two rows`); rows.set(r.file, r); }
  const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), `${rel}${e.name}/`) : [rel + e.name])), files = walk(dir).filter((f) => f !== 'manifest.json');
  for (const f of files) { const b = fs.readFileSync(path.join(dir, f)), r = rows.get(f); out.fileBytes += b.length; out.files.push({ file: f, bytes: b.length });
    if (!r) say(`${f} has no row in the manifest`);
    else { if (!LICENCES.includes(r.licence) && !credited(r, readmeText)) say(`${f}: its licence is "${r.licence}" (${LICENCES.join(' or ')}, or CC-BY-4.0 with its page, credit and changes in the row and the credit in README.md)`); if (!r.source || !r.author) say(`${f}: its row lacks a source or an author`); if (r.licence === 'CC0-1.0' && !/^https:\/\//.test(r.source)) say(`${f}: a CC0 file names the page it came from`); }
    if (/\.glb$/i.test(f)) { try { const { json, bin } = readGlb(b); out.videoBytes += bin.length; if ((json.images || []).length || /"uri"/.test(JSON.stringify(json))) say(`${f} carries a picture or reaches for another file`); if (/https?:/i.test(JSON.stringify(json))) say(`${f} holds a web address`); } catch (e) { say(`${f}: ${e.message}`); } }
    else if (/\.dds$/i.test(f)) out.videoBytes += b.length;
    else if (/\.(png|jpe?g|webp)$/i.test(f)) say(`${f}: pictures ship as .dds, which the graphics card keeps small`);
    else if (/https?:/i.test(b.toString('latin1'))) say(`${f} holds a web address`); }
  for (const f of rows.keys()) if (!files.includes(f)) say(`the manifest names ${f}, which is not there`);
  const caps = m.caps || {}, most = area === 'kit' ? CAPS.kit : CAPS.most;
  for (const k of ['fileBytes', 'videoBytes']) { if (!(caps[k] > 0)) say(`the manifest states no ${k} cap`); else { if (caps[k] > most[k]) say(`its ${k} cap ${caps[k]} is over the ${most[k]} an area may ask for`); if (out[k] > caps[k]) say(`${k} ${out[k]} is over its cap ${caps[k]}`); } }
  return out;
}
function checkAll(assets = ASSETS) {
  const areas = fs.readdirSync(assets, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => checkArea(path.join(assets, e.name), e.name)), wrong = areas.flatMap((a) => a.wrong), sum = (k) => areas.reduce((s, a) => s + a[k], 0);
  for (const k of ['fileBytes', 'videoBytes']) if (sum(k) > CAPS.whole[k]) wrong.push(`the whole: ${k} ${sum(k)} is over ${CAPS.whole[k]}`);
  return { areas, wrong, fileBytes: sum('fileBytes'), videoBytes: sum('videoBytes') };
}

function fetchAll(area, dl) {
  const list = path.join(SCRIPTS, area, 'fetch.json'); if (!fs.existsSync(list)) return;
  for (const { to, url, unzip } of JSON.parse(fs.readFileSync(list, 'utf8'))) {
    const p = path.resolve(dl, to); if (!p.startsWith(path.resolve(dl) + path.sep)) throw new Error(`fetch.json: ${to} leaves the downloads folder`);
    if (!HOSTS.test(url)) throw new Error(`fetch.json: ${url} is not Poly Haven or ambientCG`);
    if (fs.existsSync(p)) continue; fs.mkdirSync(path.dirname(p), { recursive: true }); console.log(`fetching ${to}`);
    const r = spawnSync('curl', ['-sSfL', '-A', 'asset-fetch/1.0', '-o', `${p}.part`, url], { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true }); if (r.status !== 0) throw new Error(`${url} did not download`);
    if (unzip) { const z = spawnSync(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:/Windows', 'System32/tar.exe') : 'unzip', process.platform === 'win32' ? ['-xf', `${p}.part`, '-C', path.dirname(p)] : ['-qo', `${p}.part`, '-d', path.dirname(p)], { stdio: 'inherit', windowsHide: true }); if (z.status !== 0) throw new Error(`${to} did not unpack`); }
    fs.renameSync(`${p}.part`, p); }
}

async function main(argv) {
  const check = argv.includes('--check'), [area, ...only] = argv.filter((a) => a !== '--check');
  if (!area || !/^[a-z0-9_-]+$/.test(area)) throw new Error('usage: node tools/hub-assets.cjs <area> [script ...] [--check]');
  const src = path.join(SCRIPTS, area), out = path.join(ASSETS, area), dl = path.join(process.env.HUB_DOWNLOADS || path.join(os.tmpdir(), 'hub-assets'), area);
  if (!check) {
    if (!fs.existsSync(src)) throw new Error(`no tools/blender/${area}/`);
    const all = fs.readdirSync(src).filter((f) => f.endsWith('.py') && !f.endsWith('_still.py') && !f.startsWith('_')).map((f) => f.slice(0, -3)), run = only.length ? only : all;
    for (const s of run) if (!all.includes(s)) throw new Error(`no script ${s} in tools/blender/${area}/ (${all.join(' ')})`);
    fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(dl, { recursive: true }); if (!only.length || only.some((s) => s === 'surfaces')) fetchAll(area, dl);
    const mf = path.join(out, 'manifest.json'), stamp = (f) => fs.statSync(path.join(out, f)).mtimeMs, was = new Map(fs.readdirSync(out).map((f) => [f, stamp(f)])), by = new Map();
    const one = (s) => new Promise((res, rej) => { const t0 = Date.now(), log = [], p = spawn(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', path.join(src, `${s}.py`), '--', out, dl], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      if (p.pid) try { os.setPriority(p.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* it ended first */ }
      for (const o of [p.stdout, p.stderr]) o.on('data', (d) => log.push(d)); p.on('error', (e) => rej(new Error(`Blender did not start: ${e.message}`)));
      p.on('close', (c) => { if (c !== 0) return rej(new Error(`${s}.py failed (${c})\n${Buffer.concat(log).toString().split(/\r?\n/).slice(-25).join('\n')}`)); console.log(`${s}.py: ${((Date.now() - t0) / 1000).toFixed(1)} s`); res(); }); });
    for (let i = 0; i < run.length; i += 3) await Promise.all(run.slice(i, i + 3).map(one));   // three at a time
    const m = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : { area, caps: CAPS[area] || CAPS.area, files: [] };
    for (const f of fs.readdirSync(out)) { const p = path.join(out, f); if (f === 'manifest.json' || !fs.statSync(p).isFile()) continue;
      if (/\.glb$/i.test(f)) { const b = fs.readFileSync(p), k = packGlb(b); if (!k.equals(b)) { fs.writeFileSync(p, k); console.log(`${f}: ${b.length} -> ${k.length} bytes`); } }
      if (!m.files.some((r) => r.file === f) && was.get(f) !== stamp(f)) m.files.push({ file: f, source: `tools/blender/${area}/`, licence: 'own', author: 'T-180' }); }
    fs.writeFileSync(mf, `{\n  "area": ${JSON.stringify(m.area)},\n  "caps": ${JSON.stringify(m.caps)},\n  "files": [\n${m.files.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]\n}\n`);
  }
  const a = checkArea(out, area), w = checkAll(), mb = (n) => (n / 1e6).toFixed(2);
  for (const f of a.files) console.log(`  ${f.file.padEnd(28)} ${mb(f.bytes)} MB`);
  console.log(`${area}: ${mb(a.fileBytes)} MB of files, ${mb(a.videoBytes)} MB of video memory. The whole: ${mb(w.fileBytes)} of ${mb(CAPS.whole.fileBytes)} MB, ${mb(w.videoBytes)} of ${mb(CAPS.whole.videoBytes)} MB`);
  if (w.wrong.length) { console.error(w.wrong.join('\n')); process.exitCode = 1; }
}

module.exports = { CAPS, readGlb, writeGlb, packGlb, checkArea, checkAll };
if (require.main === module) main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exitCode = 1; });
