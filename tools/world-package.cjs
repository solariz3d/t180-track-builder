// world-package.cjs: a finished map folder made into the ONE package the hub lays into Assetto Corsa (src-tauri/src/mapin.rs reads it).
//
//   node tools/world-package.cjs --from <track folder> --name <"what the player reads"> --version <"1.0"> --out <package.zip> [--url https://…/package.zip] [--hands 4]
//
// Writes the package and, beside it, <package>.json: the small description an address leads to (its `url` is --url, or empty until the package has one).
// An ordinary .zip: `t180map.json` first, stored plain, which lists every file with its size and SHA-256; then <folder>/<path>, the folder's own name;
// and as the zip's comment the sum of all bytes before it. The same folder, name and version give the same bytes. The folder is only read; nothing is written over.
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), { promisify } = require('util');
const deflate = promisify(zlib.deflateRaw);
const LIST = 't180map.json', COMMENT = 't180map1 sha256:', OURS = ['.t180b-map.json', '.t180b-builder.json'], BIG = 0xffffffff, MOST = 2 ** 31 - 1;

/** A path the hub takes (mapin.rs path_ok): plain letters, digits, ".", "_", "-", no part that ends in a dot or is a device's name. */
const pathOk = (p) => p.length <= 200 && p.split('/').every((s) => /^[A-Za-z0-9._-]+$/.test(s) && !s.endsWith('.') && !/^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s));

function filesOf(dir) {
  const out = [];
  (function walk(d, rel) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = rel + e.name;
      if (e.isDirectory()) walk(path.join(d, e.name), `${p}/`);
      else if (!e.isFile()) throw new Error(`world-package: ${p} is a link; a map holds plain files only`);
      else if (OURS.includes(p)) throw new Error(`world-package: ${p} is there: this folder was laid in or built by the app, and is not the map as it was written`);
      else if (!pathOk(p)) throw new Error(`world-package: ${p} is not a name the hub takes (letters, digits, ".", "_", "-")`);
      else { const bytes = fs.statSync(path.join(d, e.name)).size; if (bytes > MOST) throw new Error(`world-package: ${p} is over 2 GB`); out.push({ path: p, bytes }); }
    }
  })(dir, '');
  if (!out.length) throw new Error(`world-package: ${dir} holds no file`);
  return out.sort((a, b) => (a.path < b.path ? -1 : 1));
}

const words = (list) => { const b = Buffer.alloc(list.reduce((n, [, size]) => n + size, 0)); let i = 0; for (const [v, size] of list) { if (size === 8) b.writeBigUInt64LE(BigInt(v), i); else b.writeUIntLE(v, i, size); i += size; } return b; };
const mid = (e) => [[20, 2], [0, 2], [e.method, 2], [0, 2], [0x21, 2], [e.crc, 4], [e.packed, 4], [e.bytes, 4], [Buffer.byteLength(e.name), 2]];

