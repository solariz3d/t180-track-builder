// app/home/world/themes/turbine.js (L361 O; the chair's orders 00:50Z and 00:52Z): THE TURBINE FX of the Reflection Point (reflection.js). His 18:48:
// "gosh, we NEED to make our own turbine FX but have it so beauitful, we have something from black box we can use as reference, it could be like always
// slightly on u know, but then randomlly boost when the car would be doing a straight". His 18:51: "you have to be wary of how each t-180s turbine is
// modeled to get it right".
//
// WHERE (his 18:51): each car's own extension/car_coordinates.lua, read at run time from his AC folder (world.rs world_read admits that one file; nothing
// of it is shipped). The T-180s are each built differently: a single rear turbine with 1, 2 or 3 nozzles in exhausts.rear, a dual (exhausts.left and
// .right), a turboshaft with a front turbine as well, and one whose exhaust group is empty. The rule is the mod's own (its graphics.lua spawns one
// plume per position in every exhausts group, along that group's turbine's `direction`): one plume per nozzle in every exhausts group, pointed along
// turbines[group].direction, else the car's -Z; with no nozzle at all, one at each turbine's position. A car with neither, or whose file cannot be
// read, had none (nothing guessed); since L361 glow it has one at its body's rear (below). Each plume is scaled and tinted by the car's own flame{} (color, afterburnerColor, size, temperature and
// intensity, each at idle and at afterburner).
//
// THE LOOK: Black Box's afterburner, the look he confirmed on 07-23 (blackbox ui/lightfx.js drawThruster): a thin white-hot core with shock diamonds
// drifting aft, a soft outer glow in the car's colour, a wobble growing toward the tip, combustion flicker, a SHORT girthy burst (0.32 + 0.78 x level m
// at size 2.75). Taken as ideas, not code, with two from the mod's plume (its afterburner_plume.lua): the heat falls along the jet as a power of the
// distance left, and a noise flows down it. Here each nozzle is ONE instanced sprite (Sprite.count), its particles placed by the GPU from the instance
// index, so a frame costs the CPU a few uniforms. Additive and unlit; saturated, so MIRROR's feedback (mirror.js feedback) carries it in the trail; a
// mirrored copy stands under the water as the car's twin does. (There is no bloom in this world: reflection.js's header, bloom off in C.)
//
// L361 glow (E; his 07:02, 12-13: "the turbine for each car needs to be more luminesce and vibrant"): the core runs past 1 (CORE_HDR, which the
// output's ACES takes to white-hot); each colour is pushed from its own grey (vivid, SAT); a third set of particles, the halo (KH), is the bloom: wide,
// soft, the car's vivid colour, covering a little of the pale haze behind it so the colour reads on it, with no post pass (C's bloom stays off, and
// the frame's budget); the flicker is a heat flicker, the whole jet's and each particle's own, from noise, with a shimmer across the jet. And every
// car has a plume: a car whose file names no nozzle and no turbine position, or cannot be read, gets one at its body's rear (bodyNozzle, BODY_Y), and a plume placed at a turbine's position, inside the body, moves back to the rear face (toRearFace).
//
// L362 outlets (E; his 17:18, 12-13): a car whose file gives only a turbine position but names a turbineDamageGlowMesh that is OUTLET_MIN or more open
// mouths (one car's 8 deck outlets) fires from each mouth instead, up and back, each jet at OUTLET_SIZE (outletsOf, below).
//
// THE DRIVE (his 18:48; the chair's numbers): always slightly on (IDLE); once the shown car's turn |omega| has stayed under OMEGA_STRAIGHT for
// STRAIGHT_S, ONE draw per straight boosts it with chance CHANCE: up to full over RAMP_S, held HOLD_S (a draw in its range), down over FALL_S. The
// straight ending (a turn, a drag) ends the boost. The wander's spells (reflection.js baseTurn) make the straights; the draws are seeded, the same
// every run.
//
//   readCoords(text) -> { type, turbines: { <name>: { position, direction } }, exhausts: { <name>: [[x, y, z], ...] }, flame, glowMesh }   (pure; throws on no text)
//   nozzlesOf(coords) -> [{ group, p: [x, y, z], d: [x, y, z] (unit), fallback }]                                               (pure)
//   bodyNozzle({ lo, hi }) -> { group: 'body', p, d: REAR, fallback: 'body' } | null                                            (pure; L361 glow)
//   vivid(rgb, s = SAT) -> rgb pushed from its grey, brightest channel 1                                                         (pure; L361 glow)
//   toRearFace(nozzle, { lo, hi }) -> the nozzle, a turbine-position one moved back to the rear face                             (pure; L361 glow)
//   outletsOf(positions, indices, i0, ni) -> [{ group: 'outlet', p, d (unit), r, fallback: 'outlet' }], a mesh's open mouths, one a piece  (pure; L362 outlets)
//   lookOf(flame) -> { c0, c1, tip0, tip1 (the mouth's and the tip's colours, idle and boost, brightest channel 1), heat0, heat1, bright0, bright1, size }                                                           (pure; flame may be null)
//   createBoost({ rnd, ...BOOST }) -> { step(dt, omega) -> level, force(), state() }                                              (pure)
//   turbinePiece({ THREE, TSL, uT, readCoords: (id) -> Promise<ArrayBuffer>, presOf: (i) -> uniform, W })
//     -> { wear(sl, group), tick(dt, slots, at), info(), force(), dispose() }

