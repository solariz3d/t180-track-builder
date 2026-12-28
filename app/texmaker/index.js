// index.js: the texture maker's page: the picture flat and repeating at the left, the same picture on a road being driven at the right, the tools at the left edge,
// the layers at the right edge, the chosen tool's settings at the foot. It is mounted by the hub's Textures mode (app/home/textures/mode.js).
//
//   const maker = mount(root, { bar, session, store, ask, lastTrack, remember })
//     bar        where the texture's name, Undo, Redo, Textures, Use on a track and Save go (the hub's own top bar)
//     session    files.js createSession: the texture that is open      store: files.js createStore      ask(question) → a button's value (app/askdialog.js)
//   maker.save() → whether it was saved     maker.unmount()     maker.say(text)
//
// ONE LOOP. Nothing is drawn while nothing changes, but for the road, which goes on while it is seen. The engine makes anew only what a change touched, the part on
// the screen first, for at most a few milliseconds a frame (src/layers/render.js createView), so a hand on a slider is never waited for.
'use strict';

const L = require('../../src/layers/index.js');
const K = require('../../src/texmaker/keep.js');
const { createFlat } = require('./flat.js');
const { createRoad } = require('./road.js');
const { createTools, TOOLS } = require('./tools.js');
const { createLayersPanel } = require('./layers.js');
const { createShelf } = require('./shelf.js');
const { el, sign } = require('./look.js');
const { nameProblem, freeName } = require('./files.js');
const { createProps } = require('./props.js');

const BUDGET = 9;   // milliseconds of a frame the engine may take
const SWATCHES = ['#f5f2ea', '#9a9a9c', '#3a3a3c', '#101012', '#ffc21a', '#ff7a1a', '#c8102e', '#ff2d87', '#1557d9', '#40c0ff', '#19c46b', '#8a5a34'];
const VIEWS = [['flat', 'Flat'], ['both', 'Both'], ['road', 'Road']], EYES = [['driver', 'Driver'], ['behind', 'Behind'], ['above', 'Above']];

