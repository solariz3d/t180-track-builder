// fx.js: WHAT FLOWS, STEAMS AND SHINES IN THE HUB'S WORLD, FOR THE GAME: as shapes and pictures in the track's own files and lines in its own settings. A player puts nothing in.
//
//   openFx(look) -> fx        look: index.js openLook(). Each call gives pieces { name, positions, normals, uvs, indices, material, clear: true } in the metres it was handed, seen from both sides, and tells look.ini() what the game must be told
//     fx.sheet(name, geo, { speed })          falling water: geo's uvs are (0 to 1 across, metres along it, more of them further down)
//     fx.steps(name, geo, { speed })          water down steps: uvs in metres both ways
//     fx.run(name, geo, what)                 water that runs over a shape that is there: geo's uvs are (metres across, seconds from where it begins); what: 'flecks', 'lace' or 'white', a picture of the river's
//     fx.jets(name, list, { place, along })   thrown water: jets as roadside/ring/jets.js has them
//     fx.river(name, laid, { from, to, broken })   the current over the river's water: laid as outside/riverwater.js gives it, rows from..to; broken(row): 0 to 1, how white: 'flecks', 'lace' or 'white', their borders torn, or each would be a line across the river
//     fx.steamCards(name, { at, r, tall, pace, lean })   steam over a fan tower, as cards whose picture climbs; tall, pace: m and m/s, the hub's where they are not said       fx.steamSmoke({ at, r })   the same by the patch's own smoke: no shapes, settings alone
//     fx.wires(name, spans, hang)             spans as areas/lines/wires.js has them
//     fx.shaft(name, { from, to, r, colour, power })    a beam of sun in dust        fx.beam(name, { from, to, r0, r1, colour, power })   a lamp's, at night alone
//     fx.air(name, { at, size, colour, power, night })  a glow about a point, by day or at night alone         fx.lampBeam({ at, dir, reach, spot, colour, power })  a beam as the patch draws it itself
//     fx.foam(name, { at, size })             broken white on a pool, flat and still, where water is thrown into it         fx.froth(name, { at, size })    the same driven outward from there, to lie over it
//     fx.rings(name, { at, size })            rings that run outward over a pool from there
//     fx.hot(name, geo, { colour, power, off })    a surface that is there and glows by day, laid `off` metres off it
//     fx.afar(lamps)                          [{ at, colour, power, reach }], the lamps of one place: bright from afar, gone when one is there. The settings' own lamps are the calm ones that stay; without the script only those are left
//     fx.turn(node, rate, sway)               that node of the file turns about its own upright, radians a second; with a sway it swings instead, so far to either side, `rate` its pace: that takes a script, since the settings turn a thing by the wind alone
//     fx.clock(name, at, half)                two boards side by side that tell how the scroll runs: the first's red bar climbs, the second's goes toward +half, a board's length in PERIOD.clock seconds
//
// HOW WATER RUNS. The patch's stPerPixelNM_UVflow reads its picture at uv + offsetDSpeed x seconds. So uvs count SECONDS OF TRAVEL, not metres: one speed for a whole material, and the water is quick where its points lie far apart. The sign was read off an installed track: arrows that point
// to +u are given -u. A file's v is 1 - a scene's, so to run toward more v the number is +. WHAT IS SEEN THROUGH IS THE RELIEF'S: that shader takes its see-through part from the alpha of txNormal, never from
// the colour's, and where no relief is named the patch fills in a solid one. So each running picture has a second, flat relief with the same alpha (VEIL), and both run at one speed.
// HOW BRIGHT. Every number here is light, as the hub counts it; rules.js lift and glowOf turn it into the game's factors, which go through a power.
'use strict';
const { PICTURE, VEIL, PERIOD, ACROSS, WIRE } = require('./fxpictures.js'), { GLOW, WORLD, lampOf, lift, glowOf } = require('./rules.js');
const G = 9.81, NIGHT = 'NIGHT_SMOOTH', RISE = 84, LIFE = 1 / 0.021, SCRIPT = 'fx.lua', PLANES = 4, WHITE = 1.5;   // WHITE: the sun goes into broken water from every side and out again, so it is brighter than a white wall   // steam.js: 84 m in some 48 s
const GRADES = [[0.15, 'flecks'], [0.5, 'lace'], [Infinity, 'white']], DIM = 0.3;   // up to how broken water wears which picture. DIM: what broken water gives by night, of what it gives by day: under a dark sky it stood out as if it shone
const sub = (a, b) => a.map((v, k) => v - b[k]), add = (a, b, t = 1) => a.map((v, k) => v + b[k] * t), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a); if (!(l > 0)) throw new Error('fx: a way of no length'); return a.map((v) => v / l); };
const finite = (what, ...list) => { for (const v of list.flat(3)) if (!Number.isFinite(v)) throw new Error(`fx: ${what}: ${v} is not a number`); };

