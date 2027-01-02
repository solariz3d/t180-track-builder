// world-idleshots.test.js: node --test app/test/world-idleshots.test.js. The table of idle shots (app/home/world/idleshots.js) and where each camera stands
// (app/home/world/idleplace.js), with no DOM and no GPU: the points read, the families, the pan speed per lens, and the car shots on any car in any bay of any
// room. The director that picks and runs the shots is world-idlecam.test.js; the room, the land and the areas in real triangles, world-idleclear.test.js.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkShots, poseOf, pointAt, lensAt, measuresOf, SPIN } = require('../home/world/idleplace.js');
const T = require('../home/world/idleshots.js');

let hubSizes, slotOf; const LENSES = [24, 28, 35, 40, 50, 85, 135], SUN = -Math.PI / 2;
// what W.solar.info() gives the cameras (themes/solar_carpark.js)
const infoOf = (S) => ({ rr: S.rr, edge: S.edge, gate: S.gate.a, back: S.back.a, gapStep: S.lower.step, trees: [1.05, 0.38, -1.64], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a), ramp: { rc: S.spiral.rc, rout: S.spiral.r1, a0: S.spiral.a0, rise: S.deckY } });
test.before(async () => { ({ hubSizes } = await import('../home/world/hub/sizes.js')); const { frameAt, toWorld, CAM_LOCAL } = await import('../home/world/ringlayout.js'); const l = Math.hypot(CAM_LOCAL[0], CAM_LOCAL[2]), f = [-CAM_LOCAL[0] / l, -CAM_LOCAL[2] / l];
  slotOf = (S, bay) => { const at = frameAt(bay, S.N, S.rr); return { masts: [-5.2, 5.2].map((s) => toWorld(at, [6.2 * f[0] - s * f[1], 0, 6.2 * f[1] + s * f[0]])), local: (p) => { const c = Math.cos(at.rotY), n = Math.sin(at.rotY), x = p[0] - at.x, z = p[2] - at.z; return [x * c - z * n, p[1], x * n + z * c]; } }; }; });
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * 180 / Math.PI;
// the shortest, the longest and a plain car, a little past the cars the hub was made for
const CARS = [{ len: 5.0, wid: 2.0, hgt: 1.0 }, { len: 6.2, wid: 2.5, hgt: 1.4 }, { len: 5.6, wid: 2.3, hgt: 1.2 }], ONE = T.SHOTS.filter((s) => s.family === 'car');
const ctxOf = (bay, nose, car = CARS[2], sun = SUN) => ({ bay, sun, car: { bay, nose, ...car } });

test('the shot table as shipped reads with no problems', () => { assert.deepEqual(checkShots(T.SHOTS), []); });

test('every shot is of cars, and none needs a place out on the map', () => {
  const n = {}; for (const s of T.SHOTS) n[s.family] = (n[s.family] || 0) + 1;
  assert.deepEqual(Object.keys(n).sort(), ['car', 'cars']); assert.ok(n.car >= 20 && n.cars >= 12, JSON.stringify(n)); assert.deepEqual(T.SHOTS.filter((s) => s.needs.length).map((s) => s.name), []);
});

test('every shot has a name of its own, a lens of the kit, six to ten seconds, and names what it needs near', () => {
  assert.equal(new Set(T.SHOTS.map((s) => s.name)).size, T.SHOTS.length);
  for (const s of T.SHOTS) { assert.ok(LENSES.includes(s.lens), `${s.name}: ${s.lens} mm`); assert.ok(s.dur >= 6 && s.dur <= 10, `${s.name}: ${s.dur} s`); assert.ok(Array.isArray(s.needs), `${s.name}: no list of needs`); assert.ok(s.family, s.name); assert.match(String(s.about), /^[a-z]+$/, `${s.name}: one word for what it is about`); }
});

