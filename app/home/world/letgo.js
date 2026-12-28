// app/home/world/letgo.js: THE PAGE'S COPY OF A SHAPE, LET GO ONCE THE CARD HAS IT, with no DOM and no GPU.
//
// three keeps the arrays of every shape for as long as the shape lives, though after the first drawing nothing but a change reads them. For a shape that
// never changes that is the whole of it held twice. sweep() puts an empty array of the same kind in the place of each one the card has: three still asks
// an attribute's kind when it builds a pipeline, and its count is a number of its own.
//
//   const go = createLetGo({ renderer, roots })   roots() -> the groups whose shapes may go (asked at each round, so a group may come later)
//   go.sweep(most)   looks at `most` meshes and goes on from there at the next call. Returns the bytes let go in this one
//   go.bytes()       let go in all
//
// ONLY A GROUP WHOSE SHAPES NOBODY READS AGAIN: not one that is written to, merged, measured or hit by a ray later (the kit's shapes are, when an area's
// full version is built), and not one that is disposed and then shown again, for it would go up empty. What the card has not got yet stays.
//
// A SHAPE ITS MAKER GIVES FREE. mayGo(geometry): whoever makes a shape that nobody reads or writes again says so there and then, and the next rounds let go of it like the rest, wherever it stands.
// { instanced: true }: the numbers it has for each copy too. Only the hub has such rounds: for the track builder, and for whoever writes the world for another program, the word changes nothing
import { pointsOf } from './outside/points.js';
const LEAST = 4096;   // bytes: under this an array is not worth the look
let free = [];
export function mayGo(g, { instanced = false } = {}) { free.push({ ref: new WeakRef(g), instanced }); return g; }
//   mayGoAll(object)   the same for every mesh in it
export function mayGoAll(o) { o.traverse((q) => { if (q.isMesh) mayGo(q.geometry); }); return o; }

export function createLetGo({ renderer, roots }) {
  if (!renderer || !renderer.backend || typeof renderer.backend.get !== 'function') throw new Error('WORLD_LETGO: needs a renderer');
  if (typeof roots !== 'function') throw new Error('WORLD_LETGO: needs roots()');
  let queue = [], total = 0;
  const backend = renderer.backend;
  const letGo = (a, given = null) => {
    if (given && a && a.isInterleavedBufferAttribute) a = a.data;   // (many rows in one buffer: it is the buffer that the card has)
    if (!a || a.isInterleavedBufferAttribute || ((a.isInstancedBufferAttribute || a.isInstancedInterleavedBuffer) && !(given && given.instanced)) || a.isStorageBufferAttribute || !a.array || a.array.byteLength < LEAST) return 0;
    if (a.usage !== undefined && a.usage !== 35044) return 0;   // three's StaticDrawUsage: any other says it will be written to
    if (!backend.has(a)) return 0; const d = backend.get(a);
    if (!d.buffer) return 0;   // not on the card yet (or a WebGL page, which keeps its arrays)
    const n = a.array.byteLength; a.array = new a.array.constructor(0); return n;
  };
  // true once there is nothing left of it to let go
  const freed = (g, given) => { let left = false, n = 0;
    for (const a of [...Object.values(g.attributes), g.index]) { if (!a) continue; n += letGo(a, given); const { array } = a.isInterleavedBufferAttribute ? a.data : a; if (array.byteLength >= LEAST && !((a.isInstancedBufferAttribute || (a.data && a.data.isInstancedInterleavedBuffer)) && !given.instanced)) left = true; }
    total += n; return !left; };
  return {
    sweep(most = 64) {
      const before = total, there = free.map((f) => [f, f.ref.deref()]).filter(([, g]) => g);
      for (const [, g] of there) if (!g.userData.points) { const own = pointsOf(g.attributes.position); if (own) g.userData.points = own; }   // of all of them first: several shapes may have their numbers in one buffer
      free = there.filter(([f, g]) => !freed(g, f)).map(([f]) => f); const given = total - before;
      if (!queue.length) for (const r of roots()) if (r) r.traverse((o) => { if (o.isMesh && o.geometry) queue.push(o.geometry); });
      let n = 0; for (const g of queue.splice(0, most)) { for (const k in g.attributes) n += letGo(g.attributes[k]); n += letGo(g.index); }
      total += n; return n + given;
    },
    bytes: () => total,
  };
}

// THE SAME FOR PICTURES. watch(t) each one as it is made; sweep() empties those that are whole on the card. Their sizes stay, for whoever asks how large one is.
// sending(t): true while its bytes are still going up a piece a frame (upload.js), for the card's texture is there before they are. t.userData.letGo: the version
// the card was given, so that the sender knows it has nothing to send. A picture disposed after this cannot be shown again: it is read anew
//   const go = createPicturesGo({ renderer, sending }); go.watch(t); go.sweep(); go.info() -> { waiting, waitingBytes, bytes }
const NONE = new Uint8Array(0);
const heldBy = (t) => (t.isCompressedTexture ? t.mipmaps.reduce((n, m) => n + m.data.byteLength, 0) : t.image && t.image.data ? t.image.data.byteLength : t.image ? (t.image.width || 0) * (t.image.height || 0) * 4 : 0);
export function createPicturesGo({ renderer, sending = () => false }) {
  if (!renderer || !renderer.backend || typeof renderer.backend.get !== 'function') throw new Error('WORLD_LETGO: needs a renderer');
  const held = new Set(); let total = 0;
  const gone = (e) => { held.delete(e.target); e.target.removeEventListener('dispose', gone); };
  const empty = (t) => { const n = heldBy(t), im = t.image;
    if (t.isCompressedTexture) for (const m of t.mipmaps) m.data = NONE;
    else if (im && im.data) im.data = NONE;
    else if (im && typeof im.close === 'function') { t.image = { width: im.width, height: im.height }; im.close(); }
    t.userData.letGo = t.version; total += n; };
  return {
    watch(t) { held.add(t); t.addEventListener('dispose', gone); return t; },
    sweep() { for (const t of [...held]) { if (sending(t) || !renderer.backend.has(t)) continue; const d = renderer.backend.get(t); if (!d.initialized || !d.texture) continue; gone({ target: t }); empty(t); } },
    info: () => ({ waiting: held.size, waitingBytes: [...held].reduce((n, t) => n + heldBy(t), 0), bytes: total }),
  };
}
