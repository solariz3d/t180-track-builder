// app/home/world/held.js: THE STANDING WORLD PAINTED ONCE AND HELD WHILE THE EYE IS STILL. node --test app/test/world-held.test.js
//
// At the hub's own camera nothing moves but the cars on their tables and some water, and yet the whole hub was painted for every frame. Once the eye has stood still for STILL s, what is
// solid and stands still is painted into a picture of its own, every sample's colours and depth, a slice in each of SLICES frames while the whole world is still painted as ever. From then
// on a frame begins with a copy of that picture and paints only the rest over it. It is the same picture, edges and all: a solid thing goes by its depth, whenever it is painted. An eye
// that moves gets the whole world, in that same frame.
//   WHAT IS LIVE, painted in every frame: the cars' own groups (lives), whatever is seen through, whatever another camera draws too (the discs' mirror: it finds only what is live), and
//   whatever reads the clock in its shader UNLESS it is named in CREEPS. What the wind moves (userData.blows, kit/wind.js) says itself whether this eye could see it move: near by it is live, far off it is held
//   WHAT CREEPS (the clouds' shadows on the land, the land's own shadow on its way after the sun) is followed by a second picture, filled a slice at a time beside the frames and put in the first one's place every EVERY s. Not the first one
//   painted over again where it lies: the land asks for LESS than the depth that stands there, and would never be painted twice. No frame is a dear one. A light that changes, or a
//   number the page sets in a held thing's shader that goes faster than SLOW (the sun's step, a lamp that comes up), has the whole world painted for as long as it does, and the picture filled anew
//   WHERE IT IS LET BE: an eye that sees something live and solid that goes by its turn and not by its depth (the far country, from high up): painted last it would lie over everything
//   WHAT MOVES UNNAMED: every held thing is looked at in every frame (its place, its material, how many there are), the whole scene for what shows, comes in or goes, and a SWEEP-th of it
//   for what moves outside the picture. A thing that moved is live from then on and told of on the console; any other change has the whole world painted in that same frame.
//   THE CARD'S MEMORY: the two pictures take some 0.35 GB each at 2560x1440. A page is not told how much a card has, so: nothing is painted into them before the card has said that it made them
//   (one that refuses gets the whole world as ever, and is not asked again until the window has another size); look(), called now and then, gives them back when no frame has used them for LET_GO s
//   (the eye goes, a mode or a game covers the hub); and where memory is short Windows does not refuse, it moves pictures out and in, so if holding makes the frames slower they are given back for AGAIN s
//   IS IT THE HOLDING? A busy PC makes every frame slow, held or whole, and comes and goes as it likes. So frames that come slower held than the whole ones once did only raise the question; the
//   answer is a trial (createTrial): short turns of whole and of held frames, one after the other, with the pictures kept. Holding is at fault only if every held turn is slower than the whole
//   turn before it AND the one after it, ROUNDS times on end. One turn that is not ends the trial, the hub stays held, and it is not asked again for AGAIN s
//   createHeld({ renderer, scene, camera, pass, lives, time, card, say, now }) -> { on(yes), look(), state(), dispose() }
//     spare(ms): is so much left of a frame like this one (room.js)? Looking, sorting and the slices wait until it is; nothing one sees does
//     lives() -> the groups that are always live; time: the shaders' clock (TSL.time); card: the held pictures themselves (picturesOf below; a test gives its own)
// It leans on three's private parts: Renderer.backend.draw and .get, RenderObject.getBindings, .getNodeBuilderState and .context, the 4-sample textures, and that two targets of one format share their
// shaders (RenderContexts.get). Look here again when three is changed.

import { FloatType, UnsignedIntType } from '../../vendor/three/build/three.core.js';

