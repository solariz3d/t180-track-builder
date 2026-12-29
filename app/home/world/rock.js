// app/home/world/rock.js: A CAR ROCKED BY ITS OWN ENGINE. The engine's twist pushes back on the body, so the body goes over on its springs as the revs climb, is thrown back as
// the foot lifts, and settles; the wheels stay on the floor. It goes by what is heard of the engine (sound/cars.js heard), so eye and ear agree.
//
//   HOW FAR: ROCK, the one number to turn up or down: degrees the body leans at the very most, whatever the engine does.
//
//   makeMotion()  -> { step(dt, heard), rest(), still, lean, nose, push, lift }   the sums alone, no picture: lean, nose in degrees (left side up, nose up), push and lift in m (forward, up)
//   splitIndex(index, wheel) -> { body, wheels }   a mesh's triangles: the body's, and what hangs at a wheel (kn5car.js assemblyOf's numbers, 0 the body)
//   createRock({ THREE, slots, heard, reduced }) -> { step(dt), body(slot), state(), dispose() }
//     body(slot)  THE BODY'S MOTION FOR ANYTHING THAT RIDES ON IT: a group that stands and leans with the body of that slot's car, in the car's own metres (as its file
//                 and its car_coordinates.lua have them). Add to it, and what is added rides along. It is there from the first asking, also for a car at rest, and
//                 stays the same group when the slot's car changes; who adds a thing takes it away. Only its own shell is hidden where a car wears its far copy
//
// The car's own meshes are never changed: while its engine runs they are hidden and two light copies are shown, the body's under the leaning group and the wheels' under one
// that stands still. They share the car's points and materials; only the lists of triangles are new, made once a car. At rest the car is drawn as it always was.
// Seen on film of a real V8 (its tail lamps followed frame by frame): left side up a little as the revs climb, thrown the other way at the lift and twice as far, there in 0.2 s,
// over in half a second, 0.12 degrees in all. Here the order and the times are those and the size is some three times that: enough to see beside the car, and no more. As the engine
// catches it stirs less still, and comes to its full measure over WAKES seconds.
export const ROCK = 0.5;
export const WAKES = 1.5, WAKING = 0.3;   // s from the catch to the full measure; the share of it the engine starts with
export const FEEL = {
  piston: { gain: 0.45, hz: 1.9, damp: 0.28, nose: 0.3, noseHz: 1.5, idle: 0.035, limit: 0.16, held: 0.3, kick: 0.15 },   // gain: of the revs' change, in tops a second; damp: 1 never swings past; nose: its share of ROCK; idle, limit: the tremble; held: the lean at the limit; kick: as it catches
  electric: { gain: 0.45, hz: 2.4, damp: 1, nose: 0, noseHz: 2.4, idle: 0, limit: 0, held: 0, kick: 0 },     // one quick clean lean, and no tremble
  jet: { hz: 0.8, damp: 0.75, nose: 0.55, tremble: 0.05, from: 0.3, push: 0.006 },   // nose down as the thrust builds, from this share of its revs on; push: m it strains forward
};
// m the body rises on its springs at its largest lean: without it the low side of a car that sits close comes down on its own wheel, and through the deck
export const LIFT = 0.006;
const STEP = 1 / 120, QUICK = 0.03, LEAST = 0.002;   // s a step of the springs; s over which the revs' change is read; under this share of ROCK it is at rest
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), slope = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
const soft = (x) => x / Math.pow(1 + x * x * x * x, 0.25);   // as it is when small, and never past 1
const feelOf = (kind) => (kind === 'jet' || kind === 'turbine' ? 'jet' : kind === 'electric' ? 'electric' : 'piston');

