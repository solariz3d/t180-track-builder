// app/home/world/themes/turbine.js (L361 O; the chair's orders 00:50Z and 00:52Z): THE TURBINE FX of the Reflection Point (reflection.js). His 18:48:
// "gosh, we NEED to make our own turbine FX but have it so beauitful, we have something from black box we can use as reference, it could be like always
// slightly on u know, but then randomlly boost when the car would be doing a straight". His 18:51: "you have to be wary of how each t-180s turbine is
// modeled to get it right".
//
// WHERE (his 18:51): each car's own extension/car_coordinates.lua, read at run time from his AC folder (world.rs world_read admits that one file; nothing
// of it is shipped). The T-180s are each built differently: a single rear turbine with 1, 2 or 3 nozzles in exhausts.rear, a dual (exhausts.left and
// .right), a turboshaft with a front turbine as well, and one whose exhaust group is empty. The rule is the mod's own (its graphics.lua spawns one
// plume per position in every exhausts group, along that group's turbine's `direction`): one plume per nozzle in every exhausts group, pointed along
// turbines[group].direction, else the car's -Z; with no nozzle at all, one at each turbine's position. A car whose file cannot be read has none
// (nothing guessed, so nothing floats). Each plume is scaled and tinted by the car's own flame{} (color, afterburnerColor, size, temperature and
// intensity, each at idle and at afterburner).
//
// THE LOOK: Black Box's afterburner, the look he confirmed on 07-23 (blackbox ui/lightfx.js drawThruster): a thin white-hot core with shock diamonds
// drifting aft, a soft outer glow in the car's colour, a wobble growing toward the tip, combustion flicker, a SHORT girthy burst (0.32 + 0.78 x level m
// at size 2.75). Taken as ideas, not code, with two from the mod's plume (its afterburner_plume.lua): the heat falls along the jet as a power of the
// distance left, and a noise flows down it. Here each nozzle is ONE instanced sprite (Sprite.count), its particles placed by the GPU from the instance
// index, so a frame costs the CPU a few uniforms. Additive and unlit; saturated, so MIRROR's feedback (mirror.js feedback) carries it in the trail; a
// mirrored copy stands under the water as the car's twin does. (There is no bloom in this world: reflection.js's header, bloom off in C.)
//
// THE DRIVE (his 18:48; the chair's numbers): always slightly on (IDLE); once the shown car's turn |omega| has stayed under OMEGA_STRAIGHT for
// STRAIGHT_S, ONE draw per straight boosts it with chance CHANCE: up to full over RAMP_S, held HOLD_S (a draw in its range), down over FALL_S. The
// straight ending (a turn, a drag) ends the boost. The wander's spells (reflection.js baseTurn) make the straights; the draws are seeded, the same
// every run.
//
//   readCoords(text) -> { type, turbines: { <name>: { position, direction } }, exhausts: { <name>: [[x, y, z], ...] }, flame }   (pure; throws on no text)
//   nozzlesOf(coords) -> [{ group, p: [x, y, z], d: [x, y, z] (unit), fallback }]                                               (pure)
//   lookOf(flame) -> { c0, c1, tip0, tip1 (the mouth's and the tip's colours, idle and boost, brightest channel 1), heat0, heat1, bright0, bright1, size }                                                           (pure; flame may be null)
//   createBoost({ rnd, ...BOOST }) -> { step(dt, omega) -> level, force(), state() }                                              (pure)
//   turbinePiece({ THREE, TSL, uT, readCoords: (id) -> Promise<ArrayBuffer>, presOf: (i) -> uniform, W })
//     -> { wear(sl, group), tick(dt, slots, at), info(), force(), dispose() }

export const IDLE = 0.2;
export const BOOST = { omegaStraight: 0.06, straightS: 0.7, chance: 0.85, rampS: 0.3, holdS: [1.5, 3], fallS: 0.6 };
export const REAR = [0, 0, -1];
const KC = 32, KG = 22;   // particles a nozzle: the core, the glow (Black Box's counts)
const SIZE_REF = 2.75;    // the flame size the Black Box length is set at (the middle of his cars' 2 to 3.5)

