// app/home/world/show/index.js: A CAR THAT RUNS IS A SHOW: its lamps come up with the engine, it bangs flame out of its pipes, and at the limit its turbine lights in the car's own
// colour. Nothing here works out when: the engine says so (sound/cars.js heard: state, foot, burn, bang), at the moment the ear has it, so flame and bang are one.
//
//   createShow({ slots, chosen, heard, body, partsOf, coordsOf, mirror, compile, day, ready }) -> { tick(dt), info(), dispose() }
//     body(sl)      the group that leans with that car's body, in the car's own metres (rock.js), or null: it then stands as the car does
//     partsOf(sl)   -> Promise of { groups: [{ name, positions, indices, parts }], box: { lo, hi } }: the car's shapes by material; coordsOf(id) -> Promise of its car_coordinates.lua's bytes
//     mirror        og.js's: join(group) has what is in it drawn in the disc's mirror; cast: the light thrown on the discs (cast.js)
//     compile(o)    o's shaders made for the scene pass, off the frame; ready(): the world has come to rest, so now is the time; day(): 0 by night, 1 by day
//
// ONE CAR HAS ANY OF IT, the first that runs with the chosen one before all others. The things drawn are made once and handed from car to car, so a car's first start builds no shader.
// Each stands there twice: one for the frame, and one for the disc's mirror, which takes colour alone. With nothing alight neither is drawn.
import * as THREE from '../../../vendor/three/build/three.webgpu.js';
import * as TSL from '../../../vendor/three/build/three.tsl.js';
import { lampsOf, exhaustsOf, clearOf } from './parts.js';
import { MANY, makeFilament, lampUniforms, facesMaterial, glareMaterial } from './lamps.js';
import { PIPES, EACH, makeBang, fireUniforms, fireMaterial } from './fire.js';
import { IDLE, JET_COUNT, readCoords, jetsOf, outletsOf, lookOf, vivid, jetUniforms, jetMaterial } from '../themes/turbine.js';
import { MIRROR } from '../themes/og.js';

const BIG = 1.3;           // the turbine against the size it has in the Reflection Point: here it is looked at across a hall
const JET = { gain: 0.2, cells: 1 };   // under a roof by day a full plume burns out to plain white: less light, and its cells to be seen
const LIFT = 0.45;         // s: the tail lamps stay brighter this long after the foot comes up
const PIPE = 0.045;        // m: a pipe's half-width where only its place is known
const THROW = { fire: [9, 3.4, 0.9], tail: [0.3, 0.008, 0.003], head: [2.6, 2.1, 1.4], jet: 2.4 };   // the light each throws on the disc

