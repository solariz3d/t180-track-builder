// app/home/page.js: the hub's page, drawing app/home/controller.js's state (L315). The DOM and the FX live here; every decision is the controller's.
// In the app the native side is window.__TAURI__.core.invoke; outside it (a browser, the headless pictures) app/home/demo.js gives a stand-in only when
// the address asks for one (?demo=<scenario>), and otherwise every command fails as "no native side", which the page shows as such.
//
// ONE WINDOW (addendum 2): Build navigates this window to the builder (nav.js toBuilder); the builder's HUB slab brings it back. Because the window's
// close listener outlives a page (app/closer.js says why), this page registers the window's one close handler too, with nothing to clean up, so the X
// closes the app from the hub after a visit to the builder. The window is created hidden (tauri.conf.json): the page shows it once painted
// (app/titlebar.js revealWindow), as the builder's does.
//
// THE RACING FX (his 01:58): each tied to a moment, never idle. DRIVE: three reds 400 ms apart, green, then speed lines and the stage wiping out (the
// start lights about 2 s, every other FX 600 ms or less). A tab change: a 200 ms wipe with a streaked edge. A scan: the tach needle (560 ms a sweep). A car,
// skin or track chosen: a light sweep (450 ms) across its card (L320; until then it was handed the world slot, which carries no .sweep, so it drew
// nothing). The tach also sweeps while the world still loads its cars (L320). When each plays is app/home/fx/fx.js's rule. All off when the system asks for reduced motion, or with Settings'
// switch. Their colours are the look's tokens (home.css), but the start lights' red and green, which are meanings.
//
// THE WORLD AND THE INTRO (L319, exo_memory/loop/plan_l319_world_in_hub_2026-12-09.md): this page makes the Drive page's world slot, #drive-world, puts A's
// world in it (or a stub until A's lands, so the slot stays the placeholder) and hands it to the Drive layer, mount({ world }). Over the stage, the intro
// (intro/intro.js) covers the first scan and the world's load, and ends as soon as both are done, or at its cap.
(function () {
'use strict';
const H = window.T180Home;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const EASE = 'cubic-bezier(.1, .9, .2, 1)';

const params = new URL(location.href).searchParams;
const tauri = window.__TAURI__ && window.__TAURI__.core;
const demo = !tauri && params.get('demo') && window.T180HomeDemo ? window.T180HomeDemo(params.get('demo')) : null;
const invoke = tauri ? (cmd, args, opts) => tauri.invoke(cmd, args, opts) :   // (opts: the headers of a large save, lib/nativefiles.js)
 demo ? demo.invoke : () => Promise.reject(new Error('not running inside the app: no native side'));
let store = null; try { store = window.localStorage; } catch (e) { store = null; }
// THE HUB COMES BACK from a loss that only a new start of the program could mend (beginAnew, below; comeback.js says what it brings). Once: a page loaded anew by hand is an ordinary one
const came = (() => {
  const r = window.T180Comeback ? T180Comeback.read(window.__T180_RETURN__) : null; if (!r) return null;
  try { if (window.sessionStorage.getItem('t180.came') === String(r.lostAt)) return null; window.sessionStorage.setItem('t180.came', String(r.lostAt)); } catch (e) { return null; }
  return r;
})();
// built (L354): the worlds world/entry.js says world.js can draw; Settings ▸ The hub ▸ World offers only those (controller.js WORLDS)
const home = H.createHomeController({ invoke, store, built: window.T180World && Array.isArray(window.T180World.worlds) ? [...window.T180World.worlds] : undefined });

// ---- the window: the one close handler, its title bar, and shown once painted ----
const win = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow ? window.__TAURI__.window.getCurrentWindow() : null;
// nothing to clean up; the X asks first only while the Textures mode holds unsaved work (textures/mode.js closeAsk; null otherwise, so it closes as before)
let textures = null;
// while the builder lies over the hub (builderframe.js) the question, the save and the cleaning up are the builder's
let builder = null; const inBuilder = () => (builder && builder.asks) || null;
let paint3d = null; const painting = () => !!paint3d && paint3d.isOpen();   // the Paint mode (paint/mode.js), once it was entered
const closeOpts = { ask: () => (inBuilder() ? inBuilder().ask() : painting() ? paint3d.closeAsk() : textures ? textures.closeAsk() : null), save: () => (inBuilder() ? inBuilder().save() : painting() ? paint3d.save() : textures ? textures.save() : true) };
try { if (typeof installCloseHandler === 'function') { const r = installCloseHandler(win, () => (inBuilder() ? inBuilder().cleanup : null), closeOpts); if (r && r.catch) r.catch((e) => console.error(`close handler not registered: ${e && e.message}`)); } }
catch (e) { console.error(`close handler not registered: ${e && e.message}`); }
try { if (typeof wireTitlebar === 'function') wireTitlebar(document, win); } catch (e) { console.error(`title bar not wired: ${e && e.message}`); }

// ---- FX gate ----
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const fxOn = () => home.fxOn(reduce.matches);
function sweep(box) {
  if (!fxOn() || !box) return;
  const s = $('.sweep', box); if (!s) return;
  s.animate([{ transform: 'translateX(-240px) skewX(-12deg)' }, { transform: `translateX(${box.clientWidth + 40}px) skewX(-12deg)` }], { duration: 450, easing: EASE });
}
$('#scan-tach').innerHTML = '<svg class="tach" viewBox="0 0 34 20" aria-hidden="true"><path class="arc" d="M3 18 A14 14 0 0 1 31 18" fill="none" stroke-width="3"/><path class="red" d="M26 7 A14 14 0 0 1 31 18" fill="none" stroke-width="3"/><line class="needle" x1="17" y1="18" x2="17" y2="5" stroke-width="2"/></svg>';
let scanTach = null;
function tach() {
  if (!fxOn()) return null;
  return $('#scan-tach .needle').animate([{ transform: 'rotate(-90deg)' }, { transform: 'rotate(70deg)', offset: .55 }, { transform: 'rotate(-90deg)' }], { duration: 560, easing: 'ease-in-out', iterations: Infinity });
}
// the tach sweeps while the hub SCANS or the world still LOADS its cars (L320: fx/fx.js tachOn says when); the world's load is read from its own events below
const worldLoad = { loaded: 0, total: 0, settled: true };
function syncTach(st = home.state) {
  const on = fxOn() && window.T180HubFx.tachOn({ scanning: st.scan.status === 'scanning', ...worldLoad });
  if (on && !scanTach) scanTach = tach();
  if (!on && scanTach) { scanTach.cancel(); scanTach = null; }
}

// ---- THE TABS: seven; Drive, Build, Settings, Media, Content and Textures live (Media is the replays, L320), Paint a plain "next" panel ----
// Build is not a page: its tab opens the builder at once (addendum 10, his 06:41: "it should auto open the moment you click builder"). Textures is a mode
// the same way (L321, textures/mode.js): its tab enters it, and its ‹ HUB slab comes back. So is Paint (paint/mode.js), over the car as it stands in the world
const ORDER = ['drive', 'media', 'content', 'settings'];
const OPENS = { build: () => openBuilder(), textures: () => openTextures(), paint: () => openPaint() };
let tab = null;
let loading = null;   // the loading screen (L329), mounted below
let race = null;      // when the world is released for a race (L329 addendum 2, loading/loading.js createRaceMode), made below
function go(next) {
  if (!ORDER.includes(next)) next = 'drive';
  const from = tab ? $(`.page[data-tab="${tab}"]`) : null, to = $(`.page[data-tab="${next}"]`);
  const dir = tab === null ? 0 : Math.sign(ORDER.indexOf(next) - ORDER.indexOf(tab)) || 1;
  tab = next;
  document.body.dataset.tab = next;
  showWorld();
  if (next === 'media' && from !== to) replays.refresh();
  if (next === 'content' && from !== to) content.show();
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === next)));
  try { history.replaceState(null, '', `${location.search}#${next}`); } catch (e) { /* a host that refuses it */ }
  if (from === to) return;
  to.classList.add('on');
  if (!from || !fxOn()) { if (from) from.classList.remove('on'); return; }
  const w = $('#stage').clientWidth, d = $('.streak', to);
  d.style.left = dir > 0 ? '0' : 'auto'; d.style.right = dir > 0 ? 'auto' : '0';
  to.classList.add('wiping');
  to.animate([{ transform: `translateX(${dir * w}px)` }, { transform: 'translateX(0)' }], { duration: 200, easing: EASE }).onfinish = () => to.classList.remove('wiping');
  from.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-dir * w}px)` }], { duration: 200, easing: EASE }).onfinish = () => { if (tab !== from.dataset.tab) from.classList.remove('on'); };
}
$$('.tab').forEach((t) => { t.onclick = () => (OPENS[t.dataset.tab] ? OPENS[t.dataset.tab]() : go(t.dataset.tab)); });

// ---- drawing the state: the bar's scan and the next panels' counts. Drive is drive/layer.js's mode layer (L318), mounted below ----
function paintCounts(st) {
  const m = st.media;
  $('#media-next').textContent = m.status === 'done' ? `${m.screenshots} in Content.` : '';
}
function paintScan(st) {
  const s = st.scan.status;
  $('#scan-words').textContent = s === 'scanning' ? 'Reading Assetto Corsa…' : s === 'done' && st.scan.acRoot ? `${st.cars.length} T-180 cars · ${st.tracks.length} T-180 tracks` : s === 'done' ? 'Assetto Corsa not found' : s === 'error' ? 'The scan did not answer' : '';
  $('#scan-words').title = st.scan.acRoot ? `Assetto Corsa at ${st.scan.acRoot}` : '';
  $('#rescan').disabled = s === 'scanning';
  syncTach(st);
}

function paint(st) {
  paintCounts(st); paintScan(st);
}

// ---- input ----
// Media ▸ Replays (L320, C): media/replays.js lists them and asks replays.rs to play, keep, rename, delete or show one; read again on each visit
const replays = T180HubReplays.mount(document.getElementById('hub-replays'), { invoke });
$('#rescan').onclick = () => home.scan();
let builderTrack = null;   // the saved track the builder is to open with (Content), or null
function openBuilder() {
  try { builder = builder || H.createBuilderFrame({ doc: document, src: H.BUILDER_FROM_HUB, onOpen: showWorld,
    onClose: () => { if (back) back.look(); showWorld(); window.focus(); } }); builder.open(builderTrack ? H.builderWith(builderTrack) : undefined); showWorld(); } catch (e) { builderFailed(e); }   // ‹ HUB in it takes it away again, and the hub is as he left it
}
function builderFailed(e) { const w = $('#scan-words'); w.textContent = `The Track Builder did not open: ${e && e.message ? e.message : e}`; w.title = w.textContent; }
// TEXTURES (L321, textures/mode.js): the texture maker as a mode in this window. The maker is CommonJS, loaded here by app/lib/cjs.js as the builder loads
// it, from the served root (this page is app/home/index.html); each file is loaded once. Leaving is nav.js makeLeave over app/closer.js, as the builder's slab
const cjsLoaded = new Map();
const loadApp = (p) => {
  if (!cjsLoaded.has(p)) {
    const get = (f) => fetch(`../../${f}`).then((r) => { if (!r.ok) throw new Error(`${r.status} ${f}`); return r.text(); });
    cjsLoaded.set(p, loadCjs(p, get).catch((e) => { cjsLoaded.delete(p); throw e; }));
  }
  return cjsLoaded.get(p);
};
try {
  textures = T180HubTextures.mountTexturesMode({ doc: document, layer: $('#textures-mode'), slab: $('#hub-slab'), loadCjs: loadApp, nav: H, closer: { makeCloseHandler }, store, bar: $('header'), invoke: (cmd, args, o) => (tauri ? tauri.invoke(cmd, args, o) : invoke(cmd, args, o)),
    setMode: (m) => { if (m) document.body.dataset.mode = m; else delete document.body.dataset.mode; showWorld(); } });
} catch (e) { console.error(`the Textures mode could not start: ${e && e.message}`); }
function openTextures() {
  if (!textures) { const w = $('#scan-words'); w.textContent = 'Textures did not open: the mode could not start'; w.title = w.textContent; return; }
  textures.enter();
}
// PAINT (paint/mode.js): loaded when it is first entered, as the texture maker is. The world goes on showing under it: the car in it is what is painted
let paintOpens = false;
async function openPaint() {
  if (paintOpens || painting()) return; paintOpens = true; const w = $('#scan-words');
  try {
    if (!world || world.stub || worldSlot.dataset.placeholder !== 'false') throw new Error('the hub does not stand yet');
    if (!paint3d) { const [{ mountPaintMode }, { askChoice }] = await Promise.all([loadApp('app/home/paint/mode.js'), loadApp('app/askdialog.js')]);
      paint3d = mountPaintMode({ doc: document, layer: $('#paint-mode'), head: $('header'), home, world: () => $('t180-world', worldSlot), invoke, nav: H, closer: { makeCloseHandler }, askChoice,
        setMode: (m) => { if (m) document.body.dataset.mode = m; else delete document.body.dataset.mode; showWorld(); } }); }
    go('drive'); await paint3d.enter();
  } catch (e) { w.textContent = `Paint did not open: ${e && e.message ? e.message : e}`; w.title = w.textContent; } finally { paintOpens = false; }
}

// ---- DRIVE: the start lights (about 2 s) while the race is handed over, then speed lines and the wipe out; then the waiting result ----
let lightScale = 1;
const wait = (ms) => new Promise((r) => setTimeout(r, ms * lightScale));
async function lights() {
  const L = $('#lights'), pods = $$('.gantry i', L);
  pods.forEach((p) => { p.className = ''; }); L.classList.add('on');
  for (let i = 0; i < 3; i++) { await wait(400); pods[i].className = 'red'; }
  await wait(500); pods.forEach((p) => { p.className = 'green'; });
  await wait(250);
}
async function launchOut() {
  const L = $('#lights'), lines = $('#lines'); lines.textContent = ''; lines.classList.add('on');
  const h = lines.clientHeight, w = lines.clientWidth;
  for (let i = 0; i < 22; i++) {
    const s = el('i'); s.style.top = `${Math.round((i + .5) * h / 22)}px`; lines.append(s);
    s.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-w * 1.6}px)` }], { duration: 380 + (i % 5) * 25, delay: (i * 37) % 120, easing: 'cubic-bezier(.5, 0, .9, .4)' });
  }
  const page = $('.page[data-tab="drive"]');
  // L329 (his 00:41): the wipe lands INTO the loading screen (loading/loading.js), which comes in from the right as the hub goes out to the left
  const ld = loading && loading.ctl.open() ? loading.root : null;
  const out = page.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-w}px)` }], { duration: 420, delay: 120, easing: 'cubic-bezier(.6, 0, .9, .3)', fill: 'forwards' });
  const into = ld ? ld.animate([{ transform: `translateX(${w}px)` }, { transform: 'translateX(0)' }], { duration: 420, delay: 120, easing: 'cubic-bezier(.6, 0, .9, .3)', fill: 'backwards' }) : null;
  // a window that is hidden or covered may hold its animations: never wait on one longer than it should take
  await Promise.race([Promise.all([out.finished, into && into.finished]).catch(() => null), new Promise((r) => setTimeout(r, 700))]);
  L.classList.remove('on'); lines.classList.remove('on');
  page.getAnimations().forEach((a) => a.cancel());   // the hub is back in place under the loading screen (or, with no screen, back at once as before)
  if (into) into.cancel();
  // only now, the lights gone and the wipe done with the loading screen over the stage, may the race mode release the world (addendum 2, B's L333 BLOCKING)
  if (ld && race) race.covered(!!(loading && loading.ctl.state.on));
}
// the loading screen's wipe out when the race ends (or Back to the hub, or a tab): it goes out to the right as the hub comes back from the left
async function loadingOut(root) {
  if (!fxOn()) return;
  const w = $('#stage').clientWidth, page = $('.page[data-tab="drive"]'), opt = { duration: 420, easing: EASE };
  const a = root.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${w}px)` }], { ...opt, fill: 'forwards' });
  const b = tab === 'drive' ? page.animate([{ transform: `translateX(${-w}px)` }, { transform: 'translateX(0)' }], opt) : null;
  await Promise.race([Promise.all([a.finished, b && b.finished]).catch(() => null), new Promise((r) => setTimeout(r, 700))]);
  root.hidden = true; a.cancel();
}
// THE WORLD (L319, the plan's part A): edge to edge behind the mode, in the Drive page's world slot, #drive-world, made here and handed to the layer. A names
// its entry; until it lands the page mounts against the slot with a stub: no world, so the slot stays the placeholder (the look's sky and ground, drive.css).
// The contract the page holds a world to: window.T180World.create(slot, { invoke, home, store }) puts its own elements in the slot and returns
// { ready: Promise, dispose?() }. Until it is ready the slot is the placeholder and the world's elements are hidden (home.css); a world that fails is disposed
// and its elements taken out, so the placeholder stays; a world later than the intro's cap comes in when it is ready. Outside the app, demo.js's &world=
// stands in for it (a time in ms, never or fail), for the intro's pictures.
const worldSlot = el('div', 'dm-world');
worldSlot.id = 'drive-world'; worldSlot.dataset.layer = 'world'; worldSlot.dataset.placeholder = 'true'; worldSlot.setAttribute('aria-label', 'the world');
$('.page[data-tab="drive"]').append(worldSlot);
let worldId = null;   // the world the slot's world was started as (L354): a change of home.state.world from it is a switch (switchWorld, below)
function startWorld(stood = null) {
  worldId = home.state.world;
  try {
    const W = demo && params.get('world') ? demo.world(params.get('world')) : window.T180World;
    if (!W) return { ready: Promise.resolve(), stub: true };
    if (typeof W.create !== 'function') throw new Error('T180World has no create(slot, …)');
    const w = W.create(worldSlot, { invoke, home, store, world: home.state.world, stood });
    if (!w || !w.ready || typeof w.ready.then !== 'function') throw new Error('T180World.create gave no { ready } promise');
    return w;
  } catch (e) { return { ready: Promise.reject(e) }; }
}
let world = startWorld(came && (came.stood || came.song) ? { ...came.stood, song: came.song } : null);   // let (L329): the race mode releases it while a race is out and starts a new one when the race ends (raceMode, below)
// THE WORLD PAUSES under a mode (L322): it draws only while it shows, on the Drive tab with no mode (Textures) over it. Settings and Media are tabs, so a tab
// change says it (go, above) and a mode's entry and leave say it (the Textures mode's setMode); the world asks for no frame until it shows again (world/loop.js)
const covering = () => { const m = document.body.dataset.mode; return m === 'paint' ? undefined : m; };   // Paint is a mode over the world, not one that hides it
function showWorld() {
  if (!world || (typeof world.show !== 'function' && !switching)) return;   // (no world, but one is on its way: the stage is covered all the same)
  // L329, THE RACE MODE (his 00:52): nor while a race is out with Content Manager, the loading screen up or not (loading/loading.js worldShows)
  const on = builder && builder.isOpen() ? false : window.T180HubLoading ? T180HubLoading.worldShows({ tab, mode: covering(), loadingOn: !!(loading && loading.ctl.state.on), launch: home.state.launch.status, released: race ? race.released : undefined })
    : tab === 'drive' && !covering();
  try { if (typeof world.show === 'function') world.show(on); } catch (e) { console.error(`the world was not told whether it shows: ${e && e.message ? e.message : e}`); }
  if (on) coverSwitch();   // L354: a switch's load still running when the world would show is covered by the intro until it is done
}
// the world's load drives the tach: its 'world-progress' counts, settled when the rest of its ring is read (W.restDone), or when it fails. bindWorld (L329)
// is the first world's wiring, made a function so the race mode's new world gets the same; a world that is no longer the page's (released) changes nothing
const loadSettled = (w) => { if (w === world) { worldLoad.settled = true; syncTach(); } };
function bindWorld(w, tried = false) {   // tried: one of the tries after a lost device, which are counted there (back, below)
  const wEl = $('t180-world', worldSlot);
  if (wEl) {
    Object.assign(worldLoad, { loaded: 0, total: 0, settled: false });
    wEl.addEventListener('world-progress', (e) => { if (w !== world) return; const d = e.detail || {}; worldLoad.loaded = d.loaded; worldLoad.total = d.total; syncTach(); });
    wEl.addEventListener('world-lost', () => { if (w === world) worldLost(w); });
    w.ready.then(() => Promise.resolve(wEl.W && wEl.W.restDone).catch(() => null).then(() => loadSettled(w)), () => loadSettled(w));
  }
  return w.ready.then(() => { if (w === world && !w.stub) { worldSlot.dataset.placeholder = 'false'; stoodOnce = true; } }, (e) => {
    console.error(`the world did not load, so the Drive page keeps its placeholder: ${e && e.message ? e.message : e}`);
    try { if (typeof w.dispose === 'function') w.dispose(); } catch (d) { console.error(`the world did not close: ${d && d.message ? d.message : d}`); }
    if (w === world) { worldSlot.replaceChildren(); worldSlot.dataset.placeholder = 'true'; if (e && e.card && !tried) e.after = noCard(w); }
    throw e;   // the intro reads a failed load and ends at once
  });
}
const worldReady = bindWorld(world);
// THE RACE MODE (L329 addendum 1, his 00:52): while a race is out with Content Manager (the launch waiting: AC loading, running, its results), the world is
// RELEASED: disposed (its loop, its listeners and the GPU's resources; world.js dispose) and taken out, the slot its placeholder under the loading screen.
// When the race ends (the launch stops waiting: a result, none, Stop waiting) a new world is started and comes in when ready, as at the open. Measured on L
// (hand-back p-l329-loading-O_2026-12-12.md): held by the L322 pause it drew nothing but kept about 1.85 GB of GPU memory; released, about 1.7 GB of it went
// back, for about 1.4 s to the new world's first frame. WHEN (addendum 2, B's L333 BLOCKING): with the FX, only once DRIVE's wipe is done and the loading
// screen covers the stage (launchOut, above), never under the start lights or the wipe; without them, as the launch starts waiting (loading.js createRaceMode)
//
// KEPT, WHERE THE CARD HAS ROOM: thrown away, the whole world was built anew after every race. Where the card has room for both (loading.js KEEP, card.rs) it stays now, paused, drawing nothing and making nothing, and is there as
// he left it when the race ends. Where room is short, or gets short while the race runs, or nobody can say, it is released as above.
const keep = window.T180HubLoading ? T180HubLoading.createKeep({ ask: () => invoke('card_memory'), letGo: (why) => { console.info(`the hub's world is let go for the race: ${why}`); letGoWorld(); } }) : null;
function releaseWorld() {
  if (!world || world.stub) return false;
  if (!keep || typeof world.away !== 'function' || worldSlot.dataset.placeholder !== 'false') return letGoWorld();   // (still opening: nothing to come back to yet)
  world.away(true); keep.begin();
  return true;
}
function letGoWorld() {
  if (!world || world.stub) return false;
  const w = world; world = { ready: Promise.resolve(), stub: true };
  try { if (typeof w.dispose === 'function') w.dispose(); } catch (e) { console.error(`the world did not close for the race: ${e && e.message ? e.message : e}`); }
  worldSlot.replaceChildren(); worldSlot.dataset.placeholder = 'true';
  Object.assign(worldLoad, { loaded: 0, total: 0, settled: true }); syncTach();
  showWorld();
  return true;
}
function restoreWorld() {
  if (keep && keep.end() && world && !world.stub) {
    if (home.state.world === worldId) { world.away(false); showWorld(); return; }   // as he left it
    letGoWorld();   // another world was picked meanwhile
  }
  world = startWorld();
  bindWorld(world).catch(() => null);   // a failure is said and the placeholder kept, as at the open
  showWorld();
}
// THE PICK (L354, Settings ▸ The hub ▸ World, controller.js setWorld): a change of world is the open again, never a swap inside the element
// (plan_hub_themes_2026-12-12.md §3: a car's pipelines are keyed by the scene's lights, so every car shape compiles again whatever is kept). The world
// worn is disposed FIRST (its loop, its listeners and its GPU's resources, world.js dispose) and taken out, so one world is resident at a time; then
// the chosen one is started. Its whole load (T180Intro.whole: ready, every car placed, the sharp set) runs under the hub's loading screen for the world,
// the intro, from when the world would show (the Drive tab, no mode) until it is done. The pick is made on the Settings tab, which already covers the
// stage, so most of the load runs unseen there and the intro comes up only if Drive is opened before it is done (none within its QUICK_MS). While a
// race has the world released nothing is started: the race's end brings back the chosen world (restoreWorld -> startWorld reads home.state.world).
let switching = null, cover = null;
// THE GRAPHICS DEVICE WAS LOST (world/lost.js has the rule: when, how often, when to stop). The dead world goes at once and the intro covers the stage until another stands where he stood, or until the tries are used up: then a
// plain line and a button. It waits while the window is hidden, while the builder lies over the hub and while a race is out. A world a race has released has no device to lose, and one kept through a race is let go; the race's end builds either anew
let stoodWas = null, covered = null, lostAt = 0, painted = false, stoodOnce = false;   // stoodOnce: a world has stood in this page, so the window shows and he has something to come back to; lostAt: ms since 1970, of the loss not yet mended; painted: Paint was open when it came
const logged = (o) => invoke('append_input_log', { text: `${JSON.stringify({ time: new Date().toISOString(), ...o })}\n` });
const soon = (p, ms) => Promise.race([Promise.resolve(p), new Promise((_, no) => setTimeout(() => no(new Error(`no answer in ${ms} ms`)), ms))]);
// NO PAGE CAN DRAW ANY MORE: the browser itself lost the card (store.rs has why). The window goes dark, what is not saved is kept, and the program begins itself again with what he comes back to. -> false where it may not, and the page stays
async function beginAnew({ fresh = false } = {}) {
  const over = builder && builder.isOpen() ? 'builder' : textures && textures.isOpen() ? 'textures' : painted ? 'paint' : null, was = stoodWas, tune = home.song && home.song(); let proto = home.state.proto;
  await invoke('go_dark', { on: true }).catch((e) => console.error(`the window did not go dark: ${(e && e.message) || e}`));
  // each is tried and none holds the way back up: the builder writes the autosave it offers at its next opening, the other two keep the work under a name of its own
  try {
    if (over === 'builder') { const f = inBuilder() && inBuilder().cleanup; if (typeof f === 'function') await soon(f(), 3000); }
    if (over === 'textures') await soon(textures.keep(), 10000);
    if (over === 'paint') { const k = await soon(paint3d.keep(), 60000); if (k) { if (proto && proto.car === k.car) proto = { car: k.car, skin: k.skin }; else { home.addSkin(k.car, { id: k.skin, name: k.skin }); home.selectSkin(k.skin); } } }
  } catch (e) { console.error(`what was open in ${over} was not kept: ${(e && e.message) || e}`); }
  let track = null; try { track = over === 'builder' && store ? store.getItem('t180.lastTrack') : null; } catch (e) { track = null; }
  const back = T180Comeback.write({ lostAt: lostAt || Date.now(), tab: tab || 'drive', over, track: builderTrack || track, stood: was, proto, song: (was && was.song) || (tune ? { name: tune.name, s: 0 } : null) });
  await soon(logged({ what: 'hub begins again', why: 'the browser has no graphics card any more', ms: Date.now() - lostAt, over }), 1000).catch(() => null);
  if (await window.T180Card.openAgain(fresh, back)) return true;
  await invoke('go_dark', { on: false }).catch(() => null);
  return false;
}
const back = window.T180WorldLost ? T180WorldLost.createReturn({
  card: () => window.T180Card.has(),
  may: () => !document.hidden && !(builder && builder.isOpen()) && !(race && race.released) && !['starting', 'waiting'].includes(home.state.launch.status),
  build: () => {
    dropWorld('after its device was lost');
    const w = world = startWorld(stoodWas), el = $('t180-world', worldSlot);
    bindWorld(w, true).catch(() => null); showWorld();
    return window.T180Intro ? T180Intro.whole({ scanned: true, ready: w.ready, el }) : w.ready;
  },
  stands: ({ tries, ms }) => { stoodWas = null; lostAt = 0; painted = false; uncover(); console.info(`the hub is back, ${(ms / 1000).toFixed(1)} s after its device was lost`);
    Promise.resolve(invoke('append_input_log', { text: `${JSON.stringify({ what: 'hub back', time: new Date().toISOString(), s: +(ms / 1000).toFixed(1), tries })}\n` })).catch((e) => console.warn(`the hub's return was not written down: ${(e && e.message) || e}`)); },
  anew: beginAnew, mayGo: () => !['starting', 'waiting'].includes(home.state.launch.status),
  giveUp: () => { dropWorld('after its last try'); worldGone(); uncover(); },
}) : null;
function dropWorld(why) {
  const was = world; world = { ready: Promise.resolve(), stub: true };
  if (was && !was.stub) { try { if (typeof was.dispose === 'function') was.dispose(); } catch (e) { console.error(`the world did not close ${why}: ${e && e.message ? e.message : e}`); } }
  worldSlot.replaceChildren(); worldSlot.dataset.placeholder = 'true';
}
function uncover() { if (covered) { covered(); covered = null; } }
function coverBack() { if (covered) return; const till = switching = new Promise((r) => { covered = r; }).then(() => { if (switching === till) switching = null; }); }
function worldLost(w) {
  if (!lostAt) lostAt = Date.now();
  painted = painted || painting(); if (paint3d) paint3d.lost();
  if (keep && keep.held) { keep.lost(); return; }
  if (!back) return;
  try { stoodWas = (typeof w.stood === 'function' && w.stood()) || stoodWas; } catch (e) { console.error(`where he stood is not known: ${e && e.message ? e.message : e}`); }
  dropWorld('after its device was lost'); Object.assign(worldLoad, { loaded: 0, total: 0, settled: true }); syncTach();
  coverBack(); back.lost(); showWorld();
}
// THE WORLD FOUND NO GRAPHICS CARD AS IT OPENED (home/card.js has why). A browser that has none gets none while it runs, so the program starts itself again; where its tries are used up the page says so. A card that is there after all
// is one that was lost in between: the tries within the page. -> what the intro goes on waiting for, or nothing
async function noCard(w) {
  if (back && await window.T180Card.has()) { if (w !== world) return null; worldLost(w); return switching; }
  if (await (stoodOnce ? beginAnew({ fresh: true }) : window.T180Card.openAgain())) return new Promise(() => {});   // the program is on its way out: the intro stays up until then
  if (w === world) worldGone('The graphics card did not answer, so the hub could not be drawn.');
  return null;
}
// the button's way out where only a new start helps: what is not saved is asked after first, as at the X
const leaveAgain = () => new Promise((done) => { makeCloseHandler({ destroy: () => window.T180Card.openAgain(true).then(done) }, { cleanup: () => { const f = inBuilder() && inBuilder().cleanup; return typeof f === 'function' ? f() : null; }, ...closeOpts })().then(() => done(false), () => done(false)); });
function worldGone(why = 'The graphics card stopped drawing the hub, and it could not be started again.') {
  const box = el('div', 'world-gone'), again = el('button', '', 'Try again'); again.type = 'button'; box.setAttribute('role', 'alert');
  box.append(el('p', '', why), again);
  again.onclick = async () => {
    again.disabled = true;
    if (await window.T180Card.has()) { box.remove(); coverBack(); back.again(); showWorld(); return; }
    if (!await leaveAgain()) again.disabled = false;
  };
  worldSlot.append(box);
}
if (back) { document.addEventListener('visibilitychange', () => back.look()); let was = home.state.launch.status; home.subscribe((st) => { if (st.launch.status !== was) { was = st.launch.status; setTimeout(() => back.look(), 0); } }); }
function switchWorld() {
  if (race && race.released) return;
  if (back) { back.drop(); stoodWas = null; uncover(); }
  const was = world; world = { ready: Promise.resolve(), stub: true };
  if (was && !was.stub) { try { if (typeof was.dispose === 'function') was.dispose(); } catch (e) { console.error(`the world did not close for the switch: ${e && e.message ? e.message : e}`); } }
  worldSlot.replaceChildren(); worldSlot.dataset.placeholder = 'true';
  const w = world = startWorld();
  bindWorld(w).catch(() => null);   // a world that fails is said and the placeholder kept, as at the open
  const load = switching = (window.T180Intro ? T180Intro.whole({ scanned: true, ready: w.ready, el: $('t180-world', worldSlot) }) : w.ready)
    .catch(() => null).then(() => { if (switching === load) switching = null; });
  showWorld();
}
function coverSwitch() {
  if (!switching || cover || !window.T180Intro || !window.T180WorldLost) return;
  // plain dark and no opening: that is for a start he made himself. Not longer than an opening may last
  try { const c = cover = T180WorldLost.dark($('#stage'), T180Intro.settle(switching, { min: 0 }).done, fxOn() ? 600 : 0); c.then(() => { if (cover === c) cover = null; }); }
  catch (e) { console.error(`the world's switch was not covered: ${e && e.message ? e.message : e}`); }
}
home.subscribe((st) => { if (st.world !== worldId) switchWorld(); });
// THE DRIVE MODE (L318 C, drive/layer.js): the mode's panels over the world slot in the Drive page. It draws the choice, the session, the conditions, the
// stats, the last result and the states that stop DRIVE, presses DRIVE (and Ctrl+G on Drive) and watches the result; the FX stay this page's, handed in
const driveMode = T180DriveLayer.mount($('.page[data-tab="drive"]'), { home, invoke, store, cmQuickDrive: window.T180HubSettings && window.T180HubSettings.cmQuickDrive,
  world: worldSlot, fx: { on: fxOn, lights, launchOut, lightsOff: () => $('#lights').classList.remove('on'), sweep }, active: () => tab === 'drive' && !painting(), ask: async (q) => (await loadApp('app/askdialog.js')).askChoice(document, q) });