// ---- the file: a Lua table constructor's subset (tables, key = value, vec3(), rgb(), rgbm(), numbers, strings, true/false/nil, comments) ----
function tokens(src) {
  const s = src.replace(/--\[(=*)\[[\s\S]*?\]\1\]/g, ' ').replace(/--[^\n]*/g, ' '), out = [], re = /\s*(?:([A-Za-z_][A-Za-z0-9_]*)|(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\S))/gy;
  let m; while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (m[1]) out.push({ k: 'id', v: m[1] }); else if (m[2]) out.push({ k: 'num', v: +m[2] }); else if (m[3]) out.push({ k: 'str', v: m[3].slice(1, -1) }); else if (m[4]) out.push({ k: 'p', v: m[4] }); }
  return out;
}
function valueAt(T, i) {   // -> [value, next index]; undefined for anything this subset does not read
  const t = T[i]; if (!t) return [undefined, i];
  if (t.k === 'p' && t.v === '-' && T[i + 1] && T[i + 1].k === 'num') return [-T[i + 1].v, i + 2];
  if (t.k === 'num' || t.k === 'str') return [t.v, i + 1];
  if (t.k === 'id' && (t.v === 'true' || t.v === 'false')) return [t.v === 'true', i + 1];
  if (t.k === 'id' && t.v === 'nil') return [null, i + 1];
  if (t.k === 'id' && T[i + 1] && T[i + 1].v === '(') {   // vec3(...), rgb(...), rgbm(...): its numbers
    const args = []; let j = i + 2;
    while (T[j] && T[j].v !== ')') { const [v, n] = valueAt(T, j); args.push(v); j = n; if (T[j] && T[j].v === ',') j++; else if (!T[j] || T[j].v !== ')') return [undefined, skip(T, i)]; }
    return [{ fn: t.v, args }, j + 1];
  }
  if (t.k === 'p' && t.v === '{') {
    const arr = [], map = {}; let j = i + 1, keyed = false;
    while (T[j] && T[j].v !== '}') {
      if (T[j].k === 'id' && T[j + 1] && T[j + 1].v === '=') { const [v, n] = valueAt(T, j + 2); map[T[j].v] = v; keyed = true; j = n; }
      else if (T[j].v === '[') { const [k, n] = valueAt(T, j + 1); const [v, n2] = valueAt(T, n + 2); if (k !== undefined) map[k] = v; keyed = true; j = n2; }
      else { const [v, n] = valueAt(T, j); if (n === j) return [undefined, skip(T, i)]; arr.push(v); j = n; }
      if (T[j] && (T[j].v === ',' || T[j].v === ';')) j++;
    }
    return [keyed ? Object.assign(map, arr.length ? { '': arr } : {}) : arr, j + 1];
  }
  return [undefined, i + 1];
}
function skip(T, i) { let d = 0, j = i; for (; j < T.length; j++) { if (T[j].v === '{' || T[j].v === '(') d++; else if (T[j].v === '}' || T[j].v === ')') { d--; if (d <= 0) return j + 1; } } return j; }
const vec = (v) => (v && v.fn && /^vec3$/i.test(v.fn) && v.args.length === 3 && v.args.every(Number.isFinite) ? v.args.slice() : null);
const col = (v) => (v && v.fn && /^rgbm?$/i.test(v.fn) && v.args.length >= 3 && v.args.every(Number.isFinite) ? v.args.slice(0, 3).map((c) => c * (v.args.length > 3 ? v.args[3] : 1)) : null);
const num = (v, d) => (Number.isFinite(v) ? v : d);

