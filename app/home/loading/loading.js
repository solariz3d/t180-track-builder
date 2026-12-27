// app/home/loading/loading.js: THE LOADING SCREEN after DRIVE (L329). His 2026-12-12 00:41 (brief t180_home_launcher.md): "when you press drive and launch,
// the effect drags the screen to the side, but then it comes back to the regular hub screen like the effect did nothing, make the effect move into a new
// screen that shows the screenshots or thumbnail and layout of the track that is loading".
//
// DRIVE's wipe (page.js launchOut) now lands INTO this screen, a mode layer over the stage: the track that is loading, its layout's own pictures as AC keeps
// them (ui/preview.png and ui/outline.png, a layout's under ui/<layout>/, home.rs read_layout), each read from his AC at run time through home_image
// (controller.js image(), once per path); the car, its skin and the session, all as the race WENT OUT (the launch's spec), not as the choice is now. It holds
// while the race is out with Content Manager (the Home's launch `starting` or `waiting`) and goes when the launch stops waiting: a result, no result, Stop
// waiting (launch.rs launch_result through home.poll; launch.rs is not changed). Back to the hub leaves it early, the race still waited for.
// A track with no pictures (or ones home_image refuses) gets the designed empty state: a drawn line in the outline's place, and the words.
//
//   const ld = T180HubLoading.createLoadingController({ home, holdUntil?, holdCapMs? })    no DOM: open() -> bool, leave(), state, subscribe(fn) -> off, read (the reads), dispose()
//     state  { on, kind: 'both'|'preview'|'outline'|'none'|null (null while reading or off), car, skin, track, layout (null for a track's own), session,
//              pictures: { status: 'none'|'reading'|'done', preview, outline } (data: images or null), ended: null|'done'|'noresult'|'idle'|'error'|'left' }
//   const v = T180HubLoading.mount(host, { home, out })             draws it in `host` (the stage): v.ctl, v.root; `out(root)` -> Promise, the page's wipe
//                                                                   out when the screen closes (none: hidden at once); v.unmount()
(function () {
'use strict';
const ACTIVE = new Set(['starting', 'waiting']);   // the race is out with Content Manager (controller.js drive(): starting, then waiting)
const MODE_NAMES = { practice: 'Practice', hotlap: 'Hotlap', race: 'Race' };
const NO_PICTURES = Object.freeze({ status: 'none', preview: null, outline: null });
const HOLD_CAP_MS = 30000;   // the way back (L346): the longest the screen waits for the new world before it goes. One built anew took 11 s on a busy PC, and a screen that goes sooner leaves an empty stage; a world that fails ends the wait at once
const OFF = Object.freeze({ on: false, kind: null, car: null, skin: null, track: null, layout: null, session: '', pictures: NO_PICTURES, ended: null });

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const hhmmOf = (hour) => { const t = Math.round(Number(hour) * 60); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
/** The session as it went out, in words: "Race · 7 laps · 5 opponents · 16:35 · Cloudy". */
function sessionWords(spec, weathers = []) {
  if (!spec) return '';
  const out = [MODE_NAMES[spec.session] || spec.session];
  if (spec.session === 'race') { if (spec.laps != null) out.push(plural(spec.laps, 'lap', 'laps')); out.push(plural(spec.aiCount, 'opponent', 'opponents')); }
  if (spec.session === 'practice' && spec.minutes != null) out.push(spec.minutes === 0 ? 'untimed' : `${spec.minutes} min`);
  if (spec.hour != null && Number.isFinite(Number(spec.hour))) out.push(hhmmOf(spec.hour));
  if (spec.weather) { const w = weathers.find((x) => x.id === spec.weather); out.push(w ? w.name : spec.weather); }
  return out.join(' · ');
}
/** The layout's own pictures: the Home's layout `preview` falls back to its outline (controller.js normLayouts), so a preview that IS the outline is none;
 *  a layout with no preview of its own takes the track's. Each is a data: still, or a path for home_image, or null. */
function picturesOf(t, l) {
  if (!l) return { preview: t ? t.preview || t.previewPath : null, outline: null };
  const ownStill = l.preview && l.preview !== l.outline ? l.preview : null, ownPath = l.previewPath && l.previewPath !== l.outlinePath ? l.previewPath : null;
  return { preview: ownStill || ownPath || t.preview || t.previewPath || null, outline: l.outline || l.outlinePath || null };
}
const kindOf = (p) => (p.preview && p.outline ? 'both' : p.preview ? 'preview' : p.outline ? 'outline' : 'none');

function createLoadingController({ home, holdUntil = null, holdCapMs = HOLD_CAP_MS } = {}) {
  if (!home || typeof home.subscribe !== 'function' || typeof home.image !== 'function') throw new Error('LOADING_HOME: createLoadingController needs the Home (controller.js)');
  const weathers = (typeof window !== 'undefined' && window.T180Home && window.T180Home.WEATHERS) || (typeof require === 'function' ? safeWeathers() : []);
  let state = OFF, ticket = 0, read = Promise.resolve();
  const subs = new Set();
  const set = (patch) => { state = Object.freeze({ ...state, ...patch }); subs.forEach((f) => { try { f(state); } catch (e) { console.error(`a loading-screen listener failed: ${e && e.message}`); } }); };
  const close = (ended) => { ticket += 1; set({ ...OFF, ended }); };

  function open() {
    const L = home.state.launch;
    if (!ACTIVE.has(L.status) || !L.spec) return false;
    if (holding) { holding = false; close(null); }   // a new race while the last one's screen waits for its world: this race's screen, fresh
    if (state.on) return true;
    const sp = L.spec, st = home.state;
    const c = st.cars.find((x) => x.id === sp.car) || null, t = st.tracks.find((x) => x.id === sp.track) || null;
    const l = t ? t.layouts.find((x) => (x.id || '') === (sp.layout || '')) || t.layouts[0] || null : null;
    const s = c && sp.skin ? c.skins.find((x) => x.id === sp.skin) : null;
    const want = picturesOf(t, l);
    const mine = ++ticket;
    const fetchOne = (v) => (!v ? Promise.resolve(null) : /^data:image\//i.test(v) ? Promise.resolve(v) : Promise.resolve(home.image(v)).catch(() => null));
    const reading = !!(want.preview || want.outline);
    set({ on: true, ended: null, kind: reading ? null : 'none', car: c ? c.name : sp.car, skin: s ? s.name : sp.skin || null, track: t ? t.name : sp.track,
      layout: l && l.id ? l.name : null, session: sessionWords(sp, weathers), pictures: reading ? { status: 'reading', preview: null, outline: null } : { ...NO_PICTURES, status: 'done' } });
    read = !reading ? Promise.resolve() : Promise.all([fetchOne(want.preview), fetchOne(want.outline)]).then(([preview, outline]) => {
      if (mine !== ticket) return;   // closed, or another race, while it was read: never paint over what is shown now
      const p = { status: 'done', preview: preview || null, outline: outline || null };
      set({ pictures: p, kind: kindOf(p) });
    });
    return true;
  }
  // RACE ENDED -> HUB: the screen goes when the launch is no longer out (done, noresult, idle after Stop waiting, error). THE WAY BACK (L346, E's L345
  // NIT: it went while the new world was still read from disk, 1.0-1.2 s of an empty stage): with holdUntil it stays until the promise holdUntil(ended)
  // gives settles (the page's: the new world's first frame), or holdCapMs, whichever is first. holdUntil is asked a microtask later, so the Home's other
  // listeners (the page's race mode, which starts the new world) have run. Back to the hub, or a new race, meanwhile ends the hold (the ticket)
  let holding = false;
  const off = home.subscribe((st) => {
    if (!state.on || holding || ACTIVE.has(st.launch.status)) return;
    const ended = st.launch.status;
    if (typeof holdUntil !== 'function') { close(ended); return; }
    holding = true; const mine = ticket;
    let cap = null;
    Promise.resolve().then(() => Promise.race([holdUntil(ended), new Promise((ok) => { cap = setTimeout(ok, holdCapMs); })]))
      .catch(() => null)   // a world that failed: the screen goes all the same, and the placeholder is the hub's answer then
      .then(() => { clearTimeout(cap); if (mine !== ticket) return; holding = false; if (state.on) close(ended); });   // a stale hold (Back, a new race) changes nothing
  });
  return {
    get state() { return state; },
    get read() { return read; },
    subscribe(fn) { if (typeof fn !== 'function') throw new Error('LOADING_SUBSCRIBE: needs a function'); subs.add(fn); return () => subs.delete(fn); },
    open,
    leave() { if (state.on) close('left'); },
    dispose() { off(); subs.clear(); ticket += 1; },
  };
}
/** THE RACE MODE (L329 addendum 1, his 00:52: "when the race opens ... its not drawing the cars and lighting in the garage while you actually race in
 *  assetto. then when it closes, it comes back"): whether the world draws. It shows on the Drive tab with no mode over it (L322), and never while the race
 *  is out with Content Manager (the launch `waiting`: handed over, AC loading or running, no result yet), the loading screen up or left early, nor
 *  under the loading screen. It comes back when the launch stops waiting: the race's end through launch_result, or Stop waiting.
 *  `released` (addendum 2), when the page says it, is the race mode's word (createRaceMode, below) in place of `waiting`: the car still draws under the start
 *  lights and the hand-over until the world is released, and never after. */
function worldShows({ tab, mode = null, loadingOn = false, launch = 'idle', released } = {}) {
  const out = released === undefined ? launch === 'waiting' : !!released;
  return tab === 'drive' && !mode && !loadingOn && !out;
}
/** WHEN THE WORLD IS RELEASED (L329 addendum 2, B's L333 BLOCKING: released at `waiting`, about 0.3 s into the 1.95 s start lights, the lights and the
 *  wipe played over an empty stage). With the FX, only once the loading screen covers the stage (`covered(true)`, at the end of DRIVE's wipe); a screen that
 *  never came up keeps the world (paused, worldShows) rather than release it over a bare stage. Without the FX there are no lights and no wipe, so it is
 *  released as the launch starts waiting. It comes back once when the race ends (the launch stops waiting), covered or not. `release()` may answer false
 *  (nothing to release: no world), and then nothing is brought back. */
function createRaceMode({ fx, release, restore }) {
  let out = false, covered = false, released = false;
  const step = () => {
    if (out && !released && (!fx() || covered)) released = release() !== false;
    else if (!out && released) { released = false; restore(); }
  };
  return {
    launch(status) { out = status === 'waiting'; if (!out) covered = false; step(); },   // a race that ended uncovers: the next one waits for its own wipe
    covered(on) { covered = !!on; step(); },
    get released() { return released; },
  };
}
/** WHAT THE HUB KEEPS THROUGH A RACE. A race takes the graphics card for itself; a world that is kept, paused, is there again at once when the race ends, and one that is let go is built anew.
 *  Which of the two goes by what is free on the card as the race goes out, the kept world counted as taken, and is looked at again while the race runs. In doubt the world goes: the race comes first. */
const KEEP = Object.freeze({
  game: 8e9,      // bytes free for the race, or nothing is kept
  spare: 1.5e9,   // and once the race runs: less than this left over, and the world goes after all
  every: 10000,   // ms between two looks while the race runs
  answer: 3000,   // ms: an answer that takes longer is none
});
/** ask() -> Promise of { free } in bytes (src-tauri/src/card.rs); letGo(): the world is to go now. begin() as the race takes the stage, end() as it is over -> whether the world is still there. */
function createKeep({ ask, letGo, bounds = KEEP, after = (f, ms) => setTimeout(f, ms), cancel = (id) => clearTimeout(id) }) {
  for (const [k, f] of Object.entries({ ask, letGo })) if (typeof f !== 'function') throw new Error(`LOADING_KEEP: needs ${k}()`);
  let race = 0, held = false, timer = null;
  const drop = (why) => { held = false; cancel(timer); timer = null; letGo(why); };
  const free = () => new Promise((ok, no) => { const id = after(() => no(new Error('no answer')), bounds.answer); Promise.resolve().then(ask).then((r) => { cancel(id); if (r && Number.isFinite(r.free)) ok(r.free); else no(new Error('no figure')); }, (e) => { cancel(id); no(e); }); });
  const look = async (least, mine) => {
    let left; try { left = await free(); } catch (e) { if (held && mine === race) drop(`the card's memory is not known: ${(e && e.message) || e}`); return; }
    if (!held || mine !== race) return;   // over, or another race, meanwhile
    if (left < least) { drop(`${Math.round(left / 1e6)} MB free on the card`); return; }
    timer = after(() => look(bounds.spare, mine), bounds.every); };
  return {
    begin() { held = true; race += 1; return look(bounds.game, race); },
    end() { const was = held; held = false; race += 1; cancel(timer); timer = null; return was; },
    lost() { if (held) drop('the graphics device was lost'); },
    get held() { return held; },
  };
}
function safeWeathers() { try { return require('../controller.js').WEATHERS || []; } catch (e) { return []; } }

// ---- the DOM: one section over the stage; the page wipes it in (launchOut) and out (`out`) ----
const LINE = 'M14 70 C14 30 40 14 80 14 L196 14 C226 14 240 34 226 52 L196 88 C186 100 196 112 212 112 L226 112 C240 112 246 124 238 134 C230 144 214 146 196 146 L60 146 C30 146 14 120 14 96 Z';
function mount(host, { home, out = null, holdUntil = null } = {}) {
  if (!host || !host.ownerDocument) throw new Error('LOADING_MOUNT: mount needs the stage element');
  if (out != null && typeof out !== 'function') throw new Error('LOADING_OUT: out is (root) -> Promise, the wipe out');
  const doc = host.ownerDocument;
  const ctl = createLoadingController({ home, holdUntil });
  const root = doc.createElement('section');
  root.className = 'ld'; root.hidden = true; root.setAttribute('aria-label', 'the race that is loading'); root.setAttribute('aria-live', 'polite');
  root.innerHTML = `<img class="ld-shot" data-k="shot" alt="" hidden><div class="ld-veil"></div>
<div class="ld-info"><span class="lab" data-k="lab">Loading</span><span class="disp ld-track" data-k="track"></span><span class="ld-layout dim" data-k="layout"></span>
  <div class="checker"></div>
  <dl class="ld-facts"><dt class="lab">Car</dt><dd data-k="car"></dd><dt class="lab">Session</dt><dd data-k="session"></dd></dl>
  <div class="ld-run" aria-hidden="true"><i></i></div>
  <p class="dim" data-k="say">Content Manager is starting Assetto Corsa. The hub comes back here when the session ends.</p>
  <div class="row"><button type="button" data-k="back" title="the hub, while this race is still waited for">Back to the hub</button></div></div>
<figure class="ld-map card" data-k="map" hidden><span class="lab">Layout</span><div class="ld-outline" data-k="outline" role="img" aria-label="the layout's outline"></div></figure>
<figure class="ld-map ld-empty card" data-k="empty" hidden><span class="lab">No pictures</span>
  <svg viewBox="0 0 252 160" aria-hidden="true"><path d="${LINE}"/></svg>
  <p class="dim">This track keeps no preview.png or outline.png in its ui folder, so there is nothing to show while it loads.</p></figure>`;
  host.append(root);
  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  $('back').onclick = () => ctl.leave();
  let shown = false;
  async function paint(s) {
    if (!s.on) {
      if (!shown) return;
      shown = false;
      if (out) { try { await out(root); } catch (e) { console.error(`the loading screen's wipe out failed: ${e && e.message}`); } }
      if (!ctl.state.on) root.hidden = true;
      return;
    }
    shown = true; root.hidden = false;
    root.dataset.kind = s.kind || 'reading';
    $('lab').textContent = s.pictures.status === 'reading' ? 'Loading · reading the pictures' : 'Loading';
    $('track').textContent = s.track || ''; $('layout').textContent = s.layout || ''; $('layout').hidden = !s.layout;
    $('car').textContent = [s.car, s.skin].filter(Boolean).join(' · '); $('session').textContent = s.session;
    const shot = $('shot'), p = s.pictures;
    if (p.preview) { if (shot.getAttribute('src') !== p.preview) shot.src = p.preview; shot.hidden = false; } else { shot.removeAttribute('src'); shot.hidden = true; }
    const ol = $('outline');
    if (p.outline) { const u = `url(${JSON.stringify(p.outline)})`; ol.style.maskImage = u; ol.style.webkitMaskImage = u; } else { ol.style.maskImage = ''; ol.style.webkitMaskImage = ''; }
    $('map').hidden = !p.outline;
    $('empty').hidden = s.kind !== 'none';
  }
  const off = ctl.subscribe(paint);
  return { ctl, root, unmount() { off(); ctl.dispose(); root.remove(); } };
}

const api = { createLoadingController, mount, sessionWords, picturesOf, worldShows, createRaceMode, createKeep, KEEP, ACTIVE };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubLoading = api;
})();
