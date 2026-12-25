// app/home/world/outside/landfile.js: HOW THE LAND LIES ON DISK. The baked land (land.js, packLand) is pressed with gzip, two thirds of its size, and the pressed bytes are cut
// into three files, for no file that is pushed may be 10 MB; this opens them in the page and in node alike. Pressed here and not by a server: the app's own window and a plain
// file server hand a .bin over as it is.
//
//   HALVES           the files' names, in their order, beside this one: two while the land pressed to less than 20 MB
//   openLand(from)   a Response, or a file's bytes, or a list of them in their order -> the ArrayBuffer parseLand takes. The first is opened while it still comes in, and the
//                    others come in meanwhile. Plain bytes (something on the way has opened them) go through as they are, and parseLand judges them. A file cut short, spoiled
//                    or with more after its end is refused, and so are parts that are not of one bake: gzip carries the length and a checksum of all that was pressed
//   tools/hub-land.cjs writes them; app/test/landfile.js reads them for the tests, at once and without a promise
export const HALVES = ['land_1.bin', 'land_2.bin', 'land_3.bin', 'land_4.bin'];
const refused = (e) => new Error(`land: its file is cut short or spoiled (${e.message || e}): load it again, or run tools/hub-land.cjs`, { cause: e });
// every piece of a body, read as it comes: a body nobody reads stops coming in
const piecesOf = async (r) => { const out = [], read = r.body.getReader(); for (;;) { const { done, value } = await read.read(); if (done) break; out.push(value); } if (!out.length) throw new Error('a part of it is empty'); return out; };

export async function openLand(from) {
  const [one, ...more] = [from].flat().map((f) => (f instanceof Response ? f : new Response(f))); if (!one || ![one, ...more].every((r) => r.body)) throw refused('nothing in it');
  const rest = more.map(piecesOf); for (const p of rest) p.catch(() => {});   // what goes wrong with one is told below, where it is waited for
  const read = one.body.getReader(), first = []; let had = 0;
  // the first two bytes say whether it is pressed; they may come in two pieces
  while (had < 2) { const { done, value } = await read.read(); if (done) break; first.push(value); had += value.length; }
  if (!had) throw refused('nothing in it');
  const head = first.flatMap((c) => [...c.subarray(0, 2)]), pressed = head[0] === 0x1f && head[1] === 0x8b;
  const all = new ReadableStream({ async pull(c) { if (first.length) { c.enqueue(first.shift()); return; } const { done, value } = await read.read(); if (!done) c.enqueue(value); else if (rest.length) { first.push(...await rest.shift()); c.enqueue(first.shift()); } else c.close(); }, cancel: (why) => read.cancel(why) });
  try { return await new Response(pressed ? all.pipeThrough(new DecompressionStream('gzip')) : all).arrayBuffer(); } catch (e) { throw refused(e); }
}
