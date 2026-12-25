// hub-sound-bank.test.js: node --test app/test/hub-sound-bank.test.js. The reader of a car's sound bank (app/home/world/sound/bank.js) and of how its samples are
// played (recipe.js), on a small bank built here in memory: no car's file is opened, and nothing is played.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { readBank, packetsOf } = require('../home/world/sound/bank.js'), { headersOf, unpack } = require('../home/world/sound/vorbis.js'), { SETUPS } = require('../home/world/sound/vorbis_setups.js'), { recipeOf, partsOf, levelAt } = require('../home/world/sound/recipe.js');

const u32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeUInt32LE(x >>> 0, i * 4)); return b; };
const u16 = (...v) => { const b = Buffer.alloc(2 * v.length); v.forEach((x, i) => b.writeUInt16LE(x, i * 2)); return b; };
const f32 = (...v) => { const b = Buffer.alloc(4 * v.length); v.forEach((x, i) => b.writeFloatLE(x, i * 4)); return b; };
const arrayOf = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const chunk = (kind, body) => Buffer.concat([Buffer.from(kind), u32(body.length), body, Buffer.alloc(body.length & 1)]);
const list = (form, ...kids) => chunk('LIST', Buffer.concat([Buffer.from(form), ...kids]));
const riff = (...kids) => { const b = Buffer.concat([Buffer.from('FEV '), ...kids]); return Buffer.concat([Buffer.from('RIFF'), u32(b.length), b]); };

// samples: [{ name, rate (its place in the bank's list of rates), more (a rate given in full), pcm: [[numbers] per channel] }]
function fsb5(samples, { codec = 2, count = null } = {}) {
  const heads = [], data = [], names = []; let at = 0, name = samples.length * 4;
  for (const s of samples) {
    const n = s.pcm[0].length, body = Buffer.alloc(Math.ceil(n * s.pcm.length * 2 / 32) * 32);
    for (let f = 0; f < n; f++) s.pcm.forEach((c, k) => body.writeInt16LE(c[f], (f * s.pcm.length + k) * 2));
    const h = Buffer.alloc(8); h.writeBigUInt64LE((s.more ? 1n : 0n) | (BigInt(s.rate) << 1n) | (BigInt(s.pcm.length - 1) << 5n) | (BigInt(at / 32) << 7n) | (BigInt(count ?? n) << 34n));
    heads.push(h, ...(s.more ? [u32((4 << 1) | (2 << 25), s.more)] : [])); data.push(body); at += body.length;
    names.push(Buffer.from(s.name + '\0'));
  }
  const table = Buffer.concat([u32(...names.map((b) => { const o = name; name += b.length; return o; })), ...names]), h = Buffer.concat(heads);
  return Buffer.concat([Buffer.from('FSB5'), u32(1, samples.length, h.length, table.length, at, codec), Buffer.alloc(0x3c - 28), h, table, ...data]);
}
const SAMPLES = [
  { name: 'first', rate: 8, pcm: [[1, -2, 3]] },
  { name: 'second', rate: 9, pcm: [[100, 200, 300, 400, 500, 600, 700, 800, 900, 1000], [-1, -2, -3, -4, -5, -6, -7, -8, -9, -32768]] },
  { name: 'third', rate: 8, more: 12345, pcm: [[7, 8, 9, 10]] },
];
const small = (o) => riff(chunk('SND ', fsb5(SAMPLES, o)));

test('the table of names has no count in front: each sample has its own name, not its neighbour\'s', () => {
  const b = readBank(arrayOf(small()));
  assert.equal(b.codec, 'PCM16');
  assert.deepEqual(b.samples, [{ index: 0, name: 'first', freq: 44100, chans: 1, count: 3 }, { index: 1, name: 'second', freq: 48000, chans: 2, count: 10 }, { index: 2, name: 'third', freq: 12345, chans: 1, count: 4 }]);
  // the same table with a count put in front is refused, not read one off
  const raw = fsb5(SAMPLES), names = 0x3c + raw.readUInt32LE(12); raw.writeUInt32LE(3, names);
  assert.throws(() => readBank(arrayOf(raw)), /names/);
});

test('a stereo sample comes out as two channels, and the one after it begins where it should', () => {
  const b = readBank(arrayOf(small())), [l, r] = b.pcm(1);
  assert.deepEqual([...l].map((x) => x * 32768), SAMPLES[1].pcm[0]); assert.deepEqual([...r].map((x) => x * 32768), SAMPLES[1].pcm[1]);
  assert.deepEqual([...b.pcm(2)[0]].map((x) => x * 32768), [7, 8, 9, 10]); assert.equal(b.pcm(0).length, 1);
  assert.throws(() => b.pcm(3), /no sample 3/);
});

