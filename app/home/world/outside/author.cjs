// author.cjs (L365 part 7a, C, LOOKS ONLY, scratch branch c-l365-outside): the racing city's ribbons as TRACK DOCUMENTS, written by the panel's own
// words (app/core/panel.js extendOptions, the core shell's extend: length, turn as a corner in degrees, climb as a pitch change in degrees, bank, width),
// so each ribbon is a document the builder makes and src/geom meshes (src/core/adapter.js toPath, src/geom/mesh.js buildMesh). Nothing here is geometry.
//   node app/home/world/outside/author.cjs        -> writes app/home/world/outside/tracks.js (the documents and where each stands), prints a report
// A ribbon: { id, width, words: [[length m, turn deg, climb deg, bank deg], ...], at: { f, r, bearing, y, dir } }: the sample at fraction f of its length
// is placed r m from the room's centre at bearing (deg, atan2(z, x) in the room), y m up, running across the view (dir +1 or -1), or with radial: true
// running away from the room.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../../..');
const { createCoreShell } = require(path.join(ROOT, 'app/core/coreshell.js'));
const { extendOptions } = require(path.join(ROOT, 'app/core/panel.js'));
const AD = require(path.join(ROOT, 'src/core/adapter.js'));

const S = (len, turn = 0, climb = 0, bank = 0) => [len, turn, climb, bank];
// the four looks' ribbons. The room's default sun is at bearing -115; B's outward shots look toward it (-115), across it (-25) and away (+50).
// Every ribbon keeps 300 m or more from the centre: the ring just outside the car park is O's real track (part 7b).
const LOOKS = {
  // A: SKYWAYS, ribbons high over a low green city on piers, long sweeping curves crossing at different heights
  skyways: [
    { id: 'A1', width: 14, words: [S(500), S(600, 35, 2, 6), S(400, 0, -2), S(700, -55, 0, -8), S(500, 0, 2), S(600, 40, -2, 6), S(500)], at: { f: 0.5, r: 620, bearing: -112, y: 40, dir: 1 } },
    { id: 'A2', width: 13, words: [S(400), S(500, -30, 3, -5), S(600, 0, 0), S(500, 45, -3, 7), S(400), S(500, -25, 2, -4), S(400)], at: { f: 0.45, r: 470, bearing: -28, y: 44, dir: -1 } },
    { id: 'A3', width: 13, words: [S(400), S(600, 50, 4, 7), S(500, 0, -4), S(600, -40, 0, -6), S(500)], at: { f: 0.5, r: 430, bearing: 52, y: 40, dir: 1 } },
    { id: 'A4', width: 15, words: [S(800), S(1200, 70, 0, 5), S(900, 0, 2), S(1200, 60, -2, 5), S(800)], at: { f: 0.5, r: 1350, bearing: -95, y: 72, dir: -1 } },
    { id: 'A5', width: 13, words: [S(500), S(700, -60, 2, -6), S(500, 0, -2), S(700, 50, 0, 6), S(500)], at: { f: 0.5, r: 900, bearing: 160, y: 75, dir: 1 } },
  ],
  // B: THE WEAVE, ribbons threading between towers at many heights, tight banked turns, one spiralling up round a tower
  weave: [
    { id: 'B1', width: 12, words: [S(200), S(220, 70, 0, 10), S(160, 0, 3), S(240, -95, 0, -12), S(180, 0, -3), S(220, 80, 0, 10), S(200)], at: { f: 0.5, r: 465, bearing: -116, y: 16, dir: 1 } },
    { id: 'B2', width: 12, words: [S(150), S(120, 0, 7), S(600, 360, 0, 12), S(120, 0, -7), S(300, -40, 0, -6), S(250)], at: { f: 0.4, r: 930, bearing: -100, y: 70, dir: 1 } },
    { id: 'B3', width: 12, words: [S(250), S(260, -80, 2, -12), S(200, 0, -2), S(260, 90, 0, 12), S(200, 0, 0), S(240, -60, 0, -9), S(250)], at: { f: 0.5, r: 520, bearing: -30, y: 112, dir: 1 } },
    { id: 'B4', width: 12, words: [S(200), S(240, 60, -3, 9), S(200, 0, 3), S(260, -75, 0, -11), S(220)], at: { f: 0.5, r: 380, bearing: 48, y: 42, dir: -1 } },
    { id: 'B5', width: 12, words: [S(300), S(300, -70, 0, -9), S(260, 0, 0), S(300, 70, 0, 9), S(300)], at: { f: 0.5, r: 900, bearing: -60, y: 160, dir: -1 } },
  ],
  // C: WATER AND THE CUT, a low causeway skimming the water, a high arching bridge, a ribbon through a cut in a headland
  water: [
    { id: 'C1', width: 13, words: [S(600), S(700, 25, 0, 3), S(600), S(700, -30, 0, -3), S(600)], at: { f: 0.5, r: 360, bearing: -25, y: 4, dir: -1 } },
    { id: 'C2', width: 14, words: [S(300), S(250, 0, 9), S(450, 12, 0), S(300, 0, -18), S(450, -12, 0), S(250, 0, 9), S(300)], at: { f: 0.5, r: 620, bearing: 50, y: 108, dir: 1 } },
    { id: 'C3', width: 13, words: [S(500), S(400, -20, 0, -3), S(700), S(400, 25, 0, 3), S(500)], at: { f: 0.04, r: 440, bearing: -104, y: 6, dir: 1, radial: true } },
  ],
};