// THE LOADING SCREEN (L329, loading/loading.js): over the stage while the race is out with Content Manager. With the FX, DRIVE's wipe opens it (launchOut);
// without them it opens as the launch starts waiting. It goes when the race ends (the launch stops waiting), and the world draws nothing under it
try {
  // the way back (L346): the screen stays over the stage until the new world (started by the race mode as the race ends) has drawn its first frame
  loading = T180HubLoading.mount($('#stage'), { home, out: loadingOut, holdUntil: () => world.ready });
  race = T180HubLoading.createRaceMode({ fx: fxOn, release: releaseWorld, restore: restoreWorld });
  let was = home.state.launch.status;
  home.subscribe((st) => { const now = st.launch.status; if (now === 'waiting' && was !== 'waiting' && !fxOn()) loading.ctl.open(); if (now !== was) { race.launch(now); showWorld(); } was = now; });
  loading.ctl.subscribe(() => { if (!loading.ctl.state.on) race.covered(false); showWorld(); });
  $$('.tab').forEach((t) => t.addEventListener('click', () => loading.ctl.leave()));   // a tab leaves the loading screen
} catch (e) { console.error(`the loading screen could not start: ${e && e.message}`); loading = null; race = null; }
// the Settings tab (L318, E): AC's own settings and the hub's Racing FX switch, drawn by settings/page.js; mounted after the Drive mode, whose session it is handed (L321 C: an assists profile's Use in Drive)
T180HubSettings.mount(document.getElementById('hub-settings'), { invoke, home, drive: driveMode.session,
  shots: () => { const w = $('t180-world', worldSlot); if (!w || typeof w.viewShots !== 'function') return false; go('drive'); if (w.viewShots()) return true; go('settings'); return false; } });
