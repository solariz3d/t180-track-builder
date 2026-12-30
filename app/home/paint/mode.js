// app/home/paint/mode.js: THE PAINT MODE. The hub's panels rise away, a few tools with their names come in at the left, and the car that stands there is painted:
// pick, and it lies on the car under the mouse; click, and it is stuck on; then its handles are on the car. Loaded when it is first entered, so the hub opens without it.
//
//   mountPaintMode({ doc, layer, head, home, world, invoke, setMode, nav, closer, askChoice }) -> { enter(), leave(), isOpen(), closeAsk(), save(), lost(), keep() }
//     layer: the element over the stage; head: the page's header, which gets the mode's bar; world(): the world's element that stands now
//
// WHO DOES WHAT. The car, its dress, the camera and how a graphic lies on the body: world/painting.js. What is on the car, every step back, the skin's files: the worker (worker.js, job.js).
// Here: the hand, the tools and what is said. Beside this file: words.js (all that is said), exact.js (the exact drag), fields.js (the strip's controls), rows.js (the list), menu.js, sheet.js (the
// brush), designs.js (a graphic flat), library.js (what was saved for any car). Nothing here holds a picture of its own of what is on the car: it asks (S.state is the worker's last word).
//
// A GRAPHIC IS TWO THINGS: its design, flat and without a car, and its lie, where it is on this one: { at, n, up, turn, sx, sy, mirror, edge, way, eye }. Whatever moves it writes a new lie, shows it
// (P.held) and, when the hand lets go, has it laid there once more (P.lay, the same sum) and gives that to the worker.
'use strict';

const D = require('./designs.js'), { sendFiles } = require('../../lib/nativefiles.js'), { makeFields, COLOURS } = require('./fields.js'), { makeValue, makeHand } = require('./exact.js'), { createLibrary } = require('./library.js');
const { TOOL, FINISH, NAME, HINT, hintFor, menuFor } = require('./words.js'), { openMenu, closeMenu } = require('./menu.js'), { createRows } = require('./rows.js'), { createSheet, SIDE } = require('./sheet.js');

const N = {   // CSS pixels, metres on the car, milliseconds, degrees
  design: { size: 0.5, number: 0.45, min: 0.01, max: 8, wheel: 1.06, turn: 5 }, handles: { dot: 12, out: 14, bent: 0.14 }, brush: { size: 0.06, min: 0.001, max: 0.5, spread: 1.2, least: 0.12, most: 1.6 },
  slip: 5, name: 40, picture: { side: 2048, letters: 900000 }, sent: 12e6, flat: 2048, twist: [0.72, 0.8], reach: 0.3, typed: 600, said: 3500,   // sent: bytes written to the card in one frame at most; twist: how level a panel must be for a graphic to stand upright to the eye there, coming and going
};
const ICON = {
  colour: 'M13 2 C13 2 5 11 5 16.5 A8 8 0 0 0 21 16.5 C21 11 13 2 13 2 Z', shapes: 'M3 16 L10 4 L17 16 Z M15 12 h9 v10 h-12 v-4 h6 Z', text: 'M4 4 H22 V9 H19.5 V7 H14.6 V20 H17 V22.5 H9 V20 H11.4 V7 H6.5 V9 H4 Z', number: 'M13 2 A11 11 0 1 0 13 24 A11 11 0 1 0 13 2 Z M9 7.5 H18 V9.6 L13.6 19 H10.8 L15 10 H9 Z', brush: 'M22 2 C23.5 3.5 23.5 4.5 22.5 6 L14 16 L10.5 12.5 L20 3 C20.8 2.2 21.3 1.8 22 2 Z M9 14 L12.4 17.4 C12.4 21.5 9 23.8 3 23 C5.5 21.5 4.5 19.5 5.4 17 C6 15.3 7.4 14.2 9 14 Z', picture: 'M2 4 H24 V22 H2 Z M4.5 19.5 H21.5 L16 11.5 L12.2 16.4 L9.6 13.6 Z M8 7 A2.2 2.2 0 1 0 8 11.4 A2.2 2.2 0 1 0 8 7 Z', parts: 'M13 3 A10 10 0 1 0 13 23 A10 10 0 1 0 13 3 Z M13 9 A4 4 0 1 1 13 17 A4 4 0 1 1 13 9 Z',
  designs: 'M3 3 H12 V12 H3 Z M14.5 3 H23.5 V12 H14.5 Z M3 14.5 H12 V23.5 H3 Z M19 13.8 L20.6 17.2 L24.2 17.6 L21.5 20 L22.3 23.6 L19 21.8 L15.7 23.6 L16.5 20 L13.8 17.6 L17.4 17.2 Z', near: 'M12 3 H14.6 V11.6 H23 V14.2 H14.6 V23 H12 V14.2 H3 V11.6 H12 Z', far: 'M3 11.6 H23 V14.2 H3 Z',
};
const GLYPH = { size: 'M-5 5 L5 -5 M0 -5 L5 -5 L5 0 M-5 0 L-5 5 L0 5', turn: 'M5 -1 A5.4 5.4 0 1 0 3.6 4 M5.6 -5.4 L5.2 -0.8 L0.8 -1.6', mirror: 'M0 -6 L0 6 M-2.5 -4 L-6 4 L-2.5 4 Z M2.5 -4 L6 4 L2.5 4 Z', del: 'M-4 -4 L4 4 M4 -4 L-4 4' };
const HANDLE = { mirror: 'On the other side too', turn: 'Turn', size: 'Size', del: 'Remove', wide: 'Stretch it wide', high: 'Stretch it high' }, KEYS = { r: 'turn', s: 'size', w: 'stretch' };
const ASK = [{ label: "Don't save", value: 'discard', kind: 'quiet' }, { label: 'Cancel', value: 'cancel' }, { label: 'Save', value: 'save', kind: 'main', default: true }];
const INSIDE = new Set(['steering wheel', 'cockpit']);   // the parts that are looked at through glass (src/paint/parts.js)
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => add(a, b, -1);
/** What of a part a colour can be put on (src/paint/parts.js looks, as the worker answers them). */
const takers = (looks) => looks.filter((l) => l.takes);
/** A part's THINGS, what a person would want in a colour of its own: the pipes and the turbine of an engine. Of one or more looks, which take their colour together. */
const thingsOf = (p) => { const by = new Map(); for (const l of p.looks) { const k = l.thing || l.key; if (!by.has(k)) by.set(k, { key: k, word: l.thingWord || p.word, looks: [] }); by.get(k).looks.push(l); } return [...by.values()]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); }, along = (v, n) => add(v, n, -dot(v, n));
/** Which way is up for a graphic on a panel that looks along n. On a standing panel: up. On a level one: away from the eye, square to the car. `was`: the level one it had, so that it does not flicker between the two. */
function upFor(n, view, was = false) {
  const level = Math.abs(n[1]) > (was ? N.twist[0] : N.twist[1]); if (!level) return { up: unit(along([0, 1, 0], n)), level };
  const f = along(view.up, n), a = Math.abs(f[2]) >= Math.abs(f[0]) ? [0, 0, Math.sign(f[2]) || 1] : [Math.sign(f[0]) || 1, 0, 0]; return { up: unit(along(a, n)), level };
}
/** The same graphic on another spot of the body: what was up goes along with it. */
const carried = (up, n) => { const u = along(up, n); return Math.hypot(...u) > 0.05 ? unit(u) : unit(along(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1], n)); };
/** Its own right and up on the body, turned as it is. */
function frameOn(lie) { const u = unit(along(lie.up, lie.n)), r = cross(u, lie.n), c = Math.cos(lie.turn), s = Math.sin(lie.turn); return { right: add(r.map((v) => v * c), u, s), up: add(u.map((v) => v * c), r, -s) }; }
const flatLie = () => ({ at: null, n: null, up: null, turn: 0, sx: 1, sy: 1, mirror: false, edge: 'over', way: 'laid', eye: null });
/** What a place is told by: the two ways along the car that the body there does not look into. */
const AXES = [['across', 'Across', 0], ['up', 'Up', 1], ['along', 'Along', 2]], sideOf = (n) => { let k = 0; for (let i = 1; i < 3; i++) if (Math.abs(n[i]) > Math.abs(n[k]) + 1e-6) k = i; return k; };

