// app/home/world/sound/music.js: THE PLAYER'S OWN MUSIC, OUT OF THE SPEAKERS THAT STAND IN THE HUB (hub/speakers_plan.js). Nothing is opened, loaded or heard until they press
// play, and none of it sounds while the hub is not before them. Which song, and whether, is the controller's (home/controller.js tunes); this makes it so.
//
//   makeMusic({ N, hall, song, volume, from, ended, failed, press, state, say, open })  -> { tell(), here(on), key(code, repeat), line(), frame(eye, dir, revving), volume(v), sounding(), place(), dispose() }
//     hall      the protos' hall (areas/protos/plan.js protosPlan) where there is one: four more of the same speakers stand in it, on the same song
//     song()    { url, name, turn } while music is on, else null. turn: a new number each time a song is to begin from its beginning
//     from      { name, s }: where a song is taken up again, once, for a hub that went and came back (place() of the one before it: the same shape, or null while nothing is on)
//     ended(turn), failed(turn, why)    that one is over; it cannot be played. press('play' | 'stop' | 'next'); state() -> { on, folder, name }, for the line; say(): the line has changed
//     here      whether the hub is before them. Away from it the song waits where it is, and goes on when they are back, if it was not stopped meanwhile
//     open      what makes the sound, given for the test: async () -> { load(url, turn, back, s), at(), play(), hold(ring), clear(), listen(eye, dir), dip(on), volume(v), dispose() }
//
// ONE PLAYER, SEVERAL SPEAKERS (speakers.js): one song on one clock, so they never drift apart. It is streamed: the page holds a few seconds of it.
// ITS OWN ROOM: another AudioContext than the cars', with an echo of its own, so neither changes how the other sounds, and either can sleep.
import { hubSizes } from '../hub/sizes.js';
import { speakerSpots, withHall } from '../hub/speakers_plan.js';
const HERE = (f) => new URL(f, import.meta.url).href, PLAY = 'KeyM', NEXT = 'KeyN', CLOSE = 3.2;   // m from which a speaker can be worked

// the sound itself: a song streamed by an <audio>, into the speakers
async function openRoom(N, hall, loud) {
  const ctx = new AudioContext({ latencyHint: 'playback' });
  try {
    const [{ makeSoundscape }, { placeAt }, { speakersOf, hides }] = await Promise.all([import('./sources.js'), import('./places.js'), import('./speakers.js'), ctx.audioWorklet.addModule(HERE('./echo.js'))]), S = withHall(hubSizes(N), hall);
    const echo = new AudioWorkletNode(ctx, 'hub-echo', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }), scape = makeSoundscape(ctx, S, { placeAt, echo, hides }); scape.volume(loud);
    const boxes = speakersOf(ctx, scape, S), el = new Audio(), song = ctx.createMediaElementSource(el), fade = ctx.createGain(); el.crossOrigin = 'anonymous'; el.preload = 'auto'; fade.gain.value = 0; song.connect(fade); fade.connect(boxes.into);
    let rest = null, change = null, going = false, back = null, turn = null; const to = (v, tc) => { fade.gain.cancelScheduledValues(ctx.currentTime); fade.gain.setTargetAtTime(v, ctx.currentTime, tc); };
    const tell = (what, why) => { if (back && turn !== null) back(what, turn, why); };
    el.onended = () => tell('ended'); el.onerror = () => { if (el.getAttribute('src')) tell('failed', (el.error && (el.error.message || ['', 'stopped', 'it could not be fetched', 'it does not decode', 'it is no kind of music this can play'][el.error.code])) || 'it could not be played'); };
    el.onplaying = () => { if (going) to(1, 0.05); };
    const start = () => { if (!going || change !== null || !el.getAttribute('src')) return; const p = el.play(); if (p) p.catch((e) => { if (e && e.name === 'NotAllowedError') tell('failed', 'the page was not allowed to play it'); }); };   // (what else goes wrong comes as `error`; a play broken off by a new song is none)
    return {
      ctx, scape, el,
      load(url, n, tellBack, s = 0) { back = tellBack; turn = n; clearTimeout(change); to(0, 0.02); el.onloadedmetadata = s > 0 ? () => { el.onloadedmetadata = null; if (s < el.duration - 1) el.currentTime = s; } : null; change = setTimeout(() => { change = null; el.src = url; start(); }, el.paused ? 0 : 90); },
      at: () => (change === null && el.getAttribute('src') ? el.currentTime : 0),   // the last one is let down first, so no song is cut with a click
      play() { going = true; clearTimeout(rest); rest = null; scape.quiet(false); ctx.resume(); if (!el.paused) to(1, 0.05); start(); },
      hold(ring) { going = false; if (ring) to(0, 0.03); else scape.quiet(true); clearTimeout(rest); rest = setTimeout(() => { el.pause(); rest = setTimeout(() => { rest = null; ctx.suspend(); }, ring ? 3500 : 0); }, 130); },   // stopped: the hall rings out; he has left: at once
      clear() { turn = back = null; clearTimeout(change); change = setTimeout(() => { change = null; el.pause(); el.removeAttribute('src'); el.load(); }, 130); },
      listen: (at, forward) => { scape.listen({ at, forward }); boxes.hear(at); }, dip: boxes.dip, volume: scape.volume,
      dispose() { going = false; back = null; clearTimeout(change); clearTimeout(rest); scape.quiet(true); setTimeout(() => { el.pause(); el.removeAttribute('src'); el.load(); boxes.dispose(); scape.dispose(); ctx.close(); }, 130); },
    };
  } catch (e) { ctx.close(); throw e; }
}