export function makeMotion() {
  let x = 0, vx = 0, y = 0, vy = 0, last = null, rate = 0, turns = 0, was = 'still', how = 'piston', out = 0, awake = 0;
  const spring = (p, v, to, hz, damp, dt) => { const w = 2 * Math.PI * hz; v += (w * w * (to - p) - 2 * damp * w * v) * dt; return [p + v * dt, v]; };
  const M = {
    lean: 0, nose: 0, push: 0, lift: 0, still: true,
    rest() { x = vx = y = vy = rate = turns = out = awake = 0; last = null; was = 'still'; M.lean = M.nose = M.push = M.lift = 0; M.still = true; },
    step(dt, heard) {
      if (!(dt > 0)) return M;
      const on = !!heard && heard.state !== 'still' && heard.top > 0 && Number.isFinite(heard.rpm), level = on ? clamp(heard.rpm / heard.top, 0, 1.1) : 0, state = on ? heard.state : 'still';
      if (on) how = feelOf(heard.kind); else if (M.still) return M;
      const F = FEEL[how], raw = !on || last === null ? 0 : (level - last) / dt; last = on ? level : null;
      if (F.kick && was === 'cranking' && state === 'running') vx += F.kick * 2 * Math.PI * F.hz; was = state;
      awake = state === 'running' ? Math.min(1, awake + dt / WAKES) : 0; const much = WAKING + (1 - WAKING) * awake * awake;
      let left = Math.min(dt, 0.1);
      while (left > 1e-9) { const d = Math.min(STEP, left); left -= d; rate += (raw - rate) * (1 - Math.exp(-d / QUICK));
        if (how === 'jet') { const thrust = Math.pow(clamp((level - F.from) / (1 - F.from), 0, 1), 1.5); [y, vy] = spring(y, vy, -thrust, F.hz, F.damp, d); [x, vx] = spring(x, vx, 0, F.hz, F.damp, d); }
        else { const u = clamp(rate * F.gain, -1.4, 1.4) * much; [x, vx] = spring(x, vx, u + F.held * slope(0.6, 0.97, level), F.hz, F.damp, d); [y, vy] = spring(y, vy, u, F.noseHz, F.damp, d); } }
      // the tremble: the engine's own beat, held to what a screen can show
      const beat = clamp((on ? heard.rpm : 0) / 120, 4, 9), size = state !== 'running' ? 0 : how === 'jet' ? F.tremble * Math.abs(y) : F.idle + (F.limit - F.idle) * slope(0.9, 0.97, level);
      out += (size - out) * (1 - Math.exp(-dt / 0.08)); turns += beat * dt; const shake = out * (0.6 * Math.sin(2 * Math.PI * turns) + 0.4 * Math.sin(2 * Math.PI * turns * 1.37));
      M.lean = ROCK * soft(x + shake); M.nose = ROCK * F.nose * soft(y); M.push = how === 'jet' ? -F.push * soft(y) : 0; M.lift = LIFT * Math.min(1, (M.lean / ROCK) ** 2 + (M.nose / ROCK) ** 2);
      if (!on && Math.abs(x) + Math.abs(y) + Math.abs(out) < LEAST && Math.abs(vx) + Math.abs(vy) < LEAST * 10) M.rest(); else M.still = false;
      return M; },
  };
  return M;
}

export function splitIndex(index, wheel) {
  let n = 0; for (let k = 0; k < index.length; k += 3) if (wheel[index[k]] > 0) n += 3;   // a triangle's three points are of one part, for parts are merged whole
  const body = new index.constructor(index.length - n), wheels = new index.constructor(n); let a = 0, b = 0;
  for (let k = 0; k < index.length; k += 3) { const w = wheel[index[k]] > 0, to = w ? wheels : body, at = w ? b : a; to[at] = index[k]; to[at + 1] = index[k + 1]; to[at + 2] = index[k + 2]; if (w) b += 3; else a += 3; }
  return { body, wheels };
}

