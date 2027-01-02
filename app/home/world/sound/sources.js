// app/home/world/sound/sources.js: THE HUB AS A ROOM FOR SOUND. Whatever sounds in it has a place; the listener walks and turns, and the thing stays where it stands.
//
//   makeSoundscape(ctx, S, { placeAt, echo, hides })  -> { out, hall, add(source), listen(listener), quiet(on), volume(v), echoed(on), dispose() }
//     S         hubSizes(N): where the concrete is. S.hall (hub/speakers_plan.js withHall): the protos' hall, a second room with a floor and a roof of its own
//     placeAt   places.js; echo: a node that takes one channel and gives two, told the place by echo.port.postMessage (echo.js, 'hub-echo')
//     hides     (a, b, S) -> 0..1, how much concrete stands between two points; `blocked`, unless another is given. hall: the way into the echo, for what is to be in it once
//     source    { at: [x, y, z], forward: [x, y, z] | null, out: AudioNode, reach = 4, fall = 1, loud = 1, box = false, share = null, early = null, soon = false }   reach: m inside which it is not louder; fall: how it goes down beyond that (reachOf); loud: times its own
//               level, straight and in the hall; box: a loudspeaker's
//               own limits; share: how much of it the echo gets, hallShare if not given; early: [s, s], the waits of its two bounces held fixed (a tune's: one that changes as one walks is a swirl); soon: it is there at once and does not glide up from nothing (a thing that is over in half a second)
//     add       -> { move(at, forward), remove() }
//     listener  { at, forward }
//   ceiling(x)                  the very last thing: as it was up to 0.8 of full scale, and bent over softly above, never past 0.99 however loud
//   hallShare(reach, forward)   what a source owes the hall. places.js counts its echo from the sound 1 m off, and a source here is as loud `reach` m off as it is close by: so it is
//               reach times what comes out. One with a front sends less to its sides and back (aim), and the hall gets the mean of all ways, not the front's
//   reachOf(d, reach, fall)     1 out to its reach, then down: by half for each doubling of the way with a fall of 1, as in the open, by 3 dB with 0.5
//   side(at, forward, to), blocked(a, b, S), earsOf(at, me)    the sums, no sound: hub-sound-sources.test.js
//
// A SOURCE GOES THREE WAYS. Straight: quieter by the way's length, duller off to its side and behind concrete, and from where it stands. Early: once off the floor and
// once off the slab over it, each from where it struck. Late: into the one echo, whose level hardly falls with the way; that balance is what says how far off a thing is.
// The straight sound carries NO delay for its way: with one, two speakers of one track would beat against each other as one walks, and the pitch would bend.
// Nothing is set at once: all of it glides. A cut of the camera (over CUT metres) is a short dip, and everything is put in place while it is silent.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const GLIDE = 0.035, CUT = 8, DIP = 0.02, C = 343;   // s; m in one step; s down and s up; m/s
const OPEN_HZ = 16000, SHUT_HZ = 700;                 // where the straight sound is cut off in the open, and through concrete

export const reachOf = (d, reach = 4, fall = 1) => (reach / Math.max(reach, d)) ** fall;
const REAR = 0.4, fronted = (front) => REAR + (1 - REAR) * front;   // how loud a source with a front is, by side(): this much right behind it
const AROUND = Math.sqrt((1 - REAR ** 3) / (3 * (1 - REAR)));       // the same over all ways, by power: side() is even over a ball
export const hallShare = (reach = 4, forward = null) => reach * (forward ? AROUND : 1);
// how far off a source's own front the listener stands: 1 in front, 0 behind
export function side(at, forward, to) {
  if (!forward) return 1; const v = [to[0] - at[0], to[1] - at[1], to[2] - at[2]], l = Math.hypot(...v), f = Math.hypot(...forward); if (l < 0.3 || f < 1e-6) return 1;
  return clamp(0.5 + 0.5 * (v[0] * forward[0] + v[1] * forward[1] + v[2] * forward[2]) / (l * f), 0, 1);
}
// how much concrete stands between two points, 0..1: the slab outside its opening. It comes on over half a metre of height, so nobody walking up the spiral meets a step
export function blocked(a, b, S) {
  const y = S.ceil + S.slabT / 2, da = a[1] - y, db = b[1] - y; if (da * db >= 0) return 0;
  const t = da / (da - db), r = Math.hypot(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t);
  return smooth(S.openR - 1.5, S.openR + 1.5, r) * (1 - smooth(S.lower.r1 - 1.5, S.lower.r1 + 1.5, r)) * smooth(0, 0.5, Math.min(Math.abs(da), Math.abs(db)));
}

