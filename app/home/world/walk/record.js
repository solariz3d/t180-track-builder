// app/home/world/walk/record.js: HOW THE HUB RAN, WRITTEN DOWN. Every drawn frame is counted, on foot or not, and a line says how long they were, how
// many came late, and what the longest were doing. Pure: no page, no three.js. node --test app/test/world-walk-record.test.js
//
//   const record = createRecord({ write(text) -> Promise, now, schedule?, every?, stamp?, onError? })
//     beat(t)                    a frame the browser gave, drawn or not, told as the page begins it. t: the browser's own time of it (document.timeline.currentTime), ms
//     drawn(f)                   that frame was drawn: f is one object the caller keeps and fills again: { tick, render (ms), shot (an idle shot shows), name (which one),
//                                draws, tris (what the frame asked of the card: draws, and triangles in them),
//                                x, y, z (the eye), shaders (how many there are), places (all of them stand), making (the one that is being made: a long frame's line names it) }
//     front(on) foot(on) screen(name)      the window has the focus; he walks; which screen the window is on
//     event(kind, ms, mb, car)   something the page did meanwhile (KINDS; file: one came over from the native side; read: all of a car's, made into pictures). ms its own time, mb its size, car the slot's number; 0 for none
//     pause()                    no frames for a while (a mode covers the world, the window is hidden): the wait until the next one is no frame
//     end()                      the last line, and nothing after it
//
// ONE LINE, ONE STATE: a line ends when the focus, the walk, the idle shot or the screen changes, and after `every` ms. Its fields: at (s since the hub
// opened), s (how long), front, foot, shot, screen, step (ms, that screen's own), n (frames), moved (the share of them in which the eye was somewhere else than in the one before), steps (how many frames took 1, 2, 3, 4, 5 and more steps),
// median, longest, late (ms by which frames ran over two steps, a sum for each 10 s), smooth (no 10 s with more than LATE_MAX late; no frame over five
// steps), name (the idle shot; each has a line of its own), draws and tris (the mean of its frames) and drawsMost and trisMost (the fullest frame's),
// long (the longest frames of more than two steps, longest first), jumps (on foot: the eye went further or less far than its speed, cm).
//
// A WAIT is timed by the clock, from the page beginning one frame to its beginning the next. The browser's own time of a frame hides a stall: it stamps
// the next frame one step later all the same and hands it over late. That stamp gives the screen's step, and the eye's speed, which moves by it.
// WHOSE FAULT: the wait before a frame is the work of the frame BEFORE it, with whatever the page did in between (told by the clock). `why` names what filled at least half of the
// time over one step; 'the page, between frames': the browser had the frame ready (held, ms) and the page was busy with something it did not name, a clean-up
// of memory perhaps; 'not the page': no frame was given (the browser, the card, another program).
// THE SCREEN'S STEP is the shortest wait that comes often, kept for each screen and learned from frames that drew nothing too. A hub that never once
// makes one step on a screen makes it look slower than it is.
// NOTHING IS MADE IN A FRAME: the counts live in fixed arrays, two sets of them, and a line is put together from the set just closed, after the frame.
export const KINDS = Object.freeze(['asked', 'file', 'read', 'sent', 'ready', 'put on', 'let go', 'sun']);
export const LATE_MAX = 50;   // ms late in 10 s: 5 ms a second
const KEEP = 30, KEEP_SHOT = 10, EVENTS = 6, JUMPS = 5, JUMP_CM = 5, WINDOW = 10000;
const BINS = 1000, BIN = 0.1;           // the waits, in tenths of a ms up to 100; longer ones in the last
const STEP_BINS = 500, STEP_ASK = 120;  // the step looked for again after so many frames
const RING = 64;                        // what the page did lately

const round = (x, d = 1) => { const k = 10 ** d; return Math.round(x * k) / k; };

