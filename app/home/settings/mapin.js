// app/home/settings/mapin.js: THE MAP LAID INTO ASSETTO CORSA, and A GRAPHICS PROFILE PUT ON BY ONE CLICK: two cards on the Settings page's own tab.
// The files are src-tauri/src/mapin.rs's and gfx.rs's, reached only through `invoke`:
//   map_state()                     -> { root, stands: [{ folder, name, version, bytes }], kept: [{ id, name, version, bytes, added }], source, healed }
//   map_pick()                      -> { file, name, version, folder, bytes, package } | null      the player picks a package; it is only read
//   map_lay({ file, again, stamp }) -> { name, version, bytes, on_drive, packed, to_pack, kept, added, seconds }   fails 'stands: <version>' when that very one is there
//   map_source_set({ url }), map_look() -> { name, version, bytes, sha256 }, map_fetch({ sha256, again, stamp }) as map_lay
//   map_progress() -> { busy, step, done, total }, map_stop(), map_put_back({ id, stamp }), map_remove_kept({ id })
//   graphics_state() -> { on, changed, profiles: [{ id, name, words, values, why_not }], patch }, graphics_on({ id, stamp }), graphics_off({ stamp }) -> { profile, changed }
// NOTHING BY ITSELF: a map is laid in, put back or removed only after a click and a yes that says what happens; a profile goes on, or off, at its one click.
//
//   const m = createMapController({ invoke, now, wait, onGraphics })      no DOM; m.state is replaced, never mutated
//   mount(m, { h }) -> { el, why(text) }      the two cards; they draw themselves, so how far a laying is does not redraw the page. why: profiles off, with its reason
// node --test app/test/home-mapin.test.js
(function () {
'use strict';

const STEPS = ['Fetching the map', 'Checking the package', 'Unpacking', 'Packing it on the drive', 'Reading it back', 'Putting it in its place'];
// said beside the profiles until graphics_profiles.json holds a first `ms`; then set it to ''
const UNTIMED = 'The values are a first choice. They are not yet timed on this map, so how many frames a profile costs you is not known.';
const pad = (n) => String(n).padStart(2, '0');
const stampOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
const msg = (e) => (e && e.message ? e.message : String(e));
const gb = (n) => (!n ? '0 GB' : n >= 1e8 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(0.1, n / 1e6).toFixed(1)} MB`);
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

function createMapController({ invoke, now = () => new Date(), wait = (ms) => new Promise((r) => setTimeout(r, ms)), onGraphics = () => {} } = {}) {
  if (typeof invoke !== 'function') throw new Error('MAPIN_INVOKE: createMapController needs invoke(cmd, args)');
  let state = { status: 'idle', error: null, map: null, gfx: null, gfxError: null, busy: false, far: null, ask: null, note: '', bad: false, gfxNote: '', gfxBad: false };
  const subs = new Set();
  const put = (patch) => { state = Object.freeze({ ...state, ...patch }); for (const fn of [...subs]) fn(state); return state; };
  const tell = (note, bad = false) => put({ note, bad });
  const stamp = () => stampOf(now());

  async function read() {
    try { put({ status: 'ready', error: null, map: await invoke('map_state', {}) }); } catch (e) { put({ status: 'error', error: msg(e) }); }
    try { put({ gfx: await invoke('graphics_state', {}), gfxError: null }); } catch (e) { put({ gfx: null, gfxError: msg(e) }); }
  }
  /** Ask how far it is until `over` says so. */
  async function follow(over) {
    while (!over()) {
      try { const far = await invoke('map_progress', {}); if (over()) break; put({ far: far.busy ? far : null }); if (!far.busy && over.loose) break; } catch (e) { put({ far: null }); if (over.loose) break; }
      await wait(250);
    }
  }
  async function run(fn) {
    if (state.busy) { tell('Wait for the last action to finish.'); return state; }
    put({ busy: true, ask: null });
    try { await fn(); } catch (e) { tell(msg(e), true); } finally { put({ busy: false, far: null }); }
    return state;
  }
  const laid = (r) => {
    const packed = r.packed === r.to_pack ? `it takes ${gb(r.on_drive)} on the drive` : r.packed ? `it takes ${gb(r.on_drive)} on the drive; ${many(r.to_pack - r.packed, 'file is', 'files are')} not packed there` : `it takes ${gb(r.on_drive)}; this drive could not pack it`;
    const old = r.kept ? ` The old map is kept below${r.added ? `, with ${many(r.added, 'file', 'files')} in it that you added or changed` : ''}.` : '';
    return `“${r.name}” ${r.version} is in Assetto Corsa: ${packed}. ${Math.round(r.seconds)} seconds.${old}`;
  };
  const lay = (cmd, args, ask) => run(async () => {
    tell('');
    let over = false;
    const following = follow(() => over);
    try {
      const r = await invoke(cmd, { ...args, stamp: stamp() });
      tell(laid(r));
    } catch (e) {
      const m = msg(e);
      if (!args.again && m.startsWith('stands:')) { put({ ask: { ...ask, again: true } }); return; }
      throw e;
    } finally { over = true; await following; await read(); }
  });

  return {
    get state() { return state; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    async load() {
      put({ status: 'loading' });
      await read();
      // a laying begun before the page was left goes on by itself: follow it to its end
      const far = await invoke('map_progress', {}).catch(() => null);
      if (far && far.busy && !state.busy) { put({ busy: true, far }); const loose = () => false; loose.loose = true; await follow(loose); put({ busy: false, far: null }); await read(); }
      return state;
    },
    pick: () => run(async () => { const p = await invoke('map_pick', {}); if (p) put({ ask: { type: 'lay', ...p }, note: '', bad: false }); }),
    setSource: (url) => run(async () => { const source = await invoke('map_source_set', { url }); put({ map: { ...state.map, source } }); tell(source ? 'The address is kept.' : 'No address is kept.'); }),
    look: () => run(async () => { const s = await invoke('map_look', {}); put({ ask: { type: 'fetch', ...s }, note: '', bad: false }); }),
    askBack(id) { put({ ask: { type: 'back', ...state.map.kept.find((k) => k.id === id) }, note: '', bad: false }); },
    askRemove(id) { put({ ask: { type: 'remove', ...state.map.kept.find((k) => k.id === id) }, note: '', bad: false }); },
    cancel() { if (state.ask) put({ ask: null, note: 'Nothing was changed.', bad: false }); return state; },
    /** the ask's yes */
    confirm() {
      const a = state.ask;
      if (!a) return Promise.resolve(state);
      if (a.type === 'lay') return lay('map_lay', { file: a.file, again: !!a.again }, a);
      if (a.type === 'fetch') return lay('map_fetch', { sha256: a.sha256, again: !!a.again }, a);
      if (a.type === 'back') return run(async () => { const other = await invoke('map_put_back', { id: a.id, stamp: stamp() }); await read(); tell(`“${a.name}” ${a.version} stands again${other ? '; the other one is kept in its turn' : ''}.`); });
      return run(async () => { await invoke('map_remove_kept', { id: a.id }); await read(); tell(`The kept map “${a.name}” ${a.version} is removed.`); });
    },
    stop: () => invoke('map_stop', {}),
    /** a profile's one click: on, or off when it is the one that is on */
    async graphics(id) {
      if (state.busy) return put({ gfxNote: 'Wait for the last action to finish.', gfxBad: false });
      const off = state.gfx && state.gfx.on === id;
      put({ busy: true, gfxNote: '', gfxBad: false });
      const name = (x) => { const p = state.gfx && state.gfx.profiles.find((q) => q.id === x); return p ? p.name : x; };
      try {
        if (off) {
          const r = await invoke('graphics_off', { stamp: stamp() });
          put({ gfxNote: r && r.changed.length ? `Your old settings are back. ${r.changed.join(', ')} had been changed since: what you set there yourself is left, and a copy is kept beside it as .bak-t180h-….` : 'Your old settings are back, just as they were.' });
        } else {
          const r = await invoke('graphics_on', { id, stamp: stamp() });
          put({ gfxNote: `${name(id)} is on: ${r.values} values in ${many(r.files.length, 'file', 'files')}. Your own settings are kept; click it again and they are back.` });
        }
        onGraphics();
      } catch (e) { put({ gfxNote: msg(e), gfxBad: true }); }
      try { put({ gfx: await invoke('graphics_state', {}), gfxError: null }); } catch (e) { put({ gfxError: msg(e) }); }
      return put({ busy: false });
    },
  };
}

function askWords(a, map) {
  const there = map && map.stands.find((s) => s.folder === a.folder);
  const old = there ? ` “${there.name}” ${there.version} stands there now; it is kept beside it until you remove it.` : '';
  if (a.again) return [`“${a.name}” ${a.version} is in Assetto Corsa already. Lay it in once more? The one that stands is kept.`, 'Lay it in again'];
  if (a.type === 'lay') return [`Lay “${a.name}” ${a.version} into Assetto Corsa? ${gb(a.bytes)}, five minutes at most; Assetto Corsa stays closed meanwhile.${old}`, 'Lay it in'];
  if (a.type === 'fetch') return [`Fetch “${a.name}” ${a.version} and lay it into Assetto Corsa? ${gb(a.bytes)} come over your line first. A map that stands there is kept beside it until you remove it.`, 'Fetch and lay in'];
  if (a.type === 'back') return [`Put “${a.name}” ${a.version} back in its place? The one that stands there now is kept in its turn.`, 'Put it back'];
  return [`Remove the kept map “${a.name}” ${a.version} for good? It frees up to ${gb(a.bytes)}${a.added ? `. ${many(a.added, 'file in it was', 'files in it were')} added or changed by you, and would go too` : ''}.`, 'Remove it'];
}

function mount(m, { h }) {
  const map = h('div', { class: 'card hs-map' }), gfx = h('div', { class: 'card hs-gfx' }), el = h('div', { class: 'hs-mapin' }, map, gfx);
  let why = '', draft = null, drawn = null, bar = null;

  function drawFar(st) {
    const f = st.far; if (!bar) return;
    const k = f && f.total ? Math.min(1, f.done / f.total) : 0, i = f ? STEPS.indexOf(f.step) : -1;
    bar.meter.value = k;
    bar.meter.setAttribute('aria-valuetext', f ? `${f.step}, ${Math.round(100 * k)} %` : 'starting');
    bar.words.textContent = i < 0 ? 'Starting…' : `${f.step}, step ${i || 1} of 5${i === 5 ? '' : `: ${gb(f.done)} of ${gb(f.total)}`}`;
    if (i === 0) bar.words.textContent = `${f.step}: ${gb(f.done)} of ${gb(f.total)}`;
  }
  function drawMap(st) {
    const s = st.map, off = st.busy || st.status !== 'ready'; bar = null;
    const kids = [h('div', { class: 'lab' }, 'The map in Assetto Corsa')];
    if (st.status === 'error') kids.push(h('p', { class: 'hs-prof-note bad' }, st.error));
    else if (!s) kids.push(h('p', { class: 'dim' }, 'Looking into Assetto Corsa…'));
    else kids.push(h('p', { 'data-k': 'map-stands' }, s.stands.length ? s.stands.map((x) => `“${x.name}” ${x.version} is in, ${gb(x.bytes)}.`).join(' ') : 'The map is not in yet.'),
      h('p', { class: 'dim' }, 'It comes as one package, from a file or from an address. It is checked before anything is written, and a map that stands there is kept.'));
    if (s && s.healed) kids.push(h('p', { class: 'dim' }, 'A laying that had been cut off was cleared away; the game is as it was before it.'));
    if (st.busy && st.far) {
      bar = { meter: h('progress', { max: 1, value: 0, 'aria-label': 'laying the map in' }), words: h('span', { class: 'dim', 'data-k': 'map-far' }) };
      kids.push(h('div', { class: 'hs-far' }, bar.meter, bar.words, h('button', { 'data-k': 'map-stop', onclick: () => m.stop() }, 'Stop')));
      drawFar(st);
    } else if (st.ask) {
      const [words, yes] = askWords(st.ask, s);
      kids.push(h('div', { class: 'hs-prof-ask', role: 'alertdialog', 'aria-label': yes }, h('span', {}, words), h('button', { 'data-k': 'map-yes', disabled: st.busy, onclick: () => m.confirm() }, yes), h('button', { disabled: st.busy, onclick: () => m.cancel() }, 'Cancel')));
    } else if (s) {
      const url = draft === null ? s.source : draft;
      kids.push(h('div', { class: 'hs-prof-row' }, h('span', { class: 'dim' }, 'A package on this machine'), h('button', { 'data-k': 'map-pick', disabled: off, onclick: () => m.pick() }, 'Lay in from a file…')),
        h('div', { class: 'hs-prof-row' }, h('input', { type: 'text', 'data-k': 'map-source', placeholder: 'https://… (none set)', value: url, 'aria-label': 'the address the map comes from', disabled: off, oninput: (e) => { draft = e.target.value; }, onchange: (e) => { draft = null; if (e.target.value.trim() !== s.source) m.setSource(e.target.value); } }),
          h('button', { 'data-k': 'map-fetch', disabled: off || !s.source, onclick: () => m.look() }, 'Look what is there')));
    }
    if (st.note) kids.push(h('p', { class: `hs-prof-note${st.bad ? ' bad' : ''}`, role: 'status' }, st.note));
    if (s && s.kept.length) kids.push(h('div', { class: 'lab hs-kept' }, 'Kept, out of the game\'s sight'), ...s.kept.map((k) => h('div', { class: 'hs-prof-row' },
      h('span', {}, `“${k.name}” ${k.version}`, h('span', { class: 'dim' }, `, kept ${k.id.split('__')[1].slice(0, 10)}`)),
      h('span', {}, h('button', { disabled: off || !!st.ask, onclick: () => m.askBack(k.id) }, 'Put back…'), ' ', h('button', { disabled: off || !!st.ask, onclick: () => m.askRemove(k.id) }, 'Remove…')))));
    map.replaceChildren(...kids);
  }
  function drawGfx(st) {
    const g = st.gfx, off = !!why || st.busy;
    gfx.replaceChildren(h('div', { class: 'lab' }, 'Graphics profile'),
      h('p', { class: 'dim' }, 'Made for the map. One click puts it on, one click brings your own settings back. Only graphics change: never the screen, a headset, a wheel, a pad or a camera.'),
      ...(UNTIMED ? [h('p', { 'data-k': 'gfx-untimed' }, UNTIMED)] : []),
      ...(why ? [h('p', { class: 'dim' }, why)] : []),
      ...(st.gfxError ? [h('p', { class: 'hs-prof-note bad' }, st.gfxError)] : []),
      ...(g ? g.profiles.map((p) => { const on = g.on === p.id; return h('div', { class: 'hs-prof-row hs-gfx-row' },
        h('button', { 'data-k': `gfx-${p.id}`, 'aria-pressed': on ? 'true' : 'false', disabled: off || (!on && !!p.why_not) || !p.values, onclick: () => m.graphics(p.id) }, on ? `${p.name}: take it off` : `Put ${p.name} on`),
        h('span', {}, p.words, p.why_not ? h('span', { class: 'dim' }, ` It ${p.why_not}.`) : null)); }) : []),
      ...(g && g.on && g.changed.length ? [h('p', { class: 'dim' }, `Changed since it was put on: ${g.changed.join(', ')}.`)] : []),
      ...(st.gfxNote ? [h('p', { class: `hs-prof-note${st.gfxBad ? ' bad' : ''}`, role: 'status' }, st.gfxNote)] : []));
  }
  function draw(st) {
    // only the numbers moved: the cards stay as they are, and a button keeps its focus
    if (bar && drawn && st.far && Object.keys(st).every((k) => k === 'far' || st[k] === drawn[k])) drawFar(st);
    else { drawMap(st); drawGfx(st); }
    drawn = st;
  }
  m.subscribe(draw);
  draw(m.state);
  return { el, why(text) { if (text !== why) { why = text; drawGfx(m.state); } } };
}

const api = { createMapController, mount, askWords, stampOf, STEPS, UNTIMED };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180HubMapIn = api;
})();
