// home-world-pick.test.js: node --test app/test/home-world-pick.test.js
// THE PICK (L354; his 02:4x, brief t180_home_launcher.md: "World: Showroom / Reflection Point / Garage"): Settings ▸ The hub ▸ World, and what the hub's
// page (app/home/page.js switchWorld) does with a change: the world worn is disposed BEFORE the chosen one is created, the choice is handed to create,
// the new world's load runs under the intro from when Drive shows until it is done, and a race that has the world released starts nothing until it ends.
// The whole page runs in HEADLESS Chrome (never a window; --mute-audio through the shared launcher; the page titled zz-headless-test) on demo.js's
// stand-in answers and stand-in worlds, each create and dispose logged in order by a wrapper put in before the page's scripts run. The Showroom and
// the Reflection Point are built (L361, themes/reflection.js); the rows that switch still name their list (&built=og,reflection: T180World.worlds as
// page.js reads it), so they stand whichever world is built next; the stand-in
// draws nothing whichever it is asked for. The GPU memory a real switch gives back is measured outside this suite, under the exclusive GPU hold
// (handback p-l354-pick-C_2026-12-12.md). Skipped, with the reason, where there is no Chrome. Rows:
//   1  the row: three choices in his order, the Showroom chosen, the Reflection Point choosable (L361), the Garage "not built yet" and not choosable;
//      a click on the Garage changes nothing
//   2  a switch: dispose of the world worn, then create with the choice, saved beside fx; and back
//   3  the cover: none over Settings; Drive opened while the load runs is covered by the intro until it is done; a load done before Drive, no intro
//   4  the open's intro plays (on 63535fb it did not: "the intro did not start: worldEl is not defined")
//   5  a race out: the switch starts nothing while the world is released, and the race's end starts the chosen world
//   6  a saved world that is not built opens the Showroom, and the entry lists the built worlds and refuses another, loudly
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path');
const { chromePath, launchChrome } = require('./soundrender.js');

const REPO = path.join(__dirname, '..', '..');
const CHROME = chromePath();
const skip = CHROME ? false : 'no Chrome here (set CHROME_PATH): the hub page is tested in headless Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' };

// put in before the page's scripts: the stand-in worlds' create and dispose logged in order (window.__ev), a second built world when &built= asks,
// settings_read answered as home-settings-page.test.js does (the hub's own pane is drawn once AC's settings are read; no file of his is read), a saved Home when &saved= gives one, and whether an intro was ever in the stage (window.__intro, counted on each one put in)
const BEFORE = `(() => {
  const q = new URL(location.href).searchParams;
  window.__ev = []; window.__intro = 0;
  if (q.get('saved')) localStorage.setItem('t180.home.v1', q.get('saved')); else localStorage.removeItem('t180.home.v1');
  if (q.get('built')) { let v; Object.defineProperty(window, 'T180World', { configurable: true, get: () => v, set: (x) => { v = { ...x, worlds: Object.freeze(q.get('built').split(',')) }; } }); }
  let D; Object.defineProperty(window, 'T180HomeDemo', { configurable: true, get: () => D, set: (f) => { D = (...a) => { const d = f(...a), world = d.world;
    const inv = d.invoke; d.invoke = (cmd, args) => (cmd === 'settings_read' ? Promise.resolve({ files: {}, languages: ['en'], docs_known: true, ac_known: true }) : cmd === 'settings_cm_values' ? Promise.resolve({}) : inv(cmd, args));
    d.world = (kind) => { const W = world.call(d, kind); return { create: (slot, opts) => { const w = W.create(slot, opts); window.__ev.push(['create', w.id, opts && opts.world]);
      const dis = w.dispose; w.dispose = function () { window.__ev.push(['dispose', this.id]); return dis.call(this); }; return w; } }; };
    return d; }; } });
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList && n.classList.contains('intro')) window.__intro++; })
    .observe(document, { subtree: true, childList: true });
})();`;