// A CAR OR TRACK SELECTED: a light sweep across its card (L320). Each card (the mode's car and track blocks) gets one clip with the .sweep in it, first in the
// card so its menus draw over it; a change of the choice already made sweeps the card it changed (fx/fx.js swept), however it was made (the menus, the
// skin and layout fields, the world's arrows). A scan's own pick is not one: armed once the first scan has settled, and never across a scan
function sweepClip(k) {
  const name = $(`[data-k="${k}"]`, driveMode.root), card = name && name.closest('.dm-obj');
  if (!card) return null;
  const clip = el('span', 'fx-clip'); clip.setAttribute('aria-hidden', 'true'); clip.append(el('span', 'sweep')); card.prepend(clip);
  return clip;
}
const cardClips = { car: sweepClip('car-name'), track: sweepClip('track-name') };
let choiceWas = null, scanWas = null;
function sweepChoice(st) {
  if (choiceWas === null) return;
  const was = scanWas; scanWas = st.scan.status;
  if (was === 'done' && st.scan.status === 'done') { const s = window.T180HubFx.swept(choiceWas, st.choice); if (s.car) sweep(cardClips.car); if (s.track) sweep(cardClips.track); }
  choiceWas = st.choice;
}

// CONTENT (content/page.js): the installed cars and tracks and the screenshots. A car or track the Drive page has is chosen there; any other goes out at once by the
// same way as DRIVE, with the session, the time and the weather as Drive has them, and only itself in the place of the one chosen there
function choose(what) {
  if (what.car) { const mine = !!home.findCar(what.car); if (mine) home.selectCar(what.car); else home.selectProto(what.car); if (what.skin) { if (mine) home.selectSkin(what.skin); else home.selectProtoSkin(what.skin); } return home.driven().car === what.car; }
  home.selectTrack(what.track); if (what.layout) home.selectLayout(what.layout); return home.state.choice.track === what.track;
}
const NOT_NOW = { scanning: 'Assetto Corsa is still being read. Try again in a moment.', cm_not_found: 'Content Manager was not found. Drive says where to name it.', busy: 'A race is out already.', no_cars: 'Drive has no car to go with it.', no_tracks: 'Drive has no track to go with it.' };
const content = T180HubContent.mount(document.getElementById('hub-content'), { invoke, home, store,
  drive: async (what) => {
    if (choose(what)) { go('drive'); return null; }
    const why = home.blocked(); if (why) return NOT_NOW[why] || 'Drive cannot start a race now. Its page says why.';
    go('drive'); await driveMode.drive(what.car ? { car: what.car, skin: what.skin || '' } : { track: what.track, layout: what.layout || '' });
    return null;   // what came of it is said on Drive, where he is now
  },
  paint: (what) => { choose(what); $('.tab[data-tab="paint"]').click(); },   // whatever its tab opens
  build: (name) => { builderTrack = name; try { openBuilder(); } finally { builderTrack = null; } } });
