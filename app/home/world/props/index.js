// app/home/world/props/index.js: THE KIT FOR THE WORLD BETWEEN THE PLACES: one master of each small thing people leave in a desert, and the one call that makes a stretch of road an area.
//
//   areas/<name>/index.js:   export const build = (ctx, place, kit) => raise(ctx, place, kit, make, { name: '<name>', radius: 80 });
//     make(w, ground, place) puts it all down in its own metres (+z the way it faces) and may return { lamps, paved, feet, live }, each as a stop's (areas/stops/index.js).
//     w is the stops' Works (areas/stops/parts.js: boxes, tubes, plates, letters; fine() only near, afar() only far). ground(x, z): the land there, over place.y.
//     heaped(x, z) (returned too): metres of sand of its own over the land there (areas/old_race/sand.js), so that shadow and lamplight lie on it and not under it
//     make(w, ground, place, rest): await rest() between two parts of a place makes what was put down so far, handing the frame back as it goes (Works, A FEW AT A TIME)
//     raise() makes the far version, the near one once somebody comes, their shadow, the lamps' light on the sand, and frees it all. The bushes make way for what put() stood there.
//     shade: true where the place is so tall that its shadow on the land is seen from beyond its swap
//     radius: metres round the middle that its one shadow picture covers: keep everything inside it. lamps: 12 at most
//
//   put(w, name, x, z, turn, { paint, up, y, seed, tilt, ...own })   ONE copy, on the land and leaning with it (y: a height of your own; up: over it). It joins what else wears the same
//                                                                 paint, so it costs no draw. own: what shapes.js or cars.js lets that thing be asked
//   heap(w, name, [{ x, z, y, up, yaw, turn: quaternion, scale, paint }], own)   MANY copies: one draw a paint, one shape in memory, near only. For 30 and more
//   fence(w, [[x, z], ...], { kind: 'wire' | 'rail' | 'boards' | 'tin', high, gone, seed, paint })      wires(w, [[x, z], ...], { high, arms, sag, down: [i] })
//   stand(w, SET, node, { x, y, z, turn, size, paint })            made.js        a thing made in Blender, with pictures of its own, in the frame w is in
//   standing(w, kit, breathe)                                     for a place that raise() does not make: what was put() or stood in its Works, below
//   mark(w, 'oil' | 'drips', x, z, size, turn)   prints(w, [[x, z], ...])        marks.js       what things leave on the ground. put() lays the dark under what it stands there by itself
//   painting(w, which, x, y, z, turn, wide, { round, on })        painter.js        word(w, paint, text, h, x, y, z)        PROPS: every name with its size
//   sees(w, x, z, s)                                              how the land slopes there, for a thing of your own: { y, rx, rz } in a frame turned by s.turn
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import { partOf, listOf } from '../kit/index.js';
import { yawOf, toWorld, toLocal } from '../areas/plan.js';
import { Works, dressSoon, MATT, GLOSS, PAINT, SHINY, PLAIN } from '../areas/stops/parts.js';
import { PROPS as SMALL, rnd, old, word, ribbed } from './shapes.js';
import { CARS } from './cars.js';
import { STOPS } from './stop.js';
import { HAULERS } from './rigs.js';
import { painting, paintings, PICTURES } from './painter.js';
import { under, mark, prints, marksOf } from './marks.js';
import { stand, byNode, filesOf, partIn, paintOf } from './made.js';
export { Works, stand, mark, prints, under, painting, word, ribbed, rnd, old, PICTURES };
export const PROPS = { ...SMALL, ...CARS, ...STOPS, ...HAULERS };

// ---- one, and many ----
export function sees(w, x, z, { wide = 0.6, long = 0.6, turn = 0 } = {}) { const G = w.ground || (() => 0), c = Math.cos(turn), s = Math.sin(turn), at = (a, b) => G(x + a * c + b * s, z - a * s + b * c), [l, r, b, f] = [at(-wide / 2, 0), at(wide / 2, 0), at(0, -long / 2), at(0, long / 2)];
  return { y: (l + r + b + f) / 4, low: Math.min(l, r, b, f, at(0, 0)), rx: -Math.atan2(f - b, long), rz: Math.atan2(r - l, wide) }; }
