// app/home/world/sound/cars.js: WHICH CARS RUN. One he starts, a second may go on idling, a third puts out the first; and none runs once he has left. No sound and no
// page here, so node can hold it to that: node --test app/test/hub-sound-cars.test.js.
//
//   makeCars({ room, voice, name, log, most = 2 })  -> { turn(i), press(i, down), state(i), heard(i), tidy(), leave(), hush(), running(), open() }
//     room()    -> Promise<{ engine(voice, i) -> Promise<an engine (engine.js)>, quiet(on), sleep(on) }>   opened at the first start, or by open()
//     voice(i)  -> Promise<voice (voice.js)>; one that fails makes that car silent for the session, and log says why. No other car is touched
//     name(i)   what a silent car is remembered by: its id, for a bay may come to hold another version of its car
//     open      the room made ready before the first start, asleep; one that does not open is tried again at the start
//     turn      starts a car or switches it off; while its sound is still being read it takes the start back
//     state     'still', 'reading', 'running' (from the pump on), 'silent'
//     heard     what its engine says of the moment that is heard (engine.js), also while it runs down; null where it has none
//     leave     every car is switched off and runs down, as he steps out of the walk; hush: at once and for good, as the hub is hidden, closed or gives way to a game
export function makeCars({ room, voice, name = (i) => i, log = () => {}, most = 2 }) {
  const cars = new Map(), silent = new Set(); let open = null, gone = 0;   // gone: how often all was hushed. What was begun before the last time does not go on
  const drop = (i, c) => { if (cars.get(i) === c) cars.delete(i); if (c.engine) c.engine.dispose(); };
  const off = (c) => { if (c.on) { c.on = false; c.engine.off(); } };
  const begin = async (i) => {
    const c = { engine: null, on: false, since: gone, id: name(i) }, over = () => c.since !== gone || cars.get(i) !== c; cars.set(i, c);
    try {
      open = open || room(); const [R, v] = await Promise.all([open, voice(i)]); if (over()) return;
      const engine = await R.engine(v, i); if (over()) { engine.dispose(); return; }
      c.engine = engine; c.on = true; R.sleep(false); R.quiet(false); engine.start(); engine.run();
      const lit = [...cars.values()].filter((x) => x.on); for (const x of lit.slice(0, Math.max(0, lit.length - most))) off(x);
    } catch (e) { if (over()) return; cars.delete(i); silent.add(name(i)); log(i, (e && e.message) || String(e)); }
  };
  const api = {
    open: () => { if (!open) { const o = open = room(); o.then((R) => { if (!cars.size) R.sleep(true); }, () => { if (open === o) open = null; }); } return open; },
    state: (i) => { if (silent.has(name(i))) return 'silent'; const c = cars.get(i); return !c ? 'still' : !c.engine ? 'reading' : c.on ? 'running' : 'still'; },
    turn(i) { const s = api.state(i), c = cars.get(i); if (s === 'silent') return null; if (s === 'running') { off(c); return null; } if (s === 'reading') { cars.delete(i); return null; }
      if (c && c.id !== name(i)) drop(i, c);   // the bay holds another version of its car by now
      else if (c) { cars.delete(i); cars.set(i, c); c.on = true; c.engine.start(); const lit = [...cars.values()].filter((x) => x.on); for (const x of lit.slice(0, Math.max(0, lit.length - most))) off(x); return null; }   // it is still running down: the same engine again
      return begin(i); },
    heard: (i) => { const c = cars.get(i); return c && c.engine ? c.engine.heard() : null; },
    press(i, down) { const c = cars.get(i); if (c && c.on) c.engine.press(down); },
    tidy() { for (const [i, c] of [...cars]) if (c.engine && !c.on && c.engine.done()) drop(i, c); if (!cars.size && open) open.then((R) => { if (!cars.size) R.sleep(true); }, () => {}); },
    leave() { for (const [i, c] of [...cars]) if (c.engine) off(c); else cars.delete(i); },
    hush() { gone++; const was = [...cars]; cars.clear(); if (open) open.then((R) => { R.quiet(true); }, () => {}); for (const [i, c] of was) if (c.engine) { c.on = false; drop(i, c); } if (open) open.then((R) => { if (!cars.size) R.sleep(true); }, () => {}); },
    running: () => [...cars].filter(([, c]) => c.on).map(([i]) => i),
  };
  return api;
}
