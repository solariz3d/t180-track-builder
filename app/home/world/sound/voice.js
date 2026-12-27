// app/home/world/sound/voice.js: A CAR'S VOICE, worked out from its own sound bank: what its engine, its turbine and its pump are played from, how high it revs, and
// THE START THAT BELONGS TO IT. No car's bank holds a start of its own, so it is told from what the bank does hold and what the car says of itself (start.js). For bank-worker.js (the hub) and
// tools/hub-sound-page.cjs. No DOM and no dependency: node --test app/test/hub-sound-cars.test.js.
//
//   readVoice(read [, unpack, says, asked]) -> Promise<{ layers, spool, range, plan, pops, ticks, pcm: [{ index, freq, data }], told }>      throws an Error that says why a bank gives no voice
//     read(from, len) -> Promise<{ total, bytes }>   a piece of the file and the file's whole length. A bank is 60 to 80 MB, or 7 packed as Vorbis, and a voice needs a fifth of it
//     unpack   what makes sound of a packed sample: vorbis.js, but for one who only wants to know what is read
//     asked    a promise: he waits for this voice now. Until then it is made with little haste; without it, at once
//     says     { coords, words }: the car's own plain files as text, or null for one that did not come (start.js saysOf)
//     A car with no cylinders ('jet', 'electric' in start.js) has nothing in `layers`: a jet is its bank's own turbine alone, and an electric is made (made.js)
//     layers   the engine's (recipe.js Layer); spool: the turbine's and the pump's, over the turbine's own revs, empty where the car has none
//     range    { idle, top }: the idle its samples were made at, and the revs the car itself is held to, or where its sound ends if it does not say; pops: { catch, cough, light }: its own short sounds for as it catches, coughs, and a turbine lights; ticks: metal cooling
//     pcm      one channel each: the hub hears a thing from one place, so its two sides are mixed here
//   rangeOf(parts); firesOf([{ x, freq, root }]); joined(x, n, over)
import { readBank, findSamples } from './bank.js';
import { recipeOf, partsOf } from './recipe.js';
import { unpack as decoded } from './vorbis.js';
import { saysOf, planOf, idleOf } from './start.js';
import { electricVoice } from './made.js';

const HEAD = 512 * 1024, PIECE = 4 * 1024 * 1024, WHOLE = 16 * 1024 * 1024, NEAR = 256 * 1024, FAR = 16 * 1024 * 1024, MOST = 512 * 1024 * 1024;   // bytes: the first piece, the next ones, a bank that comes whole in the second (the app hands over no more at once), a gap that is read along, how far in the samples' list may stand, the biggest bank
const BESIDE = 6, CALM = 2;   // samples unpacked at a time, each by a decoder of its own: while he waits for them; and before he has asked, when the hub needs the processor more
const LONG = 8, OVER = 0.35;   // s of a loop that is kept, and s its two ends are laid over each other where it was cut
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// the revs it stands at, and the top of a rev in the hub: where the last of its layers has come up whole
export function rangeOf({ idle, revs }) {
  const roots = idle.map((l) => l.root).filter((r) => r > 1).sort((a, b) => a - b), low = roots[roots.length >> 1] || 1800;
  const ends = revs.flatMap((l) => l.curves.filter((c) => c.over === 'rpms' && c.points.length > 1 && c.points.at(-1)[1] > c.points[0][1]).map((c) => c.points.at(-1)[0]));
  return { idle: low, top: Math.max(low * 3, Math.min(16000, ...(ends.length ? [Math.max(...ends)] : []))) };
}

// the car's own limit, where it gives one that its idle leaves room under
export const heldTo = (range, limit) => (limit > range.idle * 1.5 ? { ...range, top: limit } : range);

// how many times a turn it fires, or null where its idle recordings do not say: the one whole order of their own turning, 3 to 9, that stands well over every other but its own half and
// double. A four-stroke engine fires half its cylinders a turn, so 5 is a V10. Held to engines known by name, it speaks for the evenly firing ones and is silent for the rest, never wrong
export function firesOf(idles) {
  const size = new Map();
  for (const { x, freq, root } of idles) { const every = Math.max(1, Math.round(freq / 1500)), n = Math.floor(x.length / every), rate = freq / every, e = new Float64Array(n); if (n < 1000 || !(root > 0)) continue; let all = 0;
    for (let i = 0; i < n; i++) { for (let k = 0; k < every; k++) e[i] += x[i * every + k]; all += e[i] * e[i] / n; e[i] *= 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n); } if (!(all > 0)) continue;
    const at = (hz) => { const w = 2 * Math.cos(2 * Math.PI * hz / rate); let p = 0, q = 0; for (let i = 0; i < n; i++) { const y = e[i] + w * p - q; q = p; p = y; } return Math.sqrt(Math.max(0, p * p + q * q - w * p * q)) * 2 / (n * Math.sqrt(all)); };
    for (let o = 2; o <= 9; o += 0.5) { const hz = root / 60 * o; let most = size.get(o) || 0; for (let h = hz * 0.985; h <= hz * 1.015; h += rate / n) most = Math.max(most, at(h)); size.set(o, most); } }
  const [first] = [...size].filter(([o]) => o >= 3 && Number.isInteger(o)).sort((p, q) => q[1] - p[1]); return first && first[1] > 0.15 && [...size].every(([o, v]) => o === first[0] || o === 2 * first[0] || o === first[0] / 2 || v < first[1] / 2) ? first[0] : null;
}