test('a mistake in a shot is named with its field', () => {
  const s = ONE[0], w = { ...require('./idleshots-outside.js').SHOTS[0], family: 'world' }, one = (o, base = s) => checkShots([{ ...base, ...o }]);
  assert.match(one({ family: 'boat' })[0], /family "boat" is not/);
  assert.match(one({ cam: [['own', 'x', 0, 0], ['own', 1, 0, 0]] })[0], /cam from: "x" is not a share of the car/);
  assert.match(one({ cam: [['nose', 0, 'wid+1', 1], ['nose', 0, 4, 1]] })[0], /cam from: "wid\+1" is not a number, or len/);
  assert.match(one({ cam: [['bay', 0, 'rr', 1], ['bay', 0, 'rr', 1]] })[0], /not told by the car/);
  assert.match(one({ look: [['own', 0, 0, 0], ['nose', 0, 1, 1]] })[0], /do not share a middle/);
  assert.match(one({ cam: [['own', 0, 0, 1], ['own', 0, 0, 1]] }, w)[0], /only a car shot is given one/);
  assert.match(one({ cam: [['map', 1, 2, NaN], ['map', 1, 2, 3]] }, w)[0], /NaN is not metres/);
  assert.match(one({ ride: true, cam: [['car', 0, 7, 1], ['car', 5, 7, 1]] })[0], /rides its car's table/); assert.match(one({ lensTo: 0 })[0], /lensTo 0/);
  assert.match(one({ needs: 'dam' })[0], /needs is not a list/); assert.match(one({ least: 0 })[0], /least 0/); assert.match(one({ air: 0 })[0], /air 0/);
});

test('a place the world does not have yet may be named: the table still reads', () => { assert.deepEqual(checkShots([{ ...T.SHOTS[0], needs: ['nowhere'] }]), []); });

test('a car\'s own points follow its nose and its size', () => {
  const m = measuresOf(infoOf(hubSizes(7))), car = { bay: 0, nose: Math.PI / 2, len: 6, wid: 2, hgt: 1.5 }, at = (p) => pointAt([p, p], 0, { bay: 0, sun: SUN, car }, m).map((x) => +x.toFixed(6) + 0), mid = m.rr;
  assert.deepEqual(at(['own', '1+2', 0, 0]), [mid, 0.16, 5]);          // two metres past the nose, which points along +z
  assert.deepEqual(at(['own', '-1-1', 0, 1]), [mid, 1.66, -4]);        // a metre behind the tail, level with the roof
  assert.deepEqual(at(['own', 0, '1+1', 0]), [mid + 2, 0.16, 0]);      // a metre off its left side
  assert.deepEqual(at(['nose', 180, 'len+1', 'top+0.5']), [mid, 2.16, -4]);
});

test('a shot by the nose or the size, with no car given, is refused by name', () => { const m = measuresOf(infoOf(hubSizes(7))); assert.throws(() => poseOf(ONE[0], 0, { bay: 0, sun: SUN }, m), /needs the car/); });

for (const n of [7, 14]) test(`no shot pans faster than one frame width in 7 s for its lens (the room of ${n})`, () => {
  const S = hubSizes(n), m = measuresOf(infoOf(S)), k = 40;
  for (const s of T.SHOTS) for (const car of s.family === 'car' ? CARS : [CARS[2]]) { const ctx = ctxOf(S.bays[0], 1, car), still = { ...s, ride: false }; let last = poseOf(still, 0, ctx, m).dir;   // (one that rides is measured against its car, which it goes round with)
    for (let i = 1; i <= k; i++) { const d = poseOf(still, i / k, ctx, m).dir, v = deg(last, d) / (s.dur / k), lens = lensAt(still, i / k, ctx, m), ceil = 2 * Math.atan(18 / lens) * 180 / Math.PI / 7; last = d; assert.ok(v <= ceil, `${s.name}: ${v.toFixed(2)} deg/s against ${ceil.toFixed(2)} at ${lens.toFixed(0)} mm`); } }
});

// ---- the car family: written once, right for every car ----
const STEPS = 8, each = (f) => { for (let n = 1; n <= 24; n++) { const S = hubSizes(n), m = measuresOf(infoOf(S)); for (const [b, bay] of S.bays.entries()) for (let q = 0; q < 8; q++) for (const car of CARS) f({ n, S, m, b, bay, nose: q * Math.PI / 4 + 0.2, car }); } };
test('a car shot stands clear of its car, the cars beside it, the masts, the lamps, the line of light and the columns: 1 to 24 cars, every bay, eight ways round, short car and long', () => {
  const bad = new Set(), slots = new Map();
  each(({ n, S, m, b, bay, nose, car }) => { const key = n * 100 + b; if (!slots.has(key)) slots.set(key, slotOf(S, bay)); const slot = slots.get(key), ctx = ctxOf(bay, nose, car), cx = S.rr * Math.cos(bay), cz = S.rr * Math.sin(bay);
    for (const s of ONE) for (let k = 0; k <= STEPS; k++) { const p = poseOf(s, k / STEPS, ctx, m).pos, [x, y, z] = p, dx = x - cx, dz = z - cz, say = (d, what, least) => { if (d < least) bad.add(`${s.name}: ${d.toFixed(2)} m from ${what} (${n} cars, bay ${b + 1}, a car of ${car.len} m)`); };
      const f = dx * Math.cos(nose) + dz * Math.sin(nose), l = dx * Math.sin(nose) - dz * Math.cos(nose), out = (v, half) => Math.max(0, Math.abs(v) - half);
      say(Math.hypot(out(f, car.len / 2), out(l, car.wid / 2), Math.max(0, y - 0.16 - car.hgt)), 'its own car', 0.3); say(y, 'the floor', 0.25); say(Math.abs(S.ceil - 0.9 - y) + (y > S.ceil - 0.9 ? -99 : 0), 'the ribs of the ceiling', 0.3);
      for (const other of S.bays) if (other !== bay) say(Math.hypot(x - S.rr * Math.cos(other), z - S.rr * Math.sin(other)) - Math.hypot(CARS[1].len, CARS[1].wid) / 2, 'the next car, however it is turned', 0.3);
      for (const q of slot.masts) say(Math.hypot(x - q[0], z - q[2]) - 0.25, 'a mast of its bay', 0.3);
      const [lx, , lz] = slot.local(p); say(Math.hypot(out(lx, 1.6), out(lz, 3.4), Math.max(0, 3.4 - y, y - S.ceil)), 'the lamps over it', 0.3); say(Math.hypot(Math.hypot(x, z) - S.rr, y - 3.9) - 0.1, 'the line of light', 0.3);
      for (const c of S.columns) say(Math.hypot(x - c.x, z - c.z) - S.colR, `a ${c.ring} column`, 0.3); } });
  assert.deepEqual([...bad].slice(0, 20), []);
});

test('no car shot comes too close: at least half the car\'s length fits across the picture where it looks, and the camera is 1.2 m or more from the car', () => {
  const bad = new Set(), S = hubSizes(14), m = measuresOf(infoOf(S)), bay = S.bays[3], nose = 0.7, cx = S.rr * Math.cos(bay), cz = S.rr * Math.sin(bay), out = (v, half) => Math.max(0, Math.abs(v) - half);
  for (const car of CARS) for (const s of ONE) for (let k = 0; k <= 8; k++) { const ctx = ctxOf(bay, nose, car), p = pointAt(s.cam, k / 8, ctx, m), l = pointAt(s.look, k / 8, ctx, m), across = Math.hypot(p[0] - l[0], p[1] - l[1], p[2] - l[2]) * 36 / lensAt(s, k / 8, ctx, m);
    const dx = p[0] - cx, dz = p[2] - cz, d = Math.hypot(out(dx * Math.cos(nose) + dz * Math.sin(nose), car.len / 2), out(dx * Math.sin(nose) - dz * Math.cos(nose), car.wid / 2), Math.max(0, p[1] - 0.16 - car.hgt));
    if (across < car.len / 2) bad.add(`${s.name}: ${across.toFixed(1)} m of a car of ${car.len} m`); if (d < 1.2) bad.add(`${s.name}: ${d.toFixed(2)} m from a car of ${car.len} m`); }
  assert.deepEqual([...bad], []);
});

test('a car shot that is not a close one keeps its car in the picture and lets it fill a good part of it, whatever the car', () => {
  const bad = new Set(), S = hubSizes(14), m = measuresOf(infoOf(S)), bay = S.bays[3];
  for (const car of CARS) for (const s of ONE.filter((q) => q.kind !== 'close')) for (const k of [0, 0.5, 1]) { const cut = ctxOf(bay, 0.7, car), ctx = s.ride ? ctxOf(bay, 0.7 - SPIN * k * s.dur, car) : cut, lens = lensAt(s, k, cut, m), { pos, dir } = poseOf(s, k, cut, m), h = Math.hypot(dir[0], dir[2]), r = [-dir[2] / h, 0, dir[0] / h], u = [-dir[1] * dir[0] / h, h, -dir[1] * dir[2] / h];
    const see = (a, l, t) => { const q = pointAt([['own', a, l, t], ['own', a, l, t]], 0, ctx, m), v = q.map((x, i) => x - pos[i]), z = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]; return z <= 0 ? null : [(v[0] * r[0] + v[2] * r[2]) / z * lens / 18, (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z * lens / 10.125]; };
    const mid = see(0, 0, 0.5), box = [-1, 1].flatMap((a) => [-1, 1].flatMap((l) => [0, 1].map((t) => see(a, l, t)))).filter(Boolean), wide = Math.min(1, Math.max(...box.map((q) => q[0]))) - Math.max(-1, Math.min(...box.map((q) => q[0])));
    if (!mid || Math.abs(mid[0]) > 0.8 || Math.abs(mid[1]) > 0.8) bad.add(`${s.name}: a car of ${car.len} m has its middle at ${mid && mid.map((x) => x.toFixed(2))} (1 is the edge)`); if (wide < 0.6) bad.add(`${s.name}: a car of ${car.len} m fills ${(wide * 50).toFixed(0)} % of the picture's width`); }
  assert.deepEqual([...bad], []);
});

test('a shot of many cars has one in its picture from its first frame to its last, a tenth of the picture wide or more: 1 to 24 cars, every bay, the sun on any side', () => {
  const bad = new Set();
  for (let n = 1; n <= 24; n++) { const S = hubSizes(n), m = measuresOf(infoOf(S)); for (const s of T.SHOTS.filter((q) => q.family === 'cars' && !(q.least > n))) for (const bay of S.bays) for (const sun of [-Math.PI / 2, 0, 1, 2.5]) for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const ctx = { bay, sun }, { pos, dir } = poseOf(s, k, ctx, m), lens = lensAt(s, k, ctx, m), h = Math.hypot(dir[0], dir[2]), r = [-dir[2] / h, 0, dir[0] / h], u = [-dir[1] * dir[0] / h, h, -dir[1] * dir[2] / h]; let most = 0;
    for (const b of S.bays) { const v = [S.rr * Math.cos(b) - pos[0], 0.7 - pos[1], S.rr * Math.sin(b) - pos[2]], z = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2]; if (z <= 1) continue; const x = (v[0] * r[0] + v[2] * r[2]) / z * lens / 18, y = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / z * lens / 10.125; if (Math.abs(x) < 0.85 && Math.abs(y) < 0.9) most = Math.max(most, 5 * lens / 36 / z); }
    if (most < 0.1) bad.add(`${s.name}: ${(most * 100).toFixed(0)} % at ${k}, ${n} cars`); } }
  assert.deepEqual([...bad].slice(0, 20), []);
});

