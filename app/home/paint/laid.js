// app/home/paint/laid.js: A GRAPHIC LAID ON THE CAR AS A LAYER OF THE PAINT JOB. Pure: no page, no card, no file. job.js puts these layers in, moves and joins them; here is what one
// is made of, how it is checked when it comes in, and how several of them read as one flat design.
//
// THREE THINGS are kept of a graphic, and they are not made from one another again:
//   design   flat, as it would lie on a table: { kind, name, design, text, colour, src, w, h, finish, box }, box only where a brushed src covers a piece of it: [x0, y0, x1, y1], 0 to 1; or a group's { kind: 'group', w, h, layers: [{ x, y, turn, sx, sy, mirror, design }] }
//   lie      where it is on this car: { at, n, up, turn, sx, sy, mirror, edge, way, eye }
//   laid     the triangles it came to, as src/paint/sticker.js gives them: { parts: [{ layer, finish, colour, ink, picture, level, positions, normals, uvs, indices }], pictures: { key: { width, height, rgba } }, sides, frame }
// What was laid stays as it was laid: a later change to the laying moves nothing on a skin that is saved.
//
// THE LAYER is one of the engine's `own` (src/layers/schema.js): the numbers and the picture's file in its bytes, the rest in its data. Several merged are an engine's group of them; how each lies
// in the group's flat design is in its own data (`in`), so it goes along when the group is copied or put in order.
//
//   checked({ design, lie, laid })        the same, whole and in our own arrays, or an Error that says what is wrong
//   layerFrom(design, lie, laid) -> { name, data, bytes }       partsOf(layer), picturesOf(layer), designOf(layer) back again
//   flatten together: flatOf(L, items) -> { lie, w, h, at: [{ x, y, turn, sx, sy, mirror }] } or { why }       items: [{ lie, w, h }]
//   lieOf(L, groupLie, place, box) the lie of one of them after the whole was put somewhere else
'use strict';

const { hitOf } = require('../../../src/paint/index.js');

const FINISHES = ['gloss', 'matte', 'metallic', 'pearl', 'chrome'], KINDS = ['shape', 'text', 'number', 'picture', 'brush'];
const MOST = { points: 2000000, side: 8192, turn: 60 * Math.PI / 180 };   // turn: two graphics whose panels face further apart than this have no common flat place
const WHY = {
  spread: 'These lie on sides of the car that face different ways, so together they have no flat shape. Save each one as a design of its own.',
  sides: 'Some of these are on both sides of the car and some on one. Together they have no one flat shape.',
  old: 'This was painted into the car by an earlier version, so there is no flat shape of it to keep.',
};
const say = (what) => { throw new Error(what); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(...a); return l > 1e-9 ? a.map((v) => v / l) : null; };
const isNum = (v) => typeof v === 'number' && Number.isFinite(v), three = (v, what) => (Array.isArray(v) && v.length === 3 && v.every(isNum) ? v.slice() : say(`a graphic's ${what} is not three numbers`));
const size = (v, what) => (isNum(v) && v > 0 && v < 100 ? v : say(`a graphic's ${what} is not a size in metres`)), stretch = (v, what) => (v === undefined ? 1 : isNum(v) && Math.abs(v) >= 1e-3 && Math.abs(v) <= 1e3 ? v : say(`a graphic's ${what} is not a stretch`));
const colourOr = (v, what) => (v === null || v === undefined ? null : typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : say(`${what}: ${JSON.stringify(v)} is no colour`));
const finishOr = (v) => (v === null || v === undefined ? null : FINISHES.includes(v) ? v : say(`no finish ${JSON.stringify(v)}`));
const words = (v, most) => (v === null || v === undefined ? '' : typeof v === 'string' && v.length <= most ? v : say(`a graphic's text is longer than ${most} letters`));

