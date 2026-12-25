// app/home/world/kept/store.js: WHAT IS KEPT ON THIS PC'S DISK BETWEEN TWO OPENINGS, in the app's own folder of the browser's storage. It is only ever a copy of what can be worked out again,
// so nothing here is trusted: a file counts only if it is whole, unspoiled and made for just this `key`, and whatever goes wrong the answer is "nothing kept".
//
//   openStore(folder)     folder: a directory handle, or a promise of one (left out: the browser's own, null where there is none)
//     read(name, key, whole = true) -> { count, part(i) } or null     whole: every part has been read and checked before it answers. part(i) -> its bytes, checked; it throws if they are spoiled
//     write(name, key) -> { add(bytes), done(), drop() } or null    done() is the moment the file comes to be: until then the one before stands under its name, and a page closed half way leaves that
//     drop(name)          no copy under that name any more
//   A file: the parts, one after another; then a list of them (JSON: key, and each one's place, length and SHA-256); then TAIL bytes: MAGIC, the list's length, the list's own SHA-256
const MAGIC = 'T180KEEP', TAIL = 48, hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join(''), sum = async (bytes) => hex(await crypto.subtle.digest('SHA-256', bytes));
const own = async () => (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.getDirectory ? (await navigator.storage.getDirectory()).getDirectoryHandle('kept-world', { create: true }) : null);

export function openStore(folder = own()) {
  const at = Promise.resolve(folder); at.catch(() => {});
  const why = (what, e) => { console.warn(`the kept copy ${what}: ${e && e.message || e}`); return null; };
  const read = async (name, key, whole = true) => {
    try {
      const dir = await at; if (!dir) return null; let file; try { file = await (await dir.getFileHandle(name)).getFile(); } catch (e) { if (e && e.name === 'NotFoundError') return null; throw e; }
      const bytes = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
      if (file.size < TAIL) throw new Error('it is cut short'); const tail = await bytes(file.size - TAIL, file.size), v = new DataView(tail.buffer);
      if (new TextDecoder().decode(tail.subarray(0, 8)) !== MAGIC) throw new Error('its end is missing'); const long = v.getUint32(8, true), from = file.size - TAIL - long; if (from < 0) throw new Error('its list is cut short');
      const list = await bytes(from, file.size - TAIL); if (await sum(list) !== hex(tail.subarray(16))) throw new Error('its list is spoiled');
      const { key: madeFor, parts } = JSON.parse(new TextDecoder().decode(list)); if (madeFor !== key) return null;   // of another build: no fault, and the next write takes its place
      const part = async (i) => { const [a, n, s] = parts[i], b = await bytes(a, a + n); if (b.length !== n || await sum(b) !== s) throw new Error(`the kept copy's part ${i} is spoiled`); return b; };
      if (whole) for (let i = 0; i < parts.length; i++) await part(i);
      return { count: parts.length, part };
    } catch (e) { return why('is not used', e); } };
  const write = async (name, key) => {
    try {
      const dir = await at; if (!dir) return null; const to = await (await dir.getFileHandle(name, { create: true })).createWritable(), parts = []; let size = 0, over = false;
      // after the first thing that goes wrong nothing more is written, and what was is thrown away
      const tried = async (f) => { if (over) return false; try { await f(); return true; } catch (e) { over = true; try { await to.abort(); } catch (x) { /* it is closed already */ } why('was not written', e); return false; } };
      return { add: (bytes) => tried(async () => { parts.push([size, bytes.length, await sum(bytes)]); size += bytes.length; await to.write(bytes); }),
        done: async () => { const ok = await tried(async () => { const list = new TextEncoder().encode(JSON.stringify({ key, parts })), tail = new Uint8Array(TAIL); tail.set(new TextEncoder().encode(MAGIC)); new DataView(tail.buffer).setUint32(8, list.length, true); tail.set(new Uint8Array(await crypto.subtle.digest('SHA-256', list)), 16); await to.write(list); await to.write(tail); await to.close(); }); over = true; return ok; },
        drop: async () => { if (over) return; over = true; try { await to.abort(); } catch (e) { /* nothing of it stands either way */ } } };
    } catch (e) { return why('was not written', e); } };
  const drop = async (name) => { try { const dir = await at; if (dir) await dir.removeEntry(name); } catch (e) { if (!e || e.name !== 'NotFoundError') why('could not be removed', e); } };
  return { read, write, drop };
}
