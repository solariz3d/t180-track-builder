// app/home/settings/page.js: the hub's Settings page drawn from its controller (L318, pane E). Every word from a file goes in by textContent.
//   T180HubSettings.mount(el, { invoke, home, drive })   draws into el; `home` is the Home controller (its World and its Racing FX switch are the hub's own settings);
//                                                  `drive` (optional) is the Drive session, whose fuel usage and tyre wear an assists profile carries
// Profiles (L321, C): a Profiles card heads the Video, Audio and Controls tabs and an assists profile card sits on the hub's tab (settings/profiles.js);
// both are off while this page holds unsaved changes, because a profile is saved from, and loaded into, the files.
// The map laid into Assetto Corsa and the graphics profiles have a tab of their own after the hub's (settings/mapin.js), which draws itself.
// Needs, loaded before it: settings/schema.js, settings/controller.js, settings/profiles.js, settings/mapin.js; and the hub's look (tokens.css, chrome.css, home.css for .tab .card .lab .dim).
// The order of the left column: the hub's own section, AC's pages in the schema's order, then Content Manager's own settings (read only).
(function () {
'use strict';

const HUB = 'The hub', MAP = 'Map and graphics', CM = 'Content Manager';

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k.nodeType ? k : String(k));
  return e;
}

function control(s, item, note) {
  const { row, value } = item;
  const tell = (why) => { note.textContent = why ? `${row.label}: ${why}` : ''; };
  if (row.kind === 'bool') return h('input', { type: 'checkbox', checked: !!value, 'aria-label': row.label, onchange: (e) => tell(s.set(row, e.target.checked)) });
  if (row.kind === 'choice') {
    const sel = h('select', { 'aria-label': row.label, onchange: (e) => tell(s.set(row, e.target.value)) }, row.choices.map((c) => h('option', { value: c.v }, c.label)));
    sel.value = String(value);
    return sel;
  }
  if (row.kind === 'language') {
    const langs = s.state.languages.length ? s.state.languages : [String(value)];
    const sel = h('select', { 'aria-label': row.label, onchange: (e) => tell(s.set(row, e.target.value)) }, langs.map((l) => h('option', { value: l }, l)));
    sel.value = String(value);
    return sel;
  }
  if (row.kind === 'number' && row.min != null && row.max != null) {
    const out = h('output', {}, String(value));
    // the step is the value's own resolution (a whole number, a whole percent, or any). The schema's `step` is CM's TickFrequency, which in CM
    // only draws tick marks; as a range input's step it snapped his values (Saturation 110 shown as 108, L320; home-settings-page.test.js)
    const r = h('input', { type: 'range', min: row.min, max: row.max, step: row.int || row.scale === 100 ? 1 : 'any', value, 'aria-label': row.label,
      oninput: (e) => { out.textContent = e.target.value; }, onchange: (e) => tell(s.set(row, Number(e.target.value))) });
    return h('div', { class: 'hs-level' }, r, out);
  }
  return h('input', { type: row.kind === 'number' ? 'number' : 'text', value, 'aria-label': row.label, onchange: (e) => tell(s.set(row, row.kind === 'number' ? Number(e.target.value) : e.target.value)) });
}

// the hub's two assist values: the Drive session's when the page was given it, else Drive's saved choice (read only), else 1× and 1×
function driveAssists(drive) {
  let o = drive && drive.state && drive.state.opts;
  if (!o) { try { o = JSON.parse(window.localStorage.getItem('t180.drive.v1') || 'null'); } catch (e) { o = null; } }
  const n = (v) => (typeof v === 'number' && isFinite(v) ? v : 1);
  return { fuel: n(o && o.fuelRate), tyre: n(o && o.tyreWear) };
}
const PROFILE_OF = { Video: 'video', Audio: 'audio', Controls: 'controls' };

