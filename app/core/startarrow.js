// startarrow.js: WHERE THE ROAD BEGINS, set by hand on the land. A canvas over the preview, redrawn every animation frame like the labels (the camera eases, so the arrow moves with it).
// It wakes only for a track drawn in a world (the document's `world`) once that world stands; on every other track it asks for nothing and draws nothing.
//
//   no road yet        a ring and an arrow follow the mouse over the ground. A press puts the start there, facing away from the camera; pulling before letting go turns it. One line says so
//   the start is set   pull the arrow's point to turn it, the ring to move it; with no road yet, a press elsewhere puts it there instead
//   with a road        the same ring and point move and turn the whole road, drawn as a line until the release. A press on the ground then does nothing
//   Esc                drops the drag: nothing changes
// The document is set at the RELEASE (shell.setStart, one undo step), never during the drag: the build view follows the start, so the ground would swim under the pointer, and a long
// road would be built again at every move. For the same reason the pointer's ray is the one of the press.
//
//   begun(doc)                          -> has this track a start of its own, or a road?   pure, as are the next six
//   waiting(doc)                        -> is it in a world and still to be begun?
//   lineFor(doc, drag)                  -> the words for the page, a row or two, or ''
//   arrowAt(start, eye)                 -> { foot, tip, left, right } in world metres, its size growing with the distance
//   aim(foot, ray, was)                 -> the heading from the foot to where the ray meets the foot's own level (`was` when it meets it on the spot)
//   grabbed(arrow, scr, x, y)           -> 'tip' | 'foot' | null: what a press at (x, y) takes hold of
//   moved(points, from, to)             -> the points carried from one start to another
//   mount(stage, win, shell, host)      -> { drawn(), line(), unmount() }
//       host: pose(), ray() (the preview's 't180-grab-ray'), land() (the world's heights or null), path() (the placed track's samples or null), yieldTo(x, y),
//             hold() (the camera stays where it is: free, from the pose it has), openGround() -> Promise of worldground.js
'use strict';
const M = require('../camera/math.js');
const { tokensOf } = require('../lib/tokens.js');   // the skin's colours (app/lib/tokens.js)

const GRAB_PX = 16, PULL_PX = 6, LINE_POINTS = 400;
const SAY = Object.freeze({ place: 'Click the ground where your road begins, and pull to turn it.\nRight-drag to look, hold W to fly there, Shift to go faster.', turn: 'Pull the arrow to turn it. Then Extend draws your road from here.' });
const flatDir = (h) => [Math.sin(h), 0, Math.cos(h)], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

function begun(d) { return d.pieces.length > 0 || d.start.heading !== 0 || d.start.pitch !== 0 || d.start.pos.some((v) => v !== 0); }
/** On a world's land with no start yet: the click is still to come. */
function waiting(d) { return !!d.world && !begun(d); }
function lineFor(d, drag = null) { return d.pieces.length ? '' : begun(d) || drag ? SAY.turn : SAY.place; }
function arrowAt(s, eye) {
  const size = Math.max(10, Math.min(600, 0.16 * Math.hypot(s.pos[0] - eye[0], s.pos[1] - eye[1], s.pos[2] - eye[2]))), T = flatDir(s.heading), L = [T[2], 0, -T[0]], tip = add(s.pos, T, size), neck = add(s.pos, T, size * 0.74);
  return { foot: s.pos.slice(), tip, left: add(neck, L, size * 0.15), right: add(neck, L, -size * 0.15), size };
}
function aim(foot, ray, was) {
  const t = ray.dir[1] ? (foot[1] - ray.origin[1]) / ray.dir[1] : -1;   // over the horizon the ray never meets that level: its own direction then
  const v = t > 0 ? add(ray.origin, ray.dir, t).map((c, k) => c - foot[k]) : ray.dir;
  return Math.hypot(v[0], v[2]) > 0.5 || t <= 0 ? Math.atan2(v[0], v[2]) : was;
}
function grabbed(arrow, scr, x, y) {
  const near = (p) => { const q = scr(p); return !!q && Math.hypot(q.x - x, q.y - y) <= GRAB_PX; };
  return near(arrow.tip) ? 'tip' : near(arrow.foot) ? 'foot' : null;
}
function moved(points, from, to) {
  const a = to.heading - from.heading, c = Math.cos(a), s = Math.sin(a);
  return points.map((p) => { const x = p[0] - from.pos[0], z = p[2] - from.pos[2]; return [to.pos[0] + x * c + z * s, p[1] - from.pos[1] + to.pos[1], to.pos[2] - x * s + z * c]; });
}

