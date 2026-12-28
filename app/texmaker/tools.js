// tools.js: what each tool does between the pointer going down and coming up. No DOM: a tool is given places in the picture and works on the editor (src/layers).
// node --test app/test/texmaker-tools.test.js
//
//   const tools = createTools(app)     app: { ed(), state, say(text), pick(id): choose a layer, zoom(): screen pixels a pixel }
//   tools.down([x, y], keys)  tools.move([x, y], keys)  tools.up([x, y], keys)  tools.cancel()     keys: { shift, alt, ctrl, pressure }
//   tools.draft                        what to draw while the hand is down: null, { kind: 'box', … } or { kind: 'line', points }
//
// Places go on past the picture's edge; the engine folds a stroke or a shape back in at the other side, so an edge is painted across as if it were not there.
'use strict';

const L = require('../../src/layers/index.js');

const TOOLS = [
  { id: 'move', key: 'v', name: 'Move', sign: 'move' }, { id: 'select', key: 'm', name: 'Select', sign: 'select' }, { id: 'lasso', key: 'l', name: 'Lasso', sign: 'lasso' }, { id: 'wand', key: 'w', name: 'Wand', sign: 'wand' },
  { id: 'brush', key: 'b', name: 'Brush', sign: 'brush' }, { id: 'erase', key: 'e', name: 'Eraser', sign: 'erase' }, { id: 'fill', key: 'g', name: 'Fill', sign: 'fill' }, { id: 'shape', key: 'u', name: 'Shape', sign: 'shape' },
  { id: 'pick', key: 'i', name: 'Colour', sign: 'pick' }, { id: 'hand', key: 'h', name: 'Hand', sign: 'hand' }, { id: 'zoom', key: 'z', name: 'Zoom', sign: 'zoom' },
];
const wrapAt = (v, n) => ((v % n) + n) % n;
/** How much a colour shows on a mask: black hides, white shows. */
const grey = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return Math.round(0.3 * r + 0.59 * g + 0.11 * b); };
const modeOf = (k) => (k.shift && k.alt ? 'both' : k.shift ? 'add' : k.alt ? 'cut' : 'new');

