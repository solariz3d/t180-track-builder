// home-loading.test.js: node --test app/test/home-loading.test.js
// THE LOADING SCREEN after DRIVE (L329; his 2026-12-12 00:41, brief t180_home_launcher.md: "make the effect move into a new screen that shows the screenshots
// or thumbnail and layout of the track that is loading"). app/home/loading/loading.js's controller, with no DOM, on the real Home controller
// (app/home/controller.js) over a stand-in native side: home_scan, launch_race, launch_result and home_image answered here. Rows:
//   1  loading with BOTH pictures: the track's layout's ui/<layout>/preview.png and outline.png, each read once through home_image, with the car, its skin,
//      the track and layout and the session, all as the race went out (the launch's spec), not as the choice is now
//   2  PREVIEW ONLY: the outline slot stays empty (the Home's layout picture falls back to the outline; the screen does not take one for the other)
//   3  OUTLINE ONLY: the preview slot stays empty
//   4  NONE: no picture named, or one named that home_image refuses: the empty state
//   5  a one-layout track (its own ui/, layout id ""): its pictures
//   6  RACE ENDED -> HUB: the screen goes away when the launch stops waiting (a result, no result, Stop waiting), and says why
//   7  it opens only while a race is out with Content Manager; Back to the hub leaves it with the race still waiting
//   8  a picture read that answers after the screen has closed does not paint
//   9  race mode: whether the world draws (worldShows)
//  10  RELEASED ONLY ONCE THE STAGE IS COVERED (addendum 2, B's L333 BLOCKING: released at `waiting`, ~0.3 s into the 1.95 s start lights, the lights and
//      the wipe played over an empty stage): with the FX, no release while the lights or the wipe are on screen, and one release once the loading screen
//      covers the stage; never, if the screen did not come up. Without the FX, released as the launch starts waiting
//  11  the race's end brings the world back, covered or not, once; the next race releases it again only once covered again
//  12  the world draws under the start lights until it is released (worldShows with the race mode's word)
//  13  THE WAY BACK (L346, E's L345 NIT: the screen went at the race's end while the new world was still read from disk, 1.0-1.2 s of an empty stage):
//      with holdUntil, the screen stays up after the race ends until the promise it gives (the new world's first frame) settles, then closes and says why
//  14  a hold that fails closes it all the same, and one that never answers closes at the cap; Back to the hub during the hold closes it at once
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const H = require(path.join(__dirname, '..', 'home', 'controller.js'));
const L = require(path.join(__dirname, '..', 'home', 'loading', 'loading.js'));

const AC = 'C:\\AC', T = `${AC}\\content\\tracks`;
const pic = (p) => `data:image/png;base64,${Buffer.from(p).toString('base64')}`;
const SCAN = {
  ac_root: AC, cm_found: true,
  cars: [{ id: 't180_mach6', name: 'T-180 Mach 6', skins: [{ id: 'red', name: 'Red' }, { id: 'blue' }] }],
  tracks: [
    { id: 'both', name: 'Both Raceway', layouts: [{ id: 'full', name: 'Full', pitboxes: 12, preview: `${T}\\both\\ui\\full\\preview.png`, outline: `${T}\\both\\ui\\full\\outline.png` },
      { id: 'short', name: 'Short', pitboxes: 8, preview: `${T}\\both\\ui\\short\\preview.png`, outline: `${T}\\both\\ui\\short\\outline.png` }] },
    { id: 'pv', name: 'Preview Only', layouts: [{ id: 'gp', name: 'GP', preview: `${T}\\pv\\ui\\gp\\preview.png` }] },
    { id: 'ol', name: 'Outline Only', layouts: [{ id: 'gp', name: 'GP', outline: `${T}\\ol\\ui\\gp\\outline.png` }] },
    { id: 'bare', name: 'Bare Track', layouts: [{ id: 'gp', name: 'GP' }] },
    { id: 'gone', name: 'Gone Pictures', layouts: [{ id: 'gp', name: 'GP', preview: `${T}\\gone\\ui\\gp\\preview.png`, outline: `${T}\\gone\\ui\\gp\\outline.png` }] },
    { id: 'one', name: 'One Layout', layouts: [{ id: '', name: 'One Layout', preview: `${T}\\one\\ui\\preview.png`, outline: `${T}\\one\\ui\\outline.png` }] },
  ],
};

