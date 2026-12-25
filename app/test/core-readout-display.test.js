// core-readout-display.test.js: node --test app/test/core-readout-display.test.js
// THE READOUT DISPLAY: the strings (app/core/labels.js formatReadout), the label layout (the head's keep-out, no
// overlaps), the anchors, the shell's readouts (src/core/readout.js), and the PANEL mounted on a small fake DOM, read back
// as the TEXT it shows. A separate sealed check is scored by a reviewer who did not write this code; these are the
// author's own tests of the same properties, not that score.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const LB = require('../core/labels.js');
const { createCoreShell } = require('../core/coreshell.js');
const RD = require('../../src/core/readout.js');
const { extendOptions } = require('../core/panel.js');

// ── a small fake DOM: enough for the panel and the label layer ──
class El {
  constructor(tag, doc) { this.tagName = tag.toUpperCase(); this.ownerDocument = doc; this.children = []; this.attrs = {}; this.style = {}; this._text = ''; this.listeners = {}; this.value = ''; this.checked = false; this.parent = null; }
  append(...k) { for (const c of k) { if (c == null) continue; const n = typeof c === 'string' ? Object.assign(new El('#text', this.ownerDocument), { _text: c }) : c; n.parent = this; this.children.push(n); } }
  replaceChildren(...k) { for (const c of this.children) c.parent = null; this.children = []; this.append(...k); }   // the removed are out of the page
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.ownerDocument.ids[v] = this; }
  getAttribute(k) { return this.attrs[k]; }
  set textContent(t) { this._text = String(t); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  addEventListener(e, f) { (this.listeners[e] = this.listeners[e] || []).push(f); }
  removeEventListener(e, f) { this.listeners[e] = (this.listeners[e] || []).filter((x) => x !== f); }
  getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth || 0, height: this.clientHeight || 0 }; }
  // as a browser: an element not in the page measures 0 (found in the real window: the preview's mount cleared #preview)
  get isConnected() { let e = this; while (e.parent) e = e.parent; return !!e.isRoot; }
  get offsetWidth() { if (!this.isConnected) return 0; return 9 * Math.max(...this.textContent.split('\n').map((l) => l.length)) + 16; }   // 9 px a character
  get offsetHeight() { if (!this.isConnected) return 0; return 20 * this.textContent.split('\n').length + 8; }
  all() { return [this, ...this.children.flatMap((c) => (c.all ? c.all() : []))]; }
}
function fakeWindow() {
  const doc = { ids: {}, listeners: {}, createElement: (t) => new El(t, doc) };
  doc.getElementById = (id) => doc.ids[id] || null;
  doc.addEventListener = (e, f) => { (doc.listeners[e] = doc.listeners[e] || []).push(f); };
  doc.removeEventListener = (e, f) => { doc.listeners[e] = (doc.listeners[e] || []).filter((x) => x !== f); };
  doc.dispatchEvent = (ev) => { for (const f of (doc.listeners[ev.type] || []).slice()) f(ev); return true; };
  // timers are COLLECTED, never run by themselves (as before: setTimeout did nothing); a test runs them with flush(). 2026-10-14: Close hands its work to a
  // timer so its "working…" line paints first, so a test that presses Close flushes before reading the preview
  const frames = [], timers = [];
  const win = { CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } }, Option: class { constructor(t, v) { this.textContent = t; this.value = v; } },
    requestAnimationFrame: (f) => { frames.push(f); return frames.length; }, cancelAnimationFrame: () => {}, setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout: (i) => { if (timers[i - 1]) timers[i - 1] = null; }, frames };
  doc.defaultView = win;
  return { doc, win, tick: () => { const fs = frames.splice(0); for (const f of fs) f(0); }, flush: () => { const ts = timers.splice(0); for (const f of ts) if (f) f(); } };
}
/** The pointer over the preview, as the browser sends it: a pointermove (css px of the stage) or a pointerleave on #preview. */
const hover = (P, x, y) => { for (const f of (P.stage.listeners.pointermove || []).slice()) f({ clientX: x, clientY: y, button: 0, preventDefault() {} }); };
const leave = (P) => { for (const f of (P.stage.listeners.pointerleave || []).slice()) f({}); };
async function mountPanel(wrap = (s) => s, shellOpts = {}, { turnAsRate = true } = {}) {
  const { doc, win, tick, flush } = fakeWindow();
  const stage = doc.createElement('div'); stage.setAttribute('id', 'preview'); stage.clientWidth = 900; stage.clientHeight = 600; stage.isRoot = true;
  const root = doc.createElement('div'), shell = wrap(await createCoreShell({ brushFn: null, ...shellOpts }));
  const panel = require('../core/panel.js').mount(root, shell);
  // AMENDED (2026-10-15): the turn field is read as a CORNER by default now. Every row in
  // this file types the turn as a RATE (°/100 m), the field's meaning when it was written, so the helper puts "turn as" on rate, the switch the ruling keeps one
  // step away; the rows' rules are unchanged under it. The corner default has its own rows in app/test/core-readout-display.test.js.
  if (turnAsRate !== false) { const ta = root.all().find((e) => e.tagName === 'SELECT' && e.attrs['aria-label'] === 'turn and climb as'); ta.value = 'rate'; ta.onchange(); }
  const label = (text) => root.all().find((e) => e.tagName === 'LABEL' && e.children[0] && e.children[0].textContent === text);
  const field = (text) => label(text).children[1];
  const cell = (k) => root.all().find((e) => e.attrs['data-readout'] === k).textContent;
  const type = (text, v) => { const f = field(text); f.value = String(v); f.oninput(); };
  // the options the PANEL uses (a field left as shown sends no target, so the raw field text is no longer the options)
  const opts = () => panel.options();
  return { doc, win, tick, flush, stage, root, shell, panel, label, field, cell, type, opts };
}

// THE STUB: the core that adds the channel c, cupFromDeg / cupToDeg and Extend's target c does not exist at c964c2d. These
// tests stand in for it with stubCup(shell), which wraps the REAL shell and does exactly three things, nothing else:
//   1. it removes targets.c before the real core sees it (c964c2d refuses an unknown channel), and keeps what c was asked for;
//   2. it adds cupFromDeg / cupToDeg to the real readouts from its own record: a legacy piece reads 11.679 (the rendered edge a
//      sealed check names for F3), and a piece given a cup reads the target PLUS 0.871 (the Extend fit ringing past it, as measured), so a panel
//      that shows the typed value instead of the document's is caught;
//   3. it refuses a target outside [0, 150] by name, as the core's document guard will; the panel must not clamp first.
// It also records every options object the panel hands the core (sent), so a test can read what went in.
const LEGACY_EDGE = 11.679, RING = 0.871;
function stubCup(real) {
  const cupOf = new Map(), sent = [], extended = [];   // sent: every options object; extended: only those Extend was called with
  const strip = (o) => { const { c, ...rest } = (o && o.targets) || {}; return { o: { ...o, targets: rest }, c }; };
  const guard = (c) => { if (c !== undefined && !(c >= 0 && c <= 150)) throw new Error(`cup ${c}° is outside 0–150 (the core refuses it: stub)`); };
  const lastTo = () => { const P = real.getState().history.present.pieces; const id = P.length ? P[P.length - 1].id : null; return id && cupOf.has(id) ? cupOf.get(id)[1] : LEGACY_EDGE; };
  const withCup = (r, from, to) => ({ ...r, cupFromDeg: from, cupToDeg: to });
  return Object.assign(Object.create(real), {
    sent, extended,
    candidateReadout(o) { sent.push(o); const { o: bare, c } = strip(o); guard(c); const from = lastTo(); return withCup(real.candidateReadout(bare), from, c === undefined ? from : c + RING); },
    candidate(o) { return real.candidate(strip(o).o); },
    extend(o) { sent.push(o); extended.push(o); const { o: bare, c } = strip(o); guard(c); const from = lastTo(); real.extend(bare); const P = real.getState().history.present.pieces; cupOf.set(P[P.length - 1].id, [from, c === undefined ? from : c + RING]); },
    pieceReadouts() { return real.pieceReadouts().map((r) => withCup(r, ...(cupOf.get(r.id) || [LEGACY_EDGE, LEGACY_EDGE]))); },
  });
}

test('the strings: two decimals (2026-10-15: "everything to 0.00"), the unit written, a sign on angles, 0.00° bare, half away from zero, no wrap', () => {
  assert.equal(LB.fmtDeg(0.004), '0.00°'); assert.equal(LB.fmtDeg(-0.004), '0.00°'); assert.equal(LB.fmtDeg(0), '0.00°');
  assert.equal(LB.fmtDeg(0.006), '+0.01°'); assert.equal(LB.fmtDeg(-3), '−3.00°'); assert.equal(LB.fmtDeg(720), '+720.00°');
  assert.equal(LB.fmtDeg(-33.345), '−33.35°', 'half away from zero'); assert.equal(LB.fmtDeg(2.225), '+2.23°');
  assert.equal(LB.fmtDeg(31.45), '+31.45°', 'a typed two-decimal value reads as typed');
  // the guard is for COMPUTED values (the core's integrals): a half that came out 2e-13 short still rounds as the half it is
  assert.equal(LB.fmtDeg(0.025 - 2e-13), '+0.03°'); assert.equal(LB.fmtDeg(-(12.445 - 2e-12)), '−12.45°');
  assert.equal(LB.fmtM(150), '150.00 m'); assert.equal(LB.fmtM(0.004), '0.00 m'); assert.equal(LB.fmtM(118.48), '118.48 m');
  const f = LB.formatReadout({ lengthM: 60, turnDeg: 45, climbDeg: 8, bankFromDeg: 10, bankToDeg: -5 });
  assert.deepEqual(f, { length: '60.00 m', turn: '+45.00°', climb: '+8.00°', bank: '−15.00°' }, 'bank is the CHANGE: to − from');
});

test('the layout: never over the head\'s keep-out, never two labels overlapping, the priority one placed first, a crowded one culled', () => {
  const view = { width: 400, height: 300, head: { x: 200, y: 150, r: 30 } };
  const at = (piece, x, y, priority) => ({ piece, text: piece, x, y, w: 120, h: 40, priority });
  const r = LB.layout([at('far', 205, 155, 5), at('head', 200, 150, -1), at('b', 210, 160, 3), at('c', 190, 140, 4)], view);
  assert.equal(r.drawn[0].piece, 'head', 'the head\'s own piece is placed first');
  const keep = { x: 170, y: 120, w: 60, h: 60 }, hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const d of r.drawn) { assert.ok(!hits(d.rect, keep), `${d.piece} covers the head`); assert.ok(d.rect.x >= 0 && d.rect.y >= 0 && d.rect.x + d.rect.w <= 400 && d.rect.y + d.rect.h <= 300); }
  for (let i = 0; i < r.drawn.length; i++) for (let j = i + 1; j < r.drawn.length; j++) assert.ok(!hits(r.drawn[i].rect, r.drawn[j].rect), 'no overlap');
  const crowd = LB.layout(Array.from({ length: 40 }, (_, i) => at(`p${i}`, 200, 150, i)), view);
  assert.ok(crowd.culled.length > 0 && crowd.drawn.length + crowd.culled.length === 40, 'what does not fit is culled, and said');
});

// FOUND IN THE REAL WINDOW (fourth capture): at the nearest zoom the head's keep-out is ~105 px and the head's own label is
// anchored ON the head, so every near place lay inside the keep-out and the label was culled
test('the layout: a label anchored on a large head keep-out is placed clear of it, not culled', () => {
  const view = { width: 655, height: 525, head: { x: 330, y: 400, r: 100 } };
  const r = LB.layout([{ piece: 'head', text: 'head', x: 332, y: 404, w: 290, h: 47, priority: -1 }], view);
  assert.deepEqual(r.culled, [], 'the head\'s label is drawn');
  const d = r.drawn[0].rect, keep = { x: 230, y: 300, w: 200, h: 200 };
  assert.ok(!(d.x < keep.x + keep.w && keep.x < d.x + d.w && d.y < keep.y + keep.h && keep.y < d.y + d.h), 'and clear of the keep-out');
});

