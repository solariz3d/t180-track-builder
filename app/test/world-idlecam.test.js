// world-idlecam.test.js: node --test app/test/world-idlecam.test.js. The Showroom's idle cameras: the director (app/home/world/idlecam.js)
// driven frame by frame with no DOM and no GPU, and its picker held to the cut rules on every pick, over made-up tables and the one shipped.
// The shot table's own rules, and where a shot's camera stands, are world-idleshots.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createTurn, createTables, TURN } = require('../home/world/turn.js');
const { createIdle, rollPicks, isInput, LENSES } = require('../home/world/idlecam.js');
const { checkShots, poseOf, measuresOf } = require('../home/world/idleplace.js');
const TABLE = require('../home/world/idleshots.js'), OUTSIDE = require('./idleshots-outside.js');   // the table that ships, and shots from outside, of which it has none
const SHIPPED = { ...TABLE, FREE: null, RARE: OUTSIDE.RARE, SHOTS: [...TABLE.SHOTS, ...OUTSIDE.SHOTS] };   // both, those from outside kept rare, and each waiting for what it shows
const HOLDS = (s) => !(s.least > 7);   // the ring here has seven cars: a shot that asks for more is left out of it
const T = { ...SHIPPED, SHOTS: SHIPPED.SHOTS.filter(HOLDS), RARE: null };   // every shot taking turns: the rules of the picking. Rare ones have their own tests, at the end

const FRAME = 1 / 60;
const ROOMS = {}; let hubSizes, CARS;
// what W.solar.info() gives the cameras (themes/solar_carpark.js)
const infoOf = (S) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, back: S.back.a, gapStep: S.lower.step, trees: [1.05, 0.38, -1.64], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
test.before(async () => { ({ hubSizes } = await import('../home/world/hub/sizes.js')); ROOMS[7] = infoOf(hubSizes(7));
  CARS = hubSizes(7).bays.map((bay, i) => ({ bay, nose: bay + 0.6 + i, len: 4.2 + 0.2 * i, wid: 1.9, hgt: 1.2 })); });
const SUN = Math.atan2(-0.89, -0.41);   // the car park's sun, toward it (themes/solar_carpark.js SUN)
const HUB = { pos: [0, 1.7, 26], dir: [0, -0.04, -1], fov: 32 };

// ---- made-up tables: every field a shot of the table carries, in the five families ----
const lcg = (seed) => { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };
const made = (n, seed, more = []) => { const r = lcg(seed), of = (a) => a[Math.floor(r() * a.length)], S = [];
  for (let k = 0; k < n; k++) { const family = ['car', 'cars', 'inside', 'hub', 'world'][k % 5], out = family === 'hub' || family === 'world', a = Math.round(r() * 360), b = a + (r() < 0.5 ? -4 : 4);
    const cam = family === 'car' ? [['car', a, 6 + 3 * r(), 0.6 + r()], ['car', b, 7, 1]] : out ? [['room', a, 150 + 600 * r(), 30], ['room', b, 400, 30]] : [['bay', a, 'rr+6', 1.6], ['bay', b, 'rr+6', 1.6]];
    const look = family === 'car' ? [['car', 0, 0, 0.7], ['car', 0, 0, 0.7]] : out ? [['room', 0, 0, 12], ['room', 0, 0, 12]] : [['bay', a + 150, 'rr', 1], ['bay', b + 150, 'rr', 1]];
    S.push({ name: `made ${k}`, family, lens: of(LENSES), dur: 6 + Math.floor(r() * 3), kind: of(['wide', 'mid', 'mid', 'close']), out, dip: out, ev: 0, evNight: 0, cam, look, needs: [] }); }
  return { ...T, SHOTS: [...S, ...more] }; };
const MADE = made(30, 7), NEAR = { name: 'near the hub camera', family: 'inside', lens: 35, dur: 6, kind: 'mid', out: false, dip: false, ev: 0, evNight: 0, cam: [['room', 90, 24, 1.7], ['room', 90, 23, 1.7]], look: [['room', 90, 0, 1], ['room', 90, 0, 1]], needs: [] };
const director = (o = {}) => createIdle({ room: () => ROOMS[7], bay: () => Math.PI / 2, sun: () => SUN, table: MADE, seed: 11, ...o });
const run = (idle, secs, hub = HUB, ex = 1, each = null) => { let r = null; for (let i = 0; i < Math.round(secs / FRAME); i++) { r = idle.frame(FRAME, hub, ex); if (each) each(r, idle.state()); } return r; };

