// app/home/world/areas/index.js: THE NINE AREAS and the power lines, loaded one after another once the hub is up and drawing, so the open is no longer and no frame waits for them.
// The plan of where they stand is plan.js; the ground under them is outside/land.js; what runs between them is links.js.
//
// AN AREA is areas/<name>/index.js with one export:
//   export async function build(ctx, place, kit)  ->  { group, footprints, tick, dispose, stats }      (and, if it wants them: near, far, swap, setSun, built, shown)
//
//   ctx     THREE, TSL       the hub's own three
//           land             the ground: land.floorAt(x, z) its height in the world (inside a mouth in the rock: the floor of it), land.at, land.normalAt,
//                            land.local(place) -> (x, z) => the height in the area's own frame, ready for a position's y
//           light            the one sun and haze: light.lit(albedo, normal, P) and light.fog(colour, P) for a node material that lights itself, light.haze(P), light.sunAt(P)
//                            the share of the sun that gets past the rock, light.U the uniforms (toSun, sunCol, oSun, night, ...)
//           water(opts)      a node material for a sheet of still or slow water that mirrors this sky: { colour, ripple, clear }
//           sun()            { dir: Vector3 toward the sun, el: degrees, night: 0 to 1 }, now
//           breathe()        await it inside any loop that runs longer than about 1 ms: it hands the frame back. The hub is already being walked in, and one
//                            frame of a fast screen is 3 to 4 ms in all. breathe.spell(), where there is one: the ms a piece of work may take just now, 1 while the eye moves
//           ahead()          for the loader: whether the next place may be made while the last one waits for its shaders. False while he moves; none: always
//           side()           for the loader: how many places may wait for their shaders side by side while the next is made. None: one
//           together()       for the loader: whether any number of places may wait for their shaders side by side (nobody needs the frames yet). None: one at a time
//           alive()          false once the hub is closed: stop
//           others           what the areas before this one returned, by name, once each is shown (the one just before may still wait for its shaders)
//   place   the area's row in plan.js, whole
//   kit     the shared kit (kit/index.js: surfaces, loading, far versions), one for all the areas, already lit by the desert's sun; or null where there is
//           none. The loader awaits kit.ready() after each build and calls kit.setSun: an area does neither
//
//   group       everything, in the AREA'S OWN FRAME: the loader stands it on place (x, y, z) and turns its +z to the heading. Build round 0
//   footprints  [{ x, z, w, d } or { x, z, r }] of what stands on the ground, own frame: the desert keeps its bushes and stones off them
//   tick(dt, { camera, seen, dist, sun })   each frame while the area is in reach; optional work only, well under a millisecond. camera: the eye to choose a version by; seen: the one
//                that draws, for what is left out of its picture. They differ only while an idle shot runs (choosing.js)
//   built()       once, when the area is ready and may still wait, hidden, for the eye to look away (arrive.js)
//   shown()       once, in the moment the area is put in the world: what stood in for it goes now. Dropped in build() it would leave a hole for as long as the shaders take
//   setSun(sun)   when the clock moves the sun (about once a minute): trackers, mirrors, lamps
//   dispose()   frees what it made. The place may be built once more after it (whole(), below)
//   closeUp     what stands in `group` and is shown, by the place's own choosing, only to an eye near by: [{ of: Object3D, within: m to the place's middle }]
//   stats       { tris, draws, bytes } and whatever else its builder wants to read
//
// FAR AND NEAR. Leave `near` and `far` out and `group` is always shown. Otherwise put in `group` what every distance needs, and
//   far     an Object3D: the cheap version, shown beyond `swap` metres from the footprint's middle (the plan's `swap` unless the area returns its own)
//   near    an Object3D, or an async function that returns one: the full version, shown inside `swap`. A function is called the first time the camera comes
//           within 1.35 x swap, so a hub that nobody leaves never pays for it. The far version stays until the near one is compiled and ready, and the
//           way back out is 8 % further than the way in, so a camera on the line does not flicker.
// Both are children the loader adds to `group`; do not add them yourself. Keep the two the same size and the same colour at the swap.
//
// AN AREA THAT FAILS (its file, its build or its compile) is left out with one console error that names it; the others and the hub carry on.
import { AREAS, BESIDE, NAMES, yawOf } from './plan.js';
import { STAND as RIM_BRIDGES, PLACES as RIM_PLACES } from './rim_bridges/way.js';
import { closeFor, kitFor, retire, thin } from './byhub.js';
import { freeze, freezeBut, sleeps, stand } from '../still.js';
export { NAMES };