/** A flat design with only what belongs to it. */
function designChecked(d, deep = 0) {
  if (!d || typeof d !== 'object') say('a graphic has no design'); if (deep > 8) say('too many graphics merged into one another. Flatten some of them first.');
  const o = { kind: d.kind, name: words(d.name, 200), w: size(d.w, 'width'), h: size(d.h, 'height'), finish: finishOr(d.finish) };
  if (d.kind === 'group') { if (!Array.isArray(d.layers) || !d.layers.length) say('a merged graphic has nothing in it');
    return { ...o, finish: null, layers: d.layers.map((l) => ({ x: isNum(l.x) ? l.x : say('a merged graphic does not say where its layers are'), y: isNum(l.y) ? l.y : say('a merged graphic does not say where its layers are'), turn: isNum(l.turn) ? l.turn : 0, sx: Math.abs(stretch(l.sx, 'width')), sy: Math.abs(stretch(l.sy, 'height')), mirror: !!l.mirror, design: designChecked(l.design, deep + 1) })) }; }
  if (!KINDS.includes(d.kind)) say(`no graphic is a ${JSON.stringify(d.kind)}`);
  if ((d.kind === 'picture' || d.kind === 'brush') && !(typeof d.src === 'string' && /^data:image\/(png|jpeg|webp|gif|bmp);base64,/.test(d.src))) say('a picture on the car has no picture in it');
  return { ...o, design: words(d.design, 200), text: words(d.text, 200), colour: colourOr(d.colour, 'a design'), src: d.kind === 'picture' || d.kind === 'brush' ? d.src : null, ...(d.box ? { box: boxChecked(d.box) } : {}) };
}
/** The piece of its w by h that a brushed picture covers, 0 to 1. */
const boxChecked = (b) => (Array.isArray(b) && b.length === 4 && b.every((v) => isNum(v) && v >= 0 && v <= 1) && b[2] > b[0] && b[3] > b[1] ? b.slice() : say('a graphic says no piece of itself that its picture covers'));
function lieChecked(l) {
  if (!l || typeof l !== 'object') say('a graphic does not say where it lies');
  return { at: three(l.at, 'place'), n: unit(three(l.n, 'direction')) || say("a graphic's direction is nothing"), up: unit(three(l.up, 'upper side')) || say("a graphic's upper side is nothing"), turn: isNum(l.turn) ? l.turn : 0, sx: stretch(l.sx, 'width'), sy: stretch(l.sy, 'height'),
    mirror: !!l.mirror, edge: l.edge === 'stop' ? 'stop' : 'over', way: l.way === 'straight' ? 'straight' : 'laid', eye: l.eye ? three(l.eye, 'eye') : null };
}
const floats = (a, n, what) => { const f = a instanceof Float32Array ? a : Float32Array.from(a || []); if (f.length !== n) say(`a graphic's ${what} do not fit its points`); for (let i = 0; i < f.length; i++) if (!Number.isFinite(f[i])) say(`a graphic's ${what} are not all numbers`); return f; };
function laidChecked(laid) {
  if (!laid || !Array.isArray(laid.parts)) say('a graphic was not laid'); const pictures = {}; let points = 0;
  for (const [k, p] of Object.entries(laid.pictures || {})) { if (!/^[\w-]{1,60}$/.test(k)) say('a picture on a graphic has no usable name'); if (!p || !Number.isInteger(p.width) || !Number.isInteger(p.height) || p.width < 1 || p.height < 1 || p.width > MOST.side || p.height > MOST.side || !p.rgba || p.rgba.length !== 4 * p.width * p.height) say('a picture on a graphic is not whole'); pictures[k] = { width: p.width, height: p.height, rgba: p.rgba }; }
  const parts = laid.parts.filter((p) => p.indices && p.indices.length).map((p) => {
    const n = p.positions.length / 3; points += n; if (!Number.isInteger(n) || !n || points > MOST.points || p.indices.length % 3) say('a graphic is not made of whole triangles');
    const indices = n > 65535 ? Uint32Array.from(p.indices) : Uint16Array.from(p.indices); for (let i = 0; i < indices.length; i++) if (p.indices[i] !== indices[i] || indices[i] >= n) say('a graphic names a point it has not got');
    if (p.picture && !Object.hasOwn(pictures, p.picture)) say('a graphic names a picture it has not got');
    return { layer: Array.isArray(p.layer) ? p.layer.slice() : [], level: Number.isInteger(p.level) && p.level >= 0 ? p.level : 0, finish: finishOr(p.finish), colour: colourOr(p.colour, 'a graphic'), ink: !!p.ink, picture: p.picture || null, positions: floats(p.positions, 3 * n, 'places'), normals: floats(p.normals, 3 * n, 'directions'), uvs: p.uvs && p.uvs.length ? floats(p.uvs, 2 * n, 'picture places') : new Float32Array(2 * n), indices };
  });
  return { parts, pictures, off: isNum(laid.off) ? laid.off : 0, worst: isNum(laid.worst) ? laid.worst : 0, twice: isNum(laid.twice) ? laid.twice : 0, sides: laid.sides === 2 ? 2 : 1, frame: Array.isArray(laid.frame) && laid.frame.length === 4 ? laid.frame.map((c) => three(c, 'corner')) : null };
}
const checked = ({ design, lie, laid }) => ({ design: designChecked(design), lie: lieChecked(lie), laid: laidChecked(laid) });

