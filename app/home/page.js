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
// start lights about 2 s, every other FX 600 ms or less). A tab change: a 200 ms wipe with a streaked edge. A car or track chosen: a light sweep across its
// picture (450 ms). A scan: the tach needle (560 ms a sweep). All off when the system asks for reduced motion, or with Settings' switch. Their colours are the
// look's tokens (home.css), but the start lights' red and green, which are meanings.
(function () {
'use strict';
const H = window.T180Home;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const EASE = 'cubic-bezier(.1, .9, .2, 1)';

const params = new URL(location.href).searchParams;
const tauri = window.__TAURI__ && window.__TAURI__.core;
const demo = !tauri && params.get('demo') && window.T180HomeDemo ? window.T180HomeDemo(params.get('demo')) : null;
const invoke = tauri ? (cmd, args) => tauri.invoke(cmd, args) : demo ? demo.invoke : () => Promise.reject(new Error('not running inside the app: no native side'));
let store = null; try { store = window.localStorage; } catch (e) { store = null; }
const home = H.createHomeController({ invoke, store });

// ---- the window: the one close handler, its title bar, and shown once painted ----
const win = window.__TAURI__ && window.__TAURI__.window && window.__TAURI__.window.getCurrentWindow ? window.__TAURI__.window.getCurrentWindow() : null;
try { if (typeof installCloseHandler === 'function') { const r = installCloseHandler(win, () => null); if (r && r.catch) r.catch((e) => console.error(`close handler not registered: ${e && e.message}`)); } }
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

// ---- THE TABS: seven; Drive and Build live, the rest a plain "next" panel ----
// Build is not a page: its tab opens the builder at once (addendum 10, his 06:41: "it should auto open the moment you click builder"). Paint and Textures keep
// their "next" panel until they exist; when they do, their tabs open them the same way
const ORDER = ['drive', 'media', 'content', 'settings', 'paint', 'textures'];
const OPENS = { build: () => openBuilder() };
let tab = null;
function go(next) {
  if (!ORDER.includes(next)) next = 'drive';
  const from = tab ? $(`.page[data-tab="${tab}"]`) : null, to = $(`.page[data-tab="${next}"]`);
  const dir = tab === null ? 0 : Math.sign(ORDER.indexOf(next) - ORDER.indexOf(tab)) || 1;
  tab = next;
  document.body.dataset.tab = next;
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

// ---- THE CAR SLOT (#car-stage, addendum 1; the card's picture frame since addendum 5): the still today, a 3D showroom in L316. No context menu on it ----
const stage = $('#car-stage');
stage.addEventListener('contextmenu', (e) => e.preventDefault());
// A picture the window can draw is a data: image (its policy: img-src 'self' data:). home_scan names pictures by file path; A's home_image hands one over
// as a data: image (the controller reads each path once). The box shows the picture of the CURRENT choice only: an answer for an earlier one is dropped
function picture(box, none, v, words) {
  const want = v.still || null, path = want ? null : v.stillPath;
  box.dataset.want = want || path || '';
  const show = (src, say) => {
    $$('img', box).forEach((i) => { if (i.getAttribute('src') !== src) i.remove(); });
    none.hidden = !!src; none.textContent = src ? '' : say; none.title = '';
    if (src && !$('img', box)) { const img = el('img'); img.alt = ''; img.src = src; box.prepend(img); }
  };
  if (want || !path) { show(want, `No picture for this ${words.toLowerCase()}`); return; }
  if (!$('img', box)) { none.hidden = false; none.textContent = ''; }
  home.image(path).then((src) => {
    if (box.dataset.want !== path) return;   // the choice moved on while it was read
    show(src, `No picture for this ${words.toLowerCase()}`);
    if (!src) none.title = home.imageError(path) || '';
  });
}

// ---- drawing the state ----
function fill(sel, items, current) {
  const key = JSON.stringify(items.map((i) => [i.value, i.text]));
  if (sel.dataset.key !== key) { sel.textContent = ''; for (const i of items) sel.append(new Option(i.text, i.value)); sel.dataset.key = key; }
  sel.value = current == null ? '' : current;
  sel.disabled = items.length < 2;
}
const NOLAYOUT = '';   // a track with one layout: the select's value for id null
// CHANGE CAR and CHANGE TRACK: the builder's drop-down (<details class="more">) holding a list the page draws, as File ▸ Open… is (a native select's pop-up
// showed what was behind it in this frameless window, app/index.html). A row picks; the arrows move between rows; Esc or a press outside closes it
function rows(list, items, current, pick) {
  const key = JSON.stringify([items.map((i) => [i.value, i.text]), current]);
  if (list.dataset.key === key) return;
  list.dataset.key = key;
  list.replaceChildren(...(items.length ? items.map((it) => {
    const r = el('div', 'menu-row', it.text); r.setAttribute('role', 'option'); r.tabIndex = 0; r.dataset.value = it.value;
    r.setAttribute('aria-selected', String(it.value === current));
    r.onclick = () => { list.closest('details').open = false; pick(it.value); };
    return r;
  }) : [el('div', 'menu-row-none', 'nothing installed')]));
}
const choosers = [$('#car-choose'), $('#track-choose')];
for (const d of choosers) {
  d.addEventListener('toggle', () => { if (!d.open) return; for (const o of choosers) if (o !== d) o.open = false; const r = $('.menu-row[aria-selected="true"]', d) || $('.menu-row', d); if (r) r.focus(); });
  $('.menu-rows', d).addEventListener('keydown', (e) => {
    const list = $$('.menu-row', d), i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus(); }
    else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); list[i].click(); }
  });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const d of choosers) if (d.open) { d.open = false; $('summary', d).focus(); } }, true);
