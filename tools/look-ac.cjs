// look-ac.cjs: the look trial as a track folder the game can open, and what is in it, read back.
//
//   node tools/look-ac.cjs --out <folder> [--dots 4096]      writes <folder>/t180b_look_trial, <folder>/stops.json (the visit's stops) and <folder>/eyes.txt (the same views for the hub's stills)
//   node tools/look-ac.cjs --read <track folder>             what the files say of themselves
// It writes only into --out, and not over a folder that is there.
const fs = require('node:fs'), path = require('node:path'), { writeKn5 } = require('../src/export/kn5write.js'), T = require('../src/export/trackfiles.js'), { checkMarkers } = require('../src/export/markers.js'), W = require('./world-ac.cjs');
const { openLight } = require('../src/export/look/light.js'), { buildTrial } = require('../src/export/look/trial.js'), { readVao } = require('../src/export/look/vao.js'), NAME = 't180b_look_trial';

async function write(out, dots) {
  const to = path.join(out, NAME); if (fs.existsSync(to)) throw new Error(`look-ac: ${to} is there already`); const land = await W.openLand(), light = await openLight(land), r = await buildTrial({ land, light, dots });
  const c = checkMarkers(r.scene, { expectedPits: 2 }); if (!c.ok) throw new Error(`look-ac: the start spots: ${JSON.stringify(c.checks || c)}`); const kn5 = writeKn5(r.scene);
  for (const d of ['data', 'ui', 'extension']) fs.mkdirSync(path.join(to, d), { recursive: true }); const put = (f, d) => fs.writeFileSync(path.join(to, f), d);
  put(`${NAME}.kn5`, kn5); put('models.ini', T.modelsIni([`${NAME}.kn5`])); for (const [f, d] of Object.entries(r.vao)) put(f, d); put('extension/ext_config.ini', r.ini); for (const f of r.files) put(`extension/${f.name}`, f.data);
  put('data/surfaces.ini', `${T.surfacesIni({ softCollision: false })}\n[_SCRIPTING_PHYSICS]\nALLOW_APPS=1\n`);
  const road = { root: { ...r.scene.root, children: r.scene.root.children.filter((n) => n.type === 'dummy' || /^1ROAD/.test(n.name)) } }, m = T.mapParams(road); put('data/map.ini', T.mapIni(m)); put('map.png', T.mapPng(road, m)); put('ui/outline.png', T.outlinePng(road)); put('ui/preview.png', T.previewPng(road));
  put('ui/ui_track.json', JSON.stringify(T.uiTrack(road, { name: 'Look Trial', description: 'One place of the desert, its ways of being made side by side.', length: 520, width: 9, author: 't180-track-builder', geotags: ['45.0 N', '0.0 E'] }), null, 2));
  fs.writeFileSync(path.join(out, 'stops.json'), JSON.stringify(r.stops, null, 1)); fs.writeFileSync(path.join(out, 'eyes.txt'), r.eyes.join('; ')); return to;
}
function read(dir) {
  const r = W.readBack(path.join(dir, `${NAME}.kn5`)), drawn = r.meshes.filter((m) => m.drawn), tris = (l) => l.reduce((s, m) => s + m.triangles, 0), bytes = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? bytes(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).size), 0);
  console.log(`${dir}: ${(bytes(dir) / 1e6).toFixed(1)} MB; ${drawn.length} meshes drawn, ${(tris(drawn) / 1e6).toFixed(2)} M triangles; ${r.meshes.length - drawn.length} to hit; most points in one ${Math.max(...r.meshes.map((m) => m.points))}; ${r.textures.length} pictures, ${(r.textures.reduce((s, t) => s + t.bytes, 0) / 1e6).toFixed(1)} MB`);
  for (const m of r.materials) { const l = r.meshes.filter((q) => q.material === m.name); console.log(`  ${m.name.padEnd(24)} ${m.shader.padEnd(30)} ${String(l.length).padStart(3)} meshes ${tris(l)} triangles`); }
  for (const f of fs.readdirSync(dir).filter((n) => /\.vao-patch$/.test(n))) { const v = readVao(fs.readFileSync(path.join(dir, f))), lost = v.filter((e) => { const m = r.meshes.find((q) => q.name === e.name); return !m || m.points !== e.bytes.length; }); console.log(`  ${f}: ${v.length} meshes, ${v.reduce((s, e) => s + e.bytes.length, 0)} points, ${lost.length} that do not fit the kn5`); if (lost.length) process.exitCode = 1; }
  return r;
}
module.exports = { write, read, NAME };
if (require.main === module) (async () => { const say = (k) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? null : process.argv[i + 1]; }, out = say('out'), dir = say('read'); if (dir) return read(dir); if (!out) throw new Error('look-ac: --out <folder>, or --read <track folder>'); const dots = Number(say('dots') || 4096); if (![1024, 2048, 4096].includes(dots)) throw new Error('look-ac: --dots 1024, 2048 or 4096'); return read(await write(path.resolve(out), dots)); })().catch((e) => { console.error(e.stack); process.exitCode = 1; });