async function writePackage({ from, name, version, out, url = '', hands = 4, made = '', say = () => {} }) {
  const dir = path.resolve(from), folder = path.basename(dir), part = `${out}.part`;
  if (!/^t180b_[a-z0-9_]{1,58}$/.test(folder)) throw new Error(`world-package: ${folder} is no name for the map's folder: t180b_ and small letters, digits or _`);
  for (const [k, v, n] of [['name', name, 80], ['version', version, 40]]) if (!v || !String(v).trim() || String(v).length > n) throw new Error(`world-package: --${k} is missing or longer than ${n} letters`);
  if (url && !url.startsWith('https://')) throw new Error('world-package: --url is an https address');
  for (const f of [out, part, `${out}.json`]) if (fs.existsSync(f)) throw new Error(`world-package: ${f} is there; nothing is written over`);
  const files = filesOf(dir), total = files.reduce((n, f) => n + f.bytes, 0);
  const fd = fs.openSync(part, 'wx'), sum = crypto.createHash('sha256');
  let at = 0, done = 0;
  const put = (b) => { for (let i = 0; i < b.length;) i += fs.writeSync(fd, b, i, Math.min(b.length - i, 1 << 26)); sum.update(b); at += b.length; };
  const entries = [];
  const entry = (e, data) => { e.at = at; entries.push(e); put(Buffer.concat([words([[0x04034b50, 4], ...mid(e), [0, 2]]), Buffer.from(e.name)])); put(data); };
  try {
    // two readings: the list with every sum stands in front of the files, so the sums are made first
    for (const f of files) { const h = crypto.createHash('sha256'); for await (const b of fs.createReadStream(path.join(dir, f.path), { highWaterMark: 1 << 22 })) h.update(b); f.sha256 = h.digest('hex'); }
    const list = Buffer.from(JSON.stringify({ format: 1, name, folder, version, made, files }, null, 1));
    entry({ name: LIST, method: 0, crc: zlib.crc32(list), bytes: list.length, packed: list.length }, list);
    // a few files at a time are packed, and written in their order; no more is held at once than `room`
    const waiting = []; let held = 0; const room = 1.2e9;
    const first = async () => { const w = waiting.shift(), [e, data] = await w.made; entry(e, data); held -= w.bytes; done += w.bytes; say(done / total); };
    for (const f of files) {
      while (waiting.length && (waiting.length >= hands || held + 2 * f.bytes > room)) await first();
      const made = (async () => {
        const raw = await fs.promises.readFile(path.join(dir, f.path)), small = raw.length ? await deflate(raw, { level: 6 }) : raw, use = small.length < raw.length * 0.98;
        if (raw.length !== f.bytes) throw new Error(`world-package: ${f.path} changed while it was read`);
        return [{ name: `${folder}/${f.path}`, method: use ? 8 : 0, crc: zlib.crc32(raw), bytes: raw.length, packed: use ? small.length : raw.length }, use ? small : raw];
      })();
      made.catch(() => {}); waiting.push({ made, bytes: 2 * f.bytes }); held += 2 * f.bytes;
    }
    while (waiting.length) await first();
    const table = at;
    for (const e of entries) {
      const far = e.at >= BIG, extra = far ? words([[1, 2], [8, 2], [e.at, 8]]) : Buffer.alloc(0);
      put(Buffer.concat([words([[0x02014b50, 4], [far ? 45 : 20, 2], ...mid(e), [extra.length, 2], [0, 2], [0, 2], [0, 2], [0, 4], [far ? BIG : e.at, 4]]), Buffer.from(e.name), extra]));
    }
    const len = at - table, n = entries.length, big = at >= BIG || n >= 0xffff, end = at;
    if (big) put(words([[0x06064b50, 4], [44, 8], [45, 2], [45, 2], [0, 4], [0, 4], [n, 8], [n, 8], [len, 8], [table, 8], [0x07064b50, 4], [0, 4], [end, 8], [1, 4]]));
    put(words([[0x06054b50, 4], [0, 2], [0, 2], [big ? 0xffff : n, 2], [big ? 0xffff : n, 2], [big ? BIG : len, 4], [big ? BIG : table, 4], [COMMENT.length + 64, 2]]));
    const sha256 = sum.copy().digest('hex');
    put(Buffer.from(COMMENT + sha256));
    fs.closeSync(fd);
    fs.renameSync(part, out);
    const about = { format: 1, name, version, url, bytes: at, sha256 };
    fs.writeFileSync(`${out}.json`, `${JSON.stringify(about, null, 1)}\n`, { flag: 'wx' });
    return { ...about, files: files.length, unpacked: total };
  } catch (e) { try { fs.closeSync(fd); } catch { /* closed already */ } fs.rmSync(part, { force: true }); throw e; }
}

module.exports = { writePackage, pathOk };
if (require.main === module) {
  const text = (k) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? undefined : process.argv[i + 1]; };
  const from = text('from'), out = text('out'); if (!from || !out) { console.error('world-package: --from <track folder> --name <name> --version <version> --out <package.zip>'); process.exit(2); }
  const t = Date.now(); let last = 0;
  writePackage({ from, out, name: text('name'), version: text('version'), url: text('url') || '', hands: +(text('hands') || 4), say: (k) => { if (k - last >= 0.1 || k === 1) { last = k; console.log(`${Math.round(100 * k)} %`); } } })
    .then((r) => console.log(`${r.files} files, ${(r.unpacked / 1e9).toFixed(2)} GB, packed to ${(r.bytes / 1e9).toFixed(2)} GB in ${Math.round((Date.now() - t) / 1000)} s; sum ${r.sha256}`), (e) => { console.error(e.message); process.exit(1); });
}