document.addEventListener('pointerdown', (e) => { for (const d of choosers) if (d.open && !d.contains(e.target)) d.open = false; }, true);
function paintChoice(st) {
  const car = home.car(), track = home.track(), layout = home.layout();
  rows($('#car-rows'), st.cars.map((c) => ({ value: c.id, text: c.name })), car && car.id, (id) => { home.selectCar(id); sweep(stage); });
  fill($('#skin'), car ? car.skins.map((s) => ({ value: s.id, text: s.name })) : [], st.choice.skin);
  rows($('#track-rows'), st.tracks.map((t) => ({ value: t.id, text: t.name })), track && track.id, (id) => { home.selectTrack(id); sweep($('#track-view')); });
  fill($('#layout'), track ? track.layouts.map((l) => ({ value: l.id == null ? NOLAYOUT : l.id, text: l.name })) : [], layout ? (layout.id == null ? NOLAYOUT : layout.id) : null);
  $('#car-name').textContent = car ? car.name : 'No car';
  $('#car-meta').textContent = car ? [car.brand, `${car.skins.length} skin${car.skins.length === 1 ? '' : 's'}`, `${st.cars.length} T-180 car${st.cars.length === 1 ? '' : 's'} installed`].filter(Boolean).join(' · ') : '';
  $('#track-name').textContent = track ? track.name : 'No track';
  $('#track-meta').textContent = track ? [`${track.layouts.length} layout${track.layouts.length === 1 ? '' : 's'}`, layout && layout.length ? layout.length : null, layout && layout.pitboxes ? `${layout.pitboxes} pit boxes` : null].filter(Boolean).join(' · ') : '';
  picture(stage, $('#car-still-none'), home.carView(), 'Skin');
  picture($('#track-view'), $('#track-still-none'), home.trackView(), 'Layout');
}
function paintRace(st) {
  const r = st.race;
  $$('.mode').forEach((m) => m.setAttribute('aria-pressed', String(m.dataset.mode === r.mode)));
  $$('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== r.mode; });
  const [h, m] = r.time.split(':').map(Number);
  $('#time').value = String(h * 60 + m); $('#time-v').textContent = r.time;
  fill($('#weather'), H.WEATHERS.map((w) => ({ value: w.id, text: w.name })), r.weather);
  $('#weather').disabled = false;
  if (document.activeElement !== $('#ai-level')) $('#ai-level').value = String(r.aiLevel);
  $('#ai-level-v').textContent = `${r.aiLevel}%`;
  // the grid, as B writes it: the AI first, you last
  const g = home.grid(), list = $('#grid');
  $('#grid-head').textContent = g.length ? `The grid, ${g.length} cars` : 'The grid';
  list.replaceChildren(...g.map((row) => {
    const li = el('li', row.you ? 'you' : null), n = el('span', 'n');
    n.append(el('b', null, row.you ? 'You' : row.name), `  ${row.car}${row.skin ? `, ${row.skin}` : ''}`);
    li.append(el('span', 'p', `P${row.pos}`), n, el('span', 'lv', row.level == null ? '' : `${row.level}%`));
    return li;
  }));
  if (document.activeElement !== $('#minutes')) $('#minutes').value = String(r.minutes);
  if (document.activeElement !== $('#laps')) $('#laps').value = String(r.laps);
  if (document.activeElement !== $('#ai')) $('#ai').value = String(r.ai);
  $('#ai').max = String(home.aiMax());
  const l = home.layout();
  $('#ai-max').textContent = `up to ${home.aiMax()}`;
  $('#ai-max').title = l && l.pitboxes ? `the layout has ${l.pitboxes} pit boxes, one of them yours` : 'the layout does not say its pit boxes';
}
function paintCounts(st) {
  const ok = st.scan.status === 'done' && st.scan.acRoot, m = st.media;
  $('#media-next').textContent = m.status === 'done' ? `Found now: ${m.replays} replays and ${m.screenshots} screenshots.` : '';
  $('#content-next').textContent = ok ? `Found now: ${st.cars.length} T-180 cars and ${st.tracks.length} T-180 tracks.` : '';
}
function paintScan(st) {
  const s = st.scan.status;
  $('#scan-words').textContent = s === 'scanning' ? 'Reading Assetto Corsa…' : s === 'done' && st.scan.acRoot ? `${st.cars.length} T-180 cars · ${st.tracks.length} tracks` : s === 'done' ? 'Assetto Corsa not found' : s === 'error' ? 'The scan did not answer' : '';
  $('#scan-words').title = st.scan.acRoot ? `Assetto Corsa at ${st.scan.acRoot}` : '';
  $('#rescan').disabled = s === 'scanning';
  if (s === 'scanning' && !scanTach) scanTach = tach();
  if (s !== 'scanning' && scanTach) { scanTach.cancel(); scanTach = null; }
}

// the states that stop DRIVE, drawn over the stage
const STATES = {
  ac_not_found: () => ({ lab: 'Assetto Corsa', title: 'Assetto Corsa was not found', why: 'The hub looks for it through Steam, the same way the Track Builder does, and found no install.',
    text: 'If it is installed somewhere Steam does not say, open the Track Builder and give it the folder once (Install to Assetto Corsa asks for it); the hub reads the same setting. Then Rescan.', code: '' }),
  no_cars: (st) => ({ lab: 'Content', title: 'No T-180 cars installed', why: 'Assetto Corsa is here, but no car in it has t180 in its id.', text: 'Install the T-180 cars, then Rescan.', code: st.scan.acRoot }),
  no_tracks: (st) => ({ lab: 'Content', title: 'No T-180 tracks installed', why: 'Assetto Corsa is here, but no track in it is a T-180 track.', text: 'Export a track from the Track Builder, or install a T-180 track, then Rescan.', code: st.scan.acRoot }),
  scan_failed: (st) => ({ lab: 'The hub', title: st.scan.error && st.scan.error.kind === 'no_native' ? 'The hub cannot read your install yet' : 'The scan failed',
    why: st.scan.error && st.scan.error.kind === 'no_native' ? 'This build of the hub does not have its reading side.' : 'Reading your Assetto Corsa folder failed.', text: 'Rescan to try again.', code: st.scan.error ? st.scan.error.message : '' }),
};
function paintState(st) {
  const why = home.blocked(), s = STATES[why], box = $('#drive-state');
  box.hidden = !s;
  if (!s) return;
  const d = s(st);
  $('#ds-lab').textContent = d.lab; $('#ds-title').textContent = d.title; $('#ds-why').textContent = d.why; $('#ds-text').textContent = d.text;
  $('#ds-code').textContent = d.code || ''; $('#ds-code').hidden = !d.code;
}

// the last result: never a race shown as still running (L314, L315 B: the call's return says nothing of the end; CM may keep its results window or close)
const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const ERR = {   // B's kinds (src-tauri/src/launch.rs Kind), each in words
  cm_not_found: { title: 'Content Manager was not found', text: 'The hub starts every race through Content Manager. Install it (or keep it on the Desktop or in Downloads, where the hub looks), then press DRIVE again.' },
  ac_not_found: { title: 'Assetto Corsa was not found', text: 'Rescan, or give the Track Builder your Assetto Corsa folder.' },
  ac_running: { title: 'Assetto Corsa is already running', text: 'Close the session that is open, then press DRIVE again.' },
  not_installed: { title: 'That car or track is not installed', text: 'Rescan: the list may be older than your install.' },
  bad_spec: { title: 'The race could not be set up', text: 'Its settings were refused.' },
  no_documents: { title: 'Your Documents folder was not found', text: 'Assetto Corsa keeps its settings and results there.' },
  write_failed: { title: 'The race file could not be written', text: 'The hub writes it in its own data folder.' },
  start_failed: { title: 'Content Manager did not start', text: 'It was found but would not run.' },
  no_native: { title: 'This build cannot start a race yet', text: 'The hub\'s race side is not in this build.' },
};
// THE STATS STRIP (the r2 mock's, under the conditions): what the hub knows of your driving, which today is the last result it read; each a cell
function paintResult(st) {
  const strip = $('#result'), L = st.launch; strip.textContent = '';
  const r = el('div', 'cell say'); strip.append(r);
  r.append(el('span', 'lab', 'Last result'));
  const line = (cls, text) => { r.append(el('div', cls, text)); };
  if (L.status === 'starting') { line('live', 'Handing the race to Content Manager…'); }
  else if (L.status === 'waiting') {
    line('dim', `Handed to Content Manager at ${hhmm(L.handedAt)}`);
    line('live', 'Waiting for the result');
    r.append(el('div', 'dim', 'Assetto Corsa writes it when the session ends. Content Manager may then keep its own results window open; close it there.'));
    const row = el('div', 'row'), b = el('button', null, 'Stop waiting'); b.onclick = () => home.stopWaiting(); row.append(b); r.append(row);
  } else if (L.status === 'error') {
    const e = ERR[L.error.kind] || { title: 'The race did not start', text: L.error.kind };
    line('bad', e.title); r.append(el('div', 'dim', e.text));
    if (L.error.message) r.append(el('div', 'dim', L.error.message));
  } else if (L.status === 'noresult') {
    line('bad', 'No result came back');
    r.append(el('div', 'dim', 'The session ended without writing one (closed before a lap, or cancelled), or the hub lost track of it.'));
  }
  if (st.last && L.status !== 'starting') {
    const s = st.last.summary, sess = s.sessions[0], car = s.car && (st.cars.find((c) => c.id === s.car) || {}).name;
    r.append(el('div', 'dim', L.status !== 'idle' && L.status !== 'done' ? 'Before that' : `Read at ${hhmm(st.last.at)}`));
    const cell = (k, v, cls) => { const c = el('div', 'cell'); c.append(el('span', 'lab', k), el('span', cls, v)); strip.append(c); };
    cell('Best lap', s.best || 'No timed lap', 'disp v');
    for (const [k, v] of [['Car', car || s.car], ['Track', home.trackLabel(s.track)], ['Session', sess ? `${sess.kind}${sess.name ? `, ${sess.name}` : ''}` : null], ['Laps', sess ? String(sess.laps) : null]]) if (v) cell(k, v, 't');
  } else if (L.status === 'idle' || L.status === 'done') {
    r.append(el('div', 'dim', 'No race from the hub yet. Press DRIVE and the result shows here when the session ends.'));
  }
}
let driving = false;
function paintDrive() {
  const why = home.blocked(), b = $('#drive');
  b.disabled = !!why || driving;
  $('#drive-hint').textContent = why === 'busy' ? 'A race is out with Content Manager' : why === 'scanning' ? 'Reading your install…' : why ? 'Nothing to drive yet' : 'Content Manager starts Assetto Corsa with this race';
}
function paint(st) {
  paintChoice(st); paintRace(st); paintCounts(st); paintScan(st); paintState(st); paintResult(st); paintDrive();
  $('#fx').checked = st.fx;
}

// ---- input ----
$('#skin').onchange = (e) => { home.selectSkin(e.target.value); sweep(stage); };
$('#layout').onchange = (e) => { home.selectLayout(e.target.value === NOLAYOUT ? null : e.target.value); sweep($('#track-view')); };
$$('.mode').forEach((m) => { m.onclick = () => home.setMode(m.dataset.mode); });
const fmt = (v) => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;
$('#time').oninput = (e) => { $('#time-v').textContent = fmt(+e.target.value); };
$('#time').onchange = (e) => home.setTime(fmt(+e.target.value));
$('#minutes').onchange = (e) => home.setMinutes(e.target.value);
$('#laps').onchange = (e) => home.setLaps(e.target.value);
$('#ai').onchange = (e) => home.setAi(e.target.value);
$('#ai-level').oninput = (e) => { $('#ai-level-v').textContent = `${e.target.value}%`; };
$('#ai-level').onchange = (e) => home.setAiLevel(e.target.value);
$('#weather').onchange = (e) => home.setWeather(e.target.value);
$('#fx').onchange = (e) => home.setFx(e.target.checked);
$('#rm-state').textContent = reduce.matches ? 'asks for reduced motion: the FX are off whatever this switch says' : 'does not ask for reduced motion';
$('#rescan').onclick = () => home.scan();
$('#ds-rescan').onclick = () => home.scan();
function openBuilder() {
  try { H.toBuilder(location); } catch (e) { const w = $('#scan-words'); w.textContent = `The Track Builder did not open: ${e && e.message ? e.message : e}`; w.title = w.textContent; }
}
$('#ds-build').onclick = openBuilder;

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
  const out = page.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${-w}px)` }], { duration: 420, delay: 120, easing: 'cubic-bezier(.6, 0, .9, .3)', fill: 'forwards' });
  // a window that is hidden or covered may hold its animations: never wait on one longer than it should take
  await Promise.race([out.finished.catch(() => null), new Promise((r) => setTimeout(r, 700))]);
  L.classList.remove('on'); lines.classList.remove('on');
  page.getAnimations().forEach((a) => a.cancel());   // back at once, showing the race as handed over and waiting
}
let pollTimer = null;
function watchResult() {
  clearInterval(pollTimer); pollTimer = null;
  if (home.state.launch.status !== 'waiting') return;
  pollTimer = setInterval(async () => { const s = await home.poll(); if (s.status !== 'waiting') { clearInterval(pollTimer); pollTimer = null; } }, demo ? 1500 : 3000);
}
async function drive() {
  if (driving || home.blocked()) return;
  driving = true; paintDrive();
  try {
    if (!fxOn()) { await home.drive(); return; }
    const handed = home.drive();
    await lights();
    const s = await handed;
    watchResult();   // the result is watched from the hand-over, whatever the FX do
    if (s.status === 'waiting') await launchOut();
    else $('#lights').classList.remove('on');
  } finally { driving = false; paint(home.state); watchResult(); }
}
$('#drive').onclick = drive;
document.addEventListener('keydown', (e) => { if (e.ctrlKey && (e.key === 'g' || e.key === 'G') && tab === 'drive') { e.preventDefault(); drive(); } });

// ---- start ----
home.subscribe((st) => paint(st));
paint(home.state);
go((location.hash || '#drive').slice(1));
try { if (typeof revealWindow === 'function') revealWindow(win); } catch (e) { console.error(`the window could not be shown: ${e && e.message}`); }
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
// the first scan, then (only when the track was picked by default) the first track with a real picture
const scanned = home.scan().then(() => { watchResult(); return home.preferShownTrack(isShown); });

// the pictures' hooks (headless Chrome, outside the app only): &mode=<m>, &go=1 presses DRIVE once read; &fx=<lights|lines|wipe|sweep|tach> starts one FX,
// &freeze=<ms> holds every animation started from then on at that time, so the picture shows it mid-flight
if (demo) {
  const fx = params.get('fx'), freeze = +params.get('freeze');
  const after = (f) => scanned.then(() => setTimeout(f, 100));
  // headless virtual time does not finish CSS transitions (a button's colour stayed half-way): the pictures draw every state at once
  const still = document.createElement('style'); still.textContent = '*, *::before, *::after { transition: none !important; }'; document.head.append(still);
  if (freeze) { const animate = Element.prototype.animate; Element.prototype.animate = function (...args) { const an = animate.apply(this, args); an.pause(); an.currentTime = freeze; return an; }; }
  if (params.get('mode')) home.setMode(params.get('mode'));
  if (params.get('go')) after(drive);
  if (fx === 'lights') after(drive);
  if (fx === 'lines') after(() => { lightScale = 0; drive(); });
  if (fx === 'wipe') after(() => go('media'));
  if (params.get('press')) after(() => { const t = $(`.tab[data-tab="${params.get('press')}"]`); if (t) t.click(); });
  if (fx === 'sweep') after(() => sweep(stage));
  if (fx === 'tach') after(() => { scanTach = tach(); });
  if (params.get('open') === 'car') after(() => { $('#car-choose').open = true; });
  window.__home = home;
}
})();
