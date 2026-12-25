// app/home/world/sound/bank.js: reads the samples out of a car's own sound bank (an FMOD bank, FSB5 inside), for the hub's engine (engine.js) and for
// tools/hub-sound-banks.cjs. No DOM and no dependency: node --test app/test/hub-sound-bank.test.js holds it to its rules on a bank it builds itself.
//
//   readBank(arrayBuffer) -> { codec, samples: [{ index, name, freq, chans, count }], pcm(index [, most]) -> [Float32Array per channel], where(index [, most]) -> { from, bytes },
//                              packed(index [, most]) -> { freq, chans, setup, packets, frames } }
//     most    no more than so many frames. where: the bytes of the file they stand in, for one who reads a big bank in pieces (voice.js)
//     packed  a sample of a VORBIS bank as it stands there, for vorbis.js to unpack: that takes the browser's decoder and time, and pcm() is at once
//     throws an Error that says what is wrong with a file it cannot read: cut off, no samples in it, a rate it does not know
//     codec   'PCM16', 'VORBIS', or the name of another: the list is still read, and pcm() and packed() throw and name the codec. Nothing is guessed at
//     name    '' where the bank carries no names
//   findSamples(arrayBuffer) -> the byte where the samples' block (FSB5) begins; throws if the file has none
//   checkWhole(arrayBuffer)  -> throws if the file is shorter than its own header says
//   packetsOf(bytes, most)   -> { packets, frames }: the Vorbis packets that hold the first `most` frames of a sample, or all; frames: how many they do hold
//
// THE LAYOUT, worked out from the files themselves: 'FSB5', u32 version, count, headers' size, names' size, data's size, codec; the headers begin at
// 0x3c (0x40 in version 0). A sample's header is 64 bits: 1 more follows, 4 rate, 2 channels, 27 where its data begins (in 32s), 30 how many frames; then
// extra pieces of u32 (1 more follows, 24 size, 7 kind; kind 11 begins with the number of its Vorbis setup). THE NAMES are a bare list of u32 offsets with NO count in front: reading a count there gives every
// sample its neighbour's name, which looks right and is wrong. So the first offset must be 4 x the number of samples, and a table that fails is refused.
const RATES = [4000, 8000, 11000, 11025, 16000, 22050, 24000, 32000, 44100, 48000, 96000];
const CHANS = [1, 2, 6, 8];
const CODECS = ['none', 'PCM8', 'PCM16', 'PCM24', 'PCM32', 'PCMFLOAT', 'GCADPCM', 'IMAADPCM', 'VAG', 'HEVAG', 'XMA', 'MPEG', 'CELT', 'AT9', 'XWMA', 'VORBIS', 'FADPCM', 'OPUS'];
export const BLOCKS = [256, 2048];   // frames in a short and a long Vorbis block
const FSB5 = 0x35425346, RIFF = 0x46464952;   // the four letters, as a little-endian u32

export function checkWhole(buf) {
  if (buf.byteLength < 12) throw new Error(`cut off: only ${buf.byteLength} bytes`);
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== RIFF) return;   // a bare FSB5 has no outer size
  const says = 8 + dv.getUint32(4, true);
  if (says > buf.byteLength) throw new Error(`cut off: the file's header says ${says} bytes and it has ${buf.byteLength}`);
}

export function findSamples(buf) {
  const u8 = new Uint8Array(buf);
  for (let i = u8.indexOf(0x46); i >= 0 && i + 4 <= u8.length; i = u8.indexOf(0x46, i + 1)) if (u8[i + 1] === 0x53 && u8[i + 2] === 0x42 && u8[i + 3] === 0x35) return i;
  throw new Error('no samples in the file (no FSB5 block)');
}

// THE PACKETS. Before each stands its size in 16 bits; a size of 0, or the sample's end, ends them. Its second bit tells a long block from a short one (the setups known have two modes, the
// short one first). Two blocks lie half over each other, so the first gives no sound, and each one after it a quarter of itself and of the one before.
export function packetsOf(bytes, most = Infinity) {
  const packets = []; let frames = 0, before = 0;
  for (let o = 0; o + 2 <= bytes.length && frames < most;) {
    const size = bytes[o] | (bytes[o + 1] << 8); o += 2; if (!size) break;
    if (o + size > bytes.length) throw new Error('a packet runs past the end of its sample');
    if (bytes[o] & 1) throw new Error('a packet that is not sound stands among the others');
    const block = BLOCKS[(bytes[o] >> 1) & 1]; if (before) frames += (before + block) / 4; before = block;
    packets.push(bytes.subarray(o, o + size)); o += size;
  }
  return { packets, frames };
}