let srv, ch, ws, dir, base, send, ev, errors = [], logged = [], loads = 0;
test.before(async () => {
  if (skip) return;
  srv = http.createServer((q, s) => {
    const p = path.normalize(path.join(REPO, decodeURIComponent(q.url.split('?')[0])));
    if (!p.startsWith(REPO)) { s.writeHead(403); s.end(); return; }
    fs.readFile(p, (e, b) => { if (e) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); s.end(b); });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${srv.address().port}/app/home/index.html`;
  let tgt; ({ ch, dir, tgt } = await launchChrome(CHROME, ['--hide-scrollbars', '--window-size=1400,860'], 't180pk-'));
  ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('the DevTools socket failed')); });
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception ? d.params.exceptionDetails.exception.description : d.params.exceptionDetails.text);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logged.push(d.params.args.map((a) => (a.value !== undefined ? a.value : a.description)).join(' ')); };
  send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  ev = async (expr) => { const d = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }); if (!d.result || d.result.exceptionDetails) throw new Error(`page: ${JSON.stringify(d.result ? d.result.exceptionDetails : d).slice(0, 500)}`); return d.result.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: BEFORE });
});
test.after(async () => { try { ws && ws.close(); } catch (e) { /* closing */ } if (ch) ch.kill(); if (srv) srv.close(); await sleep(300); try { dir && fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { /* Chrome may hold it */ } });

/** the hub on demo.js's answers with its stand-in world ready after `ms`, at `hash`, scanned; `extra` is more of the query */
async function load(hash, ms = 0, extra = '') {
  errors = []; logged = [];
  await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 860, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${base}?demo=ok&world=${ms}${extra}&load=${++loads}#${hash}` });
  for (let i = 0; i < 100; i++) { await sleep(100); try { if (await ev("return !!(window.__home && window.__home.state.scan.status === 'done' && window.__world)")) break; } catch (e) { /* loading */ } }
  await ev("document.title = 'zz-headless-test'; return true;");
}
async function until(expr, what, ms = 8000) { for (let t = 0; t < ms; t += 50) { if (await ev(`return !!(${expr});`)) return t; await sleep(50); } throw new Error(`timed out waiting for ${what}`); }
const press = (tab) => ev(`document.querySelector('.tab[data-tab="${tab}"]').click(); return true;`);
const log = () => ev('return window.__ev.slice();');
const introUp = () => ev("return !!document.querySelector('#stage .intro');");
/** the World row as drawn: each choice's words, whether it is checked and whether it can be chosen */
const row = () => ev(`const g = document.querySelector('[data-k="world"]'); if (!g) return null;
  return [...g.querySelectorAll('label')].map((l) => { const i = l.querySelector('input'); return { text: l.textContent.trim(), id: i.value, checked: i.checked, disabled: i.disabled }; });`);
const pick = (id) => ev(`document.querySelector('[data-k="world"] input[value="${id}"]').click(); return window.__home.state.world;`);
const settle = () => until("!document.querySelector('#stage .intro')", 'the open\'s intro to go', 20000);

test('row 1: the World row offers his three in his order; the Showroom is chosen, the Reflection Point can be chosen, the Garage is not built yet and cannot be', { skip }, async () => {
  await load('settings');
  assert.deepEqual(await row(), [
    { text: 'Showroom', id: 'og', checked: true, disabled: false },
    { text: 'Reflection Point', id: 'reflection', checked: false, disabled: false },
    { text: 'Garage (not built yet)', id: 'garage', checked: false, disabled: true },
  ]);
  assert.equal(await ev("return document.querySelector('[data-k=\"world\"]').getAttribute('role');"), 'radiogroup');
  assert.equal(await pick('garage'), 'og', 'a click on a world not built changes nothing');
  assert.deepEqual(await log(), [['create', 1, 'og']], 'only the open\'s world was ever made');
  assert.deepEqual(errors, []);
});

