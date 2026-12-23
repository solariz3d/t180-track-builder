/* hub-sound-page.cjs: one page to hear the hub's sound by, before any of it goes into the hub: a car that starts and revs, two speakers playing one track, and a plan of
 * the hub to walk about in. It opens from disk and is silent until its button is pressed.
 *
 *   node tools/hub-sound-page.cjs <folder of a decoded car> <page.html> [cars in the hub, else 14]
 *
 * The folder is what hub-sound-banks.cjs --decode writes. THE PAGE HOLDS THAT CAR'S SOUNDS: it stays on this machine, and this tool will not write one inside a checkout.
 * A page from disk may load no file beside it, so all of it is packed in: the hub's own sound files as they stand, and the samples. The track is made here, by sums. */
const fs = require('fs'), path = require('path');
const HOME = path.join(__dirname, '../app/home/world');

// ---- the hub's files as one script: each in a room of its own, its exports handed to those that ask ----
const FILES = ['hub/sizes.js', 'sound/bank.js', 'sound/recipe.js', 'sound/places.js', 'sound/engine.js', 'sound/sources.js'];
function pack() {
  const out = ['const M = {};'];
  for (const f of FILES) { const names = []; let s = fs.readFileSync(path.join(HOME, f), 'utf8').replace(/\r\n/g, '\n');
    s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']*)';?/gm, (_, what, from) => `const {${what.replace(/\bas\b/g, ':')}} = M['${path.basename(from)}'];`)
      .replace(/^export\s+(function\*?|const|let|class)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
    if (/^\s*(import|export)\s/m.test(s)) throw new Error(`${f} has an import or export this page cannot pack`);
    out.push(`M['${path.basename(f)}'] = (() => {\n${s}\nreturn { ${names.join(', ')} };\n})();`); }
  return out.join('\n');
}

// ---- the track: sixteen bars, four chords, made by sums and by nobody else ----
function track(rate = 44100) {
  const beat = 60 / 84, n = Math.round(rate * beat * 64), x = new Float32Array(n), hz = (m) => 440 * 2 ** ((m - 69) / 12); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1;
  const add = (t, len, f) => { const a = Math.round(t * rate), m = Math.round(len * rate); for (let i = 0; i < m; i++) x[(a + i) % n] += f(i / rate, i / m); };
  const tone = (t, len, m, gain, bright) => { const w = 2 * Math.PI * hz(m); add(t, len, (s, u) => { const e = Math.min(1, s / 0.012) * (1 - u) ** 1.6; return gain * e * (Math.sin(w * s) + bright * e * Math.sin(2 * w * s + 0.4) + bright * 0.5 * e * e * Math.sin(3 * w * s)); }); };
  const CH = [[45, 60, 64, 67, 71], [41, 57, 60, 64, 67], [48, 55, 60, 64, 71], [43, 55, 59, 62, 69]], UP = [0, 2, 1, 3, 2, 3, 1, 2];
  for (let bar = 0; bar < 16; bar++) { const c = CH[bar % 4], t = bar * 4 * beat;
    for (const m of c.slice(1)) tone(t, 4.4 * beat, m, 0.05, 0.25);
    for (const [b, l] of [[0, 1.4], [1.5, 0.5], [2.5, 1.3]]) tone(t + b * beat, l * beat, c[0], 0.22, 0.5);
    if (bar >= 2) for (let k = 0; k < 8; k++) tone(t + k * beat / 2, 0.9 * beat, c[1 + UP[k]] + 12, 0.055, 0.6);
    if (bar >= 4) for (let k = 0; k < 4; k++) { if (k % 2 === 0) add(t + k * beat, 0.32, (s, u) => 0.42 * (1 - u) ** 3 * Math.sin(2 * Math.PI * (48 * s + 5 * (1 - Math.exp(-s * 26))))); else { let lp = 0; add(t + k * beat, 0.2, (s, u) => { const r = rnd(); lp += 0.45 * (r - lp); return 0.13 * (1 - u) ** 4 * (r - 0.4 * lp); }); }
      for (const h of [0, 0.5]) { let was = 0; add(t + (k + h) * beat, 0.05, (s, u) => { const r = rnd(), y = r - was; was = r; return 0.03 * (h ? 1.3 : 0.8) * (1 - u) ** 3 * y; }); } } }
  let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); return { rate, x: x.map((v) => Math.tanh(1.2 * v / top) * 0.8) };
}

