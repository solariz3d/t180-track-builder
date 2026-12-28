// app/home/intro/keep.js: THE LIGHT COPIES of the player's own cars, which the intro shows one of (scene.js). The hub reads every car as it opens; the first time it reads one, a small copy
// is laid by in this browser's own store: every triangle that shows, its numbers packed small, and its pictures at SIDE a side instead of 4096. The files in the game are only read, and
// nothing kept here ever leaves the machine. A car whose file changed (another length) is copied again.
//   shapeOf(car, { id, size }) -> a record     the parse worker's own answer (parse-worker.js), copied: call it before its arrays are handed over
//   pictureOf(plan | { bytes }) -> a small picture: { format, mips: [{ width, height, data }] } or { bytes }; pack(it) -> Promise: the same, smaller to keep
//   put(key, value), get(key), keys(), known() -> Map(id -> { size, skin })      the store; a store that cannot be opened keeps nothing and says so once
//   pick() -> Promise of { id, shape, skin } | null       one of the kept cars by chance, never the one shown last where there is another
(function (root) {
'use strict';
const SIDE = 512, NAME = 't180-intro', STORE = 'cars', MADE = 1;   // MADE: the shape of a record; one made another way is not read
let db = null, told = false;
const open = () => (db = db || new Promise((res, rej) => { const q = root.indexedDB.open(NAME, 1); q.onupgradeneeded = () => q.result.createObjectStore(STORE); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); q.onblocked = () => rej(new Error('the store is held by an older page')); }));
const ask = async (mode, f) => { const d = await open(); return new Promise((res, rej) => { const t = d.transaction(STORE, mode), q = f(t.objectStore(STORE)); t.oncomplete = () => res(q && q.result); t.onerror = t.onabort = () => rej(t.error || new Error('the store gave up')); }); };
const say = (e) => { if (!told) { told = true; console.warn(`the intro's light cars: ${e && e.message}`); } return null; };
const put = (key, value) => ask('readwrite', (s) => s.put(value, key)).catch(say), get = (key) => ask('readonly', (s) => s.get(key)).catch(say), keys = () => ask('readonly', (s) => s.getAllKeys()).catch((e) => say(e) || []);
async function known() {
  const m = new Map(); for (const k of await keys()) { const p = String(k).split('|'); if (p[0] === 'car' && Number(p[1]) === MADE) m.set(p[3], { size: Number(p[2]), key: k, skin: null }); }
  for (const k of await keys()) { const p = String(k).split('|'); if (p[0] === 'skin' && m.has(p[1])) m.get(p[1]).skin = p[2]; } return m;
}
const carKey = (id, size) => `car|${MADE}|${size}|${id}`, skinKey = (id, skin) => `skin|${id}|${skin}`;

const small = (mips) => { const i = mips.findIndex((m) => Math.max(m.width, m.height) <= SIDE); return i < 0 ? mips.slice(-1) : mips.slice(i); };
/** 32-bit levels made smaller by halves, for a picture that came without its own small ones. */
function halved({ width: w, height: h, data: d }) {
  while (Math.max(w, h) > SIDE && w > 1 && h > 1) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const i = (2 * y * w + 2 * x) * 4 + c; o[(y * W + x) * 4 + c] = (d[i] + d[i + 4] + d[i + w * 4] + d[i + w * 4 + 4] + 2) >> 2; } w = W; h = H; d = o; }
  return { width: w, height: h, data: d };
}
function pictureOf(p) {
  if (p.bytes && !p.mips) return { bytes: p.bytes.slice() };
  if (p.format === 'rgba8') { const m = small(p.mips)[0], one = Math.max(m.width, m.height) <= SIDE ? { ...m, data: m.data.slice() } : halved(m); return { format: 'rgba8', mips: [one] }; }
  return { format: p.format, mips: small(p.mips).map((m) => ({ width: m.width, height: m.height, data: m.data.slice() })) };
}
const through = async (data, S, how) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new S(how))).arrayBuffer());
/** 32-bit dots are packed; a png or jpg is made small first. */
async function pack(p) {
  if (p.bytes) { const img = await createImageBitmap(new Blob([p.bytes]), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), k = Math.min(1, SIDE / Math.max(img.width, img.height)), w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), c = new OffscreenCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); img.close(); p = { format: 'rgba8', mips: [{ width: w, height: h, data: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) }] }; }
  if (p.format !== 'rgba8') return p; const m = p.mips[0]; return { format: 'rgba8', packed: true, mips: [{ width: m.width, height: m.height, data: await through(m.data, CompressionStream, 'deflate-raw') }] };
}
const unpack = async (p) => (p.packed ? { format: p.format, mips: [{ ...p.mips[0], data: await through(p.mips[0].data, DecompressionStream, 'deflate-raw') }] } : p);
const packAll = async (pics) => { const o = {}; for (const [k, p] of Object.entries(pics)) try { o[k] = await pack(p); } catch (e) { say(e); } return o; };

