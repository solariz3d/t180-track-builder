// home-settings-page.test.js: node --test app/test/home-settings-page.test.js
// The hub's Settings page (app/home/settings/page.js) mounted in HEADLESS Chrome (never a window; --mute-audio through the shared launcher; the page
// titled zz-headless-test), served from this checkout, with settings_read answered by a stand-in (no file of his is read). Skipped, with the reason,
// where there is no Chrome. Rows:
//   1  A SLIDER SHOWS WHAT THE FILE HOLDS (L320; P's L315 landing on D: Saturation showed 0.982 of his value). CM's sliders carry a TickFrequency (the
//      schema's `step`), which in CM only draws tick marks: nothing snaps (AcSettingsVideo.xaml:293, no IsSnapToTickEnabled). A range input whose
//      step is that spacing snaps the value the browser shows. Every slider is given a file value off its tick grid, and each must show it unchanged.
//   2  THE THEME IS CHOSEN HERE TOO. It was only in the builder's Settings, so a theme picked there long ago read as an old hub. A choice on this page is worn
//      at once and is the builder's own saved setting; nothing chosen ticks nothing.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');
const SCHEMA = require('../home/settings/schema.js');
const { toIni, fromIni } = require('../home/settings/controller.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the Settings page is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

// every slider row (a number with a range) given a page value off its tick grid: one more than its minimum for a whole-number or percent row,
// a third of a tick above it for any other; Saturation gets 110 (CM's ticks are 12 apart: a snapping slider shows 108)
const SLIDERS = SCHEMA.rows.filter((r) => r.kind === 'number' && r.min != null && r.max != null);
const offGrid = (r) => (r.key === 'LEVEL' && r.section === 'SATURATION' ? 110 : r.int || r.scale === 100 ? r.min + 1 : +(r.min + (r.step || 0.3) / 3).toFixed(3));
const READ = { files: {}, languages: ['en'], docs_known: true, ac_known: true };
for (const f of SCHEMA.files) READ.files[f] = { exists: true, values: {} };
for (const r of SLIDERS) {
  const v = READ.files[r.file].values;
  (v[r.section] = v[r.section] || {})[r.key] = toIni(r, offGrid(r));
}

const PAGE = `<!doctype html><html lang="en" data-theme="hub"><head><meta charset="utf-8"><title>zz-headless-test</title>
<link rel="stylesheet" href="/app/lib/tokens.css"><link rel="stylesheet" href="/app/lib/chrome.css"><link rel="stylesheet" href="/app/home/home.css">
<link rel="stylesheet" href="/app/home/settings/settings.css"><link rel="stylesheet" href="/app/themes/hub.css"><script src="/app/lib/tapename.js"></script><script src="/app/home/boot.js"></script></head>
<body><div id="hub-settings"></div>
<script src="/app/home/settings/schema.js"></script><script src="/app/home/settings/controller.js"></script><script src="/app/home/settings/page.js"></script>
<script>
const READ = ${JSON.stringify(READ)};
const invoke = async (cmd) => { if (cmd === 'settings_read') return READ; if (cmd === 'settings_cm_values') return {}; throw new Error('not in this test: ' + cmd); };
window.__s = window.T180HubSettings.mount(document.getElementById('hub-settings'), { invoke });
</script></body></html>`;

let srv, ch, ws, dir, base, send, ev, errors = [];
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url === '/__settings.html') { s.writeHead(200, { 'content-type': 'text/html' }); s.end(PAGE); return; }
    const p = path.normalize(path.join(REPO, decodeURIComponent(url)));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/__settings.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860'], 't180hs-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: base });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await ev("return !!(window.__s && window.__s.state.status === 'ready');")) break; } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

test('row 1: every slider shows the value its file holds, off CM\'s tick grid too (Saturation 110 is not shown as 108)', { skip }, async () => {
  assert.ok(SLIDERS.length > 40, 'the schema has its sliders');
  // what each tab draws: for every AC page, its range inputs in order with the controller's value for each and the readout beside it
  const seen = await ev(`
    const out = [];
    for (const b of [...document.querySelectorAll('.hs-nav button')]) {
      b.click(); await new Promise((r) => setTimeout(r, 30));
      const g = window.__s.groups().find((x) => x.title === b.textContent);
      if (!g) continue;
      const want = g.sections.flatMap((sec) => sec.rows).filter((it) => it.row.kind === 'number' && it.row.min != null && it.row.max != null);
      const got = [...document.querySelectorAll('.hs-body input[type=range]')];
      out.push({ tab: b.textContent, n: want.length, m: got.length,
        rows: want.map((it, i) => ({ label: it.row.label, key: it.row.section + '/' + it.row.key, want: Number(it.value), shown: got[i] ? Number(got[i].value) : null, out: got[i] ? got[i].nextElementSibling.textContent : null })) });
    }
    return out;`);
  assert.deepEqual(errors, [], 'no script error on the page');
  const rows = seen.flatMap((t) => t.rows.map((r) => ({ tab: t.tab, ...r })));
  assert.equal(rows.length, SLIDERS.length, 'every slider row was drawn once');
  for (const t of seen) assert.equal(t.m, t.n, `${t.tab}: one range input per slider row`);
  const sat = rows.find((r) => r.key === 'SATURATION/LEVEL');
  assert.deepEqual([sat.want, sat.shown, sat.out], [110, 110, '110'], 'Saturation shows the file\'s 110');
  const off = rows.filter((r) => Math.abs(r.shown - r.want) > 1e-9 || Number(r.out) !== r.want);
  assert.deepEqual(off.map((r) => `${r.tab} · ${r.label} (${r.key}): file ${r.want}, slider ${r.shown}, readout ${r.out}`), [], 'no slider snaps its value');
  // and the controller read each file value as the page values offGrid gave (so the page, not the reading, is what is tested)
  for (const r of SLIDERS) assert.equal(fromIni(r, READ.files[r.file].values[r.section][r.key]), offGrid(r), `${r.label}: the file value reads back`);
});

test('row 2: the hub\'s Settings choose the theme: worn at once, and saved as the builder\'s own setting', { skip }, async () => {
  const seen = await ev(`
    [...document.querySelectorAll('.hs-nav button')].find((b) => b.textContent === 'The hub').click();
    const radios = () => [...document.querySelectorAll('.hs-body input[name=hs-theme]')];
    const now = () => ({ ticked: radios().filter((r) => r.checked).map((r) => r.value), worn: document.documentElement.getAttribute('data-theme'), saved: localStorage.getItem('t180.settings.theme') });
    const out = { n: radios().length, start: now() };
    for (const v of ['glass', 'sigil', 'music', 'hub']) { const r = radios().find((x) => x.value === v); if (r) r.click(); out[v] = now(); }
    return out;`);
  assert.deepEqual(errors, [], 'no script error on the page');
  assert.equal(seen.n, 8, 'every theme is offered');
  assert.deepEqual(seen.start, { ticked: [], worn: 'hub', saved: null }, 'nothing chosen yet: the hub\'s own look');
  assert.deepEqual(seen.glass, { ticked: ['glass'], worn: 'glass', saved: '"glass"' });
  assert.deepEqual(seen.sigil, { ticked: ['sigil'], worn: null, saved: '"sigil"' });
  assert.deepEqual(seen.music, { ticked: ['music'], worn: 'hub', saved: '"music"' }, 'Random is the builder\'s; the hub wears its own look');
  assert.deepEqual(seen.hub, { ticked: ['hub'], worn: 'hub', saved: '"hub"' });
});
