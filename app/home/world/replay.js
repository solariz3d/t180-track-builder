// app/home/world/replay.js: WHAT HAS NOT CHANGED IS NOT WORKED OUT AGAIN TO BE DRAWN. node --test app/test/world-replay.test.js
//
// three works every thing through from the start for each frame: finds its record, asks all its shader's numbers, looks at its lists, binds and draws. Some 4 microseconds a thing, and an eye that flies
// sees 300 to 600 of them: the page's own work was longer than the card's. Here each thing the main picture draws is looked at once and then goes one of three ways, in the same place in the same order,
// so that the picture is the same one:
//   PLAYED   its draw stands written down in a bundle of its own (GPURenderBundle) and is played again, neighbours in one call. A bundle reads the thing's numbers from the card as they are, so a thing
//            that moves or changes colour has its numbers sent and is played all the same; only another shape, count, picture or shader is written down anew
//   DRAWN    what tells three before each draw how much of itself to draw (onBeforeRender: leaves and plants by their distance) is asked, and drawn without the rest
//   PLAIN    everything else, as three does it: what bends (bones, morphs), what has a stencil, what works something out for itself before or after its draw, what is not ready
// WHAT IS LOOKED AT IN EVERY FRAME: the thing's place, shape, lists, count and material; the numbers the page sets in shaders, each once however many things read it; the materials' own numbers; the
//   pictures (another one, new content, given back); lights, fog and sky. A number whose source is not known here is asked and sent in every frame. And every SWEEP-th thing goes the plain way in turn,
//   so that a change nobody told of stands for SWEEP frames at the most
//   createReplay({ renderer, scene, camera, pass }) -> { on(yes), state(), dispose() }
// It leans on three's private parts: Renderer._renderObjects, ._objects, ._nodes, ._bindings, ._geometries, ._textures and ._currentRenderContext, WebGPUBackend._draw and .pipelineUtils.createBundleEncoder,
// RenderObject's fields. Look here again when three is changed.
import * as THREE from '../../vendor/three/build/three.webgpu.js';
import { modelNormalMatrix, modelWorldMatrixInverse, materialEnvIntensity, materialEnvRotation } from '../../vendor/three/build/three.tsl.js';

export const SWEEP = 16, WRITE = 12, WRITE_MS = 0.4;   // frames in which each thing has gone the plain way once; things looked at for the first time in one frame at the most, and ms of it after which no other is begun
const HOOK = THREE.Object3D.prototype.onBeforeRender, AFTER = THREE.Object3D.prototype.onAfterRender;
const OF_PLACE = new Set(['worldMatrix', 'position', 'scale', 'direction', 'radius']), VALUE = { none: 1, frame: 1, render: 1 };

/** what a shader's number or list of numbers is now, against what it was: true when it is another. was: a list kept by the caller, brought up to date */
export function another(was, v) {
  if (v === null || v === undefined) { const o = was.length !== 0; was.length = 0; return o; }
  if (typeof v !== 'object') { const o = was.length !== 1 || was[0] !== v; was.length = 1; was[0] = v; return o; }
  if (v.isTexture) { const o = was.length !== 1 || was[0] !== v; was.length = 1; was[0] = v; return o; }
  const l = v.elements || (typeof v.length === 'number' ? v : null); let o = false;
  if (l) { if (was.length !== l.length) { o = true; was.length = l.length; } for (let i = 0; i < l.length; i++) { const x = l[i]; if (typeof x === 'object' && x !== null) { if (another(Array.isArray(was[i]) ? was[i] : (was[i] = []), x)) o = true; } else if (was[i] !== x) { was[i] = x; o = true; } } return o; }
  const a = v.isColor ? v.r : v.x, b = v.isColor ? v.g : v.y, c = v.isColor ? v.b : v.z, d = v.w; if (was.length !== 4) { was.length = 4; o = true; }
  if (was[0] !== a) { was[0] = a; o = true; } if (was[1] !== b) { was[1] = b; o = true; } if (was[2] !== c) { was[2] = c; o = true; } if (was[3] !== d) { was[3] = d; o = true; } return o;
}
const NONE = new Set();
const typeOf = (n) => (n.getUpdateType ? n.getUpdateType() : n.updateType);
const cut = (c) => !!c && (c.unionPlanes.length > 0 || c.intersectionPlanes.length > 0);   // is it cut by planes? (three hands a context along either way)
const versionOf = (a) => (a.isInterleavedBufferAttribute ? a.data.version : a.version);

