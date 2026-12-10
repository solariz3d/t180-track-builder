// app/home/media/replays.js: Media ▸ Replays (L320, pane C), the hub's replay page as Content Manager's: list, Play, Keep replay, Rename, Delete,
// Show in Explorer. The files are src-tauri/src/replays.rs's to touch (its header says what each command does and what it refuses); this page only
// asks and draws. Every word from a file goes in by textContent.
//   createReplaysController({ invoke }) -> { state, subscribe(fn), refresh(), play(path), keep(path), rename(path, name), remove(path), show(path) }
//                                          no DOM: app/test/home-replays.test.js drives it with a stand-in invoke
//   T180HubReplays.mount(el, { invoke }) -> the controller, drawn into el
// AUTOSAVES ("temp", AC's own folder, in any case) are listed first, apart: AC replaces them as new ones come, and Keep replay moves one up into the
// replay folder, where it stays. Delete asks first and goes to the Recycle Bin, as CM's does. Play hands the file to Content Manager, which starts AC.
(function () {
'use strict';

const AUTOSAVE = 'temp';
const isAutosave = (r) => !!r && typeof r.category === 'string' && r.category.toLowerCase() === AUTOSAVE;

function errorOf(e) { return e && e.message ? e.message : String(e); }

function createReplaysController({ invoke } = {}) {
  if (typeof invoke !== 'function') throw new Error('REPLAYS: createReplaysController needs { invoke }');
  // status: idle | reading | done | error. busy: the path an action is running on (one at a time). note: the last action's words.
  let state = { status: 'idle', list: [], error: null, busy: null, note: null };
  const subs = new Set();
  const set = (patch) => { state = { ...state, ...patch }; for (const f of subs) f(state); return state; };

  async function refresh() {
    set({ status: 'reading', error: null });
    try {
      const list = await invoke('replays_list');
      if (!Array.isArray(list)) throw new Error('replays_list gave no list');
      return set({ status: 'done', list, error: null });
    } catch (e) { return set({ status: 'error', error: errorOf(e) }); }
  }

  // one action at a time; a second while one runs is refused in words, never queued
  async function act(path, cmd, args, done, reread) {
    if (state.busy) return set({ note: { ok: false, text: 'Wait for the last action to finish.' } });
    if (typeof path !== 'string' || !path) return set({ note: { ok: false, text: 'No replay was chosen.' } });
    set({ busy: path, note: null });
    try {
      const r = await invoke(cmd, { path, ...args });
      set({ busy: null, note: { ok: true, text: done(r) } });
    } catch (e) {
      set({ busy: null, note: { ok: false, text: errorOf(e) } });
    }
    if (reread) await refresh();
    return state;
  }
  const nameOf = (path) => { const r = state.list.find((x) => x.path === path); return r ? r.name : 'The replay'; };

  return {
    get state() { return state; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    refresh,
    play: (path) => act(path, 'replay_play', {}, () => `Content Manager is starting “${nameOf(path)}”.`, false),
    keep: (path) => act(path, 'replay_keep', {}, () => `“${nameOf(path)}” is kept: it is in your replays, where AC does not replace it.`, true),
    rename: (path, name) => act(path, 'replay_rename', { name: String(name == null ? '' : name) }, () => `Renamed to “${String(name).trim()}”.`, true),
    remove: (path) => act(path, 'replay_delete', {}, () => `“${nameOf(path)}” is in the Recycle Bin.`, true),
    show: (path) => act(path, 'replay_show', {}, () => '', false),
  };
}

const sizeText = (b) => !(b >= 0) ? '' : b >= 1024 * 1024 * 1024 ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
function whenText(ms) {
  if (!(ms > 0)) return '';
  const d = new Date(ms);
  return `${d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })} ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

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

function mount(el, { invoke } = {}) {
  const c = createReplaysController({ invoke });
  // the row being renamed or asked about (one at a time): { path, mode: 'rename' | 'delete' }
  let open = null;
  const ask = (path, mode) => { open = { path, mode }; draw(c.state); const f = el.querySelector('.rp-row.open input'); if (f) { f.focus(); f.select(); } };
  const close = () => { open = null; draw(c.state); };

  function row(r, st) {
    const busy = st.busy === r.path, lock = !!st.busy;
    const meta = [whenText(r.mtime), sizeText(r.size), r.category && !isAutosave(r) ? r.category : null].filter(Boolean).join(' · ');
    const here = open && open.path === r.path ? open.mode : null;
    let tail;
    if (here === 'rename') {
      const input = h('input', { type: 'text', value: r.name, 'aria-label': `new name for ${r.name}`, maxlength: 120,
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } } });
      const save = () => { open = null; c.rename(r.path, input.value); };
      tail = h('div', { class: 'rp-acts' }, input, h('button', { onclick: save }, 'Save name'), h('button', { onclick: close }, 'Cancel'));
    } else if (here === 'delete') {
      tail = h('div', { class: 'rp-acts' }, h('span', { class: 'rp-ask' }, 'Move it to the Recycle Bin?'),
        h('button', { class: 'rp-del', onclick: () => { open = null; c.remove(r.path); } }, 'Delete'), h('button', { onclick: close }, 'Cancel'));
    } else {
      tail = h('div', { class: 'rp-acts' },
        h('button', { class: 'rp-play', disabled: lock, onclick: () => c.play(r.path), title: 'Content Manager plays it in Assetto Corsa' }, 'Play'),
        isAutosave(r) ? h('button', { class: 'rp-keep', disabled: lock, onclick: () => c.keep(r.path), title: 'move it into your replays, where AC does not replace it' }, 'Keep replay') : null,
        h('button', { disabled: lock, onclick: () => ask(r.path, 'rename') }, 'Rename'),
        h('button', { disabled: lock, onclick: () => ask(r.path, 'delete') }, 'Delete'),
        h('button', { disabled: lock, onclick: () => c.show(r.path), title: 'open its folder in Explorer' }, 'Show in Explorer'));
    }
    return h('li', { class: `rp-row${here ? ' open' : ''}${busy ? ' busy' : ''}`, 'data-path': r.path },
      h('div', { class: 'rp-name' }, h('span', { class: 'disp' }, r.name), h('span', { class: 'dim' }, meta)), tail);
  }

  function group(title, hint, rows, st) {
    if (!rows.length) return null;
    return h('section', { class: 'rp-group' }, h('div', { class: 'lab' }, `${title} · ${rows.length}`), hint ? h('p', { class: 'dim rp-hint' }, hint) : null,
      h('ul', { class: 'rp-list' }, rows.map((r) => row(r, st))));
  }

  function draw(st) {
    const autos = st.list.filter(isAutosave), kept = st.list.filter((r) => !isAutosave(r));
    if (open && !st.list.some((r) => r.path === open.path)) open = null;
    const words = st.status === 'reading' && !st.list.length ? 'Reading your replays…'
      : st.status === 'error' ? `The replays were not read: ${st.error}`
      : st.status === 'done' && !st.list.length ? 'No replays in Documents\\Assetto Corsa\\replay.'
      : `${st.list.length} replay${st.list.length === 1 ? '' : 's'}`;
    const note = st.note && st.note.text ? h('p', { class: `rp-note${st.note.ok ? '' : ' bad'}`, role: 'status' }, st.note.text) : null;
    el.replaceChildren(h('div', { class: 'rp' },
      h('div', { class: 'card rp-head' },
        h('div', {}, h('div', { class: 'lab' }, 'Media'), h('span', { class: 'disp big' }, 'Replays')),
        h('span', { class: 'dim rp-count' }, words),
        h('button', { disabled: st.status === 'reading' || !!st.busy, onclick: () => c.refresh() }, 'Refresh'),
        note),
      group('Autosaves', 'AC replaces these as new ones come. Keep replay saves one for good.', autos, st),
      group('Your replays', null, kept, st)));
  }

  c.subscribe(draw);
  draw(c.state);
  c.refresh();
  return c;
}

const api = { createReplaysController, isAutosave, sizeText, mount };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.T180HubReplays = api;
})();