// a mesh being put together; each face is laid twice, once for each side, since the game draws the outside only
function mesher() {
  const p = [], n = [], u = [], ix = [];
  const point = (at, up, uv) => { p.push(...at); n.push(...up); u.push(...uv); return p.length / 3 - 1; }, face = (a, b, c) => { ix.push(a, b, c, a, c, b); };
  // a ribbon through points: at each a middle, a half width as a way, a normal, and v
  const ribbon = (rows) => { let last = null; for (const { mid, half, up = [0, 1, 0], v } of rows) { const now = [point(add(mid, half, -1), up, [0, v]), point(add(mid, half), up, [1, v])]; if (last) { face(last[0], last[1], now[1]); face(last[0], now[1], now[0]); } last = now; } };
  return { point, face, ribbon, done: (name, material) => { if (!ix.length) throw new Error(`fx: ${name} has no shape`); finite(name, p, u); return { name, positions: new Float32Array(p), normals: new Float32Array(n), uvs: new Float32Array(u), indices: Uint32Array.from(ix), material, clear: true }; } };
}
// a shape that is there already, its uvs handed on, seen from both sides
function both(geo, name, material, uvOf) { const uvs = new Float32Array(geo.uvs.length); for (let i = 0; i < uvs.length; i += 2) uvs.set(uvOf(geo.uvs[i], geo.uvs[i + 1]), i); const indices = new Uint32Array(geo.indices.length * 2); for (let t = 0; t < geo.indices.length; t += 3) { const [a, b, c] = [geo.indices[t], geo.indices[t + 1], geo.indices[t + 2]]; indices.set([a, b, c, a, c, b], 2 * t); } finite(name, [...geo.positions], [...uvs]); return { name, positions: Float32Array.from(geo.positions), normals: Float32Array.from(geo.normals), uvs, indices, material, clear: true }; }