test('a room that does not give a measure is refused by that measure\'s name', () => {
  const { gate, ...rest } = infoOf(hubSizes(7)); assert.ok(Number.isFinite(gate));
  assert.throws(() => measuresOf(rest), /does not give its gate/);
});

// `needs` lists every area a shot shows close to: held by world-idleclear-land.test.js
test('no shot gives away what lies in the cave', () => {
  assert.deepEqual(T.SHOTS.filter((s) => (s.needs || []).includes('cave')).map((s) => s.name), []);
});

test('a shot of one car holds it all the way round as it turns: none of it further out than a fifth past the picture\'s edge, and the camera clear of the circle it sweeps', () => {
  const bad = new Set(), S = hubSizes(14), m = measuresOf(infoOf(S)), bay = S.bays[3], cx = S.rr * Math.cos(bay), cz = S.rr * Math.sin(bay);
  for (const car of CARS) for (const s of ONE) for (const u of [0, 0.25, 0.5, 0.75, 1]) { const { pos, dir } = poseOf(s, u, ctxOf(bay, 0.7, car), m), h = Math.hypot(dir[0], dir[2]), r = [-dir[2] / h, 0, dir[0] / h], sweep = Math.hypot(car.len, car.wid) / 2, off = Math.hypot(pos[0] - cx, pos[2] - cz) - sweep;
    if (off < 1.2) bad.add(`${s.name}: ${off.toFixed(2)} m from the circle of a car of ${car.len} m`);
    if (!s.ride) for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, v = [cx + car.len / 2 * Math.cos(a) - pos[0], 0.6 - pos[1], cz + car.len / 2 * Math.sin(a) - pos[2]], z = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2], x = Math.abs((v[0] * r[0] + v[2] * r[2]) / z * lensAt(s, u, ctxOf(bay, 0.7, car), m) / 18); if (z <= 0 || x > 1.2) bad.add(`${s.name}: the end of a car of ${car.len} m goes out to ${x.toFixed(2)} (1 is the edge)`); } }
  assert.deepEqual([...bad], []);
});

