// objects.js: WHAT STANDS IN AN ENVIRONMENT. A button on the view, Objects; under it the list of what stands there, and in the view the thing itself, to take hold of. For one's own environments
// (environments.js), and for plain ground, where the first object begins one.
//
//   Add object     a .glb is picked and follows the mouse over the ground; a click sets it down. Esc lets it go
//   a click on it  takes it: a ring lies round its foot. Pull the thing to move it, the knob on the ring to turn it. A row in the list takes it as well, which is how one takes a thing as large as a
//                  whole land; a click never does (LAND), for that is the ground the others stand on
//   Copy           one more of it follows the mouse. Remove, or Delete, takes it away. Undo, or Ctrl Z, takes back the last change to what stands there, never one to the track
// While the list is open the left button and Ctrl Z are its own; the camera, the track's handles aside, is as ever.
//
// A THING STANDS ON ITS FOOT: the middle of its box, at the bottom, whatever place and height it was made at. Its row in environment.json keeps the place of the file's own zero, turned about it.
//
//   footOf(piece, box) -> [x, y, z]              where its foot is. pure, as are the next three. box: { lo, hi } of the file as it came
//   placed(piece, box, foot, turn) -> piece      the same piece with its foot there, turned so
//   reach(piece, box) -> metres                  from the foot to the box's corner
//   through(piece, box, ray) -> metres           how far along the ray { origin, dir } goes into the piece's box, half a metre let go all round; Infinity when it does not
//   mount(stage, win, shell, env) -> { open(), close(), get isOpen, unmount() }
//       env     { store, busy(), row(), begin(), leave(row), write(row, pieces, more) }, as environments.js hands it in
'use strict';
const M = require('../camera/math.js'), F = require('./environmentfile.js'), { tokensOf } = require('../lib/tokens.js');
const LAND = 200, RING_PX = 46, GRAB_PX = 16, UP = 1;   // m: a thing this wide is ground; the least the ring is drawn at; how near a press takes the knob; metres the ring stands off the thing

const footOf = (p, { lo, hi }) => { const x = (lo[0] + hi[0]) / 2 * p.size, z = (lo[2] + hi[2]) / 2 * p.size, c = Math.cos(p.turn), s = Math.sin(p.turn); return [p.at[0] + x * c + z * s, p.at[1] + lo[1] * p.size, p.at[2] - x * s + z * c]; };
const tidy = (v) => Math.round(v * 1000) / 1000 + 0;
const placed = (p, box, foot, turn = p.turn) => { const n = { ...p, at: [0, 0, 0], turn: tidy(Math.atan2(Math.sin(turn), Math.cos(turn))) }, o = footOf(n, box); return { ...n, at: foot.map((v, k) => tidy(v - o[k])) }; };
const reach = (p, { lo, hi }) => Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2 * p.size;
const through = (p, { lo, hi }, { origin: o, dir: d }) => { const c = Math.cos(p.turn), s = Math.sin(p.turn), x = o[0] - p.at[0], z = o[2] - p.at[2], O = [x * c - z * s, o[1] - p.at[1], x * s + z * c], D = [d[0] * c - d[2] * s, d[1], d[0] * s + d[2] * c]; let a = 0, b = Infinity;
  for (let k = 0; k < 3; k++) { const l = lo[k] * p.size - 0.5, h = hi[k] * p.size + 0.5; if (Math.abs(D[k]) < 1e-12) { if (O[k] < l || O[k] > h) return Infinity; continue; } const t = (l - O[k]) / D[k], u = (h - O[k]) / D[k]; a = Math.max(a, Math.min(t, u)); b = Math.min(b, Math.max(t, u)); } return a <= b ? a : Infinity; };
const wide = (p, { lo, hi }) => Math.max(hi[0] - lo[0], hi[2] - lo[2]) * p.size;