export function makeMusic({ N, hall = null, song, volume, from = null, ended = () => {}, failed = () => {}, press = () => {}, state = () => ({ on: false, folder: null }), say = () => {}, open = () => openRoom(N, hall, volume()) }) {
  let R = null, opening = null, shown = true, over = false, turn = null, runs = false, close = false, told = null, looked = 0, heard = -1; const S = withHall(hubSizes(N), hall), spots = [...speakerSpots(S), ...(S.hall ? S.hall.spots : [])];
  const back = (what, n, why) => { if (over || n !== turn) return; if (what === 'ended') ended(n); else failed(n, why); };
  const music = {
    // what is wanted against what is: called whenever either may have changed
    tell() {
      const w = over ? null : song();
      if (!w || !shown) { if (R && runs) { runs = false; R.hold(!w && shown); } if (R && !w && turn !== null) { turn = null; R.clear(); } return; }
      if (!R) { if (!opening) opening = open().then((r) => { opening = null; if (over) { r.dispose(); return; } R = r; R.volume(volume()); music.tell(); }, (e) => { opening = null; const now = song(); if (!over && now) { turn = now.turn; failed(now.turn, `the hub's speakers did not open: ${(e && e.message) || e}`); } }); return; }
      if (w.turn !== turn) { turn = w.turn; const s = from && from.name === w.name ? from.s : 0; from = null; R.load(w.url, w.turn, back, s); }
      if (!runs) { runs = true; heard = -1; R.play(); } },
    here(on) { shown = !!on; music.tell(); },
    key(code, repeat = false) { if (code !== PLAY && code !== NEXT) return false; if (!repeat && !over) press(code === NEXT ? 'next' : state().on ? 'stop' : 'play'); return true; },
    // what the speaker they stand at can do, in words; '' away from one
    line() { if (!close) return ''; const s = state(); return !s.folder ? 'your own music can play here: choose its folder in Settings ▸ The hub' : s.on ? `M · stop the music · N · next${s.name ? `\n${s.name}` : ''}` : 'M · play your music'; },
    // a drawn frame, on foot or while it sounds: the listener thirty times a second, which the glides join; the line ten times
    frame(eye, dir, revving = false, now = performance.now()) {
      if (R && runs) { R.dip(revving); if (now - heard >= 30) { heard = now; R.listen(eye, dir); } }
      if (now - looked < 100) return; looked = now; close = spots.some((q) => eye[1] - (q.y || 0) < 3 && Math.hypot(q.x - eye[0], q.z - eye[2]) < CLOSE); const l = music.line(); if (l !== told) { told = l; say(); } },
    volume: (v) => { if (R) R.volume(v); }, sounding: () => runs, room: () => R,
    place() { const w = over ? null : song(); return !w ? null : { name: w.name, s: R && turn === w.turn ? R.at() : from && from.name === w.name ? from.s : 0 }; },
    dispose() { over = true; runs = false; if (R) { const r = R; R = null; r.dispose(); } },
  };
  return music;
}