test('a shot that rides its table keeps its place by its car, however far the car has turned', () => {
  assert.equal(SPIN, require('../home/world/turn.js').TURN.BASE);
  const S = hubSizes(14), m = measuresOf(infoOf(S)), bay = S.bays[3], mid = [S.rr * Math.cos(bay), S.rr * Math.sin(bay)], rides = ONE.filter((s) => s.ride); assert.ok(rides.length >= 6, `${rides.length} ride`);
  for (const s of rides) { const held = { ...s, cam: [s.cam[0], s.cam[0]], look: [s.look[0], s.look[0]] };   // its own move left out, only the turn is there
    const at = (u) => { const { pos, dir } = poseOf(held, u, ctxOf(bay, 0.7), m), nose = 0.7 - SPIN * u * s.dur; return [Math.atan2(dir[2], dir[0]) - nose, Math.atan2(pos[2] - mid[1], pos[0] - mid[0]) - nose].flatMap((a) => [Math.cos(a), Math.sin(a)]); };
    for (const u of [0.3, 1]) at(u).forEach((c, i) => assert.ok(Math.abs(c - at(0)[i]) < 1e-6, s.name)); }
});

test('where the lens changes the car keeps its size, and the lens ends where the table says', () => {
  const S = hubSizes(14), m = measuresOf(infoOf(S)), some = T.SHOTS.filter((s) => s.lensTo); assert.ok(some.length >= 1);
  for (const s of some) { const ctx = ctxOf(S.bays[3], 0.7), wide = (u) => { const p = poseOf(s, u, ctx, m), l = pointAt(s.look, u, ctx, m); return Math.hypot(...p.pos.map((x, i) => x - l[i])) * Math.tan(p.fov * Math.PI / 360); };
    for (const u of [0.25, 0.5, 1]) assert.ok(Math.abs(wide(u) / wide(0) - 1) < 1e-6, `${s.name}: ${wide(u)} against ${wide(0)} at ${u}`); const end = lensAt(s, 1, ctx, m); assert.ok(Math.abs(end / s.lensTo - 1) < 0.03, `${s.name}: ends at ${end.toFixed(1)} mm, and the table says ${s.lensTo}`); }
});