// ---- the rules, counted here from a run's picks and not from the picker's own word ----
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
const rank = (lens) => { let b = 0; LENSES.forEach((L, k) => { if (Math.abs(Math.log(lens / L)) < Math.abs(Math.log(lens / LENSES[b]))) b = k; }); return b; };
function breaksOf(seq, m, shown) {
  const bad = [], most = shown > 1 ? Math.floor((shown - 1) / 2) + 1 : 0, at = new Map();
  seq.forEach((b, k) => {
    if (k) { const a = seq[k - 1], turn = deg(poseOf(a.shot, 1, a.ctx, m).dir, poseOf(b.shot, 0, b.ctx, m).dir), steps = Math.abs(rank(a.shot.lensTo || a.shot.lens) - rank(b.shot.lens));   // (a shot whose lens changes is left with the one it ends on)
      if (a.shot.kind === 'wide' && b.shot.kind === 'wide') bad.push(`pick ${k}: two wides`);
      if (a.shot.kind === 'close' && b.shot.kind === 'close') bad.push(`pick ${k}: two closes`);
      if (!(turn > 30 || steps >= 2)) bad.push(`pick ${k}: turns ${turn.toFixed(1)} deg, ${steps} lens step(s)`); }
    if (at.has(b.index)) { const others = new Set(seq.slice(at.get(b.index) + 1, k).map((x) => x.index)).size; if (others < most) bad.push(`pick ${k}: "${b.shot.name}" again after ${others} of the others, under ${most}`); }
    at.set(b.index, k);
  });
  return bad;
}
const roll = (table, o = {}) => rollPicks({ table, room: ROOMS[7], cars: CARS, chosen: 2, sun: SUN, seed: 5, picks: 10000, ...o });

test('the made-up tables read with no problems', () => {
  for (const t of [MADE, made(12, 3), made(60, 9)]) assert.deepEqual(checkShots(t.SHOTS), []);
});

for (const [name, n, seed] of [['30 made-up shots', 30, 7], ['12 made-up shots', 12, 3], ['60 made-up shots', 60, 9]]) {
  test(`10,000 picks over ${name}: no cut rule broken and no shot again before most of the others`, () => {
    const table = made(n, seed), R = roll(table), bad = breaksOf(R.seq, measuresOf(ROOMS[7]), n);
    assert.equal(R.seq.length, 10000); assert.deepEqual(bad.slice(0, 8), []); assert.deepEqual([R.early, R.broken], [0, 0]);
  });
}

test('10,000 picks over the table as shipped: no cut rule broken and no shot again before most of the others', () => {
  const R = roll(T), bad = breaksOf(R.seq, measuresOf(ROOMS[7]), T.SHOTS.length);
  assert.equal(R.seq.length, 10000); assert.deepEqual(bad.slice(0, 8), []); assert.deepEqual([R.early, R.broken], [0, 0]);
});

test('the count is not blind: a plain dice roll over the same table breaks every one of the rules', () => {
  const r = lcg(1), ctx = { bay: CARS[2].bay, sun: SUN, car: CARS[2] };
  const seq = [...Array(2000)].map(() => { const index = Math.floor(r() * MADE.SHOTS.length); return { index, shot: MADE.SHOTS[index], car: null, ctx }; });
  const bad = breaksOf(seq, measuresOf(ROOMS[7]), MADE.SHOTS.length).join('\n');
  for (const what of ['two wides', 'two closes', 'lens step', 'again after']) assert.match(bad, new RegExp(what));
});

test('every shot of the table comes up, and what follows a shot is not one fixed shot', () => {
  const R = roll(MADE), after = new Map();
  R.seq.forEach((p, k) => { if (k) { const a = R.seq[k - 1].index; after.set(a, (after.get(a) || new Set()).add(p.index)); } });
  assert.equal(new Set(R.seq.map((p) => p.index)).size, MADE.SHOTS.length);
  assert.ok([...after.values()].every((s) => s.size >= 4), `fewest different shots after one: ${Math.min(...[...after.values()].map((s) => s.size))}`);
});

test('the chosen car comes back: every six car shots in a row hold one of it, though most are of others, and other cars come up too', () => {
  const R = roll(MADE), cars = R.seq.filter((p) => p.shot.family === 'car').map((p) => p.car);
  assert.ok(cars.length > 1000, `${cars.length} car shots`);
  for (let k = 5; k < cars.length; k++) assert.ok(cars.slice(k - 5, k + 1).includes(2), `car shots ${k - 5} to ${k}: ${cars.slice(k - 5, k + 1)}`);
  const own = cars.filter((c) => c === 2).length / cars.length; assert.ok(own < 0.3, `${(100 * own).toFixed(0)} % of the car shots are of the chosen car`);
  assert.equal(new Set(cars).size, CARS.length);
});

test('a subject rests for three shots, no family has three shots running, and no car two car shots running', () => {
  const table = made(60, 9); table.SHOTS.forEach((s, i) => { s.about = `subject ${i % 20}`; });
  const R = roll(table), n = { subject: 0, family: 0, car: 0 }; let car = null;
  R.seq.forEach((p, k) => { const was = R.seq.slice(Math.max(0, k - 3), k);
    if (was.some((q) => q.shot.about === p.shot.about)) n.subject++;
    if (k > 1 && was.slice(-2).every((q) => q.shot.family === p.shot.family)) n.family++;
    if (p.car !== null) { if (p.car === car) n.car++; car = p.car; } });
  assert.deepEqual([n, R.bent], [{ subject: 0, family: 0, car: 0 }, 0]);
});

test('a shot of another family is about no car, and stands by the chosen one', () => {
  const R = roll(MADE, { picks: 300 });
  for (const p of R.seq.filter((q) => q.shot.family !== 'car')) { assert.equal(p.car, null); assert.equal(p.ctx.bay, CARS[2].bay); }
});