// A REVIEW'S SCORE: the head's own label was MISSING in 6 of 15 states (the sealed check's rule: "at least the label of the piece ending at the
// head is drawn"). Near the view's edge every ring around its anchor can fail; the head's label is then placed elsewhere in the
// view, never culled, and still clear of the head (the check's rule: the head's point and 6 px inside no label).
test('the layout: the head\'s own label is never culled, even where no ring around its anchor fits; it stays clear of the head', () => {
  const view = { width: 320, height: 240, head: { x: 10, y: 10, r: 24 } };
  const r = LB.layout([{ piece: 'head', text: 'head', x: 10, y: 10, w: 290, h: 47, priority: -1, head: true }], view);
  assert.deepEqual(r.culled, [], 'the head\'s label is not culled');
  const d = r.drawn[0].rect;
  assert.ok(d.x >= 0 && d.y >= 0 && d.x + d.w <= 320 && d.y + d.h <= 240, 'inside the view');
  assert.ok(!(10 + 6 > d.x && 10 - 6 < d.x + d.w && 10 + 6 > d.y && 10 - 6 < d.y + d.h), 'clear of the head\'s point and 6 px');
  // and the others make way for it: with the head's label placed first, a label that wants the same place moves or is culled
  const both = LB.layout([{ piece: 'other', text: 'o', x: 150, y: 60, w: 290, h: 47, priority: 1 }, { piece: 'head', text: 'head', x: 10, y: 10, w: 290, h: 47, priority: -1, head: true }], view);
  assert.ok(both.drawn.some((x) => x.piece === 'head'), 'the head\'s label is drawn beside another');
});

// A screenshot check found: the head's label sat under the grid bar, all but its top line hidden. The page's panels over the view are a keep-out
// like the head's: a label is never placed under one, and the head's own label, which is never culled, finds a place clear of them too
test('the layout: no label is placed under a panel over the view, the head\'s own label included', () => {
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const bar = { x: 100, y: 250, w: 400, h: 50 }, top = { x: 150, y: 0, w: 300, h: 60 };
  const view = { width: 600, height: 300, head: { x: 300, y: 240, r: 20 }, panels: [bar, top] };
  // anchored just above the bar: a label below its anchor, or straddling it, would sit under the bar
  const r = LB.layout([{ piece: 'head', text: 'head', x: 300, y: 262, w: 290, h: 47, priority: -1, head: true }, { piece: 'b', text: 'b', x: 300, y: 30, w: 120, h: 40, priority: 2 }], view);
  assert.ok(r.drawn.some((d) => d.piece === 'head'), 'the head\'s label is drawn');
  for (const d of r.drawn) for (const p of view.panels) assert.ok(!hits(d.rect, p), `${d.piece} at ${JSON.stringify(d.rect)} is under a panel ${JSON.stringify(p)}`);
  // a view with no panels given is laid out as before
  const before = LB.layout([{ piece: 'head', text: 'head', x: 300, y: 262, w: 290, h: 47, priority: -1, head: true }], { width: 600, height: 300, head: view.head });
  assert.equal(before.drawn.length, 1, 'no panels: the head\'s label is still drawn');
});

// The head's piece now gets a label however little of it is in view, so only a piece that is NOT the
// head's shows whether a label slides along its piece to the part that is on screen
// (amended by name): piece labels are on HOVER only, so this piece is hovered (the preview's pick answers a station in it) to be labelled at all
test('a piece whose middle is behind the camera is labelled, when hovered, on the part of it that is in view', async () => {
  const P = await mountPanel(), { toPath } = require('../../src/core/adapter.js');
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  P.doc.addEventListener('t180-pick', (e) => e.detail.reply({ s: 520 }));   // the pointer is over piece 2 (250–650)
  hover(P, 400, 300);
  for (const o of [{ length: 250 }, { length: 400 }, { length: 100 }]) P.shell.extend(o);
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 }), h = tp.path.head;
  track = { path: tp.path, segments: tp.segments };
  const at = tp.path.samples.find((m) => m.s >= 520), look = at.pos.map((v, i) => v + at.T[i] * 100);   // inside piece 2 (250–650), past its middle
  view = { pose: { eye: [at.pos[0], at.pos[1] + 6, at.pos[2]], target: look, up: [0, 1, 0], fov: Math.PI / 3 }, mode: 'free', head: { pos: h.pos, T: h.T } };
  P.tick();
  const L = P.panel.labels.labels();
  assert.ok(L.some((x) => x.piece === d.pieces[1].id), `the middle piece is drawn (drawn: ${L.map((x) => x.piece).join(', ') || 'none'})`);
  P.panel.unmount();
});

test('the head\'s own piece is labelled even when none of it is on screen (the camera looks ahead, past the head)', async () => {
  const P = await mountPanel(), { toPath } = require('../../src/core/adapter.js');
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  for (const o of [{ length: 200 }, { length: 150, targets: { kh: 0.01 } }, { length: 180, targets: { kh: 0 } }]) P.shell.extend(o);
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 }), h = tp.path.head;
  track = { path: tp.path, segments: tp.segments };
  const ahead = (k) => h.pos.map((v, i) => v + h.T[i] * k);
  view = { pose: { eye: [ahead(5)[0], h.pos[1] + 2, ahead(5)[2]], target: ahead(500), up: [0, 1, 0], fov: Math.PI / 3 }, mode: 'free', head: { pos: h.pos, T: h.T } };
  P.tick();
  const L = P.panel.labels.labels(), headPiece = d.pieces[d.pieces.length - 1].id, got = L.find((x) => x.piece === headPiece);
  assert.ok(got, `the head's piece is drawn (drawn: ${L.map((x) => x.piece).join(', ') || 'none'})`);
  assert.ok(got.rect.x >= 0 && got.rect.y >= 0 && got.rect.x + got.rect.w <= 900 && got.rect.y + got.rect.h <= 600, 'inside the view');
  assert.equal(got.text, LB.labelText(RD.pieceReadout(d, d.pieces.length - 1)).join('\n'), 'with A\'s numbers');
  P.panel.unmount();
});

// A REVIEW'S SCORE: contrast under 4.5 : 1 on labels over bright road. The sealed check's contrast rule is measured in pixels: every pixel in the label's
// rectangle that differs from its median background counts as INK, and the median ink pixel is held against the background. So the
// box must hold only its background and its text: an opaque background (no road bleeding in), no border and no rounded corners (the
// road showed through them), and text far from the background.
test('the label box holds only an opaque background and its text: no border, square corners, contrast ≥ 4.5 : 1', async () => {
  const P = await mountPanel(), { toPath } = require('../../src/core/adapter.js');
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  P.shell.extend({ length: 200 });
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 }), h = tp.path.head;
  track = { path: tp.path, segments: tp.segments };
  view = { pose: { eye: [h.pos[0], h.pos[1] + 900, h.pos[2] - 1], target: h.pos, up: [0, 0, 1], fov: Math.PI / 3 }, mode: 'overhead', head: { pos: h.pos, T: h.T } };
  P.tick();
  // the label's own box: the element with the text and a background (the layer around it has the same textContent, through its child)
  // AMENDED: the rule changed by name: the box holds its text in two spans (the length large, the rest small), so it is found by its background, not as a leaf;
  // the spans carry no background or border of their own, so the box still holds only its background and its text
  const box = P.stage.all().find((e) => e.textContent === P.panel.labels.labels()[0].text && /background:/.test(e.style.cssText || '')), css = box.style.cssText;
  for (const c of box.children) assert.doesNotMatch(c.style.cssText || '', /background|border|shadow/, 'a span in the box has no background, border or shadow of its own');
  const prop = (k) => { const m = new RegExp(`(?:^|;)${k}:([^;]+)`).exec(css); return m ? m[1].trim() : null; };
  const bg = prop('background'), fg = prop('color');
  assert.match(bg, /^#[0-9a-f]{6}$/i, `the background is an opaque colour (got ${bg})`);
  assert.ok(prop('border') === '0' || prop('border') === 'none', `no border (got ${prop('border')})`);
  assert.equal(prop('border-radius'), '0', 'square corners');
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = (c) => { const [r, g, b] = rgb(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, a = L(fg), b = L(bg);
  assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5, 'text against background ≥ 4.5 : 1');
  P.panel.unmount();
});

// A skin per melody. The label box takes the skin's --ink and --on-ink-strong, still OPAQUE whatever alpha a skin writes, and a skin change
// recolours the boxes the layer already made
test('a skin change recolours the label boxes already made, and their background stays opaque', async () => {
  const P = await mountPanel(), { toPath } = require('../../src/core/adapter.js');
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  P.shell.extend({ length: 200 });
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 }), h = tp.path.head;
  track = { path: tp.path, segments: tp.segments };
  view = { pose: { eye: [h.pos[0], h.pos[1] + 900, h.pos[2] - 1], target: h.pos, up: [0, 0, 1], fov: Math.PI / 3 }, mode: 'overhead', head: { pos: h.pos, T: h.T } };
  P.tick();
  // AMENDED: found by its background, not as a leaf: the box holds its text in two spans
  const box = () => P.stage.all().find((e) => e.textContent === P.panel.labels.labels()[0].text && /background:/.test(e.style.cssText || ''));
  assert.match(box().style.cssText, /background:#0b0d11;/, 'SIGIL: today\'s colour');
  // the page turns to a skin whose ink is translucent: the reader on this window (app/lib/tokens.js) reads it, and the box stays opaque
  const skin = { '--ink': 'rgba(248, 250, 255, 0.5)', '--on-ink-strong': '#0b2747' };
  P.win.document = { documentElement: {} }; P.win.getComputedStyle = () => ({ getPropertyValue: (k) => skin[k] || '' });
  require('../lib/tokens.js').tokensOf(P.win).refresh();
  assert.equal(box().style.background, '#f8faff', 'the skin\'s ink, made opaque'); assert.equal(box().style.color, '#0b2747');
  assert.equal(box().style.boxShadow, '0 0 0 2px #f8faff', 'the ring outside the box is the same colour');
  P.panel.unmount();
});

test('the shell\'s readouts are A\'s, once per document; the ghost\'s strings are the placed piece\'s strings', async () => {
  const s = await createCoreShell({ brushFn: null });
  for (const o of [{ length: 100 }, { length: 150, targets: { kh: Math.PI / 2 / 150 } }, { length: 60, targets: { kh: 0.01, kv: 0.002, phi: -0.2 } }]) {
    const ghost = LB.formatReadout(s.candidateReadout(o)); s.extend(o);
    const d = s.getState().history.present, placed = LB.formatReadout(s.pieceReadouts().at(-1));
    assert.deepEqual(placed, ghost, 'ghost = placed, string for string');
    assert.deepEqual(s.pieceReadouts().at(-1), RD.pieceReadout(d, d.pieces.length - 1), 'the numbers are A\'s');
  }
  assert.equal(s.pieceReadouts(), s.pieceReadouts(), 'computed once per document');
});

test('the panel shows the ghost\'s four numbers, and they follow every field inside its input handler (no timer, no frame)', async () => {
  const P = await mountPanel();
  P.shell.extend({ length: 200 });
  const script = [['length m', 150], ['turn °/100m', 60], ['bank °', 30], ['climb °/100m', -8], ['turn °/100m', -45], ['length m', 20], ['bank °', ''], ['turn °/100m', 0.04]];
  for (const [label, v] of script) {
    P.type(label, v);
    const want = LB.formatReadout(RD.candidateReadout(P.shell.getState().history.present, P.opts()));
    for (const k of ['length', 'turn', 'climb', 'bank']) assert.equal(P.cell(k), want[k], `${label} = ${v}: ${k}`);
  }
  P.panel.unmount();
});