const known = (name) => { const P = PROPS[name]; if (!P) throw new Error(`props: nothing is called "${name}": ${Object.keys(PROPS).join(', ')}`); return P; };
export function put(w, name, x, z, turn = 0, o = {}) { const P = known(name), [wide, , long] = P.size, G = sees(w, x, z, { wide, long, turn }), lean = P.lean && o.tilt !== false && o.y === undefined, y = (o.y ?? (P.lean ? G.y : G.low)) + (o.up || 0), seed = o.seed ?? x * 7.31 + z * 3.17;
  w.at(x, y, z, lean ? { ry: turn, rx: G.rx, rz: G.rz } : turn, () => { const was = w.foot; w.foot = w.m.elements[13] - (o.up || 0); P.make(w, { ...o, seed, radius: o.r, r: rnd(seed) }); w.foot = was; }); if (o.y === undefined) { (w.stood ||= []).push({ x, z, r: Math.hypot(o.w || wide, long) / 2 + 0.3 }); if (P.lean && !o.up) under(w, x, z, turn, wide * 0.92, long * 0.92); } return w; }
export function heap(w, name, places, o = {}) { known(name); const P = PROPS[name]; for (const [paint, some] of Map.groupBy(places, (p) => p.paint || o.paint || '')) (w.heaps ||= []).push({ name, paint, own: o, places: some.map((p, i) => { const { x, z, yaw = 0, scale = 1, turn = null, tone } = p, G = sees(w, x, z, { wide: P.size[0], long: P.size[2], turn: yaw }); return { x, z, y: (p.y ?? G.y) + (p.up || 0), scale, tone: tone ?? i, turn: turn || new THREE.Quaternion().setFromEuler(new THREE.Euler(P.lean && p.y === undefined ? G.rx : 0, yaw, P.lean && p.y === undefined ? G.rz : 0, 'YXZ')).toArray() }; }) }); return w; }