test('row 2: a switch disposes the world worn first, then creates the chosen one with its id, saved beside fx; and back again', { skip }, async () => {
  await load('settings', 0, '&built=og,reflection');
  assert.equal((await row())[1].disabled, false, 'listed as built, it can be chosen');
  assert.equal(await pick('reflection'), 'reflection');
  assert.deepEqual(await log(), [['create', 1, 'og'], ['dispose', 1], ['create', 2, 'reflection']]);
  assert.equal(JSON.parse(await ev("return localStorage.getItem('t180.home.v1');")).world, 'reflection');
  assert.equal(await ev('return window.__world.id;'), 2, 'the page wears the new world');
  assert.equal(await pick('reflection'), 'reflection');
  assert.equal((await log()).length, 3, 'the world already worn, chosen again, is not made again');
  assert.equal(await pick('og'), 'og');
  assert.deepEqual((await log()).slice(3), [['dispose', 2], ['create', 3, 'og']]);
  assert.deepEqual(errors, []);
});

test('row 3: the switch\'s load is not covered over Settings; Drive opened while it runs is covered by the intro until it is done; a load done before Drive is not', { skip }, async () => {
  await load('settings', 1500, '&built=og,reflection');
  await settle();
  await pick('reflection');
  await sleep(400);
  assert.equal(await introUp(), false, 'Settings covers the stage itself: no intro over it');
  const was = await ev('return window.__intro;');
  await press('drive');
  await until("document.querySelector('#stage .intro')", 'the intro over Drive', 1000);
  assert.equal(await ev('return window.__intro;'), was + 1);
  await until("!document.querySelector('#stage .intro')", 'the intro to go once the load is done', 8000);
  assert.equal(await ev('return window.__world.id;'), 2);
  // the other way: the load is done before Drive is opened, so Drive comes back with nothing over it
  await press('settings');
  await pick('og');
  await sleep(1900);
  const now = await ev('return window.__intro;');
  await press('drive');
  await sleep(600);
  assert.equal(await ev('return window.__intro;'), now, 'no intro for a load already done');
  assert.deepEqual(errors, []);
});

test('row 4: the open\'s intro plays over the hub\'s whole load (on 63535fb it never started: worldEl was not defined)', { skip }, async () => {
  await load('drive', 1500);
  assert.ok(await ev('return window.__intro;') >= 1, 'an intro was put in the stage at the open');
  assert.equal(logged.filter((l) => /intro did not start/.test(l)).length, 0, logged.join(' | '));
  assert.deepEqual(errors, []);
});

test('row 5: a race out: the switch starts nothing while the world is released, and the race\'s end starts the chosen world', { skip }, async () => {
  await load('drive', 0, '&built=og,reflection');
  await settle();
  await ev('window.__home.setFx(false); await window.__home.drive(); return true;');   // without the FX the world is released as the launch starts waiting
  await until("window.__home.state.launch.status === 'waiting' && window.__world.stub", 'the world released for the race');
  assert.deepEqual(await log(), [['create', 1, 'og'], ['dispose', 1]]);
  assert.equal(await ev("return window.__home.setWorld('reflection').world;"), 'reflection');
  await sleep(200);
  assert.deepEqual(await log(), [['create', 1, 'og'], ['dispose', 1]], 'nothing started while the race is out');
  await ev('window.__home.stopWaiting(); return true;');
  await until('window.__ev.length === 3', 'the world back at the race\'s end');
  assert.deepEqual((await log())[2], ['create', 2, 'reflection'], 'the race\'s end brings back the chosen world');
  assert.deepEqual(errors, []);
});

test('row 6: a saved world that is not built opens the Showroom; the entry lists the built worlds and refuses another loudly', { skip }, async () => {
  await load('settings', 0, `&saved=${encodeURIComponent(JSON.stringify({ world: 'garage' }))}`);
  assert.equal(await ev('return window.__home.state.world;'), 'og');
  assert.deepEqual((await row()).map((r) => r.checked), [true, false, false]);
  assert.deepEqual(await log(), [['create', 1, 'og']]);
  assert.deepEqual(await ev('return [...window.T180World.worlds];'), ['og', 'reflection']);
  const refused = await ev(`try { window.T180World.create(document.createElement('div'), { invoke: async () => null, home: window.__home, world: 'garage' }); return 'made'; }
    catch (e) { return e.message; }`);
  assert.match(refused, /no world "garage" is built/);
  assert.deepEqual(errors, []);
});
