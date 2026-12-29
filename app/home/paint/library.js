// app/home/paint/library.js: GRAPHICS KEPT TO BE USED AGAIN, one library for all cars. Only what the player saves is in it: the flat design with its layers, colours and finishes, never where it lay on
// a car nor how it bent there. One file each, kept by the native side (src-tauri/src/designs.rs).
//
//   const library = createLibrary({ invoke })
//   await library.list()                         [{ id, name, thumb, savedAt, trouble }], the newest first; trouble: why this one cannot be read, or '': the others are not touched by it
//   await library.read(id)                       the design (laid.js designChecked), or an Error in words
//   await library.save({ design, name, thumb })  -> { id }     thumb: a small picture as a data: address, or null. Never over another
//   await library.rename(id, name)
//   await library.remove(id)                     into the Recycle Bin. The page asks first
//
// THE FILE: one line of JSON { t180design, name, thumb }, so that the list reads no photograph; then the design as JSON.
'use strict';

const { designChecked } = require('./laid.js');

const VERSION = 1, NAME = 80, THUMB = 300000;
const folded = (name) => String(name).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 40).replace(/^_+|_+$/g, '') || 'design';
const named = (name) => { const n = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : ''; if (!n) throw new Error('A design needs a name.'); return n.slice(0, NAME); };
const small = (thumb) => { if (thumb === null || thumb === undefined) return null; if (typeof thumb !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]*$/.test(thumb) || thumb.length > THUMB) throw new Error("the design's small picture is not one"); return thumb; };
const bytesOf = (name, thumb, body) => new TextEncoder().encode(`${JSON.stringify({ t180design: VERSION, name, thumb })}\n${body}`);

function headOf(line) {
  const h = JSON.parse(line); if (!h || !Number.isInteger(h.t180design)) throw new Error('it is not a design'); if (h.t180design > VERSION) throw new Error('it was made in a newer T-180 HUB than this one');
  return { name: named(h.name), thumb: small(h.thumb) };
}
function parted(bytes) { const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes), cut = text.indexOf('\n'); if (cut < 0) throw new Error('it is cut short'); return [headOf(text.slice(0, cut)), text.slice(cut + 1)]; }

function createLibrary({ invoke }) {
  const raw = async (id) => new Uint8Array(await invoke('design_read', { id })), put = (id, bytes, replace) => invoke('design_save', bytes, { headers: { 'T180-Id': id, 'T180-Replace': replace ? '1' : '0' } });
  const cannot = (id, e) => new Error(`This design cannot be read (${id}): ${(e && e.message) || e}`);
  async function list() {
    const all = await invoke('designs_list');
    return all.map(({ id, saved_at: savedAt, head, trouble }) => { if (!trouble) try { return { id, ...headOf(head), savedAt, trouble: '' }; } catch (e) { trouble = String((e && e.message) || e); } return { id, name: id, thumb: null, savedAt, trouble }; }).sort((a, b) => b.savedAt - a.savedAt || (a.id < b.id ? -1 : 1));
  }
  async function read(id) { const bytes = await raw(id); try { const [head, body] = parted(bytes); return { ...designChecked(JSON.parse(body)), name: head.name }; } catch (e) { throw cannot(id, e); } }
  async function save({ design, name, thumb = null }) {
    const title = named(name), body = JSON.stringify({ ...designChecked(design), name: title }), bytes = bytesOf(title, small(thumb), body), taken = new Set((await invoke('designs_list')).map((d) => d.id));
    let id = folded(title); if (/^(con|prn|aux|nul|com\d|lpt\d)$/.test(id)) id = `design_${id}`; if (taken.has(id)) { let n = 2; while (taken.has(`${id}_${n}`)) n++; id = `${id}_${n}`; }
    await put(id, bytes, false); return { id };
  }
  /** The name alone: the design in the file stays letter for letter. */
  async function rename(id, name) { const title = named(name), bytes = await raw(id); let head, body; try { [head, body] = parted(bytes); } catch (e) { throw cannot(id, e); } await put(id, bytesOf(title, head.thumb, body), true); }
  return { list, read, save, rename, remove: (id) => invoke('design_remove', { id }) };
}

module.exports = { createLibrary };
