// app/home/world/sound/voice.js: A CAR'S VOICE, worked out from its own sound bank: what its engine, its turbine and its pump are played from, how high it revs, and
// THE START THAT BELONGS TO IT. No car's bank holds a start of its own, so it is told from what the bank does hold. For bank-worker.js (the hub) and
// tools/hub-sound-page.cjs. No DOM and no dependency: node --test app/test/hub-sound-cars.test.js.
//
//   readVoice(read [, unpack]) -> Promise<{ layers, spool, range, plan, pops, ticks, pcm: [{ index, freq, data }], told }>      throws an Error that says why a bank gives no voice
//     read(from, len) -> Promise<{ total, bytes }>   a piece of the file and the file's whole length. A bank is 60 to 80 MB, or 7 packed as Vorbis, and a voice needs a fifth of it
//     unpack   what makes sound of a packed sample: vorbis.js, but for one who only wants to know what is read
//     layers   the engine's (recipe.js Layer); spool: the turbine's and the pump's, over the turbine's own revs, empty where the car has none
//     range    { idle, top }; pops: samples of its gear knocking home, for the catch; ticks: metal cooling
//     pcm      one channel each: the hub hears a thing from one place, so its two sides are mixed here
//   planOf({ idle, beats, spool }, seed) -> the start (engine.js says what each number does); rangeOf(parts); beatsOf(x, freq, root); joined(x, n, over)
//
// WHERE THE START COMES FROM. The idle's own revs and how many times it fires a turn are measured, and set how fast and in what beat it turns over. Two cars may hold
// the very same engine under two banks; what is left to tell them apart is the bank itself, so the rest is drawn from its own bytes: always the same for one car.
import { readBank, findSamples } from './bank.js';
import { recipeOf, partsOf } from './recipe.js';
import { unpack as decoded } from './vorbis.js';

const HEAD = 512 * 1024, PIECE = 2 * 1024 * 1024, FAR = 16 * 1024 * 1024, MOST = 512 * 1024 * 1024;   // bytes: the first piece, the next ones, how far in the samples' list may stand, the biggest bank
const SALT = 0xcb65472c;   // where the draw begins: the one of sixty thousand that sets the eight banks known on 2026-12-24 furthest apart
const LONG = 8, OVER = 0.35;   // s of a loop that is kept, and s its two ends are laid over each other where it was cut
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// numbers from 0 to 1, always the same ones for one seed
const drawn = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const printOf = (bytes) => { let h = 0x811c9dc5; for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 0x01000193); return h >>> 0; };

// the revs it stands at, and the top of a rev in the hub: where the last of its layers has come up whole
export function rangeOf({ idle, revs }) {
  const roots = idle.map((l) => l.root).filter((r) => r > 1).sort((a, b) => a - b), low = roots[roots.length >> 1] || 1800;
  const ends = revs.flatMap((l) => l.curves.filter((c) => c.over === 'rpms' && c.points.length > 1 && c.points.at(-1)[1] > c.points[0][1]).map((c) => c.points.at(-1)[0]));
  return { idle: low, top: Math.max(low * 3, Math.min(16000, ...(ends.length ? [Math.max(...ends)] : []))) };
}

// how many times a turn it fires, 2 to 8: the strongest beat in how loud the idle is, at that many times its own revs
export function beatsOf(x, freq, root) {
  const every = Math.max(1, Math.round(freq / 4000)), n = Math.min(Math.floor(x.length / every), 16000), e = new Float64Array(n); if (n < 400 || !(root > 0)) return 4;
  let mean = 0; for (let i = 0; i < n; i++) { for (let k = 0; k < every; k++) e[i] += Math.abs(x[i * every + k]); mean += e[i] / n; }
  const size = (hz) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * hz * i * every / freq, v = (e[i] - mean) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); a += v * Math.cos(w); b += v * Math.sin(w); } return Math.hypot(a, b); };
  let best = 4, most = 0; for (let p = 2; p <= 8; p++) for (const off of [0.985, 1, 1.015]) { const s = size(root / 60 * p * off); if (s > most) { most = s; best = p; } }
  return best;
}