const HYST = 1.08, AHEAD = 1.35;
// STILL THINGS (still.js). An area with no tick of its own moves nothing between two suns, so it is frozen whole once it stands, and worked out once
// more after each setSun. An area that ticks may move anything in any frame: it is left to three's walk, all of it, unless MOVES names what its
// tick moves (found in flight, with the clock run through a day); then the rest of it is frozen. MOVES: { <area>: (object) => true for a mover }
export const MOVES = { drift_hall: () => false, pendulum: (o) => !!o.userData.swings };   // its tick only puts it away far off

// the areas' modules, named so a missing one fails alone
export const MODULES = {
  solartower: () => import('./solartower/index.js'), solarfarm: () => import('./solarfarm/index.js'), nuclear: () => import('./nuclear/index.js'), base: () => import('./base/index.js'),
  cave: () => import('./cave/index.js'), dam: () => import('./dam/index.js'), cliffs: () => import('./cliffs/index.js'), farms: () => import('./farms/index.js'), grandstand: () => import('./grandstand/index.js'),
  lines: () => import('./lines/index.js'), circuit_pits: () => import('./circuit_pits/index.js'),   // not areas: plan.js BESIDE
  hidden: () => import('./hidden_canyon/index.js'),   // nor is this
  town_streets: () => import('./town_streets/index.js'),   // nor is this
  lookout: () => import('./lookout/index.js'),   // nor is this
  ...Object.fromEntries(['goose_gate', 'goose_boat', 'goose_plane'].map((n) => [n, () => import('./gooseneck/index.js')])),   // nor these: the stops on the canyon road in the south-west
  loop_bridge: () => import('./loop_bridge/index.js'),   // nor is this
  circuit: () => import('./circuit/index.js'),   // nor is this: the race circuit's tar
  circuit_bridge: () => import('./circuit_bridge/index.js'),   // nor is this
  circuit_needle: () => import('./circuit_needle/index.js'),   // nor is this: the arch at the Needle, and the tower's light
  circuit_view: () => import('./circuit_view/index.js'),   // nor is this
  rim_notch: () => import('./rim_bridges/index.js'), rim_gap: () => import('./rim_bridges/index.js'),   // nor are these: the rim road's two bridges, in the plan once the rock has their seats
  drift: () => import('./drift/index.js'),   // nor is this: the drift track's tar, and what stands beside it
  drift_paddock: () => import('./drift_paddock/index.js'),   // nor is this
  drift_hall: () => import('./drift_hall/index.js'),   // nor is this: the hall in the cliff the drift track runs through, and its needle of rock
  garden: () => import('./garden/index.js'),   // nor is this: old panels, and what grows under them
  old_race: () => import('./old_race/index.js'), cinema: () => import('./cinema/index.js'), sand_sofa: () => import('./open_sand/index.js'), sand_letterbox: () => import('./open_sand/index.js'), sand_tree: () => import('./open_sand/index.js'), sand_fence: () => import('./open_sand/index.js'), sand_phone: () => import('./open_sand/index.js'),   // nor are these: what stands between the places
  ears: () => import('./ears/index.js'),   // nor is this: old ears of concrete in the mouth of the long canyon
  listening: () => import('./listening/index.js'),   // nor is this: two chairs at the shelf road's upper hairpin
  dishes: () => import('./dishes/index.js'), old_planes: () => import('./old_planes/index.js'),   // nor are these: two pieces of the narrow way
  cable_ferry: () => import('./cable_ferry/index.js'), north_arch: () => import('./north_arch/index.js'), north_pool: () => import('./north_arch/index.js'),   // nor these: stretches of the desert between the places
  mine: () => import('./mine/index.js'),   // nor is this: a stretch of the desert between the places
  breakers: () => import('./breakers/index.js'),   // nor is this: the breaker's yard by the drift track
  ...Object.fromEntries(['round_terraces', 'round_vaults'].map((n) => [n, () => import('./round/index.js')])),   // nor these: the hub's two kin by the river roads
  first_line: () => import('./first_line/index.js'),   // nor is this: the stakes that go straight at the tower of rock
  pendulum: () => import('./pendulum/index.js'),   // nor is this: the great tripod and what swings in it
  protos: () => import('./protos/index.js'),   // nor is this: the small round place behind the hub
  well: () => import('./well/index.js'),   // nor is this: the whole desert once more, small, in a pit
};
// the order they come in where the eye makes no difference (whatnext.js): what the hub's own cameras see first
export const ORDER = ['protos', 'dam', 'farms', 'solartower', 'grandstand', 'cliffs', 'solarfarm', 'lines', 'nuclear', 'cave', 'base', 'hidden', 'town_streets', 'lookout', 'goose_gate', 'goose_boat', 'goose_plane', 'loop_bridge', 'circuit_pits', 'circuit', 'circuit_bridge', 'circuit_needle', 'circuit_view', 'drift', 'drift_hall', 'drift_paddock', 'garden', 'old_race', 'cinema', 'sand_sofa', 'sand_letterbox', 'sand_tree', 'sand_fence', 'sand_phone', 'ears', 'listening', 'dishes', 'old_planes', 'cable_ferry', 'north_arch', 'north_pool', 'mine', 'breakers', 'round_terraces', 'round_vaults', 'first_line', 'pendulum', 'well', ...(RIM_BRIDGES ? Object.keys(RIM_PLACES) : [])];   // the circuit after its pits: it asks each frame whether they lay the tar along them

