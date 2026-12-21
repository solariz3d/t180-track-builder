// soundrender.js: renders the builder's real sound engine (app/sound.js createEngine) in HEADLESS Chrome (never a window) and measures what comes out.
// Used by app/test/sound-bands.test.js and by hand: node app/test/soundrender.js OUTDIR writes each clip as a 16-bit stereo 48 kHz WAV.
//
//   chromePath()                    the Chrome to use (CHROME_PATH, else the usual Windows place), or null when there is none
//   launchChrome(exe, args, prefix) -> { ch, dir, port, tgt }   headless Chrome on a free port, attached only if that port's browser is the one it started;
//                                   always muted (--mute-audio, so a test never plays the builder's sounds aloud; an OfflineAudioContext still renders);
//                                   it waits for one of the machine's T180_BROWSERS slots first (4 by default) and gives it back when that Chrome exits
//   takeSlot(o) -> release()         one of N browser slots in SLOT_DIR (os.tmpdir()/t180-browsers); slotCount(env) is N
//   connect(url, onEvent)           -> { ws, send }   a DevTools socket whose waiting sends are rejected when it closes, so a lost browser fails fast
//   renderClips(src, clips, o)     -> { name: { L, R, sampleRate } }    src = app/sound.js's text; clips = { name: [seconds, body] }; o.samples = a folder; o.seed (default SEED)
//                                   of the four slot WAVs (app/sounds): the engine is handed them (useSamples) before each clip, as the app does once they load;
//                                   o.melody = which of the engine's melodies place and undo play (the engine's first when none is given)
//   readWav(file)                   a 16-bit PCM WAV as { L, R, sampleRate } (mono is copied to both sides)
//   peakDb(clip)                    the sample peak in dBFS
//   lufs(clip)                      integrated loudness, ITU-R BS.1770-4 (K-weighting, 400 ms blocks with 75% overlap, gates at -70 LUFS and -10 LU)
//   CLIPS                           the nine sounds as one hears them: a single tick, a drag on each handle, a place, four places, four undos, the loop close
'use strict';
const { spawn, spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), net = require('net');

const CLIPS = Object.freeze({
  tick_single: [1.0, 'at(0.05, () => E.tick({ midi: M.MEL128[0] }));'],
  ticks_length_drag: [2.0, 'let p = 10, mel = 0; for (let k = 0; k < 16; k++) at(0.05 + k * 0.09, () => { const pl = M.tickPlan("length", p, p + 1, mel); p += 1; if (pl) { mel = pl.melAt; E.tick(pl); } });'],
  ticks_climb_drag: [1.8, 'let p = -4; for (let k = 0; k < 12; k++) at(0.05 + k * 0.1, () => { const pl = M.tickPlan("climb", p, p + 1); p += 1; if (pl) E.tick(pl); });'],
  ticks_bank_drag: [1.8, 'let p = 0; for (let k = 0; k < 12; k++) at(0.05 + k * 0.1, () => { const pl = M.tickPlan("bank", p, p + 1); p += 1; if (pl) E.tick(pl); });'],
  ticks_width_drag: [2.4, 'let p = 2, mel = 0; for (let k = 0; k < 14; k++) at(0.05 + k * 0.12, () => { const pl = M.tickPlan("width", p, p + 3.5, mel); p += 3.5; if (pl) { mel = pl.melAt; E.tick(pl); } });'],
  place_step1: [6.0, 'at(0.05, () => E.step(0, false));'],
  place_steps_1to4: [12.0, 'for (let i = 0; i < 4; i++) at(0.05 + i * 1.8, () => E.step(i, false));'],
  undo_steps_4to1: [10.0, 'for (let i = 3; i >= 0; i--) at(0.05 + (3 - i) * 1.4, () => E.step(i, true));'],
  loop_closed: [16.0, 'at(0.05, () => E.loopClosed());'],
});

function chromePath() {
  const c = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].filter(Boolean);
  return c.find((p) => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }) || null;
}
// the engine's noise (its reverbs, the crash) is drawn from a PRNG started at this seed for every clip, so a clip renders to the same samples every run: the bands
// (sound-bands.test.js) are measured on one fixed sound. Math.random, which the app uses, drew new reverb noise each render and moved a clip ~1 dB
const SEED = 1;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// THE CHROME A TEST TALKS TO IS THE ONE IT STARTED. A port drawn at random from 600 could be one another test's Chrome already held: the new Chrome
// could not bind it, the test drove the OTHER browser, and when that test closed its Chrome the socket went with it and a reply never came, so a row hung
// until a time limit cancelled it (sky-dither's 1-of-2 failure, reproduced with every port forced to one and the second copy 300 ms late, in a review).
/** A port the OS says is free now (listen on 0, read it, close), as scripts/prove_render.js takes one. */
function freePort() { return new Promise((res, rej) => { const s = net.createServer(); s.once('error', rej); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); }); }
/**
 * A socket to a DevTools target: send(method, params) -> the reply by id; any other message goes to onEvent. When the socket closes, every send still
 * waiting is rejected, and a later send is rejected at once, so a lost browser fails the row instead of hanging it.
 */