$('#media-shots').onclick = () => { content.controller.setPart('shots'); go('content'); };

// ---- start ----
home.subscribe((st) => { paint(st); sweepChoice(st); });
paint(home.state);
// the first scan, then (only when the track was picked by default) the first track with a real picture
const scanned = home.scan().then(() => home.preferShownTrack(isShown));
scanned.catch(() => null).then(() => { choiceWas = home.state.choice; scanWas = home.state.scan.status; });
// THE INTRO (L319, intro/intro.js): over the stage while the hub's WHOLE load runs (L330, T180Intro.whole: the first scan, the world ready, every car
// placed and the chosen car's neighbours sharp); it ends when that is done but not before its minimum, or at its cap, and is one still frame with no
// fade when motion is reduced or the Racing FX are off. The menus come with the world, never before it: no skip here, and the bar's tabs wait too (home.css)
try {
  const until = T180Intro.whole({ scanned, ready: worldReady, el: $('t180-world', worldSlot) }).catch(async (e) => { await (e && e.after); throw e; });
  // a hub that comes back plays none: dark, then the hub
  const darkFor = () => { const s = T180Intro.settle(until, { min: 0 }); T180WorldLost.dark($('#stage'), s.done, fxOn() ? 600 : 0); return { done: s.done.then((r) => ({ ...r, drawn: Promise.resolve(null) })) }; };
  const intro = came ? darkFor() : T180Intro.play($('#stage'), { until, still: !fxOn(), skippable: false });
  document.body.dataset.opening = 'true';
  intro.done.then((r) => { delete document.body.dataset.opening; const at = performance.now(); if (window.T180Opening) r.drawn.then((d) => setTimeout(() => window.T180Opening.shown(d, at), 300)); if (r.how === 'cap') console.warn(`the intro ended at its cap (${r.ms} ms) with a load still running: the world comes in when it is ready`); });
} catch (e) { console.error(`the intro did not start: ${e && e.message}`); worldReady.catch(() => null); }
go(came ? came.tab : (location.hash || '#drive').slice(1));
if (came) {
  scanned.catch(() => null).then(() => { if (came.proto) { home.selectProto(came.proto.car); if (came.proto.skin) home.selectProtoSkin(came.proto.skin); } if (came.song) return home.playTunes(came.song.name); }).catch((e) => console.error(`his choice did not come back whole: ${(e && e.message) || e}`));
  if (came.over === 'builder') { builderTrack = came.track; openBuilder(); builderTrack = null; } else if (came.over === 'textures') openTextures();
  worldReady.then(() => T180Intro.whole({ scanned, ready: worldReady, el: $('t180-world', worldSlot) })).then(() => { const s = +((Date.now() - came.lostAt) / 1000).toFixed(1); console.info(`the hub is back, ${s} s after its device was lost`); if (came.over === 'paint') setTimeout(openPaint, 500); return logged({ what: 'hub back', s, how: 'the program began again' }); }).catch((e) => console.error(`the hub did not come back whole: ${(e && e.message) || e}`));
}
// the card is asked after once more before the window is shown (home/card.js): a page without one is shown only if the program does not start itself again. An answer that is slow holds nothing up
(async () => {
  const card = window.T180Card, said = await Promise.race([card.look(), new Promise((r) => setTimeout(r, 500))]);
  if (said === 'leaving' || (card.missing && await card.look() === 'leaving')) return;
  // where a dark window waits for this one, it takes its place, and its size: only one that filled the screen fills it again
  const full = tauri && win ? await invoke('stand_in_place').catch((e) => { console.error(`the window did not take its place: ${(e && e.message) || e}`); return null; }) : null;
  if (typeof revealWindow === 'function') revealWindow(full === false ? { show: () => win.show(), setFocus: () => win.setFocus() } : win);
})().catch((e) => console.error(`the window could not be shown: ${e && e.message}`));
// a picture is REAL when it is not one flat colour: a builder export's preview.png is a flat backdrop (src/export/trackfiles.js previewPng, 24/26/30),
// which CM draws its outline over. Read small (32 x 18) and real when any channel spreads by more than 8 of 255 across it (addendum 9)
function isShown(src) {
  return new Promise((ok) => {
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = 32; c.height = 18;
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, 32, 18);
        const d = g.getImageData(0, 0, 32, 18).data, lo = [255, 255, 255], hi = [0, 0, 0];
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], d[i + k]); hi[k] = Math.max(hi[k], d[i + k]); }
        ok([0, 1, 2].some((k) => hi[k] - lo[k] > 8));
      } catch (e) { ok(false); }
    };
    img.onerror = () => ok(false);
    img.src = src;
  });
}

