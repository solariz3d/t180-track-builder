// app/home/world/kept/tape.js: A PLACE'S OWN SUMS, WRITTEN DOWN THE FIRST TIME AND READ BACK AT EVERY OPENING AFTER. What a place works out comes in the same order each time, so it is kept in that
// order: the first opening works each thing out and writes it down as it goes, a later one is handed the next. All else a place does runs as it always did. A worker reads and writes the disk (tape_worker.js).
//
//   openTapes({ files, code, ask }) -> { open, close }     files, code: [URL] what every place's sums may read beside their own sources (the land, and what reads it); ask: a port to the worker (left out: a new one; null: nothing is kept)
//   const tape = await tapes.open(name, [URL])       the sources the sums begin in: one letter changed in any of them, in what they import or in `files`, and the tape is begun again
//     tape.shape(make) -> a geometry                 make() -> a BufferGeometry of 32-bit numbers with no list of corners. A kept one has the same attributes, in arrays that lie in one run with others
//     await tape.value(make, from) -> what make() gives, or a promise of it: anything kept/pack.js can bring back. from: arrays it was made out of that no source tells of (a shape from a file);
//                                                    a kept value is used only if they are the same, number by number
//     await tape.end(rest)                           no more is to come: what is new is written down, a part at a time, rest() between. One that was read must have been read to its end, or it is thrown away
//     tape.kept                                      whether it is read
import * as THREE from '../../../vendor/three/build/three.webgpu.js';

const PART = 1 << 20;   // numbers in one run of shapes (4 MB), and one shape at the least
// every bit of the arrays, in two words
const wordOf = (arrays) => { let a = 0x9e3779b9, b = 0x85ebca6b; for (const v of arrays) { const w = v.byteOffset % 4 || v.byteLength % 4 ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : new Uint32Array(v.buffer, v.byteOffset, v.byteLength / 4);
  a = Math.imul(a ^ w.length, 0x01000193); for (let i = 0; i < w.length; i++) { a = Math.imul(a ^ w[i], 0x01000193); a ^= a >>> 15; b = Math.imul((b << 13 | b >>> 19) + w[i] | 0, 0x9e3779b1); } } return `${(a >>> 0).toString(36)} ${(b >>> 0).toString(36)}`; };
const NONE = { kept: false, shape: (make) => make(), value: async (make) => make(), end: async () => {} };

export function openTapes({ files = [], code: all = [], ask = undefined } = {}) {
  let port = ask; if (port === undefined) { try { port = typeof Worker === 'undefined' ? null : new Worker(new URL('./tape_worker.js', import.meta.url), { type: 'module' }); } catch (e) { console.error(`what the places work out is not kept: ${e && e.message || e}`); port = null; } }
  const waits = new Map(); let next = 0, closed = false;
  const lost = (e) => { console.error(`what the places work out is not kept: ${e && e.message || e}`); port = null; for (const w of waits.values()) w(null); waits.clear(); };
  if (port) { port.onmessage = ({ data }) => { const w = waits.get(data.id); waits.delete(data.id); if (w) w(data); }; port.onerror = lost; port.postMessage({ files: files.map(String) }); }
  const say = (o, move = []) => new Promise((yes) => { if (!port || closed) { yes(null); return; } const id = next++; waits.set(id, yes); try { port.postMessage({ id, ...o }, move); } catch (e) { waits.delete(id); lost(e); yes(null); } });
  const open = async (name, code) => { const got = await say({ open: name, code: [...code, ...all].map(String) }); if (!got || got.fault || !got.key) { if (got && got.fault) console.warn(`${name} is not kept: ${got.fault}`); return NONE; } return got.parts ? reader(name, got.parts) : writer(name, got.key); };

  function reader(name, parts) {
    let p = 0, n = 0, at = 0, v = 0, had = 0; const of = parts.reduce((s, q) => s + q.shapes.length, 0), all = parts.flatMap((q) => q.values);
    const over = (v) => { console.error(`${name}: more is asked for than was kept; it is made anew at the next opening`); say({ drop: name }); return v; }, shape = (make) => { while (p < parts.length && n >= parts[p].shapes.length) { p++; n = 0; at = 0; } if (p >= parts.length) return over(make());
      const { run, shapes } = parts[p], g = new THREE.BufferGeometry(); for (const [k, size, long] of shapes[n]) { g.setAttribute(k, new THREE.BufferAttribute(run.subarray(at, at + long), size)); at += long; } n++; had++; return g; };
    return { kept: true, shape,
      value: async (make, from = null) => { const q = all[v++]; if (q && q.word === (from ? wordOf(from) : '')) return q.value; return over(make()); },
      end: async () => { if (v < all.length || had < of) { console.error(`${name}: what was kept was not read to its end; it is made anew at the next opening`); await say({ drop: name }); } parts.length = all.length = 0; } };
  }
  function writer(name, key) {
    const parts = []; let run = null, shapes = [], values = [], size = 0;
    const cut = () => { if (shapes.length || values.length) parts.push({ run: run ? run.slice(0, size) : new Float32Array(0), shapes, values }); shapes = []; values = []; size = 0; };
    // written down as it is now: whoever has it may turn it or paint it after
    const shape = (make) => { const g = make(), list = Object.entries(g.attributes), long = list.reduce((s, [, a]) => s + a.array.length, 0); if (g.index || list.some(([, a]) => !(a.array instanceof Float32Array) || a.normalized || a.isInterleavedBufferAttribute)) throw new Error(`${name}: a shape that cannot be kept`);
      if (size && size + long > PART) cut(); if (!run || run.length < long) run = new Float32Array(Math.max(PART, long)); shapes.push(list.map(([k, a]) => { run.set(a.array, size); size += a.array.length; return [k, a.itemSize, a.array.length]; })); return g; };
    return { kept: false, shape, value: async (make, from = null) => { const word = from ? wordOf(from) : '', value = await make(); cut(); values.push({ word, value }); cut(); return value; },
      end: async (rest = async () => {}) => { cut(); run = null; const went = (r) => !!r && !r.fault; if (!went(await say({ write: name, key }))) return; for (const q of parts) { await rest(); if (!went(await say({ part: name, q }, [q.run.buffer]))) return; } parts.length = 0; await say({ done: name }); } };
  }
  return { open, close: () => { closed = true; if (port && port.terminate) port.terminate(); for (const w of waits.values()) w(null); waits.clear(); } };
}