function mount(root, { bar, session, store, ask, lastTrack = () => null, remember = null, log = () => {} }) {
  const doc = root.ownerDocument, win = doc.defaultView, h = (tag, a, k) => el(doc, tag, a, k), kept = (k, d) => { try { const v = remember && remember.getItem(`t180.hub.textures.${k}`); return v || d; } catch (e) { return d; } }, keep = (k, v) => { try { if (remember) remember.setItem(`t180.hub.textures.${k}`, v); } catch (e) { /* no room: the choice lasts this visit */ } };
  const st = { tool: 'brush', layer: null, on: 'pixels', tab: 'layers', fg: '#f5f2ea', bg: '#101012', brush: { size: 60, hardness: 0.8, opacity: 1, flow: 1 }, eraser: { size: 60, hardness: 0.8, opacity: 1, flow: 1 }, wand: { tolerance: 32, joined: true }, frame: 'rect', shape: 'rect', view: kept('view', 'both'), eye: kept('eye', 'behind'), speed: Number(kept('speed', '300')) || 300 };
  let view = null, alive = true, asked = 0, last = 0, source = doc.createElement('canvas'), sctx = null, img = null, fresh = true, want = new Map(), road = null, ants = 0, antsOf = null, antsPath = null, pointer = null, held = null, space = false, busyFile = false;

  // ── what the parts share ──
  const say = (t) => { msg.textContent = t || ''; if (sayT) win.clearTimeout(sayT); sayT = t ? win.setTimeout(() => { msg.textContent = ''; }, 6000) : null; }; let sayT = null;
  const guarded = (fn) => { try { return fn(); } catch (e) { if (e.name !== 'LayerError' && e.name !== 'TexmakerError') throw e; say(e.message); return undefined; } };
  const has = (id) => { try { return !!id && !!L.layerOf(session.ed.doc, id); } catch (e) { if (e.code !== 'NO_LAYER') throw e; return false; } };
  const app = {
    doc, state: st, store, session, ask, lastTrack, say, ed: () => session.ed, zoom: () => flat.zoom,
    colour(c) { st.fg = c; strip(); }, check(n) { const p = nameProblem(n); if (p) throw new Error(p); },
    pick(id, on = 'pixels') { st.layer = id; st.on = on; tools.forget(); panel.draw(); strip(); wake(); },
    // a slider gives more values than there are frames: the newest of each is worked in once a frame
    edit(key, fn, name) { want.set(key, { fn, name }); wake(); }, end() { flush(); session.ed.joined(); panel.draw(); }, redraw() { panel.draw(); },
    acts: null, fresh: (kind) => leaveThis(() => { const title = freeName({ blank: 'New texture', asphalt: 'Asphalt', rainbow: 'Colour bands', lanes: 'Lanes', 'neon-night': 'Panels' }[kind] || 'New texture', names); session.fresh(title, kind); }),
    openFile: (name) => leaveThis(async () => { await session.open(name); keep('last', name); }), bring: () => file.click(),
    async saveFirst() { return session.name && !session.dirty() ? session.name : (await save()) ? session.name : null; },
  };
  let names = [];
  const flush = () => { if (!want.size) return; const all = [...want]; want = new Map(); for (const [key, { fn, name }] of all) guarded(() => session.ed.joined(key, fn, name)); };

  // ── the page ──
  const cv = h('canvas', { class: 'tx-flat', 'aria-label': 'the texture, flat and repeating; ahead is up' }), rcv = h('canvas', { class: 'tx-road', 'aria-label': 'the texture on a road, driven over' }), msg = h('p', { class: 'tx-say', role: 'status' }), foot = h('div', { class: 'tx-strip' });
  const toolbar = h('nav', { class: 'tx-tools', 'aria-label': 'tools' }, TOOLS.map((t) => h('button', { type: 'button', 'data-tool': t.id, title: `${t.name} (${t.key.toUpperCase()})`, 'aria-label': t.name, onclick: () => tool(t.id) }, [sign(doc, t.sign)])));
  const wells = h('div', { class: 'wells' }), zoomText = h('span', { class: 'zt' });
  const reps = h('input', { type: 'checkbox', checked: true }); reps.addEventListener('change', () => { flat.repeats = reps.checked; flat.home(); refresh(); });
  const flatBox = h('div', { class: 'tx-flatbox' }, [cv, h('span', { class: 'way', text: '↑ ahead' }), h('label', { class: 'rep' }, [reps, h('span', { text: 'Repeats' })]), zoomText]);
  const eyes = h('div', { class: 'seg', role: 'group', 'aria-label': 'seen from' }, EYES.map(([id, text]) => h('button', { type: 'button', 'data-id': id, text, onclick: () => { st.eye = id; keep('eye', id); marks(); wake(); } })));
  const speed = h('input', { type: 'range', min: 0, max: 700, step: 10, value: String(st.speed), 'aria-label': 'speed' }), speedText = h('span', { class: 'sp' }); speed.addEventListener('input', () => { st.speed = Number(speed.value); keep('speed', st.speed); marks(); wake(); });
  const roadBox = h('div', { class: 'tx-roadbox' }, [rcv, h('div', { class: 'roadbar' }, [eyes, speed, speedText])]);
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true }); file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (f) bring(f); });
  const views = h('div', { class: 'seg', role: 'group', 'aria-label': 'what is shown' }, VIEWS.map(([id, text]) => h('button', { type: 'button', 'data-id': id, text, title: 'Tab goes round', onclick: () => show(id) })));
  const nameBox = h('input', { type: 'text', class: 'tx-name', maxlength: 64, 'aria-label': 'the texture\'s name', spellcheck: 'false' }), state = h('span', { class: 'dim', role: 'status' }), undo = h('button', { type: 'button', text: 'Undo', title: 'Ctrl+Z', onclick: () => acts.undo() }), redo = h('button', { type: 'button', text: 'Redo', title: 'Ctrl+Shift+Z', onclick: () => acts.redo() }), saveB = h('button', { type: 'button', class: 'save', text: 'Save', title: 'Ctrl+S', onclick: () => save() });
  nameBox.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') nameBox.blur(); if (e.key === 'Escape') { nameBox.value = session.title; nameBox.blur(); } });
  nameBox.addEventListener('change', async () => { const to = nameBox.value.trim(); if (to === session.title) return; try { await session.rename(to); if (session.name) keep('last', session.name); } catch (e) { say(e.message || String(e)); } top(); });
  const tops = h('div', { class: 'tx-top', 'data-tauri-drag-region': true }, [nameBox, state, views, h('button', { type: 'button', text: 'Textures', title: 'all of them, and new ones (Ctrl+O)', onclick: () => shelf.show('all') }), undo, redo, h('button', { type: 'button', text: 'Use on a track', onclick: () => shelf.show('tracks') }), saveB]);
  const flat = createFlat(cv), tools = createTools(app), panel = createLayersPanel(app), shelf = createShelf(app), props = createProps(app);
  const page = h('div', { class: 'texmaker' }, [h('div', { class: 'tx-left' }, [toolbar, wells]), h('div', { class: 'tx-mid' }, [flatBox, roadBox]), panel.root, h('div', { class: 'tx-foot' }, [msg, foot]), shelf.root, file]);
  root.replaceChildren(page); bar.append(tops);
  try { road = createRoad(rcv); } catch (e) { log(`textures: no road: ${e.message}`); roadBox.replaceChildren(h('p', { class: 'dim', text: `The road cannot be drawn here: ${e.message}.` })); }

  // ── what can be done, by a button or a key ──
  const whole = (fn) => () => guarded(() => { flush(); session.ed.joined(); return fn(session.ed, st.layer); });
  const chosen = (fn) => whole((ed, id) => (has(id) ? fn(ed, id) : say('Choose a layer first.')));
  const acts = app.acts = {
    undo: whole((ed) => ed.undo()), redo: whole((ed) => ed.redo()),
    newLayer: whole((ed, id) => { const n = `L${ed.doc.next}`; ed.add({ type: 'pixels', name: 'Paint' }, has(id) ? { above: id } : {}); app.pick(n); }),
    duplicate: chosen((ed, id) => { const n = `L${ed.doc.next}`; if (ed.doc.selection && L.layerOf(ed.doc, id).type !== 'adjust') ed.lift(id); else ed.duplicate(id); app.pick(n); }),
    cut: chosen((ed, id) => { if (!ed.doc.selection) return say('Select a part first.'); const n = `L${ed.doc.next}`; ed.lift(id, true); return app.pick(n); }),
    group: chosen((ed, id) => { const n = `L${ed.doc.next}`; ed.group([id]); app.pick(n); }), ungroup: chosen((ed, id) => { const g = L.layerOf(ed.doc, id); ed.ungroup(id); app.pick(g.layers.length ? g.layers[g.layers.length - 1].id : null); }),
    merge: chosen((ed, id) => { const f = L.find(ed.doc, id), low = f.index ? f.list[f.index - 1].id : null; ed.mergeDown(id); app.pick(low); }),
    mask: chosen((ed, id) => { if (L.layerOf(ed.doc, id).mask) return app.pick(id, 'mask'); ed.addMask(id, ed.doc.selection ? 'selection' : 'full'); return app.pick(id, 'mask'); }),
    remove: chosen((ed, id) => {
      if (st.on === 'mask') { ed.dropMask(id); return app.pick(id); } const l = L.layerOf(ed.doc, id); if (ed.doc.selection && l.type === 'pixels') return ed.fill(id, { erase: true });
      const f = L.find(ed.doc, id), next = f.list[f.index - 1] || f.list[f.index + 1] || f.group; ed.remove(id); return app.pick(next ? next.id : null);
    }),
    fillWith: (which) => whole((ed) => { const g = tools.ground(); if (g) ed.fill(g.id, g.on === 'mask' ? { on: 'mask', value: which === 'fg' ? 255 : 0 } : { colour: `${st[which]}ff` }); })(),
    adjust: (kind) => whole((ed, id) => { const n = `L${ed.doc.next}`; ed.add({ type: 'adjust', adjust: kind, name: { levels: 'Levels', hue: 'Hue', blur: 'Blur' }[kind] }, has(id) ? { above: id } : {}); app.pick(n); })(),
    all: whole((ed) => ed.edit('Select all', (dc) => L.selectInverse(L.selectInverse(L.selectNone(dc))))), none: whole((ed) => ed.selectNone()), inverse: whole((ed) => (ed.doc.selection ? ed.selectInverse() : say('Select a part first.'))),
    up: chosen((ed, id) => { const f = L.find(ed.doc, id); if (f.index < f.list.length - 1) ed.move(id, { above: f.list[f.index + 1].id }); }), down: chosen((ed, id) => { const f = L.find(ed.doc, id); if (f.index) ed.move(id, { ...(f.group ? { into: f.group.id } : {}), index: f.index - 1 }); }),
  };

  async function save() {
    if (busyFile || !session.ed) return false; tools.up(); flush(); session.ed.joined(); busyFile = true; saveB.disabled = true; state.textContent = 'saving…';
    try {
      const wantName = (nameBox.value.trim() || session.title); if (session.name === null) { const files = (await store.list()).map((t) => t.name); if (files.some((n) => n.toLowerCase() === wantName.toLowerCase())) { say(`There is a texture named "${wantName}" already. Give this one another name.`); nameBox.focus(); return false; } session.setTitle(wantName); }
      const n = await session.save(); keep('last', n); say(`Saved "${n}".`); names = [...new Set([...names, n])]; return true;
    } catch (e) { say(`The texture was not saved: ${e && e.message ? e.message : e}`); return false; } finally { busyFile = false; saveB.disabled = false; top(); }
  }
  /** Go on to another texture: what is not saved is asked about first. */
  async function leaveThis(go) {
    if (busyFile) return; tools.up(); flush();
    if (session.dirty()) { const a = await ask({ title: 'Save this texture first?', message: `"${session.title}" has changes that are not saved.`, cancelValue: 'cancel', buttons: [{ label: "Don't save", value: 'discard', kind: 'quiet' }, { label: 'Cancel', value: 'cancel' }, { label: 'Save', value: 'save', kind: 'main', default: true }] }); if (a === 'save' ? !(await save()) : a !== 'discard') return; }
    try { await go(); shelf.hide(); opened(); } catch (e) { say(`It could not be opened: ${e && e.message ? e.message : e}`); if (!session.ed) return; }
  }
  /** A picture from the disk: into the open texture as a layer; from the shelf it begins a texture of its own. */
  async function bring(f, at = null) {
    const bytes = new Uint8Array(await f.arrayBuffer()), called = f.name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9 _-]+/g, ' ').trim().slice(0, 64) || 'Picture';
    if (shelf.open || !session.ed) { leaveThis(() => { session.take(bytes, freeName(called, names)); }); return; }
    try {
      const got = K.openFile(bytes, called), l = got.layers.length === 1 && got.layers[0].type === 'picture' ? got.layers[0].picture : { width: got.width, height: got.height, rgba: L.pixelsOf(got) }, d = session.ed.doc, s = Math.min(d.width / l.width, d.height / l.height, 1) * (at ? 0.5 : 1), id = `L${d.next}`;
      session.ed.add({ type: 'picture', name: called, picture: l, place: { x: at ? at[0] : d.width / 2, y: at ? at[1] : d.height / 2, scaleX: s, scaleY: s, angle: 180 } }, has(st.layer) ? { above: st.layer } : {}); app.pick(id); tool('move');   // turned as the view is, so it stands upright here
    } catch (e) { say(e && e.message ? e.message : String(e)); }
  }

  // ── drawing ──
  function wake() { if (alive && !asked) asked = win.requestAnimationFrame(tick); }
  const roadOn = () => road && st.view !== 'flat' && !shelf.open && !doc.hidden, flatOn = () => st.view !== 'road';
  function tick(t) {
    asked = 0; if (!alive || !session.ed) return; const dt = last ? (t - last) / 1000 : 0; last = t; flush();
    if (flat.resize()) fresh = true; const d = session.ed.doc, first = flatOn() ? flat.shown() : null, r = view.update(d, { active: st.layer, first, budget: BUDGET });
    if (r.dirty.length) {
      if (!img || img.width !== r.width || img.height !== r.height) { source.width = r.width; source.height = r.height; sctx = source.getContext('2d'); img = new win.ImageData(new Uint8ClampedArray(r.rgba.buffer, r.rgba.byteOffset, r.rgba.length), r.width, r.height); }
      for (const q of r.dirty) sctx.putImageData(img, 0, 0, q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); if (road) road.picture(r.rgba, r.width, r.height, r.dirty); fresh = true;
    }
    const sel = !!d.selection || !!tools.draft; if (flatOn() && (fresh || sel)) { ants = t / 60; flat.draw({ source, over, colours: { back: '#1c1e26', check: '#2a2d38', edge: 'rgba(245,242,234,.35)' } }); zoomText.textContent = `${Math.round(flat.zoom * 100)} %`; fresh = false; }
    if (roadOn()) {
      const b = rcv.getBoundingClientRect(), k = Math.min(1.5, win.devicePixelRatio || 1), W = Math.round(b.width * k), H = Math.round(b.height * k); if (rcv.width !== W || rcv.height !== H) { rcv.width = W; rcv.height = H; }
      road.speed = st.speed; road.eye = st.eye; road.frame(dt);
    }
    if (!r.left) page.setAttribute('data-ready', '');   // a texture comes in whole, never in pieces
    if (r.left || (roadOn() && st.speed > 0) || (sel && flatOn()) || want.size) wake(); else last = 0;
  }
  const refresh = () => { fresh = true; wake(); };
  /** The selection's edge as a path of the picture's own pixels, joined into runs; made once for each selection. */
  function edgeOf(d) {
    if (antsOf === d.selection) return antsPath; antsOf = d.selection; const p = antsPath = new win.Path2D(), s = d.selection, W = d.width, H = d.height, T = 256, on = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x += T) { const t = s.tiles.get(Math.floor(y / T) * 64 + x / T), n = Math.min(T, W - x), row = (y % T) * T; for (let i = 0; i < n; i++) on[y * W + x + i] = (t ? t[row + i] : s.base) > 127 ? 1 : 0; }
    let runs = 0; const at = (x, y) => on[((y + H) % H) * W + ((x + W) % W)];
    for (let y = 0; y < H; y++) { let from = -1; for (let x = 0; x <= W; x++) { const e = x < W && at(x, y) !== at(x, y - 1); if (e && from < 0) from = x; if (!e && from >= 0) { if (runs++ < 60000) { p.moveTo(from, y); p.lineTo(x, y); } from = -1; } } }
    for (let x = 0; x < W; x++) { let from = -1; for (let y = 0; y <= H; y++) { const e = y < H && at(x, y) !== at(x - 1, y); if (e && from < 0) from = y; if (!e && from >= 0) { if (runs++ < 60000) { p.moveTo(x, from); p.lineTo(x, y); } from = -1; } } }
    return p;
  }
  function twice(g, path) { g.setLineDash([]); g.strokeStyle = 'rgba(10,12,20,.9)'; g.stroke(path); g.setLineDash([5, 5]); g.lineDashOffset = -(ants % 10); g.strokeStyle = '#f5f2ea'; g.stroke(path); g.setLineDash([]); }
  function over(g) {
    const d = session.ed.doc, z = flat.zoom; g.lineWidth = 1;
    if (d.selection) { const [X, Y] = flat.toScreen(0, 0), m = new win.DOMMatrix([-z, 0, 0, -z, X, Y]), all = new win.Path2D(), e = edgeOf(d); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) all.addPath(e, m.translate(i * d.width, j * d.height)); twice(g, all); }
    const dr = tools.draft; if (dr) { const p = new win.Path2D(); if (dr.kind === 'line') dr.points.forEach((q, i) => p[i ? 'lineTo' : 'moveTo'](...flat.toScreen(q[0], q[1]))); else { const [X, Y] = flat.toScreen(dr.x, dr.y), a = (dr.w * z) / 2, b = (dr.h * z) / 2; if (dr.shape === 'ellipse') p.ellipse(X, Y, a, b, 0, 0, 7); else p.rect(X - a, Y - b, 2 * a, 2 * b); } twice(g, p); }
    const l = st.tool === 'move' ? tools.layer() : null; if (l && l.place && l.visible) {
      const c = L.cornersOf(l).map((q) => flat.toScreen(q[0], q[1])); g.beginPath(); c.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); g.strokeStyle = '#0a0c14'; g.lineWidth = 3; g.stroke(); g.strokeStyle = '#ffc21a'; g.lineWidth = 1.5; g.stroke();
      for (const q of c) { g.fillStyle = '#0a0c14'; g.fillRect(q[0] - 6, q[1] - 6, 12, 12); g.fillStyle = '#ffc21a'; g.fillRect(q[0] - 4, q[1] - 4, 8, 8); }
    }
    if (pointer && !space && (st.tool === 'brush' || st.tool === 'erase')) { const r = ((st.tool === 'brush' ? st.brush : st.eraser).size * z) / 2; g.lineWidth = 1; for (const [c, k] of [['rgba(10,12,20,.8)', 1], ['#f5f2ea', 0]]) { g.beginPath(); g.arc(pointer[0], pointer[1], Math.max(1.5, r) + k, 0, 7); g.strokeStyle = c; g.stroke(); } }
  }

  // ── the hand ──
  const spot = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, keysOf = (e) => ({ shift: e.shiftKey, alt: e.altKey, ctrl: e.ctrlKey || e.metaKey, pen: e.pointerType === 'pen', pressure: e.pointerType === 'pen' ? Math.max(0.02, e.pressure) : 1 });
  const cursor = () => { const g = st.tool === 'move' && pointer && !held ? tools.grip(flat.toPic(...pointer)) : null; cv.style.cursor = space || st.tool === 'hand' ? (held === 'pan' ? 'grabbing' : 'grab') : st.tool === 'zoom' ? 'zoom-in' : st.tool === 'move' ? (g ? (g.turn ? 'alias' : 'nwse-resize') : 'move') : st.tool === 'brush' || st.tool === 'erase' ? 'none' : 'crosshair'; };
  cv.addEventListener('pointerdown', (e) => {
    cv.focus && doc.activeElement && doc.activeElement !== doc.body && doc.activeElement.blur && doc.activeElement.blur(); const p = pointer = spot(e); cv.setPointerCapture(e.pointerId); e.preventDefault();
    if (e.button === 1 || space || st.tool === 'hand') { held = 'pan'; cursor(); return; } if (e.button) return;
    if (st.tool === 'zoom') { flat.zoomAt(p[0], p[1], e.altKey ? 0.5 : 2); refresh(); return; }
    held = 'tool'; flush(); session.ed.joined(); guarded(() => tools.down(flat.toPic(p[0], p[1]), keysOf(e))); cursor(); refresh();
  });
  cv.addEventListener('pointermove', (e) => {
    const p = spot(e); if (held === 'pan' && pointer) flat.pan(p[0] - pointer[0], p[1] - pointer[1]);
    if (held === 'tool') guarded(() => { const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) tools.move(flat.toPic(...spot(q)), keysOf(q)); }); pointer = p; cursor(); refresh();
  });
  const letGo = (e, keepIt) => { if (held === 'tool') guarded(() => (keepIt ? tools.up() : tools.cancel())); held = null; cursor(); panel.draw(); refresh(); };
  cv.addEventListener('pointerup', (e) => letGo(e, true)); cv.addEventListener('pointercancel', (e) => letGo(e, false)); cv.addEventListener('pointerleave', () => { if (!held) { pointer = null; refresh(); } }); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const p = spot(e); if (e.shiftKey) flat.pan(-e.deltaY - e.deltaX, 0); else flat.zoomAt(p[0], p[1], Math.exp(-Math.max(-300, Math.min(300, e.deltaY)) / 500)); refresh(); }, { passive: false });
  page.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  page.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); bring(f, e.target === cv ? (() => { const [x, y] = flat.toPic(...spot(e)), d = session.ed.doc; return [((x % d.width) + d.width) % d.width, ((y % d.height) + d.height) % d.height]; })() : null); });

  const PLAIN = { x: () => { [st.fg, st.bg] = [st.bg, st.fg]; strip(); }, d: () => { st.fg = '#101012'; st.bg = '#f5f2ea'; strip(); }, tab: () => show(VIEWS[(VIEWS.findIndex((v) => v[0] === st.view) + 1) % 3][0]), delete: () => acts.remove(), backspace: () => acts.remove(), '[': () => size(1 / 1.2), ']': () => size(1.2), '{': () => hard(-0.1), '}': () => hard(0.1) };
  const CTRL = { z: () => acts.undo(), y: () => acts.redo(), 's+z': () => acts.redo(), s: () => save(), o: () => shelf.show('all'), j: () => acts.duplicate(), 's+j': () => acts.cut(), g: () => acts.group(), 's+g': () => acts.ungroup(), e: () => acts.merge(), 's+n': () => acts.newLayer(), a: () => acts.all(), d: () => acts.none(), 's+i': () => acts.inverse(), l: () => acts.adjust('levels'), u: () => acts.adjust('hue'),
    0: () => { flat.fit(); refresh(); }, 1: () => { flat.actual(); refresh(); }, '+': () => near(2), '=': () => near(2), '-': () => near(0.5), ']': () => acts.up(), '[': () => acts.down(), backspace: () => acts.fillWith('bg') };
  const near = (f) => { flat.zoomAt(flat.view.W / 2, flat.view.H / 2, f); refresh(); }, sized = () => (st.tool === 'erase' ? st.eraser : st.brush), size = (f) => { const b = sized(), n = b.size * f; b.size = Math.min(2000, Math.max(1, f > 1 ? Math.ceil(n) : Math.floor(n))); strip(); refresh(); }, hard = (by) => { const b = sized(); b.hardness = Math.min(1, Math.max(0, Math.round((b.hardness + by) * 10) / 10)); strip(); };
  function onKey(e) {
    if (doc.querySelector('.ask-veil')) return; const t = e.target, typing = t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/^(range|checkbox|color)$/.test(t.type), k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey; let f = null;
    if (typing && !(ctrl && k === 's')) return;
    if (k === 'escape') { if (shelf.open) shelf.hide(); else if (tools.busy) { tools.cancel(); held = null; } else return; e.preventDefault(); wake(); return; }
    if (shelf.open && !(ctrl && k === 's')) return;
    if (k === ' ') { if (t && t.tagName === 'BUTTON') t.blur(); if (!space) { space = true; cursor(); refresh(); } e.preventDefault(); return; }
    if (e.altKey && k === 'backspace') f = () => acts.fillWith('fg'); else if (ctrl && !e.altKey) f = CTRL[e.shiftKey && CTRL[`s+${k}`] ? `s+${k}` : k]; else if (!e.altKey) { const to = TOOLS.find((x) => x.key === k); if (to) f = () => tool(to.id); else if (/^[0-9]$/.test(k)) f = () => { sized().opacity = k === '0' ? 1 : Number(k) / 10; strip(); }; else f = PLAIN[k]; if (k === 'tab' && t && t !== doc.body && t !== cv) f = null; }
    if (!f) return; e.preventDefault(); e.stopPropagation(); if (held && k !== '[' && k !== ']') return; f();
  }
  const onKeyUp = (e) => { if (e.key === ' ') { space = false; cursor(); refresh(); } }, onBlur = () => { space = false; };
  doc.addEventListener('keydown', onKey, true); doc.addEventListener('keyup', onKeyUp, true); win.addEventListener('blur', onBlur); doc.addEventListener('visibilitychange', wake);
  const watch = new win.ResizeObserver(refresh); watch.observe(flatBox); watch.observe(roadBox);

  // ── the words and marks round it ──
  function tool(id) { if (held) return; st.tool = id; marks(); strip(); cursor(); refresh(); }
  function show(id) { st.view = id; keep('view', id); marks(); refresh(); }
  function marks() {
    page.setAttribute('data-view', st.view); for (const b of toolbar.children) b.setAttribute('aria-pressed', String(b.getAttribute('data-tool') === st.tool));
    for (const [seg, v] of [[views, st.view], [eyes, st.eye]]) for (const b of seg.children) b.setAttribute('aria-pressed', String(b.getAttribute('data-id') === v)); speedText.textContent = `${st.speed} km/h`;
  }
  const pickers = (name, v, all, set) => h('div', { class: 'seg', role: 'group', 'aria-label': name }, all.map(([id, text]) => h('button', { type: 'button', text, 'aria-pressed': String(id === v), onclick: () => { set(id); strip(); } })));
  function strip() {
    const well = (which, title) => { const c = h('input', { type: 'color', value: st[which], title, 'aria-label': title }); c.addEventListener('input', () => { st[which] = c.value; }); c.addEventListener('change', () => strip()); return c; };
    wells.replaceChildren(well('fg', 'the colour'), well('bg', 'the other colour (X swaps them)'));
    const kids = [], b = sized(), row = (...a) => kids.push(...a), pct = (name, key) => props.slide(name, Math.round(b[key] * 100), { min: key === 'hardness' ? 0 : 1, max: 100, step: 1, unit: 'per cent' }, (v) => { b[key] = v / 100; });
    if (st.tool === 'brush' || st.tool === 'erase') row(props.slide('Size', b.size, { min: 1, max: 2000, step: 1, log: true, unit: 'pixels' }, (v) => { b.size = v; refresh(); }), pct('Hardness', 'hardness'), pct('Opacity', 'opacity'), pct('Flow', 'flow'));
    if (st.tool === 'brush' || st.tool === 'fill' || st.tool === 'shape' || st.tool === 'pick') row(h('div', { class: 'sws' }, SWATCHES.map((c) => h('button', { type: 'button', class: 'sw', style: `background:${c}`, 'aria-label': `colour ${c}`, 'aria-pressed': String(c === st.fg), onclick: () => app.colour(c) }))));
    if (st.tool === 'select') row(pickers('shape of the selection', st.frame, [['rect', 'Box'], ['ellipse', 'Round']], (v) => { st.frame = v; }));
    if (['select', 'lasso', 'wand'].includes(st.tool)) row(h('button', { type: 'button', text: 'None', title: 'Ctrl+D', onclick: () => acts.none() }), h('button', { type: 'button', text: 'Inverse', title: 'Ctrl+Shift+I', onclick: () => acts.inverse() }), h('button', { type: 'button', text: 'Soften', title: 'soften its edge', onclick: () => whole((ed) => (ed.doc.selection ? ed.feather(8) : say('Select a part first.')))() }), h('span', { class: 'dim', text: 'Shift adds, Alt takes away' }));
    if (st.tool === 'wand' || st.tool === 'fill') row(props.slide('Likeness', st.wand.tolerance, { min: 0, max: 255, step: 1 }, (v) => { st.wand.tolerance = v; })); if (st.tool === 'wand') row(pickers('which', st.wand.joined ? 'j' : 'e', [['j', 'Joined'], ['e', 'Everywhere']], (v) => { st.wand.joined = v === 'j'; }));
    if (st.tool === 'shape') row(pickers('shape', st.shape, [['rect', 'Box'], ['ellipse', 'Round'], ['polygon', 'Polygon'], ['star', 'Star']], (v) => { st.shape = v; }));
    if (st.tool === 'move') row(h('span', { class: 'dim', text: 'Drag to move. A corner sizes, just outside a corner turns. Ctrl takes hold of what is under the pointer.' }));
    if (st.tool === 'hand' || st.tool === 'zoom') row(h('button', { type: 'button', text: 'Fit', title: 'Ctrl+0', onclick: () => CTRL[0]() }), h('button', { type: 'button', text: '100 %', title: 'Ctrl+1', onclick: () => CTRL[1]() }), h('span', { class: 'dim', text: 'Space and drag moves the view, the wheel zooms, with any tool.' }));
    foot.replaceChildren(...kids);
  }
  function top() { if (!session.ed) return; if (doc.activeElement !== nameBox) nameBox.value = session.title; if (!busyFile) state.textContent = session.dirty() ? 'not saved' : session.name ? 'saved' : 'new'; undo.disabled = session.ed.at === 0; redo.disabled = session.ed.at >= session.ed.steps.length - 1; }
  /** Called at every change of the picture. While a hand is down the panel waits; the picture does not. */
  function changed() { if (!alive) return; top(); if (!tools.busy && !want.size) { if (st.layer && !has(st.layer)) { const l = session.ed.doc.layers; st.layer = l.length ? l[l.length - 1].id : null; st.on = 'pixels'; } if (st.on === 'mask' && st.layer && !L.layerOf(session.ed.doc, st.layer).mask) st.on = 'pixels'; if (!panelBusy()) panel.draw(); } wake(); }
  const panelBusy = () => { const a = doc.activeElement; return !!a && a.type === 'range' && panel.root.contains(a) && a.matches(':active'); };
  function opened() { const d = session.ed.doc, l = d.layers; view = L.createView(); img = null; page.removeAttribute('data-ready'); tools.forget(); want = new Map(); st.layer = l.length ? l[l.length - 1].id : null; st.on = 'pixels'; flat.picture(d.width, d.height); flat.resize(); flat.fit(); top(); panel.draw(); strip(); marks(); refresh(); }
  store.list().then((f) => { names = f.map((t) => t.name); }).catch(() => {});
  if (session.ed) opened(); else { marks(); strip(); }

  return {
    say, save, opened, changed, shelf, state: st, flat, get road() { return road; },
    /** the way out has begun: the bar is the hub's again */
    leaving() { tops.classList.add('out'); },
    unmount() {
      alive = false; if (asked) win.cancelAnimationFrame(asked); if (sayT) win.clearTimeout(sayT); watch.disconnect(); doc.removeEventListener('keydown', onKey, true); doc.removeEventListener('keyup', onKeyUp, true); win.removeEventListener('blur', onBlur); doc.removeEventListener('visibilitychange', wake);
      shelf.hide(); if (road) road.dispose(); tops.remove(); root.replaceChildren(); view = null; img = null; source = null;
    },
  };
}

module.exports = { mount, ...require('./files.js') };