export function createShow({ slots, chosen, heard, body = () => null, partsOf, coordsOf, mirror = null, compile = null, day = () => 0, ready = () => true }) {
  const uT = TSL.uniform(0), pres = TSL.uniform(0), jetU = jetUniforms({ THREE, TSL }), lampU = lampUniforms({ THREE, TSL }), fireU = fireUniforms({ THREE, TSL }), root = new THREE.Group(), own = new THREE.Group(), all = [];
  jetU.gain.value = JET.gain; jetU.cells.value = JET.cells; root.name = 'car-show'; own.name = 'car-show-stand';
  const Z = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3(), V = new THREE.Vector3(), none = new THREE.BufferGeometry(); none.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); none.setAttribute('aTail', new THREE.BufferAttribute(new Float32Array(3), 1));
  const side = (inFrame) => { const g = new THREE.Group(), add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; if (!inFrame) o.layers.set(MIRROR.LAYER); g.add(o); return o; }, keep = (m) => { all.push(m); return m; };
    const faces = add(new THREE.Mesh(none, keep(facesMaterial({ THREE, TSL, u: lampU, attachments: inFrame }))), 10), jetMat = keep(jetMaterial({ THREE, TSL, uT, u: jetU, pres, attachments: inFrame ? 'plain' : null }));
    const jets = Array.from({ length: PIPES }, () => { const s = add(new THREE.Sprite(jetMat), 12); s.count = JET_COUNT; return s; });
    const fire = add(new THREE.Sprite(keep(fireMaterial({ THREE, TSL, u: fireU, attachments: inFrame }))), 13), glare = add(new THREE.Sprite(keep(glareMaterial({ THREE, TSL, u: lampU, attachments: inFrame }))), 14); fire.count = EACH * PIPES; glare.count = MANY;
    root.add(g); return { g, faces, jets, fire, glare }; };
  const sides = mirror && mirror.join ? [side(true), side(false)] : [side(true)], cast = mirror ? mirror.cast : null;
  const head = makeFilament(), tail = makeFilament(), bang = makeBang(); let at = -1, car = null, seen = null, lifted = 0, footWas = 0, warm = 0, gone = false;
  root.visible = false;

  // ---- a car's own: where its lamps, pipes and jets are, worked out the first time it is wanted ----
  const known = new Map();
  const knowing = (sl) => { const id = sl.placedId; if (known.has(id)) return known.get(id); const rec = { id, is: null }; known.set(id, rec);
    Promise.all([partsOf(sl), Promise.resolve().then(() => coordsOf(id)).then((b) => readCoords(new TextDecoder().decode(new Uint8Array(b)))).catch((e) => { console.warn(`the show: a car says nothing of its turbine: ${(e && e.message) || e}`); return null; })]).then(([{ groups, box }, coords]) => {
      const mouths = (name) => { for (const g of groups) { const p = (g.parts || []).find((x) => x.name === name); if (p) return outletsOf(g.positions, g.indices, p.i0, p.ni); } return []; };
      const shape = { groups, box, fwd: sl.size ? sl.size.fwd : 1 }, jets = jetsOf(coords, box, mouths), look = lookOf(coords ? coords.flame : null); look.size *= jets.size * BIG;
      const nozzles = jets.nozzles.slice(0, PIPES), named = exhaustsOf(shape), pipes = (named.length ? named.map((e) => ({ ...e, d: [0, 0, -shape.fwd] })) : nozzles.map((n) => ({ p: n.p, r: n.r ? Math.min(n.r, 0.1) : PIPE, d: n.d }))).slice(0, PIPES);
      const lamps = clearOf(lampsOf(shape), nozzles.map((n) => n.p)), list = [], tris = [], ends = [];
      for (const [end, isTail] of [['head', false], ['tail', true]]) { const E = lamps[end]; if (!E) continue; const few = Math.sqrt(2 / Math.max(2, E.lamps.length));
        for (const l of E.lamps) list.push({ ...l, share: l.share * few, tail: isTail, out: isTail ? -shape.fwd : shape.fwd }); tris.push(E.tris); for (let k = 0; k < E.tris.length / 3; k++) ends.push(isTail ? 1 : 0); }
      const pos = new Float32Array(ends.length * 3); let o = 0; for (const t of tris) { pos.set(t, o); o += t.length; }
      const geo = ends.length ? new THREE.BufferGeometry() : null; if (geo) { geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aTail', new THREE.BufferAttribute(new Float32Array(ends), 1)); }
      const mid = (ps) => (ps.length ? [0, 1, 2].map((a) => ps.reduce((s, p) => s + p[a], 0) / ps.length) : null);
      rec.is = { geo, list, nozzles, pipes, look, fwd: shape.fwd, tint: vivid(look.c1), mid: { head: lamps.head && mid(lamps.head.lamps.map((l) => l.p)), tail: lamps.tail && mid(lamps.tail.lamps.map((l) => l.p)), pipes: mid(pipes.map((p) => p.p)), jets: mid(nozzles.map((n) => n.p)) } };
      if (gone && geo) geo.dispose();
    }).catch((e) => console.error(`the show: a car's lamps and pipes could not be read: ${(e && e.message) || e}`));
    return rec; };

  // ---- the things drawn, put on a car ----
  const wear = (is) => { car = is; const lamps = lampU.set(is.list), pipes = fireU.set(is.pipes); jetU.wear(is.look);
    for (const s of sides) { s.faces.geometry = is.geo || none; s.faces.visible = !!is.geo; s.glare.count = Math.max(1, lamps); s.glare.visible = lamps > 0; s.fire.count = Math.max(1, pipes * EACH);
      s.jets.forEach((j, i) => { const n = is.nozzles[i]; j.visible = !!n; if (n) { j.position.set(...n.p); j.quaternion.setFromUnitVectors(Z, D.set(...n.d)); } }); } };
  const hang = (sl) => { let g = body(sl); if (!g) { g = own; if (own.parent !== sl.turn) sl.turn.add(own); own.position.copy(sl.placed.position); } if (root.parent !== g) g.add(root); };
  const throwOn = (l, p, rgb, k) => { if (!p || !(k > 0)) { l.rgb.value.setRGB(0, 0, 0); return; } l.at.value.copy(V.set(...p).applyMatrix4(root.matrixWorld)); l.rgb.value.setRGB(rgb[0] * k, rgb[1] * k, rgb[2] * k); };
  const dark = () => { root.visible = false; pres.value = lampU.head.value = lampU.tail.value = 0; if (cast) cast.on.value = 0; };

  // every shader made before the first start, for the frame and for the mirror. What is drawn hangs on no car meanwhile: a frame that met it would build them all itself, a second's stop
  const makeReady = async () => { warm = 1; try { if (compile) await compile(sides[0].g); if (sides[1]) await mirror.join(sides[1].g); } catch (e) { console.error(`the show was not made ready: ${(e && e.message) || e}`); } finally { warm = 2; } };

  const pick = () => { const on = (i) => { const h = heard(i); return !!h && h.state !== 'still'; }, c = chosen(); if (on(c)) return c; if (at >= 0 && on(at)) return at; for (let i = 0; i < slots.length; i++) if (i !== c && on(i)) return i; return -1; };
  function tick(dt) {
    const c = slots[chosen()]; if (!warm && ready() && c && c.placed) makeReady();
    if (c && c.placed && warm && ready()) knowing(c);   // the chosen car's, before he starts it
    const i = pick(); if (i >= 0 && i !== at) { at = i; seen = null; footWas = lifted = 0; head.step(9, 0); tail.step(9, 0); bang.step(9); car = null; }
    const sl = slots[at], h = sl ? heard(at) : null; if (!sl || !sl.placed) { dark(); at = -1; return; }
    const rec = knowing(sl); if (!rec.is) return; if (car !== rec.is) wear(rec.is);
    const runs = !!h && h.state === 'running', foot = runs ? h.foot || 0 : 0, burn = h ? h.burn || 0 : 0;
    if (footWas - foot > 0.02 && footWas > 0.3) lifted = LIFT; else lifted = Math.max(0, lifted - dt); footWas = foot;
    if (h && h.bang) { if (seen === null) seen = h.bang.n; else if (h.bang.n !== seen) { seen = h.bang.n; if (car.pipes.length) bang.hit(h.bang.loud, car.pipes.length); } }
    lampU.head.value = head.step(dt, runs ? 1 : 0); lampU.tail.value = tail.step(dt, runs ? 1 : 0); lampU.more.value += ((lifted > 0 ? 1 : 0) - lampU.more.value) * (1 - Math.exp(-dt / 0.07)); lampU.day.value = day();
    const burning = bang.step(dt); fireU.take(bang); uT.value += dt; jetU.level.value = IDLE + (1 - IDLE) * burn; pres.value = Math.min(1, burn / 0.12);
    const lit = head.level > 0 || tail.level > 0 || burning || burn > 0; if (!lit) { dark(); if (i < 0) at = -1; return; }
    hang(sl); root.visible = sl.placed.visible; for (const s of sides) { s.fire.visible = burning; for (let k = 0; k < s.jets.length; k++) s.jets[k].visible = burn > 0 && k < car.nozzles.length; }
    if (!cast) return; root.updateWorldMatrix(true, false); cast.on.value = 1; const m = car.mid, back = (p, d) => p && [p[0], p[1], p[2] - car.fwd * d], shake = 0.88 + 0.12 * Math.sin(uT.value * 50) * Math.sin(uT.value * 17.3);
    throwOn(cast.fire, back(m.pipes, 0.35), THROW.fire, bang.glow); throwOn(cast.jet, back(m.jets, 0.4), car.tint, THROW.jet * burn * burn * shake); throwOn(cast.tail, back(m.tail, 0.12), THROW.tail, tail.level ** 2 * (1 + 1.5 * lampU.more.value));
    throwOn(cast.head, m.head, THROW.head, head.level ** 2); cast.head.dir.value.set(0, -0.12, car.fwd).transformDirection(root.matrixWorld);
  }
  return { tick, jet: jetU,   // (jet: its numbers, for the measuring surface)
    info: () => ({ at, warm, shown: root.visible, head: head.level, tail: tail.level, bang: { age: bang.age, loud: bang.loud, seen }, burn: jetU.level.value, cars: [...known.values()].map((r) => ({ id: r.id, lamps: r.is && [r.is.list.filter((l) => !l.tail).length, r.is.list.filter((l) => l.tail).length], pipes: r.is && r.is.pipes.length, jets: r.is && r.is.nozzles.length })) }),
    dispose() { gone = true; if (cast) cast.on.value = 0; root.removeFromParent(); own.removeFromParent(); for (const m of all) m.dispose(); for (const r of known.values()) if (r.is && r.is.geo) r.is.geo.dispose(); none.dispose(); known.clear(); } };
}