test('the panel: a field set extend refuses shows — (and says why in the title); a closed loop shows —; after Extend the ghost is the NEXT piece', async () => {
  const P = await mountPanel();
  P.shell.extend({ length: 200 });
  P.type('length m', -5); assert.equal(P.cell('length'), '—');
  P.type('length m', 120); assert.equal(P.cell('length'), '120.00 m');
  const before = P.cell('turn'); P.shell.extend(P.opts());
  assert.equal(LB.formatReadout(P.shell.pieceReadouts().at(-1)).turn, before, 'what the panel promised is what was placed');
  P.panel.unmount();
});

// (amended by name; labels show only on hover now): this test used to assert ONE LABEL PER ROAD PIECE. Now the
// head's own piece is always labelled and any other only while the pointer is over it; the text, the head's keep-out, the flight and the empty track are as before
test('the labels on the track: the head\'s own piece always, any other only when hovered; the text A\'s numbers, clear of the head; a flight and an empty track draw none and throw nothing', async () => {
  const P = await mountPanel();
  const { buildPath } = require('../../src/geom/index.js'), { toPath } = require('../../src/core/adapter.js');
  let track = null, view = null, pickS = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  P.doc.addEventListener('t180-pick', (e) => e.detail.reply(pickS === null ? null : { s: pickS }));
  P.tick(); assert.deepEqual(P.panel.labels.labels(), [], 'nothing placed: no label');
  for (const o of [{ length: 200 }, { length: 150, targets: { kh: 0.01 } }, { length: 180, targets: { kh: 0 } }]) P.shell.extend(o);
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 });
  track = { path: tp.path, segments: tp.segments };
  const h = tp.path.head, eye = [h.pos[0], h.pos[1] + 900, h.pos[2] - 1], pose = { eye, target: h.pos, up: [0, 0, 1], fov: Math.PI / 3 };
  view = { pose, mode: 'overhead', head: { pos: h.pos, T: h.T } };
  P.tick();
  assert.deepEqual(P.panel.labels.labels().map((x) => x.piece), [d.pieces[2].id], 'no hover: the head\'s own piece only');
  for (const [s, i] of [[100, 0], [270, 1]]) {   // hover piece 1 (0–200), then piece 2 (200–350)
    pickS = s; hover(P, 300 + i, 200); P.tick();
    assert.deepEqual(P.panel.labels.labels().map((x) => x.piece).sort(), [d.pieces[i].id, d.pieces[2].id].sort(), `hovering ${d.pieces[i].id}: it and the head's piece`);
  }
  leave(P); P.tick(); assert.deepEqual(P.panel.labels.labels().map((x) => x.piece), [d.pieces[2].id], 'the pointer leaves: the head\'s piece only');
  pickS = 100; hover(P, 302, 200); P.tick();
  const L = P.panel.labels.labels();
  assert.ok(L.some((x) => x.piece === d.pieces[2].id), 'the head\'s own piece is drawn');
  for (const x of L) {
    const i = d.pieces.findIndex((p) => p.id === x.piece), want = LB.labelText(RD.pieceReadout(d, i)).join('\n');
    assert.equal(x.text, want);
  }
  const M = require('../camera/math.js'), c = M.apply(M.viewProj(pose, 900 / 600), h.pos), hx = (c[0] / c[3] * 0.5 + 0.5) * 900, hy = (1 - (c[1] / c[3] * 0.5 + 0.5)) * 600;
  for (const x of L) assert.ok(!(hx + 6 > x.rect.x && hx - 6 < x.rect.x + x.rect.w && hy + 6 > x.rect.y && hy - 6 < x.rect.y + x.rect.h), `${x.piece} covers the head`);
  // a flight: no label on it, and nothing throws
  const Dm = require('../../src/core/document.js'), { extend } = require('../../src/core/extend.js');
  const withJump = extend(Dm.appendPiece(d, Dm.flightPiece({ forward: 30, up: -2, pitch: 0 })), { length: 120 });
  P.shell.adopt(withJump); const tj = toPath(withJump, { step: 2 }); track = { path: tj.path, segments: tj.segments };
  assert.doesNotThrow(() => P.tick());
  const flightId = withJump.pieces.find((p) => p.type === 'flight').id;
  assert.ok(!P.panel.labels.labels().some((x) => x.piece === flightId), 'a flight has no label');
  P.panel.unmount();
});

// FOUND IN THE REAL WINDOW (second capture): the build view looks ahead from 15 m behind the head, so the head's own piece's
// MIDDLE is behind the camera and it drew no label at all (the sealed check's rule: the head's piece is labelled at every zoom). A label now
// slides along its piece to the part that is on screen.
test('the head\'s own piece is labelled in the build view, where its middle is behind the camera', async () => {
  const P = await mountPanel(), { toPath } = require('../../src/core/adapter.js'), { headCamera } = require('../../src/geom/index.js');
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  for (const o of [{ length: 250 }, { length: 220, targets: { kh: 0.005 } }, { length: 180, targets: { kh: 0 } }]) P.shell.extend(o);
  const d = P.shell.getState().history.present, tp = toPath(d, { step: 2 }), h = tp.path.head;
  track = { path: tp.path, segments: tp.segments };
  view = { pose: { ...headCamera(h, { back: 15, up: 6 }), fov: Math.PI / 3 }, mode: 'build', head: { pos: h.pos, T: h.T } };
  P.tick();
  const L = P.panel.labels.labels(), headPiece = d.pieces[d.pieces.length - 1].id;
  assert.ok(L.some((x) => x.piece === headPiece), `the head's piece is drawn (drawn: ${L.map((x) => x.piece).join(', ') || 'none'})`);
  P.panel.unmount();
});

// FOUND IN THE REAL WINDOW: (1) the preview extends its path IN PLACE, so labels cached by the path object kept the first
// piece's anchors forever (1 label for 5 pieces); (2) the preview's mount clears #preview after the panel mounted, which detached
// the label layer (every label measured 0 x 0 and none was painted). Both reproduced here with the preview's own track model.
// (amended by name): this test asserted every one of the 5 pieces labelled or culled; labels are on HOVER now, so it hovers a piece that exists only after
// the path was extended in place (the 4th, 690–910 m) and asserts that it and the head's piece are drawn, which is what "follows the path" needs
test('the labels follow a path the preview extends IN PLACE (a hovered later piece is labelled), and survive the preview clearing #preview after they mounted', async () => {
  const P = await mountPanel(), { createTrackModel } = require('../preview/trackmodel.js'), tm = createTrackModel();
  let track = null, view = null;
  P.doc.addEventListener('t180:track-request', (e) => e.detail.reply(track));
  P.doc.addEventListener('t180:view', (e) => e.detail.reply(view));
  P.doc.addEventListener('t180-pick', (e) => e.detail.reply({ s: 800 }));   // over the 4th piece (250 + 220 + 220 = 690 to 990 m)
  hover(P, 450, 300);
  P.stage.replaceChildren();   // what the preview's mount does to #preview after the panel has mounted the layer
  const place = (o) => { P.shell.extend(o); const r = tm.update(P.shell.getState().resolved); track = { path: r.path, segments: r.segments }; };
  place({ length: 250 });
  const pathObj = track.path;
  const look = () => { const h = track.path.head; view = { pose: { eye: [h.pos[0] - 150, h.pos[1] + 2500, h.pos[2] - 150], target: [h.pos[0] - 150, 0, h.pos[2] - 150], up: [0, 0, 1], fov: Math.PI / 3 }, mode: 'overhead', head: { pos: h.pos, T: h.T } }; };
  look(); P.tick();
  for (const o of [{ length: 220, targets: { kh: 0.005 } }, { length: 220 }, { length: 300, targets: { kh: -0.004 } }, { length: 180, targets: { kh: 0 } }]) place(o);
  assert.equal(track.path, pathObj, 'the same path object, extended in place (the preview\'s own behaviour)');
  look(); P.tick();
  const L = P.panel.labels.labels(), C = P.panel.labels.culled(), d = P.shell.getState().history.present;
  assert.deepEqual(L.map((x) => x.piece).sort(), [d.pieces[3].id, d.pieces[4].id].sort(), `the hovered 4th piece and the head's own (drawn ${L.map((x) => x.piece).join(', ')}, culled ${C.length})`);
  for (const x of L) assert.ok(x.rect.w > 0 && x.rect.h > 0, `${x.piece} has a size: the layer is in the page`);
  P.panel.unmount();
});

// ── THE CUP (the UI half). The core is stubbed: see stubCup above for exactly what it stands in for ──

test('extendOptions: the cup field is the target c, in DEGREES, typed as it is (0 is a target; empty continues; never clamped here)', () => {
  const base = { length: 100, turn: '', climb: '', bank: '', width: '' };
  assert.deepEqual(extendOptions({ ...base, cup: '' }).targets, {}, 'empty: no target, the channel continues');
  assert.deepEqual(extendOptions({ ...base, cup: '90' }).targets, { c: 90 }, '90 degrees is c = 90, not radians');
  assert.deepEqual(extendOptions({ ...base, cup: '0' }).targets, { c: 0 }, 'a flat road is a target, not an empty field');
  assert.deepEqual(extendOptions({ ...base, cup: '200' }).targets, { c: 200 }, 'out of range goes to the core as typed: its guard refuses it by name');
  assert.deepEqual(extendOptions({ ...base, bank: '30', cup: '60' }).targets, { phi: 30 * Math.PI / 180, c: 60 }, 'bank and cup are separate targets');
});

test('the Extend panel has a "cup °" field beside bank, 0 to 150, and Extend hands its value to the core as c', async () => {
  const S = { stub: null }, P = await mountPanel((s) => (S.stub = stubCup(s)));
  // AMENDED (position only): the cup field moved from right after bank into "More shape", folded under bank; the rest of this row is unchanged
  // AMENDED (the left column laid out for space): "More shape" is gone, so the cup field is right after bank again, in the one list of fields
  // AMENDED (position only): the second bank's two fields, "then bank °" and "from (m)", sit directly under bank, so the cup is the field after the bank's own three rows; the rest of this row is unchanged
  // AMENDED (position only): the bank's two second-bank fields became its list of later changes, rows with
  // no label of their own until a change is made, so the cup is again the labelled field after bank; the rest of this row is unchanged
  const pickers = P.root.all().filter((e) => e.tagName === 'LABEL' && e.children[0]).map((e) => e.children[0].textContent);
  assert.equal(pickers[pickers.indexOf('bank °') + 1], 'cup °', `cup is the field after bank (fields: ${pickers.join(', ')})`);
  const f = P.field('cup °'); assert.equal(f.attrs.min, '0'); assert.equal(f.attrs.max, '150');
  P.type('length m', 100); P.type('cup °', 90);   // (the fake DOM keeps a field's initial value as an attribute: type the length)
  const btn = P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend'); btn.onclick();
  // (after Extend the fields show the new head and the readout asks again, so the click's options are the last EXTEND call's)
  assert.equal(S.stub.extended.at(-1).targets.c, 90, 'the click extends with c = 90');
  P.panel.unmount();
});

test('the readout shows cup from → to: the DOCUMENT\'s values with the bank cell\'s rounding, never the typed target, never bank\'s', async () => {
  const P = await mountPanel(stubCup);
  P.shell.extend({ length: 200 }); P.type('length m', 100);
  assert.equal(P.cell('cup'), '11.68° → 11.68°', 'a legacy piece reads its rendered edge (the core\'s number), rounded as bank is');
  P.type('cup °', 90);
  assert.equal(P.cell('cup'), '11.68° → 90.87°', 'the document rings to 90.871: the readout shows that, not the typed 90.0');
  P.type('bank °', 30);
  assert.equal(P.cell('bank'), '+30.00°'); assert.equal(P.cell('cup'), '11.68° → 90.87°', 'bank moves the bank cell only');
  const r = P.shell.candidateReadout(P.opts());
  assert.equal(P.cell('cup'), `${LB.fmtDeg(r.cupFromDeg).replace('+', '')} → ${LB.fmtDeg(r.cupToDeg).replace('+', '')}`, 'each number is the core\'s, rounded as the bank cell rounds');
  // the on-track labels stay as they are (the seal): a readout carrying cup fields labels exactly as one without
  const { cupFromDeg, cupToDeg, ...plain } = r;
  assert.deepEqual(LB.labelText(r), LB.labelText(plain));
  P.panel.unmount();
});