/** A Home over a stand-in native side. `result` is what launch_result answers; `hold` keeps home_image reads unanswered until released. */
function rig({ hold = false } = {}) {
  const calls = [], held = [];
  const native = { result: { state: 'waiting', result: null } };
  const invoke = async (cmd, args) => {
    calls.push([cmd, args]);
    if (cmd === 'home_scan') return SCAN;
    if (cmd === 'launch_race') return { ok: true };
    if (cmd === 'launch_result') return native.result;
    if (cmd === 'home_image') {
      if (/\\gone\\/.test(args.path)) throw new Error('no such picture');
      if (hold) return new Promise((r) => held.push(() => r(pic(args.path))));
      return pic(args.path);
    }
    throw new Error(`command ${cmd} not found`);
  };
  const home = H.createHomeController({ invoke, store: null });
  return { home, calls, held, native, reads: () => calls.filter(([c]) => c === 'home_image').map(([, a]) => a.path) };
}
async function raceOut(r, track, layout, setup = () => {}) {
  await r.home.scan();
  r.home.selectCar('t180_mach6'); r.home.selectSkin('red');
  r.home.selectTrack(track); if (layout !== undefined) r.home.selectLayout(layout);
  setup(r.home);
  await r.home.drive();
  assert.equal(r.home.state.launch.status, 'waiting', 'the race is out with Content Manager');
}

test('1 loading with both pictures: the layout\'s preview and outline, read once each, with the car, the track and the session as sent', async () => {
  const r = rig();
  await raceOut(r, 'both', 'short', (h) => { h.setMode('race'); h.setLaps(7); h.setAi(5); h.setTime('16:35'); h.setWeather('6_mid_clouds'); });
  const ld = L.createLoadingController({ home: r.home });
  assert.equal(ld.open(), true);
  await ld.read;
  // the choice moving on after DRIVE does not change the screen: it shows the race as it went out
  r.home.selectTrack('pv'); r.home.selectCar('t180_mach6'); r.home.selectSkin('blue');
  const s = ld.state;
  assert.equal(s.on, true);
  assert.equal(s.kind, 'both');
  assert.equal(s.pictures.preview, pic(`${T}\\both\\ui\\short\\preview.png`));
  assert.equal(s.pictures.outline, pic(`${T}\\both\\ui\\short\\outline.png`));
  assert.deepEqual(r.reads().sort(), [`${T}\\both\\ui\\short\\outline.png`, `${T}\\both\\ui\\short\\preview.png`]);
  assert.deepEqual({ car: s.car, skin: s.skin, track: s.track, layout: s.layout }, { car: 'T-180 Mach 6', skin: 'Red', track: 'Both Raceway', layout: 'Short' });
  assert.equal(s.session, 'Race · 7 laps · 5 opponents · 16:35 · Cloudy');
});

test('2 preview only: the outline stays empty, never filled with the preview', async () => {
  const r = rig();
  await raceOut(r, 'pv');
  const ld = L.createLoadingController({ home: r.home });
  ld.open(); await ld.read;
  assert.equal(ld.state.kind, 'preview');
  assert.equal(ld.state.pictures.preview, pic(`${T}\\pv\\ui\\gp\\preview.png`));
  assert.equal(ld.state.pictures.outline, null);
});

test('3 outline only: the preview stays empty, never filled with the outline (the Home\'s layout picture falls back to it)', async () => {
  const r = rig();
  await raceOut(r, 'ol');
  const ld = L.createLoadingController({ home: r.home });
  ld.open(); await ld.read;
  assert.equal(ld.state.kind, 'outline');
  assert.equal(ld.state.pictures.preview, null);
  assert.equal(ld.state.pictures.outline, pic(`${T}\\ol\\ui\\gp\\outline.png`));
});

test('4 none: a track with no pictures, and one whose pictures home_image refuses, both give the empty state', async () => {
  for (const track of ['bare', 'gone']) {
    const r = rig();
    await raceOut(r, track);
    const ld = L.createLoadingController({ home: r.home });
    ld.open();
    assert.equal(ld.state.pictures.status, track === 'bare' ? 'done' : 'reading', `${track}: nothing to read is done at once`);
    await ld.read;
    assert.equal(ld.state.kind, 'none', track);
    assert.equal(ld.state.pictures.preview, null); assert.equal(ld.state.pictures.outline, null);
    assert.equal(ld.state.pictures.status, 'done');
    assert.equal(ld.state.track, track === 'bare' ? 'Bare Track' : 'Gone Pictures');
  }
});

