// app/home/world/sound/vorbis.js: a sample of a bank that is packed as Vorbis, made into sound by the browser's own decoder (WebCodecs), so off the page's thread and with nothing added.
// For voice.js, in bank-worker.js. bank.js finds the packets; here they are given the three headers FMOD left out of the file.
//
//   unpack({ freq, chans, setup, packets, frames }) -> Promise<[Float32Array per channel]>, `frames` long; throws an Error that says why it cannot
//   headersOf(freq, chans, setup)                     the three headers as one piece, as the decoder wants them
import { BLOCKS } from './bank.js';
import { SETUPS } from './vorbis_setups.js';

export function headersOf(freq, chans, setup) {
  if (!SETUPS[setup]) throw new Error(`the bank was packed with a Vorbis setup that is not known (0x${(setup >>> 0).toString(16)})`);
  const id = new Uint8Array(30), dv = new DataView(id.buffer), said = Uint8Array.of(3, 118, 111, 114, 98, 105, 115, 0, 0, 0, 0, 0, 0, 0, 0, 1), rest = Uint8Array.from(atob(SETUPS[setup]), (c) => c.charCodeAt(0));
  id.set([1, 118, 111, 114, 98, 105, 115]); id[11] = chans; dv.setUint32(12, freq, true); id[28] = Math.log2(BLOCKS[0]) | (Math.log2(BLOCKS[1]) << 4); id[29] = 1;   // 'vorbis', version 0, no word on the bit rate, the two blocks, the end bit
  const out = new Uint8Array(3 + id.length + said.length + rest.length); out.set([2, id.length, said.length]); out.set(id, 3); out.set(said, 3 + id.length); out.set(rest, 3 + id.length + said.length);   // two sizes, and the third is what is left
  return out;
}

export async function unpack({ freq, chans, setup, packets, frames }) {
  if (typeof AudioDecoder === 'undefined') throw new Error('the bank is VORBIS, and there is no decoder for it here');
  const config = { codec: 'vorbis', sampleRate: freq, numberOfChannels: chans, description: headersOf(freq, chans, setup) };
  if (!(await AudioDecoder.isConfigSupported(config)).supported) throw new Error('the bank is VORBIS, and the browser does not decode it');
  const out = Array.from({ length: chans }, () => new Float32Array(frames)); let at = 0, bad = null;
  const decoder = new AudioDecoder({ error: (e) => { bad = bad || e; }, output: (a) => {
    try { const n = Math.min(a.numberOfFrames, frames - at); if (a.numberOfChannels !== chans || a.sampleRate !== freq) throw new Error(`it came out as ${a.numberOfChannels} channels at ${a.sampleRate}`);
      if (n > 0) for (let c = 0; c < chans; c++) a.copyTo(out[c].subarray(at, at + n), { planeIndex: c, format: 'f32-planar', frameCount: n }); at += Math.max(0, n); } catch (e) { bad = bad || e; } finally { a.close(); } } });
  try { decoder.configure(config); packets.forEach((data, i) => decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: i * 1000, data }))); await decoder.flush(); } catch (e) { bad = bad || e; }
  if (decoder.state !== 'closed') decoder.close();
  if (bad) throw new Error(`a sample could not be decoded: ${bad.message}`);
  if (at < frames) throw new Error(`a sample came out ${at} frames long and should be ${frames}`);
  return out;
}