export const IDLE = 0.2;
export const BOOST = { omegaStraight: 0.06, straightS: 0.7, chance: 0.85, rampS: 0.3, holdS: [1.5, 3], fallS: 0.6 };
export const REAR = [0, 0, -1];
const KC = 32, KG = 22;   // particles a nozzle: the core, the glow (Black Box's counts)
const KH = 8;             // L361 glow: and the halo's
const SIZE_REF = 2.75;    // the flame size the Black Box length is set at (the middle of his cars' 2 to 3.5)
export const SAT = 2.0, CORE_HDR = 5.0;   // L361 glow: each colour pushed from its own grey by SAT; the core's light at full, over 1
export const OUTLET_BACK = 1.0, OUTLET_SIZE = 0.5, OUTLET_MIN = 2;   // L362 outlets: an outlet fires along its mouth's own normal bent back by OUTLET_BACK (1: 45 deg up-and-back), its plume at OUTLET_SIZE of the car's, and a glow mesh makes outlets only with OUTLET_MIN mouths or more
export const BODY_Y = 0.6, BODY_IN = 0.05;   // L361 glow: a body nozzle's height as a share of the body's (0.6: the median of the seven bench cars that name theirs, 0.40 to 0.74), and how far inside its rear face (m)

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
  // the cars from v0.13 on have a plume block in its place: a colour of its own or the heat it burns at, and how wide it leaves the nozzle
  const pl = at('plume'); if (!flame && pl && typeof pl === 'object' && !Array.isArray(pl)) flame = { own: col(pl.color), tempK: num(pl.tempK, TEMP_K), radius: num(pl.radiusChoke, PLUME_R) };
  const type = at('turbojetType'), glow = at('turbineDamageGlowMesh');
  return { type: typeof type === 'string' ? type : null, turbines, exhausts, flame, glowMesh: typeof glow === 'string' && glow ? glow : null };   // L362 outlets: glowMesh
}