async function docOf(r) {
  const s = await createCoreShell({ brushFn: null });
  for (const [length, turn, climb, bank] of r.words) {
    const empty = s.getState().history.present.pieces.length === 0;
    s.extend(extendOptions({ length: String(length), turn: String(turn), climb: String(climb), bank: String(bank), width: String(r.width), cup: '0', edge: '', edgeR: '',
      start: '', tube: '', grip: '', atStart: {}, empty, turnAs: 'corner', head: s.headState() }));
    const n = s.getState().history.present.pieces.length;
    if (!n || s.getState().history.present.pieces[n - 1].length !== length) throw new Error(`${r.id}: the panel refused [${length}, ${turn}, ${climb}, ${bank}]: ${s.getState().message}`);
  }
  return JSON.parse(JSON.stringify(s.getState().history.present));
}
// where a ribbon stands: rotate about y by yaw, then translate, so the sample at f lands at the anchor running across the view
function placeOf(r, p) {
  const sm = p.samples, i = Math.min(sm.length - 1, Math.round(r.at.f * (sm.length - 1))), a = sm[i], b = r.at.bearing * Math.PI / 180;
  const want = r.at.radial ? [Math.cos(b) * r.at.dir, Math.sin(b) * r.at.dir] : [-Math.sin(b) * r.at.dir, Math.cos(b) * r.at.dir];   // across the view (a tangent), or radial: away from the room (a cut seen end-on)
  const yaw = Math.atan2(want[0], want[1]) - Math.atan2(a.T[0], a.T[2]);   // heading as atan2(x, z): rotate the path's heading onto it
  const c = Math.cos(yaw), s = Math.sin(yaw), rot = (q) => [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c];
  const A = rot(a.pos), X = r.at.r * Math.cos(b), Z = r.at.r * Math.sin(b);
  return { yaw, x: X - A[0], y: r.at.y - a.pos[1], z: Z - A[2], rot };
}

(async () => {
  const out = {}, report = [];
  for (const [look, ribbons] of Object.entries(LOOKS)) {
    out[look] = [];
    for (const r of ribbons) {
      const doc = await docOf(r), { path: p } = AD.toPath(doc, { step: 4 }), pl = placeOf(r, p);
      let dMin = Infinity, yMin = Infinity, yMax = -Infinity;
      for (const q of p.samples) { const w = pl.rot(q.pos), x = w[0] + pl.x, y = w[1] + pl.y, z = w[2] + pl.z; dMin = Math.min(dMin, Math.hypot(x, z)); yMin = Math.min(yMin, y); yMax = Math.max(yMax, y); }
      out[look].push({ id: r.id, doc, place: { yaw: +pl.yaw.toFixed(6), x: +pl.x.toFixed(3), y: +pl.y.toFixed(3), z: +pl.z.toFixed(3) } });
      report.push({ look, id: r.id, pieces: doc.pieces.length, lengthM: Math.round(p.lengthM), nearestM: Math.round(dMin), yMin: +yMin.toFixed(1), yMax: +yMax.toFixed(1) });
    }
  }
  const head = '// tracks.js: GENERATED by author.cjs (L365 part 7a, C, scratch): the racing city\'s ribbons as track documents (the core\'s own), and where each stands.\n' +
    '// Do not edit by hand: change the words in author.cjs and run it again.\n';
  fs.writeFileSync(path.join(__dirname, 'tracks.js'), `${head}export const TRACKS = ${JSON.stringify(out)};\n`);
  console.table(report);
  for (const r of report) if (r.nearestM < 300) { console.error(`${r.look} ${r.id} comes within ${r.nearestM} m of the centre (300 m is the real track's)`); process.exitCode = 1; }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