// ---- lines over the land ----
const along = (pts, gap) => { const out = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / gap)); for (let k = 0; k < n; k++) out.push([a + (c - a) * k / n, b + (d - b) * k / n]); } out.push(pts[pts.length - 1]); return out; };
export function fence(w, pts, { kind = 'wire', high = 1.25, gone = 0.08, seed = 1, paint = null, gap = kind === 'wire' ? 3.2 : 2.4 } = {}) { const G = w.ground || (() => 0), P = along(pts, gap), r = rnd(seed), wood = paint || 'timber', feet = [];
  const posts = P.map(([x, z]) => { const y = G(x, z), lost = r() < gone, a = r() * 6.28, lean = r() < 0.2 ? 0.25 * r() : 0.05 * r(), top = lost ? null : [x + Math.cos(a) * lean * high, y + high, z + Math.sin(a) * lean * high]; if (top) { feet.push({ x, z, r: 0.5 }); w.tube(kind === 'tin' ? 'rusted' : 'timber', [[x, y - 0.3, z], top], kind === 'rail' ? 0.065 : 0.045, 5); } return { x, y, z, top }; }), at = (p, h) => (p.top ? [p.x + (p.top[0] - p.x) * h / high, p.y + h, p.z + (p.top[2] - p.z) * h / high] : [p.x, p.y + 0.06, p.z]);
  for (let i = 0; i + 1 < posts.length; i++) { const a = posts[i], b = posts[i + 1]; if (!a.top && !b.top) continue; const L = Math.hypot(b.x - a.x, b.z - a.z), turn = -Math.atan2(b.z - a.z, b.x - a.x);
    if (kind === 'wire') w.fine(() => { for (const h of [0.3, 0.62, 0.94, 1.2]) { if (h > high || r() < gone) continue; const p = at(a, h), q = at(b, h), m = p.map((v, k) => (v + q[k]) / 2 - (k === 1 ? 0.03 + 0.05 * r() : 0)); w.tube('grey', [p, m, q], 0.007, 3); } });
    else if (kind === 'rail') for (const h of [0.5, high - 0.12]) { if (r() < gone) continue; w.tube(wood, [at(a, h), at(b, r() < gone * 0.6 ? 0.08 : h)], 0.045, 5); }
    else (kind === 'boards' ? w.fine.bind(w) : (f) => f())(() => { if (a.top && b.top) for (const h of [0.3, high - 0.2]) w.tube('timber', [at(a, h), at(b, h)], 0.035, 4); const one = kind === 'tin' ? 0.84 : 0.2, n = Math.max(1, Math.round(L / one)); for (let k = 0; k < n; k++) { if (r() < gone) continue; const t = (k + 0.5) / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = G(x, z), h = high * (0.9 + 0.16 * r()); w.at(x, y - 0.04, z, { ry: turn, rz: (r() - 0.5) * 0.06 }, () => { if (kind === 'tin') ribbed(w, r() < 0.4 ? 'rusted' : paint || 'zinc', L / n + 0.07, h, 0, 0, 0.05 + 0.012 * (k % 2), { seed: k + seed, corner: r() < 0.15 ? 0.2 : 0 }); else w.box(paint ? old(paint) : 'timber', L / n * 0.88, h, 0.022, 0, 0, 0.045); }); } });
    if (kind === 'boards') w.afar(() => w.at((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, turn, () => w.box(paint || 'timber', L * (1 - gone), high * 0.95, 0.03, 0, 0, 0.045))); }
  (w.stood ||= []).push(...feet); return w; }
export function wires(w, pts, { high = 7.5, arms = 1, sag = 0.7, down = [], seed = 1 } = {}) { const G = w.ground || (() => 0), r = rnd(seed), hang = arms ? [-0.75, 0, 0.75] : [0], tops = pts.map(([x, z], i) => { const y = G(x, z), p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], turn = Math.atan2(q[0] - p[0], q[1] - p[1]), fell = down.includes(i), out = []; (w.stood ||= []).push({ x, z, r: 0.6 });
    w.at(x, y, z, { ry: turn, rz: fell ? 1.12 : (r() - 0.5) * 0.09, rx: (r() - 0.5) * 0.05 }, () => { w.cyl('timber', 0.13, 0.09, high + 0.8, 0, -0.8, 0, { seg: 8 }); for (let k = 0; k < arms; k++) { w.box('timber', 1.9, 0.11, 0.09, 0, high - 0.45 - k * 0.7, 0.1); w.fine(() => { for (const s of [-1, 1]) w.tube('rusted', [[s * 0.55, high - 0.4 - k * 0.7, 0.1], [0, high - 0.95 - k * 0.7, 0.08]], 0.015, 4); }); } for (const h of hang) { const Y = arms ? high - 0.34 : high; w.fine(() => { w.cyl('tealgloss', 0.045, 0.06, 0.12, h, Y, 0.1, { seg: 8 }); }); out.push(new THREE.Vector3(h, Y + 0.1, 0.1).applyMatrix4(w.m)); } }); return out; }), back = w.m.clone().invert();
  for (let i = 0; i + 1 < tops.length; i++) for (let k = 0; k < hang.length; k++) { const a = tops[i][k].clone().applyMatrix4(back), b = tops[i + 1][k].clone().applyMatrix4(back), line = Array.from({ length: 9 }, (_, j) => { const t = j / 8, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; return [x, Math.max(G(x, z) + 0.03, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t)), z]; }); w.fine(() => w.tube('black', line, 0.012, 3)); } return w; }

// ---- what the shapes wear, beside the stops' paints ----
const AGED = { as: 'painted', rust: 0.3, wear: 0.4, wearCol: [0.24, 0.10, 0.05], streak: 0.35, dust: 0.45, low: [0.35, 0.5], relief: 0.6, rough: 0.12 };
const MINE = { zinc: { ...AGED, rust: 0.26, metal: 0.45, wear: 0.3, rough: 0, colour: [0.40, 0.40, 0.385] }, rusted: { ...AGED, rust: 0.8, streak: 0.2, colour: [0.20, 0.085, 0.045] },
  cast: { as: 'concrete', tint: [1.0, 0.97, 0.92], stain: 'water', streak: 0.8, low: [1.5, 0.5], dust: 0.3, wear: 0.1, base: -1 } };   // old concrete out of doors; where water has run, a shape says itself (the blue of its colour: areas/ears/shapes.js)
const FAR = { zinc: 'grey', rusted: 'tin' }, SAME = new Set(['cast']);   // from afar each is the nearest plain paint, so the far version stays one material
const aged = (s) => MINE[s] || (s.startsWith('old ') && PAINT[s.slice(4)] ? { ...AGED, colour: PAINT[s.slice(4)].map((v, i) => v * 0.78 + [0.09, 0.07, 0.05][i]) } : null);
const wearOf = (s) => aged(s) || (PAINT[s] ? { ...MATT, colour: PAINT[s] } : SHINY[s] ? { ...GLOSS, colour: SHINY[s] } : PLAIN[s] || (() => { throw new Error(`props: nothing is called "${s}"`); })());
function sortOut(w) { const take = []; for (const [s, l] of [...w.of]) if (aged(s)) { take.push([s, l]); w.of.delete(s); }
  w.same = [...w.away].filter(([s]) => SAME.has(s)); for (const [s, l] of [...w.away]) if (SAME.has(s)) w.away.delete(s); else if (aged(s)) { const plain = FAR[s] || s.slice(4); w.away.delete(s); w.away.set(plain, [...(w.away.get(plain) || []), ...l]); } return take; }