export function createRock({ THREE, slots, heard, reduced = () => false }) {
  const cars = new Map(), cuts = new WeakMap(), turn = new THREE.Euler(), arm = new THREE.Vector3(); let making = false;
  // a mesh's shape in its two halves, sharing its points. They go when the car's own shape goes, never before: letting one go lets go of the points on the card too
  const cut = (geo) => { if (cuts.has(geo)) return cuts.get(geo);
    const w = geo.attributes.aWheel, part = (list) => { if (!list.length) return null; const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(list, 1)); g.boundingSphere = geo.boundingSphere; return g; };
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    let c = { body: geo, wheels: null };
    if (w && geo.index) { const s = splitIndex(geo.index.array, w.array); if (s.wheels.length) { c = { body: part(s.body), wheels: s.body.length ? part(s.wheels) : geo }; const own = [c.body, c.wheels].filter((g) => g && g !== geo); geo.addEventListener('dispose', () => { for (const g of own) { for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); g.dispose(); } });   // (their own lists of triangles alone: the points are the car's, and a car cut for its skin has them on loan too: carcut.js)
      } }
    cuts.set(geo, c); return c; };
  const carOf = (sl) => { let c = cars.get(sl); if (!c) { const body = new THREE.Group(), feet = new THREE.Group(), shell = new THREE.Group(); body.name = 'car-body'; feet.name = 'car-feet'; body.add(shell); shell.visible = feet.visible = false; sl.turn.add(body, feet);
    cars.set(sl, c = { body, feet, shell, motion: makeMotion(), placed: null, pairs: null, todo: null, shown: false, pivot: new THREE.Vector3(), left: 1, fwd: 1 }); } return c; };
  const show = (c, yes) => { if (c.shown === yes) return; c.shown = yes; for (const [mesh] of c.pairs) mesh.visible = !yes; if (!yes) c.shell.visible = c.feet.visible = false; };
  const stand = (c) => { const M = c.motion, r = Math.PI / 180, p = c.placed.position; turn.set(-c.fwd * M.nose * r, 0, c.left * M.lean * r); c.body.quaternion.setFromEuler(turn);
    arm.copy(c.pivot).applyQuaternion(c.body.quaternion); c.body.position.copy(p).add(c.pivot).sub(arm); c.body.position.z += c.fwd * M.push; c.body.position.y += M.lift; };
  // the slot's car as it is now: its frame, its wheels (about whose middle the body leans), which side is its left and which end its nose
  const meet = (sl, c) => { if (c.placed === sl.placed) return; if (c.pairs) show(c, false); c.shell.clear(); c.feet.clear(); c.motion.rest(); c.pairs = c.todo = null; c.placed = sl.placed; if (!sl.placed) return;
    const as = sl.placed.userData.assembly, w = (Array.isArray(as) ? as : []).map((a) => (a && a.wheel ? a.wheel.o : null)), on = w.filter(Boolean), mid = (k) => on.reduce((s, o) => s + o[k], 0) / on.length;
    if (on.length) c.pivot.set(mid(0), mid(1), mid(2)); else c.pivot.copy(sl.placed.position).negate();
    c.left = w[0] && w[1] ? Math.sign(w[0][0] - w[1][0]) || 1 : 1; c.fwd = sl.size ? sl.size.fwd : 1; c.feet.position.copy(sl.placed.position); stand(c); };
  // its copies, one mesh a frame, so no frame waits on them; true once all are there
  const made = (c) => { if (c.pairs) return true; if (!c.todo) c.todo = { from: c.placed.children.filter((m) => m.isMesh), to: [] }; making = true;
    const mesh = c.todo.from[c.todo.to.length]; if (mesh) { const g = cut(mesh.geometry), copy = (geo, into) => { if (!geo) return null; const m = new THREE.Mesh(geo, mesh.material); m.renderOrder = mesh.renderOrder; m.frustumCulled = mesh.frustumCulled; into.add(m); return m; }; c.todo.to.push([mesh, copy(g.body, c.shell), copy(g.wheels, c.feet)]); }
    if (c.todo.to.length < c.todo.from.length) return false; c.pairs = c.todo.to; c.todo = null; return true; };
  return {
    body(sl) { const c = carOf(sl); if (sl.placed) meet(sl, c); return c.body; },
    step(dt) {
      making = false;
      slots.forEach((sl, i) => { const h = reduced() ? null : heard(i), runs = !!h && h.state !== 'still'; let c = cars.get(sl); if (!c && !runs) return; c = c || carOf(sl); meet(sl, c); if (!c.placed) return;
        if (reduced() && !c.motion.still) c.motion.rest(); else if (runs || !c.motion.still) { if (!made(c)) return; c.motion.step(dt, h); } else if (!c.shown) return;
        stand(c); if (c.motion.still) { show(c, false); return; }
        show(c, true); c.shell.visible = c.feet.visible = c.placed.visible;   // (hidden where the car wears its far copy)
        for (const [mesh, ...both] of c.pairs) for (const m of both) if (m) { m.material = mesh.material; m.layers.mask = mesh.layers.mask; } }); },   // what the car is given to wear, and whether the floor may mirror it, is said to its own meshes
    state: () => ({ making, cars: [...cars].map(([sl, c]) => ({ i: sl.i, shown: c.shown, meshes: c.pairs ? c.pairs.length : 0, both: c.pairs ? c.pairs.filter((p) => p[1] && p[2]).length : 0, lean: c.motion.lean, nose: c.motion.nose, push: c.motion.push })) }),
    dispose() { for (const c of cars.values()) { if (c.pairs) show(c, false); c.body.removeFromParent(); c.feet.removeFromParent(); } cars.clear(); },
  };
}