// ---- a layer and back ----
const raw = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength), made = new WeakMap();   // a layer's bytes -> what they say, once
function layerFrom(design, lie, laid, more = {}) {
  const { src, ...flat } = design, bytes = {}, low = Math.min(...laid.parts.map((p) => p.level)), used = new Set(laid.parts.map((p) => p.picture)), pictures = {}; if (src) bytes.src = new TextEncoder().encode(src);
  const parts = laid.parts.map((p, i) => { bytes[`p${i}`] = raw(p.positions); bytes[`n${i}`] = raw(p.normals); bytes[`u${i}`] = raw(p.uvs); bytes[`i${i}`] = raw(p.indices); return { finish: p.finish, colour: p.colour, ink: p.ink, picture: p.picture, level: p.level - low, wide: p.indices instanceof Uint32Array }; });
  for (const [k, p] of Object.entries(laid.pictures)) if (used.has(k)) { bytes[`r:${k}`] = raw(p.rgba); pictures[k] = { width: p.width, height: p.height }; }
  return { data: { laid: 1, design: flat, lie, parts, pictures, off: laid.off, worst: laid.worst, twice: laid.twice, sides: laid.sides, frame: laid.frame, ...more }, bytes };
}
function readBytes(l) {
  let m = made.get(l.bytes); if (m) return m; const b = l.bytes, f = (a, T) => new T(a.byteOffset % 4 || a.byteLength % T.BYTES_PER_ELEMENT ? a.slice().buffer : a.buffer, 0, a.byteLength / T.BYTES_PER_ELEMENT);
  m = { src: b.src ? new TextDecoder().decode(b.src) : null, runs: l.data.parts.map((p, i) => ({ positions: f(b[`p${i}`], Float32Array), normals: f(b[`n${i}`], Float32Array), uvs: f(b[`u${i}`], Float32Array), indices: f(b[`i${i}`], p.wide ? Uint32Array : Uint16Array) })) };
  made.set(l.bytes, m); return m;
}
const isLaid = (l) => l.type === 'own' && !!l.data && l.data.laid === 1;
const designOf = (l) => ({ ...l.data.design, name: l.name, src: readBytes(l).src });
/** Its triangles, the lowest first; the arrays are the layer's own: read, never written or given away. */
const partsOf = (l) => { const { runs } = readBytes(l); return l.data.parts.map((p, i) => ({ finish: p.finish, colour: p.colour, picture: p.picture, level: p.level, ink: !!p.ink, ...runs[i] })); };
/** How many sheets thick it is. */
const levelsOf = (l) => 1 + Math.max(-1, ...l.data.parts.map((p) => p.level));
const picturesOf = (l) => Object.fromEntries(Object.entries(l.data.pictures).map(([k, p]) => [k, { ...p, rgba: l.bytes[`r:${k}`] }]));
/** The colour of what stands on a plate or a disc of this colour. */
const inkOn = (c) => { const v = parseInt(c.slice(1), 16); return ((v >> 16) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) < 120 ? '#f5f2ea' : '#12131c'; };
/** The layer's data with another colour or finish: the triangles stay. A picture's own points take no colour. */
function dressed(data, { colour, finish }) {
  const d = { ...data, design: { ...data.design } };
  if (finish !== undefined) { d.design.finish = finishOr(finish); d.parts = d.parts.map((p) => ({ ...p, finish: d.design.finish })); }
  if (colour !== undefined) { const c = colourOr(colour, 'a graphic'); if (c && d.design.kind !== 'picture' && d.design.kind !== 'brush') { d.design.colour = c; d.parts = d.parts.map((p) => (p.picture ? p : { ...p, colour: p.ink ? inkOn(c) : c })); } }
  return d;
}

