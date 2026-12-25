// app/home/world/sound/start.js: HOW A CAR STARTS, told from the car. The kind of engine picks the kind of start, and each number in it comes from the car's own samples, its
// own plain files or its own words. Nothing is drawn by lot: two cars alike in all three start alike. For voice.js (planOf) and engine.js (begin). No DOM, no file read here.
//
//   saysOf({ coords, words }) -> { kind, by: 'file' | 'words', cylinders, rows, chambers, jets, pull, power, limit, told }   what a car's plain files say of its engine; null where they do not say
//     coords    the text of its extension/car_coordinates.lua, or null; words: the text of its ui/ui_car.json, or null. Its packed data is never read
//     kind      'jet', 'electric', 'pulse', 'radial', 'piston': 'jet' has turbines and nothing else, 'electric' is turned by a shaft alone and comes across like a motor; jets: how many turbines; pull: the most torque over the top of its curve, Nm a rev; power: bhp; limit: the revs it is held to
//   planOf({ idle, fires, spool, says }) -> the start: { kind, prime, spin: { light, rise, rest }, weight, from: { <number>: 'sample' | 'file' | 'words' | 'guess' }, ... }, and by its kind
//     piston    turn: s it is turned over; rpm; beats: squeezes a turn; depth: how much of each is heard; loud; coughs: [s]; flare, hold: the foot as it catches; pop: how loud the knock is
//     radial    the same, slowly; then rows: it catches row by row, `row` s apart, and lopes on those that are lit
//     pulse     chambers: single beats, the first `gap` s apart and each gap `closer` times the last, till they run together at the idle's own rate
//     jet       wind: s a starter winds it up; jets: they light one after another, `apart` s; climb: s from there to its idle. It is never turned over. spin.lift: how many times louder its
//               own loops may be under its idle: a bank keeps them near silent at such low speeds, for beside a piston engine nobody would hear them
//     electric  climb: s from nothing to its idle, with no other sound in it
//   idleOf(kind, limit) -> the revs a jet or an electric stands at: its bank's idle is a piston engine's and says nothing of it
//   begin(plan, idle) -> { step(dt) -> { rpm, heard, foot, over, knock } }      the start once its pump has run. heard: 0 to 1, how much of the engine sounds;
//                        knock: null or { of: 'catch' | 'cough' | 'light', n, loud, rate, soft }, the n-th of them, for the car's own short sounds, soft: s it swells for; over: it runs
//
// WHAT IS A GUESS, one fair value for all: how fast a starter turns, how long its pump runs first, how far apart rows and turbines light. Big radials are turned several times over
// before the spark and wake a cylinder at a time; a turbine is wound to a tenth or a fifth of its speed, lit, and climbs by itself from about half.
import { readCoords } from '../themes/turbine.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const COUGH = 0.13;                                                          // s
const SPIN = { light: 6800, rise: 0.9, rest: 4300 };                         // the turbine beside an engine: a guess, one for all
const WEIGHT = { piston: 0.5, radial: 1, pulse: 0.4, jet: 0.5, electric: 0 };         // where nothing tells it: a guess for each kind
const SLOW = 800;                                                            // revs: what idles under this is a big slow engine, whatever it is called
const SHAFT = 12000;                                                         // revs a turbine that drives the wheels is held to: its makers' own figure for each of them. Its curve is no engine's and ends elsewhere
const STANDS = { jet: 0.36, electric: 0.1 };                                  // of its limit: a guess for each
export const idleOf = (kind, limit) => limit * STANDS[kind];
const NUMBER = { two: 2, three: 3, four: 4, five: 5, six: 6, twin: 2, double: 2 }, count = (s) => NUMBER[s] || Number(s) || null;