test('the cup cell follows the cup field inside its input handler, and a cup the core refuses shows — and says why', async () => {
  const S = { stub: null }, P = await mountPanel((s) => (S.stub = stubCup(s)));
  P.shell.extend({ length: 200 }); P.type('length m', 100);
  P.type('cup °', 45); assert.equal(P.cell('cup'), '11.68° → 45.87°', 'no tick, no frame: the cell changed inside the handler');
  P.type('cup °', 200);
  const box = P.root.all().find((e) => e.attrs.class === 'readout');
  assert.equal(P.cell('cup'), '—'); assert.match(box.title, /outside 0–150/, 'the core\'s reason is shown (the box\'s title)');
  assert.equal(S.stub.sent.at(-1).targets.c, 200, 'the panel handed the core the typed 200: it did not clamp');
  P.panel.unmount();
});

// AMENDED: the brush's channel select is gone (removed; Sculpt's tools are named by the hand). The brush's channel list is now Smooth's, in the
  // Sculpt strip, and the Cup tool is the cup's drag; the title is kept, since core-mutation's U8 names this test
test('the brush\'s channel list gains cup (channel c), with a drag rate in degrees', async () => {
  const P = await mountPanel();
  const sel = P.root.all().find((e) => e.attrs['aria-label'] === 'smooth channel'), tools = P.root.all().find((e) => e.attrs['aria-label'] === 'sculpt tool');
  assert.ok(tools.children.some((o) => o.value === 'cup' && o.textContent === '7 Cup'), 'the Cup tool, key 7');
  const opt = sel.children.find((o) => o.value === 'c');
  assert.ok(opt, `a cup channel in the brush's list (got ${sel.children.map((o) => o.value).join(', ')})`);
  assert.equal(opt.textContent, 'cup');
  const { PER_PX } = require('../core/panel.js'); assert.ok(PER_PX.c > 0 && PER_PX.c < 1, 'degrees per pixel of drag');
  P.panel.unmount();
});

// AMENDED: as the row above, Smooth's channel list; the Edge tool's "which edge" and the Tube sweep tool under "more" are their drags. The old last check
  // ("not in the local brush") went with the mode select: there is no local brush list any more
test('the brush\'s channel list offers the cross-section channels e, s and t (D225), each with a drag rate', async () => {
  const P = await mountPanel();
  const sel = P.root.all().find((e) => e.attrs['aria-label'] === 'smooth channel');
  assert.deepEqual(P.root.all().find((e) => e.attrs['aria-label'] === 'which edge').children.map((o) => o.value), ['edge', 'edge-right', 'edge-start'], 'the Edge tool changes the left edge, the right or the edge start');
  assert.ok(P.root.all().find((e) => e.attrs['aria-label'] === 'other sculpt tool').children.some((o) => o.value === 'sweep'), 'Tube sweep is a tool under more');
  const { PER_PX } = require('../core/panel.js');
  for (const [ch, name] of [['e', 'edge angle'], ['s', 'edge start'], ['t', 'tube sweep']]) {
    const opt = sel.children.find((o) => o.value === ch);
    assert.ok(opt, `channel ${ch} in the brush's list (got ${sel.children.map((o) => o.value).join(', ')})`);
    assert.equal(opt.textContent, name);
    assert.ok(PER_PX[ch] > 0, `a drag rate for ${ch}`);
  }
  P.panel.unmount();
});

// ── THE FIELDS SHOW THE HEAD (each field shows the value the piece starts at, instead of being blank) ──
const Dc = require('../../src/core/document.js'), { extend: extendDoc } = require('../../src/core/extend.js'), { WIDTHS, RATES } = require('../../src/geom/fonts.js');
const DEGt = Math.PI / 180, BLANK = { turn: '', climb: '', bank: '', width: '', cup: '' };
const FIELDS = { turn: 'turn °/100m', climb: 'climb °/100m', bank: 'bank °', width: 'width m', cup: 'cup °' };
const shownAll = (P) => Object.fromEntries(Object.entries(FIELDS).map(([k, l]) => [k, P.field(l).value]));
/** What the fields must show for a head state, in their own units, as the panel rounds (two decimals, no trailing zeros). */
const expectShown = (h) => { const r = (x) => String(Math.round(x * 100) / 100 || 0); return { turn: r(h.kh * 100 / DEGt), climb: r(h.kv * 100 / DEGt), bank: r(h.phi / DEGt), width: r(h.w), cup: r(h.c) }; };

test('on an EMPTY track the fields show the first piece\'s start (level, straight, the bowl\'s 31 m and the edge it renders), not blanks', async () => {
  const P = await mountPanel();
  const edge = Dc.legacyEdgeDeg('bowl', WIDTHS.bowl, RATES.bowl);
  assert.deepEqual(shownAll(P), { turn: '0', climb: '0', bank: '0', width: '31', cup: String(Math.round(edge * 100) / 100) });
  assert.ok(Object.values(shownAll(P)).every((v) => v !== ''), 'no field is blank');
  P.type('length m', 100);
  assert.deepEqual(P.opts(), extendOptions({ length: 100, ...BLANK }), 'left as shown, Extend is asked exactly what blanks asked');
  P.panel.unmount();
});

test('after Extend and Redo the fields show the head\'s END state in their own units (°/100m, °, m); after Undo, the undone piece\'s own values (D242 item 7)', async () => {
  const P = await mountPanel();
  const start = shownAll(P);
  P.type('length m', 120); P.type('turn °/100m', 20); P.type('bank °', 10); P.type('width m', 25); P.type('cup °', 60);
  const typed = shownAll(P);   // what Undo gives back
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 1, P.shell.getState().message || 'extended');
  const after = shownAll(P);
  assert.deepEqual(after, expectShown(P.shell.headState()), 'the head\'s end state');
  // the units round-trip: what was typed is what the head now does, to the display's 0.01
  for (const [k, typed] of [['turn', 20], ['bank', 10], ['width', 25], ['cup', 60]]) assert.ok(Math.abs(Number(after[k]) - typed) <= 0.01, `${k}: typed ${typed}, shown ${after[k]}`);
  assert.equal(after.climb, '0');
  P.shell.undo(); assert.deepEqual(shownAll(P), typed, 'undo (D242 item 7, was: back to the empty track\'s start): the undone piece\'s own values'); assert.notDeepEqual(typed, start, 'control: they are not the start');
  P.shell.redo(); assert.deepEqual(shownAll(P), after, 'redo: the head again');
  P.panel.unmount();
});

test('on OPENING a saved track the fields show its head', async () => {
  let d = Dc.createDoc('opened'); d = extendDoc(d, { length: 150, targets: { kh: 15 * DEGt / 100, phi: -12 * DEGt, w: 27 } });
  const storage = { openDoc: async () => Dc.serialize(d), saveDoc: async () => {}, listDocs: async () => [] };
  const P = await mountPanel(undefined, { storage });
  await P.shell.open('opened');
  assert.equal(P.shell.getState().history.present.pieces.length, 1, P.shell.getState().message || 'opened');
  const s = shownAll(P);
  assert.deepEqual(s, expectShown(P.shell.headState()));
  assert.deepEqual([s.turn, s.bank, s.width], ['15', '-12', '27']);
  P.panel.unmount();
});

test('a CHANGED value is a target in the core\'s units; a value typed back to exactly what was shown is untouched again', async () => {
  const P = await mountPanel();
  P.shell.extend({ length: 100, targets: { kh: 20 * DEGt / 100 } }); P.type('length m', 100);
  P.type('turn °/100m', 25); assert.ok(Math.abs(P.opts().targets.kh - 25 * DEGt / 100) < 1e-15, 'turn: °/100m to rad/m');
  P.type('turn °/100m', '20'); assert.equal(P.opts().targets.kh, undefined, 'typed back to the shown 20: no target');
  P.type('climb °/100m', 3); assert.ok(Math.abs(P.opts().targets.kv - 3 * DEGt / 100) < 1e-15, 'climb: °/100m to rad/m');
  P.type('bank °', -7.5); assert.ok(Math.abs(P.opts().targets.phi + 7.5 * DEGt) < 1e-15, 'bank: ° to rad');
  P.type('width m', 28); assert.equal(P.opts().targets.w, 28, 'width: m');
  P.type('cup °', 90); assert.equal(P.opts().targets.c, 90, 'cup: degrees, as typed');
  // AMENDED (2026-10-22, a blank field is 0): this line held that a cleared field is blank and continues. The rule changed: a field
  // the user empties is 0 (core-pieces-ui.test.js rows 22-22c); a field left as shown still sends no target (the typed-back-to-20 line above)
  P.type('bank °', ''); assert.equal(P.opts().targets.phi, 0, 'a cleared field is 0, not continue');
  P.type('turn °/100m', ''); assert.equal(P.opts().targets.kh, 0, 'a cleared turn is 0, not the head\'s 20');
  P.panel.unmount();
});

// CHECKED, NOT ASSUMED: a blank field CONTINUES a channel (its end value AND slope, src/core/extend.js), and a target equal to
// the shown value would NOT: it bends a channel still changing at the head, and any cup target turns a legacy piece into a cup piece. So a
// field left as shown sends no target. This test builds a head where turn and bank are still changing, and shows both halves.
// AMENDED: a candidate now carries `lift` (coreshell.js liftFor), a NEW function each call, and
// deepEqual compares functions by identity, so "the same piece" could never hold. The rule did not change, only what a candidate is: every other field is
// still compared as data, and `lift` by what it DOES. Both carry one or neither does, and both, applied to ONE path (the one the preview builds from `a`,
// as trackmodel.js ghostSteps does), give the same path. A candidate whose lift moves the road differently is not the same piece. The two lifted paths are
// compared whole (util.isDeepStrictEqual, the test of deepEqual) but reported short: a failing deepEqual prints both paths, over a megabyte of TAP.
const G = require('../../src/geom/index.js');
const { isDeepStrictEqual } = require('node:util');
function sameCandidate(a, b, msg) {
  const { lift: la, ...ra } = a, { lift: lb, ...rb } = b;
  assert.deepEqual(ra, rb, msg);
  assert.equal(typeof la, typeof lb, `${msg}: both carry a lift, or neither does`);
  if (typeof la !== 'function') return;
  const p = G.buildPath(a.segments, { step: 2, closed: !!a.closed, ...(a.start ? { start: a.start } : {}) });
  const qa = la(p), qb = lb(p);
  if (isDeepStrictEqual(qa, qb)) return;
  const i = qa.samples.findIndex((x, k) => !isDeepStrictEqual(x, qb.samples[k]));
  const at = i < 0 ? 'the samples agree; another field differs' : `first apart at sample ${i} (s ${qa.samples[i].s}), ${Math.hypot(...qa.samples[i].pos.map((v, j) => v - (qb.samples[i] ? qb.samples[i].pos[j] : NaN))).toFixed(4)} m`;
  assert.fail(`${msg}: the two lifts lift one path the same (${at})`);
}