test('a file that is cut off, is no bank, or says more than it holds is refused with the reason', () => {
  const whole = small();
  assert.throws(() => readBank(arrayOf(whole.subarray(0, whole.length - 40))), /cut off: the file's header says \d+ bytes and it has \d+/);
  const bare = fsb5(SAMPLES);
  assert.throws(() => readBank(arrayOf(bare.subarray(0, bare.length - 1))), /cut off: the samples end at byte \d+/);
  assert.throws(() => readBank(arrayOf(bare.subarray(0, 30))), /cut off/); assert.throws(() => readBank(new ArrayBuffer(0)), /cut off/);
  assert.throws(() => readBank(arrayOf(riff(chunk('FMT ', u32(80, 0))))), /no FSB5/);
  assert.throws(() => readBank(arrayOf(small({ count: 5000 }))), /sample 0 says 5000 frames and has bytes for 16/);
});

// ---- a bank packed as Vorbis ----
// packets with nothing in them but the bit that tells a long block (2048 frames) from a short one (256)
const packed = (blocks) => Buffer.concat([...blocks.map((long) => Buffer.concat([u16(3), Buffer.from([long ? 2 : 0, 9, 9])])), u16(0), Buffer.from('what the padding holds')]);
test('packets are walked by the size before each, up to the 0 that ends them, and no more of them than the frames asked for need', () => {
  const all = packetsOf(packed([0, 1, 1, 0])); assert.equal(all.packets.length, 4); assert.equal(all.frames, 576 + 1024 + 576); assert.deepEqual([...all.packets[1]], [2, 9, 9]);
  assert.equal(packetsOf(packed([0, 1, 1, 0]), 577).packets.length, 3); assert.deepEqual(packetsOf(new Uint8Array(0)), { packets: [], frames: 0 });
  assert.throws(() => packetsOf(Uint8Array.of(200, 0, 2, 9)), /past the end/);
});
test('each setup header is the one its number names, and a number that is not known is said', () => {
  for (const [n, text] of Object.entries(SETUPS)) assert.equal(zlib.crc32(Buffer.from(text, 'base64')), Number(n));
  const h = Buffer.from(headersOf(48000, 2, 0xa4f666fc)); assert.deepEqual([...h.subarray(0, 3)], [2, 30, 16]); assert.equal(h.readUInt32LE(3 + 12), 48000); assert.equal(h[3 + 11], 2); assert.equal(h.subarray(49, 56).toString('latin1'), '\x05vorbis');
  assert.throws(() => headersOf(48000, 2, 0x1234), /not known \(0x1234\)/);
});
test('a packed bank says so in plain words where there is no decoder, or where a sample does not name its setup', async () => {
  await assert.rejects(unpack({ freq: 48000, chans: 1, setup: 0xa4f666fc, packets: [], frames: 0 }), /no decoder for it here/); assert.throws(() => readBank(arrayOf(small({ codec: 15 }))).packed(0), /which Vorbis setup/); assert.throws(() => readBank(arrayOf(small())).packed(0), /PCM16, not VORBIS/);
});

test('a codec it cannot decode is named, its list still read, and no sound guessed at', () => {
  const vorbis = readBank(arrayOf(small({ codec: 15 })));
  assert.equal(vorbis.codec, 'VORBIS'); assert.equal(vorbis.samples[1].name, 'second'); assert.throws(() => vorbis.pcm(0), /VORBIS/);
  const none = readBank(arrayOf(small({ codec: 99 }))); assert.equal(none.codec, 'codec 99'); assert.throws(() => none.pcm(0), /codec 99/);
});

// ---- a bank with a recipe: one engine of four loops, one of them for the foot off the throttle, its throttle on the group and in dB; and an empty stub ----
const id = (n) => Buffer.concat([u32(n), Buffer.alloc(12, 0xab)]), NIL = Buffer.alloc(16);
const RPMS = id(1), THROTTLE = id(2), ENGINE = id(3), STUB = id(4), GROUP = id(5), HORN = id(6);
function engineBank() {
  const wavId = (i) => id(100 + i), thing = (i) => id(200 + i);
  const param = (who, name, max) => chunk('PRMB', Buffer.concat([who, Buffer.alloc(5), u16(name.length), Buffer.from(name), f32(0, max)]));
  const inst = (db, semi, loop, group, root) => { const b = Buffer.alloc(99); f32(db, semi).copy(b, 16); u32(loop ? 0xffffffff : 0).copy(b, 24); f32(root).copy(b, 69); group.copy(b, 83); return chunk('INST', b); };
  const wave = (i, ...o) => list('WAIT', inst(...o), chunk('WAIB', Buffer.concat([thing(i), wavId(i)])));
  const sheet = (over, owner, boxes) => list('PMLO', chunk('PMLB', Buffer.concat([over, NIL, owner, u16(2 * boxes.length + 1, 24), ...boxes.map(([i, from, long]) => Buffer.concat([thing(i), f32(from, long)]))])));
  let n = 300; const steer = (to, over, what, points) => { const c = id(n++), b = Buffer.alloc(68); c.copy(b, 0); to.copy(b, 16); over.copy(b, 32); u32(what).copy(b, 64);
    return Buffer.concat([chunk('CTRL', b), chunk('CURV', Buffer.concat([c, Buffer.alloc(16), u16(2 * points.length + 1, 12), ...points.map(([x, y]) => f32(x, y, 0))]))]); };
  const names = ['ext_idle_999', '5000a', '9000b', '5000_off', 'the_starter', 'shutdown'];
  return riff(chunk('FMT ', u32(80, 0)), chunk('EVTB', STUB), chunk('EVTB', ENGINE), chunk('EVTB', HORN), param(RPMS, 'rpms', 20000), param(THROTTLE, 'throttle', 1),
    ...names.map((_, i) => chunk('WAV ', Buffer.concat([wavId(i), Buffer.alloc(6), u16(i)]))),
    wave(0, -6, 0, true, NIL, 1200), wave(1, 0, 0, true, NIL, 5100), wave(2, 3, -12, true, NIL, 9000), wave(3, 0, 0, true, GROUP, 4800), wave(4, 0, 0, false, NIL, 1),
    sheet(RPMS, ENGINE, [[0, 0, 4000], [1, 1000, 9000], [2, 6000, 14000], [3, 2000, 18000]]),
    chunk('TLNB', Buffer.concat([id(7), HORN, u16(3, 24), thing(4), u32(500, 1500), Buffer.alloc(8)])),
    steer(thing(0), RPMS, 4, [[1000, 1], [4000, 0]]), steer(GROUP, THROTTLE, 0, [[0, 0], [1, -80]]),
    chunk('SND ', fsb5(names.map((name) => ({ name, rate: 8, pcm: [[1, 2]] })))));
}

test('the recipe: the box\'s second number is a length, the root is the bank\'s and not the name\'s, a group\'s dB comes out as a factor', () => {
  const buf = arrayOf(engineBank()), r = recipeOf(buf), names = Object.keys(r.events);
  assert.deepEqual(r.notes, []); assert.equal(names.length, 3); assert.deepEqual(r.events[names[0]], { layers: [], empty: true });
  const L = r.events[names[1]].layers;
  assert.deepEqual(L.map((l) => [l.sample, l.over, l.from, l.to, l.gainDb, l.root, l.loop, l.semitones]), [[0, 'rpms', 0, 4000, -6, 1200, true, 0], [1, 'rpms', 1000, 10000, 0, 5100, true, 0], [2, 'rpms', 6000, 20000, 3, 9000, true, -12], [3, 'rpms', 2000, 20000, 0, 4800, true, 0]]);
  assert.deepEqual(L[0].curves, [{ over: 'rpms', points: [[1000, 1], [4000, 0]] }]);
  assert.ok(Math.abs(levelAt(L[3], { rpms: 5000, throttle: 0.5 }) - 0.01) < 1e-4, 'half way from 0 to -80 dB is -40 dB, not a half'); assert.equal(levelAt(L[3], { rpms: 5000, throttle: 1 }), 0); assert.equal(levelAt(L[0], { rpms: 4001 }), 0);
  const [h] = r.events[names[2]].layers; assert.deepEqual([h.sample, h.over, h.from, h.to, h.root, h.loop], [4, 'time', 0.5, 2, null, false]);
  const hex = names[1].slice(1, -1); assert.ok(recipeOf(buf, `{${hex}} event:/cars/x/engine_custom\r\n`).events.engine_custom, 'called by its name where the game\'s own list is given');
});

test('the parts: the engine is found by what it is, and starter, idle, revs, foot off and switching off are told apart', () => {
  const buf = arrayOf(engineBank()), r = recipeOf(buf), p = partsOf(readBank(buf), r), of = (list) => list.map((l) => l.sample);
  assert.equal(p.engine, Object.keys(r.events)[1]);
  assert.deepEqual([p.starter, of(p.idle), of(p.revs), of(p.overrun), p.off], [[4], [0], [1, 2, 3], [3], [5]]);
  const none = partsOf(readBank(arrayOf(small())), { events: {}, notes: [] });
  assert.deepEqual([none.engine, none.starter, none.idle, none.revs, none.off], [null, [], [], [], []]); assert.ok(none.why.length);
});