export function readCoords(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('TURBINE: no car_coordinates text');
  const T = tokens(text), at = (name) => { for (let i = 0; i + 1 < T.length; i++) if (T[i].k === 'id' && T[i].v === name && T[i + 1].v === '=') return valueAt(T, i + 2)[0]; return undefined; };
  const turbines = {}, exhausts = {}, tb = at('turbines'), ex = at('exhausts'), fl = at('flame');
  if (tb && typeof tb === 'object' && !Array.isArray(tb)) for (const [name, t] of Object.entries(tb)) if (t && typeof t === 'object') turbines[name] = { position: vec(t.position), direction: vec(t.direction) };
  if (ex && typeof ex === 'object' && !Array.isArray(ex)) for (const [name, g] of Object.entries(ex)) exhausts[name] = Array.isArray(g) ? g.map(vec).filter(Boolean) : [];
  let flame = null;
  if (fl && typeof fl === 'object' && !Array.isArray(fl)) flame = { color: col(fl.color), afterburnerColor: col(fl.afterburnerColor), size: num(fl.size, null), temperatureMultiplier: num(fl.temperatureMultiplier, null),
    afterburnerTemperatureMultiplier: num(fl.afterburnerTemperatureMultiplier, null), intensity: num(fl.intensity, null), afterburnerIntensity: num(fl.afterburnerIntensity, null) };
  const type = at('turbojetType');
  return { type: typeof type === 'string' ? type : null, turbines, exhausts, flame };
}

const unit = (d) => { const l = d ? Math.hypot(d[0], d[1], d[2]) : 0; return l > 1e-6 ? d.map((x) => x / l) : null; };
export function nozzlesOf(c) {
  const dirOf = (name) => unit(c.turbines[name] && c.turbines[name].direction) || REAR.slice(), out = [];
  for (const [group, list] of Object.entries(c.exhausts || {})) for (const p of list) out.push({ group, p: p.slice(), d: dirOf(group), fallback: false });
  if (!out.length) for (const [group, t] of Object.entries(c.turbines || {})) if (t.position) out.push({ group, p: t.position.slice(), d: dirOf(group), fallback: true });
  return out;
}

// the flame's temperature multiplier (his cars: 0.95 to 10) as how white the core runs, 0..1, on a log scale; its intensity as a brightness about 1
const heatOf = (m) => Math.min(1, Math.max(0.15, Math.log2(1 + Math.max(0, m)) / Math.log2(11)));
const DEF = { color: [0.14, 0.46, 1.0], afterburnerColor: [0.55, 0.75, 1.0], size: SIZE_REF, temperatureMultiplier: 4, afterburnerTemperatureMultiplier: 6, intensity: 0.75, afterburnerIntensity: 1 };   // Black Box's blue
// a blackbody's colour at T kelvin, brightest channel 1 (Tanner Helland's fit, 1000 to 40000 K). The mod's plume is its flame colour times the blackbody at
// TEMP_K x the temperature multiplier, cooling along the jet (afterburner_plume.lua: tempK 2500, T falls as a power of the distance left): so a pale
// flame colour on a hot engine burns blue-white, on a cool one orange
export const TEMP_K = 2500, TIP_COOL = 0.45;
export function blackbody(T) {
  const k = Number.isFinite(T) ? Math.min(400, Math.max(10, T / 100)) : 10, c = (x) => Math.min(255, Math.max(0, x)) / 255;
  const r = k <= 66 ? 1 : c(329.698727446 * Math.pow(k - 60, -0.1332047592));
  const g = k <= 66 ? c(99.4708025861 * Math.log(k) - 161.1195681661) : c(288.1221695283 * Math.pow(k - 60, -0.0755148492));
  const b = k >= 66 ? 1 : k <= 19 ? 0 : c(138.5177312231 * Math.log(k - 10) - 305.0447927307);
  const m = Math.max(r, g, b); return [r / m, g / m, b / m];
}
export function lookOf(flame) {
  const f = (k) => (flame && flame[k] != null ? flame[k] : DEF[k]);
  const tint = (col, mul, cool) => { const bb = blackbody(TEMP_K * Math.max(0.05, mul) * cool), c = col.map((x, i) => Math.max(0, x) * bb[i]), m = Math.max(...c, 1e-6); return c.map((x) => x / m); };
  const m0 = f('temperatureMultiplier'), m1 = f('afterburnerTemperatureMultiplier');
  return { c0: tint(f('color'), m0, 1), c1: tint(f('afterburnerColor'), m1, 1), tip0: tint(f('color'), m0, TIP_COOL), tip1: tint(f('afterburnerColor'), m1, TIP_COOL), heat0: heatOf(f('temperatureMultiplier')), heat1: heatOf(f('afterburnerTemperatureMultiplier')),
    bright0: f('intensity') / 0.75, bright1: f('afterburnerIntensity') / 0.75, size: Math.min(2, Math.max(0.5, f('size') / SIZE_REF)) };
}