// WHERE A THING IS HEARD, for two ears: how much later and how much duller and quieter it comes to the ear turned away. right: 1 to the listener's right, -1 to the left;
// ahead: 1 before them, -1 behind. The browser's own ears (HRTF) step from one stored shape to the next as one moves, and each step was a tick 14 to 21 dB under a
// steady tone; these glide. They cannot tell above from below
const HEAD = 0.0875 / 343, LATE = 0.0004;   // s: half a head's width; the wait both ears have, so the nearer one can be early
export function earsOf(at, me) {
  const v = [at[0] - me.at[0], at[1] - me.at[1], at[2] - me.at[2]], l = Math.hypot(...v), f = me.forward, F = Math.hypot(f[0], f[2]) || 1; if (l < 0.3) return { right: 0, ahead: 1, ears: [{ late: LATE, gain: 1, hz: 18000 }, { late: LATE, gain: 1, hz: 18000 }] };
  const right = clamp((-v[0] * f[2] + v[2] * f[0]) / (l * F), -1, 1), ahead = clamp((v[0] * f[0] + v[2] * f[2]) / (l * F), -1, 1), a = Math.asin(right), way = HEAD * (a + right), back = 1 - 0.45 * smooth(0, 1, -ahead);
  return { right, ahead, ears: [-1, 1].map((e) => { const off = Math.max(0, -e * right); return { late: LATE - e * way / 2, gain: 1 - 0.55 * off, hz: 18000 * Math.pow(0.16, off) * back }; }) };
}

// the room a place is in, by its floor and its ceiling; null in the open
export function roomOf(p, S) { const H = S.hall; if (Math.hypot(p[0], p[2]) < S.edge) return p[1] < S.ceil ? { floor: S.floor, ceil: S.ceil } : null; return H && Math.hypot(p[0] - H.x, p[2] - H.z) < H.r && p[1] < H.under ? { floor: H.top, ceil: H.under } : null; }

const BEND = 0.8, ROOF = 0.99, ROOM = 4;   // where the bending begins; the most that leaves; times full scale the curve is drawn for (a shaper holds what is past its ends at them)
export const ceiling = (x) => { const a = Math.abs(x); return a <= BEND ? x : Math.sign(x) * (BEND + (ROOF - BEND) * Math.tanh((a - BEND) / (ROOF - BEND))); };

