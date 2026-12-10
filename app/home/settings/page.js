// app/home/settings/page.js: the hub's Settings page drawn from its controller (L318, pane E). Every word from a file goes in by textContent.
//   T180HubSettings.mount(el, { invoke, home })   draws into el; `home` is the Home controller (its Racing FX switch is the hub's own setting)
// Needs, loaded before it: settings/schema.js, settings/controller.js; and the hub's look (tokens.css, chrome.css, home.css for .tab .card .lab .dim).
// The order of the left column: the hub's own section, AC's pages in the schema's order, then Content Manager's own settings (read only).
(function () {
'use strict';

const HUB = 'The hub', CM = 'Content Manager';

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

function mount(el, { invoke, home } = {}) {
  const api = window.T180HubSettings, schema = window.T180HubSettingsSchema;
  const s = api.createSettingsController({ invoke, schema });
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

  function hubPane() {
    const fx = home && home.state ? !!home.state.fx : true;
    return h('div', { class: 'card' }, h('div', { class: 'lab' }, 'The hub'),
      h('div', { class: 'picker hs-row' }, h('span', {}, 'Racing FX'),
        h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: fx, disabled: !home, onchange: (e) => home && home.setFx(e.target.checked) }), ' start lights, wipes, sweeps and the tach')),
      h('p', { class: 'dim' }, 'The hub\'s look is the builder\'s Settings ▸ Theme. Custom Shaders Patch stays in Content Manager.'));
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
    return [
      ...(g ? g.sections : []).map((sec) => h('div', { class: 'card' }, sec.heading ? h('div', { class: 'lab' }, sec.heading) : null,
        h('div', { class: 'pickers' }, sec.rows.map((it) => h('div', { class: 'picker hs-row' + (it.dirty ? ' hs-dirty' : '') }, h('span', {}, it.row.label), control(s, it, note)))))),
      ro.length ? h('div', { class: 'card' }, h('div', { class: 'lab' }, 'Set in Content Manager'),
        h('p', { class: 'dim' }, 'Shown for completeness; Content Manager works these out from more than one value, so the hub does not write them.'),
        h('div', { class: 'hs-ro' }, ro.map((r) => [h('span', {}, r.heading ? `${r.heading} · ${r.label}` : r.label), h('span', { class: 'dim' }, r.current || '—')])),
        h('button', { onclick: async () => { note.textContent = (await s.openCm()) || ''; } }, 'Open in Content Manager')) : null,
    ];
  }

  function draw(st) {
    const titles = [HUB, ...s.groups().map((g) => g.title), CM];
    nav.replaceChildren(...titles.map((t) => h('button', { class: 'tab', 'aria-selected': t === tab ? 'true' : 'false', onclick: () => { tab = t; draw(s.state); } }, t)));
    let pane;
    if (st.status === 'loading' || st.status === 'idle') pane = [h('p', { class: 'dim' }, 'Reading Assetto Corsa\'s settings…')];
    else if (st.status === 'error') pane = [h('p', { class: 'dim' }, `Could not read the settings: ${st.error}`)];
    else pane = tab === HUB ? [hubPane()] : tab === CM ? cmPane() : acPane(st, tab);
    body.replaceChildren(bar(st), ...pane);
  }

  s.subscribe(draw);
  draw(s.state);
  s.load();
  return s;
}

window.T180HubSettings = Object.assign(window.T180HubSettings || {}, { mount });
})();
