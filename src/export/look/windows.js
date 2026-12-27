// windows.js: PANES WITH A LIGHT BEHIND THEM AFTER DUSK, in the game: dark glass by day as every other pane, and by night those rooms that are lit in the hub shine by themselves, switched as the lamps are.
//
//   litOf(material)     { colour, power, share } of a material of the hub's whose panes are lit by night, or null. share: how many of its rooms are
//   lit(piece)          -> [its lit panes, its dark ones], null for none: a pane is what hangs together, and whether somebody is at home goes by where it stands, so near and far agree
//   wear(look, piece)   -> { name, at }: a material and a spot of the colours' picture, for the lit ones. look is index.js openLook's
// NOT KEPT: the room one sees behind a pane, and a lamp's fall down its wall: a pane is one even light.
'use strict';
const { glowOf, GLOW } = require('./rules.js');
// by the shaders' own sums, over the room: areas/lines/index.js windowMaterial, areas/dam/glass.js lamp, areas/solartower/index.js pane, areas/town_streets/worn.js, props/eco_look.js room. A stop's glass says its own (areas/stops/parts.js glass)
const LIT = [[/^windows$/, { colour: [1, 0.66, 0.34], power: 1, share: 0.65 }], [/^dam-panes$/, { colour: [1, 0.6, 0.28], power: 0.2, share: 0.6 }], [/^solartower-pane$/, { colour: [1, 0.72, 0.4], power: 1.1, share: 1 }], [/^eco-room$/, { colour: [1, 0.95, 0.84], power: 1.5, share: 1 }], [/(^|-)(room|shop)pane$/, { colour: [1, 0.6, 0.27], power: 0.42, share: 0.6 }]];
const ROOM = 0.77;   // areas/stops/parts.js glass: from foot to head a room is 0.55 to 1 of its light
function litOf(m) {
  if (m.name === 'stops-glass') { const w = m.worn; if (!w || !w.colour || !Number.isFinite(w.power) || !Number.isFinite(w.share)) throw new Error('windows: a stop\'s glass no longer says how it is lit (areas/stops/parts.js)'); return { colour: w.colour.toArray(), power: w.power * ROOM, share: w.share }; }
  const row = LIT.find(([re]) => re.test(m.name || '')); return row ? row[1] : null;
}
const chance = (x, y, z) => { const s = Math.sin(Math.round(x) * 12.99 + Math.round(y) * 78.23 + Math.round(z) * 37.72) * 43758.5453; return s - Math.floor(s); };
function lit(p) {
  const { positions: P, indices: I } = p, up = Int32Array.from({ length: P.length / 3 }, (_, i) => i), top = (i) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  for (let t = 0; t < I.length; t += 3) for (const k of [1, 2]) { const a = top(I[t]), b = top(I[t + k]); if (a !== b) up[b] = a; }
  const sum = new Map(); for (const v of new Set(I)) { const k = top(v); let s = sum.get(k); if (!s) sum.set(k, s = [0, 0, 0, 0]); for (let c = 0; c < 3; c++) s[c] += P[3 * v + c]; s[3]++; }
  const on = [], off = []; for (let t = 0; t < I.length; t += 3) { const [x, y, z, n] = sum.get(top(I[t])); (chance(x / n, y / n, z / n) < p.lit.share ? on : off).push(I[t], I[t + 1], I[t + 2]); }
  return [on, off].map((ix) => (ix.length ? { ...p, indices: Uint32Array.from(ix) } : null));
}
const DARK = 0.06;   // how pale the glass is by day: the glow is that colour times a number
function wear(look, { lit: { colour, power } }) {
  const name = `look_window_${Math.round(100 * power)}`, most = Math.max(...colour), { make } = look.own, glass = look.wear('glass', colour.map((v) => v / most * DARK)), like = look.materials().find((m) => m.name === glass.name), by = +glowOf(power * most / DARK, GLOW.night).toFixed(3);
  make(name, like.shader, 1, Object.fromEntries(like.props.map((q) => [q.name, q.value])), like.samplers.map((s) => [s.name, s.texture, s.slot]));
  look.own.say(name, `[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${name}\nKEY_0 = ksEmissive\nVALUE_0 = ${by}, ${by}, ${by}\nCONDITION = NIGHT_SMOOTH\n\n[Material_DistantEmissive]\nMaterials = ${name}\n`); return { name, at: glass.at };
}
module.exports = { litOf, lit, wear };