// the start: s, revs and shares of 1
export function planOf({ idle, beats, spool }, seed) {
  const u = drawn(seed ^ SALT), heavy = clamp((2200 - idle) / 1200, 0, 1), turn = 0.5 + 0.4 * heavy + 1.7 * u();
  const coughs = Array.from({ length: Math.floor(u() * 3) }, (_, k) => turn * (0.3 + 0.3 * k + 0.25 * u()));
  return { prime: spool ? 0.25 + 0.9 * u() : 0.08, turn, rpm: Math.min(idle * 0.3, 150 + 210 * u()), beats, depth: 0.5 + 0.4 * u(), coughs,
    flare: 0.13 + 0.42 * u(), hold: 0.1 + 0.25 * u(), again: u() < 0.5 ? 0 : 0.45 + 0.5 * u(), pop: 0.25 + 0.6 * u(), pick: u(),
    spin: { light: 4200 + 5200 * u(), rise: 0.5 + 1.1 * u(), rest: 3000 + 2600 * u() } };
}

// a loop cut to n frames, its end laid over what came after it, so it meets itself with no seam
export function joined(x, n, over) {
  if (x.length < n + over) return x; const out = x.slice(0, n);
  for (let i = 0; i < over; i++) { const t = (i + 0.5) / over * Math.PI / 2; out[i] = x[i] * Math.sin(t) + x[n + i] * Math.cos(t); } return out;
}
const mono = (chans) => { if (chans.length === 1) return chans[0]; const out = new Float32Array(chans[0].length); for (const c of chans) for (let i = 0; i < out.length; i++) out[i] += c[i] / chans.length; return out; };