const unit = (d) => { const l = d ? Math.hypot(d[0], d[1], d[2]) : 0; return l > 1e-6 ? d.map((x) => x / l) : null; };
export function nozzlesOf(c) {
  const dirOf = (name) => unit(c.turbines[name] && c.turbines[name].direction) || REAR.slice(), out = [];
  for (const [group, list] of Object.entries(c.exhausts || {})) for (const p of list) out.push({ group, p: p.slice(), d: dirOf(group), fallback: false });
  if (!out.length) for (const [group, t] of Object.entries(c.turbines || {})) if (t.position) out.push({ group, p: t.position.slice(), d: dirOf(group), fallback: true });
  return out;
}
// L361 glow: the plume of a car with no nozzle and no turbine position (or no file): one at the middle of its body's rear face, BODY_Y up it, along -Z.
// box: the body's { lo: [x, y, z], hi: [x, y, z] } in the car group's own frame; null when it has no extent
export function bodyNozzle(box) {
  if (!box || !box.lo || !box.hi || ![...box.lo, ...box.hi].every(Number.isFinite) || box.hi[1] <= box.lo[1] || box.hi[2] <= box.lo[2]) return null;
  return { group: 'body', p: [(box.lo[0] + box.hi[0]) / 2, box.lo[1] + BODY_Y * (box.hi[1] - box.lo[1]), box.lo[2] + BODY_IN], d: REAR.slice(), fallback: 'body' };
}
// L361 glow: a turbine's position is the engine, inside the body (one bench car's stands 1.59 m in from its rear, so its plume never showed). A nozzle
// taken from one (fallback true) and pointing aft is moved back along -Z to BODY_IN inside the rear face; every other nozzle is left as read
export function toRearFace(n, box) {
  if (!n || n.fallback !== true || !(n.d[2] < -0.9) || !box || !box.lo || !Number.isFinite(box.lo[2]) || n.p[2] <= box.lo[2] + BODY_IN) return n;
  return { ...n, p: [n.p[0], n.p[1], box.lo[2] + BODY_IN] };
}
// L362 outlets (his 17:18, 12-13: one car's turbine is its 8 outlets on top of the back, which "shoot fire from the top of the car towards the back"; its
// plume came "out of the brake light"). That car's file names no nozzle (its exhausts are commented out) but names its turbineDamageGlowMesh, and that
// mesh is the outlets: 8 separate funnels through the deck. outletsOf takes such a mesh (a run of an indexed triangle list), welds its positions, splits
// it into its connected pieces, and gives one nozzle a piece at its MOUTH: the piece's widest open edge loop (edges used by one triangle). The nozzle
// stands at the loop's centre and fires along the loop's plane normal (taken pointing up: an outlet on the body opens upward) bent back by OUTLET_BACK,
// the air sweeping the fire aft. A piece with no open edge (a closed shape) gives none. positions: [x, y, z, ...]; indices: the triangle list; i0, ni:
// the run. -> [{ group: 'outlet', p, d (unit), r (the mouth's half-width, m), fallback: 'outlet' }], sorted by x then z
export function outletsOf(positions, indices, i0 = 0, ni = indices ? indices.length - i0 : 0) {
  if (!positions || !indices || !(ni >= 3) || i0 < 0 || i0 + ni > indices.length) return [];
  const key = new Map(), w = new Map(), pt = (v) => [positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]];
  const weld = (v) => { let x = w.get(v); if (x !== undefined) return x; const p = pt(v); if (!p.every(Number.isFinite)) return -1; const kk = p.map((c) => Math.round(c * 1e4)).join(','); x = key.has(kk) ? key.get(kk) : (key.set(kk, v), v); w.set(v, x); return x; };
  const par = new Map(), fd = (x) => { if (!par.has(x)) par.set(x, x); while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
  const edges = new Map();
  for (let k = i0; k + 2 < i0 + ni; k += 3) {
    const a = weld(indices[k]), b = weld(indices[k + 1]), c = weld(indices[k + 2]); if (a < 0 || b < 0 || c < 0) continue;
    par.set(fd(b), fd(a)); par.set(fd(c), fd(a));
    for (const [x, y] of [[a, b], [b, c], [c, a]]) { if (x === y) continue; const e = x < y ? x + ':' + y : y + ':' + x; edges.set(e, (edges.get(e) || 0) + 1); }
  }
  const adj = new Map(); for (const [e, n] of edges) if (n === 1) { const [x, y] = e.split(':').map(Number); for (const [s, q] of [[x, y], [y, x]]) { if (!adj.has(s)) adj.set(s, []); adj.get(s).push(q); } }
  const mouths = new Map(), seen = new Set();   // a piece's root -> its widest loop
  for (const s of adj.keys()) {
    if (seen.has(s)) continue; const L = [], st = [s];
    while (st.length) { const x = st.pop(); if (seen.has(x)) continue; seen.add(x); L.push(x); for (const y of adj.get(x)) if (!seen.has(y)) st.push(y); }
    if (L.length < 3) continue;
    const q = L.map(pt), c = [0, 1, 2].map((j) => q.reduce((acc, p) => acc + p[j], 0) / q.length), r = Math.max(...q.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])));
    const root = fd(s), was = mouths.get(root); if (!was || r > was.r) mouths.set(root, { q, c, r });
  }
  const out = [];
  for (const { q, c, r } of mouths.values()) {
    // the loop's plane normal: the covariance's smallest axis (power iteration on trace - C)
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const p of q) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] += (p[a] - c[a]) * (p[b] - c[b]);
    const tr = C[0][0] + C[1][1] + C[2][2]; let n = [0.31, 0.83, 0.47];
    for (let it = 0; it < 100; it++) { const m = [0, 1, 2].map((a) => tr * n[a] - (C[a][0] * n[0] + C[a][1] * n[1] + C[a][2] * n[2])), l = Math.hypot(...m); if (!(l > 1e-12)) break; n = m.map((x) => x / l); }
    if (n[1] < 0) n = n.map((x) => -x);
    const d = unit([n[0] + REAR[0] * OUTLET_BACK, n[1] + REAR[1] * OUTLET_BACK, n[2] + REAR[2] * OUTLET_BACK]); if (!d || !(r > 0)) continue;
    out.push({ group: 'outlet', p: c, d, r, fallback: 'outlet' });
  }
  return out.sort((a, b) => a.p[0] - b.p[0] || a.p[2] - b.p[2]);
}
// L361 glow: a colour pushed from its own grey (Rec. 709 luma) by s, nothing below 0, brightest channel 1
export function vivid(c, s = SAT) {
  const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], v = c.map((x) => Math.max(0, y + (x - y) * s)), m = Math.max(...v);
  return m > 1e-6 ? v.map((x) => x / m) : v;
}