async function connect(url, onEvent = null) {
  const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0, closed = false; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id).res(d); pend.delete(d.id); } else if (onEvent) onEvent(d); };
  ws.onclose = () => { closed = true; for (const [i, p] of pend) p.rej(new Error(`the DevTools socket closed with no reply to ${p.method} (#${i})`)); pend.clear(); };
  const send = (method, params = {}) => new Promise((res, rej) => {
    if (closed) { rej(new Error(`the DevTools socket is closed: ${method} not sent`)); return; }
    const i = ++id; pend.set(i, { res, rej, method }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { ws, send };
}
// AT MOST N HEADLESS BROWSERS ON THE MACHINE. Each page test opened its own Chrome (5 to 9 processes), 4 files ran at once and harnesses ran inner
// suites at 4 more: one run held 11 browsers and 97 chrome.exe (7.2 GB) on 2026-10-27. A slot is a file in SLOT_DIR, which every process on the machine
// shares, holding { pid, started, token } and the Chrome's pid once it is spawned. It is taken ('wx', so two takers cannot both have it) before a Chrome is
// spawned and given back when that Chrome exits, or when this process exits. A slot whose holder pid is gone is taken over. Two takers that find the same
// dead slot can at worst leave one browser over N for that one moment; a release only ever removes a slot that still holds its own token
const SLOT_DIR = path.join(os.tmpdir(), 't180-browsers');
/** N: T180_BROWSERS, 4 when unset; at least 2, since menubar-page holds one browser while it opens a second (with 1 it would wait on itself) */
function slotCount(env = process.env) {
  const v = env.T180_BROWSERS; if (v === undefined || v === '') return 4;
  const n = Number(v); if (!/^\s*\d+\s*$/.test(v) || !Number.isInteger(n) || n < 2) throw new Error(`T180_BROWSERS must be a whole number 2 or more (the number of headless browsers a run may open at once), got ${JSON.stringify(v)}`);
  return n;
}
const pidAlive = (pid) => { if (!Number.isInteger(pid) || pid <= 0) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const readSlot = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; return undefined; } };   // undefined: being written
const held = new Set();
let exitHook = false;
/**
 * Take one of n slots in dir, waiting as long as all are held: -> release(), which gives it back (once; a second call does nothing), with release.note(fields)
 * to add fields to the slot file. A wait is said once on `log` after waitLogMs; after maxWaitMs it is an error naming the holders.
 */
async function takeSlot({ dir = SLOT_DIR, n = slotCount(), waitLogMs = 30000, maxWaitMs = 600000, poll = 250, log = (s) => console.error(s) } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const token = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`, t0 = Date.now();
  const holders = () => { const out = []; for (let k = 1; k <= n; k++) { const h = readSlot(path.join(dir, `slot-${k}.json`)); if (h) out.push(`pid ${h.pid} since ${h.started}`); } return out; };
  let said = false;
  for (;;) {
    for (let k = 1; k <= n; k++) {
      const f = path.join(dir, `slot-${k}.json`), rec = { pid: process.pid, started: new Date().toISOString(), token };
      try { fs.writeFileSync(f, JSON.stringify(rec), { flag: 'wx' }); } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        const h = readSlot(f);
        if (h && !pidAlive(h.pid)) { try { fs.unlinkSync(f); } catch (x) { if (x.code !== 'ENOENT') throw x; } }   // its holder is gone: free it, and try it again on the next pass
        continue;
      }
      held.add(f);
      if (!exitHook) { exitHook = true; process.on('exit', () => { for (const g of held) { const h = readSlot(g); if (h && h.pid === process.pid) try { fs.unlinkSync(g); } catch (x) { /* exiting */ } } }); }
      let done = false;
      const release = () => { if (done) return; done = true; held.delete(f); const h = readSlot(f); if (h && h.token === token) { try { fs.unlinkSync(f); } catch (x) { if (x.code !== 'ENOENT') throw x; } } };
      release.note = (fields) => { if (done) return; const h = readSlot(f); if (h && h.token === token) fs.writeFileSync(f, JSON.stringify({ ...h, ...fields })); };
      return release;
    }
    const waited = Date.now() - t0;
    if (waited >= maxWaitMs) throw new Error(`no headless browser slot after ${(waited / 1000).toFixed(1)} s: ${n} of ${n} held (${holders().join('; ')}). A holder's slot is ${dir}\\slot-<k>.json; set T180_BROWSERS to allow more`);
    if (!said && waited >= waitLogMs) { said = true; log(`t180: waiting for a headless browser slot (${n} of ${n} held: ${holders().join('; ')}) since ${Math.round(waited / 1000)} s`); }
    await sleep(poll);
  }
}