// a loop cut to n frames, its end laid over what came after it, so it meets itself with no seam
export function joined(x, n, over) {
  if (x.length < n + over) return x; const out = x.slice(0, n);
  for (let i = 0; i < over; i++) { const t = (i + 0.5) / over * Math.PI / 2; out[i] = x[i] * Math.sin(t) + x[n + i] * Math.cos(t); } return out;
}
// a short sound from where it strikes on: a bank's own begin with up to 60 ms of nearly nothing, and what is drawn with a bang would come before it
export function struck(x, freq) { let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); const at = x.findIndex((v) => Math.abs(v) >= 0.3 * top); return top > 0 ? x.slice(Math.max(0, at - Math.round(freq * 0.002))) : x; }
const mono = (chans) => { if (chans.length === 1) return chans[0]; const out = new Float32Array(chans[0].length); for (const c of chans) for (let i = 0; i < out.length; i++) out[i] += c[i] / chans.length; return out; };

// metal cooling: a knock of the car's own, three thousandths of a second of it, ringing in something small and hard
function ticksOf(knock, freq, weight) {
  let at = 0, top = 0; for (let i = 0; i < knock.length; i++) if (Math.abs(knock[i]) > top) { top = Math.abs(knock[i]); at = i; } if (!top) return [];
  const base = 3700 - 1500 * weight;   // the heavier the engine, the lower its metal
  return [1, 1.17, 1.43].map((k) => { const n = Math.round(freq * 0.09), out = new Float32Array(n), grain = Math.round(freq * 0.003); let most = 0;
    for (const [hz, share, die] of [[base * k, 1, 0.011], [base * k * 2.31, 0.55, 0.006], [base * k * 0.53, 0.3, 0.016]]) { const r = Math.exp(-1 / (die * freq)), c = 2 * r * Math.cos(2 * Math.PI * hz / freq); let a = 0, b = 0;
      for (let i = 0; i < n; i++) { const x = i < grain ? knock[Math.min(knock.length - 1, at + i)] / top * (0.5 + 0.5 * Math.cos(Math.PI * i / grain)) : 0, y = x + c * a - r * r * b; b = a; a = y; out[i] += share * y * (1 - r); } }
    for (const v of out) most = Math.max(most, Math.abs(v)); for (let i = 0; i < n; i++) out[i] *= 0.5 / (most || 1) * Math.min(1, (n - i) / (0.2 * n)); return out; });
}