const asPart = (name, sets) => partOf(name, sets.map(([surface, geometry]) => ({ surface, geometry })));
function join(l) { let n = 0; for (const g of l) n += g.attributes.position.count; const out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const size = l[0].attributes[k].itemSize, a = new Float32Array(n * size); let at = 0; for (const g of l) { a.set(g.attributes[k].array, at); at += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, size)); } return out; }
// what is made in Blender (made.js): its files, once the place has said what it stands; from afar its light shape in plain paint; near, a draw a node
const colourOf = (s) => { if (!s || s === 'timber') return null; const c = aged(s)?.colour || PAINT[s] || SHINY[s]; if (!c) throw new Error(`props: a thing with pictures of its own has no paint called "${s}"`); return c; };
const bring = async (kit, stands) => new Map(await Promise.all(filesOf(stands).map(async (f) => [f, await kit.load(f)])));
const standAfar = (w, files) => { for (const q of w.stands) if (q.only !== 'near') { const { prims } = partIn(files.get(q.set.file), `${q.node}_far`), was = [w.m, w.sky]; w.m = q.m; w.sky = q.sky; w.afar(() => { for (const { geometry, surface } of prims) w.put(surface === 'sheet' ? q.far : surface, () => geometry.clone()); }); [w.m, w.sky] = was; } };
const standNear = (kit, S, files, { set, node, copies }, name) => { const shapes = files.get(set.file), k = (set.k && set.k[node]) || 2, own = partIn(shapes, node), panes = own.prims.filter((p) => p.surface !== 'sheet'), stood = kit.baked(own, copies.map(({ m, paint, foot }) => ({ m, foot, paint: paintOf(colourOf(paint), k, m) })), { sheet: set.sheet, ...(set.at ? { at: set.at } : {}), ...(set.many ? { many: set.many } : {}), ...(set.tile ? { tile: set.tile } : {}), far: partIn(shapes, `${node}_far`), shadow: S, ...(set.cast === false ? { cast: false } : {}), name: `${name}-${node}` });
  if (panes.length) stood.add(kit.list(listOf({ [node]: { places: copies.map((q) => q.m) } }), { [node]: { part: partOf(`${node}-panes`, panes), wear: Object.fromEntries(panes.map((p) => [p.surface, wearOf(p.surface)])) } }, { shadow: S, cast: false, name: `${name}-${node}-panes` })); return stood; };
// THE WAY IN FOR A PLACE THAT MAKES ITSELF (the stops, the race circuit) and not by raise(). Its Works gets `w.stands = []` before anything is put down in it, `w.ground` where its floor is not at 0. Then:
//   const stood = await standing(w, kit, breathe)            before its far version is dressed: the files, and the light shapes put among its far ones
//   for (const g of stood.near(S, name)) near.add(g)         in its full version, once its shadow S is made: a group a node, so that one can breathe between two. stood.tris: what they come to
export async function standing(w, kit, breathe = async () => {}) { const files = await bring(kit, w.stands); for (const q of w.stands) if (aged(q.far)) q.far = FAR[q.far] || q.far.replace(/^old /, ''); standAfar(w, files); await breathe(); const kinds = byNode(w.stands);
  return { tris: kinds.reduce((s, q) => s + trisOf(files, q), 0), * near(S, name = 'stood') { for (const q of kinds) yield standNear(kit, S, files, q, name); } }; }
const trisOf = (files, { set, node, copies }) => copies.length * partIn(files.get(set.file), node).tris;
const listed = (kit, S, name, sets, places) => kit.list(listOf({ [name]: { places } }), { [name]: { part: asPart(name, sets), wear: Object.fromEntries(sets.map(([s]) => [s, wearOf(s)])) } }, { shadow: S, name });