// A CHROME THAT HANDS ITS BROWSER ROLE TO A CHILD. On Windows the spawned chrome.exe can start a child on the same profile and exit, and the child becomes the
// browser (seen once in a full suite run: the spawned pid gone, its child the browser with 7 processes under it). Comparing the one spawned pid then refused the
// test's own browser, and killing that pid (already gone) left the whole tree running: 8 chrome.exe after the run. The profile folder is made here for this one
// launch, so a process whose command line names it is this launch's, whichever pid it has.
/** Windows: the pids of every process whose command line names `dir` (one PowerShell call); null on other systems. A failed read throws. */
function profilePids(dir) {
  if (process.platform !== 'win32') return null;
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process | Where-Object { $_.CommandLine } | ForEach-Object { "$($_.ProcessId)`t$($_.CommandLine)" }'], { encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 64 << 20 });
  if (r.error || r.status !== 0) throw new Error(`could not read the process list: ${r.error ? r.error.message : (r.stderr || '').trim().slice(0, 300)}`);
  const want = dir.toLowerCase(), out = [];
  for (const line of r.stdout.split(/\r?\n/)) { const tab = line.indexOf('\t'); if (tab > 0 && line.slice(tab + 1).toLowerCase().includes(want)) out.push(Number(line.slice(0, tab))); }
  return out.filter((p) => Number.isInteger(p) && p > 0 && p !== process.pid);
}
/** End this launch: the spawned Chrome, and on Windows every process on its profile folder with its tree (taskkill /T), so a re-parented browser goes too. */
function killLaunch(ch, dir) {
  try { ch.kill(); } catch (e) { /* already gone */ }
  let pids; try { pids = profilePids(dir); } catch (e) { console.error(`t180: ${e.message}; a Chrome on ${dir} may be left`); return; }
  if (pids && pids.length) spawnSync('taskkill', ['/F', '/T', ...pids.flatMap((p) => ['/PID', String(p)])], { stdio: 'ignore', windowsHide: true });   // one already gone by now is no failure
}
/**
 * Start headless Chrome on a free port with its own profile folder, and attach only if that port's browser is this Chrome: the browser names its own pid
 * (SystemInfo.getProcessInfo, type "browser"), and it must be the pid spawned here, as prove_render.js's checkOwner refuses a port another process holds, or
 * (on Windows) a process on this launch's own profile folder, when the spawned Chrome handed the browser role to a child; then ch.kill() ends that browser's
 * tree as well. -> { ch, dir, port, tgt } (tgt = its first page target). On any failure this launch's processes are killed and the error thrown.
 */
