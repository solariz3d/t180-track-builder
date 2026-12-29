// src/paint/skin/index.js: SAVING A SKIN THE GAME CAN WEAR. A finished paint job becomes one NEW folder in the car's `skins`; the layers it was made of are
// kept by the app, so it can be opened again. Putting it on the disk is the native side's (src-tauri/src/skin.rs): whole or not at all, and never over a folder that is there.
//
//   const skins = createSkins({ invoke, sendFiles })          sendFiles: app/lib/nativefiles.js
//   await skins.look(car, from)      car: the car folder's path; from: the skin this one is made from. { taken: [folder], ini, kn5, files: [{ name, bytes }] }: kn5 is the car's own model's name; `files`
//                                    are that skin's own, which come along (gloves, helmet, wheels) but for those the new one brings
//   await skins.save({ car, from, look, title, driver, team, number, pictures, finish, preview, layers }, { rest, told })   -> { folder }
//        pictures  [{ name, width, height, rgba }]: name is the MODEL'S name for the picture, whole ("body.dds"); rows as in the car's own file, the first is v = 0.
//                  The alpha is the car's own mask and must come along from its own picture: it is no opacity
//        finish    { <material>: <kind of finish.js KINDS> }       preview  a JPEG's bytes, PREVIEW wide and high, as the page's canvas gives it
//        bare      the materials without a txMaps of their own (finish.js)
//        sections  { put: [{ pieces, slot, colour, picture, finish, white }], off: [piece] }: what goes on single pieces, and the pieces that lose what the skin `from` had on them
//                  (sections.js). A `picture` named there is one of `pictures` too, under a name no model has: "t180_part_….dds"
//        stickers  the graphics that lie on the car, the lowest first (stickers.js): they go into a small model beside the pictures. []: it has none now, and what `from` had stays behind; not said: what
//                  `from` had comes along as it is
//        layers    the layers' own saved file, any bytes; nothing here reads them
//        rest      waits for the page's next frame: packing a large picture takes seconds, and is done between frames
//   await skins.kept(car)            the skins whose layers are kept: [{ folder, there }]; there: the skin still stands in the car's folder
//   await skins.layers(car, folder)  those bytes
//   bytesOf(pictures)                how large they will be on the disk, before anything is made: to be said to him before he saves
'use strict';

const { packBc3, bc3Size } = require('../../texture/bc3.js');
const { encodePng } = require('../../texture/png.js');
const { decodeJpeg } = require('../../texture/jpeg.js');
const { deflateRaw } = require('../../texture/deflate.js');
const { iniFor, KINDS } = require('./finish.js'), { withSections, readSections, outside } = require('./sections.js');
const stickersJs = require('./stickers.js');

const PREVIEW = { width: 1022, height: 575 }, BADGE = 64, LONGEST = 40;
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/;   // names Windows keeps for itself

/** A folder's name for a title, one that is not taken: small letters, digits and _. */
function folderFor(title, taken = []) {
  let name = String(title).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, LONGEST).replace(/^_+|_+$/g, '');
  if (!name || DEVICE.test(name)) name = name ? `skin_${name}` : 'skin';
  const has = new Set(taken.map((t) => t.toLowerCase())); if (!has.has(name)) return name;
  for (let n = 2; ; n++) if (!has.has(`${name}_${n}`)) return `${name}_${n}`;
}

function zlibOf(raw) {
  const body = deflateRaw(raw), out = new Uint8Array(body.length + 6); let a = 1, b = 0;
  for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; }
  out.set([0x78, 0x01]); out.set(body, 2); new DataView(out.buffer).setUint32(out.length - 4, ((b << 16) | a) >>> 0); return out;
}

/** The small square the game's lists show beside a skin: the middle of its preview. */
function badgeOf({ width: W, height: H, rgba }) {
  const side = Math.min(W, H), x0 = (W - side) >> 1, y0 = (H - side) >> 1, out = new Uint8Array(4 * BADGE * BADGE);
  for (let y = 0; y < BADGE; y++) for (let x = 0; x < BADGE; x++) {
    const s = [0, 0, 0]; let n = 0;
    for (let j = Math.floor(y * side / BADGE); j < Math.max(Math.floor(y * side / BADGE) + 1, Math.floor((y + 1) * side / BADGE)); j++) for (let i = Math.floor(x * side / BADGE); i < Math.max(Math.floor(x * side / BADGE) + 1, Math.floor((x + 1) * side / BADGE)); i++) { const p = 4 * ((y0 + j) * W + x0 + i); for (let c = 0; c < 3; c++) s[c] += rgba[p + c]; n++; }
    out.set([Math.round(s[0] / n), Math.round(s[1] / n), Math.round(s[2] / n), 255], 4 * (y * BADGE + x));
  }
  return encodePng({ width: BADGE, height: BADGE, rgba: out }, zlibOf);
}