// the car's own description as plain small letters, and its curve; a file with a stray line break in it, as some have, is still read
function wordsOf(text) {
  const j = JSON.parse(text.replace(/^\uFEFF/, '').replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')), curve = (Array.isArray(j.torqueCurve) ? j.torqueCurve : []).map((p) => (Array.isArray(p) ? p.map(Number) : [])).filter((p) => p.length === 2 && p.every(Number.isFinite));
  const top = Math.max(0, ...curve.map((p) => p[0])), most = Math.max(0, ...curve.map((p) => p[1])), power = parseFloat(j.specs && j.specs.bhp);
  return { text: String(j.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').toLowerCase(), pull: top > 0 && most > 0 ? most / top : null, power: power > 0 ? power : null, limit: top > 0 ? top : null };
}
const PISTON = /\b(?:v|w|flat|inline|straight)[- ]?(\d{1,2})\b/;
export function saysOf({ coords = null, words = null } = {}) {
  const told = [], said = { kind: null, by: null, cylinders: null, rows: null, chambers: null, jets: null, pull: null, power: null, limit: null, told }; let type = null, shaft = false, w = { text: '', pull: null, power: null, limit: null };
  if (coords !== null) { try { const c = readCoords(coords); type = c.type; shaft = /\bturboshaftPresent\s*=\s*true\b/.test(coords.replace(/--[^\n]*/g, '')); said.jets = type || shaft ? Math.max(type === 'dual' ? 2 : 1, Object.keys(c.turbines).length) : 0; } catch (e) { told.push(`its coordinates do not read: ${e.message}`); } }
  if (words !== null) { try { w = wordsOf(words); } catch (e) { if (!(e instanceof SyntaxError || e instanceof TypeError)) throw e; told.push(`its own words do not read: ${e.message}`); } }
  const t = w.text, v = PISTON.exec(t), none = /\b(?:forgone|foregone|without|instead of|no)\b[^.]{0,40}\b(?:prime mover|pistons?|piston engine)\b/.test(t), radial = /\bradial\b(?! (?:tyre|tire|flow|vent|play))/.test(t), pulse = /\bpulse[- ]?(?:detonation|jet)/.test(t);
  const bare = shaft || (type === 'dual' && !v && !radial && !pulse); said.kind = shaft ? 'electric' : bare || none ? 'jet' : pulse ? 'pulse' : radial ? 'radial' : v ? 'piston' : null; said.by = bare ? 'file' : 'words';
  const rows = /\b(\w+)[- ]row\b/.exec(t), chambers = /\b(\w+)[- ]chamber\b/.exec(t);
  if (v) said.cylinders = clamp(Number(v[1]), 2, 24); if (rows) said.rows = count(rows[1]); if (chambers) said.chambers = count(chambers[1]); said.power = w.power; const turned = said.kind === 'jet' || said.kind === 'electric'; said.limit = turned ? SHAFT : w.limit; if (!turned) said.pull = w.pull;   // (a turbine's curve is no engine's)
  return said;
}

// how heavy it turns, 0 to 1. What pulls hard and stops early is heavy: over thirteen of these cars the square of its pull a rev follows the weight their maker gives out
const weightOf = (pull) => clamp(Math.log(14 * pull * pull / 0.01) / Math.log(70), 0, 1);

export function planOf({ idle, fires = null, spool = false, says = null }) {
  const s = says || {}, from = {}, set = (name, ...tries) => { const [v, whence] = tries.find(([x]) => x !== null && x !== undefined); from[name] = whence; return v; };
  const kind = set('kind', [s.kind, s.by], [idle < SLOW ? 'radial' : null, 'sample'], ['piston', 'guess']), jets = set('jets', [s.jets, 'file'], [spool ? 1 : 0, 'sample']);
  const weight = set('weight', [s.pull ? weightOf(s.pull) : null, 'words'], [idle < SLOW ? 1 : null, 'sample'], [WEIGHT[kind], 'guess']), base = { kind, weight, from, jets, prime: jets && spool ? 0.45 : 0, spin: SPIN };
  if (kind === 'electric') return { ...base, prime: 0, climb: 1.1, spin: { light: 0, rise: 1, rest: idle, lift: 1 }, flare: 0, hold: 0, pop: 0 };
  if (kind === 'jet') {
    const size = set('size', [s.power ? clamp((s.power / 2000) ** 0.35, 0.7, 1.8) : null, 'words'], [1.2, 'guess']);
    return { ...base, prime: 0, jets: Math.max(1, jets), wind: 1.5 * size, apart: 0.7 * size, climb: 1.9 * size, spin: { light: idle * 0.4, rise: 1, rest: idle, lift: 10 }, flare: 0, hold: 0, pop: 0.2 };
  }
  if (kind === 'pulse') {
    const chambers = clamp(set('chambers', [s.chambers, 'words'], [12, 'guess']), 4, 60), gap = 0.3, last = 1 / (idle / 60 * (fires || 4));
    return { ...base, prime: base.prime * 2, chambers, gap, closer: (last / gap) ** (1 / (chambers - 1)), flare: 0.16, hold: 0.12, pop: 0.55 };
  }
  if (kind === 'radial') { const rows = clamp(set('rows', [s.rows, 'words'], [2, 'guess']), 1, 6), rpm = 78; return { ...base, rows, row: 0.42, rpm, turn: 60 * 2.6 / rpm, beats: 4, depth: 0.95, loud: 0.8, coughs: [], flare: 0.12, hold: 0.25, pop: 0.6 }; }
  const beats = set('beats', [fires, 'sample'], [s.cylinders ? s.cylinders / 2 : null, 'words'], [4, 'guess']), rpm = Math.min(idle * 0.3, 430 - 270 * weight), turn = 60 * (2.5 + 3.5 * weight) / rpm;   // the lighter, the quicker it spins up and the higher it barks
  return { ...base, beats, rpm, turn, depth: clamp(1.25 - 0.1 * beats, 0.5, 0.95), loud: 0.62, coughs: weight > 0.65 ? [turn * 0.62] : [], flare: 0.14 + 0.46 * (1 - weight), hold: 0.1 + 0.14 * weight, pop: 0.3 + 0.35 * weight };
}

// ---- the start as sums, from the moment its pump has run ----
export function begin(plan, idle) {
  const near = (v, to, tc, dt) => v + (to - v) * (1 - Math.exp(-dt / tc)); let t = 0, rpm = 0, phase = 0, foot = 0, n = 0, was = false;
  const out = (heard, more = {}) => ({ rpm, heard, foot, over: false, knock: null, ...more }), squeeze = () => plan.loud * (1 - plan.depth + plan.depth * Math.abs(Math.cos(Math.PI * phase)) ** 1.5) * clamp(rpm / Math.min(100, plan.rpm), 0, 1);
  const step = {
    piston(dt) { const c = plan.coughs.some((x) => t >= x && t < x + COUGH), first = c && !was; was = c; phase += rpm / 60 * plan.beats * dt; rpm = near(rpm, c ? idle * 0.7 : plan.rpm, c ? 0.06 : 0.08, dt); foot = near(foot, c ? 0.2 : 0, 0.05, dt);
      const over = t >= plan.turn; return out(c ? 0.8 : squeeze(), { over, knock: over ? { of: 'catch', n: n++, loud: plan.pop, rate: 1 } : first ? { of: 'cough', n: 0, loud: plan.pop * 0.5, rate: 0.85 } : null }); },
    // turned slowly; then each row that lights lifts it, and where the dark rows come round it falls through
    radial(dt) { const lit = t < plan.turn ? 0 : Math.min(plan.rows, 1 + Math.floor((t - plan.turn) / plan.row)), fresh = lit > n, share = lit / plan.rows; phase += rpm / 60 * (lit ? 2 : plan.beats) * dt; rpm = near(rpm, lit ? idle * (0.3 + 0.62 * share) : plan.rpm, lit ? 0.16 : 0.22, dt); foot = near(foot, lit ? 0.1 : 0, 0.1, dt); if (fresh) n = lit;
      const on = lit && (phase % 1) < share, over = t >= plan.turn + plan.rows * plan.row; return out(lit ? (on || lit === plan.rows ? 0.55 + 0.35 * share : 0.16) : squeeze(), { over, knock: fresh ? { of: lit === 1 ? 'cough' : 'catch', n: lit - 1, loud: plan.pop * (1.1 - 0.5 * share), rate: 0.8 + 0.1 * share } : null }); },
    // one chamber after another, each a beat of its own that dies away before the next, until there is no room left between them
    pulse(dt) { let k = 0, at = 0, gap = plan.gap, heard = 0; for (; k < plan.chambers && at <= t; k++, at += gap, gap *= plan.closer) heard += Math.exp(-(t - at) / 0.05) * clamp((t - at) / 0.006 + 0.4, 0, 1);
      const share = k / plan.chambers, fresh = k > n; n = Math.max(n, k); rpm = idle * (0.5 + 0.5 * share * share); foot = near(foot, 0.35 * (1 - share), 0.04, dt); return out(Math.min(1, heard) * (0.75 + 0.25 * share), { over: k >= plan.chambers && t >= at, knock: fresh && k <= 9 ? { of: 'catch', n: k - 1, loud: plan.pop * (1 - 0.07 * k), rate: 0.85 + 0.03 * k } : null }); },
    // no squeeze and no catch: it is wound up, each of its turbines lights softly, and it climbs by itself
    jet() { const jets = plan.jets, lit = t < plan.wind ? 0 : Math.min(jets, 1 + Math.floor((t - plan.wind) / plan.apart)), fresh = lit > n; if (fresh) n = lit; let up = 0; for (let k = 0; k < lit; k++) up += ease((t - plan.wind - k * plan.apart) / plan.climb) / jets;
      rpm = idle * (0.4 * ease(t / plan.wind) + 0.6 * up); return out(up, { over: lit === jets && up >= 1, knock: fresh ? { of: 'light', n: lit - 1, loud: plan.pop, rate: 0.6, soft: 0.12 } : null }); },
    electric() { const up = ease(t / plan.climb); rpm = idle * up; return out(up, { over: up >= 1 }); },
  }[plan.kind || 'piston'];
  return { step(dt) { t += dt; return step(dt); } };
}