// the flame's temperature multiplier (his cars: 0.95 to 10) as how white the core runs, 0..1, on a log scale; its intensity as a brightness about 1
const heatOf = (m) => Math.min(1, Math.max(0.15, Math.log2(1 + Math.max(0, m)) / Math.log2(11)));
const DEF = { color: [0.14, 0.46, 1.0], afterburnerColor: [0.55, 0.75, 1.0], size: SIZE_REF, temperatureMultiplier: 4, afterburnerTemperatureMultiplier: 6, intensity: 0.75, afterburnerIntensity: 1 };   // Black Box's blue
// a blackbody's colour at T kelvin, brightest channel 1 (Tanner Helland's fit, 1000 to 40000 K). The mod's plume is its flame colour times the blackbody at
// TEMP_K x the temperature multiplier, cooling along the jet (afterburner_plume.lua: tempK 2500, T falls as a power of the distance left): so a pale
// flame colour on a hot engine burns blue-white, on a cool one orange
export const TEMP_K = 2500, TIP_COOL = 0.45;
const PLUME_R = 0.13;   // m: the width of a plume block's jet (radiusChoke, 0.1 to 0.18) that is drawn at size 1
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
  if (flame && flame.tempK != null) {   // a plume block: a stated colour is drawn as it is, with none it takes the colour of its heat
    const hot = flame.tempK / TEMP_K, m = Math.max(...(flame.own || [0])), at = (cool) => (m > 0 ? flame.own.map((x) => Math.max(0, x) / m) : tint([1, 1, 1], hot, cool));
    return { c0: at(1), c1: at(1), tip0: at(TIP_COOL), tip1: at(TIP_COOL), heat0: heatOf(DEF.temperatureMultiplier * hot), heat1: heatOf(DEF.afterburnerTemperatureMultiplier * hot),
      bright0: DEF.intensity / 0.75, bright1: DEF.afterburnerIntensity / 0.75, size: Math.min(1.4, Math.max(0.75, flame.radius / PLUME_R)) };
  }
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