function createTools(app) {
  const st = app.state; let act = null, last = null;
  const layer = () => { try { return st.layer ? L.layerOf(app.ed().doc, st.layer) : null; } catch (e) { if (e.code !== 'NO_LAYER') throw e; return null; } };
  const hidden = (l) => { if (l.visible) return false; app.say(`"${l.name}" is hidden. Show it to work on it.`); return true; };
  /** Where the brush paints: the chosen painted layer or mask, else a new painted layer above the chosen one. */
  function ground() {
    const l = layer(); if (l && st.on === 'mask' && l.mask) return hidden(l) ? null : { id: l.id, on: 'mask' };
    if (l && l.type === 'pixels') return hidden(l) ? null : { id: l.id, on: 'pixels' };
    const id = `L${app.ed().doc.next}`; app.ed().add({ type: 'pixels', name: 'Paint' }, l ? { above: l.id } : {}); app.pick(id); app.say(l ? `A new layer above "${l.name}" takes the paint.` : 'A new layer takes the paint.'); return { id, on: 'pixels' };
  }
  function colourAt([x, y]) {
    const d = app.ed().doc, X = Math.floor(wrapAt(x, d.width)), Y = Math.floor(wrapAt(y, d.height)), b = L.pixelsOf(d, { x0: X, y0: Y, x1: X + 1, y1: Y + 1 });
    return b[3] ? `#${[b[0], b[1], b[2]].map((v) => v.toString(16).padStart(2, '0')).join('')}` : null;
  }
  const take = (p) => { const c = colourAt(p); if (c) app.colour(c); };

  function stroke(p, k, erase) {
    const g = ground(); if (!g) return null; const b = erase ? st.eraser : st.brush;
    const o = { on: g.on, size: b.size, hardness: b.hardness, opacity: b.opacity, flow: b.flow, pressure: k.pen === true };
    if (g.on === 'mask') o.value = erase ? 0 : grey(st.fg); else if (erase) o.erase = true; else o.colour = `${st.fg}ff`;
    const s = app.ed().stroke(g.id, o); if (k.shift && last) s.to(last[0], last[1], 1); s.to(p[0], p[1], k.pressure);
    return { move(q, kk) { s.to(q[0], q[1], kk.pressure); last = q; }, up() { last = act && act.at ? act.at : p; s.end(); }, cancel: () => s.cancel() };
  }

  /** The corner a place is at: { scale: i } on it, { turn } a little outside it, else null. */
  function grip(l, p) {
    const c = L.cornersOf(l), z = app.zoom(), mid = [l.place.x, l.place.y]; let near = null;
    c.forEach((q, i) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) * z; if (d <= 9 && (!near || d < near.d)) near = { d, scale: i }; }); if (near) return near;
    for (const q of c) { const far = Math.hypot(q[0] - mid[0], q[1] - mid[1]), out = Math.hypot(p[0] - mid[0], p[1] - mid[1]); if (Math.hypot(q[0] - p[0], q[1] - p[1]) * z <= 28 && out > far) return { turn: true }; }
    return null;
  }
  /** A repeating picture shows a thing many times: take hold of the copy under the hand. */
  function nearest(p, l) { const d = app.ed().doc; return [p[0] - Math.round((p[0] - l.place.x) / d.width) * d.width, p[1] - Math.round((p[1] - l.place.y) / d.height) * d.height]; }
  function moving(p0, k) {
    const ed = app.ed(), d = ed.doc; if (k.ctrl) { const id = L.pick(d, wrapAt(p0[0], d.width), wrapAt(p0[1], d.height)); if (id) app.pick(id); }
    const l = layer(); if (!l || hidden(l)) return null; const key = {}, was = ed.doc;
    if (l.type === 'pixels') return { move(q) { const dx = Math.round(q[0] - p0[0]), dy = Math.round(q[1] - p0[1]); ed.joined(key, () => L.shift(was, l.id, dx, dy), 'Move'); }, up: () => ed.joined(), cancel() { ed.joined(key, () => was); ed.joined(); } };
    if (!l.place) { app.say(l.type === 'group' ? 'Choose a layer inside the group to move it.' : `"${l.name}" covers the whole texture, so there is nothing to move.`); return null; }
    const off = [nearest(p0, l)[0] - p0[0], nearest(p0, l)[1] - p0[1]], here = (q) => [q[0] + off[0], q[1] + off[1]], a = here(p0), g = grip(l, a), P = l.place, put = (place) => ed.joined(key, () => L.change(was, l.id, { place }), 'Move');
    const from = Math.atan2(a[1] - P.y, a[0] - P.x), far = Math.hypot(a[0] - P.x, a[1] - P.y) || 1;
    return {
      move(q0, kk) {
        const q = here(q0);
        if (g && g.turn) { let deg = P.angle + ((Math.atan2(q[1] - P.y, q[0] - P.x) - from) * 180) / Math.PI; if (kk.shift) deg = Math.round(deg / 15) * 15; put({ angle: deg }); return; }
        if (g) {
          if (!kk.shift) { const f = Math.max(0.001, Math.hypot(q[0] - P.x, q[1] - P.y) / far); put({ scaleX: P.scaleX * f, scaleY: P.scaleY * f }); return; }   // held: each side by itself
          const t = (-P.angle * Math.PI) / 180, own = (r) => [(r[0] - P.x) * Math.cos(t) - (r[1] - P.y) * Math.sin(t), (r[0] - P.x) * Math.sin(t) + (r[1] - P.y) * Math.cos(t)], u = own(a), w = own(q), f = (m, n) => (Math.abs(n) < 1e-6 ? 1 : Math.max(0.001, Math.abs(m / n))); put({ scaleX: P.scaleX * f(w[0], u[0]), scaleY: P.scaleY * f(w[1], u[1]) }); return;
        }
        let dx = q0[0] - p0[0], dy = q0[1] - p0[1]; if (kk.shift) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } put({ x: wrapAt(P.x + dx, was.width), y: wrapAt(P.y + dy, was.height) });
      }, up: () => ed.joined(), cancel() { ed.joined(key, () => was); ed.joined(); },
    };
  }

  const box = (a, b, square) => { let w = b[0] - a[0], h = b[1] - a[1]; if (square) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; } return { x: a[0] + w / 2, y: a[1] + h / 2, w: Math.abs(w), h: Math.abs(h) }; };
  const moved = (b) => Math.max(b.w, b.h) * app.zoom() > 3;
  function dragBox(p0, k0, done, kind) {
    let b = null; const mode = modeOf(k0);
    return { move(q, k) { b = box(p0, q, k.shift && !k0.shift); tools.draft = { kind: 'box', shape: kind, ...b }; }, up() { tools.draft = null; done(b && moved(b) ? b : null, mode); }, cancel() { tools.draft = null; } };
  }
  const BEGIN = {
    move: moving,
    brush: (p, k) => (k.alt ? (take(p), { move: take, up() {}, cancel() {} }) : stroke(p, k, false)),
    erase: (p, k) => stroke(p, k, true),
    pick: (p) => { take(p); return { move: take, up() {}, cancel() {} }; },
    select: (p, k) => dragBox(p, k, (b, mode) => { if (!b) { if (mode === 'new') app.ed().selectNone(); return; } app.ed().selectShape({ shape: st.frame, w: b.w, h: b.h, place: { x: b.x, y: b.y } }, mode); }, st.frame),
    shape: (p, k) => dragBox(p, {}, (b) => {
      if (!b) { app.say('Drag to draw the shape.'); return; } const l = layer(), id = `L${app.ed().doc.next}`, star = st.shape === 'star' || st.shape === 'polygon';
      app.ed().add({ type: 'shape', name: { rect: 'Rectangle', ellipse: 'Ellipse', polygon: 'Polygon', star: 'Star' }[st.shape], shape: st.shape, w: b.w, h: b.h, colour: `${st.fg}ff`, place: { x: wrapAt(b.x, app.ed().doc.width), y: wrapAt(b.y, app.ed().doc.height), angle: star ? 180 : 0 } }, l ? { above: l.id } : {}); app.pick(id);
    }, st.shape),
    lasso(p, k) {
      const points = [p], mode = modeOf(k); tools.draft = { kind: 'line', points };
      return { move(q) { const a = points[points.length - 1]; if (Math.hypot(q[0] - a[0], q[1] - a[1]) * app.zoom() >= 2 && points.length < 4000) points.push(q); }, up() { tools.draft = null; if (points.length < 3) { if (mode === 'new') app.ed().selectNone(); return; } app.ed().selectShape({ shape: 'free', points: points.flat(), place: { x: 0, y: 0 } }, mode); }, cancel() { tools.draft = null; } };
    },
    wand(p, k) { const d = app.ed().doc; app.ed().selectColour(wrapAt(p[0], d.width), wrapAt(p[1], d.height), { tolerance: st.wand.tolerance, everywhere: !st.wand.joined, mode: modeOf(k) }); return null; },
    fill(p) {
      const g = ground(); if (!g) return null; const d0 = app.ed().doc, x = wrapAt(p[0], d0.width), y = wrapAt(p[1], d0.height), how = g.on === 'mask' ? { on: 'mask', value: grey(st.fg) } : { colour: `${st.fg}ff` };
      // with a selection the whole of it is filled, as everywhere else; without one, the patch of like colour that was pressed
      app.ed().edit('Fill', (d) => (d.selection ? L.fill(d, g.id, how) : L.createDoc({ ...L.fill(L.selectColour(d, x, y, { tolerance: st.wand.tolerance }), g.id, how), selection: null }))); return null;
    },
  };
  const tools = {
    draft: null,
    down(p, k = {}) { tools.cancel(); const f = BEGIN[st.tool]; if (!f) return; const a = f(p, { pressure: 1, ...k }); act = a ? { ...a, at: p } : null; },
    move(p, k = {}) { if (act) { act.at = p; act.move(p, { pressure: 1, ...k }); } },
    up() { const a = act; if (!a) return; a.up(); act = null; },
    cancel() { const a = act; act = null; tools.draft = null; if (a) a.cancel(); },
    get busy() { return !!act; }, get last() { return last; }, forget() { last = null; }, grip: (p) => { const l = layer(); return l && l.place ? grip(l, nearest(p, l)) : null; }, layer, ground,
  };
  return tools;
}

module.exports = { createTools, TOOLS, grey };