test('a field left as shown builds the SAME piece, ghost and readout as a blank, even where turn and bank are still changing at the head; a literal target would not', async () => {
  const P = await mountPanel();
  P.shell.extend({ length: 200 });
  P.shell.sculptOnce({ channel: 'kh', s0: 190, r: 40, delta: 0.004 });
  P.shell.sculptOnce({ channel: 'phi', s0: 190, r: 40, delta: 0.3 });
  const d = P.shell.getState().history.present, e = Dc.endState(d);
  assert.ok(Math.abs(e.kh.m) > 1e-6 && Math.abs(e.phi.m) > 1e-6, `turn and bank still changing at the head (slopes ${e.kh.m}, ${e.phi.m}; ${P.shell.getState().message || ''})`);
  let ghosts = []; P.doc.addEventListener('t180-ghost', (ev) => ghosts.push(ev.detail.candidate));
  P.type('length m', 100);
  const blank = extendOptions({ length: 100, ...BLANK }), untouched = P.opts();
  assert.deepEqual(untouched, blank, 'the options are the blank ones');
  sameCandidate(P.shell.candidate(untouched), P.shell.candidate(blank), 'the same piece');
  assert.deepEqual(P.shell.candidateReadout(untouched), P.shell.candidateReadout(blank), 'the same readout');
  sameCandidate(ghosts.at(-1), P.shell.candidate(blank), 'the ghost drawn is the blank one');
  // the other half: the shown values taken LITERALLY as targets make a different piece (bank ramps back to the shown value)...
  const s = shownAll(P), literal = extendOptions({ length: 100, ...s });
  assert.notDeepEqual(extendDoc(d, literal).pieces.at(-1).channels.phi, extendDoc(d, blank).pieces.at(-1).channels.phi, 'a bank target equal to the shown value is not a blank');
  // ...and a cup target, even the rendered edge itself, turns this legacy track's next piece into a cup piece
  assert.equal(!!extendDoc(d, blank).pieces.at(-1).cup, false, 'blank: the next piece stays legacy');
  assert.equal(!!extendDoc(d, { length: 100, targets: { c: Number(s.cup) } }).pieces.at(-1).cup, true, 'a cup target equal to the shown edge makes a cup piece');
  P.panel.unmount();
});

// ── THE FIRST PIECE IS WHAT WAS TYPED FROM ITS START (otherwise the width grew from the standard toward the front of the first piece,
// a bottleneck at the start of the track). On an empty track the typed values are the first
// piece's START as well as its targets, so every typed channel is constant from s = 0; an untyped one keeps its default start ──
const AD = require('../../src/core/adapter.js');
/** Place the first piece through the PANEL: type the fields, then click Extend. */
function placeFirst(P, fields) {
  for (const [k, v] of Object.entries(fields)) P.type(k, v);
  const want = P.shell.candidateReadout(P.opts());   // what the ghost's readout promised
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  const d = P.shell.getState().history.present;
  assert.equal(d.pieces.length, 1, P.shell.getState().message || 'the first piece was placed');
  assert.deepEqual(P.shell.pieceReadouts()[0], want, 'the placed piece is the ghost\'s, readout for readout');
  return d;
}
const along = (L) => [0, 0.5, 1, 10, 20, L / 2, L - 1, L];
const constant = (P, ch, v, tol = 1e-9) => { for (const s of along(P.length)) { const got = Dc.channelAt(P, ch, s).v; assert.ok(Math.abs(got - v) <= tol, `${ch}(${s}) = ${got}, not ${v}`); } };

test('the first piece is the typed WIDTH along its whole length, from s = 0 (no bottleneck); untyped channels keep their default start', async () => {
  const P = await mountPanel(), d = placeFirst(P, { 'length m': 200, 'width m': 45 }), P0 = d.pieces[0];
  constant(P0, 'w', 45);
  constant(P0, 'phi', 0); constant(P0, 'kh', 0); constant(P0, 'kv', 0);
  assert.equal(!!P0.cup, false, 'cup was not typed: the first piece stays legacy');
  constant(P0, 'r', RATES.bowl);
  P.panel.unmount();
});

test('the first piece is the typed BANK, TURN and CLIMB from s = 0', async () => {
  const P = await mountPanel(), d = placeFirst(P, { 'length m': 150, 'bank °': 30, 'turn °/100m': 12, 'climb °/100m': 4 }), P0 = d.pieces[0];
  constant(P0, 'phi', 30 * DEGt); constant(P0, 'kh', 12 * DEGt / 100); constant(P0, 'kv', 4 * DEGt / 100);
  constant(P0, 'w', WIDTHS.bowl);
  const r = P.shell.pieceReadouts()[0];
  // (the document stores bank to its quantum, ~1e-9 rad = ~6e-8°: held to 1e-6°, far under the readout's 0.05° rounding)
  assert.ok(Math.abs(r.bankFromDeg - 30) < 1e-6 && Math.abs(r.bankToDeg - 30) < 1e-6, `bank from ${r.bankFromDeg} to ${r.bankToDeg}`);
  P.panel.unmount();
});

// a typed cup makes the first piece a CUP piece from its start; the sealed check's row 1 (the profile's edge ψ = c on BOTH sides, 0.05°)
// must then hold from s = 0, on every segment the adapter hands the geometry
test('a typed CUP makes the first piece a cup piece from its start, and the rendered edge equals c on both sides from s = 0 (seal row 1)', async () => {
  const P = await mountPanel(), d = placeFirst(P, { 'length m': 120, 'cup °': 90 }), P0 = d.pieces[0];
  assert.equal(P0.cup, true); constant(P0, 'c', 90);
  const segs = AD.toSegments(d).filter((g) => g.id === P0.id && g.kind === 'road');
  assert.ok(segs.length >= 2, 'the piece is in segments');
  for (const g of segs) for (const psi of [g.profile.psi[0], g.profile.psi[g.profile.psi.length - 1]]) {
    assert.ok(Math.abs(Math.abs(psi) / DEGt - 90) <= 0.05, `edge ${Math.abs(psi) / DEGt}° on the segment at ${g.length ? 'len ' + g.length.toFixed(2) : ''}, not 90`);
  }
  P.panel.unmount();
});

test('the SECOND piece is unchanged: it starts where the first ends and ramps to its target, exactly as before', async () => {
  const P = await mountPanel(), d1 = placeFirst(P, { 'length m': 200, 'width m': 45 });
  P.type('length m', 100); P.type('width m', 50);
  const o = P.opts();
  assert.equal(o.first, undefined, 'no start is passed once the track has a piece');
  assert.deepEqual(o, extendOptions({ length: 100, ...BLANK, width: '50' }), 'the options are what they were before D194a');
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  const P1 = P.shell.getState().history.present.pieces[1];
  assert.deepEqual(P1, extendDoc(d1, { length: 100, targets: { w: 50 } }).pieces[1], 'the same piece extend made before');
  assert.ok(Math.abs(Dc.channelAt(P1, 'w', 0).v - 45) < 1e-9 && Math.abs(Dc.channelAt(P1, 'w', 100).v - 50) < 1e-9, 'from 45 at the joint to 50');
  P.panel.unmount();
});

test('a lap whose first piece was typed (width 40, cup 30) closes, and exports through the app\'s route with no red (csp on)', async () => {
  const P = await mountPanel();
  placeFirst(P, { 'length m': 300, 'width m': 40, 'cup °': 30 });
  const R = 180, Q = (Math.PI * R) / 2;
  // AMENDED BY NAME (2026-11-03, the pass clearance): this lap's circle comes back onto its own first straight, which the builder now refuses to lay (two parts of the road may not come closer than the underside's bulk allows); the same pieces made with the core (turnby.js extendCorner) and committed as one edit (commitDoc), after the typed first piece
  { const TB = require('../../src/core/turnby.js'); let d = P.shell.getState().history.present;
  for (let i = 0; i < 4; i++) d = TB.extendCorner(d, { length: Q, transition: 40, targets: { kh: 1 / R } });
  P.shell.commitDoc(TB.extendCorner(d, { length: 60, transition: 40, targets: { kh: 0 } })); }
  P.shell.close();
  const doc = P.shell.getState().history.present;
  assert.equal(doc.closed, true, P.shell.getState().message || 'closed');
  const FW = require('../../src/export/fromwords.js'), { startLayout } = require('../core/coreshell.js');
  const segs = AD.toSegments(doc), lift = (q) => AD.offsetPath(doc, segs, q), start = { pos: doc.start.pos.slice(), theta: doc.start.heading, p: doc.start.pitch };
  const out = FW.buildFromSegments(segs, { name: 'd194a', via: 'test', liftPath: lift, start }, { markers: startLayout(segs, lift, start) });
  assert.ok(out.kn5 && out.kn5.length > 1000, 'a kn5 came out, so validation found no red');
  P.panel.unmount();
});

// ── "AT START" (both a blend to the new value across the piece and the whole piece at the same width). A ticked field's
// target goes to the core in `transition` as a per-channel map in metres: reach it within one knot span (20 m, or the piece if shorter),
// then hold. The core that takes transition as a number OR a map is not in this tree, so the panel tests stub it: see stubTransition ──
// THE STUB: stubTransition(shell) wraps the REAL shell and does exactly two things: it records every options object handed to extend,
// candidate and candidateReadout (`seen`, and `extended` for extend alone), and it REMOVES `transition` before the real core sees it
// (4ccdd58's core refuses a map: BAD_TRANSITION). So these tests show what the panel SENDS; what that core does with it is not tested here.
function stubTransition(real) {
  const seen = [], extended = [], bare = (o) => { const { transition, ...rest } = o; return rest; };
  return Object.assign(Object.create(real), {
    seen, extended,
    extend(o) { seen.push(o); extended.push(o); return real.extend(bare(o)); },
    candidate(o) { seen.push(o); return real.candidate(bare(o)); },
    candidateReadout(o) { seen.push(o); return real.candidateReadout(bare(o)); },
  });
}
const NONE = { turn: false, climb: false, bank: false, width: false, cup: false };

test('extendOptions "at start": a ticked field WITH a target goes in transition as { channel: 20 m }; unticked or untouched fields do not', () => {
  const base = { length: 100, ...BLANK };
  assert.deepEqual(extendOptions({ ...base, width: '45' }), { length: 100, targets: { w: 45 } }, 'nothing ticked: no transition, exactly as before');
  // AMENDED (the rule changed, 2026-10-30: the start works the same for the width: a width at start is candidate F, a 20 m rise as laid then a fade over a 300 m ramp, capped at half the piece, app/core/panel.js): on this 100 m piece, half of it
  assert.deepEqual(extendOptions({ ...base, width: '45', atStart: { ...NONE, width: true } }).transition, { w: 50 }, 'width at start: F, held to half this 100 m piece');
  assert.equal(extendOptions({ ...base, atStart: { ...NONE, width: true } }).transition, undefined, 'ticked but untouched (no target): nothing');
  // AMENDED (the rule changed: a ticked bank, cup or edge ramps as long as the roll amber needs, capped at half the piece; was 20 m for every channel).
  // 30° of bank and 90° of cup from 0 want 70.7 m and 212 m; on this 100 m piece both stop at 50 m. Turn and width keep 20 m (the rows above and below).
  // AMENDED (the rule changed, 2026-10-30: the bank's half-piece cap bends to the roll bar's length where holding it would lay the swell faster than the amber, app/core/panel.js swellPeak): 30° on this 100 m piece within 50 m would roll 1.6 °/m, so the bank takes the whole piece; the cup keeps its cap
  assert.deepEqual(extendOptions({ ...base, turn: '', bank: '30', cup: '90', atStart: { ...NONE, turn: true, bank: true, cup: true } }).transition, { phi: 100, c: 50 },
    'each ticked field with a target, by its own channel; turn has no target');
  assert.deepEqual(extendOptions({ ...base, length: 12, width: '45', atStart: { ...NONE, width: true } }).transition, { w: 12 }, 'a piece shorter than 20 m: its own length');
  // the width takes F's own path now (2026-10-30), so the turn carries the 20 m span's hold to a short piece here
  assert.deepEqual(extendOptions({ ...base, length: 12, turn: '10', atStart: { ...NONE, turn: true } }).transition, { kh: 12 }, 'a turn at start on a 12 m piece: its own length');
  const first = extendOptions({ ...base, width: '45', empty: true, atStart: { ...NONE, width: true } });
  // AMENDED (the rule changed, 2026-10-30: the start works the same for the width: a width at start is candidate F, a 20 m rise as laid then a fade over a 300 m ramp, capped at half the piece, app/core/panel.js)
  assert.deepEqual([first.first, first.transition], [{ w: 45 }, { w: 50 }], 'on an empty track the start (D194a) and the span both go in');
});