function openFx(look) {
  const { make, say, need, file } = look.own, turning = [], places = [], clear = { alphaBlend: 1, depthMode: 1 };
  // way: which of the picture's two ways runs: 'v' toward more v, 'u' toward more u
  const flowing = (what, { way = 'v', gain = WHITE } = {}) => { const name = `fx_${what}`, s = 1 / PERIOD[what], [du, dv] = { v: [0, s], u: [-s, 0] }[way]; const veil = need(VEIL[what]())[0], runs = `${+du.toFixed(6)}, ${+dv.toFixed(6)}`; make(name, 'ksPerPixelNM', lift(gain), {}, [['txDiffuse', need(PICTURE[what]())[0]], ['txNormal', veil]], clear);
    say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nSHADER = stPerPixelNM_UVflow\nRESOURCE_0 = txNormal\nRESOURCE_TEXTURE_0 = ${veil}\nFILL_MISSING_TEXTURES = 1\nPROP_... = offsetDSpeed, ${runs}\nPROP_... = offsetNMSpeed, ${runs}\nIS_TRANSPARENT = 1\nBLEND_MODE = ALPHA_BLEND\nCAST_SHADOWS = 0\n`); return name; };
  // light in the air: no light of its own colour falls on it, it only gives. A lamp's is dark in the file and lit by the settings after dark; the sun's shines in the file and is put out
  const lit = (what, colour, power, night) => { finite('a light', colour, power); const c = colour.map((v) => +glowOf(v * power * 2 / PLANES, night ? GLOW.night : GLOW.day).toFixed(4)), name = `fx_${what}_${night ? 'night' : 'day'}_${c.join('_').replace(/\./g, 'p')}`; make(name, 'ksPerPixel', 0, { ksEmissive: night ? [0, 0, 0] : c }, [['txDiffuse', need(PICTURE[what]())[0]]], clear);
    say(name, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nBLEND_MODE = ADD\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n\n[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${name}\nKEY_0 = ksEmissive\nVALUE_0 = ${(night ? c : [0, 0, 0]).join(', ')}\nCONDITION = ${NIGHT}\n`); return name; };

  // cards through one line, turned evenly about it: from any side their widths add up to much the same, some PLANES / 2 of one card's, so each gives that much less
  const cards = (name, material, from, to, r0, r1) => { finite(name, from, to, r0, r1); const m = mesher(), way = unit(sub(to, from)), a = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), b = cross(way, a); for (let k = 0; k < PLANES; k++) { const t = Math.PI * k / PLANES, out = add(a.map((v) => v * Math.cos(t)), b, Math.sin(t)); m.ribbon([0, 1].map((v) => ({ mid: add(from, sub(to, from), v), half: out.map((q) => q * (v ? r1 : r0)), v }))); } return m.done(name, material); };

  const sheet = (name, geo, { speed }) => { if (!(speed > 0)) throw new Error(`fx: ${name}: water at ${speed} m/s`); return [both(geo, name, flowing('threads'), (u, v) => [u, v / speed / PERIOD.threads])]; };
  const steps = (name, geo, { speed }) => { if (!(speed > 0)) throw new Error(`fx: ${name}: water at ${speed} m/s`); return [both(geo, name, flowing('steps'), (u, v) => [u / ACROSS.steps, v / speed / PERIOD.steps])]; };
  const run = (name, geo, what) => [both(geo, name, flowing(what), (u, v) => [u / ACROSS[what], v / PERIOD[what]])];
  // a jet's rope as two ribbons that cross, wider as it comes apart, its uvs in seconds of its own flight. Three draws' worth of drops are in the picture
  const jets = (name, list, { place = (p) => p, along }) => { const m = mesher(), material = flowing('rope'); for (const [i, j] of list.entries()) { const T = j.land || 2 * j.go[1] / G, cord = j.cord || j.size; if (!(T > 0) || !(cord > 0)) throw new Error(`fx: ${name}: jet ${i} goes nowhere`); const N = 20, at = (t) => place(along(j, t)); let way = [0, 1, 0]; const rows = Array.from({ length: N + 1 }, (_, k) => { const t = T * k / N, step = sub(at(t + 0.01), at(t - 0.01)); if (Math.hypot(...step) > 1e-6) way = unit(step); const side = unit(cross(way, Math.abs(way[1]) > 0.98 ? [0.6, 0, 0.8] : [0, 1, 0])); return { mid: at(t), way, side, w: 1.1 * cord * (0.9 + 4.5 * (k / N) ** 2), v: t / PERIOD.rope + i * 0.37 }; });
    for (const turned of [false, true]) m.ribbon(rows.map((r) => ({ mid: r.mid, v: r.v + (turned ? 0.5 : 0), half: (turned ? cross(r.way, r.side) : r.side).map((q) => q * r.w) }))); } return [m.done(name, material)]; };
  // it lies on water that is itself seen through, so it is drawn after it
  const current = (what) => { const name = flowing(what); say(`${name} on water`, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${name}\nRENDER_LAST = 1\n\n[MATERIAL_ADJUSTMENT_...]\nMATERIALS = ${name}\nKEY_0 = ksAmbient\nVALUE_0 = ${+(WORLD.ambient * lift(WHITE * DIM)).toFixed(4)}\nCONDITION = ${NIGHT}\n`); return name; };
  // the current: the river's own wet points a hand over its water. Whole turns of the picture are taken off, or after an hour of travel a float has no room left for the ripple
  const torn = (r, q) => { const k = Math.imul(Math.round(r.x * 8) ^ Math.imul(Math.round(r.z * 8), 7919) ^ Math.imul(q + 1, 104729), 1274126177); return ((k ^ (k >>> 15)) >>> 0) / 2 ** 32 - 0.5; };
  const river = (name, laid, { from = 0, to = laid.rows.length - 1, broken = (r) => r.broken, lift: up = 0.03 } = {}) => { const { rows, nc, pos, water } = laid, out = []; if (!(from >= 0 && to < rows.length && to > from)) throw new Error(`fx: ${name}: rows ${from} to ${to} of ${rows.length}`);
    const of = (i, q) => { const b = broken(rows[i], i), v = b > 0.02 && b < 0.98 ? b + 0.3 * torn(rows[i], q) : b; return GRADES.find(([most]) => v <= most)[1]; };
    for (let a = from; a < to; a += 400) for (const [, what] of GRADES) { const b = Math.min(to, a + 400), p = [], u = [], ix = [], turns = Math.floor(rows[a].tau / PERIOD[what]), had = new Map();
      const at = (i, q) => { const o = i * nc + q; if (!had.has(o)) { had.set(o, p.length / 3); p.push(pos[3 * o], pos[3 * o + 1] + up, pos[3 * o + 2]); u.push(water[4 * o] / ACROSS[what], rows[i].tau / PERIOD[what] - turns); } return had.get(o); };
      for (let i = a; i < b; i++) for (let q = 3; q + 1 < nc - 3; q++) if (of(i, q) === what) ix.push(at(i, q), at(i, q + 1), at(i + 1, q), at(i, q + 1), at(i + 1, q + 1), at(i + 1, q));   // its upper side alone: nobody is under the water
      if (!ix.length) continue; finite(name, p, u); out.push({ name: `${name}_${out.length}_${what}`, positions: new Float32Array(p), normals: Float32Array.from(p, (_, k) => (k % 3 === 1 ? 1 : 0)), uvs: new Float32Array(u), indices: Uint32Array.from(ix), material: current(what), clear: true }); }
    return out; };

  // cards that stand in the steam, soft at their sides, the picture on them climbing. A running picture cannot hold a thinning still, so the thinning is in the cards: each ends at a height of its own, and where one ends it is too faint to see
  const steamCards = (name, { at, r, tall = RISE, pace = RISE / LIFE, lean = 0.45 }) => { finite(name, at, r, tall, pace); const m = mesher(), N = 16, drop = (h) => [at[0] + lean * h * 0.82, at[1] + h, at[2] - lean * h * 0.57]; for (let k = 0; k < N; k++) { const turn = k * 2.4, d = r * 0.7 * Math.sqrt((k + 0.5) / N), top = tall * (0.2 + 0.8 * ((k * 7) % N + 1) / N), yaw = k * Math.PI * 0.382, half = [Math.cos(yaw), 0, Math.sin(yaw)];
    m.ribbon([0, 0.25, 0.5, 0.75, 1].map((q) => { const h = top * q, wide = r * (0.55 + 0.6 * h / tall); return { mid: add(drop(h), [d * Math.cos(turn), 0, d * Math.sin(turn)]), half: half.map((v) => v * wide), v: h / pace / PERIOD.steam + k * 0.29 }; })); } return [m.done(name, flowing('steam', { gain: 1.8 }))]; };
  const steamSmoke = ({ at, r }) => { finite('steam', at, r); for (let k = 0; k < 6; k++) { const t = k * 2.4, d = r * Math.sqrt((k + 0.5) / 6), q = [at[0] + d * Math.cos(t), at[1], at[2] + d * Math.sin(t)].map((v) => v.toFixed(2)).join(', '); say(`smoke ${q}`, `[SMOKE_...]\nPOSITION = ${q}\nDIRECTION = 0, 1, 0\nSPEED = ${(RISE / LIFE).toFixed(2)}\nSIZE = 6\nCOLOR = 0.82, 0.82, 0.82, 0.3\nCOLOR_CONSISTENCY = 0.8\nSPREAD = 1\nGROW = 0.5\nINTENSITY = 0.1\nTHICKNESS = 0.2\nLIFE = ${Math.round(LIFE)}\nTARGET_Y_VELOCITY = ${(RISE / LIFE).toFixed(2)}\n`); } };

  // a wire on two cards that cross. Its card is far wider than it is, or a pixel's worth of distance would lose it between two points of the picture
  const wires = (name, spans, hang) => { const out = [], material = make('fx_wire', 'ksPerPixel', 1, {}, [['txDiffuse', need(PICTURE.wire())[0]]], clear); say(material, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${material}\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n`); for (let a = 0; a < spans.length; a += 400) { const m = mesher(); for (const s of spans.slice(a, a + 400)) { finite(name, s.a, s.b, s.d); const pts = hang(s.a, s.b, s.sag), wide = Math.max(s.d, 0.03) * 2 / WIRE / 2, side = unit([-(s.b[2] - s.a[2]), 0, s.b[0] - s.a[0]].map((v, k) => (k === 0 && s.b[2] === s.a[2] && s.b[0] === s.a[0] ? 1 : v)));
    for (const half of [side.map((v) => v * wide), [0, wide, 0]]) m.ribbon(pts.map((mid, i) => ({ mid, half, v: i / (pts.length - 1) }))); } out.push(m.done(`${name}_${out.length}`, material)); } return out; };

  const shaft = (name, { from, to, r, colour, power }) => [cards(name, lit('shaft', colour, power, false), from, to, r, r)];
  const beam = (name, { from, to, r0, r1, colour, power }) => [cards(name, lit('beam', colour, power, true), from, to, r0 / 0.42, r1 / 0.42)];
  const air = (name, { at, size, colour, power, night = false }) => { finite(name, at, size); const m = mesher(); for (const half of [[1, 0, 0], [0, 0, 1], [Math.SQRT1_2, 0, Math.SQRT1_2], [Math.SQRT1_2, 0, -Math.SQRT1_2]]) m.ribbon([0, 1].map((v) => ({ mid: [at[0], at[1] + (v - 0.5) * size, at[2]], half: half.map((q) => q * size / 2), v }))); return [m.done(name, lit('air', colour, power, night))]; };
  const foam = (name, { at, size }) => { finite(name, at, size); const m = mesher(), what = 'fx_foam'; m.ribbon([0, 1].map((v) => ({ mid: [at[0], at[1], at[2] + (v - 0.5) * size], half: [size / 2, 0, 0], v }))); make(what, 'ksPerPixel', lift(WHITE), {}, [['txDiffuse', need(PICTURE.foam())[0]]], clear); say(what, `[SHADER_REPLACEMENT_...]\nMATERIALS = ${what}\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n`); return [m.done(name, what)]; };
  // the froth that runs outward over it: strips from the middle, each soft at its sides and of a length of its own, so that it thins toward the rim. It slows as it goes
  const froth = (name, { at, size }) => { finite(name, at, size); const m = mesher(), N = 14, R = size / 2; for (let k = 0; k < N; k++) { const a = k * Math.PI * 2 / N + (k % 3) * 0.13, way = [Math.cos(a), 0, Math.sin(a)], out = R * (0.45 + 0.5 * ((k * 5) % N) / (N - 1)); m.ribbon([0.04, 0.35, 0.7, 1].map((q) => ({ mid: add(at, way, out * q), half: [-way[2], 0, way[0]].map((v) => v * (0.05 * size + out * q * 0.42)), v: out * q * (1 + q) / 6 / PERIOD.churn + k * 0.37 }))); } return [m.done(name, flowing('churn'))]; };
  // the rings beyond it, which run whether there is wind or none: a pool's own ripples are the patch's, and in still weather they lie still. Strips again, each soft at its sides and ending where it likes; they keep their pace, 1.1 m/s
  const rings = (name, { at, size }) => { finite(name, at, size); const m = mesher(), N = 12, R = size / 2; for (let k = 0; k < N; k++) { const a = k * Math.PI * 2 / N + 0.2, way = [Math.cos(a), 0, Math.sin(a)], out = R * (0.6 + 0.4 * ((k * 7) % N) / (N - 1)); m.ribbon([0.12, 0.55, 1].map((q) => ({ mid: add(at, way, out * q), half: [-way[2], 0, way[0]].map((v) => v * out * q * 0.42), v: out * q / 1.1 / PERIOD.rings }))); } return [m.done(name, flowing('rings', { gain: 1 }))]; };
  const hot = (name, geo, { colour, power, off = 0.12 }) => { const g = both(geo, name, lit('hot', colour, power * PLANES / 2, false), (u, v) => [u, v]), positions = g.positions.map((v, i) => v + off * g.normals[i]); return [{ ...g, positions, indices: Uint32Array.from(geo.indices) }]; };   // (its outside alone: light laid twice would be twice the light)
  const lampBeam = ({ at, dir, reach, spot, colour, power }) => { finite('a lamp', at, dir, reach, spot, colour, power); const l = (v, n = 2) => v.map((q) => +q.toFixed(n)).join(', '); say(`beam ${l(at)}`, `[LIGHT_...]\nDESCRIPTION = a lamp's beam\nPOSITION = ${l(at)}\nDIRECTION = ${l(unit(dir), 4)}\nSPOT = ${spot}\nSPOT_SHARPNESS = 0.5\nRANGE = ${reach}\nRANGE_GRADIENT_OFFSET = 0.1\nCOLOR = ${l(lampOf(colour, power))}\nFADE_AT = 700\nFADE_SMOOTH = 150\nSHADOWS = 0\nVOLUMETRIC_LIGHT = 1\nCONDITION = ${NIGHT}\n`); };
  const turn = (node, rate, sway = 0) => { if (!/^\w+$/.test(node) || !Number.isFinite(rate) || !Number.isFinite(sway)) throw new Error(`fx: "${node}" cannot turn at ${rate}, ${sway}`); turning.push(`  { node = ac.findNodes('${node}'), rate = ${rate}${sway ? `, sway = ${sway}` : ''} },`); script(); };
  // AFAR: as strong as the eye liked them from the canyon's rim. A place is measured to its middle, so all its lamps settle together; away from GONE metres past its outermost lamp, whole at WHOLE, and never faster than a few seconds
  const afar = (lamps) => { if (!lamps.length) return; for (const l of lamps) finite('a lamp', l.at, l.colour, l.power, l.reach); const c = [0, 1, 2].map((k) => lamps.reduce((s, l) => s + l.at[k], 0) / lamps.length), r = Math.max(...lamps.map((l) => Math.hypot(l.at[0] - c[0], l.at[2] - c[2]))), n = (v) => v.map((q) => +q.toFixed(2)).join(', ');
    places.push(`  { at = vec3(${n(c)}), gone = ${Math.round(r + AFAR.gone)}, whole = ${Math.round(r + AFAR.whole)}, now = 0, lamps = {\n${lamps.map((l) => `    { at = vec3(${n(l.at)}), colour = rgb(${n(l.wall ? ((c) => c.slice(0, 3).map((v) => v * c[3]))(lampOf(l.colour, l.power, l)) : l.colour.map((v) => v * AFAR.strength * l.power))}), reach = ${Math.round(l.reach)} },`).join('\n')}\n  } },`); script(); };
  const script = () => { say('script', `[SCRIPT_...]\nSCRIPT = ${SCRIPT}\n`); file({ name: SCRIPT, data: Buffer.from(scriptOf(turning, places)) }); };
  const clock = (name, at, half, tall = 4) => [['clock', 'v', 0], ['clockside', 'u', 1]].map(([what, way, k]) => { const m = mesher(); m.ribbon([0, 1].map((v) => ({ mid: [at[0] + half[0] * 2.4 * k, at[1] + tall * v, at[2] + half[2] * 2.4 * k], half, v }))); return m.done(`${name}_${what}`, flowing(what, { way, gain: 1 })); });
  return { sheet, steps, run, jets, river, steamCards, steamSmoke, wires, shaft, beam, air, foam, froth, rings, hot, lampBeam, turn, afar, clock };
}
const AFAR = { strength: 12 / 2.6, gone: 150, whole: 800, seen: 4000 };   // strength: what a lamp's was, for its power, when it was liked from afar. That is for masts that light the ground; a flood that washes a wall (`wall`) gives what the hub's gives there, from afar as from near
// -- the script. A lamp is made when its place is far enough to need it and taken away when it is not, so near by it costs one distance a place
function scriptOf(turning, places) {
  return `-- written by the track builder: what turns, turned about its own upright; and the lamps of a place that are bright from afar and settle as one comes near
local turning = {
${turning.join('\n')}
}
local places = {
${places.join('\n')}
}
local function settle(p, share)
  if share < 0.01 then
    if p.lit then for _, l in ipairs(p.lit) do l:dispose() end p.lit = nil end
    return
  end
  if not p.lit then
    p.lit = {}
    for i, l in ipairs(p.lamps) do
      local s = ac.LightSource(ac.LightType.Regular)
      s.position, s.range, s.rangeGradientOffset, s.diffuseConcentration = l.at, l.reach, 0.1, 0.85
      s.fadeAt, s.fadeSmooth, s.shadows, s.affectsCars, s.showInReflections = ${AFAR.seen}, 500, false, false, false
      p.lit[i] = s
    end
  end
  for i, l in ipairs(p.lamps) do p.lit[i].color = l.colour * share end
end
function script.update(dt)
  local sim = ac.getSim()
  for _, q in ipairs(turning) do
    local a = (sim.gameTime * q.rate) % (2 * math.pi)
    q.node:setRotation(vec3(0, 1, 0), q.sway and q.sway * math.cos(a) or a)
  end
  if #places == 0 then return end
  local night = math.saturate((ac.getSunAngle() - 87) / 2)
  for _, p in ipairs(places) do
    local want = night * math.smoothstep(math.saturate((sim.cameraPosition:distance(p.at) - p.gone) / (p.whole - p.gone)))
    p.now = p.now + (want - p.now) * math.min(1, dt / 2)
    settle(p, p.now)
  end
end
`;
}
module.exports = { openFx, AFAR, RISE, LIFE, SCRIPT, G };