// the ground and what stands on it: these read the clock for the clouds' shadows alone, which are kilometres wide and go at a walk
export const CREEPS = /^(desert-land|desert-posts|desert-fence|desert-heliostats|desert-roads|desert-roadside|ring-green|wild-)/;
export const STILL = 0.15, EVERY = 0.5, SLICES = 16, SWEEP = 8, READ = 40, SORT = 1, SLOW = 0.2, WINDOW = 0.1, LEAST = 0.01;   // s; s; slices of the picture; frames for one look at every place in the scene; shaders read in a frame; ms of sorting in a frame; how far a shader's number may go in a second and still be one that creeps (the land's shadow goes over in 7 s, outside/landdraw.js RAMP)
export const LET_GO = 3, AGAIN = 60, PACE = 40, SLOWER = 1.25;   // s; s; frames whose middle one is compared; so many times as long, held, is slower
export const ROUNDS = 3, TURN = 12, SETTLE = 6;   // held turns of a trial that must all be slower; frames of a turn that are compared, by their middle one; frames before them that are not, while the card finds its room again
const WORK = 1, SLICE = 0.6;   // ms: what a frame's looking and sorting take, and a slice
const RESTLESS = 4, REST = 2, NONE = [], nothing = () => {};   // so many fresh starts within a second and it is let be for REST s

/** a trial of holding: does it make the frames slower, or is the machine busy? whole(): is the coming frame to be painted whole? took(d, held): the last frame took d s and was a held one or not;
 * says 'slower' or 'not' once it knows, 'broken off' if a frame was not of the kind asked for (the eye went, a light changed), and null until then */
export function createTrial() {
  let held = false, l = [], before = 0, mine = 0, n = 0;   // the turn under way and its frames; the middle of the last whole turn and of the last held one; held turns done
  return { whole: () => !held, took(d, was) {
    if (was !== held) return 'broken off';
    l.push(d); if (l.length < SETTLE + TURN) return null;
    const m = middle(l.slice(SETTLE)); l = [];
    if (held) { if (m <= before * SLOWER) return 'not'; mine = m; n++; } else { if (n && mine <= m * SLOWER) return 'not'; if (n === ROUNDS) return 'slower'; before = m; }
    held = !held; return null; } };
}
const middle = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

/** is this drawing live? clock: its shader reads the clock; thin: it is seen through; o: the object */
export function liveOf(o, { clock, thin, lives }) {
  let creeps = false; for (let p = o; p; p = p.parent) { if (lives.has(p)) return true; if (CREEPS.test(p.name || '')) creeps = true; }
  return o.isSprite === true || !!thin || (!!clock && !creeps);
}
const shows = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const differ = (a, b) => { if (a.length !== b.length) return true; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true; return false; };
const drawable = (o) => o.isMesh || o.isSprite || o.isPoints || o.isLine;
const placeOf = (o) => { const e = o.matrixWorld.elements; return e[0] + e[2] * 3 + e[8] * 5 + e[12] * 7 + e[13] * 11 + e[14] * 13; };
// one number for a number, a colour, a point, a matrix or a list of numbers
const sumOf = (v) => { if (typeof v === 'number') return v; if (!v) return 0; if (v.isColor) return v.r + v.g * 3 + v.b * 7; const l = v.elements || (typeof v.length === 'number' ? v : null); if (l) { let n = 0; for (let i = 0; i < l.length; i++) n += (typeof l[i] === 'number' ? l[i] : sumOf(l[i])) * (1 + i * 0.7); return n; } return (v.x || 0) + (v.y || 0) * 3 + (v.z || 0) * 7 + (v.w || 0) * 11; };
// what of a thing can change with its place the same: how many there are, what was written to its numbers, its material's own
const numbers = (o) => { const g = o.geometry; const m = o.material; let n = (o.count || 0) + o.layers.mask * 3 + (m.opacity + (m.emissiveIntensity || 0) * 3 + (m.color ? sumOf(m.color) : 0) + (m.emissive ? sumOf(m.emissive) : 0)) * 0.37 + (o.instanceMatrix ? o.instanceMatrix.version * 7 : 0); if (g) { n += (Number.isFinite(g.drawRange.count) ? g.drawRange.count : 0) * 5 + g.drawRange.start + (Number.isFinite(g.instanceCount) ? g.instanceCount : 0) + (g.index ? g.index.version * 13 : 0); for (const k in g.attributes) { const a = g.attributes[k]; n += (a.data ? a.data.version : a.version || 0) * 17; } } return n; };

/** the held picture and the one being filled: targets like the pass's own, never made into one sample a pixel. target(): the one to fill; turn(): it is whole, and takes the other's place;
 * ready(): both are there and fit; asks the card for them if not, and says so in a later frame. put(): what the pass paints next is painted over the held one */