test('a car shot stands by the car it is about: its bay, nose and size', () => {
  const R = roll(MADE, { picks: 300 }), away = R.seq.filter((p) => p.shot.family === 'car' && p.car !== 2);
  assert.ok(away.length > 0);
  for (const p of away) { assert.equal(p.ctx.bay, CARS[p.car].bay); assert.deepEqual(p.ctx.car, CARS[p.car]); }
});

test('a shot that needs a place the world does not have is never picked, and every other rule still holds', () => {
  const lost = { ...NEAR, name: 'needs nowhere', needs: ['nowhere'] }, table = made(30, 7, [lost]);
  const R = roll(table, { has: (n) => n !== 'nowhere' }), bad = breaksOf(R.seq, measuresOf(ROOMS[7]), 30);
  assert.equal(R.seq.length, 10000); assert.equal(R.seq.filter((p) => p.shot === lost).length, 0);
  assert.deepEqual(bad.slice(0, 8), []); assert.deepEqual([R.early, R.broken], [0, 0]);
});

test('the same shot is picked once the world has its place', () => {
  const lost = { ...NEAR, name: 'needs somewhere', needs: ['somewhere'] }, R = roll(made(30, 7, [lost]), { picks: 400 });
  assert.ok(R.seq.some((p) => p.shot === lost));
});

test('a shot that asks for more cars than the ring holds is left out, and comes up once it holds them', () => {
  const row = { ...NEAR, name: 'a row of cars', least: 8 }, n = (t) => roll(t, { picks: 400 }).seq.filter((p) => p.shot.name === 'a row of cars').length;
  assert.equal(n(made(30, 7, [row])), 0); assert.ok(n(made(30, 7, [{ ...row, least: 7 }])) > 0);
});

test('the same seed gives the same run, and another seed another', () => {
  const key = (R) => R.seq.map((p) => `${p.index}:${p.car}`).join(' ');
  assert.equal(key(roll(MADE, { picks: 200 })), key(roll(MADE, { picks: 200 })));
  assert.notEqual(key(roll(MADE, { picks: 200 })), key(roll(MADE, { picks: 200, seed: 6 })));
});

// ---- the director ----
test('a mistyped distance names its shot and field, and the idle cameras stay off rather than fly a broken shot', () => {
  const bad = MADE.SHOTS.map((s, i) => (i === 2 ? { ...s, cam: [['room', 0, 'hlaf-3', 1], ['room', 4, 100, 1]] } : s));   // a made-up row, both its points: the shipped table's rows change
  const p = checkShots(bad);
  assert.equal(p.length, 1); assert.match(p[0], /shot 3 .*cam from.*"hlaf-3" is not a distance/);
  const err = console.error; let said = ''; console.error = (m) => { said += m; };
  try { const idle = director({ table: { ...T, SHOTS: bad } }); assert.equal(idle.on, false); idle.start(); assert.equal(run(idle, 1), null); }
  finally { console.error = err; }
  assert.match(said, /idle cameras are off/);
});

test('nothing takes the camera before IDLE_S without input, and the run starts at IDLE_S', () => {
  const idle = director();
  assert.equal(run(idle, T.IDLE_S - 0.5), null);
  assert.notEqual(run(idle, 1), null);
});

test('an input before IDLE_S starts the clock again', () => {
  const idle = director();
  run(idle, T.IDLE_S - 1); idle.input();
  assert.equal(run(idle, T.IDLE_S - 1), null);
});

test('the run eases in from the hub\'s camera: its first frame stands where the hub\'s camera stood, in a shot that starts near it', () => {
  const idle = director({ table: made(30, 7, [NEAR]) }); idle.start();
  const r = idle.frame(FRAME, HUB, 1);
  assert.ok(Math.hypot(...r.pos.map((x, i) => x - HUB.pos[i])) < 0.01, `first frame ${r.pos} vs ${HUB.pos}`);
  const own = poseOf(MADE.SHOTS.concat(NEAR)[idle.state().index], 0, { bay: Math.PI / 2, sun: SUN }, measuresOf(ROOMS[7])).pos;
  assert.ok(Math.hypot(...own.map((x, i) => x - HUB.pos[i])) <= T.CUT_FAR, `the first shot starts ${Math.hypot(...own.map((x, i) => x - HUB.pos[i])).toFixed(1)} m from the hub's camera`);
});

test('with no shot near the hub\'s camera the run cuts in through dark, from the shot\'s own place', () => {
  const far = made(10, 4).SHOTS.filter((s) => s.out).map((s) => ({ ...s, out: false, dip: false })), idle = director({ table: { ...T, SHOTS: far } }); idle.start();
  const r = idle.frame(FRAME, HUB, 1), s = far[idle.state().index];
  assert.deepEqual(r.pos, poseOf(s, 0, { bay: Math.PI / 2, sun: SUN }, measuresOf(ROOMS[7])).pos); assert.ok(r.exposure < 0.05, `exposure ${r.exposure}`);
  assert.ok(run(idle, 1).exposure > 0.99);
});