async function launchChrome(exe, args, prefix) {
  const release = await takeSlot();   // one of the machine's N browser slots, given back when this Chrome exits
  let port, dir, ch;
  try {
    port = await freePort(); dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    ch = spawn(exe, ['--headless=new', '--mute-audio', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, '--no-first-run', ...args, 'about:blank'], { stdio: 'ignore' });
  } catch (e) { release(); throw e; }
  ch.once('exit', release); ch.once('error', release);
  if (ch.pid !== undefined) release.note({ chrome: ch.pid });
  try {
    let ver; for (let i = 0; i < 100 && !ver; i++) { await sleep(200); try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch (e) { /* not up yet */ } }
    if (!ver) throw new Error(`headless Chrome did not answer on port ${port}`);
    const b = await connect(ver.webSocketDebuggerUrl);
    let owner; try { owner = ((await b.send('SystemInfo.getProcessInfo')).result.processInfo.find((p) => p.type === 'browser') || {}).id; } finally { b.ws.close(); }
    if (owner !== ch.pid) {
      const ours = Number.isInteger(owner) && (profilePids(dir) || []).includes(owner);   // the spawned Chrome's child on this launch's profile is this launch's browser
      if (!ours) throw new Error(`the DevTools port ${port} answers for pid ${owner}, not the Chrome this test started (pid ${ch.pid}): refusing to attach`);
      const kill = ch.kill.bind(ch); ch.kill = (sig) => { const r = kill(sig); killLaunch({ kill() {} }, dir); return r; };   // the caller's ch.kill() takes the real browser's tree too
    }
    let tgt; for (let i = 0; i < 50 && !tgt; i++) { try { tgt = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page'); } catch (e) { /* not listed yet */ } if (!tgt) await sleep(200); }
    if (!tgt) throw new Error(`headless Chrome on port ${port} has no page target`);
    return { ch, dir, port, tgt };
  } catch (e) {
    killLaunch(ch, dir); await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (x) { /* Chrome may still hold it */ }
    throw e;
  }
}

/** Render each clip in an OfflineAudioContext (48 kHz stereo) in headless Chrome; the engine runs at level 1, as the sketch page and render-builder.js ran it. */
async function renderClips(src, clips = CLIPS, { samples = null, seed = SEED, melody = null } = {}) {
  if (melody !== null && typeof melody !== 'string') throw new Error(`soundrender: a melody is one of the engine's MELODY_NAMES, got ${melody}`);
  if (!Number.isInteger(seed) || seed < 0) throw new Error(`soundrender: a seed is a whole number 0 or more, got ${seed}`);
  const exe = chromePath(); if (!exe) throw new Error('soundrender: no Chrome found (set CHROME_PATH)');
  let ch, dir, tgt; try { ({ ch, dir, tgt } = await launchChrome(exe, ['--autoplay-policy=no-user-gesture-required'], 't180snd-test-')); } catch (e) { throw new Error(`soundrender: ${e.message}`); }
  let ws;
  try {
    let send; try { ({ ws, send } = await connect(tgt.webSocketDebuggerUrl)); } catch (e) { throw new Error(`soundrender: ${e.message}`); }
    const ev = async (e) => { const d = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`soundrender: page error ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 400)}`); return d.result.result.value; };
    await ev("document.title = 'zz-headless-test'; true");   // a headless page is always titled so, first thing
    await ev(`window.__M = (() => { const module = { exports: {} }; ${src}\n; return module.exports; })(); window.__SAMP = null; true`);
    if (samples) {   // each slot's two channels go over in pieces, into one AudioBuffer per slot that every clip's context can play
      await ev('window.__SAMP = {}; true');
      for (const slot of await ev('window.__M.SAMPLES.slots.slice()')) {   // the files the engine itself loads (its SAMPLES.slots)
        const w = readWav(path.join(samples, `${slot}.wav`)), CHN = 1 << 17;
        await ev(`window.__SAMP.${slot} = new AudioBuffer({ numberOfChannels: 2, length: ${w.L.length}, sampleRate: ${w.sampleRate} }); true`);
        for (const [c, x] of [[0, w.L], [1, w.R]]) for (let i = 0; i < x.length; i += CHN) {
          const b64 = Buffer.from(x.buffer, x.byteOffset + i * 4, Math.min(CHN, x.length - i) * 4).toString('base64');
          await ev(`(() => { const s = atob('${b64}'), u = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k); window.__SAMP.${slot}.copyToChannel(new Float32Array(u.buffer), ${c}, ${i}); return true; })()`);
        }
      }
    }
    const out = {};
    for (const [name, [secs, body]] of Object.entries(clips)) {
      // the render stays in the page and its samples come back in pieces: one message of a 16 s clip's two float channels (~8 MB of base64) never arrived
      const n = await ev(`(async () => {
        const SR = 48000, ctx = new OfflineAudioContext(2, Math.ceil(SR * ${secs}), SR), M = window.__M;
        let s = ${seed} >>> 0; const random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };   // mulberry32, fresh from the seed for every clip
        const E = M.createEngine(ctx, { random${melody ? `, melody: ${JSON.stringify(melody)}` : ''} }); E.setLevel(1); if (window.__SAMP) E.useSamples(window.__SAMP);
        const at = (t, fn) => { ctx.suspend(t).then(() => { fn(); ctx.resume(); }); };
        ${body}
        const buf = await ctx.startRendering(); window.__buf = [buf.getChannelData(0), buf.getChannelData(1)]; return buf.length;
      })()`);
      const CH = 1 << 17, part = async (c, i) => { const s = await ev(`(() => { const a = window.__buf[${c}].subarray(${i}, ${i + CH}), u8 = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let k = 0; k < u8.length; k += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(k, k + 0x8000)); return btoa(s); })()`); const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
      const chan = async (c) => { const x = new Float32Array(n); for (let i = 0; i < n; i += CH) x.set(await part(c, i), i); return x; };
      out[name] = { L: await chan(0), R: await chan(1), sampleRate: 48000 };
    }
    return out;
  } finally {
    try { ws && ws.close(); } catch (e) { /* closing */ }
    ch.kill();
    await sleep(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may still hold it for a moment: the temp folder is left */ }
  }
}

/** A 16-bit PCM WAV file as { L, R, sampleRate }, its chunks walked (so a LIST or fact chunk before the data is skipped); anything else is refused. */
function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`readWav: ${file} is not a WAV`);
  let o = 12, fmt = null, data = null;
  while (o + 8 <= b.length) { const id = b.toString('ascii', o, o + 4), n = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { tag: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; else if (id === 'data') data = b.subarray(o + 8, o + 8 + n); o += 8 + n + (n & 1); }
  if (!fmt || !data || fmt.tag !== 1 || fmt.bits !== 16 || (fmt.ch !== 1 && fmt.ch !== 2)) throw new Error(`readWav: ${file} is not 16-bit PCM mono or stereo (${JSON.stringify(fmt)})`);
  const n = Math.floor(data.length / (2 * fmt.ch)), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = data.readInt16LE(i * 2 * fmt.ch) / 32768; R[i] = fmt.ch === 2 ? data.readInt16LE(i * 4 + 2) / 32768 : L[i]; }
  return { L, R, sampleRate: fmt.sr };
}