function mount(stage, win, shell, host) {
  const T = tokensOf(win), doc = stage.ownerDocument;
  let canvas = null, say = null, raf = 0, sized = '', drag = null, mouse = null, hover = null, cursor = '', shown = null;
  let ground = null, groundFor = null;   // worldground.js's sums, for the land they were made on
  const present = () => shell.getState().history.present;
  const groundNow = () => {
    const land = host.land(); if (!land) return null;
    if (land.ground) return land.ground;   // an environment somebody brought in answers for its own shapes (app/preview/ownground.js)
    if (groundFor !== land) { groundFor = land; ground = null; host.openGround().then((g) => { if (groundFor === land) ground = g.groundOf(land); }).catch((e) => console.error(`the ground under a click could not be read: ${e && e.message || e}`)); }
    return ground;
  };
  /** The ground when a start can be set now, else null: a track in a world that stands, not in Sculpt. */
  const awake = () => { const st = shell.getState(); return st.history.present.world && !st.sculpt && !st.brush && !(doc.documentElement && doc.documentElement.classList.contains('setting-objects')) ? groundNow() : null; };
  const view = () => {
    const pose = host.pose(), W = stage.clientWidth, H = stage.clientHeight; if (!pose || !(W > 0 && H > 0)) return null;
    const VP = M.viewProj(pose, W / H);
    return { pose, W, H, scr: (p) => { const c = M.apply(VP, p); return c[3] > 0 ? { x: (c[0] / c[3] * 0.5 + 0.5) * W, y: (1 - (c[1] / c[3] * 0.5 + 0.5)) * H } : null; } };
  };
  const rel = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onControl = (e) => !!(e.target && typeof e.target.closest === 'function' && e.target.closest('button, input, select, textarea, a, summary, [role="toolbar"]'));
  const setCursor = (c) => { if (c !== cursor) { cursor = c; stage.style.cursor = c; } };
  /** The start a press or a hover at this ray would give: on the ground, facing away from the camera; null in the sky. */
  const startFrom = (g, ray) => { const h = ray && g.hit(ray); if (!h) return null; const heading = Math.atan2(ray.dir[0], ray.dir[2]); return { pos: [h.pos[0], g.stand(...h.pos, heading), h.pos[2]], heading, at: h.pos }; };

  const pull = (x, y) => {
    const g = drag.ground, ray = drag.ray(x, y); if (!ray) return;
    if (!drag.open) { if (Math.hypot(x - drag.x, y - drag.y) <= PULL_PX) return; drag.open = true; }
    if (drag.kind === 'move') {
      const h = g.hit(ray); if (h) drag.to = { pos: [h.pos[0], g.stand(...h.pos, drag.to.heading), h.pos[2]], heading: drag.to.heading, at: h.pos };   // over the sky it stays where it last was
    } else {
      const heading = aim(drag.to.pos, ray, drag.to.heading), at = drag.to.at;
      drag.to = { pos: [at[0], drag.lay ? g.stand(...at, heading) : drag.to.pos[1], at[2]], heading, at };
    }
  };
  const onDown = (e) => {
    if (e.button !== 0 || drag || onControl(e)) return; const g = awake(); if (!g) return;
    const [x, y] = rel(e), v = view(); if (!v || (host.yieldTo && host.yieldTo(x, y))) return;
    const d = present(), ray = host.ray(); if (typeof ray !== 'function') return;
    const grip = begun(d) ? grabbed(arrowAt(d.start, v.pose.eye), v.scr, x, y) : null, from = { pos: d.start.pos.slice(), heading: d.start.heading };
    // turning keeps the height: the start may have been set by an earlier hand or lie off this ground
    if (grip) drag = { kind: grip === 'tip' ? 'turn' : 'move', to: { ...from, at: from.pos }, open: false, lay: false };
    else if (!d.pieces.length) { const to = startFrom(g, ray(x, y)); if (!to) return; drag = { kind: 'place', to, open: false, lay: true, sure: true }; }
    else return;
    Object.assign(drag, { x, y, ray, ground: g, from, doc: d, line: grip && d.pieces.length ? thin(host.path()) : null });
    hover = null; host.hold();   // a view that follows the road would go off with the start, and leave the arrow behind it
    e.preventDefault(); e.stopImmediatePropagation();
    if (stage.setPointerCapture && e.pointerId !== undefined) { try { stage.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is gone */ } }
  };
  const thin = (S) => { if (!S || !S.length) return null; const k = Math.max(1, Math.ceil(S.length / LINE_POINTS)); return S.filter((m, i) => i % k === 0 || i === S.length - 1).map((m) => m.pos); };
  const onMove = (e) => { mouse = onControl(e) ? null : rel(e); if (drag) drag.now = mouse || drag.now; };
  const onLeave = () => { mouse = null; };
  const onUp = (e) => {
    if (!drag) return; const d = drag; if (e && e.clientX !== undefined) pull(...rel(e));
    drag = null; if (!d.open && !d.sure) return;   // a press on the arrow that pulled nothing
    if (present() === d.doc) shell.setStart({ pos: d.to.pos, heading: d.to.heading });   // the track changed under the drag (a key's undo): the drag is dropped
  };
  const drop = () => { drag = null; };
  const onKey = (e) => { if (drag && e.key === 'Escape') { e.preventDefault(); drop(); } };
  stage.addEventListener('pointerdown', onDown, true); stage.addEventListener('pointermove', onMove); stage.addEventListener('pointerup', onUp); stage.addEventListener('pointercancel', drop); stage.addEventListener('pointerleave', onLeave);
  if (doc.addEventListener) doc.addEventListener('keydown', onKey);

  const build = () => {
    canvas = doc.createElement('canvas'); canvas.setAttribute('aria-label', 'where the road begins'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
    say = doc.createElement('p'); say.className = 'start-line'; say.setAttribute('role', 'status');
    say.style.cssText = 'position:absolute;left:50%;top:calc(var(--values-bottom, 66px) + 36px);transform:translateX(-50%);z-index:5;margin:0;padding:6px 12px;pointer-events:none;font-size:14px;white-space:pre;text-align:center;border-radius:var(--r2);color:var(--on-ink-strong, #ffffff);background:color-mix(in srgb, var(--veil, #0b0d11) 86%, transparent)';
  };
  const away = () => { shown = null; hover = null; if (canvas && canvas.isConnected) { canvas.remove(); say.remove(); sized = ''; } if (cursor) setCursor(''); };
  const frame = () => {
    raf = win.requestAnimationFrame(frame);
    const g = awake(), v = g && view(); if (!g || !v) { if (drag) drop(); if (canvas || cursor) away(); return; }
    if (!canvas) build(); if (!canvas.isConnected) stage.append(canvas, say);
    const d = present(); if (drag && drag.doc !== d) drop();
    if (drag && drag.now) { pull(...drag.now); drag.now = null; }
    const has = begun(d), free = !drag && mouse && !(host.yieldTo && host.yieldTo(...mouse)), grip = free && has ? grabbed(arrowAt(d.start, v.pose.eye), v.scr, ...mouse) : null;
    hover = free && !has ? (() => { const r = host.ray(); return typeof r === 'function' ? startFrom(g, r(...mouse)) : null; })() : null;
    if (drag) setCursor('grabbing'); else if (grip) setCursor('grab'); else if (free && !d.pieces.length) setCursor('crosshair'); else setCursor('');
    const text = lineFor(d, drag); if (say.textContent !== text) say.textContent = text; say.style.display = text ? '' : 'none';
    const start = drag ? drag.to : has ? d.start : hover;
    draw(v, start, { faint: !drag && !has, grip: drag ? (drag.kind === 'move' ? 'foot' : 'tip') : grip, road: drag && drag.line && drag.open ? moved(drag.line, drag.from, drag.to) : null });
  };
  const draw = (v, start, { faint, grip, road }) => {
    const ctx = canvas.getContext('2d'), dpr = win.devicePixelRatio || 1, key = `${v.W}x${v.H}@${dpr}`; if (!ctx) return;
    if (key !== sized) { canvas.width = Math.max(1, Math.round(v.W * dpr)); canvas.height = Math.max(1, Math.round(v.H * dpr)); sized = key; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, v.W, v.H); shown = null; if (!start) return;
    const a = arrowAt(start, v.pose.eye), ink = T.css('--ink', '#0b0d11'), hue = T.css('--accent', '#ff9a2e'), P = Object.fromEntries(['foot', 'tip', 'left', 'right'].map((k) => [k, v.scr(a[k])]));
    ctx.lineJoin = ctx.lineCap = 'round'; ctx.globalAlpha = faint ? 0.7 : 1;
    // twice over: the dark under it, then its colour, so it reads on pale sand and dark rock alike
    const stroke = (path, w) => { for (const [c, k] of [[ink, w + 3], [hue, w]]) { ctx.strokeStyle = c; ctx.lineWidth = k; ctx.beginPath(); path(); ctx.stroke(); } };
    const run = (pts) => { let on = false; for (const p of pts) { if (!p) on = false; else if (on) ctx.lineTo(p.x, p.y); else { ctx.moveTo(p.x, p.y); on = true; } } };
    if (road) stroke(() => run(road.map(v.scr)), 3);
    if (!P.foot) return;
    const ring = Array.from({ length: 33 }, (_, i) => v.scr(add(a.foot, flatDir(i * Math.PI / 16), a.size * 0.16)));   // flat on the ground
    stroke(() => run(ring), grip === 'foot' ? 5 : 3);
    if (P.tip) stroke(() => run([P.foot, P.tip]), grip === 'tip' ? 6 : 4);
    if (P.tip && P.left && P.right) { ctx.beginPath(); run([P.left, P.tip, P.right]); ctx.closePath(); ctx.fillStyle = hue; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.stroke(); ctx.fill(); }
    ctx.globalAlpha = 1; shown = { ...P, start: { pos: start.pos.slice(), heading: start.heading }, faint };
  };
  raf = win.requestAnimationFrame(frame);
  return {
    drawn: () => shown, line: () => (say && say.isConnected ? say.textContent : ''),
    unmount() {
      win.cancelAnimationFrame(raf); drag = null; away();
      stage.removeEventListener('pointerdown', onDown, true); stage.removeEventListener('pointermove', onMove); stage.removeEventListener('pointerup', onUp); stage.removeEventListener('pointercancel', drop); stage.removeEventListener('pointerleave', onLeave);
      if (doc.removeEventListener) doc.removeEventListener('keydown', onKey);
    },
  };
}

module.exports = { begun, waiting, lineFor, arrowAt, aim, grabbed, moved, mount };