function mountPaintMode({ doc, layer, head, home, world, invoke, setMode, nav, closer, askChoice, log = (m) => { try { console.error(m); } catch (e) { /* nowhere */ } } }) {
  if (!doc || !layer || !head || !home || typeof world !== 'function' || typeof invoke !== 'function') throw new Error('PAINT_MOUNT: the mode needs its document, its layer, the header, the hub, its world and the native side');
  const win = doc.defaultView, el = (t, p = {}, ...kids) => { const e = Object.assign(doc.createElement(t), p); e.append(...kids); return e; }, $ = (s) => layer.querySelector(s) || bar.querySelector(s);
  // ---- the page's pieces ----
  const slab = el('button', { type: 'button', className: 'pt-slab', textContent: 'HUB', title: 'back to the hub; it asks first if the skin has changes that are not saved' }), name = el('input', { type: 'text', id: 'pt-name', maxLength: N.name, title: "the skin's name" });
  name.setAttribute('aria-label', "the skin's name"); const state = el('span', { className: 'dim', id: 'pt-state' }), shownCar = el('span', { className: 'disp', id: 'pt-car' });
  const gap = el('span', { className: 'pt-gap' }); gap.setAttribute('data-tauri-drag-region', '');
  const bar = el('div', { id: 'paint-bar', hidden: true }, slab, shownCar, name, state, gap, el('button', { type: 'button', id: 'pt-undo', textContent: 'Undo', title: 'Ctrl+Z' }), el('button', { type: 'button', id: 'pt-redo', textContent: 'Redo', title: 'Ctrl+Y' }), el('button', { type: 'button', id: 'pt-save', textContent: 'Save', title: 'Ctrl+S' }));
  head.append(bar);
  const SV = 'http://www.w3.org/2000/svg', sv = (t, a) => { const e = doc.createElementNS(SV, t); for (const k in a) e.setAttribute(k, a[k]); return e; }, pane = el('div', { id: 'pt-pane' }), svg = sv('svg', { id: 'pt-over' });
  const say = el('p', { id: 'pt-say' }), words = el('div', { id: 'pt-parts', hidden: true }), tip = el('span', { id: 'pt-tip', hidden: true }), strip = el('div', { id: 'pt-strip' }), list = el('div', { id: 'pt-layers' }), file = el('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true }); say.setAttribute('role', 'status');
  layer.replaceChildren(pane, svg, el('div', { id: 'pt-tools' }), words, list, el('div', { id: 'pt-foot' }, say, strip), tip, file); words.setAttribute('role', 'group'); words.setAttribute('aria-label', 'the parts of the car'); list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'the graphics on the car');

  // ---- what is going on ----
  let P = null, worker = null, asks = new Map(), askId = 0, open = false, entering = null, S = null, stash = null, raf = 0, going = null;
  const fresh = () => ({ car: null, from: '', takes: null, parts: [], pictures: [], state: { layers: [], base: null, parts: {}, undo: false, redo: false, dirty: false }, tool: null, held: null, picked: [], adding: false, part: null, thing: null, over: null, mouse: null, hit: null, on: null, col: COLOURS[0], brushCol: COLOURS[4], brush: N.brush.size, brushMirror: false, rub: false, size: N.design.size, keep: true, text: 'SPEED', number: '7', clip: null, saved: null, saving: null, words: '', busy: 0 });
  let told = '', toldAt = 0; const sayIt = (t) => { told = t || ''; toldAt = win.performance.now(); say.textContent = told; };   // said once; the next thing the hand does puts the line of what it can do there again
  const failed = (e) => { const m = String((e && e.message) || e); log(`paint: ${e && e.stack ? e.stack : e}`); sayIt(m); };
  const layerOf = (id) => S.state.layers.find((l) => l.id === id) || null, picked = () => S.picked.map(layerOf).filter(Boolean), one = () => (S.picked.length === 1 ? layerOf(S.picked[0]) : null), partOf = (k) => S.parts.find((p) => p.key === k) || null, body = () => S.parts.find((p) => p.body) || null, looksOf = (p, thing = null) => (thing && thingsOf(p).find((t) => t.key === thing) || p).looks;
  const ownsOf = (l) => (l.kind === 'group' ? l.layers.flatMap(ownsOf) : [l.id]), rowOf = (id) => S.state.layers.find((l) => ownsOf(l).includes(id)) || null;   // several merged: the row that holds a single graphic
  const F = makeFields({ doc, win, failed, scrubs: (on) => { scrubbing = on; hint(); } }), { row, label, button, colours, choice, slider, finishes, number } = F, hand = makeHand({ win }), sheet = createSheet({ doc, D }), library = createLibrary({ invoke }); let scrubbing = false, shelf = [];
  function hint() { if (!open || S.takes === null || S.saving !== null) return; const t = hintFor({ tool: S.tool, held: S.held, over: !!(S.held && S.held.lie.at), stencil: S.held && S.held.stencil, through: !!(sheet.now() && sheet.now().film), scrub: scrubbing || !!turning, adding: S.adding, picked: picked(), layers: S.state.layers.length, designs: shelf.length }); if (told && win.performance.now() - toldAt < N.said) return; if (told || say.textContent !== t) { told = ''; say.textContent = t; } }

  // ---- the worker, and what it says to the card ----
  function begin() {
    worker = new win.Worker(new URL('paint/worker.js', win.location.href)); worker.onerror = (e) => { const err = new Error(`the painter's worker stopped: ${e.message || 'no message'}`); for (const a of asks.values()) a.rej(err); asks.clear(); failed(err); };
    worker.onmessage = async (e) => { const m = e.data;
      if (m.told !== undefined) { if (S && S.saving !== null) { S.saving = m.told; barNow(); } return; }
      if (m.ask) { try { const out = m.what === 'files' ? await sendFiles(invoke, m.cmd, m.head, m.files) : await invoke(m.cmd, m.args); worker.postMessage({ answer: m.ask, ok: true, out }); } catch (err) { worker.postMessage({ answer: m.ask, ok: false, out: String((err && err.message) || err) }); } return; }
      const a = asks.get(m.id); asks.delete(m.id); if (a) (m.ok ? a.res(m.out) : a.rej(new Error(m.message))); };
  }
  const run = (what, args = [], give = []) => new Promise((res, rej) => { const id = ++askId; asks.set(id, { res, rej }); worker.postMessage({ id, do: what, args }, give); });
  const frames = () => new Promise((r) => win.requestAnimationFrame(r));
  let writing = Promise.resolve();   // one answer's squares after another's: they lie on one another
  function toCard(pieces) { return (writing = writing.then(async () => { let n = 0; for (const p of pieces || []) { if (n && n + p.data.length > N.sent) { n = 0; await frames(); } if (!P) return; P.write(p); n += p.data.length; } })); }
  /** The graphics as the card was last given them: id -> the worker's entry. Those in `away` are not shown: one is in the hand, or being painted. */
  const stuck = new Map(), away = new Set();
  function stick(entries, feel) { const now = []; for (const s of entries || []) { if (s.gone) stuck.delete(s.id); else stuck.set(s.id, s); if (!away.has(s.id)) now.push(s); } if (P && now.length) P.stickers(now, feel); }
  const hideOn = (ids) => { const now = ids.filter((id) => !away.has(id)); for (const id of now) away.add(id); if (P && now.length) P.stickers(now.map((id) => ({ id, gone: true }))); };
  const showOn = (ids) => { const now = ids.filter((id) => away.delete(id) && stuck.has(id)); if (P && now.length) P.stickers(now.map((id) => stuck.get(id))); };
  /** An edit: what the worker says of it is shown whole, the picture first. */
  async function edit(what, args, feel) { S.busy++; try { const r = await run(what, args); await toCard(r.pieces); stick(r.stickers, feel); took(r); return r; } finally { S.busy--; } }
  function took(r) { if (!open || !r.state) return; S.state = r.state; S.picked = S.picked.filter(layerOf); looks(); follow(); refresh(); }
  /** The newest wish of a kind alone is done: a slider and a colour field ask faster than they can be answered. */
  const wishes = new Map(); async function wish(kind, f) { const had = wishes.has(kind); wishes.set(kind, f); if (had) return; while (wishes.get(kind)) { const g = wishes.get(kind); wishes.set(kind, null); try { await g(); } catch (e) { failed(e); } } wishes.delete(kind); }
  function looks() {   // the colours and finishes: a number each for the card
    for (const p of S.parts) for (const l of p.looks) { P.tint(l.key, l.takes ? colourOf(p, l) : null, { whole: l.whole, full: l.full }); P.finish(l.key, (S.state.parts[l.key] || {}).finish || null, S.kept); } }
  /** The colour a look has been given: its own, or the body's. */
  const colourOf = (p, l) => (S.state.parts[l.key] || {}).colour || (p.body && S.state.base) || null;
  /** The car's looks to the card, a dress each; then the pictures they stand on. -> when it stands in them. */
  function dress() { const made = P.looks(S.parts.flatMap((p) => p.looks)); P.sheets(S.pictures); for (const b of S.base || []) P.ground(b); return made; }

  // ---- in ----
  async function enter() {
    if (open) return entering;
    open = true; S = stash && stash.S ? stash.S : fresh(); setMode('paint'); layer.hidden = false; bar.hidden = false; void layer.offsetWidth; doc.body.dataset.paint = 'in'; const again = !!stash; if (!again) refresh(); sayIt('');
    return (entering = (async () => {
      try {
        const w = world(); if (!w || typeof w.paint !== 'function') throw new Error('Paint needs the hub to stand, and it does not yet');
        await going; P = await w.paint(); if (!open) { const p = P; P = null; p.leave(null).catch(() => null); return; }   // (going: the camera on its way home from the last time)
        raf = win.requestAnimationFrame(frame); const st = home.state, c = [...st.protos, ...st.novices].find((x) => x.id === P.car) || home.findCar(P.car); shownCar.textContent = c ? c.name : P.car;
        if (again && stash.car === P.car && stash.skin === P.skin) { stash = null; await dress(); const r = await run('all'); await toCard(r.pieces); stuck.clear(); stick(r.stickers); S.takes = S.pictures.length > 0; took(r); sayIt('Your work is as you left it.'); return; }
        if (again) { stash = null; worker.terminate(); worker = null; S = fresh(); }
        S.car = P.car; S.from = P.skin || ''; const names = c ? c.skins.map((s) => s.name.toLowerCase()) : []; let k = 1; while (names.includes(`my skin ${k}`)) k++; name.value = `My skin ${k}`; sayIt('Reading the car…'); refresh();
        if (!worker) begin(); const list = await P.listing(), own = [], mine = (list.skins && list.skins[S.from]) || [];
        for (const f of mine) if (/\.(dds|png|jpe?g)$/i.test(f)) own.push(f);
        const read = async (f) => new Uint8Array(await P.read(f)), [kept, kn5, ...skin] = await Promise.all([keptOf(), read(list.kn5), ...own.map(async (f) => ({ name: f.split(/[\\/]/).pop(), bytes: await read(f) }))]);   // side by side: each piece of a file waits for the page's turn
        let r = await run('open', [{ kn5, own: skin, ...(kept ? { layers: kept } : {}) }], [kn5.buffer, ...new Set(skin.map((s) => s.bytes.buffer))]);
        if (r.need) { const decoded = []; for (const n of r.need) decoded.push(await P.points(n)); r = await run('open', [{ decoded }], decoded.map((d) => d.rgba.buffer)); }
        if (!open) return; S.takes = r.takes; S.kept = !!kept; S.parts = r.parts; S.pictures = r.pictures; S.base = r.base;
        const made = dress(), slow = win.setTimeout(() => sayIt('Making the paint ready. This can take a few seconds more.'), 1500); try { await made; await (P && P.laid); } finally { win.clearTimeout(slow); } await toCard(r.pieces); stuck.clear(); away.clear(); stick(r.stickers); for (const l of r.state.layers) { const d = l.design || l.data; if (d) await D.ready(d).catch(() => null); } shelfNow().then(refresh, (e) => log(`paint: my designs were not read: ${e && e.message ? e.message : e}`));
        took(r); told = ''; refresh();
      } catch (e) { const m = String((e && e.message) || e); failed(e); if (!P) { await wait(1800); if (open) { exit(); const t = doc.querySelector('#scan-words'); if (t) { t.textContent = `Paint did not open: ${m}`; t.title = m; } } } }
    })());
  }
  const wait = (ms) => new Promise((r) => win.setTimeout(r, ms));
  async function keptOf() { try { const all = await invoke('skin_kept', { car: P.dir }); if (!all.some((k) => k.folder === S.from && k.there !== false)) return null; return new Uint8Array(await invoke('skin_layers', { car: P.dir, folder: S.from })); } catch (e) { log(`paint: the kept layers were not read: ${e && e.message ? e.message : e}`); return null; } }

  // ---- a graphic that is changed, by whatever: shown at once, and given to the worker when the hand lets go ----
  let live = null, turning = null;   // live: { id, ids, design, lie }: one that lies on the car and is being changed; turning: the key, or the handle, that is held
  /** What the strip, the keys and the handles are about: the one in the hand, or the one that is chosen. */
  const target = () => { if (S.held) return S.held; if (live) return live; const l = one(); return l && l.lie && l.design ? (put1 && put1.id === l.id ? { ...l, design: put1.design, lie: put1.lie } : l) : null; };
  let put1 = null;   // one the worker is just being given: what is asked of it meanwhile starts from there
  const inHand = (design, lie) => { Promise.resolve(P.held(design, lie)).catch(failed); };
  function liven(l) { if (live && live.id === l.id) return live; live = { id: l.id, ids: ownsOf(layerOf(l.id)), design: l.design, lie: l.lie }; hideOn(live.ids); inHand(live.design, live.lie); return live; }
  /** A new lie, or another design, for the target. */
  function set(lie, design) {
    if (S.held) { const h = S.held; if (design) h.design = design; h.lie = { ...h.lie, ...lie }; h.stale = true; return; }
    const l = target(); if (!l) return; const g = liven(l); if (design) g.design = design; g.lie = { ...g.lie, ...lie }; inHand(g.design, g.lie); drawn = ''; }
  async function settle(key) {
    const g = live; if (!g) return; live = null; put1 = g; const was = layerOf(g.id);
    try { if (!was) return; if (JSON.stringify([was.design, was.lie]) === JSON.stringify([g.design, g.lie])) return; const laid = await P.lay(g.design, g.lie); if (!laid.parts.length) { sayIt('Nothing of it would lie on the car there.'); return; }
      if (g.lie.mirror && !was.lie.mirror && laid.sides === 1) sayIt('It lies across the middle, so the car shows it once. Moved to a side, it will be on both.');
      const r = await edit('change', [[g.id], { design: g.design, lie: g.lie, laid }, key]); if (r.twice > 0.03) sayIt('It folds over itself there. Make it smaller, or move it a little.');
    } catch (e) { failed(e); } finally { if (put1 === g) put1 = null; if (!live || live.id !== g.id) showOn(g.ids); if (!live && !S.held && P) P.held(null); drawn = ''; refresh(); }
  }
  /** One change that needs no hand on it: another word, a side, a number typed. */
  const change = (lie, design, key) => { const l = target(); if (!l) return; if (S.held) { set(lie, design); return refresh(); } set(lie, design); return settle(key); };
  /** A design with other values; its height stays, and it is as wide as it comes to be. */
  function redesigned(d, values) { const q = { ...d, ...values }; if (values.text !== undefined || values.design !== undefined || values.src !== undefined) q.w = q.h * D.wideOf(q); return q; }

  // ---- its numbers ----
  const sizeOf = (l) => [l.design.w * Math.abs(l.lie.sx), l.design.h * Math.abs(l.lie.sy)], sign = (v) => (v < 0 ? -1 : 1), pixel = (l) => (l.lie.at ? P.perPixel(l.lie.at) : 0.005);   // metres
  function sized(l, w, h) { const lim = (v) => clamp(v, N.design.min, N.design.max); S.size = Math.sqrt(lim(w) * lim(h)); return { sx: sign(l.lie.sx) * lim(w) / l.design.w, sy: sign(l.lie.sy) * lim(h) / l.design.h }; }
  /** To another place along the car, by one of its three ways: the body is asked where it is there. */
  async function placed(l, axis, metres) {
    const { lie } = l, k = sideOf(lie.n), s = sign(lie.n[k]), eye = lie.at.slice(), dir = [0, 0, 0]; eye[axis] = metres; const deep = eye[k]; eye[k] += s * N.reach; dir[k] = -s; const h = await run('hit', [eye, dir]);
    if (!h || Math.abs(h.at[k] - deep) > N.reach) return null; const n = dot(h.normal, dir) > 0 ? h.normal.map((v) => -v) : h.normal; return { at: h.at, n, up: carried(lie.up, n) };
  }
  const show = { wide: (l, v) => { const [w, h] = sizeOf(l); return sized(l, v, S.keep ? h * v / w : h); }, high: (l, v) => { const [w, h] = sizeOf(l); return sized(l, S.keep ? w * v / h : w, v); }, turn: (l, v) => ({ turn: -v * RAD }) };
  let boxes = {};
  function numbers(l) {
    boxes = {}; const cm = (v) => +(v * 100).toFixed(2), deg = -l.lie.turn / RAD, end = async () => { while (wishes.has('place')) await frames(); return S.held ? refresh() : settle(); }, add1 = (id, word, unit, value, f, more) => (boxes[id] = number({ id: `pt-n-${id}`, word, unit, value, snap: 1, show: f, done: end, per: () => pixel(target() || l) * 100, ...more }));
    if (l.lie.at && !S.held) for (const [id, word, k] of AXES) if (k !== sideOf(l.lie.n)) add1(id, word, 'cm', cm(l.lie.at[k]), (v) => { wish('place', async () => { const t = target(); if (!t || !t.lie.at) return; const to = await placed(t, k, v / 100); if (to) set(to); else sayIt('The car ends there.'); }); });
    const size = (id) => (v) => { const t = target(); if (t) { set(show[id](t, v / 100)); numbersNow(id); } }; const [w, h] = sizeOf(l); add1('wide', 'Wide', 'cm', cm(w), size('wide'), { min: N.design.min * 100, max: N.design.max * 100 }); add1('high', 'High', 'cm', cm(h), size('high'), { min: N.design.min * 100, max: N.design.max * 100 });
    add1('turn', 'Turn', '°', deg, (v) => set(show.turn(l, v)), { per: () => 0.45, snap: 5, min: -360, max: 360 }); return row(...Object.values(boxes), button('Keep its shape', S.keep, () => { S.keep = !S.keep; refresh(); }, 'pt-keep'));
  }
  /** What the numbers say, afresh, while something else moves it. */
  function numbersNow(not) { const l = target(); if (!l) return; const [w, h] = sizeOf(l), v = { wide: w * 100, high: h * 100, turn: -l.lie.turn / RAD }; if (l.lie.at) for (const [id, , k] of AXES) v[id] = l.lie.at[k] * 100; for (const id in boxes) if (id !== not) boxes[id].put(v[id]); }

  // ---- where the pointer is, once a frame ----
  const at = (e) => { const r = pane.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let aiming = false, press = null, grab = null, painting = false, pointer = null;
  /** What of the car is under the pointer: asked for the parts alone, a graphic asks the card's side (P.point). */
  async function aim() {
    if (aiming || !P || S.takes === null || S.tool !== 'parts') return; aiming = true; const m = S.mouse;
    try { const dir = P.ray(m.x, m.y), r = await run('aim', [P.view().eye, dir, {}]), at = r.hit ? await through(r.hit, dir) : r.hit; if (!open) return; S.hit = at; S.hitAt = m; lit(press && press.slip); cursor(); } catch (e) { failed(e); } finally { aiming = false; if (S.mouse !== m && S.mouse) aim(); }
  }
  /** What is seen through a clear pane is what is pointed at: the steering wheel behind the windshield. Where nothing of the cockpit lies behind it, the pane itself. */
  async function through(pane, dir) { for (let n = 0, h = pane; n < 4 && h && P && P.clear(h.look); n++) { h = await run('hit', [add(h.at, dir, 0.01), dir]); if (h && INSIDE.has(h.part) && !P.clear(h.look)) return h; } return pane; }
  function cursor() { const slip = press && press.slip; pane.style.cursor = slip ? 'grabbing' : turning ? 'none' : S.held ? (S.held.lie.at ? 'none' : 'grab') : S.tool === 'brush' ? (S.on ? 'none' : 'grab') : S.tool === 'parts' && S.hit && S.hit.part ? 'pointer' : S.on && S.on.id ? 'pointer' : 'grab'; }
  /** What of the car a hit is: its part, and the thing in it where the part has several. */
  const thingAt = (h) => { const p = partOf(h && h.part), things = p ? thingsOf(p) : [], t = things.length > 1 ? things.find((q) => q.looks.some((l) => l.key === h.look)) : null; return { p, thing: t ? t.key : null }; };
  const wordsOf = (p, thing) => { const all = thingsOf(p), t = all.length === 1 ? all[0] : all.find((q) => q.key === thing); return t && t.word !== p.word ? [t.word, p.word] : [p.word]; };
  const named = (e, w) => { e.replaceChildren(w[0], ...w.slice(1).map((x) => el('small', { textContent: x }))); return e; };
  /** What a click would take lights up, on the car and in the list, and its word stands beside the pointer. */
  function lit(turning) {
    const on = S.tool === 'parts' && P && !turning && S.saving === null, h = on && !S.over && S.mouse ? S.hit : null, { p, thing } = !on ? { p: null, thing: null } : S.over ? { p: partOf(S.over.part), thing: S.over.thing } : thingAt(h);
    if (P) P.glow(p && (S.over || p.key !== S.part || thing !== S.thing) ? looksOf(p, thing).map((l) => l.key) : []);
    const shows = p && thing && p.key === S.part ? thing : null; for (const b of words.children) b.classList.toggle('lit', !!p && b.dataset.k === p.key && (b.dataset.t || null) === shows);
    tip.hidden = !(p && h); if (!tip.hidden) { named(tip, wordsOf(p, thing)); if (!takers(looksOf(p, thing)).length) tip.append(el('small', { textContent: 'takes no colour' })); tip.style.translate = `${Math.round(S.mouse.x + 16)}px ${Math.round(S.mouse.y + 18)}px`; }
  }
  const over = (b, part, thing = null) => { const mine = { part, thing }; b.onpointerenter = b.onfocus = () => { S.over = mine; lit(); }; b.onpointerleave = b.onblur = () => { if (S.over && S.over.part === part && S.over.thing === thing) { S.over = null; lit(); } }; return b; };
  function choose(part, thing = null) { S.part = part; S.thing = thing; refresh(); lit(); }
  function frame() {
    if (!open || !P) return; raf = win.requestAnimationFrame(frame); const m = S.mouse, h = S.held, moved = m !== S.onAt || !P.still(), slip = press && press.slip;
    if (S.takes !== null && m && !turning && !grab && !painting && moved) { S.onAt = m; if (S.tool === 'parts') aim(); else { const p = slip ? null : P.point(m.x, m.y); S.on = p; if (h) { if (p) { const v = P.view(), u = upFor(p.n, v, h.level); h.level = u.level; h.lie = { ...h.lie, at: p.at, n: p.n, up: u.up, eye: h.lie.way === 'straight' ? v.eye.slice() : null }; h.stale = true; } else if (h.lie.at) { h.lie = { ...h.lie, at: null }; P.held(null); } } else if (p && !S.tool && !slip) p.id = P.pickAt(m.x, m.y); cursor(); hint(); } }
    if (h && h.stale && h.lie.at) { h.stale = false; inHand(h.design, h.lie); numbersNow(); }
    if (painting) paintOn(); if (told) hint(); handles();
  }

  // ---- its handles, on the car ----
  /** Its four corners in the window: on the body, as it bends; but where they have gone over an edge and make no frame any more, those of the flat sheet, as it stands on its middle. */
  function cornersOf(l) {
    const { right, up } = frameOn(l.lie), [w, h] = sizeOf(l), flat = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => P.spot(add(add(l.lie.at, right, a * w / 2), up, b * h / 2))), f = live ? P.frameOf('held') : l.frame ? l.frame.map((p) => P.spot(p)) : P.frameOf(l.id), long = Math.hypot(flat[0][0] - flat[2][0], flat[0][1] - flat[2][1]);
    return f && f.every((q, i) => Math.hypot(q[0] - flat[i][0], q[1] - flat[i][1]) < long * N.handles.bent) ? f : flat; }
  const facing = (lie) => { const v = P.view(), d = sub(lie.at, v.eye); return -dot(lie.n, d) / (Math.hypot(...d) || 1) > 0.08; };
  let drawn = '', box = null;
  function handles() {
    const l = target(), v = P.view(), m = S.mouse; box = null; let ring = null, c = null;
    if (S.tool === 'brush' && m && S.on && !(press && press.slip)) ring = [m.x, m.y, S.brush / 2 / P.perPixel(S.on.at)];
    if (l && l.lie.at && !S.held && l.shown !== false && facing(l.lie)) { c = cornersOf(l); if (!c.every((q) => q.every(Number.isFinite))) c = null; else box = { c, mid: [0, 1].map((i) => (c[0][i] + c[1][i] + c[2][i] + c[3][i]) / 4) }; }
    const key = JSON.stringify([ring, c && c.map((q) => q.map((x) => Math.round(x * 4))), l && l.lie.mirror, S.picked, !!turning]); if (key === drawn) return; drawn = key; svg.replaceChildren();
    if (ring) svg.append(sv('circle', { cx: ring[0], cy: ring[1], r: ring[2], class: 'pt-ring' })); if (!c) return; const line = c.map((q) => q.join()).join(' ');
    svg.append(sv('polygon', { points: line, class: 'pt-shade' }), sv('polygon', { points: line, class: 'pt-frame grab', 'data-h': 'move' })); const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const [k, q] of [['mirror', c[0]], ['turn', c[1]], ['size', c[2]], ['del', c[3]], ['wide', mid(c[1], c[2])], ['high', mid(c[2], c[3])]]) {
      const u = [q[0] - box.mid[0], q[1] - box.mid[1]], r = Math.hypot(...u) || 1, bar1 = k === 'wide' || k === 'high', out = bar1 ? 0 : N.handles.out, o = [clamp(q[0] + u[0] / r * out, 96, v.w - 230), clamp(q[1] + u[1] / r * out, 20, v.h - 190)], g = sv('g', { transform: `translate(${o[0]} ${o[1]})`, class: `grab pt-handle${k === 'mirror' && l.lie.mirror ? ' on' : ''}`, 'data-h': k, id: `pt-h-${k}` }), t = sv('title', {});
      t.textContent = HANDLE[k]; g.append(t, ...(bar1 ? [sv('rect', { x: -5, y: -5, width: 10, height: 10 })] : [sv('circle', { r: N.handles.dot }), sv('path', { d: GLYPH[k], class: k === 'mirror' ? 'full' : '' })])); svg.append(g); }
  }
  const ALL = { step: 0.01, min: N.design.min * 100, max: N.design.max * 100, snap: 1 };
  /** A hold on the target, by a key or a handle: what the hand's way since then means. mid: the middle of the frame, for a handle, which goes with the hand */
  function holdOn(k, e, mid) {
    const l = target(); if (!l || !l.lie.at || turning) return false; if (!S.held) liven(l); const t = target(), [w, h] = sizeOf(t), px = pixel(t) * 100, c = mid && [e.clientX - mid[0], e.clientY - mid[1]], r = c ? Math.max(12, Math.hypot(...c)) : 1, u = c ? c.map((v) => v / r) : null, cm = (value, per) => makeValue({ ...ALL, value: value * 100, per });
    const turnBy = makeValue({ value: -t.lie.turn / RAD, step: 0.01, per: c ? 1 / r / RAD : 0.45, snap: 5 }), wide = cm(w, c ? w * 100 / r : px * 2), high = cm(h, c ? h * 100 / r : px * 2); let gone = [0, 0];
    const by = {
      turn: (dx, dy, s, m) => ({ turn: -turnBy.move(c ? u[0] * dy - u[1] * dx : dx - dy, s, m) * RAD }), size: (dx, dy, s, m) => { const v = wide.move(c ? dx * u[0] + dy * u[1] : dx - dy, s, m) / 100; return sized(t, v, h * v / w); },
      stretch: (dx, dy, s, m) => sized(t, wide.move(dx, s, m) / 100, high.move(-dy, s, m) / 100), wide: (dx, dy, s, m) => sized(t, wide.move(dx * u[0] + dy * u[1], s, m) / 100, h), high: (dx, dy, s, m) => sized(t, w, high.move(dx * u[0] + dy * u[1], s, m) / 100),
      move: (dx, dy, s, m) => { const k = m.shift ? clamp(0.0001 / pixel(target()), 0.02, 1) : 1; gone = [gone[0] + dx * k, gone[1] + dy * k]; const q = m.ctrl ? 1 / Math.max(1e-6, pixel(t)) * 0.01 : 0, [x, y] = q ? gone.map((v) => Math.round(v / q) * q) : gone, p = P.point(from[0] + x, from[1] + y); return p ? { at: p.at, n: p.n, up: carried(t.lie.up, p.n), ...(t.lie.way === 'straight' ? { eye: P.view().eye.slice() } : {}) } : null; },
    }[k], from = P.spot(t.lie.at);
    turning = { k, by, was: t.lie, slip: false, x: e.clientX, y: e.clientY, from }; hand.start(e); doc.body.classList.add('pt-scrub'); cursor(); hint(); return true;
  }
  function pull(e) { const g = turning, { dx, dy, speed } = hand.feed(e); if (!g.slip && Math.hypot(e.clientX - g.x, e.clientY - g.y) < (grab ? N.slip : 1)) { g.dx = (g.dx || 0) + dx; g.dy = (g.dy || 0) + dy; return; } const x = dx + (g.dx || 0), y = dy + (g.dy || 0); g.dx = g.dy = 0; g.slip = true; const v = g.by(x, y, speed, { shift: e.shiftKey, ctrl: e.ctrlKey }); if (v) { set(v); numbersNow(); } }
  async function letGo() { const g = turning; turning = null; if (!g) return; const l = target(), to = g.k === 'move' && l ? P.spot(l.lie.at) : null; hand.stop(to && [g.x + to[0] - g.from[0], g.y + to[1] - g.from[1]]); doc.body.classList.remove('pt-scrub'); S.onAt = S.mouse; cursor(); hint(); if (!S.held) await settle(); }   // (onAt: the one in the hand stays where it was till the mouse moves again)
  svg.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-h]'), l = target(); if (!g || !l || S.saving !== null) return; if (e.button) { S.mouse = pointAt(e); press = { p: at(e), last: at(e), slip: false, b: e.button }; return; } e.preventDefault(); const k = g.dataset.h; if (k === 'del') return void remove(); if (k === 'mirror') return void otherSide();
    if (k === 'move' && (e.ctrlKey || e.metaKey)) return void click(at(e), e).catch(failed); const r = pane.getBoundingClientRect(); grab = { k, p: at(e) }; if (!holdOn(k, e, [r.left + box.mid[0], r.top + box.mid[1]])) { grab = null; return; } svg.setPointerCapture(e.pointerId); });
  async function letDown() { const g = grab, was = turning; grab = null; await letGo(); if (g && was && !was.slip && g.k === 'move') await click(g.p, {}); }

  // ---- the pointer ----
  const pointAt = (e) => { const p = at(e); return { x: p[0], y: p[1] }; }, overCar = (e) => !!(e.target.closest && e.target.closest('#pt-pane, #pt-over'));
  pane.addEventListener('pointerdown', (e) => { if (!P || S.saving !== null) return; if (doc.activeElement && doc.activeElement !== doc.body) doc.activeElement.blur(); const p = at(e); S.mouse = { x: p[0], y: p[1] }; press = { p, last: p, slip: false, b: e.button }; pane.setPointerCapture(e.pointerId); if (S.tool === 'brush' && !S.held && !e.button && !painting && P.point(...p)) startStroke(p); });
  win.addEventListener('pointermove', (e) => {
    if (!open || !P) return; pointer = e; const p = at(e); if (S.over && !(e.target.closest && e.target.closest('#pt-parts, #pt-strip'))) S.over = null; if (turning) return pull(e); if (painting) { S.mouse = pointAt(e); S.on = P.point(...p); const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) stroke.push(at(q)); return; }
    if (!press && !overCar(e)) { S.mouse = null; S.hit = S.on = null; lit(); if (S.held && S.held.lie.at) { S.held.lie = { ...S.held.lie, at: null }; P.held(null); hint(); } return; } S.mouse = pointAt(e);
    const a = doc.activeElement; if (S.held && a && a.id === 'pt-words' && win.performance.now() - typedAt > N.typed) a.blur();   // his word is written, his hand is on the car: the keys are the car's again
    if (!press) return; if (Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > N.slip) press.slip = true; if (press.slip) { P.drag(p[0] - press.last[0], p[1] - press.last[1]); if (S.held && S.held.lie.at) { S.held.lie = { ...S.held.lie, at: null }; P.held(null); } cursor(); lit(true); } press.last = p; });
  win.addEventListener('pointerup', (e) => { if (!open || !P) return; if (grab) return void letDown().catch(failed); if (painting) { press = null; return void endStroke().catch(failed); } const q = press; press = null; if (!q) return; if (q.slip) { S.onAt = null; return cursor(); } if (q.b === 2) return menuAt(e); if (!q.b) click(at(e), e).catch(failed); });
  win.addEventListener('pointercancel', () => { if (!open || !P) return; press = null; if (turning) { grab = null; letGo().catch(failed); } if (painting) endStroke().catch(failed); });
  layer.addEventListener('contextmenu', (e) => e.preventDefault());
  layer.addEventListener('wheel', (e) => { if (!P || !overCar(e)) return; e.preventDefault(); const up = (e.deltaY || e.deltaX) < 0, h = S.held, p = at(e);   // (Shift turns a mouse's wheel sideways)
    if (e.ctrlKey || e.metaKey || turning) return P.nearer(up, ...p); if (h) { if (e.shiftKey || e.altKey) set({ turn: h.lie.turn - (up ? 1 : -1) * N.design.turn * RAD }); else { const [w, hh] = sizeOf(h), k = up ? N.design.wheel : 1 / N.design.wheel; set(sized(h, w * k, hh * k)); } return; }
    if (S.tool === 'brush') { S.brush = clamp(S.brush * (up ? 1.15 : 1 / 1.15), N.brush.min, N.brush.max); drawn = ''; return stripNow(); } P.nearer(up, ...p); }, { passive: false });
  async function click(p, e) {
    S.mouse = { x: p[0], y: p[1] }; if (S.takes === null) return; if (S.held) return S.held.lie.at ? drop() : undefined; if (S.tool === 'brush') return;
    if (S.tool === 'parts') { S.hitAt = null; while (aiming) await frames(); await aim(); const { p: q, thing } = thingAt(S.hit); return choose(q && q.key, thing); }
    const id = await idAt(p); if (id) take(id, { ctrl: e.ctrlKey || e.metaKey || S.adding, shift: false }); else if (!S.adding && !e.ctrlKey) { S.picked = []; refresh(); }
  }
  /** The row of what is seen there: a graphic, else a design in the body's paint. */
  async function idAt(p) { const id = P.pickAt(...p), l = id && rowOf(id); if (l) return l.id; return S.takes ? run('pick', [P.view().eye, P.ray(...p)]) : null; }
  /** A row chosen: alone, one more with Ctrl, all between with Shift. */
  function take(id, { ctrl = false, shift = false } = {}) {
    const all = S.state.layers.map((l) => l.id), last = S.picked.at(-1); S.held = null; S.tool = null; closeSheet(); S.film = null; if (P) P.held(null);
    if (shift && last) { const [a, b] = [all.indexOf(last), all.indexOf(id)].sort((x, y) => x - y); S.picked = [...new Set([...S.picked, ...all.slice(a, b + 1)])].filter((x) => x !== id).concat(id); } else if (ctrl) S.picked = S.picked.includes(id) ? S.picked.filter((x) => x !== id) : [...S.picked, id]; else S.picked = [id]; if (!ctrl) S.adding = false; refresh(); }

  // ---- the right button ----
  async function menuAt(e) { const p = at(e), id = await idAt(p).catch(() => null); if (!open) return; if (S.held) return; menuFrom(id, p[0], p[1]); }
  function menuFrom(id, x, y) {
    if (id && !S.picked.includes(id)) take(id); if (!id) S.picked = []; refresh(); const ls = S.state.layers, l = one(), i = l ? ls.indexOf(l) : -1; openMenu(doc, layer, { x, y, lines: menuFor({ picked: picked(), first: i === 0, last: i === ls.length - 1, paste: !!S.clip }), pick: (k) => { Promise.resolve().then(DO[k]).catch(failed); } }); }
  const DO = {
    merge: async () => { const ids = S.state.layers.filter((l) => S.picked.includes(l.id) && l.kind !== 'old').map((l) => l.id); if (ids.length < 2) return; const r = await edit('merge', [ids, NAME.group]); S.picked = r.id ? [r.id] : S.state.layers.filter((l) => l.kind === 'group').slice(-1).map((l) => l.id); S.adding = false; refresh(); sayIt('They are one now. Right click: Take apart brings them back.'); },
    apart: async () => { const l = one(); if (!l || l.kind !== 'group') return; const ids = l.layers.map((q) => q.id); await edit('apart', [l.id]); S.picked = ids.filter(layerOf); refresh(); },
    async flatten() {
      const l = one(); if (!l || !l.lie || !l.design) return; const yes = await askChoice(doc, { title: 'Make one picture of it?', message: 'It looks the same, but it cannot be taken apart later, and it has one finish for all of it.', cancelValue: 'no', buttons: [{ label: 'Cancel', value: 'no' }, { label: 'Flatten', value: 'yes', kind: 'main', default: true }] }); if (yes !== 'yes' || !open) return;
      await D.ready(l.design); const design = { kind: 'picture', name: l.name, design: '', text: '', colour: '#ffffff', src: pressed(D.flatOf(l.design, N.flat)), w: l.design.w, h: l.design.h, finish: null }; await D.imageOf(design.src); await edit('flatten', [l.id, { design, laid: await P.lay(design, l.lie) }]); },
    async keep() { const l = one(); if (!l || !l.design || !l.keep.ok) return; const design = await run('flat', [l.id]); await D.ready(design); await library.save({ design, name: l.name || NAME[design.kind], thumb: D.thumb(design, 72, 52).toDataURL('image/png') }); await shelfNow(); refresh(); sayIt('Saved. It is under Designs, for any car.'); },
    copy: () => { S.clip = picked().filter((l) => l.design); if (S.clip.length) sayIt('Copied. Ctrl+V puts it in your hand.'); }, twin: () => twin(picked()), paste: () => (S.clip && S.clip.length ? twin(S.clip) : fromClipboard()), all: () => { S.tool = null; S.picked = S.state.layers.map((l) => l.id); refresh(); },
    up: () => { const l = one(), i = S.state.layers.indexOf(l), next = S.state.layers[i + 1]; if (next) return edit('order', [l.id, next.id]); }, down: () => { const l = one(), i = S.state.layers.indexOf(l); if (i > 0) return edit('order', [l.id, i > 1 ? S.state.layers[i - 2].id : null]); },
    name: () => { if (one()) rows.rename(one().id); }, see: () => { const on = picked().some((l) => l.shown !== false); if (S.picked.length) return edit('change', [S.picked, { shown: !on }]); }, more: () => { S.adding = true; hint(); refresh(); }, remove: () => remove(),
    async lift() { const l = one(); if (!l || !l.design) return; await D.ready(l.design); hold(l.design, { from: l.id, lie: { ...flatLie(), mirror: !!(l.data && l.data.mirror) } }); },
  };
  /** The same again, in the hand; of several, each where it lies. */
  async function twin(ls) { if (!ls.length) return; if (ls.length === 1) { const l = ls[0]; await D.ready(l.design); const { turn, sx, sy, mirror, edge, way } = l.lie || flatLie(); return hold(l.design, { lie: { ...flatLie(), turn, sx, sy, mirror, edge, way } }); } const r = await edit('copy', [ls.map((l) => l.id).filter(layerOf)]); if (r.ids) S.picked = r.ids; refresh(); sayIt('The copies lie exactly over the first ones. Merge them, and they move as one.'); }
  async function remove() { if (!S.picked.length) return; const ids = S.picked; if (live) { const g = live; live = null; showOn(g.ids); P.held(null); } S.picked = []; S.adding = false; await edit('remove', [ids], 'rip').catch(failed); sayIt('Removed. Undo brings it back.'); }
  const undo = async (what) => { if (S.busy || turning || painting || !S.state[what]) return; if (S.held) letFall(); told = ''; await edit(what, [], 'both').catch(failed); };

  // ---- a graphic in the hand, and stuck on ----
  function hold(design, more = {}) { S.picked = []; S.adding = false; S.held = { design, lie: flatLie(), level: false, stale: true, ...more }; S.onAt = null; if (S.mouse) S.mouse = { ...S.mouse }; refresh(); }
  const holdNew = (spec, size = S.size) => hold(D.make({ colour: S.col, name: spec.kind === 'shape' ? D.SHAPES.find((q) => q.id === spec.design).name : NAME[spec.kind], ...spec }, size)), letFall = () => { S.held = null; if (P) P.held(null); };
  async function drop() {
    const h = S.held; if (h.busy) return; h.busy = true; const lie = h.lie, laid = await P.lay(h.design, lie); if (S.held !== h) return; if (!laid.parts.length) { h.busy = false; return sayIt('Nothing of it would lie on the car there.'); }
    if (h.stencil) { letFall(); return layStencil(h); } S.held = null; S.tool = null; const r = await edit('put', [{ design: h.design, lie, laid }], 'lay').catch((e) => { hold(h.design, { lie: h.lie, from: h.from }); throw e; }); if (!S.held && P) P.held(null);   // (it goes as the real one comes, with nothing between)
    S.picked = r.id ? [r.id] : []; if (h.from) await edit('remove', [[h.from]]); refresh();
    if (r.twice > 0.03) sayIt('It folds over itself there. Make it smaller, or move it a little.');
  }
  const otherSide = () => { const l = target(); if (!l) return; const mirror = !l.lie.mirror; sayIt(mirror ? 'It is on the other side too.' : 'On this side only.'); return change({ mirror }); }, atEdge = () => { const l = target(); if (l) return change({ edge: l.lie.edge === 'stop' ? 'over' : 'stop' }); };
  const straight = () => { const l = target(); if (!l) return; const way = l.lie.way === 'straight' ? 'laid' : 'straight'; return change({ way, eye: way === 'straight' ? P.view().eye.slice() : null }); };

  // ---- the brush: it paints on a clear sheet that lies on the body, and what is painted is a graphic as any other ----
  let stroke = [], down = false, owed = 0, press1 = '', keeping = Promise.resolve();   // stroke: the hand's way that is not painted yet; down: the brush is on the sheet; owed: strokes the worker has not answered yet: till then the sheet knows better
  const strokeLook = () => ({ colour: S.brushCol, size: S.brush, rub: S.rub });
  /** A sheet round this spot, as large as what is seen of the car there, so that a dot of it is as fine as the eye can tell. */
  function sheetAt(p) { closeSheet(); const v = P.view(), side = clamp(P.perPixel(p.at) * Math.max(v.w, v.h) * N.brush.spread, N.brush.least, N.brush.most); sheet.lay(P, { ...flatLie(), at: p.at, n: p.n, up: upFor(p.n, v).up, mirror: S.brushMirror }, side, side).catch((e) => { painting = false; stroke = []; failed(e); }); }
  const goodSheet = () => { const s = sheet.now(); return !!s && (!!s.film || (s.dot <= Math.max(S.brush / 5, 0.0002) && s.lie.mirror === S.brushMirror)); };
  function startStroke(p) { const on = P.point(...p); if (!on) return; if (sheet.now() && sheet.now().film && !sheet.on(...p)) return; if (S.rub ? !sheet.on(...p) : !goodSheet() || !sheet.on(...p)) { if (S.rub) return sayIt('Rub out works on what you are painting now.'); sheetAt(on); } painting = true; down = false; stroke = [p]; press1 = `stroke ${win.performance.now()}`; }
  function paintOn() {
    while (painting && stroke.length) {
      const s = sheet.now(); if (!s) { stroke = []; return; } if (!s.ready) return; const stays = s.film || S.rub;
      if (!down) { down = sheet.begin(...stroke.shift(), strokeLook()); continue; } const off = sheet.to(stroke); if (!off) { stroke = []; return; } stroke = stroke.slice(stroke.indexOf(off)); const on = stays ? null : P.point(...off);
      if (!on) { stroke.shift(); continue; } sheet.end(); keepSheet(); down = false; sheetAt(on); }   // over the sheet's edge: on, on a new one
  }
  async function endStroke() { while (painting && stroke.length && sheet.now() && !sheet.now().ready) await frames(); paintOn(); painting = false; stroke = []; if (sheet.end()) keepSheet(); await keeping; }
  /** What is on the sheet goes to the worker, one step back for each press of the hand, over however many sheets it went; while the sheet lies there it is what is seen. */
  function keepSheet() {
    const s = sheet.now(), was = sheet.kept(), key = press1; owed++; keeping = keeping.then(async () => { const got = await was; if (!got) { if (s.id) { const id = s.id; s.id = null; await edit('remove', [[id]]); } return; }
      const design = { ...got.design, name: NAME.brush }, { lie } = got, laid = await P.lay(design, lie); if (!laid.parts.length) return; if (!s.id) { S.busy++; try { const r = await run('put', [{ design, lie, laid, key }]); s.id = r.id; s.lost = null; if (sheet.now() === s) away.add(r.id); await toCard(r.pieces); stick(r.stickers); took(r); } finally { S.busy--; } } else await edit('change', [[s.id], { design, lie, laid }, key]); }).catch(failed).finally(() => { owed--; }); }
  function closeSheet() { const s = sheet.now(); if (!s) return; if (P) sheet.off(P); keeping = keeping.then(() => { if (s.id) showOn([s.id]); else if (s.lost) away.delete(s.lost); }); }
  /** After a step back: the sheet as the worker has it now. */
  function follow() { const s = sheet.now(); if (!s || painting || owed) return; if (!s.id && s.lost && layerOf(s.lost)) { s.id = s.lost; s.lost = null; } const l = s.id && layerOf(s.id); if (s.id && !l) { sheet.show(null).catch(failed); s.lost = s.id; s.id = null; } else if (l && l.design) sheet.show(l.design).catch(failed); }
  async function stencil(design) { await D.ready(design); const f = D.filmOf(design, 1024), src = f.film.toDataURL('image/png'); await D.imageOf(src); closeSheet(); hold({ kind: 'picture', name: '', design: '', text: '', colour: '#ffffff', src, w: f.w, h: f.h, finish: null }, { stencil: design }); }
  function layStencil(h) { S.tool = 'brush'; S.rub = false; sheet.lay(P, { ...h.lie, sx: sign(h.lie.sx), sy: sign(h.lie.sy) }, h.design.w * Math.abs(h.lie.sx), h.design.h * Math.abs(h.lie.sy), D.filmOf(h.stencil, SIDE)).catch(failed); S.film = h.stencil; S.around = false; refresh(); }
  const noStencil = () => { closeSheet(); S.film = null; refresh(); };

  // ---- the tools, the strip under the car, the list ----
  function tool(t) {
    if (S.saving !== null) return; told = ''; letFall(); closeSheet(); S.film = null; S.picked = []; S.adding = false; S.part = S.thing = S.over = null; S.tool = S.tool === t ? null : t; lit(); if (t !== 'parts') P.glow([]);
    if (S.tool === 'text') holdNew({ kind: 'text', design: 'slant', text: S.text }); else if (S.tool === 'number') holdNew({ kind: 'number', design: 'roundel', text: S.number }, N.design.number); else refresh(); if (S.tool === 'designs') shelfNow().then(refresh, failed); }
  const shelfNow = async () => { shelf = await library.list(); };
  let stripWas = '', stripFor = '', typedAt = 0;
  function stripNow(force) {
    const h = S.held, ls = picked(), l = h || (ls.length === 1 && ls[0].design ? ls[0] : null), d = l && l.design, kids = [], whole = body() ? body().looks.filter((q) => q.shines).map((q) => q.key) : [], finishOf = (keys) => { const f = keys.map((k) => (S.state.parts[k] || {}).finish || null); return f.length && f.every((x) => x === f[0]) ? f[0] : null; };
    const what = [S.tool, S.picked.join(), S.part, S.thing, !!h, h && h.stencil ? 'film' : '', d && d.kind].join('/'), now = JSON.stringify([what, S.takes, d && [d.design, d.colour, d.finish, d.text, d.w, d.h], l && l.lie && (h ? [l.lie.mirror, l.lie.edge, l.lie.way] : l.lie), ls.map((q) => [q.finish, q.kind]), S.state.base, S.state.parts, S.col, S.brushCol, S.brush, S.brushMirror, S.rub, !!S.film, S.around, S.keep, shelf.map((q) => [q.id, q.name])]); if (!force && now === stripWas) return; stripWas = now;
    if (scrubbing) { stripWas = ''; return numbersNow(); }   // a number is under his hand: it is not taken away from there
    if (strip.contains(doc.activeElement) && /^(INPUT|SELECT)$/.test(doc.activeElement.tagName) && doc.activeElement.type !== 'button' && stripFor === what) return numbersNow();   // he is at a field of it: it stays under his hand
    boxes = {}; const stuckOn = l && !h, lies = l && l.lie, old = stuckOn && l.kind === 'old';
    if (S.tool === 'shapes') kids.push(row(...D.SHAPES.map((q) => { const b = button('', !!h && d.design === q.id, () => holdNew({ kind: 'shape', design: q.id })); b.className = 'pt-btn pt-pick'; b.id = `pt-d-${q.id}`; b.title = q.name; b.setAttribute('aria-label', q.name); b.append(D.thumb({ kind: 'shape', design: q.id, colour: S.col }, 72, 52)); return b; })), ...(h ? [] : [colours(S.col, (c) => { S.col = c; refresh(); })]));
    if (S.tool === 'designs') kids.push(...shelfRow(h));
    if (h && h.stencil) kids.push(numbersOf(l), button('Never mind', null, () => { letFall(); S.tool = 'brush'; refresh(); }, 'pt-nofilm'));
    else if (l && !old) {
      if (d.kind === 'text' || d.kind === 'number') { const i = el('input', { type: 'text', id: 'pt-words', value: d.text, maxLength: d.kind === 'number' ? 3 : 24, autocomplete: 'off' }), key = `words ${Math.random()}`; i.setAttribute('aria-label', TOOL[d.kind]); i.oninput = () => { const t = i.value.toUpperCase(); typedAt = win.performance.now(); if (h) S[d.kind] = t; wish('words', () => change({}, redesigned(target().design, { text: t }), key)); };
        kids.push(row(i, choice('style', d.kind === 'text' ? D.LETTERS : D.NUMBERS, d.design, (v) => change({}, redesigned(target().design, { design: v })), 'pt-style'))); }
      if (d.kind === 'shape' || d.kind === 'text' || d.kind === 'number') kids.push(colours(d.colour, (c, key) => { S.col = c; wish('colour', () => (S.held ? change({}, { ...S.held.design, colour: c }) : edit('change', [[l.id], { colour: c }, key]))); }));
      kids.push(finishes(h ? d.finish : l.kind === 'group' ? sameOf(l) : l.finish, (k) => (h ? change({}, { ...d, finish: k }) : edit('change', [[l.id], { finish: k }])))); if (lies) kids.push(numbers(l));
      const more = []; if (lies) more.push(withKey(button('Other side too', l.lie.mirror, otherSide, 'pt-mirror'), 'M'), withKey(button('Stop at the edge', l.lie.edge === 'stop', atEdge, 'pt-edge'), 'E'), titled(button('Straight on', l.lie.way === 'straight', straight, 'pt-straight'), 'Thrown on from where you look, not bent round the curves'));
      if (stuckOn) { if (l.kind === 'group') more.push(withKey(button('Take apart', null, DO.apart, 'pt-apart'), 'Ctrl+Shift+G')); more.push(withKey(button('Duplicate', null, DO.twin, 'pt-copy'), 'Ctrl+D'), titled(button('More…', null, () => { const r = strip.querySelector('#pt-more').getBoundingClientRect(), o = layer.getBoundingClientRect(); menuFrom(l.id, r.left - o.left, r.top - o.top - 8); }, 'pt-more'), 'The same as a right click')); } kids.push(row(...more));
    } else if (old) kids.push(row(button('Pick it up', null, DO.lift, 'pt-lift'), withKey(button('Remove', null, remove, 'pt-del'), 'Delete')));
    else if (ls.length > 1) { const own = ls.filter((q) => q.kind !== 'old'); if (own.length > 1) kids.push(withKey(button('Merge', null, DO.merge, 'pt-merge'), 'Ctrl+G')); if (own.length) kids.push(finishes(own.every((q) => q.finish === own[0].finish) ? own[0].finish : null, (k) => edit('change', [own.map((q) => q.id), { finish: k }]))); kids.push(row(withKey(button('Duplicate', null, DO.twin, 'pt-copy'), 'Ctrl+D'), withKey(button('Remove', null, remove, 'pt-del'), 'Delete'))); }
    else if (stuckOn === null && ls.length === 1) kids.push(row(...(ls[0].kind === 'group' ? [withKey(button('Take apart', null, DO.apart, 'pt-apart'), 'Ctrl+Shift+G')] : []), withKey(button('Remove', null, remove, 'pt-del'), 'Delete')));
    else if (S.tool === 'colour') { const own = button(S.takes ? "Maker's paint" : 'As it was', !S.state.base, () => edit('base', [null]), 'pt-own'); kids.push(own, colours(S.state.base, (c, key) => wish('base', () => edit('base', [c, key]))), finishes(finishOf(whole), (k) => edit('part', [whole, { finish: k }]))); }
    else if (S.tool === 'brush') kids.push(...brushStrip());
    else if (S.tool === 'picture') kids.push(row(button('Choose a picture…', null, () => { file.pick = null; file.click(); }, 'pt-file'), withKey(button('Paste', null, fromClipboard, 'pt-paste'), 'Ctrl+V')));
    else if (S.tool === 'parts' && partOf(S.part)) kids.push(...partStrip(partOf(S.part), finishOf));
    const fresh1 = what !== stripFor; stripFor = what; strip.replaceChildren(...kids); if (fresh1 && kids.length) { strip.classList.remove('in'); void strip.offsetWidth; strip.classList.add('in'); }
    if (h && fresh1) { const i = strip.querySelector('#pt-words'); if (i) { i.focus(); i.select(); typedAt = win.performance.now(); } }
  }
  const numbersOf = (l) => numbers(l), titled = (b, t) => { b.title = t; return b; }, withKey = (b, k) => { b.title = k; return b; }, sameOf = (g) => { const f = g.layers.map((q) => (q.kind === 'group' ? sameOf(q) : q.finish)); return f.every((x) => x === f[0]) ? f[0] : null; };
  function brushStrip() {
    const size = number({ id: 'pt-n-brush', word: 'Size', unit: 'mm', value: S.brush * 1000, step: 0.1, places: 1, snap: 5, min: N.brush.min * 1000, max: N.brush.max * 1000, per: () => Math.max(0.1, S.brush * 1000 / 60), show: (v) => { S.brush = v / 1000; drawn = ''; }, done: () => refresh() }), paint = row(button('Paint', !S.rub, () => { S.rub = false; refresh(); }, 'pt-paint'), button('Rub out', S.rub, () => { S.rub = true; refresh(); }, 'pt-rub'));
    const film = S.film ? row(button('Paint inside', !S.around, () => { S.around = false; sheet.around(false); refresh(); }, 'pt-inside'), button('Paint around it', !!S.around, () => { S.around = true; sheet.around(true); refresh(); }, 'pt-around'), button('Take the stencil off', null, noStencil, 'pt-nofilm'))
      : row(titled(choice('stencil', [['', 'Stencil: none'], ...D.SHAPES.map((q) => [`s:${q.id}`, q.name]), ['t', 'A word…'], ['p', 'A picture…'], ...shelf.filter((q) => !q.trouble).map((q) => [`d:${q.id}`, q.name])], '', stencilFrom, 'pt-stencil'), 'Lay a shape on the car and paint through it'));
    return [...(S.rub ? [] : [colours(S.brushCol, (c) => { S.brushCol = c; refresh(); })]), size, paint, ...(S.film ? [] : [button('Other side too', S.brushMirror, () => { S.brushMirror = !S.brushMirror; refresh(); })]), film];
  }
  async function stencilFrom(v) { if (!v) return; if (v === 'p') { file.pick = 'stencil'; return file.click(); } if (v === 't') return stencil(D.make({ kind: 'text', design: 'wide', text: S.text || 'SPEED' }, S.size)); const id = v.slice(2); return stencil(v[0] === 's' ? D.make({ kind: 'shape', design: id }, S.size) : await library.read(id)); }
  /** What was saved for any car: a click and it is in the hand. */
  function shelfRow(h) {
    return [row(...shelf.map((q) => { const b = button('', !!h && h.shelf === q.id, async () => { const d = await library.read(q.id); await D.ready(d); hold(d, { shelf: q.id }); }), i = q.thumb && !q.trouble ? el('img', { src: q.thumb, alt: '', draggable: false }) : el('small', { textContent: 'cannot be read' }); b.className = `pt-btn pt-pick pt-kept${q.trouble ? ' off' : ''}`; b.title = q.trouble || `${q.name}. Right click: rename or remove.`; b.setAttribute('aria-label', q.name); b.dataset.design = q.id; b.append(i, el('span', { textContent: q.name }));
      b.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); const [x, y] = at(e); openMenu(doc, layer, { x, y, lines: [{ do: 'name', word: 'Rename', key: '', off: !!q.trouble, why: q.trouble ? 'it cannot be read' : '' },{ do: 'gone', word: 'Remove', key: '' }], pick: (k) => { (k === 'name' ? shelfName(b, q) : shelfGone(q)).catch(failed); } }); }; return b; }))]; }
  async function shelfGone(q) { const yes = await askChoice(doc, { title: `Remove “${q.name}”?`, message: 'It goes to the Recycle Bin. What is stuck on your cars stays.', cancelValue: 'no', buttons: [{ label: 'Cancel', value: 'no' }, { label: 'Remove', value: 'yes', kind: 'main' }] }); if (yes !== 'yes') return; await library.remove(q.id); await shelfNow(); refresh(); }
  function shelfName(b, q) { return new Promise((res) => { const i = el('input', { type: 'text', value: q.name, maxLength: 40, className: 'pt-rename' }); i.setAttribute('aria-label', 'its name'); let over = false; const end = (keep) => { if (over) return; over = true; const t = i.value.trim(); (keep && t && t !== q.name ? library.rename(q.id, t).then(shelfNow) : Promise.resolve()).catch(failed).then(() => { stripWas = ''; refresh(); res(); }); }; i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }; i.onblur = () => end(true); b.replaceWith(i); i.focus(); i.select(); }); }
  /** What is chosen, a thing or a whole part: its word, and what can be done to it. The whole body's colour is the car's own, as under Colour. */
  function partStrip(p, finishOf) {
    const mine = looksOf(p, S.thing), can = takers(mine), shine = mine.filter((l) => l.shines).map((l) => l.key), all = p.body && !S.thing, now = can.map((l) => colourOf(p, l)), kids = [named(el('span', { className: 'disp pt-part' }), wordsOf(p, S.thing))];
    const some = can.map((l) => l.key), put = (c, key) => wish('part', () => (all ? edit('base', [c, key]) : edit('part', [some, { colour: c }, key])));
    kids.push(can.length ? colours(now.every((c) => c === now[0]) ? now[0] : null, put) : el('p', { className: 'pt-no', id: 'pt-no-colour', textContent: 'Takes no colour: its maker gave it no picture.' }));
    if (shine.length) kids.push(finishes(finishOf(shine), (k) => edit('part', [shine, { finish: k }]))); if (!can.length && !shine.length) return kids;
    return [...kids, button('As it was', null, async () => { if (all) await edit('base', [null]); await edit('part', [mine.map((l) => l.key), { colour: null, finish: null }]); }, 'pt-was')];
  }
  let wordsWas = '';
  /** The parts the car has, by their words; under the one that is chosen its things, each with the colour it has. */
  function wordsNow() {
    const on = S.tool === 'parts' && S.takes !== null, key = JSON.stringify([on, S.part, S.thing, on && S.parts.map((p) => p.key), S.state.parts, S.state.base]); if (key === wordsWas) return; wordsWas = key; words.hidden = !on; if (!on) return words.replaceChildren();
    const had = words.contains(doc.activeElement) ? doc.activeElement.dataset : null, rows = [];
    for (const p of S.parts) {
      const mine = S.part === p.key, things = thingsOf(p), b = button(p.word, mine && !S.thing, () => choose(mine && !S.thing ? null : p.key)); b.dataset.k = p.key; rows.push(over(b, p.key)); if (!mine || things.length < 2) continue;
      for (const t of things) { const c = t.looks.map((l) => colourOf(p, l) || l.tone).find(Boolean), q = button('', S.thing === t.key, () => choose(p.key, t.key)), i = el('i'); if (c) i.style.background = c; q.classList.add('pt-thing'); q.classList.toggle('none', !takers(t.looks).length); q.append(i, t.word); q.dataset.k = p.key; q.dataset.t = t.key; rows.push(over(q, p.key, t.key)); }
    }
    words.replaceChildren(...rows); const again = had && rows.find((b) => b.dataset.k === had.k && b.dataset.t === had.t); if (again) again.focus();
  }
  function toolsNow() {
    const face = (b, k, word) => { b.innerHTML = `<svg viewBox="0 0 26 26" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[k]}"/></svg>${word}`; b.disabled = S.takes === null; return b; }, eye = (up, k, word, t) => titled(face(button('', null, () => P.nearer(up), `pt-${k}`), k, word), t);
    layer.querySelector('#pt-tools').replaceChildren(...Object.keys(TOOL).map((t) => face(button('', S.tool === t, () => tool(t), `pt-t-${t}`), t, TOOL[t])), el('div', { className: 'pt-eyes' }, eye(true, 'near', '', 'Nearer. The wheel does it too; with something in your hand, Ctrl and wheel.'), eye(false, 'far', '', 'Farther'))); }
  const rows = createRows({ doc, box: list, D, on: { pick: (id, how) => { if (S.saving !== null) return; if (!how.ctrl && !how.shift && !S.adding && S.picked.length === 1 && S.picked[0] === id) { S.picked = []; return refresh(); } take(id, { ctrl: how.ctrl || S.adding, shift: how.shift }); }, menu: (id, e) => { if (S.saving === null) menuFrom(id, ...at(e)); }, order: (from, above) => { edit('order', [from, above]).catch(failed); }, see: (id) => { edit('change', [[id], { shown: layerOf(id).shown === false }]).catch(failed); }, named: (id, name) => { edit('change', [[id], { name }]).catch(failed); } } });
  function barNow() { const s = S.state, busy = S.saving !== null; bar.querySelector('#pt-undo').disabled = !s.undo || busy; bar.querySelector('#pt-redo').disabled = !s.redo || busy; bar.querySelector('#pt-save').disabled = !s.dirty || busy; name.disabled = busy; state.textContent = busy ? `saving… ${Math.round(S.saving * 100)}%` : s.dirty ? 'not saved' : S.words; }
  function refresh() { if (!open) return; toolsNow(); wordsNow(); stripNow(); rows.draw(S.state.layers, S.picked); barNow(); hint(); drawn = ''; }

  // ---- a picture of his own ----
  const pressed = (c) => { let small = c.toDataURL('image/png'); for (let q = 0.92; small.length > N.picture.letters && q > 0.3; q -= 0.15) small = c.toDataURL('image/webp', q); if (small.length > N.picture.letters) throw new Error('That picture is too large to keep.'); return small; };   // it is kept with the graphic, so that it can be moved another day too
  async function takePicture(f, as) {
    if (!f) return; if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('That is not a picture this can read: PNG or JPG.');
    const src = await new Promise((res, rej) => { const r = new win.FileReader(); r.onerror = () => rej(new Error('That picture could not be read.')); r.onload = () => res(r.result); r.readAsDataURL(f); }), i = await D.imageOf(src);
    const k = Math.min(1, N.picture.side / Math.max(i.width, i.height)), c = el('canvas', { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    const small = pressed(c), spec = { kind: 'picture', src: small, colour: '#ffffff', name: f.name ? f.name.replace(/\.\w+$/, '').slice(0, 40) : NAME.picture }; await D.imageOf(small); if (as === 'stencil') return stencil(D.make(spec, S.size)); closeSheet(); S.tool = 'picture'; holdNew(spec);
  }
  file.onchange = () => { const f = file.files[0]; file.value = ''; takePicture(f, file.pick).catch(failed); };
  layer.addEventListener('dragover', (e) => e.preventDefault()); layer.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) { S.mouse = pointAt(e); takePicture(e.dataTransfer.files[0]).catch(failed); } });
  async function fromClipboard() { let all; try { all = await win.navigator.clipboard.read(); } catch (e) { throw new Error('Press Ctrl+V to paste the picture.'); } for (const q of all) { const t = q.types.find((x) => /^image\/(png|jpeg|webp)$/.test(x)); if (t) return takePicture(await q.getType(t)); } sayIt('There is no picture to paste.'); }
  const typing = () => { const a = doc.activeElement; return !!a && a.tagName === 'INPUT' && a.type === 'text'; }, asked = () => !!doc.querySelector('.ask-veil');
  doc.addEventListener('paste', (e) => { if (!open || !P || typing() || asked() || S.takes === null || S.saving !== null) return; const f = [...(e.clipboardData ? e.clipboardData.files : [])].find((q) => /^image\//.test(q.type)); if (f) { e.preventDefault(); takePicture(f).catch(failed); } else if (S.clip && S.clip.length) { e.preventDefault(); twin(S.clip).catch(failed); } });
  doc.addEventListener('copy', (e) => { if (!open || typing() || asked() || !S.picked.length) return; DO.copy(); if (e.clipboardData) { e.clipboardData.setData('text/plain', S.clip.map((l) => l.name).join(', ')); e.preventDefault(); } });   // so that an older picture on the clipboard does not come instead

  // ---- saving, and out ----
  async function save() {
    if (!open || !P || S.saving !== null) return false; if (!S.state.dirty) return true; const title = name.value.trim(); if (!title) { sayIt('The skin needs a name.'); name.focus(); return false; }
    letFall(); closeSheet(); S.film = null; S.picked = []; S.saving = 0; refresh(); sayIt('Making the skin…');
    try {
      while (S.busy || painting || wishes.size) await frames(); await settle(); await keeping; const preview = await P.shot(1022, 575), r = await run('save', [{ car: P.dir, from: S.from, title, preview }], [preview.buffer]);
      S.state = r.state; S.saved = r.folder; await P.listing(); home.addSkin(P.car, { id: r.folder, name: title }); S.words = `saved as “${title}”, it is in the car's list`; sayIt(''); const m = /^(.*?)(\d+)$/.exec(title); name.value = (m ? `${m[1]}${+m[2] + 1}` : `${title} 2`).slice(0, N.name); return true;   // a skin is never written over: the next save is the next one
    } catch (e) { failed(e); sayIt(`The skin was not saved: ${(e && e.message) || e}`); return false; } finally { S.saving = null; refresh(); }
  }
  const dirty = () => open && S && S.state.dirty, question = (title, message) => (dirty() ? askChoice(doc, { title, message, cancelValue: 'cancel', buttons: ASK }) : null);
  function exit() {
    if (!open) return; const p = P, to = S.saved; open = false; P = null; win.cancelAnimationFrame(raf); closeMenu(); if (sheet.now() && p) sheet.off(p); if (turning) { hand.stop(); doc.body.classList.remove('pt-scrub'); } grab = press = live = turning = null; painting = aiming = scrubbing = false; stroke = []; stuck.clear(); away.clear(); rows.clear(); wishes.clear(); drawn = stripWas = stripFor = wordsWas = ''; tip.hidden = true; svg.replaceChildren();
    if (worker && !stash) { worker.terminate(); worker = null; asks.clear(); } delete doc.body.dataset.paint; setMode(null); win.setTimeout(() => { if (!open) { layer.hidden = true; bar.hidden = true; } }, 320);
    if (p && !stash) { going = p.leave(to).catch((e) => log(`paint: the car did not go back to its bay: ${e && e.message ? e.message : e}`)); if (to) { if (home.state.proto && home.state.proto.car === p.car) home.selectProtoSkin(to); else home.selectSkin(to); } }
  }
  const leaveAsked = nav.makeLeave(closer, { go: exit, save, log, ask: () => question('Save before leaving?', 'This skin has changes that are not saved. Going back to the T-180 HUB leaves Paint.') });
  let leaving = false; async function leave() { if (!open || leaving || S.saving !== null) return; leaving = true; letFall(); refresh(); try { await leaveAsked(); } catch (e) { failed(e); } finally { leaving = false; } }
  slab.onclick = leave; bar.querySelector('#pt-undo').onclick = () => undo('undo'); bar.querySelector('#pt-redo').onclick = () => undo('redo'); bar.querySelector('#pt-save').onclick = () => { save(); };
  const nudge = (k, e) => {   // as the eye sees it: right is right, whichever way the graphic is turned; a pixel's worth on the car, in round numbers
    const l = target(), n = l.lie.n, v = P.view(), p = pixel(l), t = 10 ** Math.floor(Math.log10(p)), step = e.shiftKey ? 0.0001 : e.ctrlKey ? 0.01 : clamp([1, 2, 5, 10].map((q) => q * t).reduce((a, b) => (Math.abs(b - p) < Math.abs(a - p) ? b : a)), 0.0001, 0.01), a = unit(along(v.right, n)), b = cross(n, a), up = dot(b, v.up) < 0 ? b.map((q) => -q) : b, [x, y] = { arrowright: [1, 0], arrowleft: [-1, 0], arrowup: [0, 1], arrowdown: [0, -1] }[k];
    wish('nudge', async () => { const g = target(); if (!g || !g.lie.at || S.held) return; const to = add(add(g.lie.at, a, x * step), up, y * step), h = await run('hit', [add(to, g.lie.n, 0.1), g.lie.n.map((q) => -q)]); if (!h || Math.abs(dot(sub(h.at, to), g.lie.n)) > 0.1) return; const m = dot(h.normal, g.lie.n) < 0 ? h.normal.map((q) => -q) : h.normal; set({ at: h.at, n: m, up: carried(g.lie.up, m) }); numbersNow(); win.clearTimeout(nudged); nudged = win.setTimeout(() => settle('nudge'), 350); }); }; let nudged = 0;
  win.addEventListener('keydown', (e) => {
    if (!open || asked()) return; const a = doc.activeElement, c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); if (c && k === 's') { e.preventDefault(); save(); return; } if (S.saving !== null || !P) return;
    if (k === 'escape') { e.preventDefault(); if (a && a !== doc.body) a.blur(); if (turning) { grab = null; const g = live, was = g && layerOf(g.id); if (was) { g.design = was.design; g.lie = was.lie; } else if (S.held) set(turning.was); return void letGo().catch(failed); } if (S.held) { const film = S.held.stencil; letFall(); S.tool = film ? 'brush' : null; } else if (S.adding || S.picked.length) { S.adding = false; S.picked = []; } else if (S.film) return noStencil(); else if (S.tool) { S.tool = null; closeSheet(); S.part = S.thing = S.over = null; lit(); } else return void leave(); told = ''; return refresh(); }
    if (typing()) { if (k === 'enter') a.blur(); return; } const l = target(), go = (f) => { e.preventDefault(); Promise.resolve().then(f).catch(failed); };
    if (c) { const f = { z: () => undo(e.shiftKey ? 'redo' : 'undo'), y: () => undo('redo'), d: DO.twin, a: DO.all, g: e.shiftKey ? DO.apart : DO.merge }[k]; if (f) go(f); return; }
    if (e.repeat && !k.startsWith('arrow') && k !== '[' && k !== ']') return; if (KEYS[k] && l && l.lie.at && pointer && !grab) { e.preventDefault(); if (holdOn(KEYS[k], pointer)) turning.key = k; return; }
    if (k === 'e' && l) { if (S.held) { S.held.edgeKey = S.held.lie.edge; return set({ edge: S.held.lie.edge === 'stop' ? 'over' : 'stop' }); } return go(atEdge); } if (k === 'm' && l) return go(otherSide);
    if (S.held) return; if (k === 'delete' || k === 'backspace') go(remove); else if (k === 'f2') go(DO.name); else if (k === 'h') go(DO.see); else if (k === '[') go(DO.down); else if (k === ']') go(DO.up); else if (k.startsWith('arrow') && l && l.lie && l.lie.at) { e.preventDefault(); nudge(k, e); }
  });
  win.addEventListener('keyup', (e) => { if (!open || !P) return; const k = e.key.toLowerCase(); if (turning && turning.key === k) letGo().catch(failed); if (k === 'e' && S.held && S.held.edgeKey) { set({ edge: S.held.edgeKey }); S.held.edgeKey = null; refresh(); } });
  win.addEventListener('blur', () => { if (open && P && turning) { grab = null; letGo().catch(failed); } });
  /** The graphics card let go of the hub: the mode goes, the work stays, and Paint opens on it again. */
  function lost() { if (!open) return; if (P && S.takes !== null && S.state.undo) { S.held = null; S.film = null; S.picked = []; stash = { S, car: P.car, skin: P.skin, dir: P.dir }; } const p = P; P = null; exit(); if (p) p.cutNow(); }
  /** After lost(), where the program has to begin itself again: what was not saved becomes a skin of its own, for this page goes and its work with it. Without a picture of the car, since nothing can draw one. -> { car, skin } or null */
  async function keep() {
    if (!stash || !worker || !stash.S.state.dirty) return null;
    const c2 = doc.createElement('canvas'); c2.width = 1022; c2.height = 575; const g = c2.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#101216'; g.fillRect(0, 0, 1022, 575);
    const b = await new Promise((r) => c2.toBlob(r, 'image/jpeg', 0.9)); if (!b) throw new Error('no picture for the skin could be made'); const preview = new Uint8Array(await b.arrayBuffer());
    const r = await run('save', [{ car: stash.dir, from: stash.S.from, title: `${(name.value.trim() || 'My skin').slice(0, N.name - 5)} kept`, preview }], [preview.buffer]); return { car: stash.car, skin: r.folder };
  }

  return { enter, leave, isOpen: () => open, lost, keep, save, closeAsk: () => question('Save before closing?', 'This skin has changes that are not saved.'), look: () => ({ S, P }) };
}

module.exports = { mountPaintMode, upFor, carried, frameOn, sideOf, COLOURS, N };
