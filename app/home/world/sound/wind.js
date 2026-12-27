// app/home/world/sound/wind.js: THE DESERT'S OWN SOUND: wind over open sand by day, a stiller wind by night, the one easing into the other with the hub's sun. Two recordings
// (wind/, their makers and licence in wind/sources.txt). Quieter and duller in the hall than outside it.
//
//   makeWind({ S, day, volume, open, gust })  -> { start(), here(on), frame(eye), volume(v), levels(), sounding(), room(), dispose() }
//     S         hub/sizes.js's; day() -> 0 night to 1 day; volume() -> 0 to 1, his slider
//     start()   the world stands: from now on it may be fetched. Nothing is fetched, opened or unpacked before
//     here(on)  whether the hub is before him. Away from it all is silent and nothing is worked on
//     frame     a drawn frame, with the eye's place [x, y, z]; it looks four times a second
//     levels()  { day, night, hall, volume } as they are asked for now, plain factors
//     open      what makes the sound, given for the test
//     gust(eye) -> { g, high }  the gust that stands where the ear is, 0 to 1, and how strong the wind is (kit/wind.js): it swells as the leaves go. Left out: even
//   swellOf({ g, high })  how much louder or softer that makes it, a plain factor: none to speak of when it is calm, half as loud again in a gust of a strong one
//   mixOf(day) -> [day's, night's], together always one loudness      hallOf([x, y, z], S) -> 0 outside to 1 well inside
//   roundsOf(seconds) -> [{ from, to }, ...]     the layers of a recording, of unlike length
//
// NO LOOP TO HEAR. Two layers of one recording sound together, each going round a part of it; the parts are of unlike length and each begins somewhere else every time, so the same
// two moments do not meet again for hours. Where a round ends, its last FADE seconds lie over the beginning of the next.
// IN PIECES. Nine minutes unpacked would be 140 MB. A recording lies in its file as short pieces, each a whole Ogg of its own that runs a little into the next (wind.json says
// where each begins); one is unpacked shortly before it is due, by the browser, off the page's thread, and let go after it. The pieces are laid on the sound's own clock, so a slow
// frame cannot be heard, and a piece that comes too late begins softly. (An <audio> would stream it, but the app lets one play the player's own music and nothing else.)
export const FADE = 6, LEVEL = { day: -28.5, night: -32.5 };   // s; LUFS before the slider. With both sliders as they come it blows about as loud as a car idles beside one, night 4 dB softer; 10 dB under the car, read in the hub, nobody would have heard it
const AHEAD = 9, LOOK = 1500, HALL = 0.6, OPEN_HZ = 15000, HALL_HZ = 2600;   // s laid ahead; ms between looks; what is left of it in the hall, and how much of its top
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const mixOf = (day) => { const d = Math.min(1, Math.max(0, day)) * Math.PI / 2; return [Math.sin(d), d > 1.5707 ? 0 : Math.cos(d)]; };
export const hallOf = ([x, y, z], S) => (1 - smooth(S.edge - 6, S.edge + 4, Math.hypot(x, z))) * (1 - smooth(S.ceil - 1, S.deckY + 1.5, y));
export const roundsOf = (T) => [{ from: 0, to: T * 0.93 }, { from: T * 0.39, to: T }];
export const swellOf = ({ g, high }) => 1 + (g - 0.5) * Math.min(1, high);
const loudness = (lufs) => 10 ** (lufs / 20);

const HERE = (f) => new URL(f, import.meta.url).href, got = async (f) => { const r = await fetch(HERE(f)); if (!r.ok) throw new Error(`${f} answered ${r.status}`); return r; };
/** the sound itself: a room of its own, asleep whenever it is not wanted */
async function openRoom() {
  const index = await (await got('./wind/wind.json')).json(), files = Object.fromEntries(await Promise.all(['day', 'night'].map(async (k) => [k, await (await got(`./wind/${index[k].file}`)).arrayBuffer()])));
  const ctx = new AudioContext({ latencyHint: 'playback', sampleRate: index.rate });
  return { ctx, index, piece: (k, i) => ctx.decodeAudioData(files[k].slice(index[k].at[i], index[k].at[i + 1])) };   // (slice: the unpacking takes the bytes with it)
}

/** one layer: rounds of a part of a recording, laid one over the end of the other. All times are the sound's own clock's */
export function layer({ ctx, index, piece }, kind, { from, to }, into, dice = Math.random) {
  const { piece: LONG, over: OVER } = index, on = new Map(); let round = null, busy = false, off = false;
  const curve = (up) => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2));   // two of them over each other are as loud as one round
  const begin = (t, at) => { const gain = ctx.createGain(); gain.gain.value = 0; gain.connect(into); const end = t + to - at; gain.gain.setValueCurveAtTime(curve(true), t, FADE); gain.gain.setValueCurveAtTime(curve(false), end - FADE, FADE); return { gain, end, next: t, at }; };
  const lay = async () => {
    const r = round, i = Math.floor(r.at / LONG + 1e-9), skip = r.at - i * LONG, buffer = await piece(kind, i); if (off) return;
    const late = ctx.currentTime + 0.05 - r.next, t = r.next + Math.max(0, late), a = skip + Math.max(0, late), b = Math.min(LONG, to - i * LONG); r.next += b - skip; r.at = i * LONG + b;
    if (b - a > 2 * OVER) { const s = ctx.createBufferSource(), g = ctx.createGain(), end = t + b - a; s.buffer = buffer; s.connect(g); g.connect(r.gain);   // the piece before it says the same in these OVER seconds: straight lines add up to one
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + OVER); g.gain.setValueAtTime(1, end); g.gain.linearRampToValueAtTime(0, end + OVER); s.start(t, a, b - a + OVER); on.set(s, r); s.onended = () => { on.delete(s); s.disconnect(); g.disconnect(); if (round !== r && ![...on.values()].includes(r)) r.gain.disconnect(); }; }
    if (r.at >= to - 1e-6) round = begin(r.end - FADE, from);
  };
  return {
    /** lays what is due within AHEAD seconds; asked again while it still does, it does nothing */
    async look() { if (busy || off) return; busy = true; try { if (!round) round = begin(ctx.currentTime + 0.1, from + dice() * Math.max(0, to - from - 3 * FADE)); while (!off && round.next < ctx.currentTime + AHEAD) await lay(); } finally { busy = false; } },
    stop() { off = true; for (const s of on.keys()) { try { s.stop(); } catch { /* it was not begun */ } } on.clear(); if (round) round.gain.disconnect(); },
  };
}

