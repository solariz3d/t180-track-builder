// app/home/world/idleplace.js: WHERE AN IDLE SHOT'S CAMERA STANDS, with no DOM and no GPU. The room's measures, a point of the shot table resolved
// in the room, a shot's pose at a moment, and what is wrong with a table. idlecam.js is the director that runs the shots; idleshots.js is the table.
// node --test app/test/world-idleshots.test.js.
//
//   measuresOf(info)            the room's measures from W.solar.info(), or a throw naming the measure it does not give
//   pointAt(pair, u, ctx, m)    a point of the table at u in [0, 1] of its move -> [x, y, z]. ctx is { bay, sun, car }: bay the chosen car's bay and sun the
//                               sun's bearing (rad); car { bay, nose, len, wid, hgt }, the car a car shot is about: its bay, the bearing its nose points at
//                               now (rad), its length, width and height (m). Left out, the points about a car take the chosen bay's middle, and
//                               those that need its nose or its size throw
//   poseOf(shot, u, ctx, m)     -> { pos: [x, y, z], dir: [x, y, z] (unit), fov (vertical, deg) }. A shot with `ride` goes round with its car: ctx.car.nose is where the nose points at the
//                               cut, and SPIN (rad/s, turn.js TURN.BASE) says where it points u of the shot later. One with `lensTo` keeps what it looks at the same size: the lens grows
//                               as the camera's distance from it does
//   ridden(shot, u, ctx, car)   ctx for a shot on screen, at u: one that rides goes by the car as it stands now
//   lensAt(shot, u, ctx, m)     the lens at u, mm
//   checkShots(shots)           -> problems (strings); an empty list: the table runs
//   vfov(lens), deckAt(a, m)    a lens's vertical field of view; the ramp's deck height at a bearing
(function () {
'use strict';

const D2R = Math.PI / 180;
const REFS = new Set(['car', 'nose', 'own', 'bay', 'sun', 'room', 'ramp', 'gate', 'col', 'across', 'gap', 'map']), KINDS = new Set(['wide', 'mid', 'close']), NAMES = ['rampOut', 'ramp', 'half', 'edge', 'rr'];
const OF_CAR = new Set(['car', 'nose', 'own']), ALONE = new Set([...OF_CAR, 'map']), FAMILIES = new Set(['car', 'cars', 'inside', 'hub', 'world']);   // ALONE: a move stays in one of these
const SPIN = 0.36;     // rad/s: the tables' slow turn (turn.js TURN.BASE); the nose's bearing goes down by it
const DECK_H = 0.16;   // m: the turntable's top, which a car stands on (ringlayout.js H)
const DIST = /^(rampOut|ramp|half|edge|rr)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/, DECK = /^deck\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/;

// the room's measures, from W.solar.info(): rr; edge, the open side; ramp { rc, rout, a0, rise } (rc its lane's middle, a0 the bearing it starts at, rise metres in its one
// turn; its eased ends put the deck within about 0.2 m of an even climb); gate, the gateway's bearing; gapStep, from one opening between the ring's
// pillars to the next (the gateway's middle is one); trees, the bearings of the trees on the planted edge; cols, the bearings of the lines of columns;
// back, the bearing of the way out at the hub's back
function measuresOf(info) {
  const r = info.ramp, m = { rr: +info.rr, half: +info.edge, rampOut: +r.rout, ramp: +r.rc, a0: +r.a0, rise: +r.rise, gate: +info.gate, back: +info.back, gapStep: +info.gapStep, trees: [...info.trees], cols: [...info.cols] };
  for (const [k, v] of Object.entries(m)) if (Array.isArray(v) ? !v.every(Number.isFinite) || (k === 'cols' && !v.length) : !Number.isFinite(v)) throw new Error(`the idle cameras: the room does not give its ${k}`);
  return m;
}
// a distance at bearing a: metres, or a measure plus or minus metres; the room is round, so edge and half are the same open side on every bearing
const distOf = (v, m) => { if (typeof v === 'number') return v; const x = DIST.exec(String(v).trim()); if (!x) throw new Error(`"${v}" is not a distance`);
  const base = m[x[1] === 'edge' ? 'half' : x[1]];
  return base + (x[2] ? (x[2] === '-' ? -1 : 1) * +x[3] : 0); };
const deckAt = (a, m) => ((((a - m.a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * m.rise;
// a height: metres, or 'deck+n' (n m above the ramp's deck at angle a); -> { deck: bool, h }
const heightOf = (v) => { if (typeof v === 'number') return { deck: false, h: v }; const x = DECK.exec(String(v).trim()); if (!x) throw new Error(`"${v}" is not a height`);
  return { deck: true, h: x[1] ? (x[1] === '-' ? -1 : 1) * +x[2] : 0 }; };
// metres along one of the car's own axes: a share of its half (or of its height), plus or minus metres: '1+2.2' is 2.2 m past the nose, '-1-2' 2 m behind the tail
const SHARE = /^(-?\d+(?:\.\d+)?)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/;
const shareOf = (v, unit) => { const x = SHARE.exec(String(v).trim()); if (!x) throw new Error(`"${v}" is not a share of the car`); return +x[1] * unit + (x[2] ? (x[2] === '-' ? -1 : 1) * +x[3] : 0); };
// round the car, by its nose: a distance from its middle ('len+2' is 2 m past its half length), a height ('top+0.4' over its roof)
const ROUND = /^(len|top)\s*(?:([+-])\s*(\d+(?:\.\d+)?))?$/;
const roundOf = (v, name, base) => { if (typeof v === 'number') return v; const x = ROUND.exec(String(v).trim()); if (!x || x[1] !== name) throw new Error(`"${v}" is not a number, or ${name} plus or minus metres`); return base + (x[2] ? (x[2] === '-' ? -1 : 1) * +x[3] : 0); };
const on = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
// the middle of the opening between two pillars nearest bearing a that has no tree standing in it
const TREE_R = 1.7, apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const gapAt = (a, m) => { const k0 = Math.round((a - m.gate) / m.gapStep), open = (g) => m.trees.every((t) => apart(t, g) * m.half > TREE_R);
  for (let j = 0; j < 12; j++) for (const k of [k0 + j, k0 - j]) { const g = m.gate + k * m.gapStep; if (open(g)) return g; }
  return m.gate + k0 * m.gapStep; };
const refOf = (ref, ctx, m) => (ref === 'bay' ? ctx.bay : ref === 'sun' ? ctx.sun : ref === 'ramp' ? m.a0 : ref === 'gate' ? m.gate
  : ref === 'col' ? m.cols.reduce((b, c) => (on(c - ctx.bay) < on(b - ctx.bay) ? c : b))
  : ref === 'across' ? m.cols.reduce((b, c) => (apart(c, ctx.bay + Math.PI) < apart(b, ctx.bay + Math.PI) ? c : b)) : 0);   // col: the first line of columns past the chosen bay; across: the one nearest its far side

// a point of the table, resolved in the room's polar terms: { a (rad), r, h: { deck, h } }
const polar = (p, ctx, m) => { const a = p[0] === 'gap' ? gapAt(p[1] * D2R, m) : refOf(p[0], ctx, m) + p[1] * D2R; return { a, r: distOf(p[2], m), h: heightOf(p[3]) }; };
// the two ends of a move, at u in [0, 1], evenly round the centre (an orbit stays an orbit, a push along a line stays on it)
function pointAt(pair, u, ctx, m) {
  // a place on the map, in the world's metres: x, z, and how high over the hub's floor
  if (pair[0][0] === 'map') return [1, 3, 2].map((k) => lerp(pair[0][k], pair[1][k], u));
  // round the car itself: 'car' from straight out of the ring, 'nose' from where its nose points; an orbit is an orbit of the car
  if (OF_CAR.has(pair[0][0])) { const c = ctx.car || { bay: ctx.bay }, cx = m.rr * Math.cos(c.bay), cz = m.rr * Math.sin(c.bay), ref = pair[0][0];
    if (ref !== 'car' && !(Number.isFinite(c.nose) && c.len > 0 && c.wid > 0 && c.hgt > 0)) throw new Error('the idle cameras: a shot by the car\'s nose or size needs the car (its bay, nose, len, wid and hgt)');
    // in its own axes: along (1 the nose's tip, -1 the tail), across (1 its left side), up (1 its top)
    if (ref === 'own') { const [f, s, h] = [[1, c.len / 2], [2, c.wid / 2], [3, c.hgt]].map(([k, unit]) => lerp(shareOf(pair[0][k], unit), shareOf(pair[1][k], unit), u)), x = Math.cos(c.nose), z = Math.sin(c.nose);
      return [cx + f * x + s * z, DECK_H + h, cz + f * z - s * x]; }
    const [a, b] = pair.map((p) => (ref === 'car' ? { a: c.bay + p[1] * D2R, r: distOf(p[2], m), h: heightOf(p[3]).h } : { a: c.nose + p[1] * D2R, r: roundOf(p[2], 'len', c.len / 2), h: roundOf(p[3], 'top', DECK_H + c.hgt) })), t = lerp(a.a, b.a, u), r = lerp(a.r, b.r, u);
    return [cx + r * Math.cos(t), lerp(a.h, b.h, u), cz + r * Math.sin(t)]; }
  const p = polar(pair[0], ctx, m), q = polar(pair[1], ctx, m), a = p.a + (q.a - p.a) * u, r = p.r + (q.r - p.r) * u;
  const h = p.h.h + (q.h.h - p.h.h) * u + (p.h.deck || q.h.deck ? deckAt(a, m) : 0);
  return [r * Math.cos(a), h, r * Math.sin(a)];
}
const vfov = (lens) => 2 * Math.atan(10.125 / lens) / D2R;   // a 36 x 20.25 mm frame (the research's table)
const unit = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// a shot with bearings to keep out of (`off`): the sun's bearing, turned as little as brings the camera's whole way clear of them
function clearSun(shot, ctx, m) {
  const off = shot.off.map(([mid, side]) => [mid === 'back' ? m.back / D2R : mid, side]);
  const [a, b] = shot.cam.map((p) => p[1]), lo = Math.min(a, b), hi = Math.max(a, b), sun = ctx.sun / D2R, wrap = (d) => ((d + 180) % 360 + 360) % 360 - 180;
  const hits = (s) => off.some(([mid, side]) => Math.abs(wrap(s + (lo + hi) / 2 - mid)) < side + (hi - lo) / 2 - 1e-6);
  if (!hits(sun)) return ctx;
  const ways = off.flatMap(([mid, side]) => [-1, 1].map((k) => sun + wrap(mid + k * (side + (hi - lo) / 2) - (lo + hi) / 2 - sun))).filter((s) => !hits(s)).sort((p, q) => Math.abs(p - sun) - Math.abs(q - sun));
  return ways.length ? { ...ctx, sun: ways[0] * D2R } : ctx;
}
// where the car's nose points u of a shot that rides its table: the camera goes round with it, so the part it looks at stays and the hall slides by behind
const riding = (shot, u, ctx) => (shot.ride && ctx.car && Number.isFinite(ctx.car.nose) ? { ...ctx, car: { ...ctx.car, nose: ctx.car.nose - SPIN * u * shot.dur } } : ctx);
// the same for a shot that is running: the car as it stands NOW. The tables turn by the clock and a shot by the world's step, which a stop cuts short (loop.js), so what was reckoned at the cut slips off its car
const ridden = (shot, u, ctx, car) => (shot.ride && car ? { ...ctx, car: { ...car, nose: car.nose + SPIN * u * shot.dur } } : ctx);
const seenAt = (shot, u, was, m) => { const ctx = riding(shot, u, shot.off ? clearSun(shot, was, m) : was); return [pointAt(shot.cam, u, ctx, m), pointAt(shot.look, u, ctx, m)]; };
const farOf = ([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
const lensAt = (shot, u, ctx, m) => (shot.lensTo ? shot.lens * farOf(seenAt(shot, u, ctx, m)) / farOf(seenAt(shot, 0, ctx, m)) : shot.lens);
function poseOf(shot, u, ctx, m) {
  const [pos, at] = seenAt(shot, u, ctx, m);
  return { pos, dir: unit([at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]]), fov: vfov(lensAt(shot, u, ctx, m)) };
}
const lerp = (a, b, w) => a + (b - a) * w;

// what is wrong with a table, one line each (an empty list: it runs)
function checkShots(shots) {
  const bad = [], dummy = { rr: 30, half: 48, rampOut: 19.65, ramp: 16.2, a0: 0, rise: 7.85, gate: 0, back: Math.PI, gapStep: 0.1, trees: [], cols: [0] };
  if (!Array.isArray(shots) || !shots.length) return ['SHOTS is not a list of shots'];
  shots.forEach((s, i) => {
    const at = `shot ${i + 1} (${(s && s.name) || 'no name'})`;
    if (!s || typeof s !== 'object') { bad.push(`${at}: not a shot`); return; }
    if (!(s.lens > 0)) bad.push(`${at}: lens ${s.lens} is not a length in mm`);
    if (s.lensTo !== undefined && !(s.lensTo > 0)) bad.push(`${at}: lensTo ${s.lensTo} is not a length in mm`);
    if (s.ride && ![...(Array.isArray(s.cam) ? s.cam : []), ...(Array.isArray(s.look) ? s.look : [])].every((p) => p && (p[0] === 'own' || p[0] === 'nose'))) bad.push(`${at}: it rides its car's table, so cam and look are told by the car's nose (own or nose)`);
    if (!(s.dur > 0)) bad.push(`${at}: dur ${s.dur} is not a time in s`);
    if (!KINDS.has(s.kind)) bad.push(`${at}: kind "${s.kind}" is not wide, mid or close`);
    if (s.family !== undefined && !FAMILIES.has(s.family)) bad.push(`${at}: family "${s.family}" is not ${[...FAMILIES].join(', ')}`);
    if (s.needs !== undefined && !(Array.isArray(s.needs) && s.needs.every((x) => typeof x === 'string' && x))) bad.push(`${at}: needs is not a list of the areas' names`);
    if (s.least !== undefined && !(Number.isInteger(s.least) && s.least > 0)) bad.push(`${at}: least ${s.least} is not a number of cars`);
    if (s.air !== undefined && !(s.air >= 1)) bad.push(`${at}: air ${s.air} is not 1 m or more`);
    if (s.off !== undefined && !(Array.isArray(s.off) && s.off.every((q) => Array.isArray(q) && q.length === 2 && (q[0] === 'back' || Number.isFinite(q[0])) && q[1] > 0) && Array.isArray(s.cam) && s.cam.every((p) => p && p[0] === 'sun'))) bad.push(`${at}: off is not [bearing, degrees to either side] pairs of a shot whose camera goes with the sun`);
    for (const k of ['ev', 'evNight']) if (s[k] !== undefined && !Number.isFinite(s[k])) bad.push(`${at}: ${k} ${s[k]} is not a number`);
    for (const k of ['cam', 'look']) {
      if (!Array.isArray(s[k]) || s[k].length !== 2) { bad.push(`${at}: ${k} is not [from, to]`); continue; }
      s[k].forEach((p, e) => {
        const where = `${at}: ${k} ${e ? 'to' : 'from'}`;
        if (!Array.isArray(p) || p.length !== 4) { bad.push(`${where} is not [from, degrees, distance, height]`); return; }
        if (!REFS.has(p[0])) bad.push(`${where}: "${p[0]}" is not ${[...REFS].join(', ')}`);
        if (p[0] === 'map') { for (const k of [1, 2, 3]) if (!Number.isFinite(p[k])) bad.push(`${where}: ${p[k]} is not metres on the map`); return; }
        if (p[0] === 'own') { for (const k of [1, 2, 3]) try { shareOf(p[k], 1); } catch (e) { bad.push(`${where}: ${e.message}`); } return; }
        if (!Number.isFinite(p[1])) bad.push(`${where}: ${p[1]} is not degrees`);
        if (p[0] === 'nose') { for (const [k, name] of [[2, 'len'], [3, 'top']]) try { roundOf(p[k], name, 1); } catch (e) { bad.push(`${where}: ${e.message}`); } return; }
        try { distOf(p[2], dummy); } catch (e) { bad.push(`${where}: ${e.message} (a number, or ${NAMES.join(', ')} plus or minus metres)`); }
        try { heightOf(p[3]); } catch (e) { bad.push(`${where}: ${e.message} (a number, or deck plus or minus metres)`); }
      });
      const kinds = s[k].map((p) => (Array.isArray(p) ? p[0] : null)); if (kinds[0] !== kinds[1] && kinds.some((q) => ALONE.has(q))) bad.push(`${at}: ${k} goes from "${kinds[0]}" to "${kinds[1]}", which do not share a middle`);
      if (s.family === 'car' && !kinds.every((q) => OF_CAR.has(q))) bad.push(`${at}: a car shot's ${k} is not told by the car, so it would not hold for every car`);
      if (s.family && s.family !== 'car' && kinds.some((q) => q === 'own' || q === 'nose')) bad.push(`${at}: ${k} needs one car's nose, and only a car shot is given one`);
    }
  });
  return bad;
}

const api = { checkShots, pointAt, poseOf, ridden, lensAt, measuresOf, vfov, deckAt, SPIN, FAMILIES: [...FAMILIES] };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else if (typeof window !== 'undefined') window.T180IdlePlace = api;
})();
