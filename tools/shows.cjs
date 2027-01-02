'use strict';
// tools/shows.cjs: WRITES THE TABLE OF WHICH PLACES SHOW, from the hub and in each idle shot: app/home/world/areas/shows.json, so that no place need be loaded before somebody can see it.
//   node tools/shows.cjs --eyes <eyes.json>              lays out the eyes for what is no shot: all of the hub's floor and its roof, every flight to the place behind it and back, and that place, on foot and in its slow turns;
//                                                        and every shot whose camera goes with the sun or the chosen bay, from all round: its way in the run of shots is the one of a single hour
//   node tools/shows.cjs <measured.json> [<measured.json> ..]   packs what the card answered: { mark, shots: { name: { runs: { all: { l: [{ n: names from the piece up, seen }] } } } } }, the shots and the eyes in as many files as there are
//   node tools/shows.cjs --check                         only says whether the table is of the land as it is baked, and what has no row
// The table: { land, hub: [places], roof: [places], protos: [places], shots: { name: [places] } }. A place is in a row when one sample of one of its pieces got to the screen from one of that row's eyes; what waves or shines through hides
// nothing. A shot about one car has no row: it stands among the cars, so the hub's row is its own. A place whose pieces went by no name could not be told: that ends the packing.
// Anew after every bake of the land, and after a place, a road or a shot was changed. On another land the table is let be and everything is loaded.
const fs = require('fs'), path = require('path'), OUT = path.join(__dirname, '../app/home/world/areas/shows.json'), W = '../app/home/world/', EYES = ['hub', 'roof', 'protos'];
// the rows' own mark, kept in the table: a place put out of a row by hand, or by a bad merge, no longer fits it (app/test/world-shows.test.js)
const sumOf = (t) => require('crypto').createHash('sha256').update(JSON.stringify([t.land, ...EYES.map((n) => t[n]), Object.entries(t.shots)])).digest('hex').slice(0, 16);
const markNow = async () => { const { markOf } = await import(W + 'outside/seen.js'), it = markOf(require('../app/test/landfile.js').openedLand().at); let s; while (!(s = it.next()).done); return s.value; };
const around = (x, y, z, n, fov, tilt = 0, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + 2 * Math.PI * i / n; return [x, y, z, Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt), fov]; });
const grid = (r, step, f) => { const out = []; for (let x = -r; x <= r; x += step) for (let z = -r; z <= r; z += step) if (Math.hypot(x, z) <= r) out.push(...f(x, z)); return out; };
// the shots that are not one way but many: the camera of each at every bearing of the sun, 10 degrees apart, or at every bay, at three moments of its move
const turning = (S) => { const { poseOf } = require(W + 'idleplace.js'), { SHOTS } = require(W + 'idleshots.js'), out = {};
  const m = { rr: S.rr, half: S.edge, edge: S.edge, rampOut: S.spiral.r1, ramp: S.spiral.rc, a0: S.spiral.a0, rise: S.deckY, gate: S.gate.a, back: S.back.a, gapStep: S.lower.step, trees: [], cols: S.ribs.filter((r) => r.on.length).map((r) => r.a) };
  const suns = Array.from({ length: 36 }, (_, i) => ({ sun: i * Math.PI / 18, bay: S.bays[0] })), bays = S.bays.map((bay) => ({ sun: 0, bay }));
  for (const s of SHOTS) { if (s.family === 'car') continue; const at = (c, u) => { const p = poseOf(s, u, c, m); return [...p.pos, ...p.dir, p.fov]; }, moves = (l) => l.some((c) => [0, 1].some((u) => at(c, u).some((v, k) => Math.abs(v - at(l[0], u)[k]) > 1e-3)));
    const l = [suns, bays].filter(moves).flat().flatMap((c) => [0, 0.5, 1].map((u) => at(c, u))); if (l.length) out[s.name] = l; }
  for (const [n, l] of Object.entries(out)) if (!l.flat().every(Number.isFinite)) throw new Error(`${n}: an eye of it is no place`); return out; };