test('any input glides back to the hub\'s camera and exposure within RETURN_S, then gives the camera back', () => {
  const idle = director(); idle.start(); const at = run(idle, 20);
  idle.input();
  const near = { ...HUB, pos: at.pos.map((x, i) => x + (i === 0 ? 3 : 0)) };   // a hub pose within CUT_FAR
  let r = null, n = 0;
  while (n < Math.ceil(T.RETURN_S / FRAME) + 1) { r = idle.frame(FRAME, near, 1); n++; if (idle.state().state === 'wait') break; }
  assert.equal(idle.state().state, 'wait', `still ${idle.state().state} after ${n} frames`);
  assert.ok(n * FRAME <= T.RETURN_S + FRAME, `took ${(n * FRAME).toFixed(3)} s`);
  assert.deepEqual(r.pos, near.pos); assert.equal(r.exposure, 1);
  assert.equal(idle.frame(FRAME, near, 1), null);
});

test('a return from further than CUT_FAR cuts in one frame', () => {
  const idle = director(); idle.start(); run(idle, 20);
  idle.input();
  const far = { ...HUB, pos: [5000, 2, 5000] };
  const r = idle.frame(FRAME, far, 1);
  assert.deepEqual(r.pos, far.pos); assert.equal(idle.state().state, 'wait');
});

test('under reduced motion, or in a world with no room measures, the run never starts', () => {
  for (const idle of [director({ reduced: () => true }), director({ room: () => null })]) { idle.start(); assert.equal(run(idle, T.IDLE_S + 5), null); }
});

test('ten minutes of the director break no rule and pass no shot over', () => {
  const idle = director(); idle.start(); run(idle, 600);
  const st = idle.state();
  assert.ok(st.picks > 70, `${st.picks} shots`); assert.deepEqual([st.early, st.broken, st.swapped], [0, 0, 0]);
});

test('a cut into a shot that asks a dip goes through dark, and a cut into one that does not stays lit', () => {
  const idle = director(), low = []; idle.start(); let was = -1, dark = 1;
  run(idle, 300, HUB, 1, (r, st) => { if (st.picks !== was) { if (was >= 0) low.push({ dip: !!MADE.SHOTS[st.index].dip, dark }); was = st.picks; dark = 1; } if (st.t > 1) dark = Math.min(dark, r.exposure); });
  const dips = low.filter((x) => x.dip), cuts = low.filter((x) => !x.dip);
  assert.ok(dips.length > 3 && cuts.length > 3, `${dips.length} dips, ${cuts.length} plain cuts`);
  assert.ok(dips.every((x) => x.dark < 0.05), `darkest before a dip: ${Math.max(...dips.map((x) => x.dark))}`); assert.ok(cuts.every((x) => x.dark === 1));
});

test('state().shot counts the shots shown and starts again at the table\'s length', () => {
  const idle = director({ table: made(10, 4) }), seen = []; idle.start();
  run(idle, 100, HUB, 1, (r, st) => { if (seen[seen.length - 1] !== st.shot) seen.push(st.shot); });
  assert.deepEqual(seen.slice(0, 12), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1]);
});

test('a run goes on from what the runs before it showed: no shot again before most of the others, over twenty short runs', () => {
  const idle = director(), seen = []; let was = -1;
  for (let k = 0; k < 20; k++) { idle.start(); was = -1; run(idle, 25, HUB, 1, (r, st) => { if (st.picks !== was) { was = st.picks; seen.push(st.index); } }); idle.input(); run(idle, T.RETURN_S + 0.1); assert.equal(idle.state().state, 'wait'); }
  assert.ok(seen.length > 60, `${seen.length} shots`);
  seen.forEach((i, k) => { const at = seen.lastIndexOf(i, k - 1); if (k && at >= 0) assert.ok(new Set(seen.slice(at + 1, k)).size >= 15, `shot ${i} again after ${new Set(seen.slice(at + 1, k)).size} others`); });
});

test('start(seed) makes a run repeatable', () => {
  const rows = (seed) => { const idle = director({ seed: undefined }), seen = []; idle.start(seed); run(idle, 120, HUB, 1, (r, st) => { if (seen[seen.length - 1] !== st.index) seen.push(st.index); }); return seen.join(' '); };
  assert.equal(rows(42), rows(42)); assert.notEqual(rows(42), rows(43));
});

// ---- one ahead: the stage ----
const stageOf = (o = {}) => { const log = [], made = new Map(), S = { log, made,
  has: () => true, ready: () => true,
  make(p) { log.push(['make', p.index, p.car]); made.set(p, (made.get(p) || 0) + 1); },
  show(p) { log.push(['show', p ? p.index : null, p ? p.car : null]); },
  drop(p) { log.push(['drop', p.index, p.car]); made.set(p, (made.get(p) || 0) - 1); }, ...o }; return S; };
const CARS_API = { chosen: () => 2, others: () => [0, 1, 3, 4, 5, 6], at: (i) => CARS[i] };

