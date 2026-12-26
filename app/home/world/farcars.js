// app/home/world/farcars.js: THE CARS FROM FAR OFF. A car in the hub is some fifteen meshes, and all of them were drawn from hundreds of metres away, where it is a few
// points long. Here each car has a light copy, one mesh of one draw, and wears it while it is shorter on the screen than FAR.PX, or for longer where its copy is fine enough: while one of the
// copy's blocks (farcars_cut.js) is smaller than FAR.BLOCK points. From the road outside the hub thirteen cars behind its planting, 70 to 90 points long, were 220 draws.
//
// IN THE TURNTABLES' MIRROR it wears it sooner. The mirror draws every car a second time, at half the frame's points and blurred over again, so a car there may be
// longer by as much before a copy could be told from it (FAR.MIRROR); and a turntable seen so flat that its top is a line a few points tall (FAR.TOP) shows no car's
// shape at all. In the picture itself the car stays whole meanwhile.
//
// A CAR BEHIND THE BUILDING is not in the picture at all (hub/hidden.js). It stays in the mirror, which draws no building and so shows it in a near turntable's top as before.
//
// A copy is made from the car as it stands in its slot, after the hub is whole and one car at a time: its pictures are drawn small on the card and read back (the page's
// own bytes of them are let go once the card has them, letgo.js), and a worker gathers the shape (farcars_cut.js). Nothing of a car is written anywhere. Until its copy
// is ready, or if it cannot be made, a car is drawn whole, as before. Every copy is the same material and the same kind of shape, so their shaders are asked for once, as soon
// as copies are made at all: a compile for each car waited its turn behind the places outside, one after another, and the last copy came most of a minute after the picture. A car that changes its version or its skin is drawn whole again at once, and copied anew.
//
//   const far = createFarCars({ renderer, slots, camera, meshReach, lit, compile, mirror, layer, tall, hidden, note })
//     meshReach, lit    the world's light on a car's mesh, and the slot that has it (world.js). compile(object) -> Promise, for the scene's pass
//     mirror, layer     the turntables' mirror, if there is one ({ make }), and its layer: a copy is in it too
//     tall(eye, x, z, px)   how tall on the screen the top of the turntable at (x, z) stands, seen from eye ([x, y, z]); px: what one unit of slope fills
//     hidden(slot)     true when nothing of that slot's car can be seen from where the camera is now; without it no car is left out
//   far.warm()     the small pictures' own shader, built while the hub loads      far.start()   from here on copies are made
//   far.frame(by)  once a frame, the camera in its place: which cars wear their copies, as seen from `by` (the camera, or an idle shot's still eye)        far.on(yes)   false: every car whole (the measuring surface)
//   far.state()    { on, made, shown, mirrored, failed, hidden: the slots left out of the picture, cars: [{ i, shown, mirrored: worn in the mirror alone, tris, was, cell, ms, bytes }] }
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { attribute, texture, screenUV, vec4, sqrt } from '../../vendor/three/build/three.tsl.js';

export const FAR = { PX: 40, BLOCK: 1.75, MIRROR: 225, TOP: 12, BACK: 1.15, PICTURE: 128, SLICE: 1 };   // PX: a car's length on the screen under which it wears its copy whatever that is made of; BLOCK: points one block of the copy may fill; and BACK times that at which it is whole again, so standing at the distance changes nothing; PICTURE: points a side of a picture read back; SLICE: ms of a frame the copying may take

/** which form a car wears: far on the screen under PX, and once far, until it is over PX x BACK */
export const isFar = (px, was, under = FAR.PX) => px < (was ? under * FAR.BACK : under);
/** the length on the screen under which a car of `len` metres wears a copy made of blocks `cell` metres wide */
export const underOf = (len, cell) => (len > 0 && cell > 0 ? Math.max(FAR.PX, FAR.BLOCK * len / cell) : FAR.PX);
/** whether a car drawn whole in the picture may wear its copy in the mirror. px: its length on the screen; top: how tall its turntable's top stands there */
export const isFlat = (px, top, was) => isFar(px, was, FAR.MIRROR) || isFar(top, was, FAR.TOP);

