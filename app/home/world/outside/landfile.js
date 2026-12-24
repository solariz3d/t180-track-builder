// app/home/world/outside/landfile.js: HOW THE LAND LIES ON DISK. land.bin is the baked land (land.js, packLand) pressed with gzip, two thirds of its size; this opens it in the
// page and in node alike. Pressed here and not by a server: the app's own window and a plain file server hand a .bin over as it is.
//
//   openLand(from)   a Response, or the file's bytes -> the ArrayBuffer parseLand takes. A Response is opened while it still comes in. Plain bytes (something on the way
//                    has opened them) go through as they are, and parseLand judges them. A file cut short, spoiled or with more after its end is refused: gzip carries the
//                    length and a checksum of what was pressed
//   tools/hub-land.cjs writes it; app/test/landfile.js reads it for the tests, at once and without a promise
const refused = (e) => new Error(`land: its file is cut short or spoiled (${e.message || e}): load it again, or run tools/hub-land.cjs`, { cause: e });

export async function openLand(from) {
  const body = from instanceof Response ? from.body : new Response(from).body; if (!body) throw refused('nothing in it');
  const read = body.getReader(), first = []; let had = 0;
  // the first two bytes say whether it is pressed; they may come in two pieces
  while (had < 2) { const { done, value } = await read.read(); if (done) break; first.push(value); had += value.length; }
  if (!had) throw refused('nothing in it');
  const head = first.flatMap((c) => [...c.subarray(0, 2)]), pressed = head[0] === 0x1f && head[1] === 0x8b;
  const all = new ReadableStream({ async pull(c) { if (first.length) { c.enqueue(first.shift()); return; } const { done, value } = await read.read(); if (done) c.close(); else c.enqueue(value); }, cancel: (why) => read.cancel(why) });
  try { return await new Response(pressed ? all.pipeThrough(new DecompressionStream('gzip')) : all).arrayBuffer(); } catch (e) { throw refused(e); }
}