test('the next shot is picked and handed to the stage as the one before it starts, a whole shot ahead of its cut', () => {
  const S = stageOf(), idle = director({ stage: S, cars: CARS_API }); idle.start(); idle.frame(FRAME, HUB, 1);
  const st = idle.state(), makes = S.log.filter((e) => e[0] === 'make').map((e) => e[1]);
  assert.deepEqual(makes, [st.index, st.next]); assert.notEqual(st.next, -1);
});

test('a shot is shown to the stage at its own cut, with the car it is about', () => {
  const S = stageOf(), idle = director({ stage: S, cars: CARS_API }), cuts = []; idle.start(); let was = -1;
  run(idle, 200, HUB, 1, (r, st) => { if (st.picks !== was) { was = st.picks; cuts.push([st.index, st.car]); } });
  assert.deepEqual(S.log.filter((e) => e[0] === 'show').map((e) => [e[1], e[2]]), cuts);
  assert.ok(cuts.some((c) => c[1] !== null && c[1] !== 2), 'a car that is not the chosen one was shown');
});

test('a shot that is not ready in time is passed over for one that is, and is never on screen', () => {
  const slow = (p) => p.car !== null && p.car !== 2, S = stageOf({ ready: (p) => !slow(p) }), idle = director({ stage: S, cars: CARS_API }), cars = new Set(); idle.start();
  run(idle, 600, HUB, 1, (r, st) => cars.add(st.car));
  const st = idle.state();
  assert.ok(st.swapped > 5, `${st.swapped} passed over`); assert.deepEqual([...cars].filter((c) => c !== null), [2]); assert.ok(slow(st.late), `the last passed over: ${JSON.stringify(st.late)}`);
  assert.deepEqual([st.early, st.broken], [0, 0]);
});

test('no outdoor shot is shown while the places outside are still coming in, and they are shown again once all of them stand', () => {
  for (const table of [MADE, T]) { let inYet = false; const S = stageOf({ landIn: () => inYet }), idle = director({ stage: S, cars: CARS_API, table }), out = []; idle.start();
    const look = (r, st) => { if (st.index >= 0) out.push(!!table.SHOTS[st.index].out); };
    run(idle, 90, HUB, 1, look); assert.ok(out.length && !out.includes(true), 'an outdoor shot before the land was in'); assert.deepEqual([idle.state().early, idle.state().broken], [0, 0]);
    inYet = true; out.length = 0; run(idle, 60, HUB, 1, look); assert.ok(out.includes(true), 'none after it'); }
});

test('everything the stage made is dropped once: a shot at its end, a passed-over one at once, the rest at an input', () => {
  const slow = (p) => p.car === 4, S = stageOf({ ready: (p) => !slow(p) }), idle = director({ stage: S, cars: CARS_API }); idle.start();
  run(idle, 300); idle.input();
  assert.ok(S.made.size > 30); assert.deepEqual([...S.made.values()].filter((n) => n !== 0), []);
  assert.deepEqual(S.log[S.log.length - 3], ['show', null, null]);
});

test('with nothing ready the shot holds its last frame, then the camera goes back', () => {
  let open = true; const S = stageOf({ ready: () => open }), idle = director({ stage: S }); idle.start(); idle.frame(FRAME, HUB, 1); open = false;
  const s = MADE.SHOTS[idle.state().index], end = poseOf(s, 1, { bay: Math.PI / 2, sun: SUN }, measuresOf(ROOMS[7])).pos;
  const held = run(idle, s.dur + 1.5); assert.equal(idle.state().state, 'run'); assert.deepEqual(held.pos, end);
  run(idle, 3); assert.notEqual(idle.state().state, 'run');
});

test('a car\'s nose is asked for when its shot is picked, for the moment of its cut, and not again while the shot plays', () => {
  const asks = [], cars = { ...CARS_API, at: (i, ahead) => { asks.push(ahead); return CARS[i]; } }, idle = director({ cars }); idle.start(); idle.frame(FRAME, HUB, 1);
  const s = MADE.SHOTS[idle.state().index]; run(idle, 1.5); const n = asks.length;   // (by then the list is written, a shot a frame)
  assert.ok(asks.some((a) => Math.abs(a - s.dur) < 0.05), `asked for ${[...new Set(asks.map((a) => +a.toFixed(2)))]} s ahead, the shot runs ${s.dur} s`);
  run(idle, s.dur - 2.5); assert.equal(asks.length, n);
});