export function picturesOf(renderer, pass, say = (t) => console.warn(t)) {
  const B = renderer.backend; let held = null, filling = null, asked = 0, made = false, refused = '';
  const free = (rt) => { if (rt) { if (rt.depthTexture) rt.depthTexture.dispose(); rt.dispose(); } }, drop = () => { free(held); free(filling); held = filling = null; made = false; asked++; };
  const samples = (rt) => { const c = rt.textures.map((t) => B.get(t).msaaTexture), d = rt.depthTexture && B.get(rt.depthTexture).texture; return c.every(Boolean) && d ? [...c, d] : null; };
  const depthOf = (rt) => { const t = B.get(rt.depthTexture).texture; return t ? t.format : ''; };   // as the card has it: three may name another type on the texture after the card's was made
  const fits = (rt) => { const p = pass.renderTarget; return rt.width === p.width && rt.height === p.height && (!depthOf(rt) || depthOf(rt) === depthOf(p)); };
  const like = () => { const rt = pass.renderTarget.clone(); rt.resolveColorBuffer = rt.resolveDepthBuffer = false; rt.depthTexture.type = /32float/.test(depthOf(pass.renderTarget)) ? FloatType : UnsignedIntType; return rt; };
  const sizeNow = () => `${pass.renderTarget.width}x${pass.renderTarget.height}`;
  // the card says a while later whether it made them. The one-sample pictures that three makes beside the 4-sample ones are read by nobody here: given back at once
  const ask = () => { drop(); const mine = asked, size = sizeNow(), D = B.device; D.pushErrorScope('out-of-memory'); D.pushErrorScope('validation'); let wrong = null;
    try { held = like(); filling = like(); for (const rt of [held, filling]) { renderer.initRenderTarget(rt); if (samples(rt)) for (const t of rt.textures) B.get(t).texture.destroy(); else wrong = 'no 4-sample pictures'; } } catch (e) { wrong = e.message; }
    Promise.all([D.popErrorScope(), D.popErrorScope()]).then((l) => l.find(Boolean), (e) => e).then((e) => { if (mine !== asked) return; if (e || wrong) { drop(); refused = size; say(`the card has no room for the standing world (${wrong || e.message}): all of it is painted in every frame`); } else made = true; }); };
  return { can: () => !!B.device && pass.renderTarget.samples > 1 && !!pass.renderTarget.depthTexture, drop,
    ready: () => { if (held && !(fits(held) && fits(filling))) drop(); if (held) return made; if (refused !== sizeNow()) ask(); return false; }, has: () => !!held,
    target: () => filling,
    turn: () => { [held, filling] = [filling, held]; },
    put: () => { const from = held && samples(held), to = samples(pass.renderTarget); if (!from || !to || from.some((t, i) => t.width !== to[i].width || t.height !== to[i].height || t.format !== to[i].format || t.sampleCount !== to[i].sampleCount)) return false;
      const e = B.device.createCommandEncoder({ label: 'held picture' }); from.forEach((t, i) => e.copyTextureToTexture({ texture: t }, { texture: to[i] }, [t.width, t.height])); B.device.queue.submit([e.finish()]); return true; } };
}