const sst = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export function createBoost({ rnd, omegaStraight = BOOST.omegaStraight, straightS = BOOST.straightS, chance = BOOST.chance, rampS = BOOST.rampS, holdS = BOOST.holdS, fallS = BOOST.fallS, idle = IDLE } = {}) {
  if (typeof rnd !== 'function') throw new Error('TURBINE: createBoost needs rnd');
  let straight = 0, drawn = false, phase = 'idle', t = 0, hold = 0, level = idle, top = idle, fired = 0;
  const fire = () => { phase = 'ramp'; t = 0; hold = holdS[0] + (holdS[1] - holdS[0]) * rnd(); fired++; };
  return {
    step(dt, omega) {
      if (!(dt > 0)) return level;
      const isStraight = Math.abs(omega) <= omegaStraight;
      if (isStraight) straight += dt; else { straight = 0; drawn = false; }
      if (phase === 'idle' && isStraight && !drawn && straight >= straightS) { drawn = true; if (rnd() < chance) fire(); }
      if ((phase === 'ramp' || phase === 'hold') && !isStraight) { phase = 'fall'; t = 0; top = level; }
      t += dt;
      if (phase === 'ramp') { level = idle + (1 - idle) * sst(t / rampS); if (t >= rampS) { phase = 'hold'; t = 0; level = 1; } }
      else if (phase === 'hold') { level = 1; if (t >= hold) { phase = 'fall'; t = 0; top = 1; } }
      else if (phase === 'fall') { level = top - (top - idle) * sst(t / fallS); if (t >= fallS) { phase = 'idle'; level = idle; } }
      return level;
    },
    force() { if (phase === 'idle') fire(); },
    state: () => ({ phase, level: +level.toFixed(3), straight: +straight.toFixed(2), fired }),
  };
}

