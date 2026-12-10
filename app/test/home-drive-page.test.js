// home-drive-page.test.js: node --test app/test/home-drive-page.test.js
// THE BACKGROUND IS THE WINDOW (his 11:09, brief t180_home_launcher.md: "a middle window where there shouldnt be one bc the background is the window for the
// car to sit"). The Drive mode layer (app/home/drive/layer.js, drive.css) mounted on the hub's Home with demo.js's stand-in answers, in HEADLESS Chrome (never
// a window; --mute-audio through the shared launcher; the page titled zz-headless-test), served from this checkout. Skipped, with the reason, where there is
// no Chrome. Rows:
//   1  at 1400 x 860 (the app's first size) and 900 x 600 (its smallest), in each session: NOTHING IS DRAWN AT THE CENTRE, where the car sits. The world slot
//      holds no element and no ::before/::after, and no element of the mode has a box in the centre (the middle 30% of the page's width, 40% of its height)
//   2  the placeholder world is full-bleed: its box is the whole Drive page, and a picture given as the backdrop (mount({ backdrop })) covers it
//   3  the world fills its slot: the <t180-world> element A's create() puts in #drive-world has the slot's whole box once it is ready, so its canvas is
//      drawn at the page's size (the L319 landing on D: unstyled, it was an inline element 0 x 0, its canvas 1 x 1, and its loop never drew)
//   4  CONTENT MANAGER NOT FOUND is drawn before DRIVE (L320, the round-2 states): with demo.js's nocm scan the state card says so with a field for the
//      path, DRIVE is off, a path that is not Content Manager.exe is refused in words on the card, and one that is takes the state away
//   5  THE FIRST RUN (L320): a hub with nothing saved shows its welcome at the left, never at the centre, with what the scan found; Got it takes it
//      away; a hub with a choice saved shows none
//   6  THE BUNDLED FACES (L320): with the hub look, the faces app/lib/tokens.css imports (app/lib/fonts) load, and DRIVE and the words ask for them first
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the Drive layer is tested in headless Chrome';
const SIZES = [[1400, 860], [900, 600]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const BACKDROP = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>')}`;

// the hub's frame, as app/home/index.html lays it out (the bar, then #stage with the Drive page), with the mode mounted on demo.js's answers
const PAGE = `<!doctype html><html lang="en" data-theme="hub"><head><meta charset="utf-8"><title>zz-headless-test</title>
<link rel="stylesheet" href="/app/lib/tokens.css"><link rel="stylesheet" href="/app/lib/chrome.css"><link rel="stylesheet" href="/app/home/home.css">
<link rel="stylesheet" href="/app/home/drive/drive.css"><link rel="stylesheet" href="/app/themes/hub.css">
<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style></head>
<body data-tab="drive"><header><h1>T-180 HUB</h1></header><main id="stage"><section class="page on" data-tab="drive" id="drive-page"></section></main>
<script src="/app/home/controller.js"></script><script src="/app/home/demo.js"></script>
<script src="/app/home/drive/session.js"></script><script src="/app/home/drive/layer.js"></script>
<script>
const q = new URL(location.href).searchParams;
const base = window.T180HomeDemo(q.get('demo') || 'ok');
const store = { m: new Map(q.get('saved') ? [['t180.home.v1', '{}']] : []), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } };
const home = window.T180Home.createHomeController({ invoke: base.invoke, store });
const opts = { home, invoke: base.invoke, store };
if (q.get('backdrop')) opts.backdrop = () => q.get('backdrop');
window.__mode = window.T180DriveLayer.mount(document.getElementById('drive-page'), opts);
home.setMode(q.get('mode') || 'practice');
window.__ready = home.scan().then(() => { home.setMode(q.get('mode') || 'practice'); if (q.get('mode') === 'race') home.setAi(7); return true; });
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [];
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__drive.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__drive.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860'], 't180dm-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

/** the Drive page at w x h in `mode`, scanned, its stills and stats answered (demo.js draws its stills on request) */
async function load(w, h, mode, extra = '') {
  errors = [];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?mode=${mode}${extra}` });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await ev('return !!(window.__ready && await window.__ready);')) break; } catch (e) { /* loading */ } }
  await sleep(400);
  await ev("document.title = 'zz-headless-test'; return true;");
}