function mount(el, { invoke, home, drive, shots = null } = {}) {
  const api = window.T180HubSettings, schema = window.T180HubSettingsSchema;
  const s = api.createSettingsController({ invoke, schema });
  const P = window.T180HubProfiles;
  const prof = P ? P.createProfilesController({ invoke, assistsNow: () => driveAssists(drive), onLoaded: (kind) => { if (kind !== 'assists') s.load(); } }) : null;
  const profWhy = (st) => (Object.keys(st.dirty).length ? 'Save or undo the changes on this page first: a profile is saved from the files and loaded into them.' : '');
  // a profile put on or off writes files this page shows: they are read again
  const M = window.T180HubMapIn, mapin = M && typeof invoke === 'function' ? M.createMapController({ invoke, onGraphics: () => s.load() }) : null, mapCards = mapin ? M.mount(mapin, { h }) : null;
  const gfxWhy = (st) => (Object.keys(st.dirty).length ? 'Save or undo the changes on this page first: a profile writes the same files.' : '');
  let tab = HUB;
  const nav = h('div', { class: 'hs-nav' }), body = h('div', { class: 'hs-body' });
  const note = h('span', { class: 'hs-note dim' });
  el.replaceChildren(h('div', { class: 'hs' }, nav, body));

  function bar(st) {
    const n = Object.keys(st.dirty).length;
    const done = st.saved.length ? `Saved ${st.saved.map((x) => x.file).join(', ')}; the old file kept beside it as .bak-t180h-…` : '';
    const failed = Object.entries(st.failed).map(([f, m]) => `${f}: ${m}`).join(' · ');
    return h('div', { class: 'card hs-bar' },
      h('button', { disabled: !n || st.saving, onclick: () => s.save() }, st.saving ? 'Saving…' : n ? `Save ${n} change${n === 1 ? '' : 's'}` : 'Saved'),
      h('button', { disabled: !n || st.saving, onclick: () => s.revert() }, 'Undo changes'),
      h('span', { class: 'dim' }, failed || done || 'Each save copies the file first; Content Manager reads the same files.'), note);
  }

  // THE WORLD (L354, his 02:4x: "World: Showroom / Reflection Point / Garage"): one choice of the three, in his order. A world not built yet is listed,
  // greyed and not choosable, with the words "not built yet" beside it, so it is never a choice that quietly draws the Showroom (controller.js setWorld
  // refuses it too). A change is the world loaded again under the intro (page.js switchWorld)
  function worldRow() {
    const list = home && typeof home.worlds === 'function' ? home.worlds() : [];
    if (!list.length) return null;
    const cur = home.state.world;
    return h('div', { class: 'picker hs-row' }, h('span', { id: 'hs-world-label' }, 'World'),
      h('div', { role: 'radiogroup', 'aria-labelledby': 'hs-world-label', 'data-k': 'world' }, list.map((w) => h('label', { class: 'ck', title: w.built ? undefined : `${w.name} is not built yet` },
        h('input', { type: 'radio', name: 'hs-world', value: w.id, checked: w.id === cur, disabled: !w.built, onchange: (e) => { if (e.target.checked) home.setWorld(w.id); } }),
        ` ${w.name}`, w.built ? null : h('span', { class: 'dim' }, ' (not built yet)'), ' '))));
  }

  // THE THEME: the one setting the builder's Settings ▸ Theme saves, offered here too (boot.js T180HubLook), worn at once. Nothing chosen ticks nothing
  function themeRow() {
    const L = window.T180HubLook;
    if (!L) return null;
    const cur = L.saved();
    const pick = (v, label) => { note.textContent = L.choose(v) ? '' : `Theme: ${label} could not be saved, so it lasts until T-180 is closed`; };
    return h('div', { class: 'picker hs-row' }, h('span', { id: 'hs-theme-label' }, 'Theme'),
      h('div', { role: 'radiogroup', 'aria-labelledby': 'hs-theme-label', 'data-k': 'theme' }, L.NAMES.map(([v, label]) => h('label', { class: 'ck', title: v === 'music' ? 'the builder picks a look and its melody at each start; the hub wears Hub' : undefined },
        h('input', { type: 'radio', name: 'hs-theme', value: v, checked: v === cur, onchange: (e) => { if (e.target.checked) pick(v, label); } }), ` ${label}`, ' '))));
  }

  function hubPane() {
    const fx = home && home.state ? !!home.state.fx : true;
    return h('div', { class: 'card' }, h('div', { class: 'lab' }, 'The hub'),
      worldRow(),
      themeRow(),
      h('div', { class: 'picker hs-row' }, h('span', {}, 'Racing FX'),
        h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: fx, disabled: !home, onchange: (e) => home && home.setFx(e.target.checked) }), ' start lights, wipes, sweeps and the tach')),
      h('div', { class: 'picker hs-row' }, h('span', { id: 'hs-sound-label' }, 'Sound'),
        h('label', { class: 'ck' }, h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(100 * (home && home.state ? home.state.sound : 0)), disabled: !home, 'aria-labelledby': 'hs-sound-label', 'data-k': 'sound', oninput: (e) => home && home.setSound(Number(e.target.value) / 100) }), ' the cars you start in the hub')),
      home && typeof home.setWind === 'function' ? h('div', { class: 'picker hs-row' }, h('span', { id: 'hs-wind-label' }, 'Desert wind'),
        h('label', { class: 'ck' }, h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(100 * home.state.wind), 'aria-labelledby': 'hs-wind-label', 'data-k': 'wind', oninput: (e) => home.setWind(Number(e.target.value) / 100) }), ' the air outside, by day and by night')) : null,
      home && typeof home.setHeat === 'function' ? h('div', { class: 'picker hs-row' }, h('span', {}, 'Midday heat'),
        h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: home.state.heat !== false, 'data-k': 'heat', onchange: (e) => home.setHeat(e.target.checked) }), ' mist off the roof and a shimmer far off, 11:00 to 17:00')) : null,
      musicRow(),
      shotsRow(),
      h('p', { class: 'dim' }, 'The hub and the builder wear the same theme, chosen here or in the builder\'s Settings ▸ Theme. Until one is chosen, the hub wears Hub and the builder Sigil. The Custom Shaders Patch is set in Content Manager, but for the profiles under Map and graphics.'));
  }

  // the idle cameras one by one (world/idleview.js), on Drive: `shots` goes there and starts them, and is false where this world has none
  function shotsRow() {
    if (!shots) return null; const note = h('span', { class: 'dim', role: 'status' }, 'every one in turn, until Esc; the mouse is left alone');
    return h('div', { class: 'picker hs-row' }, h('span', {}, 'Idle cameras'), h('div', { class: 'hs-shots' }, h('button', { 'data-k': 'shots', onclick: () => { if (!shots()) note.textContent = 'only the Showroom has them, once it is loaded'; } }, 'Look through them'), ' ', note));
  }

  // THE PLAYER'S OWN MUSIC, from the speakers in the hub (world/sound/music.js). The row keeps itself up to date, for a song may change while the page is open
  let musicOff = null;
  function musicRow() {
    if (!home || typeof home.playTunes !== 'function') return null;
    if (musicOff) musicOff();
    const folder = h('span', { class: 'dim', 'data-k': 'music-folder' }), now = h('span', { class: 'dim', role: 'status', 'data-k': 'music-now' }), bare = (n) => String(n || '').replace(/\.[^.]+$/, '');
    const pick = h('button', { 'data-k': 'music-pick', onclick: () => home.pickTunes() }, 'Choose folder…'), play = h('button', { 'data-k': 'music-play', onclick: () => (home.state.tunes.on ? home.stopTunes() : home.playTunes()) }), next = h('button', { 'data-k': 'music-next', onclick: () => home.nextTune() }, 'Next');
    const tell = (st) => { const t = st.tunes, n = t.files.length;
      folder.textContent = t.folder ? `${t.folder} · ${n} song${n === 1 ? '' : 's'}` : 'no folder chosen'; folder.title = t.folder || ''; play.textContent = t.on ? 'Stop' : 'Play'; play.disabled = !t.folder || t.status === 'reading'; next.disabled = !t.on || n < 2; pick.disabled = t.status === 'reading';
      now.textContent = t.on ? `${bare(t.files[t.at])}, when you are in the hub` : t.why || ''; };
    let last = null; tell(home.state); musicOff = home.subscribe((st) => { if (st.tunes !== last) { last = st.tunes; tell(st); } }); if (home.state.tunes.status === 'unread') home.readTunes();
    return h('div', { class: 'picker hs-row' }, h('span', { id: 'hs-music-label' }, 'Your music'),
      h('div', {}, h('label', { class: 'ck dim' }, h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(100 * home.state.music), 'aria-labelledby': 'hs-music-label', 'data-k': 'music', oninput: (e) => home.setMusic(Number(e.target.value) / 100) }), ' the speakers that stand in the hub'),
        h('div', { class: 'hs-music' }, pick, ' ', play, ' ', next, ' ', folder), now));
  }

  // the assists profile: T-180's one assist set with his fuel usage and tyre wear, as CM's Assists preset
  function assistsCard(st) {
    if (!prof) return null;
    const a = prof.state.assists, now = driveAssists(drive);
    const read = a ? h('div', { class: 'hs-prof-read' },
      h('p', {}, `“${a.name}”: fuel usage ${a.fuel == null ? '—' : a.fuel + '×'}, tyre wear ${a.tyre == null ? '—' : a.tyre + '×'}.`),
      h('p', { class: 'dim' }, a.differs.length ? `T-180 races keep their own ${a.differs.map((k) => P.LABELS[k] || k).join(', ')}; this profile has ${a.differs.length === 1 ? 'it' : 'them'} otherwise.` : 'The rest is T-180\'s own set.'),
      drive && typeof drive.set === 'function' && (a.fuel != null || a.tyre != null)
        ? h('button', { onclick: () => { if (a.fuel != null) drive.set('fuelRate', a.fuel); if (a.tyre != null) drive.set('tyreWear', a.tyre); draw(s.state); } }, 'Use in Drive')
        : h('p', { class: 'dim' }, 'Set fuel usage and tyre wear in Drive.')) : null;
    return P.card(prof, 'assists', { h, why: profWhy(st), extra: h('div', {},
      h('p', { class: 'dim' }, `T-180 races send one assist set: ABS and traction control off, no stability control, ideal line, auto shifter or auto brake; auto clutch and auto-blip on. Only fuel usage and tyre wear are yours: now ${now.fuel}× and ${now.tyre}×, from Drive.`),
      read) });
  }

  function cmPane() {
    const rows = s.cmMirror(), pages = [...new Set(rows.map((r) => r.page))];
    return [
      h('div', { class: 'card' }, h('div', { class: 'lab' }, 'Content Manager\'s own settings'),
        h('p', { class: 'dim' }, 'These live in Content Manager and are shown here as it has them; change them there.'),
        h('button', { onclick: async () => { note.textContent = (await s.openCm()) || ''; } }, 'Open in Content Manager')),
      ...pages.map((p) => h('div', { class: 'card' }, h('div', { class: 'lab' }, p),
        h('div', { class: 'hs-ro' }, rows.filter((r) => r.page === p).map((r) => [h('span', {}, r.heading ? `${r.heading} · ${r.label}` : r.label), h('span', { class: 'dim' }, r.current || 'Content Manager\'s default')])))),
    ];
  }

  function acPane(st, title) {
    const g = s.groups().find((x) => x.title === title);
    const ro = s.mirror().filter((r) => r.title === title);
    const kind = PROFILE_OF[title];
    return [
      kind && prof ? P.card(prof, kind, { h, why: profWhy(st) }) : null,
      ...(g ? g.sections : []).map((sec) => h('div', { class: 'card' }, sec.heading ? h('div', { class: 'lab' }, sec.heading) : null,
        h('div', { class: 'pickers' }, sec.rows.map((it) => h('div', { class: 'picker hs-row' + (it.dirty ? ' hs-dirty' : '') }, h('span', {}, it.row.label), control(s, it, note)))))),
      ro.length ? h('div', { class: 'card' }, h('div', { class: 'lab' }, 'Set in Content Manager'),
        h('p', { class: 'dim' }, 'Shown for completeness; Content Manager works these out from more than one value, so the hub does not write them.'),
        h('div', { class: 'hs-ro' }, ro.map((r) => [h('span', {}, r.heading ? `${r.heading} · ${r.label}` : r.label), h('span', { class: 'dim' }, r.current || '—')])),
        h('button', { onclick: async () => { note.textContent = (await s.openCm()) || ''; } }, 'Open in Content Manager')) : null,
    ];
  }

  function draw(st) {
    const titles = [HUB, ...(mapCards ? [MAP] : []), ...s.groups().map((g) => g.title), CM];
    nav.replaceChildren(...titles.map((t) => h('button', { class: 'tab', 'aria-selected': t === tab ? 'true' : 'false', onclick: () => { tab = t; if (t === MAP) mapin.load(); draw(s.state); } }, t)));
    let pane;
    if (mapCards) mapCards.why(gfxWhy(st));
    if (tab === MAP) { body.replaceChildren(...(Object.keys(st.dirty).length ? [bar(st)] : []), mapCards.el); return; }
    if (st.status === 'loading' || st.status === 'idle') pane = [h('p', { class: 'dim' }, 'Reading Assetto Corsa\'s settings…')];
    else if (st.status === 'error') pane = [h('p', { class: 'dim' }, `Could not read the settings: ${st.error}`)];
    else pane = tab === HUB ? [hubPane(), assistsCard(st)] : tab === CM ? cmPane() : acPane(st, tab);
    body.replaceChildren(bar(st), ...pane);
  }

  s.subscribe(draw);
  if (prof) prof.subscribe(() => draw(s.state));
  draw(s.state);
  s.load();
  return s;
}

window.T180HubSettings = Object.assign(window.T180HubSettings || {}, { mount });
})();