export function turbinePiece({ THREE, TSL, uT, readCoords: readFile, presOf, W }) {
  const { Fn, uniform, float, vec2, vec3, vec4, mrt, instanceIndex, select, sin, cos, pow, min, max, mix, smoothstep, length, mx_noise_float, uv, varying } = TSL;
  if (typeof readFile !== 'function') throw new Error('TURBINE: no readCoords given');
  const byId = new Map();   // car id -> Promise<coords | null>, one read a car for the session
  const rec = new Map();    // slot index -> { id, group, up, dn, sprites, mat, u, nozzles, boost, lastAngle, level }
  const mats = new Set();
  let seed = 0x6a1d3b5;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const coordsOf = (id) => {
    if (!byId.has(id)) byId.set(id, Promise.resolve().then(() => readFile(id)).then((buf) => readCoords(new TextDecoder().decode(new Uint8Array(buf))))
      .catch((e) => { console.warn(`TURBINE: no turbines for a car: ${(e && e.message) || e}`); return null; }));
    return byId.get(id);
  };

  // one material a car: its look in uniforms, its level and presence read each frame
  function material(look, pres) {
    const u = { level: uniform(IDLE), c0: uniform(new THREE.Color(...look.c0)), c1: uniform(new THREE.Color(...look.c1)), tip0: uniform(new THREE.Color(...look.tip0)), tip1: uniform(new THREE.Color(...look.tip1)), heat0: uniform(look.heat0), heat1: uniform(look.heat1),
      b0: uniform(look.bright0), b1: uniform(look.bright1), size: uniform(look.size) };
    // premultiplied: each particle adds its light AND covers a little of what is behind it (the glow more than the core), so the flame's colour reads on
    // this world's pale ground, where light added to near-white is lost; the core, which covers little, still adds to white-hot
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
    const L = u.level, ab = smoothstep(IDLE, 1, L), T = uT;
    const i = float(instanceIndex), core = i.lessThan(KC), t = select(core, i.div(KC - 1), i.sub(KC).div(KG - 1)).clamp(0, 1), k = select(core, i, i.sub(KC));
    const sz = u.size, len = float(0.32).add(L.mul(0.78)).mul(sz), rs = sz.sqrt();
    const flick = float(0.86).add(sin(T.mul(50)).mul(0.14)).add(sin(T.mul(17)).mul(0.06));
    const sd = select(core, k.mul(0.7), k.mul(0.9).add(100));
    // the wobble, growing toward the tip, swirling in the plane across the jet (Black Box's push())
    const jit = select(core, float(0.014).add(t.mul(t).mul(0.09)), float(0.02).add(t.mul(t).mul(0.12))).mul(float(0.6).add(L.mul(0.4))).mul(rs);
    const ang = T.mul(11).add(sd.mul(2.3)), wob = jit.mul(sin(t.mul(9).add(T.mul(20)).add(sd)));
    m.positionNode = vec3(cos(ang).mul(wob), sin(ang).mul(wob), t.mul(len));
    // the belly: narrow at the mouth (so the housing is not washed), fattest just aft, tapering
    const rc = float(0.11).mul(float(0.3).add(min(1, t.mul(4.5)).mul(0.7))).mul(float(1).sub(t.mul(0.55))).add(0.01).mul(float(0.85).add(L.mul(0.35)));
    const rg = float(0.2).mul(float(0.32).add(min(1, t.mul(3.8)).mul(0.68))).mul(float(1).sub(t.mul(0.45))).add(0.018).mul(float(0.75).add(L.mul(0.45)));
    m.scaleNode = select(core, rc, rg).mul(rs).mul(2);
    // brightness: the core hot at the mouth and pulsing at the shock diamonds drifting aft; the glow softer; the flow's noise down the jet
    const shock = float(1).add(pow(max(0, sin(t.mul(13).sub(T.mul(20)))), 6).mul(0.55));
    const flow = float(1).add(mx_noise_float(vec3(t.mul(3).sub(T.mul(6)), sd.mul(0.37), 0)).mul(0.15));
    const bright = mix(u.b0, u.b1, ab), presence = pres;
    const b = select(core, float(1).sub(pow(t, 1.25)).mul(shock).mul(1.15), float(1).sub(t).mul(float(0.45).add(ab.mul(0.5)))).mul(float(0.45).add(L.mul(0.55))).mul(flick).mul(flow).mul(bright).mul(presence);   // idle still shows
    const heatAlong = mix(u.heat0, u.heat1, ab).mul(pow(float(1).sub(t), 0.8));   // the heat falls along the jet (the mod's fadePower idea)
    const vB = varying(b), vHot = varying(select(core, heatAlong, heatAlong.mul(0.35))), vCore = varying(select(core, float(1), float(0))), vT = varying(t);
    // the sprite: a soft disc; its colour from the car's flame (deepened at the edge) to white-hot where it is dense and hot
    m.colorNode = Fn(() => {
      const r = length(uv().sub(0.5)).mul(2), a = pow(smoothstep(1, 0, r), 1.8).mul(vB);
      const c = mix(mix(u.c0, u.c1, ab), mix(u.tip0, u.tip1, ab), vT), edge = c.mul(c).mul(c), hot = mix(c, vec3(0.92, 0.97, 1.0), vHot.clamp(0, 1));
      const rgb = mix(edge, hot, a.clamp(0, 1)).mul(float(0.9).add(L.mul(0.8))), cover = a.mul(mix(0.85, 0.35, vCore)).clamp(0, 0.9);
      return vec4(rgb.mul(a.clamp(0, 1.5)).mul(mix(1, 1.6, vCore)), cover);
    })();
    // the scene pass also writes normal, metalrough and refl (world.js scenePass.setMRT); a glow is no surface, so it writes nothing there: alpha 0
    // adds nothing under additive blending, where the pass's own outputs would add a made-up normal into the normal buffer under every plume
    m.mrtNode = mrt({ normal: vec4(0, 0, 0, 0), metalrough: vec4(0, 0, 0, 0), refl: vec4(0, 0, 0, 0) });
    mats.add(m);
    return { m, u };
  }

  const Z = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3();
  function build(r, sl, coords) {
    const nozzles = nozzlesOf(coords);
    r.nozzles = nozzles; if (!nozzles.length) return;
    const { m, u } = material(lookOf(coords.flame), presOf(sl.i)); r.mat = m; r.u = u;
    // two holders in the slot's turn, standing where the car group stands (world.js walks the car group's own children, so nothing is added to it):
    // the plume, and its image under the water (the twin's rule, reflection.js wear)
    r.up = new THREE.Group(); r.dn = new THREE.Group(); const mirror = new THREE.Group(); mirror.scale.y = -1; mirror.add(r.dn);
    for (const n of nozzles) for (const holder of [r.up, r.dn]) {
      const s = new THREE.Sprite(m); s.count = KC + KG; s.frustumCulled = false; s.renderOrder = 12;
      s.position.set(n.p[0], n.p[1], n.p[2]); s.quaternion.setFromUnitVectors(Z, D.set(n.d[0], n.d[1], n.d[2])); holder.add(s); r.sprites.push(s); }
    sl.turn.add(r.up); sl.turn.add(mirror); r.mirror = mirror;
    sync(r);
  }
  function unbuild(r) { if (r.up) r.up.removeFromParent(); if (r.mirror) r.mirror.removeFromParent(); if (r.mat) { r.mat.dispose(); mats.delete(r.mat); } r.up = r.dn = r.mirror = r.mat = r.u = null; r.sprites = []; }
  function sync(r) { if (!r.up || !r.group) return; r.up.position.copy(r.group.position); r.dn.position.copy(r.group.position); r.up.visible = r.mirror.visible = r.group.visible && !!r.group.parent; }

  function wear(sl, group) {
    const id = sl.placedId || (sl.car && sl.car.id); if (!id || !group) return;
    let r = rec.get(sl.i);
    if (r && r.id === id) { r.group = group; sync(r); return; }   // a new skin of the same car: the same nozzles
    if (r) unbuild(r);
    r = { id, group, sprites: [], nozzles: null, boost: createBoost({ rnd }), lastAngle: null, level: IDLE }; rec.set(sl.i, r);
    coordsOf(id).then((c) => { if (rec.get(sl.i) !== r || !c) { if (rec.get(sl.i) === r) r.nozzles = []; return; } build(r, sl, c); });
  }
  // each frame: every car's holders follow its group; the shown car's turn drives its boost, the others idle. `at` is the car shown, or a list of the
  // live cars (L361 two sets: a car being left in a flight goes on with its own boost, never dropped to idle under the camera)
  function tick(dt, slots, at) {
    const live = Array.isArray(at) ? at : [at];
    for (const [i, r] of rec) {
      sync(r); if (!r.u) continue;
      const sl = slots[i];
      if (live.includes(i) && sl) { const a = sl.angle, w = r.lastAngle === null || !(dt > 0) ? 0 : (a - r.lastAngle) / dt; r.lastAngle = a; r.level = r.boost.step(dt, w); }
      else { r.lastAngle = null; r.level = IDLE; }
      r.u.level.value = r.level;
    }
  }
  const info = () => ({ cars: rec.size, read: [...rec.values()].filter((r) => r.nozzles !== null).length, nozzles: [...rec.values()].map((r) => (r.nozzles ? r.nozzles.length : null)),
    fallback: [...rec.values()].filter((r) => r.nozzles && r.nozzles.some((n) => n.fallback)).length, levels: [...rec.entries()].map(([i, r]) => [i, +r.level.toFixed(3)]) });
  const api = { wear, tick, info, rec,
    force: (i) => { const r = rec.get(i); if (r) r.boost.force(); },
    state: (i) => { const r = rec.get(i); return r ? r.boost.state() : null; },
    dispose() { for (const r of rec.values()) unbuild(r); rec.clear(); for (const m of mats) m.dispose(); mats.clear(); } };
  if (W) W.turbine = api;
  return api;
}
