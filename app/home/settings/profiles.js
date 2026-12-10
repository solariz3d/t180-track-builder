// app/home/settings/profiles.js: SETTINGS PROFILES Content Manager also reads (L321, pane C): Save as profile and Load profile on the Settings
// page's Video, Audio and Controls tabs and an assists profile on its hub tab. The files and bytes are src-tauri/src/profiles.rs's, reached only
// through `invoke`:
//   profiles_list({ kind })                                  -> [{ name, file }]   kind 'video' | 'audio' | 'controls' | 'assists'
//   profiles_save({ kind, name, overwrite, stamp, fuel, tyre }) -> { file, backup, also }   fails 'exists: <name>' when one is there and !overwrite
//   profiles_load({ kind, file, stamp })                     -> { written: [{ file, backup }], unchanged: [file], assists: {…} | null }
// NEVER OVER ONE OF HIS WITHOUT ASKING: a save that meets a profile of that name stops at the save | cancel ask, and only Save sends overwrite.
// A load replaces AC's files, so it asks too (Load | Cancel); an assists profile writes nothing and does not ask.
//
//   const p = createProfilesController({ invoke, now, assistsNow, onLoaded })
//     assistsNow() -> { fuel, tyre }   the hub's own two assist values (Drive's fuel usage and tyre wear) for an assists save
//     onLoaded(kind, result)           after a load (the page re-reads the settings)
//   p.state   { lists: { kind: { status: 'idle'|'loading'|'ready'|'error', items, error } }, chosen: { kind: file }, busy, ask, note, bad,
//             noteKind (the card the note belongs to), assists: { name, fuel, tyre, differs } after an assists profile is read }
//   p.refresh(kind)  p.choose(kind, file)  p.setDraft(kind, text)  p.save(kind)  p.load(kind)  p.confirm()  p.cancel()  p.subscribe(fn)
//   card(p, kind, { h, why })   the card for one kind, drawn from p.state with the page's h(); `why` disables it with its reason
// node --test app/test/home-profiles.test.js
(function () {
'use strict';

const KINDS = {
  video: { label: 'video', files: 'cfg\\video.ini, system\\cfg\\graphics.ini and cfg\\oculus.ini', where: 'Content Manager\'s Video presets' },
  audio: { label: 'audio', files: 'cfg\\audio.ini', where: 'Content Manager\'s Audio presets' },
  controls: { label: 'controls', files: 'cfg\\controls.ini', where: 'Assetto Corsa\'s cfg\\controllers\\savedsetups' },
  assists: { label: 'assists', files: '', where: 'Content Manager\'s Quick Drive Assists presets' },
};
// the set every T-180 race sends (src-tauri/src/launch.rs assists_json); only fuel and tyre wear are the player's
const LOCKED = { IdealLine: false, AutoBlip: true, StabilityControl: 0, AutoBrake: false, AutoShifter: false, SlipSteam: 1, AutoClutch: true, Abs: 0,
  TractionControl: 0, VisualDamage: true, Damage: 100, TyreBlankets: false };
// the locked keys as the page names them
const LABELS = { IdealLine: 'ideal line', AutoBlip: 'auto-blip', StabilityControl: 'stability control', AutoBrake: 'auto brake', AutoShifter: 'auto shifter',
  SlipSteam: 'slipstream', AutoClutch: 'auto clutch', Abs: 'ABS', TractionControl: 'traction control', VisualDamage: 'visual damage', Damage: 'damage',
  TyreBlankets: 'tyre blankets' };
const BAK = 'the old one is kept beside it as .bak-t180h-…';

const pad = (n) => String(n).padStart(2, '0');
/** The backup stamp profiles.rs accepts: local time, yyyy-mm-dd_hhmmss (as settings/controller.js stampOf). */
const stampOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const msg = (e) => (e && e.message ? e.message : String(e));

function createProfilesController({ invoke, now = () => new Date(), assistsNow = () => ({ fuel: 1, tyre: 1 }), onLoaded = () => {} } = {}) {
  if (typeof invoke !== 'function') throw new Error('PROFILES_INVOKE: createProfilesController needs invoke(cmd, args)');
  const lists = {};
  for (const k of Object.keys(KINDS)) lists[k] = { status: 'idle', items: [], error: null };
  let state = { lists, chosen: {}, busy: false, ask: null, note: '', bad: false, noteKind: null, assists: null };
  const drafts = {};
  const subs = new Set();
  const put = (patch) => { state = { ...state, ...patch }; for (const fn of [...subs]) fn(state); return state; };
  const tell = (note, bad = false) => put({ note, bad });
  const known = (kind) => { if (!KINDS[kind]) throw new Error(`PROFILES_KIND: ${kind}`); return kind; };
  const nameOf = (kind, file) => { const it = state.lists[kind].items.find((x) => x.file === file); return it ? it.name : file; };

  async function refresh(kind) {
    known(kind);
    put({ lists: { ...state.lists, [kind]: { ...state.lists[kind], status: 'loading', error: null } } });
    try {
      const items = await invoke('profiles_list', { kind });
      const chosen = { ...state.chosen };
      if (!items.some((x) => x.file === chosen[kind])) chosen[kind] = items.length ? items[0].file : '';
      put({ lists: { ...state.lists, [kind]: { status: 'ready', items, error: null } }, chosen });
    } catch (e) {
      put({ lists: { ...state.lists, [kind]: { status: 'error', items: [], error: msg(e) } } });
    }
  }

  // one action at a time; the ask holds the next one
  async function run(fn) {
    if (state.busy) { tell('Wait for the last action to finish.'); return state; }
    put({ busy: true });
    try { await fn(); } catch (e) { put({ ask: null }); tell(msg(e), true); } finally { put({ busy: false }); }
    return state;
  }

  function savePayload(kind, name, overwrite) {
    const a = kind === 'assists' ? assistsNow() : null;
    return { kind, name, overwrite, stamp: stampOf(now()), fuel: a ? a.fuel : null, tyre: a ? a.tyre : null };
  }

  async function doSave(kind, name, overwrite) {
    try {
      const r = await invoke('profiles_save', savePayload(kind, name, overwrite));
      put({ ask: null });
      tell(`Saved “${name}” to ${KINDS[kind].where}${r && r.backup ? `; ${BAK}` : ''}.`);
      drafts[kind] = '';
      await refresh(kind);
    } catch (e) {
      const m = msg(e);
      if (!overwrite && m.startsWith('exists:')) {
        put({ ask: { type: 'overwrite', kind, name } });
        tell(`A ${KINDS[kind].label} profile named “${name}” is there already. Save over it? ${BAK[0].toUpperCase()}${BAK.slice(1)}.`);
        return;
      }
      throw e;
    }
  }

  async function doLoad(kind, file) {
    const r = await invoke('profiles_load', { kind, file, stamp: stampOf(now()) });
    put({ ask: null });
    const name = nameOf(kind, file);
    if (kind === 'assists') {
      const v = (r && r.assists) || {};
      const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);
      const differs = Object.keys(LOCKED).filter((k) => k in v && v[k] !== LOCKED[k]);
      put({ assists: { name, fuel: num(v.FuelConsumption), tyre: num(v.TyreWear), differs } });
      tell(`Read “${name}”.`);
    } else {
      const w = (r && r.written) || [];
      tell(w.length ? `Loaded “${name}”: wrote ${w.map((x) => x.file).join(', ')}; each old file is kept beside it as .bak-t180h-….`
        : `Loaded “${name}”: the files already held these settings, so nothing was written.`);
    }
    onLoaded(kind, r);
  }

  return {
    get state() { return state; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    refresh,
    /** the profile the Load button loads */
    choose(kind, file) { known(kind); put({ chosen: { ...state.chosen, [kind]: String(file || '') } }); },
    /** the name being typed: kept without a redraw, so the field keeps its focus */
    setDraft(kind, text) { known(kind); drafts[kind] = String(text || ''); },
    draft(kind) { return drafts[kind] || ''; },
    save(kind) {
      known(kind);
      put({ noteKind: kind });
      const name = (drafts[kind] || '').trim();
      if (!name) { tell('Give the profile a name first.'); return Promise.resolve(state); }
      return run(() => doSave(kind, name, false));
    },
    load(kind) {
      known(kind);
      put({ noteKind: kind });
      const file = state.chosen[kind];
      if (!file) { tell('No profile was chosen.'); return Promise.resolve(state); }
      if (kind === 'assists') return run(() => doLoad(kind, file));
      if (state.busy) { tell('Wait for the last action to finish.'); return Promise.resolve(state); }
      put({ ask: { type: 'load', kind, file } });
      tell(`Load “${nameOf(kind, file)}”? It replaces ${KINDS[kind].files}; each old file is kept beside it as .bak-t180h-….`);
      return Promise.resolve(state);
    },
    /** the ask's yes: Save (over the one that is there) or Load */
    confirm() {
      const a = state.ask;
      if (!a) return Promise.resolve(state);
      return run(() => (a.type === 'overwrite' ? doSave(a.kind, a.name, true) : doLoad(a.kind, a.file)));
    },
    cancel() { if (state.ask) { put({ ask: null }); tell('Nothing was changed.'); } return state; },
  };
}

/** One kind's card, drawn from p.state with the page's h(tag, attrs, ...kids). */
function card(p, kind, { h, why = '', extra = null } = {}) {
  const st = p.state, l = st.lists[kind], k = KINDS[kind];
  if (l.status === 'idle') Promise.resolve().then(() => p.refresh(kind));
  const asking = st.ask && st.ask.kind === kind ? st.ask : null;
  const off = !!why || st.busy;
  const sel = h('select', { 'aria-label': `${k.label} profile`, disabled: off || !l.items.length, onchange: (e) => p.choose(kind, e.target.value) },
    l.items.length ? l.items.map((x) => h('option', { value: x.file }, x.name)) : [h('option', { value: '' }, l.status === 'ready' ? 'none saved yet' : '…')]);
  sel.value = st.chosen[kind] || '';
  const input = h('input', { type: 'text', placeholder: 'profile name', maxlength: 100, value: p.draft(kind), 'aria-label': `new ${k.label} profile name`, disabled: off,
    oninput: (e) => p.setDraft(kind, e.target.value), onkeydown: (e) => { if (e.key === 'Enter') p.save(kind); } });
  return h('div', { class: 'card hs-prof', 'data-kind': kind },
    h('div', { class: 'lab' }, kind === 'assists' ? 'Assists profile' : 'Profiles'),
    h('p', { class: 'dim' }, `Saved in ${k.where}, ${kind === 'controls' ? 'where Content Manager lists them' : 'so Content Manager lists them too'}.`),
    why ? h('p', { class: 'dim' }, why) : null,
    h('div', { class: 'hs-prof-row' }, sel, h('button', { disabled: off || !st.chosen[kind], onclick: () => p.load(kind) }, kind === 'assists' ? 'Read profile' : 'Load profile')),
    h('div', { class: 'hs-prof-row' }, input, h('button', { disabled: off, onclick: () => p.save(kind) }, 'Save as profile')),
    l.error ? h('p', { class: 'hs-prof-note bad' }, `Could not list the profiles: ${l.error}`) : null,
    asking ? h('div', { class: 'hs-prof-ask', role: 'alertdialog', 'aria-label': asking.type === 'overwrite' ? 'save over it?' : 'load it?' },
      h('span', {}, st.note),
      h('button', { disabled: st.busy, onclick: () => p.confirm() }, asking.type === 'overwrite' ? 'Save' : 'Load'),
      h('button', { disabled: st.busy, onclick: () => p.cancel() }, 'Cancel')) : null,
    !asking && st.note && st.noteKind === kind ? h('p', { class: 'hs-prof-note' + (st.bad ? ' bad' : '') }, st.note) : null,
    extra);
}

const api = { createProfilesController, card, KINDS, LOCKED, LABELS, stampOf };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubProfiles = api;
})();