// near, far or neither, for a distance: `was` is what is shown now ('near' or 'far')
export function pickSide(dist, swap, was) { return dist < (was === 'near' ? swap * HYST : swap) ? 'near' : 'far'; }

// loadAreas({ ctx, parent, compile, order, modules, kit, onArea }) -> { done, areas, settled(), whole(), near(name, ask), nearAt(eye, ask), tick(dt, camera, seen), setSun(sun, soon), turning(), dispose(), info() }
//   compile(object, name)  makes an object's pipelines off-frame before it is shown, name: the place it is of; done resolves when every area is in or left out
//   setSun(sun, soon)   turns the areas that follow the sun: now, or with soon one a frame, in tick. turning(): is any still to be turned
//   arrive           arrive.js createArrivals: a place that is ready stands hidden until the eye does not see it come; left out, it is shown at once
//   next(names)      which of those still to be made is made next (whatnext.js); left out, they come in their order
//   wanted()         the names needed now, in lists, the first first (need.js). Left out, all of them. When none of those is left to make the loader rests, and
//   onRest()         is called; wake() has it look again. done resolves once EVERY place is in, so with wanted() perhaps never
//   stands(name)     the place is in, or was left out: nothing more of it is to come but its close version. resting(): nothing that is needed is still to be made
//   close(name)      is its close version to be ready, though the eye is not near it yet (need.js createByView); left out, only the eye asks
//   byHub()          do all eyes stay by the hub (byhub.js)? Asked as each place is made: then it is made without what only a nearer eye would see. whole(): somebody goes out into the land after all, and
//                    every place made so is made again, whole; the one that stands is there until the new one is
//   told(row)        once for each place, as it is shown: { name, begun, ready, shown, how }, s since the page opened (tell.js)
//   onArea(rec)      awaited when an area is ready, just before it is shown: the desert clears its plants from under it
export function loadAreas({ ctx, parent, compile, order = ORDER, modules = MODULES, kit = null, plan = { ...AREAS, ...BESIDE }, onArea = null, moves = MOVES, arrive = null, next = null, wanted = null, onRest = null, close = null, byHub = () => false, told = null }) {
  const areas = {}, failed = {}, pending = new Set();
  let closed = false;
  const fail = (name, e) => { if (closed) return; failed[name] = String(e && e.message || e); console.error(`the area "${name}" is left out: ${e && e.stack || e}`); };
  // compiled before it is in the scene: standing at its place, but where no frame draws it. What is hidden inside it for now (a level for another
  // distance, a crowd with nobody in it yet) is compiled with the rest: three passes hidden things by, and the first frame that shows one would build it
  const ready = async (rec, obj) => { const put = []; obj.visible = true; obj.updateMatrixWorld(true);
    if (obj.traverse) obj.traverse((o) => { if (o.isLOD) { put.push([o, 'autoUpdate', o.autoUpdate]); o.autoUpdate = false; } if (!o.visible) { put.push([o, 'visible', false]); o.visible = true; } });
    try { await compile(obj, rec.name); } finally { for (const [o, k, was] of put) o[k] = was; } };

  // each step runs whole, so each begins in a frame of its own (breathe): the end of one and the start of the next were one long frame.
  // Two halves. make: built, standing where it belongs, its shadows drawn. finish: its shaders built, then shown. Most of the second is waiting, so the next
  // places are made meanwhile (done, below), up to ctx.side() of them waiting, unless ctx.ahead() says that he moves; never sooner, for the kit draws the shadows of all it knows and a place half made does not stand yet
  const clock = () => performance.now() / 1000;
  const make = async (name) => { const begun = clock(); if (ctx.making) ctx.making(name);   // (for the record of long frames: whose work fell in one)
    const place = plan[name]; if (!place) throw new Error(`no such place in the plan`);
    const mod = await modules[name](); await ctx.breathe(); if (closed) return;
    if (typeof mod.build !== 'function') throw new Error('its index.js exports no build()');
    const few = byHub(), shades = [], r = await mod.build(ctx, place, few && kit ? kitFor(kit, shades) : kit);
    if (!r || !r.group || !r.group.isObject3D) throw new Error('build() returned no group');
    const shut = () => { if (closed && r.dispose) r.dispose(); return closed; };   // asked after every wait: the hub was closed meanwhile, and the area is freed
    await ctx.breathe(); if (shut()) return;
    const rec = { name, place, r, side: null, near: null, asked: false, swap: r.swap || place.swap, few, only: false, shades, begun };
    const g = r.group; g.name = g.name || `area-${name}`; g.position.set(place.x, place.y, place.z); g.rotation.set(0, yawOf(place), 0); g.updateMatrixWorld(true);
    if (few) { rec.only = !!rec.swap && !closeFor(middleOf(rec), rec.swap);   // its close version is never shown
      // out of the group, so that no shader of it is made, but it knows its place: its shadow is thrown by it
      if (rec.only) for (const { of, within } of r.closeUp || []) if (!closeFor(middleOf(rec), within)) { const at = of.parent; at.remove(of); of.parent = at; }
      thin(g); if (r.far) { r.far.updateMatrixWorld(true); thin(r.far); } }
    if (kit && kit.ready) { await kit.ready(); if (shut()) return; }   // standing where it belongs: its pictures in and its shadows drawn, before anything of it is seen
    if (rec.only) { thin(g, { empty: true }); if (r.far) thin(r.far, { empty: true }); }
    return { rec, g, shut }; };
  const finish = async ({ rec, g, shut }) => { const { name, r } = rec;
    if (shut()) return;
    try {
      await ready(rec, g);
      if (r.far) { g.add(r.far); await ready(rec, r.far); rec.side = 'far'; }
      if (r.near && typeof r.near !== 'function' && !(rec.only && r.far)) { g.add(r.near); await ready(rec, r.near); rec.near = r.near; r.near.visible = !r.far; rec.side = r.far ? 'far' : 'near'; }
    } catch (e) { if (r.dispose) r.dispose(); throw e; }
    await ctx.breathe(); if (shut()) return;
    if (onArea) { await onArea(rec); if (shut()) return; await ctx.breathe(); if (shut()) return; }
    if (r.setSun) { r.setSun(ctx.sun()); await ctx.breathe(); if (shut()) return; }   // last, so that the clock hardly moves between this and its place in the list setSun goes by
    const standsFrom = clock(), seen = (how = 'at once') => { if (r.shown) r.shown(); if (told) told({ name, begun: rec.begun, ready: standsFrom, shown: clock(), how }); };   // (the solar tower's: the plain one goes as it comes)
    // (hidden itself and not put into a group of its own: what the land hides is looked up by a piece's names all the way up, ../outside/seen.js)
    if (r.built) r.built();
    const old = areas[name];   // the same place, made for eyes by the hub: it goes in the moment this one is there
    parent.add(g); if (arrive && !old) { rec.hidden = true; g.visible = false; rec.show = (how = 'asked') => { if (!rec.hidden) return; rec.hidden = false; if (closed) return; g.visible = true; seen(how); }; arrive.wait({ ...ballOf(rec, ctx.THREE), near: rec.swap || 0, show: rec.show }); } else seen();
    areas[name] = rec; if (old) { old.r.group.removeFromParent(); if (old.r.dispose) try { old.r.dispose(); } catch (e) { console.error(`the area "${name}" was not freed: ${e && e.stack || e}`); } retire(old.shades); }
    if (rec.few && !byHub()) left.push(name);   // (somebody went out while it was made)
    if (ctx.others) ctx.others[name] = r; settle(rec, g);
    if (wish.delete(name) && typeof r.near === 'function' && !rec.asked) askNear(rec); if (wishAt) nearAt(wishAt, true);
  };
  // a ball round all of a place: the ground it stands on, and every shape whose own ball is known; or the one it gives itself (ball, in the world's metres), where its row stands elsewhere than it does
  const ballOf = ({ r, place: { footprint: f = {} } }, T) => { if (r.ball) return r.ball; const own = Math.max(f.r || 0, Math.hypot(f.w || 0, f.d || 0) / 2), c = new T.Vector3(f.cx || 0, 0, f.cz || 0).applyMatrix4(r.group.matrixWorld), at = new T.Vector3(); let far = own;
    r.group.traverse((o) => { const s = o.isInstancedMesh ? o.boundingSphere : o.isMesh && o.geometry ? o.geometry.boundingSphere : null; if (!s || !(s.radius >= 0)) return; at.copy(s.center).applyMatrix4(o.matrixWorld); const reach = at.distanceTo(c) + s.radius * o.matrixWorld.getMaxScaleOnAxis(); if (Number.isFinite(reach)) far = Math.max(far, reach); });
    return { x: c.x, y: c.y, z: c.z, r: far }; };
  const settle = (rec, o) => { if (!rec.r.tick) freeze(o); else if (moves[rec.name]) freezeBut(o, moves[rec.name]); };

  const askNear = (rec) => { rec.asked = true;
    const p = (async () => { try { const n = await rec.r.near(); if (closed || !n) return;
        n.removeFromParent(); n.parent = rec.r.group;   // it knows its place, but the group does not hold it yet: a frame drawn while it compiles would build the rest of it at once
        await ready(rec, n); await ctx.breathe(); if (closed) return; n.visible = false; rec.r.group.add(n); rec.near = n; if (rec.r.setSun) rec.r.setSun(ctx.sun());
        if (!rec.r.tick) stand(n); else if (moves[rec.name]) settle(rec, n); else sleeps(n); }   // under a frozen area it stands with it; in one that ticks it is frozen by the same rule as the rest, or sleeps while it is hidden
      catch (e) { rec.lost = true; fail(`${rec.name} (near)`, e); } finally { pending.delete(p); } })();
    pending.add(p); };
  // how an area's full version stands. null: no such area in the world; true: it is in, or the area has one version only; false: not in yet, and with
  // `ask` it is asked for now, wherever the eye stands (a camera about to cut there). It is still shown only inside `swap`
  const wish = new Set(); let wishAt = null;   // asked for before the place itself stood: made as soon as it does. The last eye asked for alone: a camera cuts to one place at a time
  const near = (name, ask = false) => { const rec = areas[name]; if (!rec) { if (failed[name] || !order.includes(name)) return null; if (ask) wish.add(name); return false; } if (rec.only || typeof rec.r.near !== 'function' || rec.near) return true; if (ask && !rec.asked) askNear(rec); return false; };

  // a place he has asked to be taken to does not wait for him to look away
  const bring = (name) => { const rec = areas[name]; if (rec && rec.show) rec.show(); return !!rec; };
  // are the close versions in of every place an eye at [x, y, z] would see one of? ask: those that are not are asked for now. One that could not be made is not waited for
  const nearAt = ([x, y, z], ask = false) => { let all = true; if (ask) wishAt = [x, y, z]; for (const name in areas) { const rec = areas[name]; if (rec.only || typeof rec.r.near !== 'function' || rec.near || rec.lost || eye.set(x, y, z).distanceTo(middleOf(rec)) >= rec.swap) continue; all = false; if (ask && !rec.asked) askNear(rec); } return all; };

  const left = [...order]; let rested = null, isIn = false;
  const pick = () => { for (const g of wanted ? wanted() : [left]) { const l = left.filter((n) => g.includes(n)); if (l.length) return next ? next(l) : l[0]; } return null; };
  const wake = () => { if (!rested || (!closed && pick() === null)) return; const go = rested; rested = null; isIn = false; go(); };
  let ended = false; const run = async () => { ended = false; const waiting = new Set(), all = () => Promise.all([...waiting]); while (left.length) { if (closed) break; if (ctx.ahead && !ctx.ahead()) await all();
    let name = pick(); if (name === null) { await all(); if (closed) break; name = pick(); }
    if (name === null) { isIn = true; await new Promise((r) => { rested = r; if (onRest) onRest(); }); continue; }
    left.splice(Math.max(0, left.indexOf(name)), 1); let made = null; try { made = await make(name); } catch (e) { fail(name, e); } while (!(ctx.together && ctx.together()) && waiting.size >= (ctx.side ? ctx.side() : 1)) await Promise.race(waiting); if (made) { const f = finish(made).catch((e) => fail(name, e)).then(() => { waiting.delete(f); }); waiting.add(f); } await ctx.breathe(); if (left.length && ctx.ahead && !ctx.ahead()) { await all(); if (ctx.between && !closed) await ctx.between(); } } await all(); isIn = true; ended = true; if (onRest && !closed) onRest(); };
  const whole = () => { const again = Object.keys(areas).filter((n) => areas[n].few && !left.includes(n)); if (!again.length || closed) return; left.push(...again); if (ended) { isIn = false; done = run(); } else wake(); };
  const mid = new ctx.THREE.Vector3(), eye = new ctx.THREE.Vector3(), middleOf = ({ r, place: { footprint: f } }) => mid.set(f.cx || 0, 0, f.cz || 0).applyMatrix4(r.group.matrixWorld);
  // in an idle shot no close version is asked for on the way: the shot had its own asked for before it began, and one more would appear in the middle of it
  const tick = (dt, camera, seen = camera) => {
    if (closed) return; if (toTurn.length) turn(toTurn.shift(), turnTo); eye.setFromMatrixPosition(camera.matrixWorld); const sun = ctx.sun();
    for (const name in areas) { const rec = areas[name], { r } = rec;
      const dist = eye.distanceTo(middleOf(rec)); rec.dist = dist;
      if (typeof r.near === 'function' && !rec.only && !rec.asked && seen === camera && (dist < rec.swap * AHEAD || (close && close(name)))) askNear(rec);
      if (r.far || r.near) { let side = pickSide(dist, rec.swap, rec.side); if (side === 'near' && !rec.near) side = 'far'; if (side === 'far' && !r.far) side = rec.near ? 'near' : 'far';
        rec.side = side; if (r.far) r.far.visible = side === 'far'; if (rec.near) rec.near.visible = side === 'near'; }
      if (rec.hidden) r.group.visible = true;   // (its tick finds it as it knows it, and may put it away itself)
      if (r.tick && !rec.dead) { try { r.tick(dt, { camera, seen, dist, sun }); } catch (e) { rec.dead = true; console.error(`the area "${name}" stopped moving: ${e && e.stack || e}`); } }
      if (rec.hidden) r.group.visible = false; } };
  const settled = async () => { await done; while (pending.size) await Promise.all([...pending]); };
  // one area alone may take a few ms (ten thousand mirrors), so for a step of the running clock each is turned in a frame of its own
  let toTurn = [], turnTo = null; const turn = (name, sun) => { const { r } = areas[name]; try { r.setSun(sun); if (!r.tick) stand(r.group); } catch (e) { console.error(`the area "${name}" could not follow the sun: ${e && e.stack || e}`); } };
  const setSun = (sun, soon = false) => { const all = Object.keys(areas).filter((n) => areas[n].r.setSun); toTurn = soon ? all : []; turnTo = sun; if (!soon) for (const name of all) turn(name, sun); };
  const turning = () => toTurn.length > 0;
  const dispose = () => { closed = true; wake(); for (const name in areas) { const { r } = areas[name]; r.group.removeFromParent(); if (r.dispose) try { r.dispose(); } catch (e) { console.error(`the area "${name}" was not freed: ${e && e.stack || e}`); } delete areas[name]; } };
  const info = () => ({ failed: { ...failed }, areas: Object.fromEntries(Object.entries(areas).map(([n, a]) => [n, { side: a.side, near: !!a.near, ...(a.few ? { few: true } : {}), dist: a.dist && Math.round(a.dist), ...(a.r.stats || {}) }])) });
  let done = run();
  return { get done() { return done; }, areas, settled, whole, wake, resting: () => isIn, stands: (name) => !!areas[name] || name in failed, near, nearAt, bring, tick, setSun, turning, dispose, info };
}
