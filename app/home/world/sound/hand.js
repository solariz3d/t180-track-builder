// app/home/world/sound/hand.js: HIS HAND ON A CAR of the hub: beside one, F starts it and switches it off, and R or the left mouse button held is the foot: longer is further
// down. For world.js, which gives it the keys and the frame, and for the panel in Drive (panel.js), whose buttons are the same hand on the chosen car. No sound is loaded, read or
// opened before the first start.
//
//   makeHand({ N, read, tells, car, volume, say, thunder })  -> { key(code, i, repeat), lift(code), mouse(down, i), line(i), frame(eye, dir, i), volume(v), sounding(), revving(), leave(), hush(), dispose() }
//     N       how many cars the hub stands for (its size); read(id, from, len) -> Promise<{ total, bytes }>, a piece of that car's own bank
//     tells(id) -> Promise<{ coords, words }>: what the car's own plain files say, null for one that did not come; its start is told from them too (start.js)
//     car(i)  -> { id, at: [x, y, z], turn, len }; volume() -> 0 to 1; say(): what line() gives has changed
//     thunder: whether a car fills the hub (thunder.js); revving(): a foot is down, or, with it, a car is being started: the music makes way for both
//     press(down, i): the foot, from the panel; heard(i): cars.js; dial(i) -> Promise<{ top, kind } or null>: the limit and the kind of engine its plain files give, for a car not yet started
//     key     true where the key was his hand's; i is the car he stands at, or null
import { makeCars } from './cars.js';
import { saysOf } from './start.js';
import { THUNDER, makeThunder } from './thunder.js';
import { hubSizes } from '../hub/sizes.js';
const START = 'KeyF', FOOT = 'KeyR', KEPT = 2, HERE = (f) => new URL(f, import.meta.url).href;