test('5 a one-layout track (layout id ""): its own ui pictures, and no layout name repeated after the track\'s', async () => {
  const r = rig();
  await raceOut(r, 'one');
  const ld = L.createLoadingController({ home: r.home });
  ld.open(); await ld.read;
  assert.equal(ld.state.kind, 'both');
  assert.equal(ld.state.pictures.outline, pic(`${T}\\one\\ui\\outline.png`));
  assert.equal(ld.state.layout, null);
});

test('6 race ended -> hub: a result, no result and Stop waiting each close the screen, and say which', async () => {
  for (const [how, end, want] of [['done', (r) => { r.native.result = { state: 'done', result: { track: 'both-full', players: [{ car: 't180_mach6' }], sessions: [{ type: 1, laps: [] }] } }; return r.home.poll(); }, 'done'],
    ['none', (r) => { r.native.result = { state: 'none', result: null }; return r.home.poll(); }, 'noresult'],
    ['stop', (r) => r.home.stopWaiting(), 'idle']]) {
    const r = rig();
    await raceOut(r, 'both', 'full');
    const ld = L.createLoadingController({ home: r.home });
    const seen = []; ld.subscribe((s) => seen.push(s.on));
    ld.open(); await ld.read;
    await r.home.poll();   // still waiting: the screen holds
    assert.equal(ld.state.on, true, `${how}: holds while waiting`);
    await end(r);
    assert.equal(ld.state.on, false, `${how}: the hub comes back`);
    assert.equal(ld.state.ended, want, how);
    assert.equal(seen[seen.length - 1], false);
  }
});

test('7 opens only while a race is out; Back to the hub leaves it and the race keeps waiting', async () => {
  const r = rig();
  await r.home.scan();
  const ld = L.createLoadingController({ home: r.home });
  assert.equal(ld.open(), false, 'idle: nothing is loading');
  assert.equal(ld.state.on, false);
  r.home.selectTrack('both'); await r.home.drive();
  assert.equal(ld.open(), true);
  assert.equal(ld.open(), true, 'a second open while on changes nothing');
  ld.leave();
  assert.equal(ld.state.on, false);
  assert.equal(ld.state.ended, 'left');
  assert.equal(r.home.state.launch.status, 'waiting', 'the hub still waits for the result');
});

test('8 a picture read that answers after the screen closed does not paint', async () => {
  const r = rig({ hold: true });
  await raceOut(r, 'both', 'full');
  const ld = L.createLoadingController({ home: r.home });
  ld.open();
  assert.equal(ld.state.pictures.status, 'reading');
  for (let i = 0; i < 50 && r.held.length < 2; i++) await new Promise((ok) => setTimeout(ok, 2));   // home.image asks the native side a tick later
  assert.equal(r.held.length, 2, 'both pictures were asked for');
  ld.leave();
  r.held.forEach((f) => f()); await ld.read;
  assert.equal(ld.state.pictures.preview, null);
  assert.equal(ld.state.kind, null, 'closed: no kind');
});

test('9 race mode: the world draws on Drive with nothing over it, and never while the race is out; it comes back when the launch stops waiting', () => {
  const ws = (o) => L.worldShows({ tab: 'drive', mode: null, loadingOn: false, launch: 'idle', ...o });
  assert.equal(ws({}), true, 'Drive, nothing over it');
  assert.equal(ws({ launch: 'waiting', loadingOn: true }), false, 'the loading screen up while AC runs');
  assert.equal(ws({ launch: 'waiting' }), false, 'Back to the hub while the race is still out: still no world drawn');
  for (const launch of ['done', 'noresult', 'idle', 'error']) assert.equal(ws({ launch }), true, `the race ended (${launch}): the world comes back`);
  assert.equal(ws({ launch: 'starting' }), true, 'the start lights: the world still draws under them until the hand-over is done');
  assert.equal(ws({ tab: 'media' }), false, 'another tab (L322)');
  assert.equal(ws({ mode: 'textures' }), false, 'a mode over it (L322)');
});

// the race mode on its own: the FX switch, and a log of what the page was told to do
const race = (fx) => { const log = []; const rm = L.createRaceMode({ fx: () => fx.on, release: () => { log.push('release'); }, restore: () => { log.push('restore'); } }); return { rm, log }; };

