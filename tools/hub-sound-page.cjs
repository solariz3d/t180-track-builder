/* hub-sound-page.cjs: one page to hear the hub's cars by, away from the hub: each different car of the player's own game that starts and revs, the hub's speakers playing one track, and
 * a plan of the hub to walk about in. It opens from disk and is silent until its button is pressed.
 *
 *   node tools/hub-sound-page.cjs <game folder> <out folder> [cars in the hub, else 14]
 *
 * Writes index.html and one car-N.js a different bank, read as the hub reads it (sound/voice.js). THEY HOLD THE CARS' OWN SOUNDS: they stay on this machine, and this tool will
 * not write them inside a checkout or in the game. LABELS ONLY: a car is "car 1" to "car N", in the order they are found. The track is made here, by sums. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const HOME = path.join(__dirname, '../app/home/world');

// ---- the hub's files as one script: each in a room of its own, its exports handed to those that ask ----
const FILES = ['hub/roof_plan.js', 'hub/sizes.js', 'hub/speakers_plan.js', 'sound/bank.js', 'sound/recipe.js', 'sound/places.js', 'themes/turbine.js', 'sound/start.js', 'sound/show.js', 'sound/engine.js', 'sound/sources.js', 'sound/speakers.js'];
function pack() {
  const out = ['const M = {};'];
  for (const f of FILES) { const names = []; let s = fs.readFileSync(path.join(HOME, f), 'utf8').replace(/\r\n/g, '\n');
    s = s.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']*)';?/gm, (_, what, from) => `const {${what.replace(/\bas\b/g, ':')}} = M['${path.basename(from)}'];`)
      .replace(/^export\s+(async function|function\*?|const|let|class)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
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

// ---- the cars, each different bank once, read in pieces as the hub does ----
async function cars(game) {
  const { readVoice } = require('../app/home/world/sound/voice.js'), { findCars } = require('./hub-sound-banks.cjs'), seen = new Map(), out = [];
  for (const [k, sfx] of findCars(game).entries()) {
    const n = k + 1, file = path.join(sfx, `${path.basename(path.dirname(sfx))}.bank`); let fd = null;
    try {
      fd = fs.openSync(file, 'r'); const total = fs.fstatSync(fd).size, print = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); if (seen.has(print)) { seen.get(print).same.push(n); continue; }
      const v = await readVoice(async (from, len) => { const b = new Uint8Array(Math.max(0, Math.min(len, total - from))); fs.readSync(fd, b, 0, b.length, from); return { total, bytes: b }; });
      const row = { n, same: [], voice: { ...v, told: undefined, pcm: v.pcm.map((p) => { const b = Buffer.alloc(p.data.length * 2); p.data.forEach((x, i) => b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(x * 32767))), 2 * i)); return { index: p.index, freq: p.freq, b64: b.toString('base64') }; }) } }; seen.set(print, row); out.push(row);
    } catch (e) { out.push({ n, same: [], why: e.code && e.syscall ? `the disk said ${e.code}` : e.message }); } finally { if (fd !== null) fs.closeSync(fd); }
  }
  return out;
}

const PAGE = require('./hub-sound-page-body.cjs');
function make(rows, cars = 14) {
  const t = track(), pcm = Buffer.alloc(t.x.length * 2); t.x.forEach((v, i) => pcm.writeInt16LE(Math.round(v * 32767), 2 * i));
  const data = { cars, list: rows.map(({ n, same, why }) => ({ n, same, why })), track: { rate: t.rate, chans: 1, b64: pcm.toString('base64') }, echo: fs.readFileSync(path.join(HOME, 'sound/echo.js'), 'utf8') };
  const put = { '//THE FILES//': pack(), '//THE DATA//': `const DATA = ${JSON.stringify(data)};` }; let s = PAGE;
  for (const [k, v] of Object.entries(put)) { if (s.split(k).length !== 2) throw new Error(`the page has no single place for ${k}`); s = s.replace(k, () => v.replace(/<\/script/gi, '<\\/script')); }
  return s;
}
const inCheckout = (file) => { for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, '.git'))) return true; if (d === path.dirname(d)) return false; } };
module.exports = { pack, track, cars, make, inCheckout };

if (require.main === module) (async () => {
  const [game, to, n = '14'] = process.argv.slice(2);
  if (!game || !to || !(Number.isInteger(Number(n)) && Number(n) > 0)) { console.error('node tools/hub-sound-page.cjs <game folder> <out folder> [cars in the hub]'); process.exit(2); }
  const inGame = path.relative(path.resolve(game), path.resolve(to)); if (inCheckout(path.join(to, 'index.html')) || (!inGame.startsWith('..') && !path.isAbsolute(inGame))) { console.error('the page holds the cars\' own sounds: not inside a checkout, nor in the game'); process.exit(2); }
  const rows = await cars(game); fs.mkdirSync(to, { recursive: true }); let mb = 0;
  for (const r of rows) if (r.voice) { const s = `window.__car(${r.n}, ${JSON.stringify(r.voice)});`; mb += s.length / 1e6; fs.writeFileSync(path.join(to, `car-${r.n}.js`), s); }
  fs.writeFileSync(path.join(to, 'index.html'), make(rows, Number(n)));
  for (const r of rows) console.log(`car ${r.n}: ${r.why ? `silent: ${r.why}` : `reads${r.same.length ? `; the same bank as cars ${r.same.join(', ')}` : ''}`}`);
  console.log(`written, ${mb.toFixed(0)} MB of cars: silent until its button is pressed`);
})().catch((e) => { console.error(e.message); process.exit(1); });
