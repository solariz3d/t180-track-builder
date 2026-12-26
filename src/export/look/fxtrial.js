// fxtrial.js: ONE OF EACH THING THAT FLOWS, STEAMS OR SHINES (fx.js), stood along the trial's road (trial.js), each with a camera on it. The hub's own figures are used, so that what is judged here is what the world would wear.
//
//   placeFx({ look, im, put, add, at, along, s0, side, half, river, near }) -> { nodes, views, stands }
//     nodes   dummies with meshes of their own (the lamp that turns), for the scene's root
//     views   [[name, eye, look, { hour, again }]]     hour: 'noon' or 'night'; again: seconds until the same picture is wanted once more, where only two of them show that it moves
//     stands  { name: [x, y, z] }     what stands where; every call of fx.js is in it at least once
// Metres along the road from the trial's middle, and out from the road on its open side. From the river's end to the far one: steam a and b; then, past the row of kinds: the clock, the lamps with beams, the steps, the sheet, the jets, three shafts of sun, and the wires behind them all.
'use strict';
const { openFx, G } = require('./fx.js'), { lampsIni } = require('../worldfx.js');
const NOTHING = { U: {} }, POSTS = [[0.7, 0.03, 0.02], [0.03, 0.45, 0.05], [0.02, 0.08, 0.7]], SHAFTS = [0.06, 0.25, 1], TURN = 0.63;   // TURN: rad/s, areas/stops/town_more.js