// ---- the run written ahead ----
const shownBy = (idle, secs) => { const out = []; let was = -1; run(idle, secs, HUB, 1, (r, st) => { if (st.state === 'run' && st.picks !== was) { was = st.picks; out.push(st.name); } }); return out; };
test('the coming shots are known from the opening on, eight of them, and come as they were told', () => {
  for (let seed = 1; seed < 12; seed++) { const idle = director({ table: T, cars: CARS_API, seed }); run(idle, 1); const told = idle.coming(8); assert.equal(told.length, 8); assert.equal(new Set(told).size, 8); idle.start(); assert.deepEqual(shownBy(idle, 90).slice(0, 8), told, `seed ${seed}`); run(idle, 1); assert.equal(idle.coming(8).length, 8); }
});
test('another run at every opening', () => { const all = new Set(); for (let seed = 1; seed <= 20; seed++) { const idle = director({ table: T, cars: CARS_API, seed }); run(idle, 1); all.add(idle.coming(8).join('|')); } assert.equal(all.size, 20); });
test('the runs written ahead show each shot as often as any other, and break no rule', () => {
  const idle = director({ table: T, cars: CARS_API, seed: 3 }), n = new Map(); idle.start(); for (const s of shownBy(idle, 3600 * 5)) n.set(s, (n.get(s) || 0) + 1); const st = idle.state(), all = T.SHOTS.map((s) => n.get(s.name) || 0), mean = all.reduce((a, b) => a + b) / all.length;
  assert.deepEqual([st.early, st.broken, st.swapped], [0, 0, 0]); T.SHOTS.forEach((s, i) => assert.ok(all[i] > mean * 0.6 && all[i] < mean * 1.6, `${s.name}: ${all[i]} times, the others ${mean.toFixed(1)}`));
});
test('another car chosen while the hub stands: the list is written again, says so once, and keeps what still fits', () => {
  let chosen = 2, said = 0; const idle = director({ table: T, stage: { rewritten: () => said++ }, cars: { chosen: () => chosen, others: () => [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== chosen), at: (i) => CARS[i] } }); run(idle, 2); const was = idle.coming(8); assert.equal(said, 0);
  chosen = 5; run(idle, 2); const now = idle.coming(8); assert.equal(said, 1); assert.equal(now.length, 8); assert.ok(now.some((x) => was.includes(x)), 'nothing was kept'); idle.start(); assert.deepEqual(shownBy(idle, 40).slice(0, 4), now.slice(0, 4)); assert.equal(said, 1, 'a shot shown is no change');
});
test('no shot is cut to before what it shows stands; the run begins with such as do, and one passed over is still to come', () => {
  const outer = new Set(T.SHOTS.filter((s) => s.out).map((s) => s.name)); let up = false; const idle = director({ table: T, cars: CARS_API, stage: { stands: (n) => up || !outer.has(n) } }); run(idle, 1); assert.ok(idle.coming(3).every((n) => !outer.has(n)), 'it begins inside'); assert.ok(idle.coming(8).some((n) => outer.has(n)), 'none outside is asked for'); idle.start();
  const early = shownBy(idle, 120); assert.ok(early.length > 10); assert.deepEqual(early.filter((n) => outer.has(n)), []); assert.deepEqual([idle.state().early, idle.state().broken], [0, 0]); up = true; assert.ok(shownBy(idle, 90).some((n) => outer.has(n)), 'and never one after it');
});
test('the first shot of a run that need not stand yet is one with few places, where there is one', () => { const some = new Set(T.SHOTS.filter((s, i) => i % 3 === 0).map((s) => s.name)); let hits = 0; for (let seed = 1; seed <= 12; seed++) { const idle = director({ table: T, cars: CARS_API, seed, stage: { few: (n) => some.has(n) } }); run(idle, 2); if (some.has(idle.coming(4)[3])) hits++; } assert.ok(hits >= 11, `${hits} of 12`); const none = director({ table: T, cars: CARS_API, stage: { few: () => false } }); run(none, 2); assert.equal(none.coming(99).length, 60); });
test('of the eight shots to come more than two in five stay when another car is chosen, over thirty openings (a car shot hangs on which car it is about)', () => { let kept = 0; for (let seed = 1; seed <= 30; seed++) { let chosen = 2; const idle = director({ table: T, seed, cars: { chosen: () => chosen, others: () => [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== chosen), at: (i) => CARS[i] } }); run(idle, 2); const was = idle.coming(8); assert.equal(was.length, 8); chosen = 5; run(idle, 2); kept += idle.coming(8).filter((x) => was.includes(x)).length; } assert.ok(kept > 0.4 * 240, `${kept} of 240`); });
test('a run that was ended goes on with what it had not shown', () => { const idle = director({ table: T, cars: CARS_API }); idle.start(); run(idle, 20); const left = idle.coming(8); idle.input(); run(idle, T.RETURN_S + 1); const now = idle.coming(8); assert.ok(now.filter((n) => left.includes(n)).length >= 4, `kept ${now.filter((n) => left.includes(n)).length} of 8`); });
test('the list is written a shot a frame, never all at once', () => { const idle = director({ table: T, cars: CARS_API }), n = []; for (let k = 0; k < 90; k++) { idle.frame(FRAME, HUB, 1); n.push(idle.coming(99).length); } for (let k = 1; k < n.length; k++) assert.ok(n[k] - n[k - 1] <= 1, n.join(' ')); assert.equal(n[n.length - 1], 60, 'a whole run'); });