test('row 1: nothing is drawn at the centre, where the car sits: the world slot is empty and no panel reaches in, at 1400 x 860 and 900 x 600 in every session', { skip }, async () => {
  const bad = [];
  for (const [w, h] of SIZES) for (const mode of ['practice', 'hotlap', 'race']) {
    await load(w, h, mode);
    const found = await ev(`
      const page = document.getElementById('drive-page').getBoundingClientRect();
      const c = { l: page.left + page.width * 0.35, r: page.right - page.width * 0.35, t: page.top + page.height * 0.30, b: page.bottom - page.height * 0.30 };
      const slot = document.getElementById('drive-world'), out = [];
      const name = (e) => e.tagName.toLowerCase() + (e.dataset.k ? '[data-k=' + e.dataset.k + ']' : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\\s+/).join('.') : '');
      if (!slot) return ['no #drive-world'];
      for (const e of slot.querySelectorAll('*')) out.push('the world slot holds ' + name(e));
      for (const p of ['::before', '::after']) { const v = getComputedStyle(slot, p).content; if (v && v !== 'none' && v !== 'normal') out.push('the world slot draws ' + p + ' ' + v); }
      for (const e of document.querySelectorAll('.dm *')) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) continue;   // drawn: not in a closed menu, not hidden or clear
        if (r.left < c.r && r.right > c.l && r.top < c.b && r.bottom > c.t) out.push(name(e) + ' at ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
      }
      return out;`);
    for (const f of found) bad.push(`${w}x${h} ${mode}: ${f}`);
    assert.deepEqual(errors, [], `${w}x${h} ${mode}: no page errors`);
  }
  assert.deepEqual(bad.slice(0, 12), [], `drawn at the centre (${bad.length} in all)`);
});

test('row 2: the placeholder world is full-bleed: its box is the whole Drive page, and a backdrop picture covers it', { skip }, async () => {
  const bad = [];
  for (const [w, h] of SIZES) {
    await load(w, h, 'race', `&backdrop=${encodeURIComponent(BACKDROP)}`);
    const g = await ev(`const p = document.getElementById('drive-page').getBoundingClientRect(), s = document.getElementById('drive-world'), r = s.getBoundingClientRect(), cs = getComputedStyle(s);
      return { p: [p.left, p.top, p.right, p.bottom], r: [r.left, r.top, r.right, r.bottom], img: cs.backgroundImage, size: cs.backgroundSize, z: [cs.zIndex, getComputedStyle(document.querySelector('.dm')).zIndex] };`);
    if (g.r.some((v, i) => Math.abs(v - g.p[i]) > 0.5)) bad.push(`${w}x${h}: the world is ${g.r.map(Math.round)}, the page ${g.p.map(Math.round)}`);
    if (!g.img.includes('data:image/svg+xml')) bad.push(`${w}x${h}: the backdrop is not drawn (background-image ${g.img.slice(0, 80)})`);
    if (!/^cover\b/.test(g.size)) bad.push(`${w}x${h}: the backdrop is sized ${g.size}, not cover`);
  }
  assert.deepEqual(bad, [], 'the placeholder world');
});

test('row 3: the world fills its slot: the <t180-world> element in #drive-world has the slot\'s whole box when it is ready', { skip }, async () => {
  const bad = [];
  for (const [w, h] of SIZES) {
    await load(w, h, 'race', '');
    const g = await ev(`const s = document.getElementById('drive-world'), e = document.createElement('t180-world'); s.append(e); s.dataset.placeholder = 'false';
      const r = s.getBoundingClientRect(), out = { slot: [r.width, r.height], el: [e.clientWidth, e.clientHeight] }; e.remove(); return out;`);
    if (g.el[0] !== Math.round(g.slot[0]) || g.el[1] !== Math.round(g.slot[1])) bad.push(`${w}x${h}: the world element is ${g.el.join(' x ')}, its slot ${g.slot.map(Math.round).join(' x ')}`);
  }
  assert.deepEqual(bad, [], 'the world element in its slot');
});