// one set of counts
function makeSet(windows) {
  return { open: false, from: 0, to: 0, moved: 0, front: false, foot: false, shot: false, name: '', draws: 0, tris: 0, drawsMost: 0, trisMost: 0, screen: '', n: 0, longest: 0, bins: new Uint32Array(BINS + 1), late: new Float64Array(windows),
    kept: 0, gap: new Float64Array(KEEP), at: new Float64Array(KEEP), walked: new Float64Array(KEEP), tick: new Float32Array(KEEP), render: new Float32Array(KEEP), held: new Float32Array(KEEP), shaders: new Int32Array(KEEP), places: new Uint8Array(KEEP), making: new Array(KEEP).fill(''),
    evN: new Uint8Array(KEEP), evKind: new Uint8Array(KEEP * EVENTS), evMs: new Float32Array(KEEP * EVENTS), evMb: new Float32Array(KEEP * EVENTS), evCar: new Int16Array(KEEP * EVENTS),
    jumps: 0, jumpAt: new Float64Array(JUMPS), jumpCm: new Float32Array(JUMPS), jumpGap: new Float32Array(JUMPS) };
}

export function createRecord({ write, now, schedule = (f) => setTimeout(f, 0), every = 60000, stamp = () => new Date().toISOString(), onError = (e) => console.warn(`the frame record: ${(e && e.message) || e}`) } = {}) {
  if (typeof write !== 'function' || typeof now !== 'function') throw new Error('WORLD_RECORD: needs write() and now()');
  if (!(every > 0)) throw new Error('WORLD_RECORD: needs every above 0');
  const born = now(), windows = Math.ceil(every / WINDOW) + 1;
  let set = makeSet(windows), other = makeSet(windows), waiting = false, ended = false;
  let front = true, foot = false, where = '', setOff = 0;
  let beatAt = -1, began = -1, drawnAt = -1, drawnBegan = -1, fresh = false;                          // the last frame given; the last one drawn; whether the one before this was drawn
  let tick = 0, render = 0, shaders = -1;                                // the last drawn frame's own
  let ex = 0, ey = 0, ez = 0, speed = -1, seen = 0, odd = false;                      // the eye, its speed (m/ms, -1 not known yet), frames since he set off
  const evKind = new Uint8Array(RING), evMs = new Float32Array(RING), evMb = new Float32Array(RING), evCar = new Int16Array(RING), evEnd = new Float64Array(RING); let evN = 0;
  const screens = new Map(); let scr = null;                             // screen -> { bins, n, step }

  // ---- the screen's step ----
  const screenOf = (name) => { let s = screens.get(name); if (!s) { s = { bins: new Uint32Array(STEP_BINS + 3), n: 0, step: 0 }; screens.set(name, s); } return s; };
  scr = screenOf(where);
  const near = (b, k) => b[k] + b[k + 1] + b[k + 2];
  function findStep(s) {
    const b = s.bins, need = s.n * 0.03; let k = 10; while (k < STEP_BINS && near(b, k) < need) k++;
    if (k >= STEP_BINS) return;
    let best = k; for (let j = k + 1; j <= k + 5 && j < STEP_BINS; j++) if (near(b, j) > near(b, best)) best = j;
    s.step = (b[best] * (best + 0.5) + b[best + 1] * (best + 1.5) + b[best + 2] * (best + 2.5)) / near(b, best) * BIN;
  }

  // ---- a line ----
  function start(t, shot, name) {
    const s = set; s.open = true; s.from = s.to = t; s.front = front; s.foot = foot; s.shot = shot; s.name = name; s.draws = s.tris = s.drawsMost = s.trisMost = 0; s.screen = where; s.n = s.kept = s.jumps = s.moved = 0; s.longest = 0; s.bins.fill(0); s.late.fill(0);
  }
  const lines = []; let writing = false;
  function send() {
    if (writing || !lines.length) return;
    const text = lines.splice(0).join(''); writing = true;
    let p; try { p = Promise.resolve(write(text)); } catch (e) { p = Promise.reject(e); }
    p.catch(onError).finally(() => { writing = false; send(); });
  }
  function put() { if (!waiting) return; waiting = false; try { lines.push(`${JSON.stringify(told(other))}\n`); } catch (e) { onError(e); } send(); }
  function close() {
    if (!set.open) return; set.open = false; if (!set.n) return;
    put();   // (two lines ended before the page came round to the first: that one now)
    const s = set; set = other; other = s; waiting = true; schedule(put);
  }
  function told(s) {
    const st = screenOf(s.screen), step = st.step, steps = [0, 0, 0, 0, 0, 0]; let half = s.n / 2, median = 0;
    for (let k = 0; k <= BINS; k++) { const c = s.bins[k]; if (!c) continue; const ms = (k + 0.5) * BIN; if (half > 0) { half -= c; median = ms; } if (step) steps[Math.min(6, Math.max(1, Math.round(ms / step))) - 1] += c; }
    const order = Array.from({ length: s.kept }, (_, i) => i).sort((a, b) => s.gap[b] - s.gap[a]).slice(0, s.name ? KEEP_SHOT : KEEP), late = Array.from(s.late.subarray(0, Math.min(windows, Math.floor((s.to - s.from) / WINDOW) + 1)), (x) => round(x));
    return { what: 'frames', time: stamp(), at: round((s.from - born) / 1000), s: round((s.to - s.from) / 1000), front: s.front, foot: s.foot, shot: s.shot, ...(s.name ? { name: s.name } : {}), screen: s.screen, step: round(step, 2), n: s.n, moved: round(s.moved / s.n, 2),
      steps, median: round(median), longest: round(s.longest), draws: Math.round(s.draws / s.n), drawsMost: s.drawsMost, tris: Math.round(s.tris / s.n), trisMost: Math.round(s.trisMost), late, smooth: step ? late.every((x) => x <= LATE_MAX) && s.longest <= 5 * step : null, long: order.map((i) => longOf(s, i, step)),
      ...(s.foot ? { jumps: Array.from({ length: s.jumps }, (_, i) => ({ at: round((s.jumpAt[i] - born) / 1000, 2), cm: round(s.jumpCm[i]), ms: round(s.jumpGap[i]) })) } : {}) };
  }
  function longOf(s, i, step) {
    const did = []; let most = 0, name = '';
    for (let k = 0; k < s.evN[i]; k++) { const q = i * EVENTS + k, kind = KINDS[s.evKind[q]], ms = s.evMs[q], car = s.evCar[q]; if (ms > most) { most = ms; name = kind + (car ? ` car ${car}` : ''); }
      did.push(kind + (car ? ` car ${car}` : '') + (s.evMb[q] ? ` ${round(s.evMb[q])} MB` : '') + (ms ? ` ${round(ms)} ms` : '')); }
    const half = (s.gap[i] - step) / 2, tick = s.tick[i], render = s.render[i], held = s.held[i];
    const why = most >= half ? name : tick >= half && tick >= render ? 'tick' : render >= half ? 'render' : tick + render >= half ? 'tick and render' : held >= half ? 'the page, between frames' : 'not the page';
    return { at: round((s.at[i] - born) / 1000, 2), ...(s.foot ? { walked: round(s.walked[i] / 1000, 2) } : {}), ms: round(s.gap[i]), why, tick: round(tick), render: round(render), held: round(held),
      ...(s.shaders[i] ? { shaders: s.shaders[i] } : {}), ...(s.places[i] ? {} : { places: s.making[i] || 'loading' }), ...(did.length ? { did } : {}) };
  }

  // ---- a frame ----
  function keepLong(s, t, gap, held, made, places, making) {
    let i = s.kept; if (i < KEEP) s.kept++; else { i = 0; for (let k = 1; k < KEEP; k++) if (s.gap[k] < s.gap[i]) i = k; if (s.gap[i] >= gap) return; }
    s.gap[i] = gap; s.at[i] = t; s.walked[i] = foot ? t - setOff : 0; s.tick[i] = tick; s.render[i] = render; s.held[i] = held; s.shaders[i] = made; s.places[i] = places ? 1 : 0; s.making[i] = making;
    // the longest of what the page did in it; what took no time only where there is room
    let n = 0; for (let e = Math.max(0, evN - RING); e < evN; e++) { const r = e % RING, end = evEnd[r], ms = Math.min(end, t) - Math.max(end - evMs[r], t - gap); if (ms < 0 || (ms === 0 && evMs[r] > 0) || end <= t - gap) continue;   // (its part inside this wait)
      let q = n; if (n < EVENTS) n++; else { q = 0; for (let k = 1; k < EVENTS; k++) if (s.evMs[i * EVENTS + k] < s.evMs[i * EVENTS + q]) q = k; if (s.evMs[i * EVENTS + q] >= ms) continue; }
      const w = i * EVENTS + q; s.evKind[w] = evKind[r]; s.evMs[w] = ms; s.evMb[w] = evMb[r]; s.evCar[w] = evCar[r]; }
    s.evN[i] = n;
  }
  function keepJump(s, t, cm, gap) {
    const a = Math.abs(cm); let i = s.jumps; if (i < JUMPS) s.jumps++; else { i = 0; for (let k = 1; k < JUMPS; k++) if (Math.abs(s.jumpCm[k]) < Math.abs(s.jumpCm[i])) i = k; if (Math.abs(s.jumpCm[i]) >= a) return; }
    s.jumpAt[i] = t; s.jumpCm[i] = cm; s.jumpGap[i] = gap;
  }

  return {
    beat(t) {
      if (ended) return;
      fresh = drawnAt >= 0 && drawnAt === beatAt;
      if (beatAt >= 0) { const g = t - beatAt; if (g >= 1 && g < STEP_BINS * BIN) { scr.bins[Math.floor(g / BIN)]++; if (++scr.n % STEP_ASK === 0) findStep(scr); } }
      beatAt = t; began = now();
    },
    drawn(f) {
      if (ended || beatAt < 0) return;
      const t = began, gap = fresh ? t - drawnBegan : 0, moved = fresh ? beatAt - drawnAt : 0, s0 = set, shot = !!f.shot, name = shot ? f.name || '' : '', draws = f.draws || 0, tris = f.tris || 0;
      if (s0.open && (s0.front !== front || s0.foot !== foot || s0.shot !== shot || s0.name !== name || s0.screen !== where || t - s0.from >= every)) close();
      if (!set.open) { start(fresh ? drawnBegan : t, shot, name); }
      const s = set, made = shaders < 0 ? 0 : f.shaders - shaders;
      if (gap > 0) {
        s.n++; if (f.x !== ex || f.y !== ey || f.z !== ez) s.moved++; s.to = t; s.draws += draws; s.tris += tris; if (draws > s.drawsMost) s.drawsMost = draws; if (tris > s.trisMost) s.trisMost = tris; if (gap > s.longest) s.longest = gap; s.bins[Math.min(BINS, Math.floor(gap / BIN))]++;
        const step = scr.step, over = gap - 2 * step;
        if (step && over > 0) s.late[Math.min(windows - 1, Math.floor((t - s.from) / WINDOW))] += over;
        if (step ? over > step * 0.1 : gap > 20) keepLong(s, t, gap, Math.max(0, t - beatAt), made, f.places, f.making || '');
        if (foot && moved > 0) { const m = Math.hypot(f.x - ex, f.y - ey, f.z - ez), v = m / moved;
          if (++seen > 1) { const cm = speed < 0 ? 0 : (m - speed * moved) * 100, off = Math.abs(cm) > JUMP_CM; if (off) keepJump(s, t, cm, gap);
          if (off && !odd) odd = true; else { odd = false; speed = speed < 0 ? v : speed + (v - speed) * 0.2; } } }   // (one jump says nothing of his speed; two in a row do)
      }
      ex = f.x; ey = f.y; ez = f.z; drawnAt = beatAt; drawnBegan = t; tick = f.tick; render = f.render; shaders = f.shaders;
    },
    event(kind, ms = 0, mb = 0, car = 0) {
      const k = KINDS.indexOf(kind); if (k < 0) throw new Error(`WORLD_RECORD: no kind '${kind}'`);
      const r = evN++ % RING; evKind[r] = k; evMs[r] = ms; evMb[r] = mb; evCar[r] = car; evEnd[r] = now();
    },
    front(on) { front = !!on; },
    foot(on) { on = !!on; if (on === foot) return; foot = on; seen = 0; speed = -1; if (on) setOff = now(); },
    screen(name) { if (name === where) return; where = name; scr = screenOf(name); },
    pause() { if (ended) return; close(); beatAt = drawnAt = -1; fresh = false; seen = 0; speed = -1; },
    end() { if (ended) return; close(); ended = true; put(); },
  };
}