function mount(stage, win, shell, env) {
  const doc = stage.ownerDocument, T = tokensOf(win), el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
  const askOf = (name) => { let got = null; doc.dispatchEvent(new win.CustomEvent(name, { detail: { reply: (x) => { got = x; } } })); return got; };
  const host = el('div', 'objs'), knob = el('button', 'objs-open', 'Objects'), side = el('div', 'objs-list'), canvas = el('canvas'); side.hidden = true; host.hidden = true; host.append(knob, side); stage.append(host);
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5'; canvas.className = 'objs-ring'; canvas.setAttribute('aria-hidden', 'true');
  let isOpen = false, sel = -1, carry = null, drag = null, mouse = null, busy = false, word = '', past = [], future = [], writing = Promise.resolve(), touched = false, raf = 0, sized = '', rowWas = null, begun = null;

  const row = () => env.row(), pieces = () => { const r = row(); return r ? r.pieces : []; };
  const land = () => { const l = row() && askOf('t180:land-request'); return l && l.objects ? l : null; };
  const boxOf = (p) => { const l = land(); return l && l.objects.boxOf(p.sha); };
  /** Everything in the view: the pieces as they are kept, the one in the hand where the hand has it, and the new one that is carried. */
  const show = () => { const l = land(); if (!l) return; const list = pieces().slice(); if (drag) list[drag.i] = drag.now; if (carry && carry.now) list.push(carry.now); l.objects.arrange(list); };
  const view = () => { const v = askOf('t180:view'), W = stage.clientWidth, H = stage.clientHeight; if (!v || !v.pose || !(W > 0 && H > 0)) return null; const VP = M.viewProj(v.pose, W / H); return { pose: v.pose, W, H, scr: (p) => { const c = M.apply(VP, p); return c[3] > 0 ? { x: (c[0] / c[3] * 0.5 + 0.5) * W, y: (1 - (c[1] / c[3] * 0.5 + 0.5)) * H } : null; } }; };
  const rel = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onControl = (e) => !!(e.target && e.target.closest && e.target.closest('button, input, select, textarea, a, summary, [role="toolbar"], .objs'));

  /** A change that is kept: seen at once, then written; what cannot be written is put back and said. */
  function change(list, { back = true } = {}) {
    const r = row(), was = r.pieces; if (back) { past.push(was); future = []; } r.pieces = list; touched = true; show(); draw();
    writing = writing.then(() => env.write(r, list)).catch((e) => { r.pieces = was; if (back) past.pop(); word = `It could not be kept: ${e && e.message || e}`; if (row() === r) { sel = -1; show(); draw(); } });
  }
  const step = (from, to) => { if (!from.length || carry || drag) return; to.push(pieces()); sel = -1; change(from.pop(), { back: false }); };
  const undo = () => step(past, future), redo = () => step(future, past);

  const under = (v, x, y, skip) => { const l = land(), ray = askOf('t180-grab-ray'); if (!l || typeof ray !== 'function') return null; const h = l.ground.hit(ray(x, y), skip); return h && { ...h, ray: ray(x, y) }; };
  function follow(x, y) {
    const v = view(); if (!v) return;
    if (carry && carry.piece) { const h = under(v, x, y, pieces().length); carry.now = h ? placed(carry.piece, carry.box, h.pos) : null; show(); return; }
    if (!drag) return;
    if (Math.hypot(x - drag.x, y - drag.y) > 3) drag.moved = true; if (!drag.moved) return;
    if (drag.kind === 'move') { const h = under(v, x + drag.off[0], y + drag.off[1], drag.i); if (h) drag.now = placed(drag.was, drag.box, h.pos); }
    else { const ray = askOf('t180-grab-ray')(x, y), t = ray.dir[1] ? (drag.foot[1] - ray.origin[1]) / ray.dir[1] : -1; if (t > 0) { const a = Math.atan2(ray.origin[0] + ray.dir[0] * t - drag.foot[0], ray.origin[2] + ray.dir[2] * t - drag.foot[2]); drag.now = placed(drag.was, drag.box, drag.foot, a); } }
    show();
  }
  const knobAt = (p, box) => { const f = footOf(p, box), r = ringOf(f, reach(p, box) + UP); return [f[0] + Math.sin(p.turn) * r, f[1], f[2] + Math.cos(p.turn) * r]; };
  const ringOf = (foot, r) => { const v = view(); if (!v) return r; const d = Math.hypot(...foot.map((c, k) => c - v.pose.eye[k])); return Math.max(r, d * 2 * Math.tan(v.pose.fov / 2) / v.H * RING_PX); };

  /** Which thing a press means: the one it met; else the nearest whose box it went through before it met anything (a gate is mostly air, and seen from the road what lies behind it is far away); else within
   *  the ring of the one that is taken, or on the foot of another; -1 for the ground. */
  function thingAt(h, ray) {
    const small = (p) => { const b = boxOf(p); return b && wide(p, b) <= LAND; }, list = pieces(), off = (p) => { const f = footOf(p, boxOf(p)); return Math.hypot(h.pos[0] - f[0], h.pos[2] - f[2]); };
    if (h && h.piece >= 0 && small(list[h.piece])) return h.piece; let by = -1, first = h ? h.t : Infinity; if (ray) list.forEach((p, i) => { const t = small(p) ? through(p, boxOf(p), ray) : Infinity; if (t < first) { first = t; by = i; } }); if (by >= 0 || !h) return by; const s = list[sel]; if (s && boxOf(s) && off(s) <= ringOf(footOf(s, boxOf(s)), reach(s, boxOf(s)) + UP)) return sel;
    let best = -1, near = Infinity; list.forEach((p, i) => { if (!small(p)) return; const r = reach(p, boxOf(p)); if (off(p) <= r && r < near) { near = r; best = i; } }); return best;
  }
  function onDown(e) {
    if (!isOpen || e.button !== 0 || onControl(e) || !stage.contains(e.target)) return; e.stopImmediatePropagation(); if (busy) return;
    const [x, y] = rel(e), v = view(); if (!v || !land()) return;
    if (carry) { follow(x, y); if (carry.now) void setDown(); return; }
    if (sel >= 0) { const p = pieces()[sel], box = boxOf(p), k = box && v.scr(knobAt(p, box)); if (k && Math.hypot(k.x - x, k.y - y) <= GRAB_PX) { drag = { kind: 'turn', i: sel, was: p, now: p, box, foot: footOf(p, box), x, y }; return; } }
    const ray = askOf('t180-grab-ray'), i = thingAt(under(v, x, y), typeof ray === 'function' ? ray(x, y) : null), p = pieces()[i], box = p && boxOf(p); if (!p) { if (sel >= 0) { sel = -1; draw(); } return; }
    if (sel !== i) { sel = i; draw(); } const f = v.scr(footOf(p, box)); drag = { kind: 'move', i, was: p, now: p, box, x, y, off: f ? [f.x - x, f.y - y] : [0, 0] };
  }
  const onMouse = (e) => { if (isOpen && e.button === 0 && !onControl(e) && stage.contains(e.target)) e.stopImmediatePropagation(); };   // (the same press comes once more as a mouse's)
  const onMove = (e) => { if (isOpen) mouse = onControl(e) && !drag ? null : rel(e); };
  function onUp() { if (!drag) return; const d = drag; drag = null; if (!d.moved) return; const list = pieces().slice(); list[d.i] = d.now; change(list); }
  function onKey(e) {
    if (!isOpen || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return; const own = () => { e.preventDefault(); e.stopImmediatePropagation(); }, k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { own(); if (k === 'y' || e.shiftKey) redo(); else undo(); return; }
    if (e.key === 'Escape') { own(); if (drag) { drag = null; show(); } else if (carry) void letGo(); else if (sel >= 0) { sel = -1; draw(); } else close(); return; }
    if (e.key === 'Delete') { own(); if (sel >= 0 && !carry && !drag && mayGo()) takeAway(sel); }   // (never on to the track's own Delete)
  }
  const mayGo = () => pieces().length > 1 || (row() && row().plain !== null);   // (a brought in land that has lost its last piece would be nothing at all; that one is removed in the list of environments)
  const takeAway = (i) => { sel = -1; change(pieces().filter((_, k) => k !== i)); };

  /** The view of the environment, once it stands with its ground sorted. */
  const stands = async () => { for (let i = 0; i < 600; i++) { const l = land(); if (l) return l; await new Promise((r) => win.setTimeout(r, 50)); } throw new Error('The environment did not come up.'); };
  async function add() {
    if (busy || carry) return; busy = true; word = ''; sel = -1; draw();
    try {
      const got = await env.store.pick(); if (!got) return;
      say('Reading the file.'); const bytes = await env.store.read(null, null), sha = await F.shaOf(bytes), seen = F.inspect(bytes);
      if (!row()) begun = await env.begin(); const l = await stands(); await l.objects.learn(sha, seen.glb);
      if (!isOpen) { await env.store.drop(); await undoBegun(); return; }
      const name = String(got.name || 'Object').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[_\s]+/g, ' ').trim().slice(0, 60) || 'Object';
      carry = { piece: { ...F.pieceOf(sha), name }, box: l.objects.boxOf(sha), file: `${sha}.glb`, now: null };
    } catch (e) { word = String(e && e.message || e); env.store.drop().catch((x) => console.error(x)); await undoBegun(); } finally { busy = false; draw(); if (carry && mouse) follow(...mouse); }
  }
  const undoBegun = async () => { if (!begun) return; const r = begun; begun = null; if (!r.pieces.length) await env.leave(r).catch((e) => console.error(e)); };
  async function setDown() {
    const c = carry; carry = null; begun = null; busy = true;
    try { if (c.file) await env.store.add(row().world, c.file); busy = false; sel = pieces().length; change([...pieces(), c.now]); } catch (e) { busy = false; word = `It could not be kept: ${e && e.message || e}`; show(); draw(); }
  }
  async function letGo() { const c = carry; carry = null; show(); if (c && c.file) await env.store.drop().catch((e) => console.error(e)); await undoBegun(); draw(); }

  const say = (text) => { const p = side.querySelector('.objs-word'); if (p) { p.textContent = text; p.hidden = !text; } };
  function draw() {
    if (!isOpen) return; const list = pieces(), top = side.scrollTop, same = new Map(); side.replaceChildren();
    list.forEach((p, i) => { const name = p.name || 'Object', n = (same.get(name) || 0) + 1; same.set(name, n); const item = el('div', 'objs-item'), b = el('button', 'objs-row', n > 1 ? `${name} ${n}` : name); b.setAttribute('aria-pressed', String(i === sel)); b.onclick = () => { if (carry || busy) return; sel = sel === i ? -1 : i; draw(); }; item.append(b); side.append(item);
      if (i !== sel) return; const t = el('div', 'objs-tools'), copy = el('button', '', 'Copy'), gone = el('button', '', 'Remove'); copy.onclick = () => { sel = -1; carry = { piece: { ...p }, box: boxOf(p), file: null, now: null }; draw(); }; gone.onclick = () => takeAway(i); t.append(copy); if (mayGo()) t.append(gone); item.append(t); });
    const text = word || (carry ? 'Click the ground where it goes.' : ''), line = el('p', 'env-says objs-word', text); line.setAttribute('role', 'status'); line.hidden = !text; const more = el('button', 'objs-add', 'Add object'), back = el('button', '', 'Undo'), acts = el('div', 'objs-tools'); more.onclick = () => void add(); more.disabled = busy || !!carry; back.onclick = undo; back.disabled = !past.length || !!carry; acts.append(more, back); side.append(line, acts); side.scrollTop = top;
  }
  function open() { if (isOpen || env.busy()) return; isOpen = true; word = ''; sel = -1; past = []; future = []; touched = false; doc.documentElement.classList.add('setting-objects'); knob.setAttribute('aria-expanded', 'true'); side.hidden = false; draw(); stage.append(canvas); }
  /** The list goes. What was changed gets a new picture for its row, taken from the view that stands. */
  function close() {
    if (!isOpen) return; if (drag) drag = null; if (carry) void letGo(); isOpen = false; sel = -1; doc.documentElement.classList.remove('setting-objects'); knob.setAttribute('aria-expanded', 'false'); side.hidden = true; canvas.remove(); sized = ''; stage.style.cursor = '';
    const r = row(), l = land(); if (!touched || !r || !l) return; touched = false; show(); let shot = null; try { shot = l.objects.photo(); } catch (e) { console.error(e); }
    if (shot) writing = writing.then(() => env.write(r, r.pieces, shot)).catch((e) => console.error(e));
  }
  knob.onclick = () => (isOpen ? close() : open()); knob.setAttribute('aria-expanded', 'false');

  const frame = () => {
    raf = win.requestAnimationFrame(frame); const st = shell.getState(), r = row(), may = (!st.history.present.world || !!r) && !st.sculpt && !st.brush && !env.busy(); if (host.hidden === may) host.hidden = !may;
    if (isOpen && !may && !busy) { close(); return; } if (!isOpen) return; if (rowWas !== r) { rowWas = r; past = []; future = []; sel = -1; draw(); }
    if (mouse && (drag || carry)) { const m = mouse; mouse = null; follow(...m); }
    const v = view(), ctx = canvas.getContext('2d'); if (!v || !ctx) return; const dpr = win.devicePixelRatio || 1, key = `${v.W}x${v.H}@${dpr}`; if (key !== sized) { canvas.width = Math.round(v.W * dpr); canvas.height = Math.round(v.H * dpr); sized = key; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.W, v.H); const p = carry ? carry.now : drag ? drag.now : pieces()[sel], box = p && (carry ? carry.box : boxOf(p)); stage.style.cursor = drag ? 'grabbing' : carry ? 'crosshair' : ''; if (!p || !box) return;
    const f = footOf(p, box), R = ringOf(f, reach(p, box) + UP), pts = Array.from({ length: 65 }, (_, i) => v.scr([f[0] + Math.sin(i * Math.PI / 32) * R, f[1], f[2] + Math.cos(i * Math.PI / 32) * R])), ink = T.css('--ink', '#0b0d11'), hue = T.css('--accent', '#ff9a2e');
    for (const [c, w] of [[ink, 6], [hue, 3]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); let on = false; for (const q of pts) { if (!q) on = false; else if (on) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); on = true; } } ctx.stroke(); }
    const k = !carry && v.scr(knobAt(p, box)); if (k) { ctx.beginPath(); ctx.arc(k.x, k.y, 9, 0, 7); ctx.fillStyle = hue; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke(); ctx.fill(); }
  };
  win.addEventListener('pointerdown', onDown, true); win.addEventListener('mousedown', onMouse, true); win.addEventListener('pointermove', onMove, true); win.addEventListener('pointerup', onUp, true); win.addEventListener('keydown', onKey, true); raf = win.requestAnimationFrame(frame);
  return { open, close, get isOpen() { return isOpen; },
    unmount() { win.cancelAnimationFrame(raf); close(); host.remove(); win.removeEventListener('pointerdown', onDown, true); win.removeEventListener('mousedown', onMouse, true); win.removeEventListener('pointermove', onMove, true); win.removeEventListener('pointerup', onUp, true); win.removeEventListener('keydown', onKey, true); } };
}

module.exports = { footOf, placed, reach, through, mount };
