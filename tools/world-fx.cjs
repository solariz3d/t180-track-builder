// world-fx.cjs: what flows, steams and shines over the whole world, as files beside the world's (src/export/worldfx.js), laid into a track folder and taken out of it again (src/export/fxlay.js).
//
//   node tools/world-fx.cjs --out <folder>                       writes fx_*.kn5, the settings, the script, fx.json (what belongs together) and stops_fx.json (cameras on them). Not over a folder that has them, unless --again
//   node tools/world-fx.cjs --lay <track folder> --from <folder>    lays them in; what lay in it before is taken out first
//   node tools/world-fx.cjs --lit <track folder> --from <folder>    BEFORE --lay, once the world is written: reads that folder and adds what its lamps light, seen from afar, to the other (src/export/worldglow.js)
//   node tools/world-fx.cjs --take <track folder>                takes them out: the track's own files are what they were
//   ... --spares <folder>                                        with --lay: where the files it stands in for wait, else <track folder>.still beside it; with --take: a folder that has them, for a track that was copied without them
//   node tools/world-fx.cjs --count <folder>                     what the files in it come to, and what is drawn of them from the hub and from the dam
const fs = require('node:fs'), path = require('node:path');
const { writeKn5 } = require('../src/export/kn5write.js'), FX = require('../src/export/worldfx.js'), LAY = require('../src/export/fxlay.js'), PLACE = require('../src/export/worldplace.js'), { readBack } = require('./world-ac.cjs');

// w: the world, where somebody has it standing already (world-make.cjs); it stays standing
async function write(out, again, standing = null) {
  if (fs.existsSync(path.join(out, LAY.LIST)) && !again) throw new Error(`world-fx: ${out} has them already; --again writes over them`);
  const t0 = Date.now(), say = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${s}`), w = standing || await require('../src/export/worldwhole.js').openWhole({ say }); for (const [name, why] of Object.entries(w.failed)) { console.log(`NOT BUILT: ${name}: ${why}`); process.exitCode = 1; }
  const found = await FX.gather(w); if (!standing) w.close(); say('all of it is found'); const { files, beside, said } = FX.dressFx(found); fs.mkdirSync(out, { recursive: true });
  for (const f of files) fs.writeFileSync(path.join(out, f.name), writeKn5(f.scene)); for (const f of beside) fs.writeFileSync(path.join(out, f.name), f.data);
  fs.writeFileSync(path.join(out, LAY.STILL), JSON.stringify(found.wet)); fs.writeFileSync(path.join(out, LAY.STOOD), JSON.stringify(found.stood)); fs.writeFileSync(path.join(out, 'stops_fx.json'), JSON.stringify(FX.stopsOf(found), null, 1)); fs.writeFileSync(path.join(out, LAY.LIST), JSON.stringify({ models: files.map((f) => f.name), beside: beside.map((f) => f.name) }));
  for (const [kind, s] of said) console.log(`${kind.padEnd(9)} ${String(s.things).padStart(5)} of them, ${s.meshes} meshes, ${s.triangles} triangles`);
  console.log(`NOT TAKEN, ${found.left.length}:`); for (const q of found.left) console.log(`   ${q.what}: ${q.why}, ${q.n}`); if (found.left.some((q) => q.why === FX.UNSAID)) process.exitCode = 1;
}
// a mesh is drawn between its two distances, told to its own middle, and is in the picture as soon as any of its ball is within a quarter turn. The fullest of 24 such pictures
function fromHere(meshes, eye) {
  const there = meshes.filter((m) => m.drawn).map((m) => { const d = Math.hypot(...eye.map((v, k) => m.ball[k] - v)); return { m, d, a: Math.atan2(m.ball[2] - eye[2], m.ball[0] - eye[0]), half: d > m.ball[3] ? Math.asin(m.ball[3] / d) : Math.PI }; }).filter(({ m, d }) => d >= m.lodIn && (m.lodOut === 0 || d < m.lodOut));
  let best = { meshes: 0, triangles: 0 }; for (let k = 0; k < 24; k++) { const at = k * Math.PI / 12, seen = there.filter(({ a, half }) => Math.abs(Math.atan2(Math.sin(a - at), Math.cos(a - at))) <= Math.PI / 4 + half), t = seen.reduce((s, { m }) => s + m.triangles, 0); if (t > best.triangles) best = { meshes: seen.length, triangles: t }; } return best;
}
async function count(dir) {
  const files = fs.readdirSync(dir).filter((f) => /^fx_.*\.kn5$/.test(f)); if (!files.length) throw new Error(`world-fx: no fx_*.kn5 in ${dir}`); const all = []; for (const f of files) { const r = readBack(path.join(dir, f)); all.push(...r.meshes); console.log(`${f}: ${(r.bytes / 1e6).toFixed(1)} MB, ${r.meshes.length} meshes, ${r.meshes.reduce((s, m) => s + m.triangles, 0)} triangles, ${r.textures.length} pictures; most points in one ${Math.max(...r.meshes.map((m) => m.points))}`); }
  const { PLAN, land } = await PLACE.openWorld(); for (const [name, x, z] of [['the hub', 0, 0], ['the dam', PLAN.AREAS.dam.x, PLAN.AREAS.dam.z]]) { const v = fromHere(all, [x, land.at(x, z) + 1.2, z]); console.log(`from ${name}: ${v.meshes} pieces and ${v.triangles} triangles at most in one view`); }
}
async function main(argv) {
  const say = (k) => { const i = argv.indexOf(`--${k}`); if (i < 0) return null; const v = argv[i + 1]; if (!v || v.startsWith('--')) throw new Error(`world-fx: --${k} needs a folder`); return path.resolve(v); }, out = say('out'), lay = say('lay'), lit = say('lit'), take = say('take'), from = say('from'), read = say('count'), spares = say('spares');
  if (lit) { if (!from) throw new Error('world-fx: --lit needs --from <folder>'); const t0 = Date.now(), s = require('../src/export/worldglow.js').litInto(lit, from, (f) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${f}`)); return console.log(`${s.lamps} lamps in ${s.groups} sheets, ${s.meshes} meshes, ${s.triangles} triangles; ${s.hidden} left out, for a road lies over them`); }
  if (lay) { if (!from) throw new Error('world-fx: --lay needs --from <folder>'); return console.log(`laid into ${lay}: ${LAY.layFolder(from, lay, { spares }).join(', ')}`); } if (take) return console.log(`taken out of ${take}: ${LAY.takeFolder(take, { spares }).join(', ') || 'nothing was in it'}`); if (read) return count(read);
  if (!out) throw new Error('world-fx: --out, --lit, --lay, --take or --count <folder>'); return write(out, argv.includes('--again'));
}
module.exports = { fromHere, write };
if (require.main === module) main(process.argv.slice(2)).then(() => process.exit(process.exitCode || 0), (e) => { console.error(e.stack); process.exit(1); });