test('10 the world is released only once the loading screen covers the stage: never under the start lights or the wipe (with the FX); at waiting without them', () => {
  const on = race({ on: true });
  on.rm.launch('starting');                       // DRIVE: the start lights begin
  on.rm.launch('waiting');                        // ~0.3 s into the lights: handed over to Content Manager
  assert.deepEqual(on.log, [], 'the lights are on screen: not released');
  on.rm.covered(false);                           // the wipe under way: the loading screen coming in, not yet covering
  assert.deepEqual(on.log, [], 'the wipe is on screen: not released');
  on.rm.covered(true);                            // the wipe done, the loading screen over the stage
  assert.deepEqual(on.log, ['release'], 'released once the stage is covered');
  on.rm.covered(true); on.rm.launch('waiting');
  assert.deepEqual(on.log, ['release'], 'once');
  const never = race({ on: true });
  never.rm.launch('waiting');
  assert.deepEqual(never.log, [], 'the screen never came up: the world is kept (paused), not released over a bare stage');
  const off = race({ on: false });
  off.rm.launch('starting');
  assert.deepEqual(off.log, [], 'no FX: nothing before the hand-over');
  off.rm.launch('waiting');
  assert.deepEqual(off.log, ['release'], 'no FX: no lights and no wipe, so released as the launch starts waiting');
});

test('11 the race\'s end brings the world back once, covered or not; the next race releases it again only once covered', () => {
  const on = race({ on: true });
  on.rm.launch('waiting'); on.rm.covered(true);
  on.rm.launch('done');
  assert.deepEqual(on.log, ['release', 'restore'], 'back at the race\'s end');
  on.rm.covered(false); on.rm.launch('idle');
  assert.deepEqual(on.log, ['release', 'restore'], 'once');
  on.rm.launch('waiting');
  assert.deepEqual(on.log, ['release', 'restore'], 'the next race: not before the stage is covered again');
  on.rm.covered(true);
  assert.deepEqual(on.log, ['release', 'restore', 'release']);
  const left = race({ on: true });
  left.rm.launch('waiting'); left.rm.covered(true); left.rm.covered(false);   // Back to the hub with the race still out
  assert.deepEqual(left.log, ['release'], 'Back to the hub while the race is out: still released');
  left.rm.launch('noresult');
  assert.deepEqual(left.log, ['release', 'restore']);
  const kept = race({ on: true });
  kept.rm.launch('waiting'); kept.rm.launch('done');
  assert.deepEqual(kept.log, [], 'never released (the screen never covered): nothing to bring back');
});

test('12 the world draws under the start lights and the hand-over until it is released, and not after', () => {
  const ws = (o) => L.worldShows({ tab: 'drive', mode: null, loadingOn: false, launch: 'waiting', ...o });
  assert.equal(ws({ released: false }), true, 'waiting, the lights on screen, not released: the car still draws under them');
  assert.equal(ws({ released: true }), false, 'released');
  assert.equal(ws({ released: false, loadingOn: true }), false, 'the loading screen over it');
  assert.equal(ws({ released: false, launch: 'done' }), true);
});

// the race's end, by a result read through the native side (as row 6)
const endRace = (r) => { r.native.result = { state: 'done', result: { track: 'both-full', players: [{ car: 't180_mach6' }], sessions: [{ type: 1, laps: [] }] } }; return r.home.poll(); };
const tick = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));

test('13 the way back: the screen stays up after the race ends until the new world\'s first frame, then closes and says why', async () => {
  const r = rig();
  await raceOut(r, 'both', 'full');
  let firstFrame; const asked = [];
  const ld = L.createLoadingController({ home: r.home, holdUntil: (ended) => { asked.push(ended); return new Promise((ok) => { firstFrame = ok; }); } });
  ld.open(); await ld.read;
  await endRace(r);
  await tick();
  assert.equal(r.home.state.launch.status, 'done', 'the race has ended');
  assert.equal(ld.state.on, true, 'the screen still covers the stage while the new world is read');
  assert.deepEqual(asked, ['done'], 'the hold is asked once, with why the race ended');
  firstFrame(); await tick();
  assert.equal(ld.state.on, false, 'the new world drew its first frame: the screen goes');
  assert.equal(ld.state.ended, 'done');
});