// ---- several as one flat design ----
/** Right and up on the body for a graphic that lies there, seen from outside; up is as near to the asked one as the body lets it. */
function frame(n, up) { let u = unit(add(up, n, -dot(up, n))); if (!u || Math.hypot(...add(up, n, -dot(up, n))) < 0.05) u = unit(add([0, 0, 1], n, -n[2])) || unit(add([0, 1, 0], n, -n[1])); return { r: cross(u, n), u, n }; }
const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** The body under a place beside a graphic: straight down on it from a little above. */
function under(L, lie, x, y) {
  const f = frame(lie.n, lie.up), p = add(add(lie.at, f.r, x), f.u, y);
  for (const high of [0.1, 0.4]) { const h = hitOf(L, add(p, f.n, high), f.n.map((v) => -v)); if (h && dot(h.normal, f.n) > Math.cos(MOST.turn) && h.far < high + 0.05 + 0.6 * Math.hypot(x, y)) return { at: h.at, n: h.normal }; } return null;
}
/** The four corners on the car of what lies there: upper left, upper right, lower right, lower left. Where there is no body under one, straight on from the middle. */
function frameOf(L, lie, w, h) { const f = frame(lie.n, lie.up); return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => { const [x, y] = turned([i * w * lie.sx / 2, j * h * lie.sy / 2], lie.turn), s = under(L, lie, x, y); return s ? s.at : add(add(lie.at, f.r, x), f.u, y); }); }
/** Where each of them is on one flat sheet. The body between two of them is taken as an even bend, which for a car's panel is right to a hundredth or so. */
function flatOf(L, items) {
  if (items.some((q) => !q.lie)) return { why: items.map((q) => q.why).find(Boolean) || WHY.spread }; if (items.some((q) => !!q.lie.mirror !== !!items[0].lie.mirror)) return { why: WHY.sides };
  const from = (a) => { const f = frame(a.lie.n, a.lie.up), out = []; for (const q of items) { const c = Math.max(-1, Math.min(1, dot(a.lie.n, q.lie.n))), t = Math.acos(c); if (t > MOST.turn) return null;
    const d = add(q.lie.at, a.lie.at, -1), k = t > 0.01 ? (t / 2) / Math.sin(t / 2) / Math.cos(t / 2) : 1, x = dot(d, f.r), y = dot(d, f.u), deep = Math.abs(dot(d, f.n)); if (deep > 0.1 + Math.hypot(x, y)) return null;
    const g = frame(q.lie.n, q.lie.up), up = Math.atan2(-dot(g.u, f.r), dot(g.u, f.u)); out.push({ x: x * k, y: y * k, turn: up + q.lie.turn, sx: Math.abs(q.lie.sx), sy: Math.abs(q.lie.sy), mirror: q.lie.sx * q.lie.sy < 0, w: q.w, h: q.h, over: q.lie.sy < 0 }); }
    return out.map((p) => (p.over ? { ...p, turn: p.turn + Math.PI } : p)); };
  const boxOf = (ps) => { const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const p of ps) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, y] = turned([i * p.w * p.sx / 2, j * p.h * p.sy / 2], p.turn); b[0] = Math.min(b[0], p.x + x); b[1] = Math.min(b[1], p.y + y); b[2] = Math.max(b[2], p.x + x); b[3] = Math.max(b[3], p.y + y); } return b; };
  const first = from(items[0]); if (!first) return { why: WHY.spread }; let b = boxOf(first), m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const near = items.map((q, i) => [Math.hypot(first[i].x - m[0], first[i].y - m[1]), i]).sort((p, q) => p[0] - q[0])[0][1], a = items[near], ps = from(a); if (!ps) return { why: WHY.spread }; b = boxOf(ps); m = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
  const at = Math.hypot(...m) > 1e-6 ? under(L, a.lie, ...m) : { at: a.lie.at, n: a.lie.n }; let w = b[2] - b[0], h = b[3] - b[1], lie = a.lie;
  // no body under the middle: then the graphic nearest to it is the middle, and the sheet as wide as that needs
  if (!at) { w = 2 * Math.max(-b[0], b[2]); h = 2 * Math.max(-b[1], b[3]); m = [0, 0]; } else lie = { ...a.lie, at: at.at, n: at.n };
  const f = frame(a.lie.n, a.lie.up); lie = { ...lie, up: frame(lie.n, f.u).u, turn: 0, sx: 1, sy: 1, edge: items.every((q) => q.lie.edge === 'stop') ? 'stop' : 'over', way: 'laid', eye: null };
  return { lie, w, h, at: ps.map(({ x, y, turn, sx, sy, mirror }) => ({ x: x - m[0], y: y - m[1], turn, sx, sy, mirror })) };
}
/** Where one of a merged graphic lies after the whole was put somewhere: on the body under its place, else at the point of its own that is nearest to its middle. */
function lieOf(L, whole, place, parts) {
  const k = [whole.sx * place.x, whole.sy * place.y], [x, y] = turned(k, whole.turn), f = frame(whole.n, whole.up); let spot = under(L, whole, x, y);
  if (!spot) { const c = [0, 0, 0]; let n = 0, best = Infinity; for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) { for (let q = 0; q < 3; q++) c[q] += p.positions[i + q]; n++; } if (!n) return { ...whole, at: whole.at, turn: whole.turn + place.turn };
    for (const p of parts) for (let i = 0; i < p.positions.length; i += 3) { const d = Math.hypot(...[0, 1, 2].map((q) => p.positions[i + q] - c[q] / n)); if (d < best) { best = d; spot = { at: [...p.positions.slice(i, i + 3)], n: unit([...p.normals.slice(i, i + 3)]) || whole.n }; } } }
  const flip = whole.sx * whole.sy < 0; return { ...whole, at: spot.at, n: spot.n, up: frame(spot.n, f.u).u, turn: whole.turn + (whole.sy < 0 ? Math.PI : 0) + (flip ? -place.turn : place.turn), sx: Math.abs(whole.sx) * place.sx * (place.mirror !== flip ? -1 : 1), sy: Math.abs(whole.sy) * place.sy };
}

module.exports = { checked, designChecked, layerFrom, isLaid, designOf, partsOf, picturesOf, dressed, levelsOf, frameOf, flatOf, lieOf, inkOn, WHY, FINISHES };