export async function readVoice(read, unpack = decoded, says = {}, asked = Promise.resolve()) {
  const said = saysOf(says), jet = said.kind === 'jet'; if (said.kind === 'electric') return electricVoice(said);
  // ---- the bank's head: the recipe and the list of its samples ----
  const first = await read(0, HEAD), total = first.total; if (!(total >= 12)) throw new Error(`cut off: only ${total} bytes`); if (total > MOST) throw new Error(`a bank of ${total} bytes is too big`);
  const whole = new Uint8Array(total), dv = new DataView(whole.buffer); let have = 0;
  const put = (at, piece) => { if (piece.total !== total) throw new Error('the bank changed while it was read'); if (!piece.bytes.length || at + piece.bytes.length > total) throw new Error('a piece of the bank did not come'); whole.set(piece.bytes, at); return at + piece.bytes.length; };
  const upTo = async (end, most = PIECE) => { while (have < Math.min(end, total)) have = put(have, await read(have, Math.min(most, total - have))); };
  have = put(0, first); let at = -1; if (total <= WHOLE) await upTo(total, WHOLE);   // each ask goes through the page and waits for it, so there are few of them
  while (at < 0) { try { at = findSamples(whole.buffer); } catch (e) { if (have >= Math.min(total, FAR)) throw e; await upTo(have + PIECE); } }
  await upTo(at + 0x40); await upTo(at + 0x40 + dv.getUint32(at + 12, true) + dv.getUint32(at + 16, true));
  const bank = readBank(whole.buffer), recipe = recipeOf(whole.buffer), parts = partsOf(bank, recipe);
  if (!parts.engine && !jet) throw new Error('no engine in the bank: no event has three loops pitched by the revs');
  if (bank.codec !== 'PCM16' && bank.codec !== 'VORBIS') throw new Error(`the bank is ${bank.codec}, and only PCM16 and VORBIS can be decoded`);

  // ---- which of it is wanted. The turbine turns by a clock of its own, `rpm` where the engine's is `rpms`: the event with the most loops over it is the turbine ----
  const events = Object.values(recipe.events).map((e) => e.layers), spinning = events.map((e) => e.filter((l) => l.over === 'rpm' && l.loop && l.sample !== null)).filter((e) => e.length).sort((a, b) => b.length - a.length);
  const turbine = spinning.length && spinning[0].length >= 4 ? spinning[0] : [], spool = turbine.length ? [...turbine, ...spinning.slice(1).flat()] : [], layers = jet ? [] : [...parts.idle, ...parts.revs]; if (jet && !spool.length) throw new Error('no turbine in the bank of a car that has nothing else');
  const knocks = events.flatMap((e) => e.filter((l) => l.over === 'state' && l.pick && l.pick.length)).flatMap((l) => l.pick.map((p) => p.sample)), short = (i) => bank.samples[i].count / bank.samples[i].freq;
  // its short sounds, told by where they are used: in the engine's own event over the foot, as it goes down and as it lifts; and in the turbine's, over its flame. An older bank has none, and its gear knocking home stands in
  const some = (list) => [...new Set(list.flatMap((l) => (l.pick || [{ sample: l.sample }]).map((p) => p.sample)))].filter((i) => i !== null && short(i) < 1.5).sort((a, b) => short(a) - short(b) || a - b).slice(0, 4), foots = jet ? [] : recipe.events[parts.engine].layers.filter((l) => l.over === 'throttle' && !l.loop);
  const down = some(foots.filter((l) => l.from >= 0.5)), pops = { catch: down.length || jet ? down : [...new Set(knocks)].filter((i) => short(i) < 1.5).slice(0, 4), cough: some(foots.filter((l) => l.from < 0.5 && l.to > l.from)), light: some(events.flatMap((e) => e.filter((l) => l.over === 'afterburner' && !l.loop))) }, shots = [...new Set(Object.values(pops).flat())], loops = [...new Set([...layers, ...spool].map((l) => l.sample))];
  const framesOf = (i) => { const s = bank.samples[i]; return Math.min(s.count, Math.round((LONG + OVER) * s.freq)); };
  // what is still to come of them, near ones as one stretch, all asked for side by side
  const stretches = []; for (const [from, end] of [...loops, ...shots].map((i) => { const { from, bytes } = bank.where(i, framesOf(i)); return [Math.max(from, have), from + bytes]; }).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0])) { const l = stretches.at(-1); if (l && from - l[1] < NEAR) l[1] = Math.max(l[1], end); else stretches.push([from, end]); }
  await Promise.all(stretches.flatMap(([from, end]) => Array.from({ length: Math.ceil((end - from) / PIECE) }, (_, k) => [from + k * PIECE, Math.min(end, from + (k + 1) * PIECE)])).map(async ([from, end]) => { for (let o = from; o < end;) o = put(o, await read(o, end - o)); }));

  const sound = async (i, most) => mono(bank.codec === 'VORBIS' ? await unpack(bank.packed(i, most)) : bank.pcm(i, most)), pcm = [];
  const each = async (list, f) => { const out = new Array(list.length); let n = 0; const hand = async () => { while (n < list.length) { const k = n++; out[k] = await f(list[k]); } }; let done; const all = new Promise((r) => { done = r; });
    const more = Promise.race([asked, all]).then(() => Promise.all(Array.from({ length: BESIDE - CALM }, hand))); try { await Promise.all(Array.from({ length: CALM }, hand)); } finally { done(); } await more; return out; };   // several at a time, in the list's own order
  pcm.push(...await each([...loops, ...shots.filter((i) => !loops.includes(i))], async (i) => { const { freq } = bank.samples[i];
    return { index: i, freq, data: loops.includes(i) ? joined(await sound(i, framesOf(i)), Math.round(LONG * freq), Math.round(OVER * freq)) : pops.light.includes(i) ? struck(await sound(i), freq) : await sound(i) }; }));
  const range = jet ? { idle: idleOf('jet', said.limit), top: said.limit } : heldTo(rangeOf(parts), said.limit), slow = parts.idle.filter((l) => l.root).sort((a, b) => a.root - b.root)[0], own = slow && pcm.find((p) => p.index === slow.sample), fires = jet ? null : firesOf([...new Set(parts.idle.filter((l) => l.root === range.idle).map((l) => l.sample))].map((i) => { const p = pcm.find((q) => q.index === i); return { x: p.data, freq: p.freq, root: range.idle }; }));
  const plan = planOf({ idle: range.idle, fires, spool: spool.length > 0, says: said }), ticks = [], struckBy = jet ? pops.light : pops.catch, knock = struckBy.length ? pcm.find((p) => p.index === struckBy[0]) : jet ? null : own;
  if (knock) ticksOf(knock.data, knock.freq, plan.weight).forEach((data, k) => { ticks.push(-1 - k); pcm.push({ index: -1 - k, freq: knock.freq, data }); });
  return { layers, spool, range, plan, pops, ticks, pcm, told: [...parts.why, ...recipe.notes, ...said.told, `start: ${plan.kind}; ${Object.entries(plan.from).map(([k, v]) => `${k} from ${v}`).join(', ')}`, spool.length ? `turbine: ${turbine.length} loops, and ${spool.length - turbine.length} beside it` : 'no turbine in the bank'] };
}
