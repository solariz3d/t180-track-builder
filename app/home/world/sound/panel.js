// app/home/world/sound/panel.js: START, REV AND THE REV COUNTER of the car on show, in Drive's Car block (home/drive/layer.js gives it the place, world.js the car).
//
//   makePanel(el, engine) -> { wake(), dispose() }
//     engine    { car() -> its id or null, state() -> 'still' | 'reading' | 'running' | 'silent', heard() -> { rpm, state, top, kind } or null, dial() -> Promise<{ top, kind } or null>,
//                 start(), press(down), off(), shown() }: the chosen car's, all through the one hand (hand.js)
//     wake      something may have changed: look again. It looks each drawn frame while an engine turns, and not at all when none does
//   faceOf(top, kind) -> { end, step, red, limit, unit, word }   the dial of a car with this limit, in revs; a jet's is marked in hundredths of its full speed. red: null where there is no fire to cut.
//             unit: revs to one on its marks; word: what stands under them; angleOf(rpm, face) -> degrees, 0 straight up
//
// The needle has no weight of its own: it stands where the engine is at the moment that is heard (engine.js heard()). The dial and the engine take their limit from the same line of the car's own file.
const SWEEP = 120, NS = 'http://www.w3.org/2000/svg', MID = 42, RIM = 39;   // degrees either side of straight up; the dial's middle and its rim, px
const WORDS = { still: 'Start vehicle', reading: 'Fetching its sound…', running: 'Rev', silent: 'No sound to read' };

export function faceOf(top, kind = null) {
  if (!(top > 0)) throw new Error(`rev counter: needs a limit over 0 (${top})`);
  if (kind === 'jet') return { limit: top, step: top / 5, end: top * 1.1, red: null, unit: top / 100, word: '%' };
  let step = 1000; while (top / step > 7) step *= 2;
  return { limit: top, step, end: (Math.floor(top / step) + 1) * step, red: kind === 'electric' ? null : top * 0.94, unit: 1000, word: '×1000' };   // there is always some dial past the limit, as on a real one
}
export const angleOf = (rpm, { end }) => -SWEEP + 2 * SWEEP * Math.min(1, Math.max(0, rpm / end));

export function makePanel(el, engine) {
  const doc = el.ownerDocument, svg = (tag, at = {}, text = null) => { const n = doc.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) n.setAttribute(k, v); if (text !== null) n.textContent = text; return n; };
  const on = (deg, r) => { const a = deg * Math.PI / 180; return [MID + r * Math.sin(a), MID - r * Math.cos(a)].map((v) => v.toFixed(2)); };
  const dial = svg('svg', { class: 'dm-dial', width: 2 * MID, height: 2 * MID, viewBox: `0 0 ${2 * MID} ${2 * MID}`, 'aria-hidden': 'true' }), marks = svg('g'), needle = svg('path', { class: 'needle', d: `M${MID - 1.2} ${MID + 9}L${MID + 1.2} ${MID + 9}L${MID + 0.6} ${MID - 31}L${MID - 0.6} ${MID - 31}Z` });
  dial.append(svg('circle', { class: 'rim', cx: MID, cy: MID, r: RIM + 1.5 }), marks, needle, svg('circle', { class: 'hub', cx: MID, cy: MID, r: 4 }));
  const button = (word) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = word; return b; }, main = button(WORDS.still), stop = button('Switch off'), side = doc.createElement('div'); side.className = 'dm-engine-hand'; side.append(main, stop); stop.hidden = true;
  el.replaceChildren(dial, side);

  // ---- the dial, drawn once for each car ----
  let face = null, kind = null, car = null, state = null, stands = null, raf = null, over = false, held = false;
  const point = (deg) => { if (stands !== null && Math.abs(deg - stands) < 0.05) return; stands = deg; needle.style.transform = `rotate(${deg.toFixed(2)}deg)`; };
  const draw = (top, of) => {
    if (face && face.limit === top && kind === of) return; kind = of; face = top > 0 ? faceOf(top, of) : null; marks.replaceChildren(); if (!face) return;
    if (face.red !== null) { const [x0, y0] = on(angleOf(face.red, face), RIM - 2), [x1, y1] = on(SWEEP, RIM - 2); marks.append(svg('path', { class: 'red', d: `M${x0} ${y0}A${RIM - 2} ${RIM - 2} 0 0 1 ${x1} ${y1}` })); }
    for (let k = 0; k * face.step / 4 <= face.end; k++) { const rpm = k * face.step / 4, a = angleOf(rpm, face), whole = k % 4 === 0, [ax, ay] = on(a, RIM), [bx, by] = on(a, RIM - (whole ? 6 : 3)); marks.append(svg('path', { class: whole ? 'tick whole' : 'tick', d: `M${ax} ${ay}L${bx} ${by}` }));
      if (whole) { const [tx, ty] = on(a, RIM - 13); marks.append(svg('text', { x: tx, y: ty }, String(Math.round(rpm / face.unit)))); } }
    marks.append(svg('text', { class: 'word', x: MID, y: 2 * MID - 9 }, face.word)); };

  const look = () => {
    raf = null; if (over) return; const id = engine.car(); el.hidden = id === null; if (id === null) { car = null; return; }
    if (id !== car) { car = id; draw(null, null); engine.dial().then((d) => { if (!over && car === id && d && !face) draw(d.top, d.kind); }, (e) => console.warn(`the rev counter of ${id} stays empty: ${(e && e.message) || e}`)); }
    const s = engine.state(), h = engine.heard(); if (h) draw(h.top, h.kind); point(h && face ? angleOf(h.rpm, face) : -SWEEP);
    if (s !== state) { state = s; if (s !== 'running') held = false; main.textContent = WORDS[s]; main.disabled = s === 'silent'; main.title = s === 'running' ? 'hold it: longer is more (R)' : s === 'still' ? 'start the car on show (F)' : ''; stop.hidden = s !== 'running'; }
    if (engine.shown() && (s === 'running' || s === 'reading' || (h && h.state !== 'still'))) raf = requestAnimationFrame(look); };
  const wake = () => { if (raf === null && !over) raf = requestAnimationFrame(look); };

  // ---- his hand on it: the same button starts it, and is the foot while it runs ----
  const press = (down) => { if (down === held || (down && engine.state() !== 'running')) return; held = down; engine.press(down); }, foot = (e) => e.code === 'Space' || e.code === 'Enter';
  const lift = () => press(false), acts = [
    [main, 'click', () => { if (engine.state() === 'still') { engine.start(); wake(); } }],
    [main, 'pointerdown', (e) => { if (e.button === 0) press(true); }], [window, 'pointerup', lift], [window, 'pointercancel', lift], [window, 'blur', lift],
    [main, 'keydown', (e) => { if (foot(e) && engine.state() === 'running') { e.preventDefault(); press(true); } }], [main, 'keyup', (e) => { if (foot(e) && held) { e.preventDefault(); lift(); } }], [main, 'blur', lift],
    [stop, 'click', () => { lift(); engine.off(); wake(); main.focus({ preventScroll: true }); }]];
  for (const [n, k, f] of acts) n.addEventListener(k, f);
  wake();
  return { wake, dispose: () => { over = true; if (raf !== null) cancelAnimationFrame(raf); raf = null; for (const [n, k, f] of acts) n.removeEventListener(k, f); el.replaceChildren(); el.hidden = true; } };
}