export function readBank(buf) {
  checkWhole(buf);
  const dv = new DataView(buf), u8 = new Uint8Array(buf), at = findSamples(buf), u32 = (o) => dv.getUint32(o, true);
  if (at + 0x3c > buf.byteLength) throw new Error('cut off inside the header of the samples');
  if (u32(at) !== FSB5) throw new Error('no samples in the file (no FSB5 block)');
  const version = u32(at + 4), n = u32(at + 8), headSize = u32(at + 12), nameSize = u32(at + 16), dataSize = u32(at + 20), codecNo = u32(at + 24);
  if (version > 1) throw new Error(`the samples' block is of version ${version}, which is not known`);
  const codec = CODECS[codecNo] || `codec ${codecNo}`, heads = at + (version === 0 ? 0x40 : 0x3c), names = heads + headSize, data = names + nameSize, end = data + dataSize;
  if (end > buf.byteLength) throw new Error(`cut off: the samples end at byte ${end} and the file has ${buf.byteLength}`);
  if (n * 8 > headSize) throw new Error(`the header says ${n} samples and has room for ${Math.floor(headSize / 8)}`);
  if (nameSize && (n * 4 > nameSize || (n && u32(names) !== 4 * n))) throw new Error('the table of names is not one offset a sample, so no name can be trusted');
  const nameOf = (i) => {
    if (!nameSize) return '';
    const from = names + u32(names + i * 4); let to = from, s = '';
    while (to < data && u8[to]) s += String.fromCharCode(u8[to++]);
    if (from >= data || to >= data) throw new Error(`the name of sample ${i} runs out of the table of names`);
    return s;
  };

  const samples = [], from = [], setups = [];
  let p = heads;
  for (let i = 0; i < n; i++) {
    if (p + 8 > names) throw new Error(`the header of sample ${i} runs past the headers`);
    const lo = u32(p), hi = u32(p + 4);
    let more = lo & 1, freq = RATES[(lo >>> 1) & 15], chans = CHANS[(lo >>> 5) & 3];
    from.push((((lo >>> 7) | ((hi & 3) << 25)) >>> 0) * 32);
    p += 8;
    while (more) {
      if (p + 4 > names) throw new Error(`the header of sample ${i} runs past the headers`);
      const c = u32(p), size = (c >>> 1) & 0xffffff, kind = c >>> 25; more = c & 1;
      if (p + 4 + size > names) throw new Error(`the header of sample ${i} runs past the headers`);
      if (kind === 1 && size >= 1) chans = u8[p + 4]; else if (kind === 2 && size >= 4) freq = u32(p + 4); else if (kind === 11 && size >= 4) setups[i] = u32(p + 4);   // the first two overrule the two fields
      p += 4 + size;
    }
    if (!freq) throw new Error(`sample ${i} has a rate that is not known (${(lo >>> 1) & 15})`);
    if (!chans) throw new Error(`sample ${i} has no channels`);
    samples.push({ index: i, name: nameOf(i), freq, chans, count: hi >>> 2 });
  }
  const room = (i) => (i + 1 < n ? from[i + 1] : dataSize) - from[i];
  if (codecNo === 2) for (const s of samples) if (s.count * s.chans * 2 > room(s.index)) throw new Error(`sample ${s.index} says ${s.count} frames and has bytes for ${Math.max(0, Math.floor(room(s.index) / (2 * s.chans)))}`);

  const sample = (i) => { const s = samples[i]; if (!s) throw new Error(`there is no sample ${i}: the bank has ${n}`); return s; };
  const where = (i, most = Infinity) => { const s = sample(i); return { from: data + from[i], bytes: codecNo === 2 ? Math.min(s.count, most) * s.chans * 2 : room(i) }; };
  const packed = (i, most = Infinity) => {
    const s = sample(i), frames = Math.min(s.count, most); if (codecNo !== 15) throw new Error(`the bank is ${codec}, not VORBIS`);
    if (setups[i] === undefined) throw new Error(`sample ${i} does not say which Vorbis setup it was packed with`);
    const p = packetsOf(u8.subarray(data + from[i], data + from[i] + room(i)), frames); if (p.frames < frames) throw new Error(`sample ${i} says ${s.count} frames and its packets hold ${p.frames}`);
    return { freq: s.freq, chans: s.chans, setup: setups[i], packets: p.packets, frames };
  };
  const pcm = (i, most = Infinity) => {
    const s = sample(i); if (codecNo !== 2) throw new Error(`the bank is ${codec}, and only PCM16 can be read at once`);
    const frames = Math.min(s.count, most), out = Array.from({ length: s.chans }, () => new Float32Array(frames));
    for (let f = 0, o = data + from[i]; f < frames; f++) for (let c = 0; c < s.chans; c++, o += 2) out[c][f] = dv.getInt16(o, true) / 32768;
    return out;
  };
  return { codec, samples, pcm, where, packed };
}
