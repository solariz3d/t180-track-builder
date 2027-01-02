// app/home/drive/layer.js: THE DRIVE MODE LAYER's DOM (L318 C, D707), drawing app/home/drive/session.js over the hub's Home (app/home/controller.js).
//
// TWO LAYERS (his 07:13 and 07:20, brief t180_home_launcher.md): the WORLD, edge to edge with the chosen car at its centre, and the MODE over it. This file
// builds the mode and, until A's world lands (research/world_proto_2026-12-09/, not this pane's), a PLACEHOLDER world in its own slot, #drive-world.
// THE BACKGROUND IS THE WINDOW (his 11:09: "a middle window where there shouldnt be one bc the background is the window for the car to sit"): the
// placeholder is full-bleed and draws NOTHING at the centre, no still, no frame, no glow; the look's sky and ground edge to edge, or the backdrop picture
// it is given (A's raster picture for the look) covering the whole page. The world slot is sized by the layout, never by its content (contain: strict),
// so the world can replace the placeholder without moving the mode; mount({ world }) takes a world element the hub already has and draws no placeholder.
// The mode keeps the centre clear for the car, with few panels (his 11:09, "way too much clutter"): the car and track with the stats line at the top left,
// the session's tabs and fields at the top right, the conditions along the bottom, presets and DRIVE in the bottom-right corner, and the last result on
// the left only when there is one (or, on the hub's first run, a short welcome in that place, L320). The less-used controls fold away behind one button each (the grid, the car and the rules, the wind). Its root takes
// no pointer events, only its panels do, so a press on the centre reaches the world. A later mode (the Livery editor) replaces this root whole and the
// world stays (unmount()). Every control is the builder's (app/lib/chrome.css, DESIGN.md §5) and the layout is drive.css's, on the builder's tokens.
//
//   const mode = T180DriveLayer.mount(host, { home, invoke, store, cmQuickDrive, fx, active, world, backdrop })
//     host          the Drive page's element; the world slot and the mode are put in it
//     fx            optional { on() -> bool, lights() -> Promise, launchOut() -> Promise, lightsOff(), sweep(el) }: the hub's racing FX (page.js);
//                   lightsOff takes the start lights down when the hand-over left no race waiting (an error), as page.js did before the mount
//     active        () -> bool, whether Drive is the page shown (Ctrl+G presses DRIVE only then); by default body[data-tab="drive"]
//     backdrop      optional (look) -> picture URL or null: the placeholder's full-bleed picture for the look worn (<html data-theme>, 'sigil' when none),
//                   asked again when the look changes; the pictures are the world's (A's), so this folder ships none
//   mode.session    the session (session.js); mode.drive() presses DRIVE, drive(over) with a car or a track of its own in the place of the chosen one; mode.unmount() takes the mode out and stops its timers
// THE ROUND-2 STATES (L320; brief t180_home_launcher.md, "draw the missing states (CM or AC not found, first run)"): Content Manager not found is drawn
// as a state BEFORE DRIVE (home_scan's cm_found), with a field for the path to Content Manager.exe (launch.rs set_cm_path, remembered); the first run
// (home.state.firstRun: nothing saved yet) is a welcome in the result's place, off the centre, until "Got it".
(function () {
'use strict';
const H = () => window.T180Home, D = () => window.T180Drive;
const POLL_MS = 3000;

const STATES = {   // the states that stop DRIVE, drawn over the mode (moved from page.js, L315)
  ac_not_found: () => ({ lab: 'Assetto Corsa', title: 'Assetto Corsa was not found', why: 'The hub looks for it through Steam, the same way the Track Builder does, and found no install.',
    text: 'If it is installed somewhere Steam does not say, open the Track Builder and give it the folder once (Install to Assetto Corsa asks for it); the hub reads the same setting. Then Rescan.', code: '' }),
  cm_not_found: () => ({ lab: 'Content Manager', title: 'Content Manager was not found', cm: true,
    why: 'The hub starts every race through Content Manager, and found none: not one it remembers, not the one Windows opens acmanager: links with, and no Content Manager.exe in your Assetto Corsa folder, on the Desktop or in Downloads.',
    text: 'Install Content Manager and Rescan, or give the hub the full path to your Content Manager.exe once; it is remembered.', code: '' }),
  no_cars: (st) => ({ lab: 'Content', title: 'No T-180 cars installed', why: 'Assetto Corsa is here, but no car in it has t180 in its id.', text: 'Install the T-180 cars, then Rescan.', code: st.scan.acRoot }),
  no_tracks: (st) => ({ lab: 'Content', title: 'No T-180 tracks installed', why: 'Assetto Corsa is here, but no track in it is a T-180 track.', text: 'Export a track from the Track Builder, or install a T-180 track, then Rescan.', code: st.scan.acRoot }),
  scan_failed: (st) => ({ lab: 'The hub', title: st.scan.error && st.scan.error.kind === 'no_native' ? 'The hub cannot read your install yet' : 'The scan failed',
    why: st.scan.error && st.scan.error.kind === 'no_native' ? 'This build of the hub does not have its reading side.' : 'Reading your Assetto Corsa folder failed.', text: 'Rescan to try again.', code: st.scan.error ? st.scan.error.message : '' }),
};
const ERR = {   // launch.rs's kinds, each in words (moved from page.js, L315)
  cm_not_found: { title: 'Content Manager was not found', text: 'The hub starts every race through Content Manager. Install it (or keep it on the Desktop or in Downloads, where the hub looks), then press DRIVE again.' },
  ac_not_found: { title: 'Assetto Corsa was not found', text: 'Rescan, or give the Track Builder your Assetto Corsa folder.' },
  ac_running: { title: 'Assetto Corsa is already running', text: 'Close the session that is open, then press DRIVE again.' },
  not_installed: { title: 'That car or track is not installed', text: 'Rescan: the list may be older than your install.' },
  no_line: { title: 'No race with opponents here', text: 'Every other session goes on this track.' },
  no_driver: { title: 'No race', text: 'Every other session goes with this car.' },
  bad_spec: { title: 'The race could not be set up', text: 'Its settings were refused.' },
  no_documents: { title: 'Your Documents folder was not found', text: 'Assetto Corsa keeps its settings and results there.' },
  write_failed: { title: 'The race file could not be written', text: 'The hub writes it in its own data folder.' },
  start_failed: { title: 'Content Manager did not start', text: 'It was found but would not run.' },
  no_native: { title: 'This build cannot start a race yet', text: 'The hub\'s race side is not in this build.' },
};

// the mode's markup: the builder's controls only (buttons, fields, selects, the drop-down menu, the field rows), laid out by drive.css
const MARKUP = `
<section class="dm-panel dm-result" data-k="result" aria-label="the last result" aria-live="polite" hidden></section>
<section class="dm-panel dm-first" data-k="first" aria-label="first run" hidden>
  <span class="lab">First run</span><span class="disp big">Welcome to the T-180 Hub</span>
  <p data-k="first-found"></p>
  <p>Pick a car, a track and a session in the bar along the bottom, then press DRIVE (Ctrl+G). Content Manager starts Assetto Corsa with that race, and the result comes back here.</p>
  <div class="row"><button data-k="first-ok">Got it</button></div>
</section>
<section class="dm-panel dm-dock" aria-label="the race">
<section class="dm-pick" aria-label="car and track">
  <div class="dm-obj dm-car">
    <div class="dm-engine" data-k="engine" role="group" aria-label="the engine" hidden></div>
    <div class="dm-two">
      <details class="more chooser" data-k="car-choose" data-list="car-rows"><summary title="pick another car, or its skin"><span class="disp dm-name" data-k="car-name">No car</span> ▴</summary><div class="more-menu"><div class="picker"><span>Skin</span><span class="pick" data-k="skin"><span class="pick-one"></span><details class="more" hidden><summary aria-label="skin"></summary><div class="more-menu"><div class="menu-rows" role="listbox" aria-label="skin"></div></div></details></span></div><div class="menu-rows" role="listbox" aria-label="cars" data-k="car-rows"></div></div></details>
      <span class="dm-meta" data-k="car-meta"></span>
    </div>
  </div>
  <div class="dm-obj dm-track">
    <div class="dm-shot" data-k="track-shot" hidden></div>
    <div class="dm-two">
      <details class="more chooser" data-k="track-choose" data-list="track-rows"><summary title="pick another T-180 track, or its layout"><span class="disp dm-name" data-k="track-name">No track</span> ▴</summary><div class="more-menu"><div class="picker"><span>Layout</span><span class="pick" data-k="layout"><span class="pick-one"></span><details class="more" hidden><summary aria-label="layout"></summary><div class="more-menu"><div class="menu-rows" role="listbox" aria-label="layout"></div></div></details></span></div>
  <div class="dm-line" aria-label="your driving" aria-live="polite">
    <span class="dm-stat" title="your best lap in this car on this track"><span class="lab">Best</span><span class="disp v" data-k="st-best">–</span></span>
    <span class="dm-stat" data-k="st-track-w" title="the best lap on this track, any car"><span class="lab">Track best</span><span class="disp v" data-k="st-track">–</span></span>
    <span class="dm-stat" title="how far you have driven this car"><span class="lab">In car</span><span class="disp v" data-k="st-car">–</span></span>
    <span class="dm-stat" title="how far you have driven this track"><span class="lab">On track</span><span class="disp v" data-k="st-trk">–</span></span>
  </div>
  <p class="dm-meta" data-k="st-why"></p>
      <div class="menu-rows" role="listbox" aria-label="tracks" data-k="track-rows"></div></div></details>
      <span class="dm-meta" data-k="track-meta"></span>
    </div>
  </div>
</section>
<section class="dm-session" aria-label="the session">
  <div class="modes" role="group" aria-label="session">
    <button class="mode" data-mode="practice">Practice</button><button class="mode" data-mode="hotlap">Hotlap</button><button class="mode" data-mode="race">Race</button>
  </div>
  <details class="more" data-k="session-fold" data-list="none"><summary title="the length, the ghost, the laps and the opponents, the car and the rules">Options ▴</summary><div class="more-menu"><div class="pickers">
    <div class="picker" data-for="practice"><span>Length</span><div class="num"><label class="ck"><input type="checkbox" data-k="untimed"> no length</label><input type="number" data-k="minutes" min="1" max="240" aria-label="minutes"><span class="dim">min</span></div></div>
    <div class="picker" data-for="hotlap"><span>Ghost car</span><div class="num"><label class="ck"><input type="checkbox" data-k="ghost"> race it</label><label class="ck"><input type="checkbox" data-k="ghostNoRecord"> do not record</label></div></div>
    <div class="picker" data-for="hotlap"><span>Ghost lead</span><div class="num"><input type="number" data-k="ghostAdvantage" min="0" max="5" step="0.1" aria-label="ghost car advantage"><span class="dim">s</span></div></div>
    <div class="picker" data-for="race"><span>Laps</span><div class="num"><input type="number" data-k="laps" min="1" max="99" aria-label="laps"></div></div>
    <div class="picker" data-for="race"><span>Opponents</span><div class="num"><input type="number" data-k="ai" min="1" aria-label="opponents"><span class="dim" data-k="ai-max"></span></div></div>
    <div class="picker" data-for="race"><span>Strongest</span><div class="level"><input type="range" data-k="aiLevel" min="70" max="100" step="1" aria-label="the strongest opponent"><output data-k="aiLevel-v"></output></div></div>
    <div class="picker" data-for="race"><span>Weakest</span><div class="level"><input type="range" data-k="aiLevelMin" min="70" max="100" step="1" aria-label="the weakest opponent"><output data-k="aiLevelMin-v"></output></div></div>
  </div>
  <div class="race-say" data-k="race-say" data-for="race" role="status"></div>
  <div class="dm-folds">
    <details class="more" data-k="grid-fold" data-for="race"><summary data-k="grid-head" title="who you race, and how strong each is">The grid ▾</summary><div class="more-menu"><div class="grid-head" aria-hidden="true"><span></span><span>Car</span><span>Skin</span><span>Strength</span></div><ol class="grid-list" data-k="grid" aria-label="the grid"></ol><button data-k="grid-same" title="every opponent in your car again, its skins in turn, their strength from the two sliders" hidden>All in my car</button></div></details>
    <details class="more" data-k="rules-fold"><summary title="ballast, restrictor, fuel usage, tyre wear and penalties">Car and rules ▾</summary><div class="more-menu"><div class="pickers">
      <div class="picker"><span>Ballast</span><div class="num"><input type="number" data-k="ballast" min="0" max="200" step="1" aria-label="ballast"><span class="dim">kg</span></div></div>
      <div class="picker"><span>Restrictor</span><div class="num"><input type="number" data-k="restrictor" min="0" max="100" step="1" aria-label="restrictor"><span class="dim">%</span></div></div>
      <div class="picker"><span>Fuel usage</span><div class="num"><input type="number" data-k="fuelRate" min="0" max="50" step="0.01" aria-label="fuel usage"><span class="dim">×</span></div></div>
      <div class="picker"><span>Tyre wear</span><div class="num"><input type="number" data-k="tyreWear" min="0" max="5" step="0.01" aria-label="tyre wear"><span class="dim">×</span></div></div>
      <div class="picker"><span>Penalties</span><div class="num"><label class="ck"><input type="checkbox" data-k="penalties"> on</label></div></div>
    </div></div></details>
  </div>
  </div></details>
</section>
<section class="dm-cond" aria-label="conditions"><details class="more" data-k="cond-fold" data-list="none"><summary title="the hour, the weather, the track, the air, the road and the wind"><span class="dm-two"><span data-k="cond-one"></span><span class="dm-meta" data-k="cond-two"></span></span></summary><div class="more-menu">
  <div class="cell dm-wide"><span class="lab">Time</span><div class="level"><input type="range" data-k="time" min="0" max="1435" step="5" aria-label="time of day"><output class="disp" data-k="time-v"></output></div></div>
  <div class="cell picker"><span class="lab">Weather</span><span class="pick" data-k="weather"><span class="pick-one"></span><details class="more" hidden><summary aria-label="weather"></summary><div class="more-menu"><div class="menu-rows" role="listbox" aria-label="weather"></div></div></details></span></div>
  <div class="cell picker"><span class="lab">Track state</span><span class="pick" data-k="trackState"><span class="pick-one"></span><details class="more" hidden><summary aria-label="track state"></summary><div class="more-menu"><div class="menu-rows" role="listbox" aria-label="track state"></div></div></details></span></div>
  <div class="cell dm-wide"><span class="lab">Air</span><div class="level"><input type="range" data-k="airTemp" min="0" step="1" aria-label="air temperature"><output data-k="airTemp-v"></output></div></div>
  <div class="cell dm-wide"><span class="lab">Road <label class="ck"><input type="checkbox" data-k="roadTempCustom"> set</label></span><div class="level"><input type="range" data-k="roadTemp" min="0" step="1" aria-label="road temperature"><output data-k="roadTemp-v"></output></div></div>
  <div class="cell"><span class="lab">Wind</span><details class="more" data-k="wind-fold"><summary data-k="wind-sum" title="the wind's speed and direction">Calm ▾</summary><div class="more-menu"><div class="pickers">
    <div class="picker"><span>Speed</span><div class="num"><input type="number" data-k="windMin" min="0" max="35" step="0.1" aria-label="wind from"><span class="dim">to</span><input type="number" data-k="windMax" min="0" max="35" step="0.1" aria-label="wind to"><span class="dim">km/h</span></div></div>
    <div class="picker"><span>From</span><div class="num"><input type="number" data-k="windDirection" min="0" max="359" step="1" aria-label="wind direction"><span class="dim">°</span><i class="dm-arrow" data-k="wind-arrow" aria-hidden="true"></i></div></div>
  </div></div></details></div>
</div></details></section>
<section class="dm-go go" aria-label="drive">
  <div class="dm-presets">
    <details class="more" data-k="presets"><summary title="keep this choice, or bring one back">Presets ▴</summary><div class="more-menu">
      <div class="dm-save"><input type="text" data-k="preset-name" placeholder="preset name" maxlength="80" aria-label="preset name"><button data-k="preset-save" title="keep the car, track, session and conditions under this name in the hub">Save preset</button></div>
      <div class="menu-rows" role="listbox" aria-label="presets" data-k="preset-rows"></div>
      <div class="actions"><button data-k="preset-file" title="save this choice as a file you can send; it goes to your Downloads folder">Save to a file…</button><button data-k="preset-open" title="bring back a preset file someone sent you">Open a file…</button><button data-k="preset-delete" title="remove the kept preset whose name is typed above; a file you saved stays">Delete</button></div>
      <input type="file" data-k="preset-input" accept=".json,application/json" hidden>
    </div></details>
    <button class="dm-walk" data-k="walk" title="walk around the hub on foot; Esc brings you back" hidden>Walk</button>
  </div>
  <div class="dm-press"><div class="checker" aria-hidden="true"></div>
  <button id="drive" data-k="drive" title="Content Manager starts Assetto Corsa with this race (Ctrl+G)"><span class="disp">DRIVE</span></button></div>
  <div class="hint"><span data-k="preset-say" role="status"></span><span data-k="drive-hint"></span></div>
</section>
</section>
<div class="dm-keys">W A S D walk · Shift jog · Space jump · Ctrl crouch, at a jog slide · Esc back</div>
<div class="dm-take" data-k="take" role="status"></div>
<div class="dm-state" data-k="state" hidden><div class="card">
  <div class="lab" data-k="ds-lab"></div><span class="disp big" data-k="ds-title"></span>
  <p class="why" data-k="ds-why"></p><p data-k="ds-text"></p><code data-k="ds-code"></code>
  <div class="row dm-cm" data-k="ds-cm" hidden><input type="text" data-k="ds-cm-path" placeholder="C:\\…\\Content Manager.exe" spellcheck="false" aria-label="the path to Content Manager.exe"><button data-k="ds-cm-use">Use this file</button></div>
  <p class="why" data-k="ds-cm-say" role="status"></p>
  <div class="row"><button data-k="ds-rescan">Rescan</button></div>
</div></div>`;
const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const km = (m) => (m == null ? '–' : `${(m / 1000).toLocaleString('en', { maximumFractionDigits: m < 100000 ? 1 : 0 })} km`);
const minutesOf = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const fmt = (v) => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`;

function mount(host, { home, invoke, store = null, cmQuickDrive = null, fx = null, active = null, world = null, backdrop = null, ask = null } = {}) {
  if (!host || !host.ownerDocument) throw new Error('DRIVE_MOUNT: mount needs the Drive page\'s element');
  const doc = host.ownerDocument;
  const session = D().createDriveSession({ home, invoke, store, cmQuickDrive });
  const isActive = typeof active === 'function' ? active : () => doc.body.dataset.tab === 'drive';
  const fxOn = () => !!(fx && typeof fx.on === 'function' && fx.on());
  const el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---- the world slot: the hub's world when it has one, else the placeholder, full-bleed and empty (the look's sky and ground, or the backdrop picture) ----
  if (backdrop != null && typeof backdrop !== 'function') throw new Error('DRIVE_BACKDROP: backdrop is (look) -> a picture URL or null');
  const slot = world || el('div', 'dm-world');
  if (!world) { slot.id = 'drive-world'; slot.dataset.layer = 'world'; slot.dataset.placeholder = 'true'; slot.setAttribute('aria-label', 'the world'); }
  const lookOf = () => doc.documentElement.dataset.theme || 'sigil';
  const paintBackdrop = () => { const src = backdrop ? backdrop(lookOf()) : null; slot.style.backgroundImage = src ? `url(${JSON.stringify(String(src))})` : ''; slot.dataset.backdrop = src ? 'true' : 'false'; };
  const lookWatch = !world && backdrop && typeof MutationObserver === 'function' ? new MutationObserver(paintBackdrop) : null;
  if (!world) { paintBackdrop(); if (lookWatch) lookWatch.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); }
  const noMenu = (e) => e.preventDefault();
  slot.addEventListener('contextmenu', noMenu);
  const root = el('div', 'dm'); root.dataset.layer = 'mode'; root.innerHTML = MARKUP;
  if (!world) host.append(slot);
  // on foot round the hub: the world says when it can be walked and when he walks (world.js 'world-walk'); the mode is out of the way meanwhile
  let walker = null; const onWalk = (e) => { walker = e.detail.can ? e.target : null; $('walk').hidden = !walker; if (walker && walker.enginePanel) walker.enginePanel($('engine')); root.classList.toggle('dm-away', !!(e.detail.on || e.detail.view)); root.classList.toggle('dm-view', !!e.detail.view); const c = e.detail.on && e.detail.car; $('take').textContent = [c && (c === 'other' ? 'E · choose this car' : 'E · back to the menu'), e.detail.on && e.detail.engine, e.detail.on && e.detail.music].filter(Boolean).join('\n'); };
  slot.addEventListener('world-walk', onWalk);
  let protoWaits = false;   // the world has not set out for it yet (world.js 'world-protos')
  const onProtos = (e) => { if (e.detail.waiting === protoWaits) return; protoWaits = e.detail.waiting; paintChoice(home.state); };
  slot.addEventListener('world-protos', onProtos);
  // what of a car could not be read, said where the car's name stands (world.js 'world-car-failed')
  const unread = new Map(), onUnread = (e) => { const d = e.detail; unread.set(d.paint ? `${d.car}|${d.skin}` : d.car, d.paint ? 'Part of this paint could not be read' : 'This car could not be read'); paintChoice(home.state); };
  slot.addEventListener('world-car-failed', onUnread);
  host.append(root);
  const $ = (k) => root.querySelector(`[data-k="${k}"]`);
  const $$ = (s) => [...root.querySelectorAll(s)];

  // ---- the selects and the drop-down choosers (the builder's <details class="more">, as File ▸ Open… is) ----
  // one of a few (skin, layout, weather, track state): the page draws the list itself, as Change car does, so a skin's row can have its picture. With a single one to choose from its name stands there as plain
  // words: a box that is switched off looks broken. path: a picture of it, read when the list is first opened
  function choose(k, items, current, pick) {
    const box = $(k), menu = box.querySelector('details'), list = box.querySelector('.menu-rows'), one = box.querySelector('.pick-one'), key = JSON.stringify(items.map((i) => [i.value, i.text, i.path || '']));
    const now = items.find((i) => i.value === current) || null, name = now ? now.text : items.length === 1 ? items[0].text : '';
    const many = items.length > 1; if (!many) menu.open = false; menu.hidden = !many; one.hidden = many; one.textContent = name || (items.length ? '' : 'none'); one.title = one.textContent;
    const head = menu.querySelector('summary'); head.textContent = `${name || 'Choose'} ▾`; head.title = name; head.setAttribute('aria-label', `${list.getAttribute('aria-label')}: ${name || 'none chosen'}`);
    if (list.dataset.key !== key) {
      list.dataset.key = key; delete list.dataset.read;
      list.replaceChildren(...items.map((it) => {
        const r = el('div', 'menu-row'); r.setAttribute('role', 'option'); r.tabIndex = 0; r.dataset.value = it.value; r.title = it.text;
        const on = el('span', 'pick-on', '✓'); on.setAttribute('aria-hidden', 'true'); r.append(on);
        if (it.path) { const img = el('img'); img.alt = ''; img.dataset.path = it.path; r.append(img); }
        r.append(el('span', null, it.text)); return r; }));
    }
    for (const r of list.children) { r.setAttribute('aria-selected', String(r.dataset.value === current)); r.onclick = () => { menu.open = false; head.focus(); pick(r.dataset.value); }; }
    if (menu.open) pictures(list);
  }
  // a skin made in Paint has a Delete in its row; one that came with the car has none, and the native side refuses it too (src-tauri/src/skin.rs)
  const shownCar = () => { const p = home.state.proto; return p ? [...home.state.protos, ...home.state.novices].find((c) => c.id === p.car) || null : home.car(); };
  async function ownSkins() {
    const car = shownCar(), root = home.state.scan.acRoot; if (!ask || !car || !root) return; const dir = `${root.replace(/[\\/]+$/, '')}\\content\\cars\\${car.id}`;
    let mine; try { mine = new Set((await invoke('skin_kept', { car: dir })).filter((k) => k.there).map((k) => k.folder)); } catch (e) { console.error(`which skins were made in Paint was not read: ${(e && e.message) || e}`); return; }
    const now = shownCar(); if (!now || now.id !== car.id) return;
    for (const r of $('skin').querySelectorAll('.menu-row')) { if (!mine.has(r.dataset.value) || r.querySelector('.skin-delete')) continue; const skin = car.skins.find((s) => s.id === r.dataset.value), b = el('button', 'skin-delete', 'Delete'); b.type = 'button'; b.setAttribute('aria-label', `delete ${skin ? skin.name : r.dataset.value}`); b.onclick = (e) => { e.stopPropagation(); deleteSkin(car, dir, r.dataset.value, skin ? skin.name : r.dataset.value, b); }; r.append(b); }
  }
  async function deleteSkin(car, dir, id, name, button) {
    const yes = await ask({ title: `Delete “${name}”?`, message: `It goes to the Recycle Bin, and ${car.name} loses it in Assetto Corsa too.`, cancelValue: 'no', buttons: [{ label: 'Cancel', value: 'no' }, { label: 'Delete', value: 'yes', kind: 'main' }] }); if (yes !== 'yes' || button.disabled) return;
    button.disabled = true; let left;
    try { left = await invoke('skin_delete', { car: dir, folder: id }); } catch (e) { button.disabled = false; await ask({ title: 'The skin was not deleted', message: String((e && e.message) || e), cancelValue: 'ok', buttons: [{ label: 'OK', value: 'ok' }] }); return; }
    home.removeSkin(car.id, id); if ($('skin').querySelector('details').open) ownSkins(); if (left) await ask({ title: 'Deleted, with something left', message: left, cancelValue: 'ok', buttons: [{ label: 'OK', value: 'ok' }] });
  }
  // one after another, so a car with thirty skins does not ask for thirty files at once; the list may have been filled anew meanwhile
  async function pictures(list) {
    if (list.dataset.read === list.dataset.key) return; const key = list.dataset.read = list.dataset.key;
    for (const img of [...list.querySelectorAll('img[data-path]')]) { const src = await home.image(img.dataset.path); if (list.dataset.key !== key) return; if (src) img.src = src; else img.classList.add('none'); }
  }
  // a track's picture, its outline laid over it as Content Manager has it (a track the builder exported has a plain ground for its picture and the road in the outline)
  function shotOf(track, layout) {
    const l = layout || (track && track.layouts[0]), path = (l && l.previewPath) || (track && track.previewPath) || null, over = (l && l.outlinePath) || null;
    return { path, over: over === path ? null : over };
  }
  const shots = (p) => [p.path, p.over].filter(Boolean).map((path) => { const img = el('img'); img.alt = ''; img.dataset.path = path; return img; });
  function trackShot(track, layout) {
    const box = $('track-shot'), p = shotOf(track, layout), key = JSON.stringify([p.path, p.over]); if (box.dataset.key === key) return;
    box.dataset.key = key; delete box.dataset.read; box.hidden = !p.path; box.replaceChildren(...shots(p));
    if (p.path) pictures(box).then(() => { if (box.dataset.key === key) box.hidden = ![...box.children].some((i) => !i.classList.contains('none')); });
  }
  function rows(list, items, current, pick) {
    const key = JSON.stringify([items.map((i) => [i.value, i.text, i.path || '']), current]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...(items.length ? items.map((it) => rowFor(list, it, current, pick)) : [el('div', 'menu-row-none', 'nothing installed')]));
  }
  function rowFor(list, it, current, pick) {
    const r = el('div', 'menu-row', it.text); r.setAttribute('role', 'option'); r.tabIndex = 0; r.dataset.value = it.value;
    r.setAttribute('aria-selected', String(it.value === current));
    r.onclick = () => { list.closest('details').open = false; pick(it.value); };
    if ('path' in it) { const box = el('span', 'dm-shot'); box.append(...shots(it)); r.replaceChildren(box, el('span', null, it.text)); }
    return r;
  }
  // one list in headed sections, [{ name, items, pick }]: a section with nothing in it is not shown, and one alone needs no heading
  function sections(list, parts, current) {
    const some = parts.filter((p) => p.items.length);
    if (some.length < 2) return rows(list, some.length ? some[0].items : [], current, some.length ? some[0].pick : null);
    const key = JSON.stringify([some.map((p) => [p.name, p.items.map((i) => [i.value, i.text])]), current]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...some.map((p) => {
      const g = el('div', 'dm-section'), head = el('div', 'lab', p.name); g.setAttribute('role', 'group'); g.setAttribute('aria-label', p.name); head.setAttribute('aria-hidden', 'true');
      g.append(head, ...p.items.map((it) => rowFor(list, it, current, p.pick)));
      return g;
    }));
  }
  // the folds (the grid, the car and the rules, the wind) are the same drop-down: one open at a time, Escape and a press outside close it
  const picks = ['skin', 'layout', 'weather', 'trackState'].map((k) => $(k).querySelector('details'));
  for (const d of picks) d.addEventListener('toggle', () => { if (d.open) pictures(d.querySelector('.menu-rows')); });
  $('skin').querySelector('details').addEventListener('toggle', (e) => { if (e.target.open) ownSkins(); });
  $('track-choose').addEventListener('toggle', () => { if ($('track-choose').open) pictures($('track-rows')); });
  const menus = [...picks, $('car-choose'), $('track-choose'), $('presets'), $('session-fold'), $('grid-fold'), $('rules-fold'), $('cond-fold'), $('wind-fold')];
  const listOf = (d) => (d.dataset.list ? $(d.dataset.list) : d.querySelector('.menu-rows'));   // a menu's own list, not that of a menu inside it
  for (const d of menus) {
    d.addEventListener('toggle', () => { if (!d.open) { for (const o of menus) if (o !== d && d.contains(o)) o.open = false; return; } for (const o of menus) if (o !== d && !o.contains(d)) o.open = false; const at = d.dataset.list ? listOf(d) : d, r = at && (at.querySelector('.menu-row[aria-selected="true"]') || at.querySelector('.menu-row, input')); if (r) r.focus(); });
    const list = listOf(d);
    if (list) list.addEventListener('keydown', (e) => {
      const list = [...listOf(d).querySelectorAll('.menu-row')], i = list.indexOf(doc.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (list.length) list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus(); }
      else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); list[i].click(); }
    });
  }
  const onEsc = (e) => { if (e.key === 'Escape') { const open = menus.filter((d) => d.open), d = open.find((x) => !open.some((o) => o !== x && x.contains(o))); if (d) { d.open = false; d.querySelector('summary').focus(); } } };
  const onOutside = (e) => { for (const d of menus) if (d.open && !d.contains(e.target)) d.open = false; };
  doc.addEventListener('keydown', onEsc, true);
  doc.addEventListener('pointerdown', onOutside, true);

  // ---- painting ----
  const NOLAYOUT = '';
  function paintChoice(st) {
    const track = home.track(), layout = home.layout(), novice = st.proto ? st.novices.find((c) => c.id === st.proto.car) || null : null, proto = novice || (st.proto ? st.protos.find((c) => c.id === st.proto.car) || null : null), car = proto || home.car();
    root.classList.toggle('dm-proto', !!proto);
    // one row a car: an `_active` folder is under its car (controller.js pairActives) and has no row or button; a row picks the car itself
    const chosen = proto || home.carEntry(), items = (cars) => cars.map((c) => ({ value: c.id, text: c.name }));
    sections($('car-rows'), [
      { name: 'T-180s', items: items(st.cars), pick: (id) => { home.selectCar(id); if (fx && fx.sweep) fx.sweep(slot); } },
      { name: 'Protos', items: items(st.protos), pick: (id) => home.selectProto(id) },
      { name: 'Novice', items: items(st.novices), pick: (id) => home.selectProto(id) },
    ], chosen ? chosen.id : null);
    choose('skin', car ? car.skins.map((s) => ({ value: s.id, text: s.name, path: s.previewPath })) : [], proto ? st.proto.skin : st.choice.skin, (id) => { if (home.state.proto) home.selectProtoSkin(id); else home.selectSkin(id); if (fx && fx.sweep) fx.sweep(slot); });
    rows($('track-rows'), st.tracks.map((t) => ({ value: t.id, text: t.name, ...shotOf(t, track && t.id === track.id ? layout : null) })), track && track.id, (id) => home.selectTrack(id));
    choose('layout', track ? track.layouts.map((l) => ({ value: l.id == null ? NOLAYOUT : l.id, text: l.name })) : [], layout ? (layout.id == null ? NOLAYOUT : layout.id) : null, (id) => home.selectLayout(id === NOLAYOUT ? null : id));
    const missing = car && (unread.get(car.id) || unread.get(`${car.id}|${proto ? st.proto.skin : st.choice.skin}`));
    $('car-name').textContent = car ? car.name : 'No car';
    $('car-meta').textContent = proto && protoWaits ? (novice ? 'Getting it ready…' : 'Getting the protos ready…') : car && missing ? missing : car ? [car.brand, `${car.skins.length} skin${car.skins.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ') : '';
    $('track-name').textContent = track ? track.name : 'No track'; trackShot(track, layout);
    $('track-meta').textContent = track ? [track.layouts.length > 1 && layout ? layout.name : null, layout && layout.length].filter(Boolean).join(' · ') : '';
    $('track-meta').title = layout && layout.pitboxes ? `${layout.pitboxes} pit boxes` : '';
  }
  const nameOf = (id) => (home.findCar(id) || [...home.state.protos, ...home.state.novices].find((c) => c.id === id) || {}).name || id;
  const focused = (e) => doc.activeElement === e;
  const val = (k, v) => { const e = $(k); if (!focused(e)) e.value = String(v); };
  function paintSession(st, ds) {
    const r = st.race, o = ds.opts;
    $$('.mode[data-mode]').forEach((m) => m.setAttribute('aria-pressed', String(m.dataset.mode === r.mode)));
    $$('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== r.mode; });
    $('untimed').checked = o.untimed; val('minutes', r.minutes); $('minutes').disabled = o.untimed;
    $('ghost').checked = o.ghost; $('ghostNoRecord').checked = o.ghostNoRecord; $('ghostNoRecord').disabled = !o.ghost; val('ghostAdvantage', o.ghostAdvantage); $('ghostAdvantage').disabled = !o.ghost;
    val('laps', r.laps); val('ai', r.ai); $('ai').max = String(home.aiMax()); $('ai-max').textContent = `up to ${home.aiMax()}`;
    val('aiLevel', r.aiLevel); $('aiLevel-v').textContent = `${r.aiLevel}%`;
    val('aiLevelMin', o.aiLevelMin); $('aiLevelMin-v').textContent = `${o.aiLevelMin}%`;
    for (const k of ['ballast', 'restrictor', 'fuelRate', 'tyreWear']) val(k, o[k]);
    $('penalties').checked = o.penalties;
    const g = session.grid(), list = $('grid');
    $('grid-head').textContent = g.length ? `The grid, ${g.length} cars ▾` : 'The grid ▾';
    $('grid-same').hidden = !o.opponents.length;
    // drawn anew only when it changed: the list must not close under a hand that is picking from it
    const cars = session.racers(), key = JSON.stringify([g, cars.map((c) => [c.id, c.name])]);
    if (list.dataset.key !== key) {
      const held = list.contains(doc.activeElement) ? doc.activeElement.dataset.is : null;
      list.dataset.key = key; list.replaceChildren(...g.map((row) => gridRow(row, cars)));
      if (held) { const back = list.querySelector(`[data-is="${held}"]`); if (back) back.focus(); }
    }
    const alone = session.noDriver(), no = session.noRace(), box = $('race-say');
    box.replaceChildren(...(alone ? [el('div', 'bad', alone)] : no ? [el('div', 'bad', 'No race with opponents here'), el('div', null, no)] : ds.look.notes.map((t) => el('div', 'warn', t))));
    if (alone) $('grid-fold').hidden = !cars.length && !o.opponents.length;   // nothing to pick from: the grid comes back with the first car that can be raced, and stays while one kept in it can be taken out
  }
  // one car of the grid: his own is told, an opponent's car, skin and strength are picked in its row
  function gridRow(row, cars) {
    const li = el('li', row.you ? 'you' : 'picker'); li.append(el('span', 'p', `P${row.pos}`));
    if (row.you) { const n = el('span', 'n'); n.append(el('b', null, 'You'), `  ${row.car}${row.skin ? `, ${row.skin}` : ''}`); li.append(n); return li; }
    const pick = (what, items, now, words) => { const s = el('select'); s.dataset.is = `${what}-${row.at}`; s.setAttribute('aria-label', `${words} of opponent ${row.pos}`); for (const [v, text] of items) { const q = el('option', null, text); q.value = v; s.append(q); } s.value = now; s.title = s.selectedOptions[0] ? s.selectedOptions[0].textContent : ''; s.onchange = () => session.setOpponent(row.at, { [what]: s.value }); return s; };
    const c = home.findCar(row.carId) || [...home.state.protos, ...home.state.novices].find((q) => q.id === row.carId), all = cars.some((q) => q.id === c.id) ? cars : [c, ...cars];
    const strong = el('input'); strong.type = 'number'; strong.min = 70; strong.max = 100; strong.step = 1; strong.value = row.level; strong.dataset.is = `level-${row.at}`; strong.setAttribute('aria-label', `the strength of opponent ${row.pos}`); strong.onchange = () => { if (strong.value === '') strong.value = row.level; else session.setOpponent(row.at, { level: strong.value }); };
    li.append(pick('car', all.map((q) => [q.id, q.name]), c.id, 'the car'), pick('skin', c.skins.map((s) => [s.id, s.name || s.id]), row.skinId, 'the skin'), strong);
    if (row.gone) li.append(el('span', 'gone', `${row.gone} is no longer installed, so this one drives your car`));
    return li;
  }
  function paintConditions(st, ds) {
    const r = st.race, o = ds.opts;
    val('time', minutesOf(r.time)); $('time-v').textContent = r.time;
    choose('weather', H().WEATHERS.map((w) => ({ value: w.id, text: w.name })), r.weather, (id) => home.setWeather(id));
    choose('trackState', D().TRACK_STATES.map((t) => ({ value: t.id, text: t.name })), o.trackState, (id) => session.set('trackState', id));
    $('airTemp').max = String(D().AIR_TOP); $('roadTemp').max = String(D().ROAD_TOP);
    val('airTemp', o.airTemp); $('airTemp-v').textContent = `${o.airTemp} °C`;
    $('roadTempCustom').checked = o.roadTempCustom; $('roadTemp').disabled = !o.roadTempCustom; val('roadTemp', o.roadTemp);
    $('roadTemp-v').textContent = o.roadTempCustom ? `${o.roadTemp} °C` : 'from the hour';
    $('roadTemp-v').title = o.roadTempCustom ? '' : 'Content Manager\'s own road temperature, from the time, the air and the weather';
    val('windMin', o.windMin); val('windMax', o.windMax); val('windDirection', o.windDirection);
    $('wind-arrow').style.transform = `rotate(${o.windDirection}deg)`;
    $('wind-sum').textContent = `${o.windMax > 0 ? `${o.windMin === o.windMax ? o.windMax : `${o.windMin}–${o.windMax}`} km/h from ${o.windDirection}°` : 'Calm'} ▾`;
    const words = (list, id) => (list.find((x) => x.id === id) || {}).name || '';
    $('cond-one').textContent = [r.time, words(H().WEATHERS, r.weather), `${o.airTemp} °C`].filter(Boolean).join(', ');
    $('cond-two').textContent = `${words(D().TRACK_STATES, o.trackState)}, ${o.windMax > 0 ? `wind ${o.windMax} km/h` : 'calm'} ▴`;
    const cm = ds.cm, from = $('airTemp').closest('.cell');
    from.title = cm.status === 'done' ? 'from your Content Manager\'s Quick Drive' : cm.status === 'error' || cm.status === 'unavailable' ? `Content Manager's values were not read: ${cm.error}` : '';
  }
  function paintStats(ds) {
    const s = ds.stats, lap = H().lapText, carName = nameOf;
    const reading = s.status === 'reading';
    $('st-best').textContent = reading ? '…' : s.best ? lap(s.best.ms) : '–';
    if (!reading && s.best) $('track-meta').textContent = [$('track-meta').textContent, `best ${lap(s.best.ms)}`].filter(Boolean).join(', ');   // painted after the choice, each time
    $('st-track').textContent = reading ? '…' : s.trackBest ? lap(s.trackBest.ms) : '–';
    $('st-track-w').title = s.trackBest && s.trackBest.car ? `the best lap on this track, in ${carName(s.trackBest.car)}` : 'the best lap on this track, any car';
    $('st-car').textContent = reading ? '…' : km(s.drivenCar);
    $('st-trk').textContent = reading ? '…' : km(s.drivenTrack);
    $('st-why').textContent = s.status === 'error' ? `The stats were not read: ${s.error}` : '';
    $('st-why').title = s.notes.join('\n');
  }
  function paintResult(st) {
    const box = $('result'), L = st.launch; box.textContent = '';
    box.append(el('span', 'lab', 'Last result'));
    const line = (cls, text) => box.append(el('div', cls, text));
    if (L.status === 'starting') line('live', 'Handing the race to Content Manager…');
    else if (L.status === 'waiting') {
      line('dim', `Handed to Content Manager at ${hhmm(L.handedAt)}`); line('live', 'Waiting for the result');
      line('dim', 'Assetto Corsa writes it when the session ends. Content Manager may then keep its own results window open; close it there.');
      const b = el('button', null, 'Stop waiting'); b.onclick = () => home.stopWaiting(); const row = el('div', 'row'); row.append(b); box.append(row);
    } else if (L.status === 'error') {
      const e = ERR[L.error.kind] || { title: 'The race did not start', text: L.error.kind };
      line('bad', e.title); line('dim', e.text); if (L.error.message) line('dim', L.error.message);
    } else if (L.status === 'noresult') {
      line('bad', 'No result came back'); line('dim', 'The session ended without writing one (closed before a lap, or cancelled), or the hub lost track of it.');
    }
    if (st.last && L.status !== 'starting') {
      const s = st.last.summary, sess = s.sessions[0], car = s.car && nameOf(s.car);
      line('dim', L.status !== 'idle' && L.status !== 'done' ? 'Before that' : `Read at ${hhmm(st.last.at)}`);
      line('disp v', s.best || 'No timed lap');
      line('dim', [car || s.car, home.trackLabel(s.track), sess ? `${sess.kind}, ${sess.laps} laps` : null].filter(Boolean).join(' · '));
    }
    box.hidden = box.childElementCount < 2;   // the label alone: no race from the hub yet, so no panel (his 11:09, fewer panels)
  }
  function paintState(st) {
    const s = STATES[home.blocked()], box = $('state');
    box.hidden = !s;
    if (!s) return;
    const d = s(st);
    $('ds-lab').textContent = d.lab; $('ds-title').textContent = d.title; $('ds-why').textContent = d.why; $('ds-text').textContent = d.text;
    $('ds-code').textContent = d.code || ''; $('ds-code').hidden = !d.code;
    $('ds-cm').hidden = !d.cm;
  }
  function paintFirst(st) {   // the first run's welcome: only with nothing in the way (no blocking state, no result shown), off the centre
    const show = !!st.firstRun && st.scan.status === 'done' && !STATES[home.blocked()] && $('result').hidden;
    $('first').hidden = !show;
    if (show) $('first-found').textContent = `In your Assetto Corsa: ${st.cars.length} T-180 ${st.cars.length === 1 ? 'car' : 'cars'} and ${st.tracks.length} T-180 ${st.tracks.length === 1 ? 'track' : 'tracks'}. Content Manager found.`;
  }
  function paintPresets(ds) {
    rows($('preset-rows'), ds.presets.map((p) => ({ value: p.name, text: p.name })), null, (name) => { $('preset-name').value = name; say(applied(session.applyPreset(ds.presets.find((p) => p.name === name)), name)); });
    if (!ds.presets.length) $('preset-rows').replaceChildren(el('div', 'menu-row-none', 'no presets kept yet'));
  }
  let driving = false;
  function paintDrive() {
    const why = home.blocked(), no = !why && session.noRace();
    $('drive').disabled = !!why || !!no || driving;
    $('drive-hint').textContent = why === 'busy' ? 'A race is out with Content Manager' : why === 'scanning' ? 'Reading your install…' : why ? 'Nothing to drive yet' : no ? 'No race here: see the session' : '';   // the why only; the idle words are DRIVE's title (his 11:09, less on screen)
  }
  function paint() {
    const st = home.state, ds = session.state;
    paintChoice(st); paintSession(st, ds); paintConditions(st, ds); paintStats(ds); paintResult(st); paintState(st); paintFirst(st); paintPresets(ds); paintDrive();
  }

  // ---- presets: kept in the hub, and as a file he can send ----
  let sayTimer = null;
  function say(text) { const s = $('preset-say'); s.textContent = text; clearTimeout(sayTimer); sayTimer = setTimeout(() => { s.textContent = ''; }, 6000); }
  const applied = (r, name) => (!r.ok ? `Not loaded: ${r.error}` : r.skipped.length ? `${name} loaded, but ${r.skipped.join('; ')}` : `${name} loaded`);
  $('preset-save').onclick = () => { const n = $('preset-name').value, r = session.savePreset(n); say(r.ok ? `Kept as ${n.trim()}` : `Not kept: ${r.error}`); if (r.ok) $('preset-name').value = ''; };
  $('preset-name').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('preset-save').click(); } };
  $('preset-file').onclick = () => {
    const f = session.presetFile($('preset-name').value || `${home.state.choice.car || 'drive'} ${home.state.race.mode}`);
    const url = URL.createObjectURL(new Blob([f.text], { type: 'application/json' })), a = el('a');
    a.href = url; a.download = f.filename; doc.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    say(`Saved as ${f.filename} in your Downloads folder`);
  };
  $('preset-delete').onclick = () => { const n = $('preset-name').value.trim(), r = session.deletePreset(n); say(r.ok ? `${n} removed from the hub` : n ? `Not removed: ${r.error}` : 'Type the name of the preset to remove'); };
  $('preset-open').onclick = () => $('preset-input').click();
  $('preset-input').onchange = (e) => {
    const file = e.target.files && e.target.files[0]; e.target.value = '';
    if (!file) return;
    file.text().then((t) => say(applied(session.readPresetText(t), file.name)), (err) => say(`Not loaded: the file could not be read (${err && err.message ? err.message : err})`));
  };

  // ---- input ----
  const num = (k, f) => { $(k).onchange = (e) => f(e.target.value); };
  $('walk').onclick = () => { if (walker) walker.walk(); };
  $$('.mode[data-mode]').forEach((m) => { m.onclick = () => home.setMode(m.dataset.mode); });
  $('untimed').onchange = (e) => session.set('untimed', e.target.checked);
  num('minutes', (v) => home.setMinutes(v)); num('laps', (v) => home.setLaps(v)); num('ai', (v) => home.setAi(v));
  for (const k of ['ghostAdvantage', 'ballast', 'restrictor', 'fuelRate', 'tyreWear', 'windMin', 'windMax', 'windDirection']) num(k, (v) => session.set(k, v));
  for (const k of ['ghost', 'ghostNoRecord', 'penalties', 'roadTempCustom']) $(k).onchange = (e) => session.set(k, e.target.checked);
  const slider = (k, out, commit, words = (v) => v) => { $(k).oninput = (e) => { $(out).textContent = words(+e.target.value); }; $(k).onchange = (e) => commit(+e.target.value); };
  slider('aiLevel', 'aiLevel-v', (v) => session.setAiLevel(v), (v) => `${v}%`);
  slider('aiLevelMin', 'aiLevelMin-v', (v) => session.setAiLevelMin(v), (v) => `${v}%`);
  slider('airTemp', 'airTemp-v', (v) => session.set('airTemp', v), (v) => `${v} °C`);
  slider('roadTemp', 'roadTemp-v', (v) => session.set('roadTemp', v), (v) => `${v} °C`);
  slider('time', 'time-v', (v) => home.setTime(fmt(v)), fmt);
  $('grid-same').onclick = () => session.clearOpponents();
  $('ds-rescan').onclick = () => home.scan();
  $('ds-cm-use').onclick = async () => {
    const b = $('ds-cm-use'); b.disabled = true; $('ds-cm-say').textContent = '';
    try { const r = await home.setCmPath($('ds-cm-path').value); if (!r.ok) $('ds-cm-say').textContent = r.message; } finally { b.disabled = false; }
  };
  $('ds-cm-path').onkeydown = (e) => { if (e.key === 'Enter') $('ds-cm-use').click(); };
  $('first-ok').onclick = () => home.welcomed();

  // ---- DRIVE: the hub's start lights while the race is handed over, then the result is watched ----
  let pollTimer = null;
  function watchResult() {
    clearInterval(pollTimer); pollTimer = null;
    if (home.state.launch.status !== 'waiting') return;
    pollTimer = setInterval(async () => { const s = await home.poll(); if (s.status !== 'waiting') { clearInterval(pollTimer); pollTimer = null; } }, POLL_MS);
  }
  async function drive(over = null) {
    if (driving || home.blocked() || session.noRace(over)) return;
    driving = true; paintDrive(); if (walker && walker.engineOff) walker.engineOff();
    try {
      if (!fxOn() || typeof fx.lights !== 'function') { await session.drive(over); return; }
      const handed = session.drive(over);
      await fx.lights();
      const s = await handed;
      watchResult();
      if (s.status === 'waiting') { if (typeof fx.launchOut === 'function') await fx.launchOut(); }
      else if (typeof fx.lightsOff === 'function') fx.lightsOff();
    } finally { driving = false; paint(); watchResult(); }
  }
  $('drive').onclick = () => drive();
  const onKey = (e) => { if (e.ctrlKey && (e.key === 'g' || e.key === 'G') && isActive()) { e.preventDefault(); drive(); } };
  doc.addEventListener('keydown', onKey);

  // ---- start: paint on every change of either state; the stats follow the choice; his CM's temperatures once ----
  let statsKey = null, scanned = null;
  const onHome = (st) => {
    if (st.scan.status === 'done' && st.scan !== scanned) { const again = !!scanned; scanned = st.scan; if (again) session.loadLook(true); }   // after a Rescan the track may have got its line
    const key = JSON.stringify([st.choice.car, st.choice.track, st.choice.layout, st.proto && st.proto.car]);
    if (st.scan.status === 'done' && key !== statsKey) { statsKey = key; session.loadStats(); session.loadLook(); }
    paint();
  };
  const offs = [home.subscribe(onHome), session.subscribe(() => paint())];
  paint();
  if (home.state.scan.status === 'done') onHome(home.state);
  session.seedFromCm();
  watchResult();

  return {
    session, drive, root, world: slot,
    unmount() {
      offs.forEach((f) => f()); clearInterval(pollTimer); clearTimeout(sayTimer);
      doc.removeEventListener('keydown', onKey); doc.removeEventListener('keydown', onEsc, true); doc.removeEventListener('pointerdown', onOutside, true);
      slot.removeEventListener('contextmenu', noMenu); slot.removeEventListener('world-walk', onWalk); slot.removeEventListener('world-protos', onProtos); slot.removeEventListener('world-car-failed', onUnread); if (lookWatch) lookWatch.disconnect();
      root.remove(); if (!world) slot.remove();
    },
  };
}

window.T180DriveLayer = { mount };
})();
