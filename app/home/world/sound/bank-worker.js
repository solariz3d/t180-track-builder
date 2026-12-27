// app/home/world/sound/bank-worker.js: a car's voice read off the page's thread (voice.js): sorting out 15 MB of samples on it would hold a frame. The worker has no way to
// a file, so it asks the page for each piece.
//   page -> { id, says, wanted }  begin (says: voice.js); { id, now: true }  he waits for it from here on        worker -> { id, ask, from, len }     page -> { id, ask, total, bytes } or { id, ask, message }
//   worker -> { id, ok: true, voice } or { id, ok: false, message }
import { readVoice } from './voice.js';
const waiting = new Map(), wanted = new Map(); let asked = 0;   // wanted: a voice in the making -> says that he waits for it
self.onmessage = async ({ data }) => {
  if (data.ask) { const w = waiting.get(data.ask); waiting.delete(data.ask); if (!w) return; if (data.message) w.rej(new Error(data.message)); else w.res({ total: data.total, bytes: data.bytes }); return; }
  const { id, says } = data; if (data.now) { const w = wanted.get(id); if (w) w(); return; }
  try {
    const voice = await readVoice((from, len) => new Promise((res, rej) => { const ask = ++asked; waiting.set(ask, { res, rej }); self.postMessage({ id, ask, from, len }); }), undefined, says, new Promise((r) => { wanted.set(id, r); if (data.wanted) r(); }));
    self.postMessage({ id, ok: true, voice }, [...new Set(voice.pcm.map((p) => p.data.buffer))]);
  } catch (e) { self.postMessage({ id, ok: false, message: (e && e.message) || String(e) }); } finally { wanted.delete(id); }
};