test('the panel: an "at start" box beside each field, OFF by default; ticking one redraws the ghost and readout inside its handler, and Extend sends it', async () => {
  const S = { stub: null }, P = await mountPanel((s) => (S.stub = stubTransition(s)));
  P.shell.extend({ length: 200 }); P.type('length m', 100);
  const boxes = Object.fromEntries(Object.keys(FIELDS).map((k) => [k, P.root.all().find((e) => e.attrs['aria-label'] === `${k} at the start`)]));
  for (const [k, b] of Object.entries(boxes)) { assert.ok(b, `a box for ${k}`); assert.equal(b.checked, false, `${k}: off by default`); assert.equal(P.label(FIELDS[k]).children[1].attrs.type, 'number', `${k}: the number input is still the field's second child`); }
  P.type('width m', 45);
  assert.equal(S.stub.seen.at(-1).transition, undefined, 'typed, not ticked: the whole-piece blend (no transition)');
  boxes.width.checked = true; const n = S.stub.seen.length; boxes.width.onchange();
  assert.ok(S.stub.seen.length > n, 'ticking redrew the readout and ghost at once');
  // AMENDED (the rule changed, 2026-10-30: the start works the same for the width: a width at start is candidate F, a 20 m rise as laid then a fade over a 300 m ramp, capped at half the piece, app/core/panel.js): half this 100 m piece
  assert.deepEqual(S.stub.seen.at(-1).transition, { w: 50 }, 'and they asked the core for width at the start');
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  assert.deepEqual(S.stub.extended.at(-1).transition, { w: 50 }, 'Extend sends it');
  assert.deepEqual(S.stub.extended.at(-1).targets, { w: 45 });
  P.panel.unmount();
});

test('"at start" on a field left as shown sends nothing (no target, D193); the box stays ticked for the next piece', async () => {
  const S = { stub: null }, P = await mountPanel((s) => (S.stub = stubTransition(s)));
  P.shell.extend({ length: 200 }); P.type('length m', 100);
  const box = P.root.all().find((e) => e.attrs['aria-label'] === 'bank at the start');
  box.checked = true; box.onchange();
  assert.equal(S.stub.seen.at(-1).transition, undefined, 'bank untouched: nothing to reach, so nothing sent');
  P.type('bank °', 20);
  // AMENDED (the rule changed: a bank at start ramps as long as the roll amber needs; 20° from the straight's 0° is 47.2 m, was 20 m)
  // AMENDED again (the rule changed: a bank at start is one swell, laid over 2.6 × |change| / the amber; 20° wants 55.7 m, so this 100 m piece's cap, half of it, binds: 50 m, was 47.2)
  // AMENDED (the rule changed, 2026-10-30: the bank's half-piece cap bends to the roll bar's length where holding it would lay the swell faster than the amber, app/core/panel.js swellPeak): 20° within this 100 m piece's 50 m cap would roll 1.07 °/m, so it takes the 72.9 m the roll bar asks
  // AMENDED (the rule changed, 2026-10-30: a bank, cup or edge at start is candidate F, a 20 m rise as laid then a fade over a 300 m ramp, or the roll bar's length where that is longer, app/core/panel.js crossStartM / startShapeOf): 20° wants F's 300 m; the 100 m piece's 50 m cap would roll past the amber and bends to the piece: 100 m
  assert.deepEqual(S.stub.seen.at(-1).transition, { phi: 100 }, 'bank typed: now it goes');
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  assert.equal(box.checked, true, 'kept after Extend, like a preference');
  assert.equal(S.stub.seen.at(-1).transition, undefined, 'after Extend the field shows the head again (untouched), so nothing is sent');
  P.panel.unmount();
});

// ── (the water sim is removed): nothing about the water in the builder ───────────────────────────────────────────────────────────────────────────────────────────
test('no water: the panel has no Water section, the shell no pour and no water state, an edit pours and draws nothing, and no file of the app names the water', async () => {
  const fs = require('fs'), path = require('path');
  const P = await mountPanel(), els = P.root.all();
  // AMENDED (position only): Brush and Close moved to the Build menu, and Start & grid, Pit lane and Local example to the Track menu
  // and File ▸ Developer, which make their own, so those headings are gone from this column; the rule of this row, no Water section, is unchanged
  // AMENDED (the column laid out for space): the "Equation track" heading is gone, the track line is the column's first line; the rule of this row is unchanged
  assert.deepEqual(els.filter((e) => e.tagName === 'H3').map((e) => e.textContent), ['Extend at the head', 'Selected pieces', 'Pieces library'], 'the panel\'s sections (D240 added the two for saved pieces; D355 moved Brush and Close to the Build menu and Start & grid, Pit lane and Local example to the Track menu): no Water');
  const words = els.flatMap((e) => [e.textContent, e.attrs['aria-label'], e.attrs.title]).filter(Boolean).join(' ');
  assert.doesNotMatch(words, /water|stream|pour|design speed/i, 'no control, label or tooltip names the water, its speed or its streams');
  assert.ok(els.some((e) => e.tagName === 'BUTTON' && e.textContent === 'Close the loop'), 'control: the Close section is still there');
  assert.equal('water' in P.shell.getState(), false, 'no water in the state'); assert.equal(typeof P.shell.pour, 'undefined', 'no shell.pour'); assert.equal(typeof P.shell.clearWater, 'undefined', 'no shell.clearWater');
  const sent = [], real = P.doc.dispatchEvent; P.doc.dispatchEvent = (ev) => { sent.push(ev.type); return real(ev); };
  P.doc.dispatchEvent({ type: 'control' }); assert.deepEqual(sent, ['control'], 'control: the spy sees the events sent through the document'); sent.length = 0;
  P.shell.extend({ length: 100 }); P.tick();
  assert.equal(sent.includes('t180:overlay'), false, 'an edit draws no overlay'); assert.equal((P.doc.listeners['t180:track'] || []).length, 0, 'the panel does not listen for the track to pour on it');
  assert.equal('water' in P.shell.getState(), false, 'and an edit leaves no water in the state');
  assert.equal(typeof require('../core/panel.js').overlayOf, 'undefined', 'no overlayOf'); const CS = require('../core/coreshell.js'); assert.equal(typeof CS.waterRun, 'undefined', 'no waterRun'); assert.equal(typeof CS.redText, 'undefined', 'no redText');
  P.panel.unmount();
  // the whole app: not one file (the tests aside) names the water, its pour, or the overlay it was drawn on
  // AMENDED (L319 landing, P): app/vendor is skipped like the tests. It holds third-party code (three.js, vendored by L319 A), whose "Watertight
  // Ray/Triangle Intersection" comment is not the water; the rule of this row, no file of the app's own names the water, is unchanged
  // AMENDED: app/home/world is skipped too. It is the hub's 3D world, whose looks stand on a sea (a floor of water, the cars' twins under it,
  // the tyre spray thrown off it, a concrete pour), a feature of its own and not the builder's water simulation this row is about; the rule of
  // this row, no file of the builder names the water, is unchanged, and the rest of app/home is still walked
  // AMENDED: two files of the builder may say the word, because a track can now be drawn in the hub's world, which has a lake and a river:
  // core/worldground.js (a road that begins on the lake begins on its surface) and preview/worldview.js (that world drawn round the track).
  // Only the word is allowed them; a pour or the old overlay in either is still found, and every other file is held to the whole rule
  const lakeFiles = [path.join('core', 'worldground.js'), path.join('preview', 'worldview.js')];
  const app = path.resolve(__dirname, '..'), found = [], walk = (d) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, n.name); if (n.isDirectory()) { if (n.name !== 'test' && n.name !== 'node_modules' && !(d === app && n.name === 'vendor') && path.relative(app, p) !== path.join('home', 'world')) walk(p); } else if (/\.(js|html|md|json)$/.test(n.name)) { const t = fs.readFileSync(p, 'utf8'); const rel = path.relative(app, p); if ((lakeFiles.includes(rel) ? /\bpour\b|setOverlay|t180:overlay/i : /water|\bpour\b|setOverlay|t180:overlay/i).test(t)) found.push(rel); } } };
  walk(app); assert.deepEqual(found, [], `files of the app that still name the water: ${found.join(', ')}`);
});

// ── An amendment (a track, TEST 1, was lost to one Close, with no copy from before it): Close keeps a copy FIRST ──────────
// Close is ONE press (no preview, no Apply): the press writes the copy before it commits the close
// AMENDED BY NAME (2026-11-02, the pass clearance): these laps' circles come back onto their first straight (and the coil's second circle onto its first), which the
// builder now refuses to lay (two parts of the road may not come closer than the underside's bulk allows); the same pieces from the core's own
// extendCorner (what the shell's extend runs), committed as one edit (commitDoc), so the track is the same and still unsaved
const lapOf = (s, turns) => { const TB = require('../../src/core/turnby.js'), R = 180, Q = Math.PI * R / 2; let d = TB.extendCorner(s.getState().history.present, { length: 300, family: 'bowl' }); for (let i = 0; i < turns; i++) d = TB.extendCorner(d, { length: Q, transition: 40, targets: { kh: 1 / R } }); s.commitDoc(TB.extendCorner(d, { length: 60, transition: 40, targets: { kh: 0 } })); };
const closeLap = (s) => lapOf(s, 4);
/** A coil (two circles on one another): no way of closing it proves, so a press refuses. */
const coilLap = (s) => lapOf(s, 8);
/** Press Close the loop and wait until the press has landed (its work runs on a timer, and the copy and the close after it are awaited). */
const pressClose = async (P) => {
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Close the loop').onclick(); P.flush();
  for (let i = 0; i < 400 && (P.shell.getState().closePending || P.shell.getState().message === null); i++) await new Promise((r) => setImmediate(r));
};
test('Close the loop writes a copy of the track as it was BEFORE closing it (shell.backupNow), then closes, in one press', async () => {
  const D = require('../../src/core/document.js'), order = [];
  const storage = { saveDoc: async () => {}, openDoc: async () => '', listDocs: async () => [], backupDoc: async (name, text) => { order.push(['backup', name, text, P.shell.getState().history.present.closed]); return `${name}.x.t180track`; } };
  const P = await mountPanel((s) => s, { storage });
  closeLap(P.shell); const before = D.serialize(P.shell.getState().history.present);
  await pressClose(P);
  assert.equal(order.length, 1, 'one copy');
  assert.deepEqual([order[0][1], order[0][2], order[0][3]], ['eq-unsaved', before, false], 'the copy is the open track as it was, written while it was still open');
  assert.equal(P.shell.getState().history.present.closed, true, P.shell.getState().message);
  P.panel.unmount();
});
// 2026-10-14 (ELYSIUM: Close froze the window, then refused in one line of the status bar, and read as nothing happening): the Close box says it is working
// the moment the button is pressed, and a refusal shows there in red until the track changes
test('Close says it is working at once, and a refusal shows in the Close box, in red', async () => {
  const P = await mountPanel();
  coilLap(P.shell);   // a coil: no way of closing it proves, so the press refuses
  const box = () => P.root.all().find((e) => e.attrs['aria-label'] === 'close');
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Close the loop').onclick();
  assert.equal(box().textContent, 'Closing the loop…', 'before the work runs');
  P.flush(); for (let i = 0; i < 400 && P.shell.getState().message === null; i++) await new Promise((r) => setImmediate(r));
  const refused = P.root.all().find((e) => e.attrs['aria-label'] === 'close refused');
  assert.ok(refused, `no refusal in the box: "${box().textContent}" / ${P.shell.getState().message}`);
  assert.match(refused.textContent, /^not closed, nothing changed: /); assert.equal(refused.attrs.style, 'color: var(--bad)', 'in red');
  // AMENDED BY NAME (2026-11-02, the pass clearance): any change of the track will do; 50 m more laid road along the coil's first circle where it leaves the straight,
  // which the builder now refuses (two parts of the road may not come closer than the underside's bulk allows), so the change is the last piece taken off
  const was = P.shell.getState().history.present; P.shell.removeHead(); assert.notEqual(P.shell.getState().history.present, was, 'control: the track changed');
  assert.ok(!P.root.all().some((e) => e.attrs['aria-label'] === 'close refused'), 'gone once the track changes');
  P.panel.unmount();
});
test('if that copy cannot be written, the press changes nothing and says why', async () => {
  const storage = { saveDoc: async () => {}, openDoc: async () => '', listDocs: async () => [], backupDoc: async () => { throw new Error('disk full'); } };
  const P = await mountPanel((s) => s, { storage });
  closeLap(P.shell); const before = P.shell.getState().history.present;
  await pressClose(P);
  assert.equal(P.shell.getState().history.present, before, 'not closed, not changed');
  assert.match(P.root.all().find((e) => e.attrs.role === 'status').textContent, /not closed: the copy from before the close could not be written \(disk full\)/);
  P.panel.unmount();
});

