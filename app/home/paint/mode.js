// app/home/paint/mode.js: THE PAINT MODE. The hub's panels rise away, a few tools with their names come in at the left, and the car that stands there is painted:
// pick, point, see it on the car, click; then its handles are on the car. Loaded when it is first entered, so the hub opens without it.
//
//   mountPaintMode({ doc, layer, head, home, world, invoke, setMode, nav, closer, askChoice }) -> { enter(), leave(), isOpen(), closeAsk(), save(), lost() }
//     layer: the element over the stage; head: the page's header, which gets the mode's bar; world(): the world's element that stands now
//
// WHO DOES WHAT. The car, its dress, the camera and the design in hand: world/painting.js. Where a design lies, the layers and every step back, the skin's files: the worker
// (worker.js, job.js). Here: the hand, the tools and what is said. Nothing here holds a picture of its own of what is painted: it asks (S.state is the worker's last word).
'use strict';

const D = require('./designs.js'), { sendFiles } = require('../../lib/nativefiles.js'), { ALSO } = require('../../../src/paint/lay.js'), { sized } = require('../../../src/paint/place.js');

const N = {   // CSS pixels, metres on the car, milliseconds, degrees
  design: { size: 0.9, number: 0.6, min: 0.06, max: 6, wheel: 1.09, turn: 5, pop: 160, popFrom: 1.06 }, handles: { dot: 13, out: 14 }, brush: { size: 0.09, min: 0.01, max: 0.5, reach: 1.2, side: 2048 },
  slip: 5, thumb: 52, name: 40, picture: { side: 1024, letters: 900000 }, sent: 12e6,   // sent: bytes written to the card in one frame at most
};
const COLOURS = ['#f5f2ea', '#12131c', '#8b8f9c', '#d5122e', '#ff6a13', '#ffc21a', '#19a35b', '#16c2c2', '#1557d9', '#0b1f5c', '#7a2bd1', '#ff2d87'];
const FINISH = { gloss: 'Gloss', matte: 'Matte', metallic: 'Metallic', pearl: 'Pearl', chrome: 'Chrome' }, READS = { text: true, number: true, picture: true };
const WORD = { colour: 'Colour', shapes: 'Shapes', text: 'Text', number: 'Number', brush: 'Brush', picture: 'Picture', parts: 'Parts' };
const ICON = { colour: 'M13 2 C13 2 5 11 5 16.5 A8 8 0 0 0 21 16.5 C21 11 13 2 13 2 Z', shapes: 'M3 16 L10 4 L17 16 Z M15 12 h9 v10 h-12 v-4 h6 Z', text: 'M4 4 H22 V9 H19.5 V7 H14.6 V20 H17 V22.5 H9 V20 H11.4 V7 H6.5 V9 H4 Z', number: 'M13 2 A11 11 0 1 0 13 24 A11 11 0 1 0 13 2 Z M9 7.5 H18 V9.6 L13.6 19 H10.8 L15 10 H9 Z', brush: 'M22 2 C23.5 3.5 23.5 4.5 22.5 6 L14 16 L10.5 12.5 L20 3 C20.8 2.2 21.3 1.8 22 2 Z M9 14 L12.4 17.4 C12.4 21.5 9 23.8 3 23 C5.5 21.5 4.5 19.5 5.4 17 C6 15.3 7.4 14.2 9 14 Z', picture: 'M2 4 H24 V22 H2 Z M4.5 19.5 H21.5 L16 11.5 L12.2 16.4 L9.6 13.6 Z M8 7 A2.2 2.2 0 1 0 8 11.4 A2.2 2.2 0 1 0 8 7 Z', parts: 'M13 3 A10 10 0 1 0 13 23 A10 10 0 1 0 13 3 Z M13 9 A4 4 0 1 1 13 17 A4 4 0 1 1 13 9 Z' };
const GLYPH = { size: 'M-5 5 L5 -5 M0 -5 L5 -5 L5 0 M-5 0 L-5 5 L0 5', turn: 'M5 -1 A5.4 5.4 0 1 0 3.6 4 M5.6 -5.4 L5.2 -0.8 L0.8 -1.6', mirror: 'M0 -6 L0 6 M-2.5 -4 L-6 4 L-2.5 4 Z M2.5 -4 L6 4 L2.5 4 Z', del: 'M-4 -4 L4 4 M4 -4 L-4 4' };
const HINT = { colour: 'The whole body.', shapes: 'Pick one, then point at the car.', brush: 'Paint on the car. Drag beside it, or with the right button, to turn it.', picture: 'A picture of your own, PNG or JPG. You can also drop it on the car.', parts: 'Click a part of the car, or its word.' };
const ASK = [{ label: "Don't save", value: 'discard', kind: 'quiet' }, { label: 'Cancel', value: 'cancel' }, { label: 'Save', value: 'save', kind: 'main', default: true }];
const INSIDE = new Set(['steering wheel', 'cockpit']);   // the parts that are looked at through glass (src/paint/parts.js)
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => add(a, b, -1);
/** What of a part a colour can be put on (src/paint/parts.js looks, as the worker answers them). */
const takers = (looks) => looks.filter((l) => l.takes);
/** A part's THINGS, what a person would want in a colour of its own: the pipes and the turbine of an engine. Of one or more looks, which take their colour together. */
const thingsOf = (p) => { const by = new Map(); for (const l of p.looks) { const k = l.thing || l.key; if (!by.has(k)) by.set(k, { key: k, word: l.thingWord || p.word, looks: [] }); by.get(k).looks.push(l); } return [...by.values()]; };
const shapeOf = (spec, size) => { const w = D.wideOf(spec); return [size * Math.sqrt(w), size / Math.sqrt(w)].map((v) => clamp(v, 0.01, 11)); };
const reachOf = (w, h) => Math.min(1.2, 0.25 + Math.max(w, h) / 2);
/** src/paint/place.js's place for a design held before the car, with no car needed for it. */
function heldAt(view, at, w, h, turn) { const c = Math.cos(turn), s = Math.sin(turn); return { eye: view.eye.slice(), at, right: add(view.right.map((v) => v * c), view.up, s), up: add(view.up.map((v) => v * c), view.right, -s), toward: view.forward.slice(), w, h, reach: reachOf(w, h), own: false, flat: false, flip: false, side: 0 }; }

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
  const say = el('p', { id: 'pt-say' }), words = el('div', { id: 'pt-parts', hidden: true }), tip = el('span', { id: 'pt-tip', hidden: true }), strip = el('div', { id: 'pt-strip' }), file = el('input', { type: 'file', accept: 'image/png,image/jpeg', hidden: true }); say.setAttribute('role', 'status');
  layer.replaceChildren(pane, svg, el('div', { id: 'pt-tools' }), words, el('div', { id: 'pt-layers' }), el('div', { id: 'pt-foot' }, say, strip), tip, file); words.setAttribute('role', 'group'); words.setAttribute('aria-label', 'the parts of the car');

  // ---- what is going on ----
  let P = null, worker = null, asks = new Map(), askId = 0, open = false, entering = null, S = null, stash = null, raf = 0, going = null;
  const fresh = () => ({ car: null, from: '', takes: null, parts: [], pictures: [], state: { layers: [], base: null, parts: {}, undo: false, redo: false, dirty: false }, tool: null, held: null, sel: null, part: null, thing: null, over: null, mouse: null, hit: null, far: 9, col: COLOURS[0], brushCol: COLOURS[4], brush: N.brush.size, brushMirror: false, size: N.design.size, flat: false, text: 'SPEED', number: '7', saved: null, saving: null, words: '', busy: 0 });
  const sayIt = (t) => { say.textContent = t || ''; };
  const failed = (e) => { const m = String((e && e.message) || e); log(`paint: ${e && e.stack ? e.stack : e}`); sayIt(m); };
  const sel = () => S.state.layers.find((l) => l.id === S.sel) || null, specOf = (l) => l && l.data, partOf = (k) => S.parts.find((p) => p.key === k) || null, body = () => S.parts.find((p) => p.body) || null, looksOf = (p, thing = null) => (thing && thingsOf(p).find((t) => t.key === thing) || p).looks;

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
  /** An edit: what the worker says of it is shown whole, the picture first. */
  async function edit(what, ...args) { S.busy++; try { const r = await run(what, args); await toCard(r.pieces); took(r); return r; } finally { S.busy--; } }
  function took(r) { if (!open || !r.state) return; S.state = r.state; if (S.sel && !sel()) S.sel = null; looks(); if (r.twice > 0.01) sayIt(ALSO); refresh(); }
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
        if (again && stash.car === P.car && stash.skin === P.skin) { stash = null; await dress(); const r = await run('all'); await toCard(r.pieces); S.takes = S.pictures.length > 0; took(r); sayIt('Your work is as you left it.'); return; }
        if (again) { stash = null; worker.terminate(); worker = null; S = fresh(); }
        S.car = P.car; S.from = P.skin || ''; const names = c ? c.skins.map((s) => s.name.toLowerCase()) : []; let k = 1; while (names.includes(`my skin ${k}`)) k++; name.value = `My skin ${k}`; sayIt('Reading the car…'); refresh();
        if (!worker) begin(); const list = await P.listing(), own = [], mine = (list.skins && list.skins[S.from]) || [];
        for (const f of mine) if (/\.(dds|png|jpe?g)$/i.test(f)) own.push(f);
        const read = async (f) => new Uint8Array(await P.read(f)), [kept, kn5, ...skin] = await Promise.all([keptOf(), read(list.kn5), ...own.map(async (f) => ({ name: f.split(/[\\/]/).pop(), bytes: await read(f) }))]);   // side by side: each piece of a file waits for the page's turn
        let r = await run('open', [{ kn5, own: skin, ...(kept ? { layers: kept } : {}) }], [kn5.buffer, ...new Set(skin.map((s) => s.bytes.buffer))]);
        if (r.need) { const decoded = []; for (const n of r.need) decoded.push(await P.points(n)); r = await run('open', [{ decoded }], decoded.map((d) => d.rgba.buffer)); }
        if (!open) return; S.takes = r.takes; S.kept = !!kept; S.parts = r.parts; S.pictures = r.pictures; S.base = r.base;
        const made = dress(), slow = win.setTimeout(() => sayIt('Making the paint ready. This can take a few seconds more.'), 1500); try { await made; } finally { win.clearTimeout(slow); } await toCard(r.pieces); for (const l of r.state.layers) if (l.data && l.data.src) await D.imageOf(l.data.src).catch(() => null);
        took(r); if (S.tool === null && !S.takes) S.tool = 'parts'; refresh(); sayIt(S.takes ? kept ? 'This skin opens with its layers. Pick a tool, or click a design on the car.' : 'Pick a tool. Drag to turn the car.' : HINT.parts);
      } catch (e) { const m = String((e && e.message) || e); failed(e); if (!P) { await wait(1800); if (open) { exit(); const t = doc.querySelector('#scan-words'); if (t) { t.textContent = `Paint did not open: ${m}`; t.title = m; } } } }
    })());
  }
  const wait = (ms) => new Promise((r) => win.setTimeout(r, ms));
  async function keptOf() { try { const all = await invoke('skin_kept', { car: P.dir }); if (!all.some((k) => k.folder === S.from && k.there !== false)) return null; return new Uint8Array(await invoke('skin_layers', { car: P.dir, folder: S.from })); } catch (e) { log(`paint: the kept layers were not read: ${e && e.message ? e.message : e}`); return null; } }

  // ---- where the pointer is, once a frame ----
  const at = (e) => { const r = pane.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let aiming = false, press = null, grab = null, stroke = null, popped = null;
  const spotOf = (d) => add(P.view().eye, d, S.far);
  async function aim() {
    if (aiming || !P || S.takes === null) return; aiming = true; const m = S.mouse, h = S.held;
    try { const v = P.view(), [w, hh] = h ? shapeOf(h.spec, h.size) : [0, 0], dir = P.ray(m.x, m.y), r = await run('aim', [v.eye, dir, h && h.flat ? { view: v, lie: { w, h: hh, turn: h.turn } } : {}]), at = S.tool === 'parts' && r.hit ? await through(r.hit, dir) : r.hit; if (!open) return;
      S.hit = at; S.hitAt = m; if (r.hit) S.far = r.hit.far; if (S.held === h && h) h.lie = r.placement; pointed(); } catch (e) { failed(e); } finally { aiming = false; if (S.mouse !== m && S.mouse) aim(); }
  }
  /** What is seen through a clear pane is what is pointed at: the steering wheel behind the windshield. Where nothing of the cockpit lies behind it, the pane itself. */
  async function through(pane, dir) { for (let n = 0, h = pane; n < 4 && h && P && P.clear(h.look); n++) { h = await run('hit', [add(h.at, dir, 0.01), dir]); if (h && INSIDE.has(h.part) && !P.clear(h.look)) return h; } return pane; }
  function pointed() {   // what the last answer means
    const h = S.hit, turning = press && press.slip, over = S.held && h && (h.paint || !S.held.flat); pane.style.cursor = turning ? 'grabbing' : over ? 'none' : S.held ? 'not-allowed' : S.tool === 'brush' && h && h.paint ? 'none' : S.tool === 'parts' && h && h.part ? 'pointer' : 'grab';
    lit(turning);
    if (S.held && !turning) sayIt(over ? 'Click to put it there. Wheel: size. Shift and wheel: turn.' : h ? 'Not here: this part has no layout. Any of the painted body will do.' : 'Point at the car.');
  }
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
  const canvases = new Map();
  /** A design's picture, drawn once for each look of it. */
  function canvasOf(spec) { const key = [spec.kind, spec.design, spec.text, spec.colour, spec.src].join('|'); let c = canvases.get(key); if (!c) { c = D.drawLayer(spec, el('canvas', { width: D.SIDE, height: D.SIDE })); canvases.set(key, c); if (canvases.size > 24) canvases.delete(canvases.keys().next().value); } return [c, key]; }
  const stage = el('canvas', { width: D.SIDE, height: D.SIDE });   // the one canvas the card reads a held design from
  let staged = null; function show(spec, placement, opacity) { const [c, key] = canvasOf(spec); if (staged !== key) { const g = stage.getContext('2d'); g.clearRect(0, 0, D.SIDE, D.SIDE); g.drawImage(c, 0, 0); staged = key; } P.hold(stage, key, placement, opacity); }
  const pointsOf = (spec) => { const [c] = canvasOf(spec), q = c.getContext('2d').getImageData(0, 0, c.width, c.height); return { width: q.width, height: q.height, rgba: new Uint8Array(q.data.buffer) }; };
  function frame() {
    if (!open || !P) return; raf = win.requestAnimationFrame(frame);
    if (S.mouse && !grab && !stroke && (S.mouse !== S.hitAt || !P.still())) aim();
    if (stroke) strokeOn(); else if (grab && grab.placement) show(grab.spec, grab.placement, grab.opacity);
    else if (S.held && S.hit && (S.hit.paint || !S.held.flat) && S.mouse && !(press && press.slip)) { const [w, h] = shapeOf(S.held.spec, S.held.size), p = S.held.flat ? S.held.lie : heldAt(P.view(), spotOf(P.ray(S.mouse.x, S.mouse.y)), w, h, S.held.turn); if (p) show(S.held.spec, p, 1); }
    else if (popped) { const u = (win.performance.now() - popped.t) / N.design.pop, k = N.design.popFrom + (1 - N.design.popFrom) * (1 - Math.pow(1 - Math.min(1, u), 3)); if (popped.done && u >= 1) { popped = null; P.letGo(); } else show(popped.spec, { ...popped.p, w: popped.p.w * k, h: popped.p.h * k }, 1); }
    else P.letGo();
    handles();
  }

  // ---- its handles, on the car ----
  function corners(p) { return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => P.spot(add(add(p.at, p.right, a * p.w / 2), p.up, b * p.h / 2))); }
  const inside = (p, c) => { let r = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) if ((c[i][1] > p[1]) !== (c[j][1] > p[1]) && p[0] < (c[j][0] - c[i][0]) * (p[1] - c[i][1]) / (c[j][1] - c[i][1]) + c[i][0]) r = !r; return r; };
  let drawn = '', box = null;
  function handles() {
    const l = sel(), d = specOf(l), p = grab && grab.placement ? grab.placement : d && d.placement, v = P.view(); box = null; let ring = null, c = null;
    if (S.tool === 'brush' && S.mouse && S.hit && S.hit.paint && !(press && press.slip)) ring = [S.mouse.x, S.mouse.y, S.brush / (S.hit.far * dot(P.ray(S.mouse.x, S.mouse.y), v.forward) * v.t) * v.h / 2];
    if (p && d.kind !== 'brush' && !S.held && l.visible && dot(p.toward, sub(p.at, v.eye)) / Math.hypot(...sub(p.at, v.eye)) > 0.12) { c = corners(p); box = { c, mid: P.spot(p.at) }; }
    const key = JSON.stringify([ring, c && c.map((q) => q.map((x) => Math.round(x * 4))), d && d.mirror, S.sel]); if (key === drawn) return; drawn = key; svg.replaceChildren();
    if (ring) svg.append(sv('circle', { cx: ring[0], cy: ring[1], r: ring[2], class: 'pt-ring' })); if (!c) return; const line = c.map((q) => q.join()).join(' ');
    svg.append(sv('polygon', { points: line, class: 'pt-shade' }), sv('polygon', { points: line, class: 'pt-frame grab', 'data-h': 'move' }));
    ['mirror', 'turn', 'size', 'del'].forEach((k, i) => { const q = c[i], m = box.mid, u = [q[0] - m[0], q[1] - m[1]], r = Math.hypot(...u) || 1, o = [clamp(q[0] + u[0] / r * N.handles.out, 96, v.w - 90), clamp(q[1] + u[1] / r * N.handles.out, 20, v.h - 130)], g = sv('g', { transform: `translate(${o[0]} ${o[1]})`, class: `grab pt-handle${k === 'mirror' && d.mirror ? ' on' : ''}`, 'data-h': k, id: `pt-h-${k}` });
      const t = sv('title', {}); t.textContent = { mirror: 'On the other side too', turn: 'Turn', size: 'Size', del: 'Remove' }[k]; g.append(t, sv('circle', { r: N.handles.dot }), sv('path', { d: GLYPH[k], class: k === 'mirror' ? 'full' : '' })); svg.append(g); });
  }
  svg.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('[data-h]'), l = sel(), d = specOf(l); if (!g || !l || !d.placement || e.button || S.saving !== null) return; e.preventDefault(); const k = g.dataset.h; if (k === 'del') return void remove(); if (k === 'mirror') return void again({ mirror: !d.mirror });
    const p = at(e), m = box.mid; grab = { k, id: l.id, spec: d, start: d.placement, placement: null, opacity: l.opacity, off: [m[0] - p[0], m[1] - p[1]], r: Math.hypot(p[0] - m[0], p[1] - m[1]) || 1, a: Math.atan2(p[1] - m[1], p[0] - m[0]), from: p, slip: false, lifted: false }; svg.setPointerCapture(e.pointerId);
  });
  function pull(p) {
    const g = grab, s = g.start; if (Math.hypot(p[0] - g.from[0], p[1] - g.from[1]) > N.slip) g.slip = true; if (!g.slip) return;
    if (!g.lifted) { g.lifted = true; g.placement = s; run('lift', [g.id]).then((r) => toCard(r.pieces)).catch(failed); }
    if (g.k === 'move') { g.goal = [p[0] + g.off[0], p[1] + g.off[1]]; wish('move', async () => { const v = P.view(), r = await run('aim', [v.eye, P.ray(...g.goal), {}]); if (grab !== g || !r.hit || !r.hit.paint) return; g.placement = await run('placed', [g.placement, 'moved', { view: v, hit: r.hit }]); }); return; }
    const m = P.spot(s.at); if (g.k === 'size') { const k = clamp(Math.hypot(p[0] - m[0], p[1] - m[1]) / g.r, N.design.min / Math.max(s.w, s.h), 11 / Math.max(s.w, s.h)); g.placement = sized(s, Math.max(0.005, s.w * k), Math.max(0.005, s.h * k)); }
    if (g.k === 'turn') { let t = (Math.atan2(p[1] - m[1], p[0] - m[0]) - g.a) / RAD; g.by = -t * RAD; const c = Math.cos(g.by), q = Math.sin(g.by); g.placement = { ...s, right: add(s.right.map((v) => v * c), s.up, q), up: add(s.up.map((v) => v * c), s.right, -q) }; }
  }
  async function letDown() { const g = grab; if (!g.slip) { grab = null; if (g.k === 'move') await pick(g.from); return; } while (wishes.has('move')) await frames(); await lay({ ...g.spec }, g.placement, { id: g.id }).catch(async (e) => { failed(e); await edit('lift', null); }); if (grab === g) grab = null; }

  // ---- the pointer ----
  pane.addEventListener('pointerdown', (e) => { if (!P || S.saving !== null) return; if (doc.activeElement && doc.activeElement !== doc.body) doc.activeElement.blur(); const p = at(e); S.mouse = { x: p[0], y: p[1] }; press = { p, last: p, slip: false, b: e.button }; pane.setPointerCapture(e.pointerId); if (S.tool === 'brush' && !e.button && S.hit && S.hit.paint && S.takes) startStroke(p); });
  win.addEventListener('pointermove', (e) => { if (!open || !P) return; const p = at(e); if (S.over && !(e.target.closest && e.target.closest('#pt-parts, #pt-strip'))) S.over = null; if (grab) return pull(p); if (stroke) { S.mouse = { x: p[0], y: p[1] }; for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) stroke.todo.push(at(q)); return; } if (!press && !(e.target.closest && e.target.closest('#pt-pane, #pt-over'))) { S.mouse = null; S.hit = null; lit(); return; } S.mouse = { x: p[0], y: p[1] };
    if (!press) return; if (Math.hypot(p[0] - press.p[0], p[1] - press.p[1]) > N.slip) press.slip = true; if (press.slip) { P.drag(p[0] - press.last[0], p[1] - press.last[1]); pane.style.cursor = 'grabbing'; } press.last = p; });
  win.addEventListener('pointerup', (e) => { if (!open || !P) return; if (grab) return void letDown(); if (stroke) { press = null; return void endStroke(); } const q = press; press = null; if (q && q.slip) return pointed(); if (!q || q.b) return; click(at(e)).catch(failed); });
  win.addEventListener('pointercancel', () => { if (!open || !P) return; press = null; if (grab) letDown(); if (stroke) endStroke(); });
  layer.addEventListener('contextmenu', (e) => e.preventDefault());
  layer.addEventListener('wheel', (e) => { if (!P || !(e.target.closest('#pt-pane, #pt-over'))) return; e.preventDefault(); const up = (e.deltaY || e.deltaX) < 0, l = sel(), over = !S.held && box && inside(at(e), box.c) && l;   // (Shift turns a mouse's wheel sideways)
    if (S.tool === 'brush' && !over) { S.brush = clamp(S.brush * (up ? 1.15 : 1 / 1.15), N.brush.min, N.brush.max); stripNow(); return; }
    if (S.held) { if (e.shiftKey || e.altKey) S.held.turn -= (up ? -1 : 1) * N.design.turn * RAD; else S.size = S.held.size = clamp(S.held.size * (up ? N.design.wheel : 1 / N.design.wheel), N.design.min, N.design.max); if (S.mouse) S.mouse = { ...S.mouse }; return; }
    if (over) { const p = specOf(l).placement, k = up ? N.design.wheel : 1 / N.design.wheel, by = (up ? 1 : -1) * N.design.turn * RAD; wish('wheel', async () => { const now = sel(); if (!now || now.id !== l.id) return; const q = specOf(now).placement, next = e.shiftKey || e.altKey ? await run('placed', [q, 'turned', { by }]) : sized(q, clamp(q.w * k, 0.01, 11), clamp(q.h * k, 0.01, 11)); await lay(specOf(now), next, { id: l.id, key: `wheel ${l.id}` }); }); return void p; }
    P.nearer(up); }, { passive: false });
  async function click(p) {
    S.mouse = { x: p[0], y: p[1] }; if (S.takes === null) return; while (aiming) await frames(); await aim();
    if (S.held) { if (S.hit && (S.hit.paint || !S.held.flat)) await drop(); return; } if (S.tool === 'parts') { const { p, thing } = thingAt(S.hit); return choose(p && p.key, thing); } if (S.tool !== 'brush') await pick(p);
  }
  async function pick(p) { const id = S.takes ? await run('pick', [P.view().eye, P.ray(...p)]) : null; S.sel = id; if (id) S.tool = null; refresh(); if (id) sayIt('Pull its frame to move it. Its corners size, turn, mirror and remove it.'); }

  // ---- a design put down ----
  async function lay(spec, placement, more = {}) { const { placement: _p, mirror = false, reads: _r, ...bare } = spec; return edit('put', { design: pointsOf(bare), spec: bare, placement, mirror, reads: !!READS[bare.kind], name: WORD[bare.kind === 'shape' ? 'shapes' : bare.kind], ...more }); }
  async function drop() {
    const h = S.held, v = P.view(), [w, hh] = shapeOf(h.spec, h.size), p = h.flat ? h.lie : heldAt(v, S.hit.at, w, hh, h.turn); if (!p) return; S.held = null; S.tool = null; const mine = popped = { spec: h.spec, p, t: win.performance.now(), done: false };
    try { const r = await lay({ ...h.spec, mirror: h.mirror }, p); S.sel = r.id; if (!(r.area > 0)) { hold(h.spec, { size: h.size, turn: h.turn, flat: h.flat, mirror: h.mirror }); sayIt('Nothing of it would lie on paint there. The painted body is what takes a design.'); } else if (!(r.twice > 0.01)) sayIt('It is on the car. Pull its frame to move it, or turn the car and go on.'); } finally { mine.done = true; refresh(); }
  }
  /** The chosen design once more, with other values: another colour, word or side. */
  async function again(values, key) { const l = sel(), d = l && { ...specOf(l), ...values }; if (!l || !d.placement) return; let p = d.placement; if (values.text !== undefined || values.design !== undefined) { const [w, h] = shapeOf(d, 1), k = p.h / h; p = sized(p, clamp(w * k, 0.01, 11), p.h); } const r = await lay(d, p, { id: l.id, ...(key ? { key: `${key} ${l.id}` } : {}) }); if (values.mirror !== undefined) sayIt(!values.mirror ? 'On this side only.' : r.sides === 2 ? 'It is on the other side too.' : 'It lies across the middle, so the car shows it once. Moved to a side, it will be on both.'); }
  async function remove() { if (!S.sel) return; const id = S.sel; S.sel = null; await edit('remove', id).catch(failed); sayIt('Removed. Undo brings it back.'); }
  async function turnFlat() { const l = sel(), d = specOf(l), v = P.view(), p = d.placement, eye = p.eye || add(p.at, p.toward, -0.5), r = await run('aim', [eye, sub(p.at, eye), {}]); if (!r.hit) return; const q = await run('placed', [p, 'flat', { view: v, hit: r.hit, flat: !p.flat }]); await lay(d, q, { id: l.id }); }
  function hold(spec, more = {}) { S.sel = null; S.held = { spec: { design: '', text: '', colour: S.col, ...spec }, size: S.size, turn: 0, flat: S.flat, mirror: false, lie: null, ...more }; if (S.mouse) S.mouse = { ...S.mouse }; refresh(); sayIt('Point at the car.'); }
  const undo = async (what) => { if (S.busy || !S.state[what]) return; S.held = null; await edit(what).catch(failed); };

  // ---- the brush: painted on a pane of glass before the eye, and the glass laid on the car as any design is ----
  let glass = null;
  /** The pane, made and sent to the card as the brush is taken: the first stroke would wait for it. In the page's own memory, for it is read back after every stroke. */
  function glassReady() { if (!glass) { glass = el('canvas', { width: N.brush.side, height: N.brush.side }); glass.g = glass.getContext('2d', { willReadFrequently: true }); } const v = P.view(); D.strokeOn(glass.g, S.brushCol, 8, [9, 9], [9, 9]); P.hold(glass, 'glass', heldAt(v, add(v.eye, v.forward, 5), 1, 1, 0), 0); }
  function startStroke(p) {
    const v = P.view(), k = N.brush.side / Math.max(v.w, v.h); if (!glass) glassReady();
    glass.g.clearRect(0, 0, glass.width, glass.height); const D0 = S.hit.far * dot(P.ray(...p), v.forward), h = 2 * D0 * v.t, w = h * v.w / v.h;
    stroke = { v: { ...v, eye: v.eye.slice() }, k, D: D0, w, h, r: Math.max(0.75, S.brush / h * v.h / 2 * k), colour: S.brushCol, last: p.map((x) => x * k), todo: [p], box: null, key: `glass ${win.performance.now()}` };
    stroke.p = { eye: v.eye.slice(), at: add(v.eye, v.forward, D0), right: v.right.slice(), up: v.up.slice(), toward: v.forward.slice(), w, h, reach: N.brush.reach, own: true, flat: false, flip: false, side: 0 };
  }
  function strokeOn() { const s = stroke; let b = null; for (const q of s.todo.splice(0)) { const to = q.map((x) => x * s.k), t = D.strokeOn(glass.g, s.colour, s.r, s.last, to); s.last = to; b = b ? [Math.min(b[0], t[0]), Math.min(b[1], t[1]), Math.max(b[2], t[2]), Math.max(b[3], t[3])] : t; }
    P.hold(glass, s.key, s.p, 1, [0, 0, s.v.w * s.k / glass.width, s.v.h * s.k / glass.height]);
    if (b) { const x0 = clamp(Math.floor(b[0]), 0, glass.width), y0 = clamp(Math.floor(b[1]), 0, glass.height), x1 = clamp(Math.ceil(b[2]), 0, glass.width), y1 = clamp(Math.ceil(b[3]), 0, glass.height); P.touch(glass, x0, y0, x1 - x0, y1 - y0); s.box = s.box ? [Math.min(s.box[0], x0), Math.min(s.box[1], y0), Math.max(s.box[2], x1), Math.max(s.box[3], y1)] : [x0, y0, x1, y1]; } }
  async function endStroke() {
    strokeOn(); const s = stroke, [x0, y0, x1, y1] = [s.box[0], s.box[1], Math.min(s.box[2], Math.ceil(s.v.w * s.k)), Math.min(s.box[3], Math.ceil(s.v.h * s.k))]; if (s.over || x1 <= x0 || y1 <= y0) { stroke = null; return; } s.over = true;
    const q = glass.g.getImageData(x0, y0, x1 - x0, y1 - y0), W = s.v.w * s.k, H = s.v.h * s.k, cx = ((x0 + x1) / 2 / W - 0.5) * s.w, cy = (0.5 - (y0 + y1) / 2 / H) * s.h, p = { ...s.p, at: add(add(s.p.at, s.p.right, cx), s.p.up, cy), w: (x1 - x0) / W * s.w, h: (y1 - y0) / H * s.h };
    const top = S.state.layers.at(-1), onto = top && top.data && top.data.kind === 'brush' && top.visible && !!top.data.mirror === S.brushMirror ? top.id : null;
    try { await edit('put', { design: { width: q.width, height: q.height, rgba: new Uint8Array(q.data.buffer) }, spec: { kind: 'brush', colour: s.colour }, placement: p, mirror: S.brushMirror, reads: false, name: 'Brush', ...(onto ? { onto } : {}) }); } catch (e) { failed(e); } stroke = null;
  }

  // ---- the tools, the strip under the car, the layers ----
  function tool(t) {
    if (S.saving !== null) return; S.held = null; S.sel = null; S.part = S.thing = S.over = null; S.tool = S.tool === t ? null : t; lit(); sayIt(HINT[S.tool] || '');
    if (S.tool === 'text') hold({ kind: 'text', design: 'slant', text: S.text }); else if (S.tool === 'number') hold({ kind: 'number', design: 'roundel', text: S.number }, { size: N.design.number }); else refresh(); if (S.tool === 'brush' && P) glassReady();
  }
  const row = (...k) => el('div', { className: 'pt-row' }, ...k), label = (t) => el('span', { className: 'lab', textContent: t });
  const button = (text, on, f, id) => { const b = el('button', { type: 'button', className: 'pt-btn', textContent: text,onclick: () => Promise.resolve(f()).catch(failed) }); if (id) b.id = id; if (on !== null) b.setAttribute('aria-pressed', !!on); return b; };
  function colours(now, f) { const any = el('input', { type: 'color', value: now || '#ffffff', title: 'any colour' }); any.setAttribute('aria-label', 'any colour'); const key = `colour ${Math.random()}`; any.oninput = () => f(any.value, key); return row(...COLOURS.map((c) => { const b = button('', now === c, () => f(c)); b.className = 'pt-btn pt-sw'; b.title = c; b.setAttribute('aria-label', c); b.dataset.c = c; const i = el('i'); i.style.background = c; b.append(i); return b; }), el('label', { className: 'pt-any', title: 'any colour' }, any)); }
  const choice = (words, list, now, f, id) => { const e = el('select', { id }, ...list.map(([v, n]) => el('option', { value: v, textContent: n, selected: v === now }))); e.setAttribute('aria-label', words); e.onchange = () => Promise.resolve(f(e.value)).catch(failed); return e; };
  const slider = (words, v, lo, hi, f) => { const i = el('input', { type: 'range', min: lo, max: hi, step: (hi - lo) / 100, value: v }), key = `slider ${Math.random()}`; i.setAttribute('aria-label', words); i.oninput = () => f(+i.value, key); return row(label(words), i); };
  const finishes = (now, f) => row(...Object.keys(FINISH).map((k) => button(FINISH[k], now === k, () => f(now === k ? null : k), `pt-f-${k}`)));
  let stripWas = '', stripFor = '';
  function stripNow(force) {
    const l = sel(), d = specOf(l), h = S.held, words = l ? d : h && READS[h.spec.kind] && h.spec.kind !== 'picture' ? h.spec : null, kids = [], first = () => (S.mouse ? (S.mouse = { ...S.mouse }) : 0), whole = body() ? body().looks.filter((l) => l.shines).map((l) => l.key) : [], finishOf = (keys) => { const f = keys.map((k) => (S.state.parts[k] || {}).finish || null); return f.length && f.every((x) => x === f[0]) ? f[0] : null; };
    const now = JSON.stringify([S.takes, S.tool, S.sel, S.part, S.thing, h && [h.spec.kind, h.spec.design, h.spec.colour, h.flat], d && [d.design, d.colour, d.mirror, d.placement && d.placement.flat], S.state.base, S.state.parts, S.col, S.brushCol, S.brush, S.brushMirror]); if (!force && now === stripWas) return; stripWas = now;
    if (strip.contains(doc.activeElement) && /^(INPUT|SELECT)$/.test(doc.activeElement.tagName) && doc.activeElement.type !== 'button' && stripFor === [S.tool, S.sel, S.part, S.thing].join()) return;   // he is at a field of it: it stays under his hand
    if (words && (words.kind === 'text' || words.kind === 'number')) {
      const i = el('input', { type: 'text', id: 'pt-words', value: words.text, maxLength: words.kind === 'number' ? 3 : 24 }), key = `words ${Math.random()}`; i.setAttribute('aria-label', WORD[words.kind]);
      i.oninput = () => { const t = i.value.toUpperCase(); if (l) wish('words', () => again({ text: t }, key)); else { h.spec = { ...h.spec, text: t }; S[words.kind] = t; first(); } }; kids.push(i, choice('style', words.kind === 'text' ? D.LETTERS : D.NUMBERS, words.design, (v) => { if (l) return again({ design: v }); h.spec = { ...h.spec, design: v }; first(); return refresh(); }, 'pt-style'));
    }
    if (words && words.kind !== 'picture' && words.kind !== 'brush') kids.push(colours(words.colour, (c, key) => { S.col = c; if (l) return wish('colour', () => again({ colour: c }, key)); h.spec = { ...h.spec, colour: c }; first(); return refresh(); }));
    if (l) { const key = `see ${l.id}`; kids.push(slider('See-through', 1 - l.opacity, 0, 0.95, (v) => wish('see', () => edit('change', l.id, { opacity: 1 - v }, key))));
      if (d.kind !== 'brush') kids.push(row(button('Other side too', d.mirror, () => again({ mirror: !d.mirror }), 'pt-mirror'), button('Flat on the panel', d.placement.flat, turnFlat, 'pt-flat'), button('Copy', null, copy, 'pt-copy'))); else kids.push(button('Remove', null, remove, 'pt-del'));
    } else if (h && words) kids.push(button('Flat on the panel', h.flat, () => { S.flat = h.flat = !h.flat; first(); refresh(); }));
    else if (S.tool === 'colour') { const own = button(S.takes ? "Maker's paint" : 'As it was', !S.state.base, () => edit('base', null), 'pt-own'); kids.push(own, colours(S.state.base, (c, key) => wish('base', () => edit('base', c, key))), finishes(finishOf(whole), (k) => edit('part', whole, { finish: k }))); }
    else if (S.tool === 'shapes') kids.push(row(...D.SHAPES.map((q) => { const b = button('', !!h && h.spec.design === q.id, () => hold({ kind: 'shape', design: q.id })); b.className = 'pt-btn pt-pick'; b.id = `pt-d-${q.id}`; b.title = q.name; b.setAttribute('aria-label', q.name); b.append(D.thumb({ kind: 'shape', design: q.id, colour: S.col }, 72, 52)); return b; })), colours(S.col, (c) => { S.col = c; if (h) h.spec = { ...h.spec, colour: c }; first(); refresh(); }));
    else if (S.tool === 'brush') kids.push(colours(S.brushCol, (c) => { S.brushCol = c; refresh(); }), slider('Size', Math.sqrt(S.brush), Math.sqrt(N.brush.min), Math.sqrt(N.brush.max), (v) => { S.brush = v * v; }), button('Other side too', S.brushMirror, () => { S.brushMirror = !S.brushMirror; refresh(); }));
    else if (S.tool === 'picture') kids.push(button('Choose a picture…', null, () => file.click(), 'pt-file'));
    else if (S.tool === 'parts' && partOf(S.part)) kids.push(...partStrip(partOf(S.part), finishOf));
    if (S.takes === false && !(S.tool === 'parts' && S.part) && S.tool !== 'colour') kids.unshift(el('p', { className: 'pt-no', id: 'pt-no-layout', textContent: "This car's maker gave its body no layout, so a design cannot lie on it. Colour and finish can, part by part: click one." }));
    const forWhat = [S.tool, S.sel, S.part, S.thing].join(), fresh1 = forWhat !== stripFor; stripFor = forWhat; strip.replaceChildren(...kids); if (fresh1 && kids.length) { strip.classList.remove('in'); void strip.offsetWidth; strip.classList.add('in'); }
    if (h && fresh1) { const i = strip.querySelector('#pt-words'); if (i) { i.focus(); i.select(); } }
  }
  /** What is chosen, a thing or a whole part: its word, and what can be done to it. The whole body's colour is the car's own, as under Colour. */
  function partStrip(p, finishOf) {
    const mine = looksOf(p, S.thing), can = takers(mine), shine = mine.filter((l) => l.shines).map((l) => l.key), all = p.body && !S.thing, now = can.map((l) => colourOf(p, l)), kids = [named(el('span', { className: 'disp pt-part' }), wordsOf(p, S.thing))];
    const some = can.map((l) => l.key), put = (c, key) => wish('part', () => (all ? edit('base', c, key) : edit('part', some, { colour: c }, key)));
    kids.push(can.length ? colours(now.every((c) => c === now[0]) ? now[0] : null, put) : el('p', { className: 'pt-no', id: 'pt-no-colour', textContent: 'Takes no colour: its maker gave it no picture.' }));
    if (shine.length) kids.push(finishes(finishOf(shine), (k) => edit('part', shine, { finish: k }))); if (!can.length && !shine.length) return kids;
    return [...kids, button('As it was', null, async () => { if (all) await edit('base', null); await edit('part', mine.map((l) => l.key), { colour: null, finish: null }); }, 'pt-was')];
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
  function copy() { const l = sel(); if (!l) return; const { placement: p, mirror, reads: _r, ...spec } = specOf(l), wide = D.wideOf(spec); hold(spec, { size: Math.min(N.design.max, p.w / Math.sqrt(wide)), mirror }); }
  function toolsNow() { layer.querySelector('#pt-tools').replaceChildren(...Object.keys(WORD).filter((t) => S.takes !== false || t === 'colour' || t === 'parts').map((t) => { const b = button('', S.tool === t, () => tool(t), `pt-t-${t}`); b.disabled = S.takes === null; b.innerHTML = `<svg viewBox="0 0 26 26" aria-hidden="true"><path fill-rule="evenodd" d="${ICON[t]}"/></svg>${WORD[t]}`; return b; })); }
  let layersWas = '';
  function layersNow() {
    const list = S.state.layers, key = JSON.stringify([S.sel, list.map((l) => [l.id, l.visible, l.data && [l.data.kind, l.data.design, l.data.text, l.data.colour, l.data.src]])]); if (key === layersWas) return; layersWas = key; let from = null;
    layer.querySelector('#pt-layers').replaceChildren(...list.slice().reverse().map((l) => { const b = button('', l.id === S.sel, () => { S.tool = null; S.held = null; S.sel = S.sel === l.id ? null : l.id; refresh(); }); b.className = `pt-btn pt-ly${l.visible ? '' : ' off'}`; b.title = 'Click: choose. Double click: hide or show. Drag: order.'; b.setAttribute('aria-label', l.name); b.append(D.thumb(l.data, N.thumb, 40)); b.ondblclick = () => edit('change', l.id, { visible: !l.visible }).catch(failed);
      b.draggable = true; b.ondragstart = () => { from = l.id; b.classList.add('moving'); }; b.ondragend = () => b.classList.remove('moving'); b.ondragover = (e) => e.preventDefault();
      b.ondrop = (e) => { e.preventDefault(); e.stopPropagation(); if (!from || from === l.id) return; const down = list.findIndex((q) => q.id === from) > list.indexOf(l), i = list.indexOf(l), above = down ? (i ? list[i - 1].id : null) : l.id; edit('order', from, above).catch(failed); }; return b; }));
  }
  function barNow() { const s = S.state, busy = S.saving !== null; bar.querySelector('#pt-undo').disabled = !s.undo || busy; bar.querySelector('#pt-redo').disabled = !s.redo || busy; bar.querySelector('#pt-save').disabled = !s.dirty || busy; name.disabled = busy; state.textContent = busy ? `saving… ${Math.round(S.saving * 100)}%` : s.dirty ? 'not saved' : S.words; }
  function refresh() { if (!open) return; toolsNow(); wordsNow(); stripNow(); layersNow(); barNow(); }

  // ---- a picture of his own ----
  async function takePicture(f) {
    if (!f || !S.takes) return; if (!/^image\/(png|jpeg)$/.test(f.type)) throw new Error('That is not a PNG or a JPG.');
    const src = await new Promise((res, rej) => { const r = new win.FileReader(); r.onerror = () => rej(new Error('That picture could not be read.')); r.onload = () => res(r.result); r.readAsDataURL(f); }), i = await D.imageOf(src);
    const k = Math.min(1, N.picture.side / Math.max(i.width, i.height)), c = el('canvas', { width: Math.max(1, Math.round(i.width * k)), height: Math.max(1, Math.round(i.height * k)) }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    let small = c.toDataURL('image/png'); for (let q = 0.92; small.length > N.picture.letters && q > 0.3; q -= 0.15) small = c.toDataURL('image/webp', q);   // it is kept with the layer, so that it can be moved another day too
    if (small.length > N.picture.letters) throw new Error('That picture is too large to keep.'); await D.imageOf(small); S.tool = 'picture'; hold({ kind: 'picture', src: small });
  }
  file.onchange = () => { const f = file.files[0]; file.value = ''; takePicture(f).catch(failed); };
  layer.addEventListener('dragover', (e) => e.preventDefault()); layer.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) { const p = at(e); S.mouse = { x: p[0], y: p[1] }; takePicture(e.dataTransfer.files[0]).catch(failed); } });

  // ---- saving, and out ----
  async function save() {
    if (!open || !P || S.saving !== null) return false; if (!S.state.dirty) return true; const title = name.value.trim(); if (!title) { sayIt('The skin needs a name.'); name.focus(); return false; }
    S.held = null; S.sel = null; S.saving = 0; refresh(); sayIt('Making the skin…');
    try {
      while (S.busy || stroke || wishes.size) await frames(); const preview = await P.shot(1022, 575), r = await run('save', [{ car: P.dir, from: S.from, title, preview }], [preview.buffer]);
      S.state = r.state; S.saved = r.folder; await P.listing(); home.addSkin(P.car, { id: r.folder, name: title }); S.words = `saved as “${title}”, it is in the car's list`; sayIt(''); const m = /^(.*?)(\d+)$/.exec(title); name.value = (m ? `${m[1]}${+m[2] + 1}` : `${title} 2`).slice(0, N.name); return true;   // a skin is never written over: the next save is the next one
    } catch (e) { failed(e); sayIt(`The skin was not saved: ${(e && e.message) || e}`); return false; } finally { S.saving = null; refresh(); }
  }
  const dirty = () => open && S && S.state.dirty, question = (title, message) => (dirty() ? askChoice(doc, { title, message, cancelValue: 'cancel', buttons: ASK }) : null);
  function exit() {
    if (!open) return; const p = P, to = S.saved; open = false; P = null; win.cancelAnimationFrame(raf); grab = press = stroke = popped = null; staged = null; aiming = false; wishes.clear(); drawn = layersWas = stripWas = stripFor = wordsWas = ''; tip.hidden = true; svg.replaceChildren();
    if (worker && !stash) { worker.terminate(); worker = null; asks.clear(); } canvases.clear(); delete doc.body.dataset.paint; setMode(null); win.setTimeout(() => { if (!open) { layer.hidden = true; bar.hidden = true; } }, 320);
    if (p && !stash) { going = p.leave(to).catch((e) => log(`paint: the car did not go back to its bay: ${e && e.message ? e.message : e}`)); if (to) { if (home.state.proto && home.state.proto.car === p.car) home.selectProtoSkin(to); else home.selectSkin(to); } }
  }
  const leaveAsked = nav.makeLeave(closer, { go: exit, save, log, ask: () => question('Save before leaving?', 'This skin has changes that are not saved. Going back to the T-180 HUB leaves Paint.') });
  let leaving = false; async function leave() { if (!open || leaving || S.saving !== null) return; leaving = true; S.held = null; refresh(); try { await leaveAsked(); } catch (e) { failed(e); } finally { leaving = false; } }
  slab.onclick = leave; bar.querySelector('#pt-undo').onclick = () => undo('undo'); bar.querySelector('#pt-redo').onclick = () => undo('redo'); bar.querySelector('#pt-save').onclick = () => { save(); };
  win.addEventListener('keydown', (e) => {
    if (!open || doc.querySelector('.ask-veil')) return; const a = doc.activeElement, typing = a && a.tagName === 'INPUT' && a.type === 'text', c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(); if (c && k === 's') { e.preventDefault(); save(); return; } if (S.saving !== null) return;
    if (k === 'escape') { e.preventDefault(); if (a && a !== doc.body) a.blur(); if (S.held) { S.held = null; S.tool = null; } else if (S.sel) S.sel = null; else if (S.tool) { S.tool = null; S.part = S.thing = S.over = null; lit(); } else return void leave(); sayIt(''); return refresh(); }
    if (typing) { if (k === 'enter') a.blur(); return; }
    if (c && k === 'z') { e.preventDefault(); undo(e.shiftKey ? 'redo' : 'undo'); } else if (c && k === 'y') { e.preventDefault(); undo('redo'); } else if (c && k === 'd') { e.preventDefault(); copy(); } else if (k === 'delete' || k === 'backspace') remove(); else if (k === 'm' && sel() && specOf(sel()).kind !== 'brush') again({ mirror: !specOf(sel()).mirror }).catch(failed);
    else if (k.startsWith('arrow') && sel() && specOf(sel()).placement && specOf(sel()).kind !== 'brush') { e.preventDefault(); const n = e.shiftKey ? 10 : 1, dx = n * ((k === 'arrowright') - (k === 'arrowleft')), dy = n * ((k === 'arrowdown') - (k === 'arrowup')); wish('nudge', async () => { const l = sel(), d = specOf(l), [x, y] = P.spot(d.placement.at), v = P.view(), r = await run('aim', [v.eye, P.ray(x + dx, y + dy), {}]); if (r.hit && r.hit.paint) await lay(d, await run('placed', [d.placement, 'moved', { view: v, hit: r.hit }]), { id: l.id, key: `nudge ${l.id}` }); }); }
  });
  /** The graphics card let go of the hub: the mode goes, the work stays, and Paint opens on it again. */
  function lost() { if (!open) return; if (P && S.takes !== null && S.state.undo) stash = { S, car: P.car, skin: P.skin }; const p = P; P = null; exit(); if (p) p.cutNow(); }

  return { enter, leave, isOpen: () => open, lost, save, closeAsk: () => question('Save before closing?', 'This skin has changes that are not saved.'), look: () => ({ S, P }) };
}

module.exports = { mountPaintMode, heldAt, shapeOf, COLOURS, N };