export function makeSoundscape(ctx, S, { placeAt, echo, hides = blocked }) {
  const out = ctx.createGain(), hush = ctx.createGain(), dry = ctx.createGain(), send = ctx.createGain(), wet = ctx.createGain(), top = ctx.createDynamicsCompressor(), fit = ctx.createGain(), roof = ctx.createWaveShaper(), list = new Set();
  send.channelCount = 1; send.channelCountMode = 'explicit'; send.channelInterpretation = 'speakers';
  top.threshold.value = -4; top.knee.value = 3; top.ratio.value = 16; top.attack.value = 0.003; top.release.value = 0.12;   // the last guard, not a tone. It stands after the volume: before it, a loud thing was squashed first and turned down then
  dry.connect(hush); send.connect(echo); echo.connect(wet); wet.connect(hush); hush.connect(out); out.connect(top); top.connect(fit); fit.connect(roof); roof.connect(ctx.destination);
  fit.gain.value = 1 / ROOM; roof.curve = Float32Array.from({ length: 8193 }, (_, i) => ceiling((i / 4096 - 1) * ROOM));   // the guard lets the first thousandths of a loud thing through; nothing passes this
  let me = { at: [0, 1.7, 0], forward: [0, 0, -1] }, told = null, toldAt = -1, vol = 1; const L = ctx.listener;
  const glide = (p, v, t, tc = GLIDE) => p.setTargetAtTime(v, t, tc), node = (type, set) => { const n = ctx.createBiquadFilter(); n.type = type; set(n); return n; };
  const panner = (model) => { const p = ctx.createPanner(); p.panningModel = model; p.distanceModel = 'linear'; p.rolloffFactor = 0; return p; };   // the level by distance is ours, below
  const put = (p, at, t, tc) => { glide(p.positionX, at[0], t, tc); glide(p.positionY, at[1], t, tc); glide(p.positionZ, at[2], t, tc); };

  // where each way of a source ends up for the listener as they stand
  const aim = (s, t, tc) => { const { at, forward } = s, d = Math.hypot(at[0] - me.at[0], at[1] - me.at[1], at[2] - me.at[2]), wall = hides(at, me.at, S), front = side(at, forward, me.at);
    glide(s.level.gain, reachOf(d, s.reach, s.fall) * fronted(front) * (1 - 0.8 * wall), t, tc);
    earsOf(at, me).ears.forEach((e, i) => { const h = s.heads[i]; glide(h.wait.delayTime, e.late, t, tc); glide(h.gain.gain, e.gain, t, tc); glide(h.dull.frequency, e.hz, t, tc); });
    glide(s.dull.frequency, Math.exp(Math.log(OPEN_HZ) + (Math.log(SHUT_HZ) - Math.log(OPEN_HZ)) * wall) * (0.3 + 0.7 * front), t, tc);
    // the floor's and the slab's bounce: the source seen in the mirror of each. Only where both stand in the same storey
    const mine = roomOf(me.at, S), own = roomOf(at, S), inRoom = !!mine && !!own && mine.floor === own.floor;
    for (const e of s.early) { const m = [at[0], 2 * (own || S)[e.plane] - at[1], at[2]], D = Math.hypot(m[0] - me.at[0], m[1] - me.at[1], m[2] - me.at[2]);
      glide(e.gain.gain, (e.always || inRoom ? 1 : 0) * 0.5 * reachOf(D, s.reach, s.fall) * (1 - wall), t, tc); if (e.late === null) glide(e.delay.delayTime, clamp((D - d) / C, 0, 0.09), t, tc < GLIDE ? tc : 0.06); put(e.pan, m, t, tc); } };
  const ears = (t, tc) => { if (L.positionX) { glide(L.positionX, me.at[0], t, tc); glide(L.positionY, me.at[1], t, tc); glide(L.positionZ, me.at[2], t, tc); glide(L.forwardX, me.forward[0], t, tc); glide(L.forwardY, me.forward[1], t, tc); glide(L.forwardZ, me.forward[2], t, tc); }
    else { L.setPosition(...me.at); L.setOrientation(...me.forward, 0, 1, 0); } };
  const tellRoom = (t, force) => { if (!force && t - toldAt < 0.05) return; const p = placeAt(me.at, S), key = JSON.stringify(p); toldAt = t; if (key === told) return; told = key; echo.port.postMessage(p); };

  const add = ({ at, forward = null, out: from, reach = 4, fall = 1, loud = 1, box = false, share = null, early = null, soon = false }) => {
    if (!at || !at.every(Number.isFinite)) throw new Error('soundscape: a source needs a place');
    const s = { at: [...at], forward: forward && [...forward], reach, fall, level: ctx.createGain(), dull: node('lowpass', (n) => { n.Q.value = 0.5; }), pan: ctx.createChannelMerger(2), into: ctx.createGain(), send: ctx.createGain(), made: [] };
    s.level.gain.value = 0; s.send.gain.value = share === null ? hallShare(reach, forward) : share; s.into.gain.value = loud; s.into.channelCount = 1; s.into.channelCountMode = 'explicit'; let head = s.into;
    if (box) { const lo = node('highpass', (n) => { n.frequency.value = 65; n.Q.value = 0.7; }), hi = node('lowpass', (n) => { n.frequency.value = 13000; n.Q.value = 0.6; }); s.into.connect(lo); lo.connect(hi); head = hi; s.made.push(lo, hi); }
    from.connect(s.into); head.connect(s.dull); s.dull.connect(s.level);
    s.heads = [0, 1].map((i) => { const h = { wait: ctx.createDelay(0.01), gain: ctx.createGain(), dull: node('lowpass', (n) => { n.frequency.value = 18000; n.Q.value = 0.4; }) }; h.wait.delayTime.value = LATE; s.level.connect(h.wait); h.wait.connect(h.dull); h.dull.connect(h.gain); h.gain.connect(s.pan, 0, i); s.made.push(h.wait, h.gain, h.dull); return h; });
    s.pan.connect(dry); head.connect(s.send); s.send.connect(send);
    s.early = [{ plane: 'floor', always: false }, { plane: 'ceil', always: false }].map((e, i) => { const n = { ...e, late: early ? early[i] : null, delay: ctx.createDelay(0.1), gain: ctx.createGain(), tone: node('lowpass', (f) => { f.frequency.value = 6000; f.Q.value = 0.5; }), pan: panner('equalpower') }; n.gain.gain.value = 0; if (n.late !== null) n.delay.delayTime.value = n.late;
      head.connect(n.delay); n.delay.connect(n.tone); n.tone.connect(n.gain); n.gain.connect(n.pan); n.pan.connect(dry); return n; });
    list.add(s); aim(s, ctx.currentTime, soon ? 0.001 : GLIDE);
    return { move: (p, f = s.forward) => { s.at = [...p]; s.forward = f && [...f]; aim(s, ctx.currentTime, GLIDE); },
      remove: () => { if (!list.delete(s)) return; from.disconnect(s.into); for (const n of [s.into, ...s.made, s.dull, s.level, s.pan, s.send, ...s.early.flatMap((e) => [e.delay, e.tone, e.gain, e.pan])]) n.disconnect(); } }; };

  // where the listener is: once a frame, or whenever they have moved. `t`: the sound's own time, for a walk written ahead
  const listen = ({ at, forward }, t = ctx.currentTime) => {
    if (![...at, ...forward].every(Number.isFinite)) throw new Error('soundscape: the listener needs a place and a way they face');
    const far = Math.hypot(at[0] - me.at[0], at[1] - me.at[1], at[2] - me.at[2]), turned = Math.abs(forward[0] - me.forward[0]) + Math.abs(forward[1] - me.forward[1]) + Math.abs(forward[2] - me.forward[2]); if (far < 1e-3 && turned < 1e-3 && told) return;
    me = { at: [...at], forward: [...forward] };
    if (far > CUT) { glide(dry.gain, 0, t, DIP / 4); glide(dry.gain, 1, t + 1.5 * DIP, DIP / 3); ears(t + DIP, 0.001); for (const s of list) aim(s, t + DIP, 0.001); } else { ears(t, GLIDE); for (const s of list) aim(s, t, GLIDE); }
    tellRoom(t, far > CUT); };
  const quiet = (on) => glide(hush.gain, on ? 0 : 1, ctx.currentTime, 0.03);   // 0.1 s to nothing, on the sound's own clock: no frame of the picture is needed
  const volume = (v) => { if (!(v >= 0 && v <= 1)) throw new Error(`soundscape: a volume is 0 to 1 (${v})`); vol = v; glide(out.gain, vol * vol, ctx.currentTime, 0.03); };
  const echoed = (on) => glide(wet.gain, on ? 1 : 0, ctx.currentTime, 0.05);
  return { out, hall: send, add, listen, quiet, volume, echoed, dispose: () => { echo.port.postMessage(null); for (const s of [...list]) { list.delete(s); for (const n of [s.into, ...s.made, s.dull, s.level, s.pan, s.send, ...s.early.flatMap((e) => [e.delay, e.tone, e.gain, e.pan])]) n.disconnect(); } for (const n of [send, echo, wet, dry, hush, top, fit, roof, out]) n.disconnect(); } };
}