// ---- the car's samples ----
const wav = (file) => { const b = fs.readFileSync(file); let o = 12, f = null; for (; o + 8 <= b.length; o += 8 + b.readUInt32LE(o + 4) + (b.readUInt32LE(o + 4) & 1)) { const k = b.toString('latin1', o, o + 4); if (k === 'fmt ') f = { chans: b.readUInt16LE(o + 10), rate: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; if (k === 'data') return { ...f, data: b.subarray(o + 8, o + 8 + b.readUInt32LE(o + 4)) }; } throw new Error('a sound file without sound in it'); };
function car(folder) {
  const P = JSON.parse(fs.readFileSync(path.join(folder, 'parts.json'), 'utf8')), files = [], of = (f) => { if (!files.includes(f)) files.push(f); return files.indexOf(f); };
  const layers = [...P.idle, ...P.revs].map(({ file, ...l }) => ({ ...l, sample: of(file) })); if (!layers.length) throw new Error('this car has no engine to play');
  const roots = P.idle.map((l) => l.root).filter((r) => r > 1).sort((a, b) => a - b), idle = roots[roots.length >> 1] || 1800;
  // the top of a rev in the hub: where the last of its layers has come up whole
  const ends = P.revs.flatMap((l) => l.curves.filter((c) => c.over === 'rpms' && c.points.length > 1 && c.points.at(-1)[1] > c.points[0][1]).map((c) => c.points.at(-1)[0])), top = Math.max(idle * 3, Math.min(16000, ...(ends.length ? [Math.max(...ends)] : [])));
  const starters = (P.starter || []).map(of), stops = (P.off || []).map(of);
  return { layers, range: { idle, top }, starters, stops, pcm: files.map((f) => { const w = wav(path.join(folder, path.basename(f))); if (w.bits !== 16) throw new Error('a sample that is not 16 bit'); return { rate: w.rate, chans: w.chans, b64: Buffer.from(w.data).toString('base64') }; }) };
}

const PAGE = require('./hub-sound-page-body.cjs');
function make(folder, cars = 14) {
  const t = track(), pcm = Buffer.alloc(t.x.length * 2); t.x.forEach((v, i) => pcm.writeInt16LE(Math.round(v * 32767), 2 * i));
  const data = { cars, car: car(folder), track: { rate: t.rate, chans: 1, b64: pcm.toString('base64') }, echo: fs.readFileSync(path.join(HOME, 'sound/echo.js'), 'utf8') };
  const put = { '//THE FILES//': pack(), '//THE DATA//': `const DATA = ${JSON.stringify(data)};` }; let s = PAGE;
  for (const [k, v] of Object.entries(put)) { if (s.split(k).length !== 2) throw new Error(`the page has no single place for ${k}`); s = s.replace(k, () => v.replace(/<\/script/gi, '<\\/script')); }
  return s;
}
const inCheckout = (file) => { for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, '.git'))) return true; if (d === path.dirname(d)) return false; } };
module.exports = { pack, track, car, make, inCheckout };

if (require.main === module) {
  const [folder, to, n = '14'] = process.argv.slice(2);
  if (!folder || !to || !(Number.isInteger(Number(n)) && Number(n) > 0)) { console.error('node tools/hub-sound-page.cjs <folder of a decoded car> <page.html> [cars in the hub]'); process.exit(2); }
  if (inCheckout(to)) { console.error('the page holds a car\'s own sounds: not inside a checkout'); process.exit(2); }
  fs.mkdirSync(path.dirname(path.resolve(to)), { recursive: true }); const s = make(folder, Number(n)); fs.writeFileSync(to, s); console.log(`written, ${(s.length / 1e6).toFixed(1)} MB: silent until its button is pressed`);
}