async function eyes(cars = 14) {
  const { hubSizes } = await import(W + 'hub/sizes.js'), { protosPlan, place, R } = await import(W + 'areas/protos/plan.js'), F = await import(W + 'areas/protos/flight.js'), S = hubSizes(cars), out = {};
  // four looks from a point, 95 degrees wide each in the bench's picture (2 to 1), so that they lap over
  const four = (x, y, z, tilt) => around(x, y, z, 4, 58, tilt, 0.3);
  out.hub = grid(S.edge + 5, 7, (x, z) => [...four(x, 1.75, z, 0), ...(Math.hypot(x, z) > S.rr ? four(x, 2.6, z, 0.1) : [])]);
  out.roof = [...grid(S.lower.r1, 8, (x, z) => (Math.hypot(x, z) < S.openR ? [] : four(x, S.deckY + 1.75, z, 0))), ...Array.from({ length: 16 }, (_, i) => S.spiral.a0 + i * Math.PI / 8).flatMap((a, i) => four(S.spiral.rc * Math.cos(a), S.spiral.y(i / 16 * S.spiral.turn) + 1.75, S.spiral.rc * Math.sin(a), 0))];
  out.protos = []; const look = (p) => { const d = p.target.map((v, k) => v - p.pos[k]), l = Math.hypot(...d); out.protos.push([...p.pos, ...d.map((v) => v / l), p.fov]); };
  const P = protosPlan({ edge: S.gate.r1, back: S.back.a, cars: 3 });
  for (let i = 0; i < cars; i++) { const fly = F.createFlight({ S, P }), go = (done) => { for (let q = 0; q < 900 && fly.state().at !== done; q++) { const p = fly.frame(1 / 60); if (p && q % 14 === 0) look(p); } }; fly.to(i, i % P.bays.length); go('there'); fly.home(i); go('hub'); }
  for (let k = 0; k < P.bays.length; k++) for (let i = 0; i < 12; i++) look(F.turnPose(P, k, i * Math.PI / 6));
  for (const e of grid(R + 1, 8, (x, z) => { const [X, Z] = place(P, x, z); return four(X, P.top + 1.75, Z, 0); })) out.protos.push(e);
  for (let r = P.bridge.from; r < P.c - R + 1; r += 6) out.protos.push(...four(r * Math.cos(P.a), P.top + 1.75, r * Math.sin(P.a), 0));
  return { ...out, ...turning(S) }; }
// a place's group hangs right under the desert, as area-<its name>, or by a name it gave itself (OWN)
const OWN = ['protos'], NONE = /^(desert-|wild-|ring)/;
function rowOf(l, what) { const got = new Set(); if (!l.length) throw new Error(`${what}: nothing was asked there`);
  for (const q of l) { const c = q.n.split(' < '), i = c.lastIndexOf('desert'), top = i > 0 ? c[i - 1] : ''; if (!q.seen || !top || NONE.test(top)) continue; const at = /^area-(.+)$/.exec(top); if (!at && !OWN.includes(top)) throw new Error(`${what}: whose is "${q.n}"?`); got.add(at ? at[1] : top); } return [...got].sort(); }
(async () => {
  const shots = require('../app/home/world/idleshots.js').SHOTS.filter((s) => s.family !== 'car').map((s) => s.name), arg = process.argv.slice(2);
  if (arg[0] === '--eyes') { if (!arg[1]) throw new Error('--eyes: into which file?'); const e = await eyes(); fs.writeFileSync(arg[1], JSON.stringify(e)); console.log(Object.entries(e).map(([n, l]) => `${n} ${l.length}`).join(', ')); return; }
  if (arg[0] === '--check') { const t = JSON.parse(fs.readFileSync(OUT, 'utf8')), ok = t.land === await markNow(), none = [...shots.filter((n) => !t.shots[n]), ...EYES.filter((n) => !Array.isArray(t[n]))]; console.log(ok ? `${Object.keys(t.shots).length} shots, of this land` : 'the table is of another land: measure it again'); if (none.length) console.log('without a row: ' + none.join(', ')); process.exitCode = ok && !none.length ? 0 : 1; return; }
  if (!arg.length) throw new Error('which measured files?'); const mark = await markNow(), t = { land: mark, shots: {} }, { hubSizes } = await import(W + 'hub/sizes.js'), round = turning(hubSizes(14)), whole = new Set();
  for (const f of arg) { const got = JSON.parse(fs.readFileSync(f, 'utf8')); if (got.mark !== mark) throw new Error(`${f} was measured on another land than the one baked here`);
    for (const [n, s] of Object.entries(got.shots)) { const row = rowOf(s.runs.all.l, n); if (EYES.includes(n)) t[n] = row; else if (shots.includes(n)) { t.shots[n] = [...new Set([...(t.shots[n] || []), ...row])].sort(); if (round[n] && s.runs.all.steps === round[n].length) whole.add(n); } else throw new Error(`${f}: no shot is called "${n}"`); } }
  const none = [...shots.filter((n) => !t.shots[n]), ...EYES.filter((n) => !t[n])]; if (none.length) throw new Error('not measured: ' + none.join(', '));
  const once = Object.keys(round).filter((n) => !whole.has(n)); if (once.length) throw new Error('measured at one hour or one bay only, lay out the eyes anew: ' + once.join(', '));
  const say = (o) => JSON.stringify(o), text = `{\n  "land": ${say(t.land)},\n  "sum": ${say(sumOf({ ...t, shots: Object.fromEntries(shots.map((n) => [n, t.shots[n]])) }))},\n${EYES.map((n) => `  "${n}": ${say(t[n])},\n`).join('')}  "shots": {\n${shots.map((n) => `    ${say(n)}: ${say(t.shots[n])}`).join(',\n')}\n  }\n}\n`;
  fs.writeFileSync(OUT, text); console.log(`${shots.length} shots; ` + EYES.map((n) => `${n} ${t[n].length} places`).join(', '));
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