async function placeFx({ look, im, put, add, box, at, along, s0, side, half, river, near }) {
  const THREE = await im('../../vendor/three/build/three.webgpu.js'), TSL = await im('../../vendor/three/build/three.tsl.js'), JETS = await im('roadside/ring/jets.js'), LAY = await im('areas/nuclear/layout.js'), FALL = await im('areas/nuclear/water.js'), WIRE = await im('areas/lines/wires.js');
  const fx = openFx(look), nodes = [], views = [], stands = {}, all = (pieces) => { for (const { material, clear, ...m } of pieces) add({ ...m, transparent: true, castShadows: false }, material); }, see = (name, eye, to, more = {}) => views.push([name, eye, to, { hour: 'noon', ...more }]);
  const yawAt = (s) => { const [tx, tz] = along(s); return Math.atan2(-tz, tx); }, out = (s) => { const [tx, tz] = along(s); return [-tz * side, 0, tx * side]; }, way = (s) => { const [tx, tz] = along(s); return [tx, 0, tz]; }, P = (d, v, up = 0) => at(s0 + d, side * v, up);
  // a thing's own frame: x along the road, y up, z away from it; toward: z toward the road instead
  const frame = (d, v, up = 0, toward = false) => { const o = P(d, v, up), T = way(s0 + d), V = out(s0 + d), k = toward ? -1 : 1; const turn = ([x, y, z]) => [x * T[0] + k * z * V[0], y, x * T[2] + k * z * V[2]]; return { o, turn, place: (q) => { const r = turn(q); return [o[0] + r[0], o[1] + r[1], o[2] + r[2]]; } }; };
  const over = (d, v, w, l) => { let y = -Infinity; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) y = Math.max(y, P(d + (i / 8 - 0.5) * w, v + (j / 8 - 0.5) * l)[1]); return y - P(d, v)[1]; };   // how far the ground stands over its middle, anywhere under a thing
  const shaped = (g, f) => { const p = g.attributes.position.array, n = g.attributes.normal.array, positions = new Float32Array(p.length), normals = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { positions.set(f.place([p[i], p[i + 1], p[i + 2]]), i); normals.set(f.turn([n[i], n[i + 1], n[i + 2]]), i); } return { positions, normals, uvs: Float32Array.from(g.attributes.uv.array), indices: Uint32Array.from(g.index.array) }; };
  const block = (name, d, [x, y, z], [w, h, l], f, style, colour) => put(name, box(f.place([x, y, z]), [w, h, l], yawAt(s0 + d)), style, colour), CAST = [0.32, 0.285, 0.24], IRON = [0.2, 0.19, 0.18], WET = [0.06, 0.055, 0.036];

  // the clock of the scroll
  { const p = P(84, half + 6), T = way(s0 + 84); all(fx.clock('FX_CLOCK', p, T)); stands.clock = p; see('fx-clock', P(86, half - 3, 2.4), P(86, half + 6, 2), { again: 2 }); }

  // water down steps: the plant's spillway, steps of concrete under it
  { const d = 112, v = 58, F = LAY.FALL, f = frame(d, v, over(d, v - 11, 26, 10) + 4.2, true), g = FALL.fallingWater({ THREE, TSL, light: NOTHING }, F).geometry; all(fx.steps('FX_STEPS', shaped(g, f), { speed: 1.5 }));
    for (let i = 0; i <= F.n; i++) { const a = i ? F.z1 + F.step * (i - 1) + 0.1 : F.z0, b = i === F.n ? F.z2 : F.z1 + F.step * i + 0.1, y = F.top - F.drop * i; block(`FX_TREAD_${i}`, d, [0, F.low - 3, (a + b) / 2], [F.w, y - F.low + 3, b - a], f, 'scan:concrete', CAST); }
    stands.steps = f.place([0, 0, 4]); see('fx-steps', P(d - 14, 22, 5), stands.steps, { again: 1 }); }

  // a sheet over a ledge, as the aqueduct's: thrown out at 2 m/s, eight metres down. Its v is the time it has fallen for, told as metres at an even 3 m/s, so that it quickens as it falls
  { const d = 146, v = 40, f = frame(d, v, over(d, v - 3, 11, 6) + 0.1, true), W = 10, H = 8, T = Math.sqrt(2 * H / G), N = 16, p = [], n = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const t = T * i / N, q = [0, H - G / 2 * t * t, 2 * t]; for (const x of [-W / 2, W / 2]) { p.push(...f.place([x, q[1], q[2]])); n.push(...f.turn([0, 0.5, 0.866])); u.push(x / W + 0.5, t * 3); } if (i) { const o = 2 * i; ix.push(o - 2, o, o - 1, o - 1, o, o + 1); } }
    all(fx.sheet('FX_SHEET', { positions: p, normals: n, uvs: u, indices: ix }, { speed: 3 })); block('FX_LEDGE', d, [0, -2, -1.1], [W + 1, H + 2, 2], f, 'scan:sandstone', [0.5, 0.21, 0.11]); block('FX_BASIN', d, [0, -1, 3], [W + 1, 1.2, 6], f, 'water', WET); stands.sheet = f.place([0, 4, 1]); see('fx-sheet', P(d - 9, 21, 3), stands.sheet, { again: 1 }); }

  // the ring's jets: three of its arcs, its tallest straight one, and one thrown wide as the dam throws its own
  { const d = 176, v = 44, f = frame(d, v, over(d - 4, v, 44, 16) + 0.3), arcs = JETS.jetsOf('ring').filter((j) => j.from[2] < 0 && j.cord).slice(0, 3), tall = JETS.jetsOf('long').find((j) => j.go[0] === 0 && j.go[2] === 0 && j.go[1] > 10), y = tall.from[1], mid = arcs[1].from[0];
    const list = [...arcs.map((j) => ({ ...j, from: [j.from[0] - mid, 0, j.from[2] + 19] })), { ...tall, from: [9, 0, 0] }, { from: [-13, 3, 0], go: [-9, 7, 0], cord: 1.1, land: (7 + Math.sqrt(49 + 2 * G * 3)) / G }]; if (!Number.isFinite(y)) throw new Error('look: the ring has no tall jet');
    all(fx.jets('FX_JETS', list, { place: f.place, along: JETS.along })); block('FX_POOL', d, [-4, -3, 0], [44, 3, 16], f, 'water', WET); block('FX_PIPE', d, [-12.2, -3, 0], [1.6, 7, 2.4], f, 'scan:concrete', CAST); stands.jets = f.place([-2, 3, 0]); see('fx-jets', P(d - 6, 14, 3), stands.jets, { again: 1 }); see('fx-jets-night', P(d - 6, 14, 3), stands.jets, { hour: 'night' }); }

  // sun in dust: the cave's beam, 71 m down and 23.5 along, five metres round; three strengths, since no figure of ours says how bright the game's noon is
  for (const [k, power] of SHAFTS.entries()) { const d = 214 + 17 * k, foot = P(d, 34), top = P(d + 23.5, 34); all(fx.shaft(`FX_SHAFT_${k}`, { from: [top[0], foot[1] + 71, top[2]], to: foot, r: 5, colour: [1, 0.8, 0.61], power })); put(`FX_SHAFT_POST_${k}`, box(P(d, 24), [0.4, 2.4, 0.4]), 'plain', POSTS[k]); if (k === 1) stands.shaft = foot; }
  see('fx-shafts', P(168, 4, 4), [stands.shaft[0], stands.shaft[1] + 30, stands.shaft[2]]);
  { const p = P(44, 104); p[1] += 26; put('FX_AIR_POST', box([p[0], p[1] - 34, p[2]], [2, 34, 2]), 'scan:concrete', CAST); all(fx.air('FX_AIR', { at: p, size: 48, colour: [1, 0.86, 0.66], power: 0.5 })); stands.air = p; see('fx-air', P(20, 14, 4), p); }

  // two lamps with a beam: cards that turn with it, and the patch's own lit air
  { const lamp = (name, d, v) => { const p = P(d, v, 9); put(`${name}_POST`, box(P(d, v, -0.5), [0.24, 9.2, 0.24]), 'metal', IRON); put(`${name}_GLASS`, box([p[0], p[1] - 0.3, p[2]], [0.6, 0.6, 0.6]), 'glow', [1, 0.8, 0.5]); return p; };
    const a = lamp('FX_BEAM_A', 96, 30), b = lamp('FX_BEAM_B', 124, 24), T = way(s0 + 124), colour = [1, 0.9, 0.72], [ray] = fx.beam('FX_BEAM_CARDS', { from: [0, 0, 0.4], to: [0, 0, 46], r0: 0.3, r1: 2.6, colour, power: 1.5 }); fx.turn('FX_TURN_0', TURN);
    nodes.push({ type: 'dummy', name: 'FX_TURN_0', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...a, 1], meshes: [{ ...ray, transparent: true }] });
    fx.lampBeam({ at: [b[0], b[1], b[2]], dir: [T[0], -0.03, T[2]], reach: 46, spot: 7, colour, power: 6.5 }); stands.beam = a; stands.lampBeam = b; see('fx-beams', P(66, 6, 3), P(116, 27, 8), { hour: 'night', again: 2 }); }

  // three of a race circuit's masts (areas/circuit_pits/index.js): calm by the settings, bright from afar by the script; seen from a kilometre off, from half way, and from under them
  { const masts = [-60, 0, 60].map((d, k) => { const foot = P(d, 70), top = P(d, 70, 33); put(`FX_CIRCUIT_MAST_${k}`, box([foot[0], foot[1] - 1, foot[2]], [0.8, 34, 0.8]), 'metal', IRON); put(`FX_CIRCUIT_HEAD_${k}`, box([top[0], top[1] + 0.4, top[2]], [4, 1.2, 0.6]), 'glow', [1, 0.93, 0.82]); return { at: top, power: 52, reach: 170, high: 33, colour: [1, 0.93, 0.82] }; });
    fx.afar(masts); look.own.say('masts', lampsIni(masts)); stands.masts = masts[1].at; for (const [name, d, up] of [['far', -1000, 30], ['half', -450, 8], ['under', -30, 1.4]]) see(`fx-masts-${name}`, P(d, name === 'under' ? 62 : 6, up), P(0, 70, name === 'under' ? 0 : 6), { hour: 'night' }); }

  // steam: the cards on the first tower, the patch's smoke on the second
  for (const [k, d] of [-150, -238].entries()) { const o = P(d, 58), top = o[1] + 9, r = 26; put(`FX_TOWER_${k}`, drum([o[0], o[1] - 8, o[2]], 30, 17), 'scan:concrete', CAST); const h = { at: [o[0], top, o[2]], r }; if (k) { fx.steamSmoke(h); stands.steamSmoke = h.at; } else { all(fx.steamCards('FX_STEAM', h)); stands.steamCards = h.at; } }
  see('fx-steam', P(-92, -4, 6), [(stands.steamCards[0] + stands.steamSmoke[0]) / 2, stands.steamCards[1] + 26, (stands.steamCards[2] + stands.steamSmoke[2]) / 2], { again: 4 });

  // the wires between two masts, 160 m, as the big lines hang
  { const ends = [88, 248].map((d) => P(d, 84)), yaw = Math.atan2(ends[1][0] - ends[0][0], ends[1][2] - ends[0][2]), spans = []; for (const [k, [x, y, z]] of ends.entries()) { for (const [n, w, h, up, off] of [['LEG_A', 0.7, 41, 0, -4], ['LEG_B', 0.7, 41, 0, 4], ['ARM', 24, 0.7, 28, 0], ['TOP', 17, 0.6, 40.5, 0]]) { const [q] = WIRE.hooks({ x, y, z, yaw }, [[off, 0]]); put(`FX_MAST_${k}_${n}`, box([q[0], y + up - (up ? 0 : 2), q[2]], [w, h, 0.7], yaw), 'metal', IRON); } }
    for (const [pts, thick] of [[WIRE.LIVE, 0.075], [WIRE.EARTH, 0.03]]) { const [a, b] = ends.map(([x, y, z]) => WIRE.hooks({ x, y, z, yaw }, pts)); a.forEach((q, i) => spans.push({ a: q, b: b[i], d: thick })); } all(fx.wires('FX_WIRES', spans, WIRE.hang)); stands.wires = spans[1].a; see('fx-wires', P(120, 16, 2), P(196, 84, 24)); see('fx-wires-far', P(-70, 10, 4), P(150, 84, 24)); }

  // the current over the river that is there; for 60 m by the trial it is made to break, since no water breaks near this road
  { const i = near, rows = river.rows, from = Math.max(0, i - 120), to = Math.min(rows.length - 1, i + 120), rough = (r, k) => (Math.abs(k - i) <= 6 ? 1 : r.broken); all(fx.river('FX_RIVER', river, { from, to, broken: rough })); const r = rows[i], eye = (k, off, up) => { const q = rows[i + k]; return [q.x - q.tz * off, q.level + up, q.z + q.tx * off]; }; stands.river = [r.x, r.level, r.z]; see('fx-river', eye(-14, 5, 5), eye(6, 0, 0), { again: 2 }); }
  return { nodes, views, stands };
}
// a round tower's side and top, looking outward, its uvs in metres
function drum([x, y, z], r, h, n = 32) { const p = [], m = [], u = [], ix = []; for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * i / n, c = Math.cos(t), s = Math.sin(t); for (const v of [0, 1]) { p.push(x + r * c, y + h * v, z + r * s); m.push(c, 0, s); u.push(r * t, h * v); } if (i) { const o = 2 * i; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } const top = p.length / 3; for (let i = 0; i <= n; i++) { const t = 2 * Math.PI * i / n; p.push(x + r * Math.cos(t), y + h, z + r * Math.sin(t)); m.push(0, 1, 0); u.push(r * Math.cos(t), r * Math.sin(t)); if (i > 1) ix.push(top, top + i, top + i - 1); } return { positions: new Float32Array(p), normals: new Float32Array(m), uvs: new Float32Array(u), indices: Uint32Array.from(ix) }; }
module.exports = { placeFx, drum, SHAFTS, TURN };
