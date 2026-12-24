// app/home/world/cardpool.js: SMALL BUFFERS SHARE A PAGE, with no DOM.
//
// three makes a buffer of its own for the few numbers of each thing it draws, in each pass that draws it, and for every short list of points or places:
// tens of thousands of them in the hub, most under 256 bytes. The card hands memory out in pieces of 64 KB, so each weighed that (measured: some 54 KB came
// back for every one put in a page). poolSmall(device) puts them side by side in pages of PAGE bytes. It stands under three, on the device's own calls,
// and three is not changed:
//
//   createBuffer      a buffer of numbers for a shader, of points or of an index (KINDS: these uses and no other) of its kind's `most` bytes or less is a
//                     Slot: a place in a page of that kind. getMappedRange() and unmap() do for a Slot made mapped what they do for a buffer
//   queue.writeBuffer to a Slot goes to its page at its place; one that would run past its end throws (it would write over its neighbour's)
//   createBindGroup, setVertexBuffer, setIndexBuffer      a Slot is bound as its page, its place and its size
//   Slot.destroy()    its place is free, and zeroed when it is taken again, as a new buffer would be
//
// A Slot handed to any other call is refused by the browser with a TypeError: it is no GPUBuffer. Every other buffer is made as before.
//   poolSmall(device) -> { info() -> { pages, slots, bytes } }
export const PAGE = 65536, STEP = 256;   // bytes; STEP: what a place in a page must be a multiple of (the standard's own largest, so any card takes it)
const COPY_SRC = 4, COPY_DST = 8, INDEX = 16, VERTEX = 32, UNIFORM = 64;
export const KINDS = new Map([[UNIFORM | COPY_DST, { name: 'numbers', most: 4096 }], [VERTEX | COPY_SRC | COPY_DST, { name: 'points', most: 16384 }], [INDEX | COPY_SRC | COPY_DST, { name: 'indices', most: 16384 }]]);
const ZEROS = new Uint8Array(16384);

class Slot {
  constructor(pool, at, size, label, mapped) { this.pool = pool; this.page = at.page; this.offset = at.offset; this.list = at.list; this.size = size; this.label = label; this.gone = false; this.mapped = mapped ? new ArrayBuffer(size) : null; }
  getMappedRange() { if (!this.mapped) throw new Error(`WORLD_CARDPOOL: ${this.label} is not mapped`); return this.mapped; }
  unmap() { const m = this.mapped; if (!m) return; this.mapped = null; this.pool.write(this.page, this.offset, m, 0); }
  destroy() { if (this.gone) return; this.gone = true; this.mapped = null; this.pool.give(this); }
}
const held = (b, does) => { if (b.gone) throw new Error(`WORLD_CARDPOOL: ${b.label || 'a small buffer'} was ${does} after it was freed`); return b; };

// the two calls that take a buffer while a pass is written down belong to the pass, and a pass is made anew each time: they are taught once, on its kind
const TAUGHT = Symbol.for('t180.cardpool');
function teach(Pass) {
  const p = Pass && Pass.prototype; if (!p || p[TAUGHT]) return; p[TAUGHT] = true; const { setVertexBuffer, setIndexBuffer } = p;
  p.setVertexBuffer = function (slot, b, from = 0, size) { return b instanceof Slot ? setVertexBuffer.call(this, slot, held(b, 'drawn').page, b.offset + from, size === undefined ? b.size - from : size) : setVertexBuffer.call(this, slot, b, from, size); };
  p.setIndexBuffer = function (b, format, from = 0, size) { return b instanceof Slot ? setIndexBuffer.call(this, held(b, 'drawn').page, format, b.offset + from, size === undefined ? b.size - from : size) : setIndexBuffer.call(this, b, format, from, size); };
}

export function poolSmall(device, passes = [globalThis.GPURenderPassEncoder, globalThis.GPURenderBundleEncoder]) {
  if (!device || !device.queue || typeof device.createBuffer !== 'function') throw new Error('WORLD_CARDPOOL: needs a GPUDevice');
  const { queue } = device, createBuffer = device.createBuffer.bind(device), createBindGroup = device.createBindGroup.bind(device), writeBuffer = queue.writeBuffer.bind(queue);
  const free = new Map(); let pages = 0, slots = 0, bytes = 0;   // free: a kind and a room -> the places not taken
  passes.forEach(teach);
  const pool = { write: writeBuffer, give(s) { slots--; bytes -= s.size; s.list.push({ page: s.page, offset: s.offset, list: s.list, used: true }); } };
  const take = (d, kind) => {
    let room = STEP; while (room < d.size) room *= 2;
    const key = `${room} ${kind.name}`; let list = free.get(key); if (!list) free.set(key, list = []);
    if (!list.length) { const page = createBuffer({ label: `small buffers: ${kind.name}, ${room} bytes each`, size: PAGE, usage: d.usage }); pages++; for (let o = PAGE - room; o >= 0; o -= room) list.push({ page, offset: o, list, used: false }); }
    const at = list.pop(); if (at.used && !d.mappedAtCreation) writeBuffer(at.page, at.offset, ZEROS, 0, room);
    slots++; bytes += d.size; return new Slot(pool, at, d.size, d.label, d.mappedAtCreation);
  };
  device.createBuffer = (d) => { const kind = KINDS.get(d.usage); return kind && d.size > 0 && d.size <= kind.most && d.size % 4 === 0 ? take(d, kind) : createBuffer(d); };
  // the last two are in elements for a typed array and in bytes for a buffer, as the standard has them
  queue.writeBuffer = (b, offset, data, from = 0, count) => {
    if (!(b instanceof Slot)) return count === undefined ? writeBuffer(b, offset, data, from) : writeBuffer(b, offset, data, from, count);
    held(b, 'written to'); const one = data.BYTES_PER_ELEMENT || 1, n = count === undefined ? data.byteLength - from * one : count * one;
    if (!(offset >= 0) || !(n >= 0) || offset + n > b.size) throw new Error(`WORLD_CARDPOOL: ${n} bytes at ${offset} do not fit ${b.label} of ${b.size}`);
    return count === undefined ? writeBuffer(b.page, b.offset + offset, data, from) : writeBuffer(b.page, b.offset + offset, data, from, count);
  };
  device.createBindGroup = (d) => {
    for (const e of d.entries) { const r = e.resource, b = r && r.buffer; if (!(b instanceof Slot)) continue; held(b, 'bound');
      e.resource = { buffer: b.page, offset: b.offset + (r.offset || 0), size: r.size === undefined ? b.size - (r.offset || 0) : r.size }; }
    return createBindGroup(d);
  };
  return { info: () => ({ pages, slots, bytes }) };
}