// FOR A PLACE THAT HAS SHAPES OF ITS OWN and wants only some of these among them, with what they leave on the ground (the airfield, the plant, the solar tower):
//   const things = await strewn(ctx, place, kit, make, { name, floor, order })       make(w, ground): put(), stand(), under(), mark(), prints(). Blender's things alone: what is made in code has a place's own dressing to go through
//       floor(x, z)   the height of the place's own paving, its metres, where that is not the land's       order   the marks' turn in the drawing: after a floor that is painted over the land
//   for await (const g of things.near(S)) near.add(g)              in its full version, in the place's own frame      things.dispose(), things.stood: [{ x, z, r }] for its footprints, things.tris
// Nothing of it is drawn past the place's swap: what is to be seen from there the place stands itself
export async function strewn(ctx, place, kit, make, { name = place.name || 'place', floor = null, order = 2.5 } = {}) {
  const w = new Works({ plain: true, later: true }), own = []; w.stands = []; w.over = 0.02; w.ground = floor || ((x, z) => { const q = toWorld(place, x, z); return ctx.land.floorAt(q[0], q[1]) - place.y; }); await make(w, w.ground);
  if (w.heaps) throw new Error(`${name}: heap() is for a place that raise() makes`); const files = await bring(kit, w.stands), kinds = byNode(w.stands); await w.settle(ctx.breathe); if (w.of.size) throw new Error(`${name}: ${[...w.of.keys()].join(', ')} made in code: strewn() stands only what is made in Blender`);
  return { stood: w.stood || [], tris: kinds.reduce((s, q) => s + trisOf(files, q), 0), dispose() { own.forEach((o) => o.dispose()); },
    async * near(S) { for (const q of kinds) { yield standNear(kit, S, files, { ...q, set: { ...q.set, many: Math.max(q.set.many || 0, 60) } }, name); await ctx.breathe(); } const left = await marksOf(w, kit); if (left) { own.push(...left.own); left.mesh.renderOrder = order; yield left.mesh; } } }; }