test('14 a hold that fails still closes the screen, one that never answers closes at the cap, and Back during the hold closes it at once', async () => {
  const fails = rig(); await raceOut(fails, 'both', 'full');
  const a = L.createLoadingController({ home: fails.home, holdUntil: () => Promise.reject(new Error('the world did not load')) });
  a.open(); await a.read; await endRace(fails); await tick(); await tick();
  assert.equal(a.state.on, false, 'a world that failed: the screen goes (the placeholder is the hub\'s answer then)');
  assert.equal(a.state.ended, 'done');
  const hangs = rig(); await raceOut(hangs, 'both', 'full');
  const b = L.createLoadingController({ home: hangs.home, holdUntil: () => new Promise(() => {}), holdCapMs: 30 });
  b.open(); await b.read; await endRace(hangs); await tick();
  assert.equal(b.state.on, true, 'held');
  await tick(60);
  assert.equal(b.state.on, false, 'a hold that never answers: closed at the cap');
  const back = rig(); await raceOut(back, 'both', 'full');
  const c = L.createLoadingController({ home: back.home, holdUntil: () => new Promise(() => {}) });
  c.open(); await c.read; await endRace(back); await tick();
  c.leave();
  assert.equal(c.state.on, false, 'Back to the hub during the hold: at once');
  assert.equal(c.state.ended, 'left');
});

// ---- what the hub keeps through a race (createKeep): the card's answers are given here, and so are the timers ----
const keeping = (answers) => {
  const gone = [], timers = new Map(); let n = 0;
  const k = L.createKeep({ ask: async () => { const a = answers.length > 1 ? answers.shift() : answers[0]; if (a instanceof Error) throw a; if (a === 'never') return new Promise(() => {}); return a === null ? null : { free: a }; },
    letGo: (why) => gone.push(why), after: (f, ms) => { timers.set(++n, { f, ms }); return n; }, cancel: (id) => timers.delete(id) });
  const pass = async (ms) => { for (const [id, t] of [...timers]) if (t.ms === ms) { timers.delete(id); t.f(); } await tick(); };
  return { k, gone, timers, pass };
};
const ROOM = L.KEEP.game, SPARE = L.KEEP.spare;

test('14 the world is kept through a race where the card has room for both, and is still there at its end', async () => {
  const r = keeping([ROOM]);
  await r.k.begin();
  assert.deepEqual(r.gone, []);
  assert.equal(r.k.end(), true);
  assert.equal(r.timers.size, 0, 'nothing is looked at once the race is over');
});

test('15 the world goes where the card has too little room as the race goes out', async () => {
  const r = keeping([ROOM - 1]);
  await r.k.begin();
  assert.equal(r.gone.length, 1);
  assert.equal(r.k.end(), false, 'there is nothing to come back to');
});

test('16 the world goes where nobody can say what is free: an error, no figure, no answer in time', async () => {
  for (const a of [new Error('command card_memory not found'), null, NaN]) { const r = keeping([a]); await r.k.begin(); assert.equal(r.gone.length, 1, String(a)); assert.equal(r.k.end(), false); }
  const slow = keeping(['never']); slow.k.begin(); await tick(); assert.equal(slow.gone.length, 0);
  await slow.pass(L.KEEP.answer); assert.equal(slow.gone.length, 1); assert.equal(slow.k.end(), false);
});

test('17 a kept world goes when the card gets short while the race runs, and only then', async () => {
  const r = keeping([ROOM, SPARE, SPARE - 1]);
  await r.k.begin();
  await r.pass(L.KEEP.every); assert.deepEqual(r.gone, [], 'the race has taken its share, and enough is left');
  await r.pass(L.KEEP.every); assert.equal(r.gone.length, 1);
  assert.equal(r.timers.size, 0); assert.equal(r.k.end(), false);
});

test('18 an answer that comes after its race is over changes nothing in the next one', async () => {
  const wait = []; const gone = [];
  const k = L.createKeep({ ask: () => new Promise((ok) => wait.push(ok)), letGo: (w) => gone.push(w), after: () => 0, cancel: () => {} });
  k.begin(); await tick(); assert.equal(k.end(), true);
  k.begin(); await tick(); wait[0]({ free: 0 }); await tick();
  assert.deepEqual(gone, []); assert.equal(k.held, true);
});

test('19 a graphics device lost during the race takes the kept world with it, once; lost with nothing kept it says nothing', async () => {
  const r = keeping([ROOM]);
  await r.k.begin(); r.k.lost(); r.k.lost();
  assert.equal(r.gone.length, 1); assert.equal(r.k.end(), false);
  const none = keeping([ROOM]); none.k.lost(); assert.deepEqual(none.gone, []);
});