const kindOf = (name) => { const m = /\.(dds|png)$/i.exec(name); return m && m[1].toLowerCase(); };
const bytesOf = (pictures) => pictures.reduce((sum, p) => sum + (kindOf(p.name) === 'dds' ? bc3Size(p.width, p.height) : 4 * p.width * p.height), 0);   // (a PNG: at most about that)

async function filesOf({ title, driver = '', team = '', number = '', pictures, finish = {}, bare = [], sections = {}, stickers, preview, layers }, base, { rest, told, kn5 } = {}) {
  const text = (v) => new TextEncoder().encode(v), files = [], names = new Set();
  if (typeof title !== 'string' || !title.trim()) throw new Error('a skin needs a name');
  if (!Array.isArray(pictures)) throw new Error('a skin needs its pictures as a list');
  if (!pictures.length && !Object.keys(finish).length && !(sections.put || []).length && !(sections.off || []).length && !stickers) throw new Error('there is nothing to save: no picture and no finish');
  if (!(layers instanceof Uint8Array) || !layers.length) throw new Error('the layers of the skin did not come along, so it could not be opened again');
  const still = decodeJpeg(preview); if (still.width !== PREVIEW.width || still.height !== PREVIEW.height) throw new Error(`the preview is ${still.width}×${still.height}, not ${PREVIEW.width}×${PREVIEW.height}`);
  for (const p of pictures) {   // looked at before the first is packed
    if (!kindOf(p.name)) throw new Error(`the car's picture ${p.name} is neither a .dds nor a .png`);
    if (names.has(p.name.toLowerCase())) throw new Error(`the picture ${p.name} comes twice`); names.add(p.name.toLowerCase());
    if (p.rgba.length !== 4 * p.width * p.height) throw new Error(`the picture ${p.name} is not ${p.width}×${p.height}`);
  }
  const all = bytesOf(pictures) || 1; let done = 0;
  for (const p of pictures) {
    const own = bytesOf([p]);
    files.push({ path: `skin/${p.name}`, bytes: kindOf(p.name) === 'dds' ? await packBc3(p, { rest, told: told && ((share) => told((done + share * own) / all)) }) : encodePng(p, zlibOf) });
    done += own;
  }
  const worn = stickersJs.blockOf(base), bareBase = stickersJs.withStickers(base, null); let block = worn;
  if (stickers) { block = null; const model = stickers.some((g) => g.parts.length) ? await stickersJs.modelFor(stickers, { rest }) : null; if (model) block = stickersJs.blockFor(kn5, model.looks);
    files.push({ path: `skin/${stickersJs.FILE}`, bytes: model ? model.bytes : new Uint8Array(0) }); }   // (an empty one says: none, and the old one stays behind)
  const ini = stickersJs.withStickers(withSections(iniFor(finish, outside(bareBase), bare), { ...sections, had: readSections(bareBase) }), block); if (ini || base) files.push({ path: 'skin/ext_config.ini', bytes: text(ini || '\n') });   // (an empty one too: else the old one would come along)
  files.push({ path: 'skin/ui_skin.json', bytes: text(JSON.stringify({ skinname: title.trim(), drivername: driver, country: '', team, number: String(number), priority: 0 }, null, 2) + '\n') },
    { path: 'skin/preview.jpg', bytes: preview }, { path: 'skin/livery.png', bytes: badgeOf(still) }, { path: 'kept/layers', bytes: layers });
  return files;
}

function createSkins({ invoke, sendFiles }) {
  const look = (car, from = '') => invoke('skin_look', { car, from });
  async function save(job, { rest, told } = {}) {
    const seen = job.look || await look(job.car, job.from), files = await filesOf(job, seen.ini || '', { rest, told, kn5: seen.kn5 }), folder = folderFor(job.title, seen.taken);
    await sendFiles(invoke, 'skin_save', { dir: job.car, folder, from: job.from || '' }, files);
    return { folder };
  }
  return { look, save, kept: (car) => invoke('skin_kept', { car }), layers: async (car, folder) => new Uint8Array(await invoke('skin_layers', { car, folder })) };
}

module.exports = { createSkins, bytesOf, folderFor, filesOf, KINDS, PREVIEW };