// ---- every car turns ----
test('every car turns on evenly through every cut of an idle run, into and out of its own shots, and a car shot is placed by where its nose is at the cut', () => {
  const slots = CARS.map((c, i) => ({ angle: i * 0.9, turn: { rotation: { y: 0 } }, sg: { position: { x: 30 * Math.cos(c.bay), z: 30 * Math.sin(c.bay) }, rotation: { y: 0.3 * i } }, size: { len: 4.6, wid: 1.9, hgt: 1.2, fwd: 1 } }));
  const tables = createTables({ slots, chosen: () => 2, turner: createTurn() }), shown = [], of = new Set(); let cuts = 0;
  const stage = { show: (p) => { cuts++; if (p && p.car !== null) shown.push(p); } };
  const idle = director({ table: T, stage, cars: { chosen: () => 2, others: () => [0, 1, 3, 4, 5, 6], at: tables.at } }); idle.start(5);
  let now = 0; const was = slots.map((s) => s.angle);
  for (let k = 0; k < 60 * 60 * 6; k++) { now += 1000 * FRAME; tables.step(FRAME, now); idle.frame(FRAME, HUB, 1);
    slots.forEach((s, i) => { const by = s.turn.rotation.y - was[i]; if (k && Math.abs(by - TURN.BASE * FRAME) > 1e-9) assert.fail(`car ${i} turned ${by} rad in frame ${k}, not ${TURN.BASE * FRAME}`); was[i] = s.turn.rotation.y; });
    for (const p of shown.splice(0)) { of.add(p.car); const off = p.ctx.car.nose - tables.at(p.car).nose; assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.02, `${p.shot.name}: placed ${off.toFixed(3)} rad off the nose of car ${p.car}`); } }
  assert.ok(cuts > 30 && of.has(2) && of.size > 2, `${cuts} cuts, cars ${[...of]}`);
});

// ---- a picture of the screen ----
test('Print Screen and the Windows key are no input; every other key, a move, a press and the wheel are', () => {
  for (const key of ['PrintScreen', 'Meta']) assert.equal(isInput({ type: 'keydown', key }), false, key);
  for (const key of ['a', 'Shift', 'Escape', 'F7', undefined]) assert.equal(isInput({ type: 'keydown', key }), true, String(key));
  for (const type of ['pointermove', 'pointerdown', 'wheel']) assert.equal(isInput({ type }), true, type);
});

// ---- from one opening to the next ----
const storeOf = (text = null) => { const s = { text, get: () => s.text, set: (t) => { s.text = t; } }; return s; };
const names = (idle, shots) => { const out = []; let was = -1; for (let k = 0; k < 60 * 60 * 10 && out.length < shots; k++) { idle.frame(FRAME, HUB, 1); const st = idle.state(); if (st.state === 'run' && st.picks !== was) { was = st.picks; out.push(st.name); } } return out; };
const opening = (kept, seed, o = {}) => director({ table: { ...T, IDLE_S: 0.1 }, cars: CARS_API, kept, seed, ...o });
test('no seventeen shots in a row hold one twice, over five openings of the hub with six shots each', () => {
  for (let run1 = 0; run1 < 8; run1++) { const kept = storeOf(), all = []; for (let k = 0; k < 5; k++) all.push(...names(opening(kept, 100 * run1 + k), 6));
    assert.equal(all.length, 30); all.forEach((n, i) => assert.ok(!all.slice(Math.max(0, i - 16), i).includes(n), `"${n}" again within seventeen (shot ${i + 1}, run ${run1})`)); }
});
test('while the places outside are still coming in, only the shots inside can be shown, and one comes again only after most of those that can', () => {
  const can = T.SHOTS.filter((s) => !s.out).length, least = Math.floor(can * 0.5);   // (what the picker itself holds to: half of the others first)
  for (let run1 = 0; run1 < 8; run1++) { const kept = storeOf(), all = []; for (let k = 0; k < 5; k++) all.push(...names(opening(kept, 100 * run1 + k, { stage: { landIn: () => false } }), 6));
    all.forEach((n, i) => assert.ok(!all.slice(Math.max(0, i - least), i).includes(n), `"${n}" again within ${least} of the ${can} (shot ${i + 1}, run ${run1})`)); }
});
test('a store that is shut, broken or full of something else changes nothing but the memory', () => {
  const shut = { get() { throw new Error('shut'); }, set() { throw new Error('shut'); } }, warn = console.warn; console.warn = () => {};
  try { for (const kept of [null, shut, storeOf('{"not": "a list"}'), storeOf('[1, null, "no such shot"]'), storeOf('not json')]) assert.equal(new Set(names(opening(kept, 3), 12)).size, 12); } finally { console.warn = warn; }
});

// ---- what a shot is to show ----
test('a shot that comes in through dark stays dark, at its first frame, until all it is to show is there, and no longer than a second', () => {
  const far = { ...T, SHOTS: T.SHOTS.filter((s) => s.out && s.dip) };
  for (const [whole, least, most] of [[(n) => n > 20, 20 * FRAME, 24 * FRAME], [() => false, 0.95, 1.05]]) { let asked = 0; const idle = director({ table: far, cars: CARS_API, stage: { whole: () => whole(++asked) } }); idle.start(4); let black = 0, first = null;
    for (let k = 0; k < 400; k++) { const r = idle.frame(FRAME, HUB, 1); if (r.exposure > 0) break; black += FRAME; if (!first) first = r.pos; assert.deepEqual(r.pos, first); }
    assert.ok(black >= least && black <= most, `dark for ${black.toFixed(2)} s`); }
});
test('a shot out on the land draws from its own clear air on, and the hub\'s camera and the shots inside from the lens\'s', () => {
  const idle = director({ table: T, cars: CARS_API }); idle.start(6); let far = 0, close = 0;
  for (let k = 0; k < 60 * 200; k++) { const r = idle.frame(FRAME, HUB, 1), s = T.SHOTS[idle.state().index]; if (s.out && s.dip) { far++; assert.equal(r.near, s.air * 0.7, s.name); } else { close++; assert.equal(r.near, undefined, s.name); } }
  assert.ok(far > 100 && close > 100); idle.input(); assert.equal(idle.frame(FRAME, HUB, 1).near, undefined);
});