export function createHeld({ renderer, scene, camera, pass, lives, time, say = (t) => console.warn(t), card = picturesOf(renderer, pass, say), now = () => performance.now() / 1000, spare = () => true }) {
  let on = true, eye = null, since = 0, starts = [], restUntil = 0;
  let stage = 'look', unread = [], drawn = [], things = null, live = null, lamps = null, set = [], setWas = [], setAt = 0, why = '', lampWas = null, all = null, at = 0, filled = 0, next = 0, sliceAt = 0, used = 0, was = null, pace = [], paceWhole = 0;   // 'look' -> 'read' -> 'sort' -> 'fill' -> 'held', or 'let be'
  const kind = new WeakMap(), moved = new Set(), told = new Set(), count = { whole: 0, held: 0, slices: 0, busy: 0 };   // object -> { material, live }; what was held and moved; their names
  // three brings the eye's matrix up to date only as it paints, and lookAt before it turns: until then the matrix has the new place and the old direction, and a turn alone would go unseen
  const eyeNow = () => { camera.updateMatrixWorld(); return [...camera.matrixWorld.elements, ...camera.projectionMatrix.elements, pass.renderTarget.width, pass.renderTarget.height]; };
  const lampNow = () => { const l = []; for (const o of lamps) l.push(shows(o) ? 1 : 0, o.intensity, sumOf(o.color), sumOf(o.matrixWorld)); return l; };
  // the numbers the page sets in the held things' shaders: does one go faster than a creep, or jump?
  // Told over WINDOW s: from one frame to the next the clock's own unrest looks like speed
  const goes = (t) => { let yes = false; const past = Math.max(0, t - setAt), most = SLOW * past + LEAST; for (let i = 0; i < set.length; i++) { const v = sumOf(set[i].value); if (Math.abs(v - setWas[i]) <= most) continue; yes = true; const h = things.find(({ o }) => known(o) && known(o).set.includes(set[i])); why = `a number read by ${(h && (h.o.name || (h.o.parent && h.o.parent.name))) || '?'}: ${setWas[i].toFixed(4)} to ${v.toFixed(4)} in ${past.toFixed(3)} s`; }
    if (yes || past >= WINDOW) { setWas = set.map((n) => sumOf(n.value)); setAt = t; } return yes; };
  const afresh = (t) => { why = 'a thing'; if (stage === 'held') { starts = starts.filter((x) => t - x < 1); starts.push(t); if (starts.length >= RESTLESS) { restUntil = t + REST; starts = []; } } stage = 'look'; things = null; };

  const known = (o) => { const k = kind.get(o); return k && k.material === o.material ? k : null; };
  const isLive = (o) => { if (moved.has(o) || o.layers.mask & ~1) return true; if (o.userData.blows) return o.userData.blows(camera); const k = known(o); return !!k && k.live; };
  // what a drawing's shader reads: the clock, and the numbers the page sets itself (three sets the others as it draws)
  // The place of an object is not one of them, though it looks it: three has one number for all objects' places (Object3DNode.uniformNode) and leaves in it that of the last one drawn. (changed looks at the places)
  // Nor is a property of a material (its roughness, its glow): three has one number for all materials' (ReferenceNode.node, where it names no object), and which was worked out last goes by what replay.js played
  const reads = (ro) => { const r = { clock: false, set: [] }, places = new Set(ro.getNodeBuilderState().updateNodes.flatMap((n) => [n.uniformNode, n.object === null ? n.node : null])); for (const g of ro.getBindings()) for (const b of g.bindings) for (const u of b.uniforms || []) { const n = u.nodeUniform && u.nodeUniform.node; if (!n) continue; if (n === time) r.clock = true; else if (n.updateType === 'none' && !places.has(n)) r.set.push(n); } return r; };
  // the drawings the pass makes of the scene, seen as they go to the card
  const watched = (paint) => { const B = renderer.backend, own = Object.hasOwn(B, 'draw'), was = B.draw, seen = [];
    B.draw = function (ro, info) { if (ro.camera === camera && ro.context.renderTarget === pass.renderTarget) seen.push(ro); return was.call(this, ro, info); };
    try { paint(); } finally { if (own) B.draw = was; else delete B.draw; } return seen; };
  const tell = (o) => { const name = o.name || (o.parent && o.parent.name) || o.type; moved.add(o); if (!told.has(name)) { told.add(name); say(`${name} was taken for a thing that stands still, but it moved: it is painted in every frame from now on`); } };

  // the whole scene in a list, taken before the drawings are looked at, or what came in between the two would be in neither; and what is held and what is live, once every drawing is known
  // What stands under a hidden thing is left out: nobody sees it, and the frame that shows it has the hidden thing itself looked at (came), and all of this made anew. The near version of every place
  // he has been to stands so in the scene, some 15,000 things in all by the end of a round of the map
  const list = () => { const own = new Set(lives()); all = []; at = 0; lamps = []; const down = (o) => { if (own.has(o)) return; if (o.isLight) lamps.push(o); all.push([o, o.visible, o.children.length, drawable(o) ? placeOf(o) : 0]); if (o.visible) for (const c of o.children) down(c); }; down(scene);
    for (const g of own) g.traverse((o) => { if (o.isLight) lamps.push(o); }); };
  const came = () => { for (const a of all) if (a[0].visible !== a[1] || a[0].children.length !== a[2]) return true; return false; };   // something shows, comes in or goes
  // in steps, SORT ms of them a frame: thousands of things and the numbers they read, all in one frame, was a stop of its own once everything stood
  let sorting = null; const sortSome = () => { const t0 = performance.now(); sorting = sorting || sort(); for (;;) { if (sorting.next().done) { sorting = null; return; } if (performance.now() - t0 >= SORT) return; } };
  function* sort() {
    const own = new Set(lives()), mine = (o) => { for (let p = o; p; p = p.parent) if (own.has(p)) return true; return false; };
    const alive = [...own]; let k = 0; for (const [o] of all) { if (drawable(o) && isLive(o)) alive.push(o); if (++k % 256 === 0) yield; }
    const still = []; for (const o of new Set(drawn.map((ro) => ro.object))) { if (!mine(o) && !isLive(o)) still.push({ o, material: o.material, n: numbers(o), at: Float64Array.from(o.matrixWorld.elements) }); if (++k % 32 === 0) yield; }
    live = alive; things = still;
    if (drawn.some(({ object: o }) => !mine(o) && isLive(o) && !o.material.transparent && !o.isSprite && !o.material.depthTest)) { drawn = []; stage = 'let be'; return; }
    const read = new Set(); for (const h of things) { for (const n of (known(h.o) || { set: [] }).set) read.add(n); if (++k % 64 === 0) yield; }
    drawn = []; set = [...read]; setWas = []; for (const n of set) { setWas.push(sumOf(n.value)); if (++k % 64 === 0) yield; } setAt = now(); lampWas = lampNow(); filled = 0; stage = 'fill';
  };
  // the scene drawn with these at its top in place of its own children. Flat: each keeps its own parent and place, and what stands under one of them is drawn only where the list says so
  const only = (list, render, { bare = false, clear = false } = {}) => {
    const kids = scene.children, auto = scene.matrixWorldAutoUpdate, wipes = renderer.autoClear, n = list.length, under = bare ? list.map((o) => o.children) : null;
    if (bare) for (const o of list) o.children = NONE;
    scene.children = list; scene.matrixWorldAutoUpdate = false; renderer.autoClear = clear;
    try { render(); } finally { scene.children = kids; scene.matrixWorldAutoUpdate = auto; renderer.autoClear = wipes; if (bare) for (let i = 0; i < n; i++) list[i].children = under[i]; else for (const o of list.slice(n)) kids.push(o); } };   // (what was added meanwhile is the scene's)
  const slice = (render, k) => {
    const n = things.length, part = things.slice(Math.floor(n * k / SLICES), Math.floor(n * (k + 1) / SLICES)).map((h) => h.o), was = renderer.getRenderTarget(), own = Object.hasOwn(scene, 'onBeforeRender'), before = scene.onBeforeRender; count.slices++;
    renderer.setRenderTarget(card.target()); scene.onBeforeRender = nothing;   // (the scene's own beat goes with the frame, not with a slice)
    try { only([...lamps, ...part], render, { bare: true, clear: k === 0 }); } finally { renderer.setRenderTarget(was); if (own) scene.onBeforeRender = before; else delete scene.onBeforeRender; } };
  const over = (render) => { const list = [...lamps], has = new Set(); for (const o of live) { let under = false; for (let p = o.parent; p && !under; p = p.parent) under = has.has(p); if (!under && shows(o)) { has.add(o); list.push(o); } } only(list, render); };

  // has anything that is held changed? The whole world is painted then, and all of it looked at anew
  const changed = () => { let yes = false;
    for (const h of things) { const o = h.o; if (differ(h.at, o.matrixWorld.elements)) { tell(o); yes = true; } else if (h.material !== o.material || !o.visible || h.n !== numbers(o)) yes = true; }
    if (came()) return true;
    for (let k = Math.ceil(all.length / SWEEP); k > 0; k--) { const a = all[at++ % all.length], o = a[0];
      if (drawable(o) && !yes && placeOf(o) !== a[3]) { a[3] = placeOf(o); if (!moved.has(o)) { moved.add(o); if (!live.includes(o)) live.push(o); } } }   // out of the picture so far: live before it comes in
    return yes; };

  let trial = null, askAfter = -Infinity;
  const letGo = () => { card.drop(); stage = 'look'; things = null; pace = []; trial = null; };
  // the frames' own beat, whole and then held: is holding what makes it slower? t: this frame's moment; h: the frame before it was a held one
  const slower = (t, h) => { const d = was === null ? 0 : t - was; was = t; if (!d) return false;
    if (trial) { const says = trial.took(d, h); if (says) { trial = null; pace = []; if (says === 'not') { askAfter = t + AGAIN; count.busy++; } } return says === 'slower'; }
    if (h !== pace.held) { pace = []; pace.held = h; } pace.push(d); if (pace.length < (h ? PACE : 8)) return false;
    const m = middle(pace); if (!h) { paceWhole = m; if (pace.length > PACE) pace.shift(); return false; } pace = []; pace.held = h; if (t >= askAfter && paceWhole > 0 && m > paceWhole * SLOWER) trial = createTrial(); return false; };

  let heldLast = false;
  const paint = (render) => { const t = now(), slow = slower(t, heldLast), n = count.held; if (slow) { letGo(); restUntil = t + AGAIN; why = 'slower held than whole'; } try { return frame(render, t); } finally { heldLast = count.held !== n; } };
  const frame = (render, t) => {
    const e = eyeNow(), whole = () => { count.whole++; render(); };
    if (!on || !card.can() || !eye || differ(eye, e)) { eye = e; since = t; stage = 'look'; things = null; return whole(); }
    if (t - since < STILL || t < restUntil) return whole();
    if (stage === 'let be') return whole();
    if (stage === 'look') { if (!spare(WORK)) return whole(); sorting = null; list(); drawn = watched(whole); unread = drawn.filter((ro) => !known(ro.object)); stage = 'read'; return undefined; }
    if ((stage === 'read' || stage === 'sort') && came()) { stage = 'look'; return whole(); }
    if ((stage === 'read' || stage === 'sort') && !spare(WORK)) return whole();
    if (stage === 'read') { const own = new Set(lives()); for (const ro of unread.splice(0, READ)) { const o = ro.object, r = reads(ro); kind.set(o, { material: o.material, set: r.set, live: liveOf(o, { clock: r.clock, thin: o.material.transparent, lives: own }) }); }
      if (!unread.length) stage = 'sort'; return whole(); }
    if (stage === 'sort') { sortSome(); return whole(); }
    scene.updateMatrixWorld();
    if (changed()) { afresh(t); return whole(); }
    const lamp = lampNow(), fast = goes(t); if (fast || differ(lampWas, lamp)) { if (!fast) why = 'a light'; lampWas = lamp; since = t; stage = 'fill'; filled = 0; return whole(); }   // a light goes: the whole world until it has stood as long as the eye must
    if (stage === 'fill') { used = t; if (!card.ready()) { filled = 0; return whole(); } if (!spare(SLICE)) return whole(); slice(render, filled); if (++filled === SLICES) { card.turn(); stage = 'held'; next = 0; sliceAt = t; } return whole(); }
    if (trial && trial.whole()) { used = t; return whole(); }   // a whole turn of a trial: the pictures wait
    if (t - sliceAt >= EVERY / SLICES && spare(SLICE)) { slice(render, next); next = (next + 1) % SLICES; sliceAt = t; if (!next) card.turn(); }
    if (!card.put()) { on = false; say('the standing world could not be held: its picture does not fit the one on the screen'); return whole(); }
    count.held++; used = t; return over(render);
  };

  const draw = pass.updateBefore;
  pass.updateBefore = function (frame) {   // the pass sets its target and all else; only its call to paint the scene from its own camera is taken
    const own = Object.hasOwn(renderer, 'render'), was = renderer.render;
    renderer.render = function (s, c) { return s === scene && c === camera ? paint(() => was.call(renderer, s, c)) : was.call(renderer, s, c); };
    try { return draw.call(this, frame); } finally { if (own) renderer.render = was; else delete renderer.render; } };
  return { on: (yes) => { on = !!yes; eye = null; if (!on) letGo(); }, look: () => { if (card.has() && now() - used > LET_GO) letGo(); }, dispose: () => { on = false; pass.updateBefore = draw; card.drop(); },
    state: () => ({ on, stage, ...count, things: things ? things.length : 0, numbers: set.length, why, pictures: card.has(), live: live ? live.length : 0, moved: [...told], liveNames: live ? [...new Set(live.map((o) => o.name || (o.parent && o.parent.name) || o.type))] : [] }) };
}