const HIDE = /blur|collider|damage|shadow|flame|(^|[/_.])lod(?![a-z])/i;   // meshes the game shows only at times (cars_cut.js leaves the same out)
function shapeOf(car, { id, size }) {
  const { lo, hi } = car.bounds, span = hi.map((v, i) => Math.max(1e-6, v - lo[i])), prop = (m, n) => { const p = m.props.find((x) => x.name === n); return p ? p.a[0] : 0; };
  const groups = []; for (const g of car.groups) {
    const m = car.materials[g.material]; if (!m) continue; const n = g.positions.length / 3, pos = new Uint16Array(n * 4), nrm = new Int8Array(n * 4), runs = (g.parts || [{ name: '', i0: 0, ni: g.indices.length }]).filter((p) => !HIDE.test(p.name)), total = runs.reduce((t, p) => t + p.ni, 0); if (!total) continue;
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[4 * i + k] = Math.round((g.positions[3 * i + k] - lo[k]) / span[k] * 65535); nrm[4 * i + k] = Math.round(Math.max(-1, Math.min(1, g.normals[3 * i + k])) * 127); } pos[4 * i + 3] = g.wheel ? g.wheel[i] : 0; }
    const index = new (n < 65536 ? Uint16Array : Uint32Array)(total); let at = 0; for (const p of runs) { index.set(g.indices.subarray(p.i0, p.i0 + p.ni), at); at += p.ni; }
    const pic = (slot) => { const s = root.T180WorldKn5.shownPictures(m).find((x) => x.slot === slot); return s ? s.texture.toLowerCase() : null; };
    groups.push({ pos, nrm, uv: g.uvs.slice(), index, map: pic('txDiffuse'), paint: pic('txDetail'), glass: !!m.alphaBlend, cut: !!m.alphaTested, tyre: m.shader === 'ksTyres', coat: /MultiMap/.test(m.shader), metal: /Reflection/.test(m.shader) && prop(m, 'fresnelMaxLevel') >= 1, gloss: prop(m, 'ksSpecularEXP') || 1 });
  }
  const pics = {}; for (const t of car.textures) pics[t.name.toLowerCase()] = pictureOf(t.plan || t);
  return { id, size, lo, hi, span, groups, pics, corners: (car.assembly || []).map((c) => (c.wheel ? { o: c.wheel.o.slice(), axis: c.wheel.axis.slice(), pivot: c.pivot.slice() } : null)) };
}
async function putShape(rec) { rec.pics = await packAll(rec.pics); for (const k of await keys()) if (String(k).startsWith(`car|`) && String(k).split('|')[3] === rec.id) await ask('readwrite', (s) => s.delete(k)); return put(carKey(rec.id, rec.size), rec); }
async function putSkin(id, skin, pics) { const p = await packAll(pics); for (const k of await keys()) if (String(k).startsWith(`skin|${id}|`)) await ask('readwrite', (s) => s.delete(k)); return put(skinKey(id, skin), p); }
async function pick(chance = Math.random()) {
  const m = await known(), last = await get('last'), all = [...m.keys()], ids = all.length > 1 ? all.filter((id) => id !== last) : all; if (!ids.length) return null;
  const id = ids[Math.min(ids.length - 1, Math.floor(chance * ids.length))], k = m.get(id), shape = await get(k.key); if (!shape) return null;
  const skin = k.skin !== null ? await get(skinKey(id, k.skin)) : null, pics = { ...shape.pics, ...(skin || {}) }; put('last', id);
  await Promise.all(Object.keys(pics).map(async (n) => { pics[n] = await unpack(pics[n]); })); return { ...shape, pics };
}
const api = { shapeOf, putShape, putSkin, pictureOf, pack, unpack, known, keys, get, put, pick, SIDE };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.T180IntroKeep = api;
})(typeof self !== 'undefined' ? self : this);