// metal cooling: a knock of the car's own, three thousandths of a second of it, ringing in something small and hard
function ticksOf(knock, freq, u) {
  let at = 0, top = 0; for (let i = 0; i < knock.length; i++) if (Math.abs(knock[i]) > top) { top = Math.abs(knock[i]); at = i; } if (!top) return [];
  const base = 2100 + 1700 * u();
  return [1, 1.17, 1.43].map((k) => { const n = Math.round(freq * 0.09), out = new Float32Array(n), grain = Math.round(freq * 0.003); let most = 0;
    for (const [hz, share, die] of [[base * k, 1, 0.011], [base * k * 2.31, 0.55, 0.006], [base * k * 0.53, 0.3, 0.016]]) { const r = Math.exp(-1 / (die * freq)), c = 2 * r * Math.cos(2 * Math.PI * hz / freq); let a = 0, b = 0;
      for (let i = 0; i < n; i++) { const x = i < grain ? knock[Math.min(knock.length - 1, at + i)] / top * (0.5 + 0.5 * Math.cos(Math.PI * i / grain)) : 0, y = x + c * a - r * r * b; b = a; a = y; out[i] += share * y * (1 - r); } }
    for (const v of out) most = Math.max(most, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= 0.5 / (most || 1) * Math.min(1, (n - i) / (0.2 * n)); return out; });
}

export async function readVoice(read, unpack = decoded) {
  // ---- the bank's head: the recipe and the list of its samples ----
  const first = await read(0, HEAD), total = first.total; if (!(total >= 12)) throw new Error(`cut off: only ${total} bytes`); if (total > MOST) throw new Error(`a bank of ${total} bytes is too big`);
  const whole = new Uint8Array(total), dv = new DataView(whole.buffer); let have = 0;
  const put = (at, piece) => { if (piece.total !== total) throw new Error('the bank changed while it was read'); if (!piece.bytes.length || at + piece.bytes.length > total) throw new Error('a piece of the bank did not come'); whole.set(piece.bytes, at); return at + piece.bytes.length; };
  const upTo = async (end) => { while (have < Math.min(end, total)) have = put(have, await read(have, Math.min(PIECE, total - have))); };
  have = put(0, first); let at = -1;
  while (at < 0) { try { at = findSamples(whole.buffer); } catch (e) { if (have >= Math.min(total, FAR)) throw e; await upTo(have + PIECE); } }
  await upTo(at + 0x40); await upTo(at + 0x40 + dv.getUint32(at + 12, true) + dv.getUint32(at + 16, true));
  const headEnd = Math.min(total, at + 0x40 + dv.getUint32(at + 12, true) + dv.getUint32(at + 16, true)), bank = readBank(whole.buffer), recipe = recipeOf(whole.buffer), parts = partsOf(bank, recipe);
  if (!parts.engine) throw new Error('no engine in the bank: no event has three loops pitched by the revs');
  if (bank.codec !== 'PCM16' && bank.codec !== 'VORBIS') throw new Error(`the bank is ${bank.codec}, and only PCM16 and VORBIS can be decoded`);

  // ---- which of it is wanted. The turbine turns by a clock of its own, `rpm` where the engine's is `rpms`: the event with the most loops over it is the turbine ----
  const events = Object.values(recipe.events).map((e) => e.layers), spinning = events.map((e) => e.filter((l) => l.over === 'rpm' && l.loop && l.sample !== null)).filter((e) => e.length).sort((a, b) => b.length - a.length);
  const turbine = spinning.length && spinning[0].length >= 4 ? spinning[0] : [], spool = turbine.length ? [...turbine, ...spinning.slice(1).flat()] : [], layers = [...parts.idle, ...parts.revs];
  const knocks = events.flatMap((e) => e.filter((l) => l.over === 'state' && l.pick && l.pick.length)).flatMap((l) => l.pick.map((p) => p.sample)), short = (i) => bank.samples[i].count / bank.samples[i].freq;
  const pops = [...new Set(knocks)].filter((i) => short(i) < 1.5).slice(0, 4), loops = [...new Set([...layers, ...spool].map((l) => l.sample))];
  const framesOf = (i) => { const s = bank.samples[i]; return Math.min(s.count, Math.round((LONG + OVER) * s.freq)); };
  for (const i of [...loops, ...pops]) { const { from, bytes } = bank.where(i, framesOf(i)), end = from + bytes; for (let o = Math.max(from, have); o < end;) o = put(o, await read(o, Math.min(PIECE, end - o))); }

  const sound = async (i, most) => mono(bank.codec === 'VORBIS' ? await unpack(bank.packed(i, most)) : bank.pcm(i, most)), pcm = [];
  for (const i of loops) { const { freq } = bank.samples[i]; pcm.push({ index: i, freq, data: joined(await sound(i, framesOf(i)), Math.round(LONG * freq), Math.round(OVER * freq)) }); }
  for (const i of pops) pcm.push({ index: i, freq: bank.samples[i].freq, data: await sound(i) });
  const range = rangeOf(parts), slow = parts.idle.filter((l) => l.root).sort((a, b) => a.root - b.root)[0], own = slow && pcm.find((p) => p.index === slow.sample), beats = own ? beatsOf(own.data, own.freq, slow.root) : 4;
  const seed = printOf(whole.subarray(0, headEnd)), u = drawn(seed ^ 0x5bd1e995), ticks = [], knock = pops.length ? pcm.find((p) => p.index === pops[0]) : own;
  if (knock) ticksOf(knock.data, knock.freq, u).forEach((data, k) => { ticks.push(-1 - k); pcm.push({ index: -1 - k, freq: knock.freq, data }); });
  return { layers, spool, range, plan: planOf({ idle: range.idle, beats, spool: spool.length > 0 }, seed), pops, ticks, pcm, told: [...parts.why, ...recipe.notes, spool.length ? `turbine: ${turbine.length} loops, and ${spool.length - turbine.length} beside it` : 'no turbine in the bank'] };
}