// where a car's jets leave it, and how wide its plume is drawn against its own flame's: the file's nozzles, or its glow mesh's mouths, or its body's rear. mouthsOf(name): that mesh's
// mouths (outletsOf)
export function jetsOf(coords, box, mouthsOf) {
  let nozzles = coords ? nozzlesOf(coords) : [], size = 1;
  if (coords && coords.glowMesh && nozzles.length && nozzles.every((n) => n.fallback === true)) { const o = mouthsOf(coords.glowMesh); if (o.length >= OUTLET_MIN) { nozzles = o; size = OUTLET_SIZE; } }   // L362 outlets: many small mouths, each a smaller jet
  nozzles = nozzles.map((n) => toRearFace(n, box));   // L361 glow: no plume buried in the body
  if (!nozzles.length) { const b = bodyNozzle(box); if (b) nozzles = [b]; }   // L361 glow: every car has a plume
  return { nozzles, size };
}

// a jet's particles and its look. jetUniforms(...) are its numbers, set for a car by .wear(look); jetMaterial draws from them, so two materials can draw one jet.
// gain and cells are the place's, not the car's: gain, its light, times; cells, 0 the plume that swirls, 1 one held straight, with a real burner's bright cells standing in it
// attachments: what it writes to the scene pass's other textures: 'none' (zeros), 'plain' (no reflection, and the colour left whole: a post that multiplies by refl.g), or null, for a target with the one
export const JET_COUNT = KC + KG + KH;
export function jetUniforms({ THREE, TSL }) {
  const { uniform } = TSL, C = () => uniform(new THREE.Color()), n = (v) => uniform(v), u = { level: n(IDLE), c0: C(), c1: C(), tip0: C(), tip1: C(), heat0: n(1), heat1: n(1), b0: n(1), b1: n(1), size: n(1), gain: n(1), cells: n(0) };
  u.wear = (look) => { for (const k of ['c0', 'c1', 'tip0', 'tip1']) u[k].value.setRGB(...vivid(look[k])); u.heat0.value = look.heat0; u.heat1.value = look.heat1; u.b0.value = look.bright0; u.b1.value = look.bright1; u.size.value = look.size; };   // L361 glow
  return u;
}
export function jetMaterial({ THREE, TSL, uT, u, pres, attachments = 'none' }) {
  const { Fn, float, vec2, vec3, vec4, mrt, instanceIndex, select, sin, cos, pow, min, max, mix, smoothstep, length, mx_noise_float, uv, varying } = TSL;
  // premultiplied: each particle adds its light AND covers a little of what is behind it (the glow more than the core), so the flame's colour reads on
  // this world's pale ground, where light added to near-white is lost; the core, which covers little, still adds to white-hot
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
  const L = u.level, ab = smoothstep(IDLE, 1, L), T = uT;
  // the particles, in drawing order (L361 glow): KH halo, KG glow, then KC core LAST. A sprite's instances draw in index order, and the glow covers
  // what is behind it, so a core drawn first was hidden under its own glow (before L361 glow the core came first). Each set's own t along the jet
  // (0 at the mouth, 1 at the tip) and its own index k
  const i = float(instanceIndex), halo = i.lessThan(KH), core = i.greaterThanEqual(KH + KG);
  const t = select(core, i.sub(KH + KG).div(KC - 1), select(halo, i.div(KH - 1), i.sub(KH).div(KG - 1))).clamp(0, 1), k = select(core, i.sub(KH + KG), select(halo, i, i.sub(KH)));
  const sz = u.size, len = float(0.32).add(L.mul(0.78)).mul(sz), rs = sz.sqrt();
  const sd = select(core, k.mul(0.7), select(halo, k.mul(1.3).add(200), k.mul(0.9).add(100)));
  // L361 glow, the heat flicker: the whole jet's (two beats and a noise) times each particle's own noise
  const flick = float(0.8).add(sin(T.mul(50)).mul(0.1)).add(sin(T.mul(17.3)).mul(0.06)).add(mx_noise_float(vec3(T.mul(23), 0.5, 0)).mul(0.18))
    .mul(float(1).add(mx_noise_float(vec3(T.mul(31), sd.mul(0.53), 7)).mul(0.22)));
  // the wobble, growing toward the tip, swirling in the plane across the jet (Black Box's push()); L361 glow: and a fast shimmer across it, the heat's
  const held = float(1).sub(u.cells.mul(0.85)), jit = select(core, float(0.014).add(t.mul(t).mul(0.09)), float(0.02).add(t.mul(t).mul(0.12))).mul(float(0.6).add(L.mul(0.4))).mul(rs);
  const shim = mx_noise_float(vec3(t.mul(5).sub(T.mul(14)), sd, 3)).mul(t).mul(0.012).mul(rs);
  const ang = T.mul(11).add(sd.mul(2.3)), wob = select(halo, shim, jit.mul(sin(t.mul(9).add(T.mul(20)).add(sd))).add(shim)).mul(held);
  m.positionNode = vec3(cos(ang).mul(wob), sin(ang).mul(wob), t.mul(len).mul(select(halo, float(0.85), float(1))));
  // the belly: narrow at the mouth (so the housing is not washed), fattest just aft, tapering; the halo wide about the whole jet
  const rc = float(0.15).mul(float(0.3).add(min(1, t.mul(4.5)).mul(0.7))).mul(float(1).sub(t.mul(0.55))).add(0.01).mul(float(0.85).add(L.mul(0.35)));
  const rg = float(0.2).mul(float(0.32).add(min(1, t.mul(3.8)).mul(0.68))).mul(float(1).sub(t.mul(0.45))).add(0.018).mul(float(0.75).add(L.mul(0.45)));
  const rh = float(0.5).mul(float(0.5).add(min(1, t.mul(3)).mul(0.5))).mul(float(1).sub(t.mul(0.4))).mul(float(0.8).add(L.mul(0.5)));
  m.scaleNode = select(core, rc, select(halo, rh, rg)).mul(rs).mul(2);
  // brightness: the core hot at the mouth and pulsing at the shock diamonds drifting aft; the glow softer; the halo faint and wide; the flow's noise
  const shock = float(1).add(pow(max(0, sin(t.mul(13).sub(T.mul(20)))), 6).mul(0.55));
  const cell = mix(1, pow(cos(t.mul(Math.PI * 4)).abs(), 3).mul(1.5).add(0.3), u.cells);   // standing, evenly apart, the first at the mouth
  const flow = float(1).add(mx_noise_float(vec3(t.mul(3).sub(T.mul(6)), sd.mul(0.37), 0)).mul(0.15));
  const bright = mix(u.b0, u.b1, ab), presence = pres;
  const bGlow = float(1).sub(t).mul(float(0.45).add(ab.mul(0.5))).mul(1.8), bHalo = pow(float(1).sub(t), 1.5).mul(float(0.5).add(ab.mul(0.6)));
  const b = select(core, float(1).sub(pow(t, 1.25)).mul(shock).mul(cell).mul(1.15), select(halo, bHalo, bGlow)).mul(float(0.45).add(L.mul(0.55))).mul(flick).mul(flow).mul(bright).mul(presence);   // idle still shows
  const heatAlong = mix(u.heat0, u.heat1, ab).mul(pow(float(1).sub(t), 0.8));   // the heat falls along the jet (the mod's fadePower idea)
  const vB = varying(b), vHot = varying(select(core, max(heatAlong.mul(1.6), float(0.75).mul(float(1).sub(t))), select(halo, float(0), heatAlong.mul(0.35)))), vCore = varying(select(core, float(1), float(0))), vHalo = varying(select(halo, float(1), float(0))), vT = varying(t);
  // the sprite: a soft disc; its colour from the car's flame (deepened at the edge) to white-hot where it is dense and hot; the core's light past 1
  // (CORE_HDR at full); the halo a softer disc of the vivid colour, covering more of the pale haze behind it so its colour reads there
  m.colorNode = Fn(() => {
    const r = length(uv().sub(0.5)).mul(2), a = pow(smoothstep(1, 0, r), mix(1.8, 2.6, vHalo)).mul(vB);
    const c = mix(mix(u.c0, u.c1, ab), mix(u.tip0, u.tip1, ab), vT), edge = c.mul(c).mul(c), hot = mix(c, vec3(0.92, 0.97, 1.0), vHot.clamp(0, 1));
    const rgb = mix(mix(edge, hot, a.clamp(0, 1)), c.mul(c), vHalo).mul(float(0.9).add(L.mul(0.8)));
    const cover = a.mul(mix(mix(0.85, 0.35, vCore), 0.7, vHalo)).clamp(0, 0.9).mul(float(1).sub(u.cells.mul(0.45)));
    return vec4(rgb.mul(u.gain).mul(a.clamp(0, 1.5)).mul(mix(1, mix(2.2, CORE_HDR, L), vCore)), cover);
  })();
  // the scene pass also writes normal, metalrough and refl (world.js scenePass.setMRT); a glow is no surface, so it writes nothing there: alpha 0
  // adds nothing under additive blending, where the pass's own outputs would add a made-up normal into the normal buffer under every plume
  if (attachments === 'none') m.mrtNode = mrt({ normal: vec4(0, 0, 0, 0), metalrough: vec4(0, 0, 0, 0), refl: vec4(0, 0, 0, 0) });
  else if (attachments === 'plain') m.mrtNode = mrt({ metalrough: vec2(0, 1), refl: vec2(0, 1) });
  return m;
}