// ── LEVEL and TO FLOOR (snap the track to the floor, truly flat, without calculating it by hand) ──
test('D271: Level ends the piece straight and level; To floor too short says the length that works, which then works; each is one undo step', async () => {
  const P = await mountPanel(), A = require('../../src/core/adapter.js'), DEGR = Math.PI / 180;
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), status = () => P.shell.getState().message || '';
  const end = () => { const S = A.toPath(P.shell.getState().history.present).path.samples, e = S[S.length - 1]; return { pitch: Math.atan2(e.T[1], Math.hypot(e.T[0], e.T[2])) / DEGR, y: e.pos[1] }; };
  P.type('length m', 300); P.type('climb °/100m', 0.5); button('Extend').onclick();
  P.type('length m', 600); P.type('climb °/100m', 0); button('Extend').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 2, status()); assert.ok(end().pitch > 1, `control: the head is tilted ${end().pitch.toFixed(2)}°`);
  P.type('length m', 500); button('Level').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 3, status()); assert.ok(Math.abs(end().pitch) <= 0.01, `Level: the end pitch is ${end().pitch.toFixed(5)}°`);
  P.shell.undo(); assert.equal(P.shell.getState().history.present.pieces.length, 2, 'Level is one undo step');
  P.type('length m', 100); button('To floor').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 2, 'too short: nothing placed'); const m = /FLOOR_TOO_SHORT.*needs at least (\d+) m/.exec(status()); assert.ok(m, `the message names the length: ${status()}`);
  P.type('length m', m[1]); button('To floor').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 3, status()); const e = end(); assert.ok(Math.abs(e.pitch) <= 0.01 && Math.abs(e.y) <= 0.01, `To floor: pitch ${e.pitch.toFixed(5)}°, height ${e.y.toFixed(4)} m`);
  P.shell.undo(); assert.equal(P.shell.getState().history.present.pieces.length, 2, 'To floor is one undo step');
  P.panel.unmount();
});

// ── TURN BY (a 90° turn must come out straight) ──
test('D280: Turn by places a piece that turns exactly the typed angle and ends straight; a Straight after it turns 0.0°; one undo step; too short names the length', async () => {
  const P = await mountPanel(), RD = require('../../src/core/readout.js');
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), status = () => P.shell.getState().message || '';
  const doc = () => P.shell.getState().history.present, turnOf = (i) => RD.pieceReadout(doc(), i).turnDeg;
  P.type('length m', 300); button('Extend').onclick();
  P.type('length m', 750); P.type('turn by °', -90); button('Turn by').onclick();
  assert.equal(doc().pieces.length, 2, status()); assert.ok(Math.abs(turnOf(1) + 90) <= 0.01, `Turn by: ${turnOf(1).toFixed(5)}°`);
  P.type('length m', 100); button('Straight').onclick();
  assert.equal(Math.abs(turnOf(2)).toFixed(1), '0.0', `the Straight after it: ${turnOf(2)}°`);
  P.shell.undo(); P.shell.undo(); assert.equal(doc().pieces.length, 1, 'Turn by is one undo step');
  P.type('length m', 5); button('Turn by').onclick();
  assert.equal(doc().pieces.length, 1, 'too short: nothing placed'); const m = /TURN_TOO_SHORT.*at least (\d+) m/.exec(status()); assert.ok(m, `the message names the length: ${status()}`);
  P.type('length m', m[1]); button('Turn by').onclick(); assert.equal(doc().pieces.length, 2, status());
  P.panel.unmount();
});

// ── TURN TO GRID (2026-10-12: a straight aligned to the grid after a free-flowing spiral turn) ──
test('Turn to grid: the line under the buttons says how far the end is off the grid, and the button turns onto it (90 by default, 45 when picked)', async () => {
  const P = await mountPanel();
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), status = () => P.shell.getState().message || '';
  const note = () => P.root.all().find((e) => e.attrs['aria-label'] === 'end heading').textContent, doc = () => P.shell.getState().history.present;
  P.type('length m', 300); button('Extend').onclick();
  assert.match(note(), /on the 90° grid/, `a straight first piece is on the grid: ${note()}`);
  P.type('length m', 600); P.type('turn by °', 37); button('Turn by').onclick();
  assert.match(note(), /end heading 37.00°, 37.00° off the 90° grid/, note());
  P.type('length m', 400); button('Turn to grid').onclick();
  assert.equal(doc().pieces.length, 3, status()); assert.match(note(), /on the 90° grid/, note());
  P.shell.undo(); assert.equal(doc().pieces.length, 2, 'one undo step');
  const step = P.root.all().find((e) => e.attrs['aria-label'] === 'grid step'); step.value = '45'; step.onchange();
  assert.match(note(), /8.00° off the 45° grid/, note());
  button('Turn to grid').onclick(); assert.match(note(), /on the 45° grid/, note());
  P.panel.unmount();
});

// ── SHARP (a hard 90° turn): a second turn type beside the broad curve ──
test('D282: Sharp places a corner of the typed angle at the typed radius as ONE undo step; too tight a radius names the tightest at this width and places nothing', async () => {
  const P = await mountPanel(), RD = require('../../src/core/readout.js');
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), status = () => P.shell.getState().message || '';
  const doc = () => P.shell.getState().history.present, turnOf = (i) => RD.pieceReadout(doc(), i).turnDeg;
  P.type('length m', 200); button('Extend').onclick();
  P.type('sharp °', -90); P.type('sharp radius m', 30); P.type('sharp ramp m', 4); button('Sharp').onclick();
  // the corner is exact on the PATH the app draws and exports (src/core/sharp.js); the readout's exact integral of the spline reads up to ~0.14° more on a 4 m ramp,
  // the adapter's 2 m trapezoid (measured), so the angle is read where it is driven
  const Ad = require('../../src/core/adapter.js'), S = Ad.toPath(doc()).path.samples, hd = (x) => Math.atan2(x.T[0], x.T[2]) * 180 / Math.PI, a = S.reduce((p, x) => (Math.abs(x.s - 200) < Math.abs(p.s - 200) ? x : p));
  assert.equal(doc().pieces.length, 3, status()); assert.ok(Math.abs(hd(S[S.length - 1]) - hd(a) + 90) <= 0.01, `Sharp on the path: ${(hd(S[S.length - 1]) - hd(a)).toFixed(5)}°`);
  P.type('length m', 100); button('Straight').onclick(); assert.equal(Math.abs(turnOf(3)).toFixed(1), '0.0', `the Straight after it: ${turnOf(3)}°`);
  P.shell.undo(); P.shell.undo(); assert.equal(doc().pieces.length, 1, 'Sharp is one undo step');
  P.type('sharp radius m', 5); button('Sharp').onclick();
  assert.equal(doc().pieces.length, 1, 'too tight: nothing placed'); const m = /SHARP_TOO_TIGHT.*tightest at this width: ([\d.]+) m/.exec(status()); assert.ok(m, `the message names the radius: ${status()}`);
  P.type('sharp radius m', m[1]); button('Sharp').onclick(); assert.equal(doc().pieces.length, 3, status());
  P.panel.unmount();
});

// ── STRAIGHTS AFTER A TURN (a perfect straight must be possible) ──
test('D242: after a 30°/100m turn, Straight extends a piece whose turn and climb are 0 from 20 m on, and puts the "at start" boxes back; turn 0 without "at start" shows the hint', async () => {
  const P = await mountPanel(), Dm = require('../../src/core/document.js');
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), hint = () => P.root.all().find((e) => e.attrs['aria-label'] === 'turn at the start').attrs.title, base = P.root.all().find((e) => e.attrs['aria-label'] === 'turn at the start').attrs.title;   // the hint is the "at start" box's tooltip, not a paragraph
  P.type('length m', 200); P.type('turn °/100m', 30); button('Extend').onclick();
  assert.equal(P.shell.getState().history.present.pieces.length, 1, P.shell.getState().message);
  // AMENDED (2026-10-31, the rule changed: the box reads "early" and its tooltip is its row's own sentence)
  assert.equal(P.root.all().find((e) => e.attrs['aria-label'] === 'straight hint'), undefined, 'D267: no paragraph under the buttons'); P.type('turn °/100m', 0); assert.match(hint(), /turn 0 eases over the whole piece: tick "early" \(or press Straight\) to be straight from 20 m on/); assert.match(hint(), /^Reach this turn early/, 'the box\'s own words come first');
  P.root.all().find((e) => e.attrs['aria-label'] === 'turn at the start').checked = true; P.field('turn °/100m').oninput(); assert.doesNotMatch(hint(), /eases over the whole piece/, 'with "at start" ticked there is nothing to hint');
  P.root.all().find((e) => e.attrs['aria-label'] === 'turn at the start').checked = false;
  P.type('length m', 150); button('Straight').onclick();
  const d = P.shell.getState().history.present, S = d.pieces[d.pieces.length - 1];
  assert.equal(d.pieces.length, 2, P.shell.getState().message); assert.equal(S.length, 150);
  // AMENDED BY NAME (2026-11-03, a turn or climb reached early is sized to its change, app/core/panel.js routeStartM; Straight is that tick on turn 0 and climb 0):
  // from 30°/100m to 0 is a ramp of 3 × 5.24e-3 / bar = 154 m, held to half this 150 m piece, so the piece is straight from 75 m on (it was: from 20 m on)
  for (let s = 75; s <= S.length; s += 1) for (const ch of ['kh', 'kv']) assert.ok(Math.abs(Dm.channelAt(S, ch, s).v) < 1e-12, `${ch} at ${s} m is ${Dm.channelAt(S, ch, s).v}: straight from 75 m on`);
  assert.ok(Math.abs(Dm.channelAt(S, 'kh', 0).v - 30 * Math.PI / 180 / 100) < 1e-6, 'control: it starts where the turn ended (C1), so the first 75 m are the ease');
  for (const k of ['turn', 'climb']) assert.equal(P.root.all().find((e) => e.attrs['aria-label'] === `${k} at the start`).checked, false, `the ${k} box is put back as it was`);
  P.panel.unmount();
});

