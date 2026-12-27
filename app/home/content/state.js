// app/home/content/state.js: the Content page's state and actions, with no DOM. The page is app/home/content/page.js; the reads are src-tauri/src/content.rs's.
// node --test app/test/home-content.test.js
//
//   const c = createContentController({ invoke, home })
//   c.state          { part, all, find, list, pages, note, skin, layout, shots, saved }
//   c.subscribe(fn)  fn(state) after each change; returns the unsubscribe
//   c.open()         the page is shown: the list is read (again), the part's own things too. What was there stays on show meanwhile
//   c.setPart('cars' | 'tracks' | 'shots') / setAll(bool) / setFind(text)
//   c.rows()         what the list shows: [{ head, count } | { item }], the T-180s first, then the other cars the hub knows, then the rest
//   c.count()        { shown, total } of the part's cars or tracks
//   c.pick(id) / step(n) / pickSkin(id) / pickLayout(id)
//   c.at()           the id chosen in this part, or null;  c.page() its page { status: 'reading' | 'done' | 'error', data, error } or null
//   c.hub(id)        whether the hub's own Drive page has this car or track, so that it can be chosen there
//   c.builderNames() the saved tracks of the builder this track folder can have come from
//
// NOTHING IS LEFT OUT IN SILENCE. The list opens on the T-180s; the foot says how many there are in all, and a search always looks through every one of them,
// whatever the switch says. Until content.rs has answered, the list is what the hub's own scan already knows, so the page never opens empty.
(function () {
'use strict';

const PARTS = Object.freeze(['cars', 'tracks', 'shots']);
const KINDS = Object.freeze([['t180', 'T-180'], ['proto', 'Protos'], ['novice', 'For beginners'], ['other', 'Everything else']]);
const str = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const wordsOf = (e) => (e && e.message ? String(e.message) : String(e));
const byName = (a, b) => (a.name || a.id).localeCompare(b.name || b.id, 'en', { sensitivity: 'base', numeric: true }) || a.id.localeCompare(b.id);

/** The folder a track saved under `name` is exported to: src/export/fromwords.js folderName, held equal by a test. */
function folderOf(name) {
  const slug = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  return `t180b_${slug || 'track'}`;
}
/** The saved names whose export is the folder `id`, its test export and the one with soft walls off included. */
function savedFor(id, names) { return names.filter((n) => { const f = folderOf(n); return id === f || id === `${f}_test` || id === `${f}_noblock`; }); }

/** Rows of the hub's own scan (controller.js), for the time until the whole list is there. */
function known(home) {
  const st = home.state, car = (kind) => (c) => ({ id: c.id, name: c.name, brand: c.brand || null, kind, trouble: null });
  return { cars: [...st.cars.flatMap((c) => (c.active ? [c, c.active] : [c])).map(car('t180')), ...st.protos.map(car('proto')), ...st.novices.map(car('novice'))],
    tracks: st.tracks.map((t) => ({ id: t.id, name: t.name, layouts: t.layouts.length, kind: 't180', ours: false, trouble: null })) };
}
function rowsOf(list, kindOk) {
  if (!Array.isArray(list)) throw new Error('the answer is not a list');
  return list.map((r) => { const id = r && str(r.id); if (!id) throw new Error('an entry has no folder'); return { ...r, id, name: str(r.name), kind: kindOk.includes(r.kind) ? r.kind : 'other', trouble: str(r.trouble) }; });
}

function createContentController({ invoke, home } = {}) {
  if (typeof invoke !== 'function') throw new Error('CONTENT_INVOKE: createContentController needs invoke(cmd, args)');
  if (!home || !home.state || typeof home.findCar !== 'function') throw new Error('CONTENT_HOME: createContentController needs the Home (controller.js)');
  let state = { part: 'cars', all: false, find: '', list: { status: 'idle', cars: null, tracks: null, error: null }, chosen: { cars: null, tracks: null }, pages: new Map(),
    skin: null, layout: null, shots: { status: 'idle', files: [], error: null }, saved: [] };
  const subs = new Set();
  const set = (patch) => { state = { ...state, ...patch }; for (const f of [...subs]) f(state); return state; };

  const listed = (part = state.part) => (part === 'shots' ? [] : state.list[part] || known(home)[part]);
  const at = () => (state.part === 'shots' ? null : state.chosen[state.part]);
  const key = (part, id) => `${part}/${id}`;
  const page = () => (at() ? state.pages.get(key(state.part, at())) || null : null);
  const hub = (id, part = state.part) => (part === 'cars' ? !!(home.findCar(id) || [...home.state.protos, ...home.state.novices].some((c) => c.id === id)) : home.state.tracks.some((t) => t.id === id));

  function matches() {
    const want = state.find.toLowerCase().split(/\s+/).filter(Boolean), all = listed();
    if (want.length) return all.filter((r) => { const text = `${r.name || ''} ${r.id} ${r.brand || ''}`.toLowerCase(); return want.every((w) => text.includes(w)); });
    return state.all ? all : all.filter((r) => r.kind !== 'other');
  }
  function rows() {
    const m = matches(), out = [];
    for (const [kind, head] of KINDS) {
      const these = m.filter((r) => r.kind === kind).sort(byName);
      if (these.length) out.push({ head, count: these.length }, ...these.map((item) => ({ item })));
    }
    return out;
  }
  const count = () => ({ shown: matches().length, total: listed().length });

  let ticket = 0;
  async function read(part, id) {
    const k = key(part, id), had = state.pages.get(k), mine = ++ticket;
    const put = (p) => { const pages = new Map(state.pages); pages.set(k, p); set({ pages }); };
    if (!had) put({ status: 'reading', data: null, error: null });
    try {
      const data = await invoke(part === 'cars' ? 'content_car' : 'content_track', { id });
      if (!data || data.id !== id) throw new Error('the answer is not this one');
      put({ status: 'done', data, error: null, mine });
    } catch (e) { put({ status: 'error', data: null, error: wordsOf(e) }); }
    return state;
  }
  function pick(id) {
    if (state.part === 'shots' || !listed().some((r) => r.id === id)) return Promise.resolve(state);
    if (at() === id && page() && page().status !== 'error') return Promise.resolve(state);
    set({ chosen: { ...state.chosen, [state.part]: id }, skin: null, layout: null });
    return read(state.part, id);
  }
  /** The row `n` further on in what the list shows; from nothing, or from one that is not shown, its first. */
  function step(n) {
    const items = rows().filter((r) => r.item).map((r) => r.item.id); if (!items.length) return Promise.resolve(state);
    const i = items.indexOf(at());
    return pick(items[i < 0 ? 0 : Math.max(0, Math.min(items.length - 1, i + n))]);
  }
  /** With nothing chosen: what Drive has chosen, else the first row. */
  function first() {
    if (state.part === 'shots' || at()) return Promise.resolve(state);
    const want = state.part === 'cars' ? home.driven().car : home.state.choice.track;
    return want && listed().some((r) => r.id === want) ? pick(want) : step(0);
  }

  let reading = null;
  function refresh() {
    if (reading) return reading;
    set({ list: { ...state.list, status: 'reading', error: null } });
    reading = (async () => {
      try {
        const r = await invoke('content_list');
        const kinds = KINDS.map((k) => k[0]), cars = rowsOf(r && r.cars, kinds), tracks = rowsOf(r && r.tracks, kinds), gone = (part, rows) => (rows.some((x) => x.id === state.chosen[part]) ? state.chosen[part] : null);
        set({ list: { status: 'done', cars, tracks, error: null }, chosen: { cars: gone('cars', cars), tracks: gone('tracks', tracks) } });
      } catch (e) { set({ list: { ...state.list, status: 'error', error: wordsOf(e) } }); } finally { reading = null; }
      // the chosen one is read again too: a skin may have come since
      return at() ? read(state.part, at()) : first();
    })();
    return reading;
  }
  async function readShots() {
    set({ shots: { ...state.shots, status: 'reading', error: null } });
    try {
      const m = await invoke('home_media');
      if (!m || !Array.isArray(m.screenshots)) throw new Error('the answer is not a list');
      return set({ shots: { status: 'done', files: m.screenshots.filter((f) => f && str(f.path)), error: null } });
    } catch (e) { return set({ shots: { ...state.shots, status: 'error', error: wordsOf(e) } }); }
  }
  /** The builder's saved tracks. Not to be had: none, and the track's page then offers no way into the builder. */
  async function readSaved() {
    let names = []; try { const r = await invoke('list_tracks'); names = Array.isArray(r) ? r : []; } catch (e) { console.warn(`the builder's saved tracks could not be read: ${wordsOf(e)}`); }
    return set({ saved: names.filter((n) => typeof n === 'string' && n.startsWith('eq-')).map((n) => n.slice(3)) });
  }
  function open() {
    if (state.part === 'shots') return readShots();
    first();
    return Promise.all([refresh(), state.part === 'tracks' ? readSaved() : null]).then(() => state);
  }
  function setPart(part) { if (!PARTS.includes(part) || part === state.part) return Promise.resolve(state); set({ part, find: '', skin: null, layout: null }); return open(); }

  return {
    get state() { return state; },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
    open, setPart, rows, count, pick, step, at, page, hub,
    setAll: (on) => set({ all: !!on }),
    setFind: (t) => set({ find: String(t == null ? '' : t) }),
    pickSkin: (id) => set({ skin: id }),
    pickLayout: (id) => set({ layout: id }),
    builderNames: () => { const p = page(); return state.part === 'tracks' && p && p.data && p.data.ours ? savedFor(p.data.id, state.saved) : []; },
  };
}

const api = { createContentController, folderOf, savedFor, PARTS };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof window !== 'undefined') window.T180HubContentState = api;
})();