export function createFarCars({ renderer, slots, camera, meshReach, lit, compile, mirror = null, layer = 0, tall = () => Infinity, hidden = () => false, note = () => {} }) {
  if (!renderer.backend || !renderer.backend.isWebGPUBackend) return null;   // read back row by row as WebGPU stores it
  const copies = new Map(), failed = new Map(), left = new Map(), buffer = new THREE.Vector2(); let started = false, on = true, busy = false, gone = false, worker = null, asks = 0; const waits = new Map();
  const same = (c, sl) => c.placed === sl.placed && c.skin === sl.skin;

  // one material for every copy: what a point wears is in the shape. (No outputs of its own: the mirror's target has not got the scene pass's)
  const surface = attribute('aSurface', 'vec4'), mat = new THREE.MeshPhysicalNodeMaterial({ clearcoat: 1 });
  mat.colorNode = attribute('aColor', 'vec3'); mat.roughnessNode = surface.x; mat.metalnessNode = surface.y; mat.clearcoatNode = surface.z; mat.clearcoatRoughnessNode = surface.w;

  // ---- a picture, small, from the card ----
  const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
  const node = texture(blank, screenUV), quadMat = new THREE.NodeMaterial(); quadMat.fragmentNode = vec4(sqrt(node.rgb), node.a); quadMat.depthTest = quadMat.depthWrite = false;
  const quad = new THREE.QuadMesh(quadMat), target = new THREE.RenderTarget(FAR.PICTURE, FAR.PICTURE, { depthBuffer: false, type: THREE.UnsignedByteType });
  const small = (map) => {
    const rt = renderer.getRenderTarget(), m = renderer.getMRT(); node.value = map; renderer.setRenderTarget(target); renderer.setMRT(null);
    try { quad.render(renderer); } finally { renderer.setRenderTarget(rt); renderer.setMRT(m); node.value = blank; }
    return renderer.readRenderTargetPixelsAsync(target, 0, 0, FAR.PICTURE, FAR.PICTURE).then((d) => ({ side: FAR.PICTURE, data: new Uint8Array(d) }));
  };

  const cut = (car, how) => new Promise((res, rej) => {
    if (!worker) { worker = new Worker(new URL('./farcars_worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => { const w = waits.get(e.data.id); if (!w) return; waits.delete(e.data.id); if (e.data.ok) w.res(e.data.shape); else w.rej(new Error(e.data.message)); };
      worker.onerror = (e) => { const err = new Error(`the gatherer did not run: ${(e && e.message) || 'no message'}`); for (const w of waits.values()) w.rej(err); waits.clear(); }; }
    const id = ++asks; waits.set(id, { res, rej }); worker.postMessage({ id, car, how }, [...car.groups.flatMap((g) => [g.positions.buffer, g.normals.buffer, g.uvs.buffer, g.indices.buffer]), ...car.pictures.map((p) => p.data.buffer)]);
  });
  const frame1 = () => new Promise((r) => setTimeout(() => requestAnimationFrame(() => setTimeout(r, 0)), 0));   // after the next frame is drawn

  // left out of the picture or back in it: the meshes' own place in layer 0. left: slot -> the car whose meshes were taken out, so one worn since is told too
  const inPicture = (c) => { c.mesh.layers.mask = (c.flat || c.hid ? 0 : 1) | (c.inMirror ? 1 << layer : 0); };
  const hide = (sl) => { const yes = on && !!sl.placed && hidden(sl); if (yes === left.has(sl) && (!yes || left.get(sl) === sl.placed)) return yes;
    if (yes) left.set(sl, sl.placed); else left.delete(sl); if (sl.placed) for (const m of sl.placed.children) if (yes) m.layers.disable(0); else m.layers.enable(0); return yes; };

  // both forms' shaders, for the scene's pass and for the mirror, on a shape of no size laid out as cut's are; kept, so they stay on the card while no copy is about. One that failed is asked for again by the next car
  const bare = new THREE.BufferGeometry(); for (const [name, n] of [['position', 3], ['normal', 3], ['aColor', 3], ['aSurface', 4]]) bare.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * n), n)); bare.setIndex(new THREE.BufferAttribute(new Uint32Array([0, 1, 2]), 1));
  let shaders = null; const shadersIn = () => shaders || (shaders = (async () => {
    const mesh = new THREE.Mesh(bare, mat); meshReach(mesh, false); const forms = [mat, mesh.material], g = new THREE.Group();
    for (const f of forms) { const q = new THREE.Mesh(bare, f); q.frustumCulled = false; g.add(q); } g.updateMatrixWorld(true);
    await compile(g); return mirror && mirror.make ? mirror.make(forms.map((f) => [bare, f])) : false; })().catch((e) => { shaders = null; throw e; }));

  const drop = (sl) => { const c = copies.get(sl); if (!c) return; copies.delete(sl); c.mesh.removeFromParent(); c.mesh.geometry.dispose(); c.placed.visible = true; sl.far = null; };
  const make = async (sl) => {
    const t0 = performance.now(), placed = sl.placed, skin = sl.skin, ask = { placed, skin }, still = () => !gone && same(ask, sl);
    const groups = [], maps = [], reads = []; let t = performance.now();
    for (const mesh of placed.children) {
      if (performance.now() - t > FAR.SLICE) { await frame1(); if (!still()) return; t = performance.now(); }
      const m = mesh.material, g = mesh.geometry, a = g.attributes; if (!mesh.isMesh || !g.index || !a.uv) continue;
      let picture = -1; if (m.map) { picture = maps.indexOf(m.map); if (picture < 0) { picture = maps.push(m.map) - 1; reads.push(small(m.map)); } }
      groups.push({ positions: a.position.array.slice(), normals: a.normal.array.slice(), uvs: a.uv.array.slice(), indices: g.index.array.slice(), picture, color: m.color.toArray(), roughness: m.roughness, metalness: m.metalness, clearcoat: m.clearcoat || 0, blend: !!m.transparent, cut: m.alphaTest || 0 });
    }
    const pictures = await Promise.all(reads); if (!still()) return;
    const s = await cut({ groups, pictures }); if (!still()) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(s.position, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(s.color, 3)); geo.setAttribute('aSurface', new THREE.BufferAttribute(s.surface, 4)); geo.setIndex(new THREE.BufferAttribute(s.index, 1)); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'car-far'; mesh.position.copy(placed.position); 
    let mirrored; try { mirrored = await shadersIn(); } catch (e) { geo.dispose(); throw e; }   // before any frame draws it
    if (!still()) { geo.dispose(); return; }
    if (mirrored) mesh.layers.enable(layer);
    meshReach(mesh, sl.i === lit()); mesh.visible = false; sl.turn.add(mesh); sl.far = mesh;
    const bytes = [s.position, s.normal, s.color, s.surface, s.index].reduce((n, x) => n + x.byteLength, 0);
    copies.set(sl, { placed, skin, mesh, inMirror: mirrored, shown: false, flat: false, tris: s.index.length / 3, was: s.was, cell: s.cell, ms: Math.round(performance.now() - t0), bytes }); note(sl.i);
  };
  const next = () => {
    if (!started || busy || gone) return;
    const sl = slots.find((x) => x.placed && x.size && !copies.has(x) && !(failed.has(x) && same(failed.get(x), x))); if (!sl) return;
    busy = true; const { placed, skin } = sl;
    make(sl).catch((e) => { failed.set(sl, { placed, skin }); console.error(`car ${sl.i} has no copy for far off, and is drawn whole: ${e && e.message}`); }).then(frame1).then(() => { busy = false; });
  };

  return {
    warm() { return small(blank); },
    start() { started = true; shadersIn().catch(() => {}); },   // (a fault is told by the car that waits for them)
    frame(by = camera) {
      const px = renderer.getDrawingBufferSize(buffer).y / 2 * Math.abs(by.projectionMatrix.elements[5]);
      const eye = by.position.toArray();
      for (const sl of slots) hide(sl);
      for (const [sl, c] of copies) {
        if (!same(c, sl)) { drop(sl); continue; }
        const at = sl.sg.position, long = sl.size.len * px / Math.max(0.1, by.position.distanceTo(at)), far = on && isFar(long, c.shown, underOf(sl.size.len, c.cell)), hid = left.has(sl), flat = on && !far && c.inMirror && isFlat(long, tall(eye, at.x, at.z, px), c.flat);
        if (far !== c.shown || flat !== c.flat || hid !== c.hid) { c.shown = far; c.flat = flat; c.hid = hid; c.mesh.visible = far || flat; c.placed.visible = !far; inPicture(c); }
        if (flat) for (const m of c.placed.children) m.layers.disable(layer);   // each frame: the mirror puts them in again at its own tick, which is before this one (themes/og.js visit)
      }
      next();
    },
    on(yes) { if (yes !== undefined) on = !!yes; return on; },
    state: () => ({ on, made: copies.size, shown: [...copies.values()].filter((c) => c.shown).length, mirrored: [...copies.values()].filter((c) => c.flat).length, failed: failed.size, hidden: [...left.keys()].map((sl) => sl.i), cars: [...copies].map(([sl, c]) => ({ i: sl.i, shown: c.shown, mirrored: c.flat, tris: c.tris, was: c.was, cell: +c.cell.toFixed(3), ms: c.ms, bytes: c.bytes })) }),
    dispose() { gone = true; for (const sl of [...copies.keys()]) drop(sl); if (worker) worker.terminate(); target.dispose(); blank.dispose(); bare.dispose(); quadMat.dispose(); mat.dispose(); },
  };
}