const peakDb =({ L, R }) => { let p = 0; for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); return 20 * Math.log10(p || 1e-12); };

/** BS.1770-4 K-weighting at 48 kHz (the standard's own coefficients): a high shelf, then a high-pass. */
function kWeight(x) {
  const run = (y, b0, b1, b2, a1, a2) => { const o = new Float64Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < y.length; i++) { const v = b0 * y[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; o[i] = v; } return o; };
  const s = run(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585);
  return run(s, 1.0, -2.0, 1.0, -1.99004745483398, 0.99007225036621);
}
function lufs({ L, R, sampleRate }) {
  if (sampleRate !== 48000) throw new Error(`lufs: the K-weighting here is for 48 kHz, got ${sampleRate}`);
  const l = kWeight(L), r = kWeight(R), n = Math.floor(0.4 * sampleRate), hop = Math.floor(0.1 * sampleRate), blocks = [];
  for (let s = 0; s + n <= l.length; s += hop) { let z = 0; for (let i = s; i < s + n; i++) z += l[i] * l[i] + r[i] * r[i]; blocks.push(z / n); }
  const L_ = (z) => -0.691 + 10 * Math.log10(z);
  const abs = blocks.filter((z) => z > 0 && L_(z) > -70);
  if (!abs.length) return -Infinity;
  const rel = L_(abs.reduce((a, b) => a + b, 0) / abs.length) - 10, kept = abs.filter((z) => L_(z) > rel);
  return L_(kept.reduce((a, b) => a + b, 0) / kept.length);
}

function wav({ L, R, sampleRate }) {
  const n = L.length, b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(sampleRate, 24); b.writeUInt32LE(sampleRate * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  const q = (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767);
  for (let i = 0; i < n; i++) { b.writeInt16LE(q(L[i]), 44 + i * 4); b.writeInt16LE(q(R[i]), 46 + i * 4); }
  return b;
}

module.exports = { CLIPS, SEED, chromePath, freePort, connect, launchChrome, takeSlot, slotCount, SLOT_DIR, renderClips, readWav, peakDb, lufs, kWeight, wav };

if (require.main === module) {
  const out = process.argv[2]; if (!out) { console.error('usage: node app/test/soundrender.js OUTDIR [--synth]'); process.exit(1); }
  (async () => {
    fs.mkdirSync(out, { recursive: true });
    const synth = process.argv[3] === '--synth';   // the synth voices (what plays until the samples are in); without it, the samples as shipped
    const clips = await renderClips(fs.readFileSync(path.join(__dirname, '..', 'sound.js'), 'utf8'), CLIPS, { samples: synth ? null : path.join(__dirname, '..', 'sounds') });
    for (const [name, c] of Object.entries(clips)) { fs.writeFileSync(path.join(out, `${name}.wav`), wav(c)); console.log(`${name}.wav  peak ${peakDb(c).toFixed(1)} dBFS  ${lufs(c).toFixed(1)} LUFS`); }
  })().catch((e) => { console.error(e.message); process.exit(1); });
}
