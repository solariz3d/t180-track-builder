// app/home/world/idlecam.js: THE IDLE DIRECTOR, the Showroom's idle cameras run over the hub's camera, with no DOM and no GPU.
// node --test app/test/world-idlecam.test.js. The shot table and the idle time are idleshots.js; where a shot's camera stands is idleplace.js.
//
// The core (world.js) hears every input on window, in the capture phase and passive, so it swallows nothing, and calls input(); its go() calls it
// too, so a car chosen anywhere ends the run. Each frame, after the world has placed its own camera, the core hands frame() that pose; frame()
// returns null while the hub's camera stands, or the pose to draw in its place:
//   wait   the idle clock runs (only while the world is drawn: the core's tick); at IDLE_S it starts, unless the world has no room measures
//          (W.solar: the Showroom alone has the shots) or reduced motion is asked for
//   run    an ease from the hub's camera into the first shot over ENTRY_S, then shot after shot IN NO FIXED ORDER (the picker, below), hard cuts,
//          a dip through dark where the incoming shot asks
//   back   any input: from the pose drawn to the hub's camera over RETURN_S, the exposure with it (a cut when more than CUT_FAR away), then wait
// A pose is { pos: [x, y, z], dir: [x, y, z] (unit), fov (vertical, deg) }, plus the exposure (the renderer's toneMappingExposure).
//
// THE PICKER holds the cut rules on every pick: never two wides or two closes in a row; each cut turns the view more than
// TURN_DEG or moves LENS_STEPS lenses; no shot again until more than half of the others have shown; a shot whose `needs` names a place the world
// does not have is left out, with no error and no wait, and so is one that asks for more cars (`least`) than the ring holds. A shot of family 'car' is about one car: the chosen one at least once in OWN_EVERY car
// shots, and first of all after it changed, else another car of the ring. The chosen car itself never changes.
// Those never bend for what follows, which holds wherever something else is left (`bent` counts where nothing was): not a subject (`about`; a shot without
// one is its own) that any of the last SUBJECTS shots had; not a third shot of one family running; not the same car in two car shots running, in a ring
// of 3 or more (a shot taken in place of one that is not ready may show the chosen car again, once SUBJECTS shots have passed).
// IT REMEMBERS: one picker serves every run for as long as the world stands, so a run goes on from what the runs before it showed; and what was shown is kept (`kept`), so the
// next opening of the hub goes on from there too. The first shot is near the
// hub's camera and not lately shown; else any that is not lately shown, in through dark; else any at all.
// THE RUN IS WRITTEN AHEAD: from the opening on there is a list of the AHEAD shots to come, made by the picker's own rules as if each had been shown, so that whoever loads what they show knows it long before
// (coming(n), areas/shows.json). It is another list at every opening. It is written one shot a frame. What was not shown is fitted again after a change: another car chosen, another car standing, day turned night,
// a run ended or a shot passed over; what still follows by the rules stays in it, in its order, the rest is written anew, and the stage is told (rewritten). A run begins near the hub's camera, and
// its first FIRST shots are such as stand already.
// ONE AHEAD: as a shot starts the next is taken from the list and the stage is told to make it ready; DIP_S / 2 before the cut it must be ready, or another
// shot that is ready now is shown in its place, one of the list where one may follow, and it waits for the cut after (once). Nothing ready at all: the shot holds its last frame, and after HOLD_S the camera goes back.
//
//   const idle = createIdle({ room, bay, sun, night, reduced, table, cars, stage, seed })
//     room()     the room's measures (W.solar.info()) or null       sun()  the sun's azimuth (rad) or null
//     night()    true at night (the shots' evNight)                   reduced() true under reduced motion       table  idleshots.js's api (default)
//     cars       { chosen() -> slot, others() -> the other slots that hold a car, at(slot, ahead) -> { bay, nose, len, wid, hgt } }: a car's bay
//                and the way its nose points (rad, as atan2(z, x)) `ahead` seconds from now, its length, width and height (m).
//                Left out: one car at bay() (the tests')
//     stage      what the world does for a pick { index, shot, car (a slot, or null), needs, ctx, mid (its pose half way) }; left out, everything is always ready:
//                  has(name)    the world has this place          make(pick)   start making it ready: its car's full pictures and both its lit
//                  ready(pick)  ready now; starts nothing                      forms, its areas' close versions. (The list of what the shot can
//                  show(pick)   on screen from this frame, its car lit;        see belongs here too, when there is one.)
//                               null: the hub's own again          drop(pick)   done with, shown or not: what was made for it alone is let go
//                  whole()      all that the shot now shown is to show is there: a shot that came in through dark stays dark until then, SETTLE_S at most
//                  stands(name) what the shot of this name shows stands, all of it: no cut to it before, but for a shot of a family in the table's FREE. Left out, landIn() answers for the shots outside
//                  few(name)    does the shot show few places: the first of a run that need not stand yet is such a one, so that it stands soon
//                  rewritten()  what was not shown yet has been written anew: ask coming(n) again
//                  landIn()     every place outside stands: no outdoor shot before it, or a place would appear in the middle of one
//     kept       where the shots shown are kept between one opening and the next: { get() -> text or null, set(text) }: their names, the latest last. Left out, or not to be read or
//                written: nothing is remembered past this opening, and nothing breaks
//     seed       a number: the same seed gives the same runs
//   idle.input()                     an input: the clock starts again, or the run glides back
//   idle.frame(dt, hub, exposure)    -> null, or { pos, dir, fov, exposure } and, for a shot out on the land, near: how near the camera begins to draw (m)
//   isInput(event)                   does this event of the window count as input? A picture taken of the screen does not
//   idle.coming(n)                   the names of the next n shots, in order, without the one on screen; fewer while the list is being written ([] before there is one, or where there are no runs)
//   idle.start(seed)                 the harness's: the run starts on the next frame, whatever the clock says; with a number, from that seed and
//                                    with nothing remembered, so that it repeats
//   idle.state()                     { state, shot, t, clock, index, name, car, next, picks, swapped, late, early, broken, bent, seed }: shot counts the shots
//                                    shown this run, modulo the table's length, and picks, early, broken and bent are this run's too; index is the
//                                    table's row; swapped counts the picks passed over as not ready, and late is the last of them { index, name, car };
//                                    seed is the one the memory began from
//   createPicker, rollPicks, cutBreaks, LENSES: the picker alone, for the tests and for a table's own check
(function () {
'use strict';

const { checkShots, poseOf, ridden, measuresOf } = typeof module !== 'undefined' && module.exports ? require('./idleplace.js') : window.T180IdlePlace;
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const lerp = (a, b, w) => a + (b - a) * w;
const blend = (p, q, w) => ({ pos: p.pos.map((x, i) => lerp(x, q.pos[i], w)), dir: unit(p.dir.map((x, i) => lerp(x, q.dir[i], w))), fov: lerp(p.fov, q.fov, w) });
const ease = (w) => (w <= 0 ? 0 : w >= 1 ? 1 : w * w * (3 - 2 * w));

// ---- the picker ----
const LENSES = [24, 28, 35, 40, 50, 85, 135];   // the lenses "two lenses" is counted on; another lens counts as the nearest of these
const TURN_DEG = 30, LENS_STEPS = 2;            // a cut turns the view more than this, or moves this many lenses
const OWN_EVERY = 6, OWN_SHARE = 0.1;           // the chosen car: at least one car shot in this many; else by this chance
const LEADS = 3;                                // a pick leaves this many good cuts after it, where one does
const DRAWS = 3;                                // shots drawn for one pick (longer, below): with 1 the rarest came half as often as the rest, with 3 at least seven tenths as often
const SUBJECTS = 3;                             // a subject rests for this many shots
const AHEAD = 60, FIRST = 3;                    // shots written ahead: a quarter of an hour, which is a whole run and nearly every shot there is; of a run's first shots, how many are such as stand when they are written
const HOLD_S = 3;                               // s a shot may hold its last frame with nothing ready before the camera goes back
const SETTLE_S = 1;                             // s: the longest a shot stays dark for what has not come yet
const NEAR = 0.7;                               // of a shot's clear air, how near the camera begins to draw: the picture's corners are 1.32 times as far off as its middle at 24 mm
const rankOf = (lens) => LENSES.reduce((b, L, k) => (Math.abs(Math.log(lens / L)) < Math.abs(Math.log(lens / LENSES[b])) ? k : b), 0);
const degBetween = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const needsOf = (s) => (Array.isArray(s.needs) ? s.needs : []);

// what a cut from pick a to pick b breaks, by name (an empty list: a good cut). dirOf(pick, u): the way its camera looks at u (0 first frame, 1 last)
function cutBreaks(a, b, dirOf) {
  const bad = [], p = a.shot, q = b.shot;
  if (p.kind === 'wide' && q.kind === 'wide') bad.push('two wides');
  if (p.kind === 'close' && q.kind === 'close') bad.push('two closes');
  if (Math.abs(rankOf(p.lensTo || p.lens) - rankOf(q.lens)) < LENS_STEPS && !(degBetween(dirOf(a, 1), dirOf(b, 0)) > TURN_DEG)) bad.push('no turn');
  return bad;
}

//   const p = createPicker({ shots, seed, has, cars, dirOf, shown, rare })     rare: the table's RARE; a shot of its families comes once in `every`, and only by a good cut. cars() -> { chosen, others }. shown: the names of the shots shown before this one was made, the latest last
//   p.next(prev, { only, own, fresh }) -> a pick { index, shot, car, needs }, or null when nothing can be shown. prev: the pick on screen (null: the
//                                 first of a run). only(pick): leave out the picks it refuses; own: a car shot is about the chosen car; fresh: null
//                                 rather than a shot lately shown. It counts nothing as shown
//   p.took(pick)                  the pick is the one shown next: it counts
//   p.accepts(prev, pick)         may this pick, made earlier, still follow prev: no rule broken, and nothing too soon
//   p.fork(seed)                  another picker that goes on from here, by itself
//   p.order()                     the names of all the shots shown, each once, the latest last
//   p.stats()                     { picks, early (shown before most of the others had), broken (a cut rule broken: nothing else could be shown),
//                                 bent (a subject, a family or a car too soon: nothing else could be shown) }
function createPicker({ shots, seed = 1, has = () => true, cars = () => ({ chosen: 0, others: [] }), dirOf, shown = [], rare = null, as = null }) {   // as: fork's
  const seldom = (i) => !!rare && rare.families.includes(shots[i].family);
  const rnd = rng(seed), last = as ? [...as.last] : shots.map(() => -1), one = (list) => list[Math.floor(rnd() * list.length)];
  const recent = as ? [...as.recent] : [];   // the last SUBJECTS shots shown, the newest first: { about, family, car }
  let picks = 0, early = 0, broken = 0, bent = 0, away = as ? as.away : 0, lastCar = as ? as.lastCar : null, own0 = as ? as.own0 : null;
  // the shots shown before count as shown, though not among this picker's own picks; a name the table no longer has is passed over
  let turn = as ? as.turn : 0; for (const name of shown) { const i = shots.findIndex((s) => s.name === name); if (i < 0) continue; last[i] = turn++; recent.unshift({ about: shots[i].about, family: shots[i].family, car: null }); recent.length = Math.min(recent.length, SUBJECTS); }
  const since = (i) => { if (last[i] < 0) return Infinity; let n = 0; for (let j = 0; j < last.length; j++) if (j !== i && last[j] > last[i]) n++; return n; };   // the other shots shown since shot i was
  const oldest = (list) => { let best = [], top = -1; for (const x of list) { const n = since(x.index); if (n > top) { top = n; best = [x]; } else if (n === top) best.push(x); } return one(best); };
  // of DRAWS drawn by chance the one shown longest ago: a shot that few others can be cut to is passed over often, and by chance alone it would come half as often as the rest
  const longer = (list) => { let x = one(list); for (let k = 1; k < DRAWS; k++) { const y = one(list); if (since(y.index) > since(x.index)) x = y; } return x; };
  const soon = (x, many) => (x.shot.about !== undefined && recent.some((r) => r.about === x.shot.about))
    || (x.shot.family !== undefined && recent.length > 1 && recent[0].family === x.shot.family && recent[1].family === x.shot.family)
    || (many && x.car !== null && x.car === lastCar && recent.some((r) => r.car === lastCar));   // (only `own` can ask for lastCar again: next() gives no other shot that car)
  function now() {   // the cars, and the shots that can be had
    const c = cars(), others = c.others.filter((i) => i !== c.chosen), many = others.length > 1, bag = [];
    for (let i = 0; i < shots.length; i++) if (needsOf(shots[i]).every((n) => has(n)) && !(shots[i].least > 1 + others.length)) bag.push(i);
    const often = bag.filter((i) => !seldom(i)).length;   // the shots that take turns: a rare one does not count among them
    return { c, others, many, bag, most: often > 1 ? Math.floor((often - 1) / 2) + 1 : 0, due: c.chosen !== own0 || away >= OWN_EVERY - 1 };   // most: more than half of the others. due: the chosen car's turn
  }
  function accepts(prev, x) {
    const { c, others, many, bag, most, due } = now();
    if (!bag.includes(x.index) || since(x.index) < most || soon(x, many) || (x.car !== null && x.car !== c.chosen && (due || !others.includes(x.car)))) return false;
    return !prev || (x.index !== prev.index && !cutBreaks(prev, x, dirOf).length);
  }
  function next(prev, { only = null, own = false, fresh: newOnly = false } = {}) {
    const { c, others, many, bag, most, due } = now(), rest3 = many && lastCar === c.chosen;   // rest3: the chosen car had the last car shot
    const car = own || !others.length || due || (!rest3 && rnd() < OWN_SHARE) ? c.chosen : one(many ? others.filter((i) => i !== lastCar) : others);
    const all = bag.map((i) => ({ index: i, shot: shots[i], car: shots[i].family === 'car' ? car : null, needs: needsOf(shots[i]) })).filter((x) => !only || only(x));
    if (rare && prev && rnd() * rare.every < 1) { const x = from(prev, all.filter((y) => seldom(y.index)), most, many, true); if (x) return x; }   // never the first of a run
    return from(prev, all.filter((y) => !seldom(y.index)), most, many, newOnly);
  }
  function from(prev, cands, most, many, newOnly) {   // the next one out of these
    if (!cands.length) return null;
    const rest = prev ? cands.filter((x) => x.index !== prev.index) : cands, good = prev ? rest.filter((x) => !cutBreaks(prev, x, dirOf).length) : rest;
    const fresh = good.filter((x) => since(x.index) >= most);
    // one that leaves LEADS good cuts after it, where there is one (else the one that leaves the most): a pick that few of the rest can follow
    // runs a small or lopsided table into an early repeat
    const after = (x, y) => since(y.index) + (last[y.index] >= 0 && !(last[x.index] > last[y.index]) ? 1 : 0);
    const leads = (x) => { let n = 0; for (const y of cands) if (y.index !== x.index && after(x, y) >= most && !cutBreaks(x, y, dirOf).length && ++n >= LEADS) break; return n; };
    // first among those whose subject, family and car are not too soon; the others only where none of the first leaves a good cut after it
    let best = null, top = -1;
    for (const bends of [false, true]) {
      for (let pool = fresh.filter((x) => soon(x, many) === bends); pool.length;) { const x = longer(pool), n = leads(x); if (n > top) { top = n; best = bends ? { ...x, bent: true } : x; } if (n >= LEADS) break; pool = pool.filter((y) => y !== x); }
      if (top > 0) break; }
    if (best) return best;
    if (newOnly) return null;
    if (good.length) return { ...oldest(good), early: true };          // a good cut, but none that most of the others have shown since: the one shown longest ago
    return { ...oldest(rest.length ? rest : cands), broke: true };     // no good cut at all
  }
  function took(pick) {
    last[pick.index] = turn++; picks++; if (pick.early) early++; if (pick.broke) broken++; if (pick.bent) bent++;
    recent.unshift({ about: pick.shot.about, family: pick.shot.family, car: pick.car }); recent.length = Math.min(recent.length, SUBJECTS);
    if (pick.shot.family === 'car') { lastCar = pick.car; if (pick.car === cars().chosen) { away = 0; own0 = pick.car; } else away++; }
  }
  const order = () => shots.map((_, i) => i).filter((i) => last[i] >= 0).sort((a, b) => last[a] - last[b]).map((i) => shots[i].name);
  const fork = (sd) => createPicker({ shots, seed: sd, has, cars, dirOf, rare, as: { last, recent, away, lastCar, own0, turn } });
  return { next, took, accepts, fork, order, stats: () => ({ picks, early, broken, bent }) };
}

// the picker run over a table with no director, each pick made as the director makes it: -> { seq: [pick, with its ctx], early, broken, bent }
//   room: the room's measures (W.solar.info()); cars: [{ bay, nose, len, wid, hgt }] by slot; chosen: a slot; has(name); seed; picks
function rollPicks({ table, room, cars: list, chosen = 0, sun = -Math.PI / 2, has = () => true, seed = 1, picks = 1000 }) {
  const m = measuresOf(room), ctxOf = (car) => { const c = list[car === null ? chosen : car]; return { bay: c.bay, sun, car: c }; };
  const dirOf = (p, u) => poseOf(p.shot, u, p.ctx || (p.ctx = ctxOf(p.car)), m).dir;
  const p = createPicker({ shots: table.SHOTS, seed, has, dirOf, rare: table.RARE, cars: () => ({ chosen, others: list.map((_, i) => i).filter((i) => i !== chosen) }) }), seq = [];
  for (let k = 0, prev = null; k < picks; k++) { const x = p.next(prev, { own: !prev }); if (!x) break; dirOf(x, 0); p.took(x); seq.push(x); prev = x; }
  return { seq, ...p.stats() };
}

// Print Screen, and the Windows key that is held with it, are how a picture of the screen is taken: they must not take away what the picture is of
const isInput = (e) => !(e.type === 'keydown' && (e.key === 'PrintScreen' || e.key === 'Meta'));

function createIdle({ room, bay, sun, night = () => false, reduced = () => false, table, cars = null, stage = null, kept = null, seed } = {}) {
  const T = table || (typeof module !== 'undefined' && module.exports ? require('./idleshots.js') : window.T180IdleShots);
  const shots = T.SHOTS, problems = checkShots(shots);
  if (problems.length) console.error(`the idle cameras are off: idleshots.js has ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  const on = !problems.length && T.IDLE_S > 0;
  const S = { has: () => true, make() {}, ready: () => true, landIn: () => true, show() {}, drop() {}, whole: () => true, rewritten() {}, few: () => true, ...(stage || {}) };
  const isUp = (p) => (T.FREE || []).includes(p.shot.family) || (S.stands ? S.stands(p.shot.name) : !p.shot.out || S.landIn()), isReady = (p) => S.ready(placed(p)) && isUp(p);
  const C = cars || { chosen: () => 0, others: () => [], at: () => ({ bay: bay(), nose: bay(), len: 4.6, wid: 1.9, hgt: 1.3 }) };
  const seeds = rng(Number.isFinite(seed) ? seed : (Date.now() ^ (Math.random() * 4294967296)) >>> 0);
  // (a store may be closed to the page, full, or hold something else: then the shots are picked as if none had been shown)
  const before0 = () => { try { const names = JSON.parse((kept && kept.get()) || '[]'); return Array.isArray(names) ? names.filter((n) => typeof n === 'string') : []; } catch (e) { console.warn(`the idle shots shown before are not known: ${e.message}`); return []; } };
  const took = (p) => { picker.took(p); if (!kept || known === false) return; try { kept.set(JSON.stringify(picker.order())); } catch (e) { known = false; console.warn(`the idle shots shown are not kept: ${e.message}`); } };
  let known = true, state = 'wait', clock = 0, t = 0, tRun = 0, from = null, last = null, base = 1, m = null, cut = false, forced = false;
  let dark = null;   // s the shot has stayed dark for what it is to show; null: it plays
  let picker = null, cur = null, nxt = null, decided = false, eased = true, ahead = 0, swapped = 0, late = null, runSeed = null, seedNext = null, plan = null, script = [], runs = null, key = '', told = null, open = true, at0 = null, before = { picks: 0, early: 0, broken: 0, bent: 0 };   // before: the picker's counts as this run began
  // what a pick's camera stands by: the car it is about (a car shot's), else the chosen car; `secs` from now, when its cut comes
  const ctxOf = (car, secs) => { const s = sun(), c = C.at(car === null ? C.chosen() : car, secs); return { bay: c.bay, sun: Number.isFinite(s) ? s : -Math.PI / 2, car: c }; };
  const ctxNow = () => ctxOf(null, 0);
  const placed = (p) => { if (!p.ctx) p.ctx = ctxOf(p.car, ahead); if (!p.mid) p.mid = poseOf(p.shot, 0.5, p.ctx, m); return p; };   // a pick keeps the place it was picked for: its camera does not follow a turning car
  const dirOf = (p, u) => poseOf(p.shot, u, placed(p).ctx, m).dir;
  const evOf = (s) => ((night() ? s.evNight : s.ev) || 0);
  const dipOf = (tt) => {   // the dip's factor at time tt into the shot: up over its first DIP_S/2 where it came in through dark, down over its last DIP_S/2 before a cut that asks one
    const half = T.DIP_S / 2, s = cur.shot; let f = 1;
    if (cur.dipIn && tt < half) f = Math.min(f, ease(tt / half));
    if (decided && nxt && nxt.shot.dip && s.dur - tt < half) f = Math.min(f, ease((s.dur - tt) / half));
    return f;
  };
  // ---- the list of what is to come: script, each pick counted by `plan`, a picker that has gone on ahead of the real one ----
  const plain = (p) => { if (p) delete p.early, delete p.bent, delete p.broke; return p; };   // taken before its turn: what the picker said of it then holds no more
  const chance = () => (runs() * 4294967296) >>> 0, clear = (p) => { p.ctx = p.mid = null; return p; }, who = () => [C.chosen(), C.others().join(), night()].join('|');
  const isNear = (p) => !!at0 && Math.hypot(...poseOf(p.shot, 0, placed(p).ctx, m).pos.map((x, i) => x - at0.pos[i])) <= T.CUT_FAR;   // it starts near the hub's camera
  const writeOne = () => {
    const prev = script.length ? script[script.length - 1] : nxt || cur, k = script.length + (prev === null || !cur ? 0 : FIRST);   // k: how far into a run that has not begun
    const up = k < FIRST ? isUp : null; ahead = [cur && cur.shot.dur - t, nxt && nxt.shot.dur, ...script.map((x) => x.shot.dur)].reduce((a, b) => a + (b || 0), 0);
    const light = k === FIRST ? (p) => S.few(p.shot.name) : null;   // the first shot that has to be waited for
    const x = prev ? (light && plan.next(prev, { only: light })) || plan.next(prev, { only: up }) || (up && plan.next(prev))
      : plan.next(null, { own: true, only: (p) => isUp(p) && isNear(p), fresh: true }) || plan.next(null, { own: true, only: isUp, fresh: true }) || plan.next(null, { own: true });
    if (!x) return open = false; x.lead = !prev && isNear(x); plan.took(x); script.push(x); return true; };
  // write it again after a change. keep: the picks not shown yet, in their order: those that may still follow stay
  const refit = (prev, keep) => {
    const was = told; open = true; plan = picker.fork(chance()); if (prev && prev === nxt) plan.took(prev); script = []; key = who(); if (!prev) writeOne();
    for (const x of keep) { const p = script.length ? script[script.length - 1] : prev; clear(x); if (script.length < AHEAD && !script.some((y) => y.index === x.index) && plan.accepts(p, x)) { const y = { index: x.index, shot: x.shot, car: x.car, needs: x.needs, missed: x.missed }; plan.took(y); script.push(y); } }
    told = was; };
  const written = () => { if (!open || (script.length < AHEAD && writeOne() && script.length < AHEAD)) return; open = false; const now = script.map((x) => x.index + ':' + x.car).join(); if (now !== told) { const was = told === null ? null : told.split(','), anew = was !== null && ![0, 1, 2].some((k) => was.length > k && (now + ',').startsWith(was.slice(k).join() + ',')); told = now;   // (one shot has gone from the front, or two as a run begins: no change)
     if (anew) S.rewritten(); } };
  // the first list, as soon as the hub stands; then a look twice a second whether it is still the right one
  const ready0 = () => { const info = room(); if (!info) return false; m = measuresOf(info);
    if (!picker || seedNext !== null) { const asked = seedNext !== null; runSeed = asked ? seedNext : (seeds() * 4294967296) >>> 0; seedNext = null; known = !asked; runs = rng(runSeed ^ 0x5bd1e995); told = null; script = [];
      picker = createPicker({ shown: asked ? [] : before0(), shots, rare: T.RARE, seed: runSeed, has: (n) => S.has(n), dirOf, cars: () => ({ chosen: C.chosen(), others: C.others() }) }); refit(null, []); }
    return true; };
  const leave = () => { S.show(null); if (nxt) S.drop(nxt); if (cur) S.drop(cur); const left = [nxt, ...script].filter(Boolean); cur = nxt = null; refit(null, left); };
  const input = () => {
    if (state === 'wait') { clock = 0; forced = false; return; }
    if (state === 'run') { state = 'back'; t = 0; cut = false; leave(); }
  };
  const cue = () => {   // the next shot, off the list. The cars have turned and the sun has moved since it was written there
    nxt = null; open = true; if (who() !== key) refit(cur, script); if (!script.length) writeOne(); let x = script.shift() || null; ahead = Math.max(0, cur.shot.dur - t);
    if (x && cutBreaks(cur, clear(x), dirOf).length) { refit(cur, script); if (!script.length) writeOne(); x = script.shift() || null; ahead = Math.max(0, cur.shot.dur - t); if (x) clear(x); }
    nxt = x; decided = false; if (nxt) { dirOf(nxt, 0); S.make(nxt); } };
  const begin = (hub) => {   // the first shot: one that is ready now, about the chosen car if it is a car's, near the hub's camera if any is, and not lately shown
    ahead = 0; at0 = hub; if (who() !== key) refit(null, script); const mine = (p) => (p.car === null || p.car === C.chosen()) && picker.accepts(null, clear(p)), near = (p) => isReady(p) && isNear(p);
    let p = plain(script.find((x) => mine(x) && near(x))) || picker.next(null, { own: true, only: near, fresh: true }); eased = !!p;
    if (!p) p = plain(script.find((x) => mine(x) && isReady(x))) || picker.next(null, { own: true, only: isReady, fresh: true }) || picker.next(null, { own: true, only: isReady });
    if (!p) return false;
    const first = p === script[0], left = script.filter((x) => x !== p);
    dirOf(p, 0); cur = p; cur.dipIn = !eased; dark = eased ? null : 0; took(cur); open = true; if (first) script = left; else refit(cur, left); S.make(cur); S.show(cur); return true;
  };
  const frame = (dt, hub, exposure) => {
    at0 = hub;
    if (state === 'wait') {
      const was = clock; clock += dt; if (!on || reduced()) return null;
      if (!picker) ready0(); else if (Math.floor(was * 2) !== Math.floor(clock * 2) && (who() !== key || (script.length && script[0].lead && !isNear(clear(script[0]))))) refit(null, script);
      if (picker) written();
      if (!(forced || clock >= T.IDLE_S) || !ready0()) return null;
      before = picker.stats(); cur = nxt = null; t = 0;
      if (!begin(hub)) return null;   // nothing can be shown yet: the hub's camera stands, and the next frame asks again
      base = exposure; from = hub; tRun = 0; swapped = 0; late = null; state = 'run'; forced = false; dt = 0; cue();
    }
    if (state === 'run') {
      tRun += dt; written();
      if (dark === null) t += dt; else if (dt > 0) { dark += dt; t = 0;   // (asked once the shot's first frame is drawn: what it is to show is known only then)
        if (S.whole() || dark >= SETTLE_S) { dark = null; if (nxt) { ahead = cur.shot.dur; nxt.ctx = nxt.mid = null; placed(nxt); } } }   // the next one's car goes on turning meanwhile
      if (!decided && t >= cur.shot.dur - T.DIP_S / 2) {   // the next shot is fixed from here (a dip, if it asks one, starts now): ready, or another that is
        if (nxt && isReady(nxt)) decided = true;
        else { const missed = nxt; if (nxt) { S.drop(nxt); swapped++; late = { index: nxt.index, name: nxt.shot.name, car: nxt.car }; nxt.missed = (nxt.missed || 0) + 1; }
          ahead = Math.max(0, cur.shot.dur - t); nxt = plain(script.find((x) => isReady(clear(x)) && picker.accepts(cur, x))) || picker.next(cur, { own: true, only: isReady });
          if (nxt || missed) refit(nxt || cur, [missed && missed.missed < 2 ? missed : null, ...script].filter((x) => x && x !== nxt && (!nxt || x.index !== nxt.index)));
          if (nxt) { ahead = Math.max(0, cur.shot.dur - t); dirOf(clear(nxt), 0); S.make(nxt); decided = true; } }
      }
      if (t >= cur.shot.dur && nxt) { const was = cur; t -= was.shot.dur; cur = nxt; cur.dipIn = !!cur.shot.dip; dark = cur.dipIn ? 0 : null; took(cur); S.show(cur); S.drop(was); cue(); }
      else if (t >= cur.shot.dur + HOLD_S) { input(); return frame(0, hub, exposure); }   // nothing became ready: the camera goes back
      const s = cur.shot, u = Math.min(1, t / s.dur); let pose = poseOf(s, u, s.ride ? ridden(s, u, cur.ctx, C.at(cur.car === null ? C.chosen() : cur.car, 0)) : cur.ctx, m), ex = base * Math.pow(2, evOf(s)) * dipOf(t);
      if (eased && tRun < T.ENTRY_S) { const w = ease(tRun / T.ENTRY_S); pose = blend(from, pose, w); ex = lerp(base, ex, w); }
      last = { ...pose, exposure: ex }; return s.out && s.dip && !(eased && tRun < T.ENTRY_S) ? { ...last, near: s.air * NEAR } : last;
    }
    // back
    if (t === 0) cut = Math.hypot(...last.pos.map((x, i) => x - hub.pos[i])) > T.CUT_FAR;
    t += dt; const w = cut ? 1 : ease(t / T.RETURN_S), pose = blend(last, hub, w);
    if (w >= 1) { state = 'wait'; clock = 0; return { ...hub, exposure: base }; }
    return { ...pose, exposure: lerp(last.exposure, base, w) };
  };
  const stateNow = () => { const now = picker ? picker.stats() : before, st = {}, run = state === 'run' && cur; for (const k of Object.keys(before)) st[k] = now[k] - before[k];
    return { state, shot: st.picks ? (st.picks - 1) % shots.length : 0, t: +t.toFixed(3), clock: +clock.toFixed(3), index: run ? cur.index : -1, name: run ? cur.shot.name : null,
      car: run ? cur.car : null, next: run && nxt ? nxt.index : -1, picks: st.picks, swapped, late, early: st.early, broken: st.broken, bent: st.bent, seed: runSeed }; };
  const coming = (n) => [...(nxt ? [nxt] : []), ...script].slice(0, n).map((x) => x.shot.name);
  return { input, frame, coming, start: (sd) => { if (state === 'wait') { forced = true; if (Number.isFinite(sd)) seedNext = sd >>> 0; } }, state: stateNow, on };
}

const api = { createIdle, isInput, createPicker, rollPicks, cutBreaks, LENSES };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdleCam = api;
})();