test('row 4: Content Manager not found is drawn before DRIVE, with a field for its path; a wrong path is refused in words, the right one ends the state', { skip }, async () => {
  await load(1400, 860, 'practice', '&demo=nocm');
  const seen = () => ev(`const k = (n) => document.querySelector('[data-k="' + n + '"]');
    return { state: !k('state').hidden, title: k('ds-title').textContent, field: !k('ds-cm').hidden && k('ds-cm').getBoundingClientRect().width > 0,
      drive: document.getElementById('drive').disabled, say: k('ds-cm-say').textContent };`);
  const a = await seen();
  assert.deepEqual([a.state, a.title, a.field, a.drive], [true, 'Content Manager was not found', true, true], 'the state, its field, and DRIVE off');
  await ev(`document.querySelector('[data-k="ds-cm-path"]').value = 'D:\\\\x\\\\other.exe'; document.querySelector('[data-k="ds-cm-use"]').click(); return true;`);
  await sleep(500);
  const b = await seen();
  assert.equal(b.state, true, 'a wrong path leaves the state');
  assert.match(b.say, /is not a Content Manager\.exe that exists/, 'and says why on the card');
  await ev(`document.querySelector('[data-k="ds-cm-path"]').value = 'D:\\\\CM\\\\Content Manager.exe'; document.querySelector('[data-k="ds-cm-use"]').click(); return true;`);
  for (let i = 0; i < 40; i++) { const s = await seen(); if (!s.state && !s.drive) break; await sleep(100); }   // the rescan (demo.js answers in 900 ms) holds DRIVE off while it reads
  const c = await seen();
  assert.deepEqual([c.state, c.drive], [false, false], 'the right path rescans: no state, DRIVE on');
  assert.deepEqual(errors, [], 'no page errors');
});

test('row 5: the first run shows a welcome at the left, never at the centre, until Got it; a hub with a saved choice shows none', { skip }, async () => {
  const bad = [];
  for (const [w, h] of SIZES) {
    await load(w, h, 'practice', '');
    const g = await ev(`const f = document.querySelector('[data-k="first"]'), p = document.getElementById('drive-page').getBoundingClientRect(), r = f.getBoundingClientRect();
      return { shown: !f.hidden && r.width > 0, words: f.querySelector('[data-k="first-found"]').textContent, right: r.right, centreLeft: p.left + p.width * 0.35 };`);
    if (!g.shown) { bad.push(`${w}x${h}: no welcome on a first run`); continue; }
    if (g.right > g.centreLeft) bad.push(`${w}x${h}: the welcome reaches the centre (right edge ${Math.round(g.right)}, centre from ${Math.round(g.centreLeft)})`);
    if (!/T-180 cars? and \d+ T-180 tracks?/.test(g.words)) bad.push(`${w}x${h}: the welcome does not say what was found: ${g.words}`);
    await ev(`document.querySelector('[data-k="first-ok"]').click(); return true;`);
    await sleep(100);
    if (await ev(`return !document.querySelector('[data-k="first"]').hidden;`)) bad.push(`${w}x${h}: Got it did not take the welcome away`);
  }
  await load(1400, 860, 'practice', '&saved=1');
  if (await ev(`return !document.querySelector('[data-k="first"]').hidden;`)) bad.push('a hub with a saved choice shows the welcome');
  assert.deepEqual(bad, [], 'the first run');
  assert.deepEqual(errors, [], 'no page errors');
});

test('row 6: the hub look\'s bundled faces load in the page: DRIVE is drawn in Barlow Condensed and the words in IBM Plex Sans (L320)', { skip }, async () => {
  await load(1400, 860, 'practice', '');
  const g = await ev(`await document.fonts.ready;
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.weight);
    const fam = (e) => getComputedStyle(e).fontFamily;
    return { loaded, drive: fam(document.querySelector('#drive .disp')), body: fam(document.body) };`);
  assert.match(g.drive, /^"Barlow Condensed"/, 'DRIVE asks for Barlow Condensed first');
  assert.match(g.body, /^"IBM Plex Sans"/, 'the words ask for IBM Plex Sans first');
  for (const face of ['Barlow Condensed 700', 'IBM Plex Sans 400']) assert.ok(g.loaded.includes(face), `${face} loaded from app/lib/fonts (loaded: ${g.loaded.join(', ') || 'none'})`);
  assert.deepEqual(errors, [], 'no page errors');
});