// ---- the rare ones: the shots from outside ----
const outside = (s) => ['hub', 'world'].includes(s.family);
test('with rare ones from outside, about one shot in a hundred is from outside, wherever a run stands', () => {
  for (const seed of [1, 2, 3]) { const R = roll(SHIPPED, { seed }), at = R.seq.map((p, k) => (outside(p.shot) ? k : -1)).filter((k) => k >= 0);
    assert.ok(at.length > 60 && at.length < 140, `${at.length} of 10,000`); assert.ok(at[0] > 0, 'never the first of a run'); }
});
test('with rare ones from outside, no cut rule is broken, and an inside shot comes again only after most of the inside ones', () => {
  const R = roll(SHIPPED), inside = SHIPPED.SHOTS.filter((s) => HOLDS(s) && !outside(s)).length, bad = breaksOf(R.seq, measuresOf(ROOMS[7]), inside);
  assert.deepEqual(bad.slice(0, 8), []); assert.deepEqual([R.early, R.broken], [0, 0]);
});
test('with rare ones from outside, every inside shot has its turns, and different ones come from outside', () => {
  const R = roll(SHIPPED), n = new Map(); for (const p of R.seq) n.set(p.shot, (n.get(p.shot) || 0) + 1);
  const ins = SHIPPED.SHOTS.filter((s) => HOLDS(s) && !outside(s)), mean = 9900 / ins.length;
  for (const s of ins) assert.ok(n.get(s) > mean * 0.5 && n.get(s) < mean * 1.6, `${s.name}: ${n.get(s)} times, the others ${mean.toFixed(0)}`);
  assert.ok(SHIPPED.SHOTS.filter((s) => outside(s) && n.get(s)).length > 9);
});
test('with rare ones from outside, the director run by the hour keeps to it, and a run begins inside', () => {
  let out = 0, all = 0; for (let seed = 1; seed <= 4; seed++) { const idle = director({ table: SHIPPED, cars: CARS_API, seed }); idle.start(); const seen = shownBy(idle, 3600), st = idle.state(); assert.deepEqual([st.early, st.broken, st.swapped], [0, 0, 0]);
    const o = seen.map((x) => outside(SHIPPED.SHOTS.find((s) => s.name === x))); assert.equal(o[0], false); out += o.filter(Boolean).length; all += o.length; }
  assert.ok(all > 1500 && out > 3 && out < 40, `${out} of ${all}`);
});
test('with nothing inside ready the hub\'s camera stands: no shot from outside steps in', () => {
  const ins = new Set(SHIPPED.SHOTS.filter((s) => !outside(s)).map((s) => s.name)), idle = director({ table: SHIPPED, cars: CARS_API, stage: { stands: (n) => !ins.has(n) } }); idle.start(); run(idle, 60); assert.equal(idle.state().state, 'wait');
});

// ---- the table that ships ----
test('as shipped, no cut rule is broken, no shot comes again before half of the others, and each has its turns', () => {
  const R = roll(TABLE), can = TABLE.SHOTS.filter(HOLDS), n = new Map(); for (const p of R.seq) n.set(p.shot, (n.get(p.shot) || 0) + 1);
  assert.deepEqual(breaksOf(R.seq, measuresOf(ROOMS[7]), can.length).slice(0, 8), []); assert.deepEqual([R.early, R.broken], [0, 0]);
  const mean = R.seq.length / can.length; for (const s of can) assert.ok(n.get(s) > mean * 0.4 && n.get(s) < mean * 1.8, `${s.name}: ${n.get(s)} times, the others ${mean.toFixed(0)}`);
});
test('as shipped, while nothing out on the land stands yet, the cameras show as many different shots as ever, and the chosen car first', () => {
  for (const seed of [1, 2, 3, 4]) { const idle = director({ table: TABLE, cars: CARS_API, seed, stage: { stands: () => false, landIn: () => false } }); idle.start(); const own = []; let was = -1;
    run(idle, 8 * 15, HUB, 1, (r, st) => { if (st.state === 'run' && st.picks !== was) { was = st.picks; own.push([st.name, st.car]); } });
    const n = own.map((x) => x[0]), one = own.filter((x) => x[1] !== null); assert.ok(n.length >= 13, `${n.length} shots in two minutes`); assert.equal(new Set(n).size, n.length, n.join(', ')); assert.ok(one.length >= 5, `${one.length} of one car`); assert.equal(one[0][1], CARS_API.chosen()); }
});