export function makeWind({ S, day, volume, open = openRoom, gust = () => ({ g: 0.5, high: 0 }) }) {
  let R = null, opening = null, over = false, may = false, shown = false, awake = false, timer = null, rest = null, looked = -Infinity, eye = [0, 1.7, 0], loud = volume(), out = null; const kinds = new Map();
  const glide = (p, v, tc) => { const t = R.ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); };
  const wanted = () => may && shown && !over && loud > 0;
  const levels = () => { const [d, n] = mixOf(day()), h = hallOf(eye, S); return { day: d, night: n, hall: h, volume: loud * loud }; };
  const build = () => { const { ctx } = R, node = (type, v) => { const n = type === 'gain' ? ctx.createGain() : ctx.createBiquadFilter(); if (type === 'gain') n.gain.value = v; else { n.type = type; n.frequency.value = v; n.Q.value = 0.5; } return n; };
    out = { near: node('gain', 1), tone: node('lowpass', OPEN_HZ), vol: node('gain', loud * loud), hush: node('gain', 0) }; out.near.connect(out.tone); out.tone.connect(out.vol); out.vol.connect(out.hush); out.hush.connect(ctx.destination);
    for (const k of ['day', 'night']) { const g = node('gain', 0); g.connect(out.near); kinds.set(k, { g, on: null, idle: 0 }); } };
  // the levels as they should be now, and what each recording has to lay for them. One that is not heard is let go
  const tend = () => { if (!R || !awake) return; const l = levels();
    glide(out.near.gain, (1 + (HALL - 1) * l.hall) * swellOf(gust(eye)), 0.5); glide(out.tone.frequency, OPEN_HZ * (HALL_HZ / OPEN_HZ) ** l.hall, 0.5);
    for (const [k, q] of kinds) { const heard = l[k] > 0.003; glide(q.g.gain, heard ? l[k] * loudness(LEVEL[k] - R.index[k].lufs) * Math.SQRT1_2 : 0, 1.5);   // (two layers: together as loud as one)
      if (heard) { q.idle = 0; if (!q.on) q.on = roundsOf(R.index[k].seconds).map((r) => layer(R, k, r, q.g)); for (const y of q.on) y.look().catch((e) => failed(e)); }
      else if (q.on && ++q.idle > 8) { q.on.forEach((y) => y.stop()); q.on = null; } } };
  const failed = (e) => { if (over) return; console.warn(`the desert's wind stays silent: ${(e && e.message) || e}`); may = false; tell(); };
  const again = () => { if (R && awake && R.ctx.state === 'suspended') R.ctx.resume(); };   // a page that has not been touched yet may be kept silent: the first touch wakes it
  const tell = () => {
    if (!wanted()) { if (!awake) return; awake = false; clearInterval(timer); timer = null; glide(out.hush.gain, 0, 0.04); clearTimeout(rest); rest = setTimeout(() => { rest = null; if (R && !awake) R.ctx.suspend(); }, 260); return; }   // its clock stands with it, and goes on where it was
    if (!R) { if (!opening) opening = open().then((r) => { opening = null; if (over) { r.ctx.close(); return; } R = r; build(); tell(); }, (e) => { opening = null; failed(e); }); return; }
    if (awake) return; awake = true; clearTimeout(rest); rest = null; R.ctx.resume(); glide(out.hush.gain, 1, 0.9); tend(); timer = setInterval(tend, LOOK); };
  const touch = ['pointerdown', 'keydown']; if (typeof window !== 'undefined') for (const k of touch) window.addEventListener(k, again, { capture: true, passive: true });
  return {
    start() { may = true; tell(); }, here(on) { shown = !!on; tell(); },
    frame(at, now = performance.now()) { if (now - looked < 250) return; looked = now; eye = [at[0], at[1], at[2]]; if (awake) { const h = hallOf(eye, S); glide(out.near.gain, (1 + (HALL - 1) * h) * swellOf(gust(eye)), 0.5); glide(out.tone.frequency, OPEN_HZ * (HALL_HZ / OPEN_HZ) ** h, 0.5); } },
    volume(v) { if (!(v >= 0 && v <= 1)) throw new Error(`wind: a volume is 0 to 1 (${v})`); loud = v; if (R) glide(out.vol.gain, v * v, 0.03); tell(); },
    levels, sounding: () => awake, room: () => (R ? { ...R, out } : null),
    dispose() { if (over) return; over = true; if (typeof window !== 'undefined') for (const k of touch) window.removeEventListener(k, again, { capture: true }); clearInterval(timer); clearTimeout(rest); if (!R) return; if (awake) glide(out.hush.gain, 0, 0.04); awake = false; const r = R; R = null; setTimeout(() => { for (const q of kinds.values()) if (q.on) q.on.forEach((y) => y.stop()); r.ctx.close(); }, 260); },
  };
}