test('a riding camera stays by its car through a stop, when the tables turn by the clock and the shot goes on by less', () => {
  const { createIdle } = require('../home/world/idlecam.js'), S = hubSizes(14), room = infoOf(S), bay = S.bays[3], ride = { ...ONE.find((s) => s.ride), dur: 8 }, one = { ...ride, cam: [ride.cam[0], ride.cam[0]], look: [ride.look[0], ride.look[0]] }; let nose = 0.7;
  const idle = createIdle({ room: () => room, bay: () => bay, sun: () => SUN, seed: 1, table: { ...T, RARE: null, ENTRY_S: 0, SHOTS: [one] }, cars: { chosen: () => 0, others: () => [], at: (i, ahead) => ({ bay, nose: nose - SPIN * ahead, ...CARS[2] }) } });
  const hub = { pos: [S.rr * Math.cos(bay), 1, S.rr * Math.sin(bay)], dir: [1, 0, 0], fov: 30 }, off = () => { const { dir } = last, a = Math.atan2(dir[2], dir[0]) - nose; return Math.atan2(Math.sin(a), Math.cos(a)); }; let last = null;
  const step = (dt, gap = dt) => { nose -= SPIN * gap; last = idle.frame(dt, hub, 1) || last; };
  idle.start(1); step(0.01); step(0.01); assert.equal(idle.state().state, 'run'); const was = off(); for (let k = 0; k < 20; k++) step(0.017, 0.09); assert.ok(Math.abs(off() - was) < 1e-6, `${((off() - was) * 180 / Math.PI).toFixed(1)} degrees off its car`);
});