export function turbinePiece({ THREE, TSL, uT, readCoords: readFile, presOf, W }) {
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
  function material(look, pres) { const u = jetUniforms({ THREE, TSL }); u.wear(look); const m = jetMaterial({ THREE, TSL, uT, u, pres }); mats.add(m); return { m, u }; }

  const Z = new THREE.Vector3(0, 0, 1), D = new THREE.Vector3();
  // L361 glow: the body's box in the car group's own frame (its meshes' boxes, each at its own position), for bodyNozzle
  const boxOf = (group) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const o of group.children) if (o.isMesh && o.geometry) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox;
      for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], b.min.getComponent(a) + o.position.getComponent(a)); hi[a] = Math.max(hi[a], b.max.getComponent(a) + o.position.getComponent(a)); } }
    return { lo, hi }; };
  // L362 outlets: the glow mesh found among the car's merged meshes (world.js puts each one's parts, kn5car.js mergeByMaterial), its mouths (outletsOf)
  const glowOutlets = (group, name) => { for (const o of group.children) { const parts = o.isMesh && o.userData && o.userData.parts, g = o.geometry; if (!parts || !g || !g.index) continue;
    const pt = parts.find((x) => x.name === name); if (pt) return outletsOf(g.attributes.position.array, g.index.array, pt.i0, pt.ni).map((n) => ({ ...n, p: [n.p[0] + o.position.x, n.p[1] + o.position.y, n.p[2] + o.position.z] })); }
    return []; };
  function build(r, sl, coords) {
    const { nozzles, size } = jetsOf(coords, boxOf(r.group), (name) => glowOutlets(r.group, name));
    r.nozzles = nozzles; if (!nozzles.length) { console.warn('TURBINE: a car with no nozzle and no body to place one on'); return; }
    const look = lookOf(coords ? coords.flame : null); look.size *= size;
    const { m, u } = material(look, presOf(sl.i)); r.mat = m; r.u = u;
    // two holders in the slot's turn, standing where the car group stands (world.js walks the car group's own children, so nothing is added to it):
    // the plume, and its image under the water (the twin's rule, reflection.js wear)
    r.up = new THREE.Group(); r.dn = new THREE.Group(); const mirror = new THREE.Group(); mirror.scale.y = -1; mirror.add(r.dn);
    for (const n of nozzles) for (const holder of [r.up, r.dn]) {
      const s = new THREE.Sprite(m); s.count = JET_COUNT; s.frustumCulled = false; s.renderOrder = 12;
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
    coordsOf(id).then((c) => { if (rec.get(sl.i) !== r) return; build(r, sl, c); });   // L361 glow: no file builds a body plume (build)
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
