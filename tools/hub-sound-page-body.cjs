// hub-sound-page-body.cjs: the page hub-sound-page.cjs fills in, as it stands (text in a comment, so nothing in it needs escaping). It must hold no end of a comment.
module.exports = (() => {/*
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>The hub, to listen to</title><link rel="icon" href="data:,">
<style>
  :root { color-scheme: dark; } * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: #14110f; color: #e9e2da; font: 16px/1.45 system-ui, sans-serif; display: grid; grid-template-columns: minmax(280px, 340px) 1fr; }
  aside { padding: 24px; display: flex; flex-direction: column; gap: 14px; } h1 { font-size: 20px; font-weight: 600; margin: 0; } p { margin: 0; color: #b8aca0; }
  button { font: inherit; color: inherit; background: #2a2420; border: 1px solid #4a4038; border-radius: 8px; padding: 11px 14px; cursor: pointer; text-align: left; } button:hover:enabled { background: #372f29; } button:disabled { opacity: .4; cursor: default; }
  button:focus-visible, input:focus-visible, canvas:focus-visible { outline: 2px solid #f0a35c; outline-offset: 2px; } #on { background: #b9582a; border-color: #d87a47; font-weight: 600; } .row { display: flex; gap: 8px; } .row button { flex: 1; text-align: center; }
  .cars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; } .cars button { text-align: center; padding: 9px 4px; } .cars button[aria-checked=true] { background: #5a4334; border-color: #d87a47; }
  label { display: block; } input[type=range] { width: 100%; accent-color: #d87a47; } canvas { width: 100%; height: 100vh; display: block; touch-action: none; } #say { min-height: 3em; }
  @media (max-width: 760px) { body { grid-template-columns: 1fr; } canvas { height: 70vh; } }
</style></head><body>
<aside>
  <h1>The hub, to listen to</h1>
  <p>Headphones work best. Nothing sounds until you press this.</p>
  <button id="on">Turn the sound on</button>
  <label>Volume <input id="vol" type="range" min="0" max="100" value="35"></label>
  <div id="cars" class="cars" role="radiogroup" aria-label="Which car"></div>
  <button id="start" disabled>Start it (F)</button>
  <button id="rev" disabled>Rev it: longer is more (hold R)</button>
  <div class="row"><button id="music" disabled>Music: off</button><button id="echo" disabled>Echo: on</button></div>
  <button id="past" disabled>Walk me past the speakers</button>
  <button id="walk" disabled>Walk me round: ring, spiral, roof, outside</button>
  <p>Or drag yourself on the plan. W, A, S, D walk, the left and right arrows turn. Click a place to jump there.</p>
  <p id="say" role="status"></p>
</aside>
<canvas id="plan" tabindex="0" aria-label="Plan of the hub, seen from above"></canvas>
<script type="module">
//THE FILES//
//THE DATA//
const { hubSizes, GATE_A } = M['sizes.js'], { placeAt } = M['places.js'], { makeEngine, buffersOf } = M['engine.js'], { makeSoundscape } = M['sources.js'], { speakersOf, hides } = M['speakers.js'], { speakerSpots } = M['speakers_plan.js'], S = hubSizes(DATA.cars), $ = (id) => document.getElementById(id);
const open = ({ rate, chans, b64 }) => { const s = atob(b64), n = s.length / 2 / chans, out = Array.from({ length: chans }, () => new Float32Array(n)); for (let i = 0, k = 0; i < n; i++) for (let c = 0; c < chans; c++, k += 2) { const v = s.charCodeAt(k) | s.charCodeAt(k + 1) << 8; out[c][i] = (v > 32767 ? v - 65536 : v) / 32768; } return { freq: rate, chans: out }; };
const at = (a, r, y) => [r * Math.cos(a), y, r * Math.sin(a)], EAR = 1.7;
// the car in its bay at the gate, its exhaust outward
const carAt = at(S.bays[0], S.rr + 2.4, 0.6), carOut = [Math.cos(S.bays[0]), 0, Math.sin(S.bays[0])];
const speakers = speakerSpots(S);

// ---- the one graph, for the ears and for the measuring alike ----
const waiting = new Map(), voices = new Map(); window.__car = (n, v) => { const w = waiting.get(n); waiting.delete(n); if (w) w(v); };
// a car's own file, fetched the first time it is picked
const voiceOf = (n) => { if (!voices.has(n)) voices.set(n, new Promise((res, rej) => { waiting.set(n, (v) => res({ ...v, pcm: v.pcm.map((p) => ({ index: p.index, freq: p.freq, data: open({ rate: p.freq, chans: 1, b64: p.b64 }).chans[0] })) })); const s = document.createElement('script'); s.src = `car-${n}.js`; s.onerror = () => { voices.delete(n); rej(new Error(`car ${n} did not load`)); }; document.head.append(s); })); return voices.get(n); };
async function build(ctx, { random, car = null } = {}) {
  // (a page opened from disk has no origin of its own, and a worklet is refused from a blob there; the text itself as the address is not)
  await ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,' + encodeURIComponent(DATA.echo));
  const echo = new AudioWorkletNode(ctx, 'hub-echo', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }), scape = makeSoundscape(ctx, S, { placeAt, echo, hides });
  // the car in its bay; another one picked takes its place
  const G = { scape, echo, engine: null, put: async (n) => { const v = await voiceOf(n), e = makeEngine(ctx, v, { buffers: await buffersOf(ctx, v.pcm), ...(random ? { random } : {}) }), was = G.engine; G.engine = e; G.voice = v; const s = scape.add({ at: carAt, forward: carOut, out: e.out, reach: 5 }); G.drop = () => { s.remove(); e.dispose(); }; return was; } };
  if (car !== null) await G.put(car);
  const t = open(DATA.track), b = ctx.createBuffer(1, t.chans[0].length, t.freq), src = ctx.createBufferSource(), music = ctx.createGain(); b.copyToChannel(t.chans[0], 0); src.buffer = b; src.loop = true; music.gain.value = 0; src.connect(music); src.start();
  G.boxes = speakersOf(ctx, scape, S); G.listen = (me, t) => { scape.listen(me, t); G.boxes.hear(me.at, t); }; music.connect(G.boxes.into); G.music = music; return G;
}

// ---- a walk: from between the speakers past the car, to the spiral's foot, up it, over the roof and out on to the sand ----
const way = (p) => { const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2]));
  const spot = (m) => { let i = 1; while (i < L.length - 1 && L[i] < m) i++; const u = Math.min(1, Math.max(0, (m - L[i - 1]) / (L[i] - L[i - 1] || 1))), a = p[i - 1], b = p[i]; return a.map((v, k) => v + (b[k] - v) * u); };
  return { length: L.at(-1), pose: (m) => { const a = spot(m), b = spot(m + 1.5), c = spot(m - 1.5), f = [b[0] - c[0], 0, b[2] - c[2]], l = Math.hypot(f[0], f[2]) || 1; return { at: a, forward: [f[0] / l, 0, f[2] / l] }; } }; };
const WALK = (() => { const p = [], g = S.bays[0], P = S.spiral, add = (x, y, z) => p.push([x, y + EAR, z]);
  for (let k = 0; k <= 60; k++) add(...at(g - 0.7 + 1.0 * k / 60, S.rr - 7.5, 0)); const a1 = Math.atan2(p.at(-1)[2], p.at(-1)[0]), turnTo = P.a0 + 2 * Math.PI * Math.ceil((a1 - P.a0) / (2 * Math.PI));
  for (let k = 1; k <= 60; k++) { const u = k / 60; add(...at(a1 + (turnTo - a1) * u, S.rr - 7.5 + (P.rc - S.rr + 7.5) * u, 0)); }
  for (let k = 1; k <= 200; k++) { const s = P.turn * k / 200; add(...at(turnTo + s / P.rc, P.rc, P.y(s))); } const a2 = turnTo + 2 * Math.PI;
  for (let k = 1; k <= 80; k++) add(...at(a2 + 0.6 * k / 80, P.rc + (S.edgeR - 3 - P.rc) * k / 80, S.deckY)); const a3 = a2 + 0.6, r3 = S.edgeR - 3;
  for (let k = 1; k <= 60; k++) { const u = k / 60; add(...at(a3, r3 + (S.lower.r1 + 45 - r3) * u, S.deckY * Math.max(0, 1 - Math.max(0, u - 0.15) / 0.3))); }
  return way(p); })();
// past the speakers: up to one from the hall, along the wall to the next, and across the hall behind the spiral
const PAST = (() => { const p = [], add = (a, r) => p.push([r * Math.cos(a), EAR, r * Math.sin(a)]), [q, n] = speakerSpots(S), to = q.a + ((n.a - q.a) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), R = q.r - 1.9;
  for (let k = 0; k <= 30; k++) add(q.a, S.rr - 9 + (R - S.rr + 9) * k / 30); for (let k = 1; k <= 90; k++) add(q.a + (to - q.a) * k / 90, R); for (let k = 1; k <= 30; k++) add(to, R + (S.spiral.wallR + 1.5 - R) * k / 30); for (let k = 1; k <= 60; k++) add(to + Math.PI * k / 60, S.spiral.wallR + 1.5);
  return way(p); })();

// ---- for the measuring: the same graph worked out into numbers, no loudspeaker touched. poseOf(t) and todo are given as text by whoever measures ----
window.__hub = { S, carAt, speakers, WALK, PAST, placeAt, build, DATA, render: async ({ seconds, car = null, seed = 5, rate = 48000, step = 1 / 30, poseOf, todo = () => {}, solo = null }) => {
  const ctx = new OfflineAudioContext(2, Math.round(seconds * rate), rate); let s = seed; const G = await build(ctx, { car, random: () => (s = (s * 16807) % 2147483647) / 2147483647 }); if (solo === 'music') G.music.gain.value = 0.5; todo(G, ctx);
  const trace = G.engine ? G.engine.trace() : []; G.scape.volume(1); G.listen(poseOf(0), 0); if (G.engine) G.engine.pump(0.2); let page = 0, n = 0;
  for (let t = step; t < seconds - step / 2; t += step) ctx.suspend(t).then(() => { const t0 = performance.now(); G.listen(poseOf(ctx.currentTime)); if (G.engine) G.engine.pump(ctx.currentTime + 0.14); page += performance.now() - t0; n++; ctx.resume(); });
  await new Promise((r) => setTimeout(r, 50)); const t0 = performance.now(), b = await ctx.startRendering(); return { left: b.getChannelData(0), right: b.getChannelData(1), rate, trace, worked: (performance.now() - t0) / 1000, pageMs: page / n }; } };

// ---- the page ----
let ctx = null, G = null, me = { ...WALK.pose(0) }, going = null, path = WALK, musicOn = false, echoOn = true; const keys = new Set(), say = (t) => { $('say').textContent = t; };
const where = () => { const r = Math.hypot(me.at[0], me.at[2]), y = me.at[1] - EAR; return y > S.ceil - 1 ? 'on the roof' : r > S.lower.r1 ? 'outside' : y > 0.6 ? 'on the spiral' : r < S.openR ? 'under the opening' : 'in the ring'; };
let picked = null;
for (const c of DATA.list) { const b = document.createElement('button'); b.textContent = c.n; b.title = c.why ? `car ${c.n} is silent: ${c.why}` : c.same.length ? `car ${c.n}; cars ${c.same.join(', ')} have the same sound` : `car ${c.n}`; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.n = c.n; b.disabled = true; b.onclick = () => choose(c.n).catch((e) => say(e.message)); $('cars').append(b); }
const choose = async (n) => { if (picked === n) return; const wasOn = G.engine && G.engine.state() !== 'still', drop = G.drop, e = await G.put(n); picked = n; if (e) { e.off(); setTimeout(drop, wasOn ? 6000 : 0); } G.engine.run(); for (const b of $('cars').children) { const c = DATA.list.find((x) => x.n === Number(b.dataset.n)); b.disabled = !!c.why; b.setAttribute('aria-checked', String(c.n === n)); } if (wasOn) G.engine.start(); };
const toggle = () => { if (!G || !G.engine) return; const s = G.engine.state(); if (s === 'still' || s === 'stopping') G.engine.start(); else G.engine.off(); };
setInterval(() => { if (G && G.engine) $('start').textContent = ['still', 'stopping'].includes(G.engine.state()) ? 'Start it (F)' : 'Switch it off (F)'; }, 100);
$('on').onclick = async () => { $('on').disabled = true; try { ctx = new AudioContext(); G = await build(ctx); G.scape.volume($('vol').value / 100); G.listen(me); await ctx.resume(); await choose(DATA.list.find((c) => !c.why).n); $('on').textContent = 'The sound is on'; for (const id of ['start', 'rev', 'music', 'echo', 'past', 'walk']) $(id).disabled = false; say('Pick a car and start it.'); } catch (e) { $('on').disabled = false; say('The sound did not start: ' + e.message); } };
$('vol').oninput = () => { if (G) G.scape.volume($('vol').value / 100); };
$('start').onclick = toggle;
{ const down = () => { if (!G || !G.engine) return; G.engine.press(true); G.boxes.dip(G.engine.state() === 'running'); }, up = () => { if (!G || !G.engine) return; G.engine.press(false); G.boxes.dip(false); }; $('rev').onpointerdown = down; $('rev').onpointerup = $('rev').onpointerleave = up; $('rev').onkeydown = (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) down(); }; $('rev').onkeyup = up;
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || e.repeat || e.ctrlKey || e.metaKey) return; if (e.code === 'KeyF') toggle(); if (e.code === 'KeyR') down(); }); addEventListener('keyup', (e) => { if (e.code === 'KeyR') up(); }); addEventListener('blur', up); }
$('music').onclick = () => { musicOn = !musicOn; G.music.gain.setTargetAtTime(musicOn ? 0.5 : 0, ctx.currentTime, 0.05); $('music').textContent = 'Music: ' + (musicOn ? 'on' : 'off'); };
$('echo').onclick = () => { echoOn = !echoOn; G.scape.echoed(echoOn); $('echo').textContent = 'Echo: ' + (echoOn ? 'on' : 'off'); };
const NAMES = { walk: 'Walk me round: ring, spiral, roof, outside', past: 'Walk me past the speakers' }, stop = () => { going = null; for (const k in NAMES) $(k).textContent = NAMES[k]; };
for (const [k, w] of [['walk', WALK], ['past', PAST]]) $(k).onclick = () => { const mine = going !== null && path === w; stop(); if (mine) return; path = w; going = 0; $(k).textContent = 'Stop here'; if (k === 'past' && !musicOn) $('music').click(); };
document.addEventListener('visibilitychange', () => { if (G) G.scape.quiet(document.hidden); });
const plan = $('plan'), g = plan.getContext('2d'); let k = 1;
const size = () => { const d = devicePixelRatio || 1; plan.width = plan.clientWidth * d; plan.height = plan.clientHeight * d; k = Math.min(plan.width, plan.height) / (2 * (S.lower.r1 + 50)); }; new ResizeObserver(size).observe(plan); size();
const X = (x) => plan.width / 2 + x * k, Z = (z) => plan.height / 2 + z * k, back = (e) => { const b = plan.getBoundingClientRect(), d = plan.width / b.width; return [((e.clientX - b.left) * d - plan.width / 2) / k, ((e.clientY - b.top) * d - plan.height / 2) / k]; };
const go = (x, z) => { me = { at: [x, me.at[1], z], forward: me.forward }; const r = Math.hypot(x, z); if (me.at[1] - EAR > 0.1 && (r > S.lower.r1 || me.at[1] - EAR < S.deckY - 0.1)) me.at[1] = EAR; }; let held = false;
plan.onpointerdown = (e) => { held = true; plan.setPointerCapture(e.pointerId); if (going !== null) stop(); go(...back(e)); }; plan.onpointermove = (e) => { if (held) go(...back(e)); }; plan.onpointerup = plan.onpointercancel = () => { held = false; };
addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; const c = e.key.toLowerCase(); if ('wasd'.includes(c) || c === 'arrowleft' || c === 'arrowright') { keys.add(c); if (going !== null) stop(); e.preventDefault(); } }); addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
let last = performance.now(), said = '';
const frame = (now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (going !== null) { going += dt * (path === PAST ? 3 : 5); me = path.pose(going); if (going >= path.length) stop(); }
  else { const f = me.forward, turn = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0), a = Math.atan2(f[2], f[0]) + turn * dt * 1.8, F = [Math.cos(a), 0, Math.sin(a)], w = (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), s = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); me = { at: me.at, forward: F }; if (w || s) go(me.at[0] + (F[0] * w - F[2] * s) * dt * 5, me.at[2] + (F[2] * w + F[0] * s) * dt * 5); }
  if (G) { G.listen(me); const w = `You are ${where()}.`; if (w !== said) { said = w; say(w); } }
  const ring = (r, c, w = 1) => { g.beginPath(); g.arc(X(0), Z(0), r * k, 0, 2 * Math.PI); g.strokeStyle = c; g.lineWidth = w * (devicePixelRatio || 1); g.stroke(); }, dot = (x, z, r, c) => { g.beginPath(); g.arc(X(x), Z(z), r * k, 0, 2 * Math.PI); g.fillStyle = c; g.fill(); };
  g.fillStyle = '#1b1613'; g.fillRect(0, 0, plan.width, plan.height); ring(S.lower.r1, '#6b5c4f', 2); ring(S.edge, '#4a4038'); ring(S.openR, '#6b5c4f'); ring(S.spiral.wallR, '#4a4038'); for (const c of S.columns) dot(c.x, c.z, 0.7, '#5d5045'); S.bays.forEach((a, i) => dot(...[S.rr * Math.cos(a), S.rr * Math.sin(a)], 1.6, i ? '#3b332d' : '#d87a47'));
  for (const p of speakers) dot(p.at[0], p.at[2], 1.3, '#e8c27a'); g.fillStyle = '#e9e2da'; g.font = `${13 * (devicePixelRatio || 1)}px system-ui`; g.fillText('car', X(carAt[0]) + 10, Z(carAt[2])); for (const p of speakers) g.fillText('speaker', X(p.at[0]) + 10, Z(p.at[2]));
  { const [x, , z] = me.at, f = me.forward, r = 3; g.beginPath(); g.moveTo(X(x + f[0] * r * 1.6), Z(z + f[2] * r * 1.6)); g.lineTo(X(x - f[0] * r - f[2] * r), Z(z - f[2] * r + f[0] * r)); g.lineTo(X(x - f[0] * r + f[2] * r), Z(z - f[2] * r - f[0] * r)); g.closePath(); g.fillStyle = '#fff'; g.fill(); }
  requestAnimationFrame(frame); }; requestAnimationFrame(frame);
</script></body></html>
*/}).toString().replace(/\r\n/g, '\n').replace(/^[^\n]*\n/, '').replace(/\*\/\}$/, '');