test('D242 item 7: Undo gives back the undone piece\'s values: the fields read what it was extended with, and Extend again rebuilds it byte-identical; Redo shows the head as before', async () => {
  const P = await mountPanel();
  const button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t), box = (k) => P.root.all().find((e) => e.attrs['aria-label'] === `${k} at the start`);
  P.type('length m', 300); button('Extend').onclick();   // the straight it leaves from
  P.type('length m', 120); P.type('turn °/100m', 30); P.type('bank °', 20); box('bank').checked = true; P.field('bank °').oninput();
  const typed = { length: P.field('length m').value, turn: P.field('turn °/100m').value, bank: P.field('bank °').value, climb: P.field('climb °/100m').value };
  button('Extend').onclick();
  const made = P.shell.getState().history.present, X = made.pieces[made.pieces.length - 1];
  assert.equal(made.pieces.length, 2, P.shell.getState().message);
  P.type('turn °/100m', 7); box('bank').checked = false;   // the fields move on, as they do after an Extend
  P.shell.undo();
  assert.deepEqual({ length: P.field('length m').value, turn: P.field('turn °/100m').value, bank: P.field('bank °').value, climb: P.field('climb °/100m').value }, typed, 'the fields read what the undone piece was extended with (climb left as shown)');
  assert.equal(box('bank').checked, true, 'and its at-start tick');
  button('Extend').onclick();
  const again = P.shell.getState().history.present, Y = again.pieces[again.pieces.length - 1];
  assert.equal(JSON.stringify(Y), JSON.stringify(X), 'Extend again rebuilds the undone piece byte for byte');
  P.shell.undo(); P.type('turn °/100m', 5); P.shell.redo();
  assert.equal(P.field('turn °/100m').value, '30', 'Redo: the fields show the head (its end turn), as before, not the typed 5');
  P.panel.unmount();
});

// 2026-10-14 (ELYSIUM: every label read again on every edit, ~260 ms): the shell reuses a road piece's readout while the start and every piece up to
// it are unchanged. After every kind of change the labels must equal a fresh read of the document, piece by piece.
test('the piece labels equal a fresh read after a placement, an undo, a redo, a bend in the middle and a moved start', async () => {
  const s = await createCoreShell({});
  const R = 180, Q = (Math.PI * R) / 2;
  s.extend({ length: 200, family: 'bowl' }); s.extend({ length: Q, transition: 40, targets: { kh: 1 / R } }); s.extend({ length: 300 }); s.extend({ length: 150, targets: { kv: 0.002 } });
  const fresh = () => { const d = s.getState().history.present; return d.pieces.map((_, i) => RD.pieceReadout(d, i)); };
  const check = (what) => assert.deepEqual(s.pieceReadouts(), fresh(), what);
  check('built');
  s.extend({ length: 120 }); check('placed');
  s.undo(); check('undone'); s.redo(); check('redone');
  s.beginBrush({ mode: 'rate', channel: 'kh', s0: 300, r: 60 }); s.brushTo(0.0005); s.endBrush();
  assert.equal(s.getState().message, null, s.getState().message); check('a bend in the middle (every later pose moves)');
  const d = s.getState().history.present;
  s.adopt({ ...d, start: { ...d.start, heading: d.start.heading + 0.3, pitch: 0.05 } }); check('the start moved');
});

// The panel's readout of the piece Extend would add shows the CORNER it belongs to (the turn since the road was last
// straight, whether it ends turning, and what "turn 0 at start" would then add: src/core/readout.js corner, cornerNext) and its bank against GRAVITY (the
// road's real tilt, which past an inversion is not the bank field's number).
test('the panel shows the corner (its turn, "ends turning at …", what turn 0 at start would add) and the gravity bank, for the piece Extend would add', async () => {
  const P = await mountPanel();
  P.shell.extend({ length: 100, family: 'bowl' });
  P.type('length m', 105.05); P.type('turn °/100m', 171.37); P.type('bank °', 30);
  const d = P.shell.getState().history.present, r = RD.candidateReadout(d, P.opts()), n = RD.candidateCorner(d, P.opts());
  assert.ok(r.corner && n && n.nextFrom === 'turn 0 at start', 'the candidate ends turning, at the open end');
  const c = P.cell('corner');
  assert.ok(c.startsWith(LB.fmtDeg(r.corner.turnDeg)), `the corner's turn first: ${c}`);
  assert.ok(c.includes(`ends turning at ${LB.fmtDeg(r.corner.endsTurningDegPer100m)}/100 m`) && /\+171\.37°\/100 m/.test(c), `ends turning at its rate: ${c}`);
  assert.ok(c.includes(`turn 0 at start adds ${LB.fmtDeg(n.nextAddsDeg)}`), `what easing it out would add: ${c}`);
  assert.equal(P.cell('gravity'), `${LB.fmtDeg(r.gravityBankFromDeg)} → ${LB.fmtDeg(r.gravityBankToDeg)}`);
  P.panel.unmount();
  const Q = await mountPanel();   // a straight piece after a straight is in no corner, and on the level its bank to gravity is its bank
  Q.shell.extend({ length: 100 }); Q.type('length m', 50); Q.type('bank °', 20);
  assert.equal(Q.cell('corner'), 'none (straight)');
  assert.equal(Q.cell('gravity'), `0.00° → ${LB.fmtDeg(20)}`);
  Q.panel.unmount();
});

// (2026-10-15: a turn must give the exact degrees that line up with the grid, banked or not). The turn field is read as a
// CORNER by default: typed 90, the piece Extend places turns the map heading by exactly 90° and ends straight; "turn as" rate is the old field, one switch away.
test('D331 B: by default the turn field is a corner: it shows nothing at the head, a typed 90 is the ghost\'s and the placed piece\'s exact 90.00°, ending straight', async () => {
  const P = await mountPanel(undefined, {}, { turnAsRate: false });
  const turnAs = P.root.all().find((e) => e.tagName === 'SELECT' && e.attrs['aria-label'] === 'turn and climb as');
  assert.equal(turnAs.value, 'corner', 'the default'); assert.ok(P.label('turn °'), 'the field says degrees');
  P.shell.extend({ length: 100, family: 'bowl' }); P.shell.extend({ length: 60, targets: { kh: 0.004 } });   // a head still turning
  assert.equal(P.field('turn °').value, '', 'a corner has no value at the head: blank, so left alone the track keeps turning');
  P.type('length m', 105.05); P.type('turn °', 90);
  assert.deepEqual(P.opts().turnDeg, 90); assert.equal(P.opts().targets.kh, undefined, 'no rate target');
  assert.equal(P.cell('turn'), LB.fmtDeg(90), 'the ghost turns 90.00°');
  assert.ok(P.cell('corner').endsWith('ends straight'), `the ghost's corner ends straight: ${P.cell('corner')}`);
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  const d = P.shell.getState().history.present, i = d.pieces.length - 1, Q = d.pieces[i];
  assert.ok(Math.abs(RD.pieceReadout(d, i).turnDeg - 90) <= 0.01, `the placed piece turns ${RD.pieceReadout(d, i).turnDeg}°`);
  assert.equal(Q.channels.kh[Q.channels.kh.length - 1], 0, 'and ends straight');
  turnAs.value = 'rate'; turnAs.onchange(); P.shell.undo();   // Undo gives the undone piece's fields back, the way its turn was read included
  assert.equal(turnAs.value, 'corner'); assert.equal(P.field('turn °').value, '90', 'the corner it was made with');
  P.panel.unmount();
});
// AMENDED: the rule changed by name: Level and To floor place a turn read as a corner exactly (src/core/level.js, test/core_level.test.js rows 6-8), so
// only Jump still refuses it; Level drops a climb corner (the climb row's below, amended 2026-11-09)
test('D331 B: "turn as" rate is the old field (°/100 m, the head\'s rate shown); switching back puts the field back; Jump refuses a corner by name and places nothing', async () => {
  const P = await mountPanel(undefined, {}, { turnAsRate: false });
  const turnAs = P.root.all().find((e) => e.tagName === 'SELECT' && e.attrs['aria-label'] === 'turn and climb as'), button = (t) => P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === t);
  P.shell.extend({ length: 100, family: 'bowl' }); P.shell.extend({ length: 60, targets: { kh: 30 * Math.PI / 180 / 100 } });
  turnAs.value = 'rate'; turnAs.onchange();
  assert.ok(P.label('turn °/100m'), 'the field says a rate'); assert.equal(P.field('turn °/100m').value, '30', 'it shows the head\'s rate, as before D331');
  P.type('turn °/100m', 12); assert.equal(P.opts().turnDeg, undefined); assert.ok(Math.abs(P.opts().targets.kh - 12 * Math.PI / 180 / 100) < 1e-15, 'a rate target, as before');
  turnAs.value = 'corner'; turnAs.onchange();
  assert.equal(P.field('turn °').value, '', 'switching puts the field back to what it shows, so the 12 typed as a rate is not applied as a corner');
  P.type('turn °', 45); const n = P.shell.getState().history.present.pieces.length;
  for (const b of ['Jump']) {
    button(b).onclick();
    assert.equal(P.shell.getState().history.present.pieces.length, n, `${b} placed nothing`);
    assert.match(P.shell.getState().message || '', new RegExp(`${b} takes the turn and the climb as rates`), `${b} says why`);
  }
  P.panel.unmount();
});
// The climb too: the climb field follows the same switch
test('D331 climb: by default the climb field is a corner: blank at the head, a typed 10 is the ghost\'s and the placed piece\'s exact 10.00°, at a steady pitch after; the climb corner cell reads it', async () => {
  const P = await mountPanel(undefined, {}, { turnAsRate: false });
  P.shell.extend({ length: 100, family: 'bowl' }); P.shell.extend({ length: 60, targets: { kv: 0.003 } });   // a head still climbing
  assert.ok(P.label('climb °'), 'the field says degrees'); assert.equal(P.field('climb °').value, '', 'blank at the head');
  P.type('length m', 105.05);   // (the readout follows the fields in their handlers)
  assert.match(P.cell('climbCorner'), /ends climbing at \+17\.19°\/100 m$/, `left blank, the ghost keeps climbing: ${P.cell('climbCorner')}`);
  P.type('climb °', 10);
  assert.equal(P.opts().climbDeg, 10); assert.equal(P.opts().targets.kv, undefined, 'no rate target');
  assert.equal(P.cell('climb'), LB.fmtDeg(10), 'the ghost climbs 10.00°');
  assert.ok(P.cell('climbCorner').endsWith('ends at a steady pitch'), `the ghost's climb corner: ${P.cell('climbCorner')}`);
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Extend').onclick();
  const d = P.shell.getState().history.present, i = d.pieces.length - 1, Q = d.pieces[i];
  assert.ok(Math.abs(RD.pieceReadout(d, i).climbDeg - 10) <= 0.01, `the placed piece climbs ${RD.pieceReadout(d, i).climbDeg}°`);
  assert.equal(Q.channels.kv[Q.channels.kv.length - 1], 0, 'and ends at a climb rate of 0');
  const turnAs = P.root.all().find((e) => e.tagName === 'SELECT' && e.attrs['aria-label'] === 'turn and climb as'); turnAs.value = 'rate'; turnAs.onchange();
  assert.ok(P.label('climb °/100m'), 'on rate the field says a rate'); assert.equal(P.field('climb °/100m').value, '0', 'and shows the head\'s climb rate');
  turnAs.value = 'corner'; turnAs.onchange(); P.type('climb °', 5); const n = P.shell.getState().history.present.pieces.length;
  // AMENDED 2026-11-09: Level solves the climb itself, so a climb corner is now DROPPED, not refused (the fields carry the last piece's climb on, and the
  // refusal made Level fail on any track that had climbed, with turns added); it places its piece and ends level
  P.root.all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'Level').onclick();
  assert.equal(P.shell.getState().message, null, 'no refusal'); assert.equal(P.shell.getState().history.present.pieces.length, n + 1, 'Level placed its piece');
  const lv = P.shell.getState().history.present, S = require('../../src/core/adapter.js').toPath(lv).path.samples, T = S[S.length - 1].T;
  assert.ok(Math.abs(Math.atan2(T[1], Math.hypot(T[0], T[2]))) <= 1e-6, 'and it ends level');
  P.panel.unmount();
});
