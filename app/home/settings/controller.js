// app/home/settings/controller.js: the hub's Settings page (L318, pane E), its state and actions with NO DOM and no Tauri.
// node --test app/test/home-settings.test.js
//
// The rows are app/home/settings/schema.js (generated from CM's own source; see its head). The native side (src-tauri/src/settings.rs) is reached
// only through the `invoke` it is given:
//   settings_read()                      -> { files: { 'cfg/video.ini': { exists, values: { SECTION: { KEY: 'v' } }, error } }, languages: ['en', …],
//                                            docs_known, ac_known }
//   settings_write({ file, edits, stamp }) -> { file, backup }    edits [{ section, key, value }]; the file is backed up before it is written
//   settings_cm_values({ keys })         -> { key: 'v' }          Content Manager's own settings, READ ONLY (a key it lacks is at CM's default)
//   settings_open_cm()                   -> starts Content Manager, which owns everything the page only mirrors
// A row shows what the file holds, or the default CM would show when the key is not there. A change is held (dirty) until Save, which writes each
// changed file once, so a slider dragged across its range makes one backup, not fifty. A file whose write fails keeps its changes and its error.
//
//   const s = createSettingsController({ invoke, schema, now })
//   s.state                 { status: 'idle'|'loading'|'ready'|'error', error, files, languages, cm, dirty: { id: ui }, saving, saved: [{file, backup}],
//                             failed: { file: message } }   replaced, never mutated
//   s.subscribe(fn)         fn(state) after each change; returns the unsubscribe
//   s.load()                settings_read, then settings_cm_values for the mirror's keys
//   s.groups()              [{ title, sections: [{ heading, rows: [{ row, id, value, dirty }] }] }] in the schema's order
//   s.value(row)            the row's value as the page shows it (a bool, a number in the page's unit, a choice id, a language)
//   s.set(row, ui)          hold a change; -> null, or why it is refused (out of range, not a choice)
//   s.revert()              drop every held change
//   s.save()                write the held changes, one settings_write per file; -> { saved, failed }
//   s.mirror()              [{ title, heading, label, why, current }] the AC rows shown but not written (current: 'FILE [SEC] KEY = v' or '')
//   s.cmMirror()            [{ page, heading, label, current }] CM's own rows (current: its value, or '' for CM's default)
//   s.openCm()              settings_open_cm; -> null, or the error
// And for the Drive page (his 07:16, "the road temperature … like how I have my current setup in content manager"):
//   cmQuickDrive(text)      CM's own Quick Drive state, the value of Values.data's __QuickDrive_Main (read with settings_cm_values), as named
//                           fields, or null: { temperature, customRoadTemperature, roadTemperature, randomTemperature, time, weatherId, idealConditions }.
//                           The short names are CM's (Pages/Drive/QuickDrive.xaml.cs, SaveableData: crt, crtv, rte, ico). READ ONLY.
(function () {
'use strict';

const rowId = (r) => `${r.file}|${r.section}|${r.key}`;
const pad = (n) => String(n).padStart(2, '0');
/** The backup stamp: the page's local time, yyyy-mm-dd_hhmmss (settings.rs refuses any other form). */
const stampOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const errText = (e) => (e && e.message) || String(e);

/** What the file holds for a row, as the page shows it; undefined holds CM's default (the schema's `def`). CM reads a bool as "1" only. */
function fromIni(row, raw) {
  if (raw === undefined || raw === null) {
    if (row.kind === 'bool') return !!row.def;
    if (row.kind === 'choice') return row.choices.some((c) => c.v === String(row.def)) ? String(row.def) : row.choices[0].v;
    return row.def;
  }
  switch (row.kind) {
    case 'bool': { const on = String(raw).trim() === '1'; return row.invert ? !on : on; }
    case 'number': {
      const n = parseFloat(raw);
      if (!Number.isFinite(n)) return row.def;
      const v = n * (row.scale || 1);
      return row.int || row.scale === 100 ? Math.round(v) : v;
    }
    default: return String(raw);
  }
}

/** The ini text for a page value; throws why it is refused. */
function toIni(row, ui, languages) {
  switch (row.kind) {
    case 'bool': {
      if (typeof ui !== 'boolean') throw new Error('not on or off');
      return (row.invert ? !ui : ui) ? '1' : '0';
    }
    case 'number': {
      const n = typeof ui === 'number' ? ui : parseFloat(ui);
      if (!Number.isFinite(n)) throw new Error('not a number');
      if (row.min != null && n < row.min) throw new Error(`below ${row.min}`);
      if (row.max != null && n > row.max) throw new Error(`above ${row.max}`);
      const v = n / (row.scale || 1);
      return row.int ? String(Math.round(v)) : String(Number(v.toFixed(6)));
    }
    case 'choice': {
      if (!row.choices.some((c) => c.v === String(ui))) throw new Error('not one of its choices');
      return String(ui);
    }
    case 'language': {
      if (!(languages || []).includes(String(ui))) throw new Error('not a language Assetto Corsa has');
      return String(ui);
    }
    default: {
      const s = String(ui);
      if (/[\u0000-\u001f;[]|\/\//.test(s) || s.length > 256) throw new Error('a character an ini line cannot hold');
      return s;
    }
  }
}

function createSettingsController({ invoke, schema, now = () => new Date() } = {}) {
  if (!schema || !Array.isArray(schema.rows)) throw new Error('createSettingsController: no schema');
  let state = { status: 'idle', error: null, files: {}, languages: [], cm: {}, dirty: {}, saving: false, saved: [], failed: {} };
  const subs = new Set();
  const put = (patch) => { state = Object.freeze({ ...state, ...patch }); for (const fn of subs) fn(state); return state; };
  const call = async (cmd, args) => {
    if (typeof invoke !== 'function') throw new Error('the app is not connected (no native commands)');
    return invoke(cmd, args);
  };
  const raw = (file, section, key) => {
    const f = state.files[file];
    return f && f.values && f.values[section] ? f.values[section][key] : undefined;
  };
  const value = (row) => {
    const id = rowId(row);
    return Object.prototype.hasOwnProperty.call(state.dirty, id) ? state.dirty[id] : fromIni(row, raw(row.file, row.section, row.key));
  };

  return {
    get state() { return state; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },

    async load() {
      put({ status: 'loading', error: null });
      try {
        const r = await call('settings_read');
        put({ status: 'ready', files: (r && r.files) || {}, languages: (r && r.languages) || [], docsKnown: r ? r.docs_known !== false : false, acKnown: r ? r.ac_known !== false : false });
      } catch (e) { return put({ status: 'error', error: errText(e) }); }
      try {
        const keys = [...new Set((schema.cmOwn || []).map((c) => c.key))];
        if (keys.length) put({ cm: (await call('settings_cm_values', { keys })) || {} });
      } catch (e) { put({ cmError: errText(e) }); }
      return state;
    },

    groups() {
      const out = [];
      for (const row of schema.rows) {
        let g = out.find((x) => x.title === row.title);
        if (!g) out.push((g = { title: row.title, sections: [] }));
        let s = g.sections.find((x) => x.heading === row.heading);
        if (!s) g.sections.push((s = { heading: row.heading, rows: [] }));
        const id = rowId(row);
        s.rows.push({ row, id, value: value(row), dirty: Object.prototype.hasOwnProperty.call(state.dirty, id) });
      }
      return out;
    },

    value,

    set(row, ui) {
      try { toIni(row, ui, state.languages); } catch (e) { return errText(e); }
      const id = rowId(row), dirty = { ...state.dirty };
      const v = row.kind === 'number' ? Number(ui) : ui;
      if (v === fromIni(row, raw(row.file, row.section, row.key))) delete dirty[id]; else dirty[id] = v;
      put({ dirty });
      return null;
    },

    revert() { put({ dirty: {}, failed: {} }); },

    async save() {
      const byFile = new Map();
      for (const row of schema.rows) {
        const id = rowId(row);
        if (!Object.prototype.hasOwnProperty.call(state.dirty, id)) continue;
        if (!byFile.has(row.file)) byFile.set(row.file, []);
        byFile.get(row.file).push({ row, id, edit: { section: row.section, key: row.key, value: toIni(row, state.dirty[id], state.languages) } });
      }
      if (!byFile.size) return { saved: [], failed: {} };
      put({ saving: true });
      const stamp = stampOf(now()), saved = [], failed = {};
      const files = { ...state.files }, dirty = { ...state.dirty };
      for (const [file, list] of byFile) {
        try {
          const w = await call('settings_write', { file, edits: list.map((x) => x.edit), stamp });
          saved.push({ file, backup: (w && w.backup) || null });
          const f = files[file] || { exists: true, values: {} }, values = { ...(f.values || {}) };
          for (const { edit, id } of list) { values[edit.section] = { ...(values[edit.section] || {}), [edit.key]: edit.value }; delete dirty[id]; }
          files[file] = { ...f, exists: true, values };
        } catch (e) { failed[file] = errText(e); }
      }
      put({ saving: false, files, dirty, saved, failed });
      return { saved, failed };
    },

    mirror() {
      return (schema.readonly || []).map((r) => {
        const v = r.file && r.section && r.key ? raw(r.file, r.section, r.key) : undefined;
        return { title: r.title, heading: r.heading, label: r.label, why: r.why, current: v === undefined ? '' : `${r.file} [${r.section}] ${r.key} = ${v}` };
      });
    },

    cmMirror() {
      return (schema.cmOwn || []).map((c) => ({ page: c.page, heading: c.heading, label: c.label, current: state.cm[c.key] === undefined ? '' : String(state.cm[c.key]) }));
    },

    async openCm() {
      try { await call('settings_open_cm'); return null; } catch (e) { return errText(e); }
    },
  };
}

/** CM's Quick Drive state (the JSON CM keeps as __QuickDrive_Main) as named fields; null when it is not that. */
function cmQuickDrive(text) {
  let j;
  try { j = JSON.parse(text); } catch (e) { return null; }
  if (!j || typeof j !== 'object') return null;
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return {
    temperature: num(j.Temperature), customRoadTemperature: j.crt === true, roadTemperature: num(j.crtv), randomTemperature: j.rte === true,
    time: num(j.Time), weatherId: typeof j.WeatherId === 'string' ? j.WeatherId : null, idealConditions: j.ico === true,
  };
}

const api = { createSettingsController, fromIni, toIni, stampOf, rowId, cmQuickDrive };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubSettings = Object.assign(window.T180HubSettings || {}, api);
})();