// the pictures' hooks (headless Chrome, outside the app only): &world=<ms|never|fail> (above), &mode=<m>, &go=1 presses DRIVE once read; &fx=<lights|lines|wipe|sweep|tach> starts one FX,
// &freeze=<ms> holds every animation started from then on at that time, so the picture shows it mid-flight
if (demo) {
  const fx = params.get('fx'), freeze = +params.get('freeze');
  const after = (f) => scanned.then(() => setTimeout(f, 100));
  // headless virtual time does not finish CSS transitions (a button's colour stayed half-way): the pictures draw every state at once
  const still = document.createElement('style'); still.textContent = '*, *::before, *::after { transition: none !important; }'; document.head.append(still);
  if (freeze) { const animate = Element.prototype.animate; Element.prototype.animate = function (...args) { const an = animate.apply(this, args); an.pause(); an.currentTime = freeze; return an; }; }
  if (params.get('mode')) home.setMode(params.get('mode'));
  if (params.get('go')) after(driveMode.drive);
  if (fx === 'lights') after(driveMode.drive);
  if (fx === 'lines') after(() => { lightScale = 0; driveMode.drive(); });
  if (fx === 'wipe') after(() => go('media'));
  if (params.get('press')) after(() => { const t = $(`.tab[data-tab="${params.get('press')}"]`); if (t) t.click(); });
  if (fx === 'sweep') after(() => sweep(cardClips.car));
  if (fx === 'tach') after(() => { scanTach = tach(); });
  if (params.get('open') === 'car') after(() => { $('[data-k="car-choose"]', driveMode.root).open = true; });
  window.__home = home; Object.defineProperty(window, '__world', { get: () => world, configurable: true });   // the page's world now (L329: the race mode replaces it)
}
})();