/** by what one of three's per-object numbers goes: 'place', 'material', or 'unknown'. turns: how a material's pictures are turned, which goes by the picture it wears */
export function sourceOf(n, turns = NONE) {
  if (n === modelNormalMatrix || n === modelWorldMatrixInverse) return 'place';
  const t = n.constructor.type; if (n.isUniformGroup || t === 'UniformGroupNode') return 'none';   // (the group itself: no number)
  if ((t === 'ModelNode' || (t === 'Object3DNode' && !n.object3d)) && OF_PLACE.has(n.scope)) return 'place';   // (a ModelNode has the last thing drawn in its object3d)
  if (n === materialEnvIntensity || n === materialEnvRotation || (n.isMaterialReferenceNode && !n.material) || n.ofMaterial || turns.has(n)) return 'material';
  return 'unknown';
}

export function createReplay({ renderer, scene, camera, pass }) {
  const B = renderer.backend, plain = renderer._renderObjects; let on = true, frame = 0, writes = 0, spent = 0, drawer = null, key = null, seenFrame = -1, aside = -1;
  const recs = new Map(), kins = new WeakMap(), values = new Map(), mats = new Map(), pics = new Map(), n = { played: 0, sent: 0, unknown: 0, told: 0, drawn: 0, plain: 0, written: 0, calls: 0 }; let last = { ...n };   // object -> its records; a shader's make-up; the page's numbers; the materials' numbers; the pictures
  const whys = new Map(), no = (why) => { whys.set(why, (whys.get(why) || 0) + 1); return null; };
  const N = () => renderer._nodes, nodeFrame = (ro) => N().getNodeFrameForRender(ro);

  // what is the same for all things with one shader: its numbers by where they come from
  const kinOf = (ro) => { const s = ro.getNodeBuilderState(); let k = kins.get(s); if (k) return k;
    k = { at: -1, shared: [], before: s.updateBeforeNodes, unknown: [], material: [], placed: new Set(), refused: '' };   // placed: numbers three keeps once for all things and fills as it draws each: they hold the last one's
    for (const x of s.updateNodes) { if (x.uniformNode) k.placed.add(x.uniformNode); if (x.node) k.placed.add(x.node); }
    if (s.updateAfterNodes.length) k.refused = 'works after its draw';
    for (const x of s.updateBeforeNodes) if ((x.getUpdateBeforeType ? x.getUpdateBeforeType() : x.updateBeforeType) === 'object') k.refused = 'works before its draw';
    const turns = new Set(); for (const g of ro.getBindings()) for (const b of g.bindings) if (b.textureNode) for (const x of [b.textureNode, b.textureNode.getBase ? b.textureNode.getBase() : null]) if (x) for (const u of [x._matrixUniform, x._flipYUniform]) if (u) turns.add(u);
    for (const x of s.updateNodes) { const t = typeOf(x); if (t === 'none') continue; if (t !== 'object') { k.shared.push(x); continue; } const src = sourceOf(x, turns); if (src === 'material') k.material.push(x); else if (src === 'unknown') { if (x.isSkinningNode || x.isMorphNode) k.refused = 'bends'; k.unknown.push(x); } }
    kins.set(s, k); return k; };

  const drop = (r) => { if (r.gone) return; r.gone = true; const l = recs.get(r.object); if (l) { const i = l.indexOf(r); if (i >= 0) l.splice(i, 1); if (!l.length) recs.delete(r.object); } for (const v of r.values) { v.of.delete(r); if (!v.of.size) values.delete(v.node); } for (const p of r.pics) { p.of.delete(r); if (!p.of.size) pics.delete(p.t); } if (r.mat) { r.mat.of.delete(r); if (!r.mat.of.size) mats.delete(r.mat.m); } };
  const dropAll = () => { for (const l of [...recs.values()]) for (const r of [...l]) drop(r); };

  const clean = (r, why) => { for (const v of r.values) if (!v.of.size) values.delete(v.node); for (const p of r.pics) if (!p.of.size) pics.delete(p.t); return no(why); };
  // the record of a thing that three has just drawn; null when it is not one for here
  const recordOf = (item, lightsNode) => { const { object: o, geometry: g, material: m, group } = item, c = renderer._currentRenderContext;
    if (o.isBatchedMesh || o.isSkinnedMesh || o.morphTargetInfluences || o.occlusionTest || g.indirect || m.stencilWrite || m.blending === THREE.CustomBlending || cut(item.clippingContext) || (m.transparent && m.side === THREE.DoubleSide && m.forceSinglePass === false)) return no('its kind');
    const ro = renderer._objects.get(o, m, scene, camera, lightsNode, c, item.clippingContext, null), kin = kinOf(ro); if (kin.refused) return no(kin.refused); if (!ro.pipeline || !renderer._pipelines.isReady(ro)) return no('not ready');
    const worns = [], r = { object: o, geometry: g, material: m, group, ro, kin, hooked: o.onBeforeRender !== HOOK || o.onAfterRender !== AFTER, at: Float64Array.from(o.matrixWorld.elements), lists: [], seen: [], instance: o.instanceMatrix || null, colour: o.instanceColor || null, iv: 0, cv: 0, binds: ro.getBindings(), groups: [], vertex: null, index: null, pipe: null, version: m.version, shadow: o.receiveShadow, bundle: null, made: null, stale: false, always: kin.unknown.length > 0, values: [], pics: [], mat: null, gone: false, turn: turn++ % SWEEP, own: [] };
    for (const b of r.binds) for (const x of b.bindings) {
      if (x.isStorageBuffer) { r.lists.push(x.attribute); if (x.attribute.isIndirectStorageBufferAttribute) return clean(r, 'its kind'); }
      else if (x.isSampledTexture) { if (x.texture.isStorageTexture) return clean(r, 'a picture the card writes'); let p = pics.get(x.texture); if (!p) pics.set(x.texture, p = { t: x.texture, version: x.texture.version, card: B.get(x.texture).texture, of: new Set() }); r.pics.push(p); if (x.textureNode) { if (r.hooked || !kin.material.length) r.own.push([x.textureNode, x.textureNode.value]); else worns.push([x.textureNode, x.texture]); } }   // (a graph that asks its material for its picture holds the last one's: that is the material's number)
      else if (x.isNodeUniformsGroup) { if (x.groupNode.shared) continue; for (const u of x.uniforms) { const node = u.nodeUniform && u.nodeUniform.node; if (!node) { r.always = true; continue; } if (!VALUE[typeOf(node)] || kin.placed.has(node)) continue; let v = values.get(node); if (!v) { values.set(node, v = { node, was: [], of: new Set(), rep: ro }); another(v.was, node.value); } r.values.push(v); } }
      else if (x.isUniformBuffer && !(x.groupNode && x.groupNode.shared)) { if (!(o.instanceMatrix && x.buffer === o.instanceMatrix.array)) r.always = true; } }
    for (const k in g.attributes) r.lists.push(g.attributes[k]); if (g.index) r.lists.push(g.index);
    if (kin.material.length) { let t = mats.get(m); if (!t) mats.set(m, t = { m, at: -1, was: new Map(), shows: new Map(), of: new Set(), rep: ro }); r.mat = t; for (const [x, v] of worns) t.shows.set(x, v); for (const x of kin.material) if (!t.was.has(x)) { const w = []; nodeFrame(ro); x.updateReference && x.updateReference(N().nodeFrame); x.update(N().nodeFrame); another(w, x.value !== undefined ? x.value : x.node && x.node.value); t.was.set(x, w); } }
    for (const v of r.values) v.of.add(r); for (const p of r.pics) p.of.add(r); if (r.mat) r.mat.of.add(r);
    stamp(r); const gone = ro.onDispose; ro.onDispose = function () { drop(r); return gone && gone.call(this); };
    const l = recs.get(o); if (l) l.push(r); else recs.set(o, [r]); return r; };
  let turn = 0;
  // the record as the thing stands now, just drawn by three
  const stamp = (r) => { const ro = r.ro; r.at.set(r.object.matrixWorld.elements); r.seen.length = r.lists.length; for (let i = 0; i < r.lists.length; i++) r.seen[i] = versionOf(r.lists[i]); if (r.instance) r.iv = r.instance.version; if (r.colour) r.cv = r.colour.version;
    r.binds = ro.getBindings(); r.groups.length = r.binds.length; for (let i = 0; i < r.binds.length; i++) r.groups[i] = B.get(r.binds[i]).group; r.vertex = ro.getVertexBuffers(); r.pipe = B.get(ro.pipeline).pipeline; r.version = r.material.version; r.stale = false; };
  // does what the card was given still stand: the same shape, pictures and shader?
  const stands = (r) => { const { object: o, geometry: g, ro } = r; if (o.geometry !== g || r.version !== r.material.version || o.receiveShadow !== r.shadow || ro.vertexBuffers !== r.vertex || !ro.pipeline || B.get(ro.pipeline).pipeline !== r.pipe || o.instanceMatrix && o.instanceMatrix !== r.instance || o.instanceColor && o.instanceColor !== r.colour) return false;
    for (let i = 0; i < r.binds.length; i++) if (B.get(r.binds[i]).group !== r.groups[i]) return false; for (const [t, v] of r.own) if (t.value !== v) return false; return true; };
  const moved = (r) => { const a = r.at, e = r.object.matrixWorld.elements; for (let i = 0; i < 16; i++) if (a[i] !== e[i]) return true; for (let i = 0; i < r.lists.length; i++) if (r.seen[i] !== versionOf(r.lists[i])) return true; return (r.instance !== null && r.iv !== r.instance.version) || (r.colour !== null && r.cv !== r.colour.version); };
  const send = (r) => { const ro = r.ro; renderer._geometries.updateForRender(ro); N().updateForRender(ro); renderer._bindings.updateForRender(ro); };

  // at the beginning of the picture: the numbers and pictures that many things share, each looked at once
  const look = (lightsNode) => { frame++; writes = spent = 0; last = { ...n }; for (const k in n) n[k] = 0;
    const k = `${N().getCacheKey(scene, lightsNode)} ${renderer.contextNode ? renderer.contextNode.id + ':' + renderer.contextNode.version : ''} ${renderer.toneMapping} ${renderer._currentRenderContext.id}`; if (k !== key) { dropAll(); key = k; }
    for (const p of [...pics.values()]) if (p.t.version !== p.version || B.get(p.t).texture !== p.card) for (const r of [...p.of]) drop(r);
    for (const v of values.values()) { if (typeOf(v.node) !== 'none') { nodeFrame(v.rep).updateNode(v.node); } if (another(v.was, v.node.value)) for (const r of v.of) r.stale = true; }
  };
  // a material's own numbers, once in a picture, when the first thing that wears it comes
  const worn = (t) => { if (t.at === frame) return; t.at = frame; { const f = nodeFrame(t.rep); let yes = false; for (const [x, w] of t.was) { if (x.updateReference) x.updateReference(f); x.update(f); if (another(w, x.value !== undefined ? x.value : x.node && x.node.value)) yes = true; } for (const [x, v] of t.shows) if (x.value !== v) { t.shows.set(x, x.value); yes = true; } if (yes) for (const r of t.of) r.stale = true; } };
  // the first thing of its shader in this picture does what three would do for it: the numbers all share, once
  const shared = (r) => { const k = r.kin; if (k.at === frame) return; k.at = frame; N().updateBefore(r.ro); const f = nodeFrame(r.ro); for (const x of k.shared) f.updateNode(x); renderer._bindings.updateSharedForRender(r.ro); };

  const write = (r, p) => { const c = renderer._currentRenderContext, e = B.pipelineUtils.createBundleEncoder(c, 'a still thing'); B._draw(r.ro, QUIET, B.get(c), r.pipe, r.binds, r.vertex, p, e, { attributes: {}, bindingGroups: [], pipeline: null, index: null }); r.bundle = e.finish(); r.made = { count: p.vertexCount, first: p.firstVertex, many: p.instanceCount }; n.written++; };
  const QUIET = { update() {} }, waiting = [];
  const flush = () => { if (!waiting.length) return; const d = B.get(renderer._currentRenderContext); d.currentPass.executeBundles(waiting); d.currentSets = { attributes: {}, bindingGroups: [], pipeline: null, index: null }; waiting.length = 0; n.calls++; };

  const one = [null];
  const draws = (list, lightsNode, passId) => { const byHand = (item) => { flush(); one[0] = item; plain.call(renderer, one, camera, scene, lightsNode, passId); n.plain++; };
    for (let i = 0; i < list.length; i++) { const item = list[i], o = item.object, l = recs.get(o); let r = null; if (l) for (const x of l) if (x.material === item.material && x.group === item.group) { r = x; break; }
      if (!r) { byHand(item); if (writes < WRITE && spent < WRITE_MS && refused.get(o) !== item.material) { writes++; const t = performance.now(); if (!recordOf(item, lightsNode)) later(o, item.material); spent += performance.now() - t; } continue; }
      if (r.turn === frame % SWEEP || !stands(r)) { const was = r.groups.slice(), pipe = r.pipe, vertex = r.vertex; byHand(item); if (r.gone) continue; if (r.geometry !== o.geometry || r.shadow !== o.receiveShadow) { drop(r); continue; } if (r.own.some(([t, v]) => t.value !== v)) { drop(r); continue; } stamp(r); if (pipe !== r.pipe || vertex !== r.vertex || was.some((x, k) => x !== r.groups[k])) r.bundle = null; continue; }
      shared(r); if (r.mat) worn(r.mat); const ro = r.ro; if (r.hooked) { o.onBeforeRender(renderer, scene, camera, r.geometry, r.material, r.group); if (!stands(r)) { byHand(item); if (!r.gone) drop(r); continue; } }
      if (r.stale || r.always || moved(r)) { if (r.always) n.unknown++; else if (r.stale) n.told++; send(r); if (!stands(r)) { byHand(item); if (!r.gone) drop(r); continue; } stamp(r); n.sent++; }
      ro.drawRange = r.geometry.drawRange; ro.group = r.group; const p = ro.getDrawParameters();
      if (p !== null) {
        if (r.hooked) { flush(); const c = renderer._currentRenderContext, d = B.get(c); B._draw(ro, renderer.info, d, r.pipe, r.binds, r.vertex, p, d.currentPass, d.currentSets); n.drawn++; }
        else { const m = r.made; if (!r.bundle || m.count !== p.vertexCount || m.first !== p.firstVertex || m.many !== p.instanceCount) write(r, p); waiting.push(r.bundle); renderer.info.update(o, p.vertexCount, p.instanceCount); n.played++; } }
      if (r.hooked) o.onAfterRender(renderer, scene, camera, r.geometry, r.material, r.group); }
    flush(); };
  const refused = new WeakMap(), later = (o, m) => { refused.set(o, m); setTimeout(() => refused.delete(o), 2000); };   // not one for here now: asked again in 2 s

  renderer._renderObjects = function (list, cam, sc, lightsNode, passId = null) { const c = this._currentRenderContext;
    if (!on || cam !== camera || sc !== scene || passId !== null || !c || c.renderTarget !== pass.renderTarget || scene.overrideMaterial || this._currentRenderBundle || this._compilationPromises || this._rehearsalPromises || !B.get(c).currentPass) return plain.call(this, list, cam, sc, lightsNode, passId);
    const id = N().nodeFrame.renderId; if (drawer !== B.draw) { drawer = B.draw; aside = id; }   // somebody has begun to look at every draw, or has stopped: they see this picture's, all its lists: what is seen through comes in a second one
    if (id === aside) return plain.call(this, list, cam, sc, lightsNode, passId);
    if (id !== seenFrame) { seenFrame = id; look(lightsNode); }
    return draws(list, lightsNode, passId); };
  return { on: (yes) => { on = !!yes; }, dispose: () => { on = false; dropAll(); renderer._renderObjects = plain; },
    state: () => { const un = new Map(); let kept = 0, always = 0, hooked = 0; for (const l of recs.values()) for (const r of l) { kept++; if (r.always) { always++; for (const x of r.kin.unknown) { const t = `${x.constructor.type} ${x.name || x.scope || x.property || x.nodeType || ''}`; un.set(t, (un.get(t) || 0) + 1); } } if (r.hooked) hooked++; } return { on, kept, always, hooked, last, values: values.size, materials: mats.size, pictures: pics.size, refused: Object.fromEntries(whys), unknown: Object.fromEntries(un) }; } };
}