// ---- a stretch of road as an area ----
export async function raise(ctx, place, kit, make, { name = place.name || 'stretch', radius = 80, size = 2048, step = 2.5, shade = false } = {}) {
  const group = new THREE.Group(); if (!kit) return { group, footprints: [], tick: null, dispose() {} };
  const w = new Works({ plain: true, later: true }), high = (x, z) => { const q = toWorld(place, x, z); return ctx.land.floorAt(q[0], q[1]) - place.y; }, own = []; w.ground = high; w.stands = [];
  // its shapes are worked out once and kept (kept/tape.js). The maker is a function handed in, so the key goes over every place there is; two places may go by one name, so the spot is in the tape's
  const tape = ctx.tapes ? await ctx.tapes.open(`place-${name}-${Math.round(place.x)}-${Math.round(place.z)}`, [new URL('../areas/index.js', import.meta.url).href]) : null; w.tape = tape;
  const made = (await make(w, high, place, () => w.settle(ctx.breathe))) || {}; await w.settle(ctx.breathe); w.tape = null; if (tape) tape.end(ctx.breathe); const { lamps = [], paved = [], feet = [], live = null, heaped: sand = null } = made; await ctx.breathe();
  // (the shapes from a file are no part of the tape: it knows a place by its sources and not by its files)
  const heaped = (w.heaps || []).map((h) => { const t = new Works(), P = known(h.name); t.stands = []; P.make(t, { ...h.own, ...(h.paint ? { paint: h.paint } : {}), seed: 1, r: rnd(1) }); return { ...h, t }; }), files = await bring(kit, [...w.stands, ...heaped.flatMap((h) => h.t.stands)]); standAfar(w, files); await w.settle(ctx.breathe);
  if (lamps.length > 12) throw new Error(`${name}: ${lamps.length} lamps (12 at most: let the rest only shine)`);
  const world = ([x, y, z]) => { const q = toWorld(place, x, z); return [q[0], place.y + y, q[1]]; }, S = kit.shadow({ center: world([0, 3, 0]), radius, size, lamps: lamps.map(({ at, ...l }) => ({ at: world(at), ...l })) });
  const mine = sortOut(w), count = (m) => [...m.values()].flat().reduce((s, g) => s + g.attributes.position.count / 3, 0), stats = { tris: Math.round(count(w.of) + mine.reduce((s, [, l]) => s + l.reduce((t, g) => t + g.attributes.position.count / 3, 0), 0)), farTris: Math.round(count(w.away) + w.same.reduce((s, [, l]) => s + l.reduce((t, g) => t + g.attributes.position.count / 3, 0), 0)) };
  const pics = await paintings(w, kit, S); own.push(...pics.own); if (w.pictures) group.add(pics.group); await ctx.breathe();   // the painter's walls are the same from near and from afar
  if (shade) S.hold = true;   // till the place stands: any other's kit.ready() would draw this shadow where the pieces are now (kit/index.js)
  const away = await dressSoon(ctx.breathe, w, kit, S, { far: true, name }); own.push(...away.own); await ctx.breathe();
  // what is so large that one would see its paint change wears the same from afar, one draw more (SAME)
  if (w.same.length) { const sets = w.same.map(([s, l]) => [s, join(l)]); own.push(...sets.map(([, q]) => q)); away.group.add(listed(kit, S, `${name}-far-old`, sets, [{ x: 0, y: 0, z: 0 }])); w.same = null; await ctx.breathe(); } let move = null;
  // what lies on the land is laid in the world's own metres, whatever way the place is turned
  const inWorld = () => { const back = new THREE.Group(); back.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(place.x, place.y, place.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOf(place)), new THREE.Vector3(1, 1, 1)).invert()); return back; }, onLand = sand ? (x, z) => ctx.land.at(x, z) + sand(...toLocal(place, x, z)) : (x, z) => ctx.land.at(x, z);
  // shade: so tall a place that its shadow is seen on the sand from beyond its swap has it there too, more coarsely
  if (shade) { const back = inWorld(); back.add(S.ground(onLand, kit.light, { step: step * 1.6, lift: 0.12, afar: true })); away.group.add(back); await ctx.breathe(); }
  // the loader draws the shadows once the place is set down, before it hangs the far version on it: so that one knows its place already
  if (shade) { away.group.parent = group; S.hold = false; }
  const near = async () => { S.hold = true; const g = new THREE.Group(), n = await dressSoon(ctx.breathe, w, kit, S, { name });   // on hold till it stands: another place's kit.ready() may come while this one is made
    own.push(...n.own); g.add(n.group); await ctx.breathe();
    if (mine.length) { const sets = []; for (const [s, l] of mine) { sets.push([s, join(l)]); await ctx.breathe(); } own.push(...sets.map(([, q]) => q)); g.add(listed(kit, S, `${name}-old`, sets, [{ x: 0, y: 0, z: 0 }])); await ctx.breathe(); }
    for (const q of byNode(w.stands)) { g.add(standNear(kit, S, files, q, name)); stats.tris += trisOf(files, q); await ctx.breathe(); }
    for (const h of heaped) { const { t } = h; for (const q of byNode(t.stands, h.places.map((p) => new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion(...p.turn), new THREE.Vector3(p.scale, p.scale, p.scale))))) { g.add(standNear(kit, S, files, q, name)); stats.tris += trisOf(files, q); await ctx.breathe(); }
      if (!t.of.size) continue; const sets = [...t.of].map(([s, l]) => [s, join(l)]); own.push(...sets.map(([, q]) => q)); g.add(listed(kit, S, `${name}-${h.name}-${h.paint || 'own'}`, sets, h.places)); stats.tris += h.places.length * sets.reduce((s, [, q]) => s + q.attributes.position.count / 3, 0); await ctx.breathe(); }
    const left = await marksOf(w, kit); if (left) { own.push(...left.own); g.add(left.mesh); await ctx.breathe(); }
    if (live) { const l = await live(kit, S); g.add(l.group); own.push(...(l.own || [])); move = l.tick; }
    const back = inWorld(); g.add(back);
    const sheet = { step, skip: paved.map((r) => { const q = toWorld(place, r.x, r.z); return { x: q[0], z: q[1], w: r.w, d: r.d, yaw: Math.PI / 2 - place.heading * Math.PI / 180 - (r.turn || 0) }; }) };
    back.add(S.ground(onLand, kit.light, sheet)); await ctx.breathe(); if (lamps.length) back.add(S.pools(onLand, kit.light, sheet)); g.visible = false; group.add(g); for (const o of S.later || []) S.add(o); S.later = null; S.hold = false; await kit.ready(); return g; };
  return { group, far: away.group, near, footprints: [...feet, ...(w.stood || [])], tick: live ? (dt) => { if (move) move(dt); } : null, dispose() { own.forEach((o) => o.dispose()); }, stats };
}