export function makeHand({ N, read, tells = async () => ({}), car, volume, say = () => {}, thunder = THUNDER }) {
  let R = null, worker = null, asks = 0, held = null, by = null, told = null, looked = 0, over = false; const jobs = new Map(), voices = new Map(), places = new Map(), dials = new Map();

  // ---- a car's voice, off the page's thread; the last few are kept ----
  const work = () => { if (worker) return worker; worker = new Worker(HERE('./bank-worker.js'), { type: 'module' });
    worker.onmessage = async ({ data: d }) => { const j = jobs.get(d.id); if (!j) return;
      if (d.ask) { try { const p = await read(j.car, d.from, d.len); worker.postMessage({ id: d.id, ask: d.ask, total: p.total, bytes: p.bytes }); } catch (e) { if (worker) worker.postMessage({ id: d.id, ask: d.ask, message: (e && e.message) || String(e) }); } return; }
      jobs.delete(d.id); if (d.ok) j.res(d.voice); else j.rej(new Error(d.message)); };
    worker.onerror = (e) => { const all = [...jobs.values()]; jobs.clear(); worker.terminate(); worker = null; for (const j of all) j.rej(new Error(`the sound's worker failed: ${e.message || 'no message'}`)); };
    return worker; };
  const voice = (i) => { const { id } = car(i); if (voices.has(id)) { const v = voices.get(id); voices.delete(id); voices.set(id, v); return v; }
    const v = new Promise((res, rej) => { const n = ++asks; jobs.set(n, { car: id, res, rej }); tells(id).then((says) => { if (jobs.has(n)) work().postMessage({ id: n, says }); }, rej); }); voices.set(id, v); v.catch(() => voices.delete(id)); while (voices.size > KEPT) voices.delete(voices.keys().next().value); return v; };

  // ---- the hub as a room for sound, opened at the first start ----
  const stands = (i) => { const c = car(i), b = [-Math.sin(c.turn), 0, -Math.cos(c.turn)]; return { at: [c.at[0] + b[0] * c.len * 0.35, c.at[1] + 0.55, c.at[2] + b[2] * c.len * 0.35], forward: b }; };   // at its tail, which is where it is loudest
  const room = async () => {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    try {
      const [{ makeSoundscape }, { placeAt }, { makeEngine, buffersOf }] = await Promise.all([import('./sources.js'), import('./places.js'), import('./engine.js'), ctx.audioWorklet.addModule(HERE('./echo.js'))]);
      const echo = new AudioWorkletNode(ctx, 'hub-echo', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }), S = hubSizes(N), scape = makeSoundscape(ctx, S, { placeAt, echo }), T = thunder ? makeThunder(ctx, scape, S) : null; scape.volume(volume());
      if (over) throw new Error('the hub was closed'); let doze = null;
      R = { ctx, scape, T, quiet: scape.quiet,
        sleep: (on) => { if (!on) { clearTimeout(doze); doze = null; if (ctx.state === 'suspended') ctx.resume(); } else if (doze === null && ctx.state === 'running') doze = setTimeout(() => { doze = null; if (ctx.state === 'running') ctx.suspend(); }, 1500); },   // (the echo's end is let out first; asked again meanwhile, the wait goes on)
        engine: async (v, i) => { const buffers = await buffersOf(ctx, v.pcm), t = T && T.car(stands(i)), e = makeEngine(ctx, v, { buffers, thunder: t && t.asks }), s = scape.add({ ...stands(i), out: e.out, reach: 5 }), own = { s, t, i }; if (t) t.join(e.out); places.set(own, i); return { ...e, dispose: () => { places.delete(own); s.remove(); e.dispose(); if (t) t.remove(); } }; } };
      return R;
    } catch (e) { ctx.close(); throw e; }
  };
  const cars = makeCars({ room, voice, name: (i) => car(i).id, log: (i, why) => console.warn(`the hub's sound: ${car(i).id} stays silent: ${why}`) });

  const foot = (from, i) => { if (i === null || cars.state(i) !== 'running') return false; if (held !== null && held !== i) cars.press(held, false); held = i; by = from; cars.press(i, true); return true; };
  const lift = (from) => { if (held === null || by !== from) return; cars.press(held, false); held = by = null; };
  const hand = {
    key(code, i, repeat = false) {
      if (code === START) { if (!repeat && i !== null && !over) { if (held === i) lift(by); cars.turn(i); } return true; }
      if (code === FOOT) { if (!repeat) foot(FOOT, i); return true; }
      return false; },
    lift: (code) => { if (code === FOOT) lift(FOOT); },
    mouse: (down, i) => { if (down) foot('mouse', i); else lift('mouse'); },
    press: (down, i) => { if (down) foot('panel', i); else lift('panel'); },
    heard: (i) => cars.heard(i),
    dial: (i) => { const { id } = car(i); if (!dials.has(id)) { const d = tells(id).then((t) => { const s = saysOf(t); return s.limit ? { top: s.limit, kind: s.kind } : null; }); dials.set(id, d); d.catch(() => dials.delete(id)); } return dials.get(id); },
    letGo: () => { if (held !== null) lift(by); },
    line(i) { if (i === null) return ''; const s = cars.state(i); return s === 'silent' ? 'this car has no sound that can be read' : s === 'reading' ? 'F · fetching its sound' : s === 'running' ? 'F · switch it off · hold R or the left mouse button to rev, longer is more' : 'F · start the engine'; },
    // once a drawn frame while he walks: the listener is where he is; the rest ten times a second
    frame(eye, dir, i, now = performance.now()) {
      if (R && cars.running().length + places.size) { R.scape.listen({ at: eye, forward: dir }); if (R.T) R.T.hear(eye); }
      if (now - looked < 100) return; looked = now; cars.tidy(); for (const [own, k] of places) { const p = stands(k), a = own.last; if (!a || Math.hypot(p.at[0] - a[0], p.at[2] - a[2]) > 0.02) { own.last = p.at; own.s.move(p.at, p.forward); if (own.t) own.t.move(p.at); } }
      const l = hand.line(i); if (l !== told) { told = l; say(); } },
    volume: (v) => { if (R) R.scape.volume(v); },
    sounding: () => places.size > 0, revving: () => held !== null || (thunder && [...places.values()].some((i) => { const h = cars.heard(i); return !!h && (h.state === 'priming' || h.state === 'cranking'); })),
    leave: () => { hand.letGo(); cars.leave(); },
    hush: () => { held = by = null; cars.hush(); },
    dispose: () => { over = true; hand.hush(); if (worker) { worker.terminate(); worker = null; } jobs.clear(); voices.clear(); if (R) { const r = R; R = null; setTimeout(() => { if (r.T) r.T.dispose(); r.scape.dispose(); r.ctx.close(); }, 150); } },
    cars, room: () => R,
  };
  return hand;
}
