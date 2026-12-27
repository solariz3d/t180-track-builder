// worldglow.js: WHAT A LAMP LIGHTS, SEEN FROM AFAR WITHOUT THE LAMP. The patch has room for some two hundred lamps at once, the cars' among them (its shaders: 640 rows, three a lamp), and the hub's world has twelve hundred. So a lamp
// burns only near by (rules.js endOf), and past that the ground and the walls it lit give the same light themselves: a thin sheet over what the game draws there from afar, which adds what those lamps gave. A script brings the
// sheet up while the settings let the lamps go, so that nothing steps. It is made from a finished track folder, so it lies on whatever that folder holds.
//
//   lampsOf(text)  -> [{ at, light: [r, g, b], reach, spot, end, smooth }]   the lamps of a settings file that burn by night. light: linear, as it falls close by. One lit at any hour hangs under the ground and is seen by nobody afar
//   givenAt(lamp, p, n) -> 0 to 1       how much of a lamp's light a surface at p that looks along n gets: the patch's own sum, read in its shaders
//   openGlow(lamps) -> { add(bytes, name), done() }      add: a kn5 of the track, one after another, so that only one is in memory; done -> { scene, ini, lua, said }: the sheets, the settings' lines and the script
//   litInto(track, from)                 the same for a track folder and the folder world-fx.cjs wrote, which has them after it
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { decodeDds } = require('../lookmatch/dds.js'), { readScan } = require('./worldskin.js'), { encodeDds } = require('../texture/dds.js'), { FIT, CURVE, GLOW, LAMPS, BEAMS } = require('./look/rules.js');
const NIGHT = 'NIGHT_SMOOTH', CELL = 120, LIMIT = 32000, I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], FAR_END = 20000;
// two shapes of each: the ones the game draws at `see` metres, shown from..to. lift: m off the surface, more where the game tells depths apart less finely. fine: how small a piece is, as a share of a lamp's reach, and never under `least` m; dot: m2, a piece of a thing smaller than that is less than a dot from there
const STEPS = [{ see: 600, to: 1000, lift: 0.5, fine: 0.2, least: 8, dot: 0.04 }, { see: 1800, to: FAR_END, lift: 2, fine: 0.4, least: 14, dot: 0.4 }], FAINT = 0.02, SEEN = 6000, COVER = 0.001;   // COVER: a road with less light than is kept hides the land under it all the same, down to this share. FAINT: of the brightest in its group; less is not seen beside it. SEEN: m, past which what a small lamp lights is less than a dot
// a place that goes over to its far shape further off than the first step ends (the grandstand at 1,300 m) keeps the first step's sheet till there, and the second's begins there: else the far shape's light lay over the near one's walls.
// Told to the next STAGE m, and only where a far shape does begin (begins: where shapes of that file do): a sheet for every distance at which some small thing ends would be a piece to draw for each
const STAGE = 100, swapOf = (m, k, begins) => { const at = k ? m.from : m.to, end = STEPS[0].to; return at > end && at < STEPS[1].see && begins.has(at) ? Math.max(end, Math.round(at / STAGE) * STAGE) : end; };
const PIC = 'fx_lit.dds', KINDS = 32, MARK = '; what the lamps lit, from afar', SKIP = /glow|water|glass|leaf|net|mirror|^fx_|light$/i;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], up = (v) => Math.max(0, v) ** CURVE, clamp = (v) => Math.min(1, Math.max(0, v));

function lampsOf(text) {
  const out = []; for (const s of String(text).replace(/\r/g, '').split(/^(?=\[)/m)) { if (!/^\[LIGHT_/.test(s)) continue; const says = (k) => (new RegExp(`^${k} *= *(.*?) *$`, 'm').exec(s) || [])[1], n = (k) => { const v = Number(says(k)); if (!Number.isFinite(v)) throw new Error(`worldglow: a lamp says no ${k}`); return v; };
    if (says('CONDITION') !== NIGHT) continue; const c = says('COLOR').split(',').map(Number); if (c.length !== 4 || !c.every(Number.isFinite)) throw new Error('worldglow: a lamp\'s colour is four numbers');
    for (const [, p] of s.matchAll(/^POSITION\w* *= *(.*)$/gm)) out.push({ at: p.split(',').map(Number), light: c.slice(0, 3).map((v) => up(v * c[3])), reach: n('RANGE'), spot: n('SPOT'), end: n('FADE_AT'), smooth: n('FADE_SMOOTH') }); }
  return out;
}
const SHARP = 0.2, ROUND = 0.85;   // as the settings say them: SPOT_SHARPNESS, DIFFUSE_CONCENTRATION
function givenAt(l, p, n) {
  const w = sub(l.at, p), d = Math.hypot(...w); if (d >= l.reach || d < 1e-6) return 0; const square = (w[0] * n[0] + w[1] * n[1] + w[2] * n[2]) / d, edge = Math.cos(l.spot * Math.PI / 360);
  return (clamp((1 - d / l.reach) / 0.9) * clamp(1 + ROUND * (square - 1)) * (l.spot ? clamp((w[1] / d - edge) / (1 - edge) / (1 - SHARP)) : 1)) ** 2;
}

// what is needed of a kn5: its pictures by where they lie, what each thing wears, and its meshes one by one
function readKn5(b, each) {
  let o = 6; const i32 = () => { o += 4; return b.readInt32LE(o - 4); }, f32 = () => { o += 4; return b.readFloatLE(o - 4); }, str = () => { const n = i32(); o += n; return b.toString('utf8', o - n, o); };
  if (b.toString('latin1', 0, 6) !== 'sc6969') throw new Error('worldglow: this is no kn5'); if (i32() > 5) i32(); const pictures = new Map(), worn = [];
  for (let k = i32(); k > 0; k--) { i32(); const name = str(), n = i32(); pictures.set(name, b.subarray(o, o + n)); o += n; }
  for (let k = i32(); k > 0; k--) { const m = { name: str(), shader: str(), clear: b[o] !== 0, props: {}, maps: {} }; o += 6; for (let p = i32(); p > 0; p--) { const n = str(); m.props[n] = f32(); o += 36; } for (let s = i32(); s > 0; s--) { const n = str(); i32(); m.maps[n] = str(); } worn.push(m); }
  const node = (M) => { const cls = i32(); str(); const kids = i32(); o += 1; if (cls === 1) { const l = Array.from({ length: 16 }, f32); M = l.map((_, i) => [0, 1, 2, 3].reduce((s, k) => s + l[(i & ~3) + k] * M[4 * k + (i & 3)], 0)); }
    else if (cls === 2) { o += 3; const points = i32(), P = o; o += points * 44; const count = i32(), X = o; o += count * 2; const wears = worn[i32()]; o += 4; const from = f32(), to = f32(), ball = [f32(), f32(), f32(), f32()], drawn = b[o++] === 1; if (drawn) each({ P, X, points, count, wears, from, to: to || Infinity, ball, M }); }
    else throw new Error(`worldglow: a node of class ${cls} in this kn5`); for (let k = 0; k < kids; k++) node(M); };
  node(I); if (o !== b.length) throw new Error(`worldglow: ${b.length - o} bytes left over in this kn5`); return pictures;
}

function openGlow(lamps) {
  const groups = new Map(); for (const l of lamps) { if (![...l.at, ...l.light, l.reach, l.end].every(Number.isFinite)) throw new Error('worldglow: a lamp hangs nowhere'); const side = l.end > 500 ? 4 * CELL : CELL, k = [l.end, l.smooth, Math.floor(l.at[0] / side), Math.floor(l.at[2] / side)].join(); if (!groups.has(k)) groups.set(k, { end: l.end, smooth: l.smooth, lamps: [] }); groups.get(k).lamps.push(l); }
  const list = [...groups.values()].map((g) => { const lo = [0, 1, 2].map((k) => Math.min(...g.lamps.map((l) => l.at[k]))), hi = [0, 1, 2].map((k) => Math.max(...g.lamps.map((l) => l.at[k]))), at = lo.map((v, k) => (v + hi[k]) / 2), r = Math.max(...g.lamps.map((l) => Math.hypot(...sub(l.at, at)) + l.reach)); return { ...g, at, r, reach: Math.min(...g.lamps.map((l) => l.reach)), steps: STEPS.map(pile) }; });
  let file = 0;
  const add = (bytes, name) => { file++; const seen = [], begins = new Set(), pics = readKn5(bytes, (m) => { begins.add(m.from); if (m.wears.clear || SKIP.test(m.wears.name) || m.wears.props.ksDiffuse === undefined) return; const j = STEPS.map((s) => m.from <= s.see && s.see < m.to); if (!j.some(Boolean)) return;
    const c = [0, 1, 2].map((k) => m.ball[0] * m.M[k] + m.ball[1] * m.M[4 + k] + m.ball[2] * m.M[8 + k] + m.M[12 + k]), near = list.filter((g) => Math.hypot(...sub(g.at, c)) < g.r + m.ball[3]); if (near.length) seen.push({ m, j, near }); }), small = new Map();
    // a thing's colour as it lies there: its own picture, small, by its factor. The scan over it is a grey about TONE, which a material makes up for: magicMult where there is one, else its own factor
    const picture = (n) => { if (!small.has(n)) { const p = pics.get(n); if (!p) throw new Error(`worldglow: ${name} wears ${n}, which is not in it`); small.set(n, smallOf(p, 512)); } return small.get(n); };
    for (const { m, j, near } of seen) { const { wears: w, M, P, X } = m, pic = picture(w.maps.txDiffuse), scan = w.maps.txDetail && w.props.useDetail ? meanOf(picture(w.maps.txDetail)) : [1, 1, 1], f = w.props.ksDiffuse * FIT, one = I.every((v, i) => v === M[i]), V = (q) => { const o = P + 44 * q, v = Array.from({ length: 8 }, (_, k) => bytes.readFloatLE(o + 4 * k)); if (one) return { p: v.slice(0, 3), n: v.slice(3, 6), u: v.slice(6) }; const by = (a, t) => [0, 1, 2].map((k) => a[0] * M[k] + a[1] * M[4 + k] + a[2] * M[8 + k] + t * M[12 + k]); return { p: by(v, 1), n: by(v.slice(3, 6), 0), u: v.slice(6) }; };
      const colour = (u) => dotOf(pic, u).map((v, k) => up(v * scan[k] * f));
      for (let t = 0; t < m.count; t += 3) { let T = null; const q = [0, 1, 2].map((k) => bytes.readUInt16LE(X + 2 * (t + k))), o = P + 44 * q[0], x = bytes.readFloatLE(o), z = bytes.readFloatLE(o + 8); for (const g of near) { if (one && far3(bytes, P, q, x, z, g)) continue; if (!T) T = q.map(V); const lamps = g.lamps.filter((l) => touches(T, l)); if (lamps.length) STEPS.forEach((s, k) => { if (j[k] && areaOf(T) > s.dot) split(T, lamps, Math.max(s.least, g.reach * s.fine), (tri, on) => lay(g.steps[k], swapOf(m, k, begins), tri, on, lamps, colour)); }); } } } };
  const lay = (into, swap, tri, on, lamps, colour) => { const c = colour([0, 1].map((k) => (tri[0].u[k] + tri[1].u[k] + tri[2].u[k]) / 3)), e = tri.map((_, v) => [0, 1, 2].map((k) => c[k] * lamps.reduce((s, l, i) => s + l.light[k] * on[i][v], 0))); into.push(file, swap, tri, e); };

  function done() {
    const meshes = [], materials = [], rows = [], said = { groups: 0, meshes: 0, triangles: 0, hidden: 0 };
    list.forEach((g, i) => { const most = Math.max(...g.steps.map((s) => s.most())); if (!most) return; const name = `fx_lit_${i}`, before = meshes.length;
      g.steps.forEach((held, k) => { const s = STEPS[k], all = held.all(COVER * FAINT * most), open = shown(all); said.hidden += all.length - open.length; for (const swap of [...new Set(open.map((t) => t.swap))].sort((a, b) => a - b)) { let at = new Map(), P = [], N = [], U = [], X = []; const flush = () => { if (X.length) meshes.push({ type: 'mesh', name: `FX_LIT_${i}_${k}_${meshes.length}`, material: name, positions: new Float32Array(P), normals: new Float32Array(N), uvs: new Float32Array(U), indices: new Uint16Array(X), lodIn: k ? swap : Math.max(0, Math.floor(g.end - g.smooth / 2 - g.r)), lodOut: k ? (g.end > 500 ? s.to : Math.min(s.to, SEEN)) : swap, castShadows: false, visible: true, transparent: true, renderable: true }); at = new Map(); P = []; N = []; U = []; X = []; };
        // (a file's v is 1 - a scene's)
        for (const t of open) { if (t.swap !== swap) continue; const top = t.e.map((e) => Math.max(...e)); if (Math.max(...top) < FAINT * most) continue; const sum = [0, 1, 2].map((c) => t.e[0][c] + t.e[1][c] + t.e[2][c]), v = rowOf(sum); if (P.length / 3 + 3 > LIMIT) flush();
          for (let q = 0; q < 3; q++) { const p = t.p[q].map((x, c) => x + t.n[q][c] * s.lift), u = (0.5 + 255 * (top[q] / most) ** (1 / CURVE)) / 256, key = `${p.map((x) => x.toFixed(2)).join()},${u.toFixed(4)},${v}`; if (!at.has(key)) { at.set(key, P.length / 3); P.push(...p); N.push(...t.n[q]); U.push(u, 1 - v); } X.push(at.get(key)); } } flush(); } });
      if (meshes.length === before) return; materials.push({ name, shader: 'ksPerPixel', alphaBlend: 1, alphaTested: false, depthMode: 1, props: Object.entries({ ksAmbient: 0, ksDiffuse: 0, ksSpecular: 0, ksSpecularEXP: 1, ksEmissive: [0, 0, 0], ksAlphaRef: 0 }).map(([n, v]) => ({ name: n, value: [].concat(v) })), samplers: [{ name: 'txDiffuse', slot: 0, texture: PIC }] });
      rows.push(`  { at = vec3(${g.at.map((v) => +v.toFixed(1)).join(', ')}), from = ${g.end - g.smooth / 2}, over = ${g.smooth}, power = ${+(most * BEAMS).toFixed(3)}, now = -1, sheet = ac.findMeshes('FX_LIT_${i}_?') },`); said.groups++; });
    said.meshes = meshes.length; said.triangles = meshes.reduce((n, m) => n + m.indices.length / 3, 0); if (!meshes.length) return { scene: null, ini: '', lua: '', said };
    const index = new Map(materials.map((m, i) => [m.name, i]));
    return { said, scene: { textures: [{ name: PIC, data: picOf() }], materials, root: { type: 'dummy', name: 'fx_lit', matrix: I, children: meshes.map((m) => ({ ...m, material: index.get(m.material) })) } }, lua: luaOf(rows),
      ini: `${MARK}\n[SHADER_REPLACEMENT_...]\nMATERIALS = fx_lit_?\nBLEND_MODE = ADD\nIS_TRANSPARENT = 1\nCAST_SHADOWS = 0\n\n[SCRIPT_...]\nSCRIPT = lit.lua\n` };
  }
  return { add, done, groups: list };
}
// a picture small: at four bytes a dot, in the old blocks, or in BC7
function smallOf(b, most) { const own = decodeDds(b, most); if (own) return own; if (b.toString('latin1', 84, 88) !== 'DX10') throw new Error('worldglow: a picture nobody here can read'); const sizes = Math.max(1, b.readUInt32LE(28)); let k = 0; for (let w = Math.max(b.readUInt32LE(12), b.readUInt32LE(16)); w > most && k < sizes - 1; w >>= 1) k++; return readScan(b, k); }
// lit triangles by the million: 29 numbers each, whose file, where its shape gives way to another, then each corner's place, normal and light. all(least): as objects again, those at least so bright
const WIDE = 29;
function pile() {
  let a = new Float32Array(WIDE * 64), n = 0; const three = (o) => [a[o], a[o + 1], a[o + 2]], corners = (o) => [three(o), three(o + 3), three(o + 6)], LIGHT = 20;
  return { push: (file, swap, tri, e) => { if (WIDE * (n + 1) > a.length) { const b = new Float32Array(2 * a.length); b.set(a); a = b; } const o = WIDE * n++; a[o] = file; a[o + 1] = swap; for (let v = 0; v < 3; v++) { a.set(tri[v].p, o + 2 + 3 * v); a.set(tri[v].n, o + 11 + 3 * v); a.set(e[v], o + LIGHT + 3 * v); } },
    most: () => { let m = 0; for (let i = 0; i < n; i++) for (let k = LIGHT; k < WIDE; k++) m = Math.max(m, a[WIDE * i + k]); return m; },
    all: (least) => { const out = []; for (let i = 0; i < n; i++) { const o = WIDE * i; let m = 0; for (let k = LIGHT; k < WIDE; k++) m = Math.max(m, a[o + k]); if (m >= least) out.push({ file: a[o], swap: a[o + 1], p: corners(o + 2), n: corners(o + 11), e: corners(o + LIGHT) }); } return out; } };
}
const areaOf = (T) => { const a = sub(T[1].p, T[0].p), b = sub(T[2].p, T[0].p); return Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / 2; };
const meanOf = (p) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < p.rgba.length; i += 64) { for (let k = 0; k < 3; k++) s[k] += p.rgba[i + k] / 255; n++; } return s.map((v) => v / n); };
const dotOf = ({ width: W, height: H, rgba }, [u, v]) => { const x = Math.min(W - 1, Math.floor((u - Math.floor(u)) * W)), y = Math.min(H - 1, Math.floor((v - Math.floor(v)) * H)), o = 4 * (y * W + x); return [rgba[o] / 255, rgba[o + 1] / 255, rgba[o + 2] / 255]; };
// most of a file is nowhere near: told from the bytes alone
const far3 = (b, P, q, x, z, g) => { let x0 = x, x1 = x, z0 = z, z1 = z; for (const k of [1, 2]) { const o = P + 44 * q[k], a = b.readFloatLE(o), c = b.readFloatLE(o + 8); x0 = Math.min(x0, a); x1 = Math.max(x1, a); z0 = Math.min(z0, c); z1 = Math.max(z1, c); } return x0 > g.at[0] + g.r || x1 < g.at[0] - g.r || z0 > g.at[2] + g.r || z1 < g.at[2] - g.r; };
const touches = (T, l) => [0, 1, 2].every((k) => Math.min(T[0].p[k], T[1].p[k], T[2].p[k]) < l.at[k] + l.reach && Math.max(T[0].p[k], T[1].p[k], T[2].p[k]) > l.at[k] - l.reach);
// a triangle cut across its longest side until it is small; what no lamp reaches is let go on the way
function split(T, lamps, size, give) {
  const side = [0, 1, 2].map((k) => Math.hypot(...sub(T[k].p, T[(k + 1) % 3].p))), long = Math.max(...side); if (long > size) { const near = lamps.filter((l) => touches(T, l)); if (!near.length) return; const k = side.indexOf(long), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], half = (p, q) => p.map((v, i) => (v + q[i]) / 2), mid = { p: half(a.p, b.p), n: half(a.n, b.n), u: half(a.u, b.u) }; split([a, mid, c], lamps, size, give); split([mid, b, c], lamps, size, give); return; }
  const on = lamps.map((l) => T.map((v) => givenAt(l, v.p, v.n))); if (on.some((r) => r.some((v) => v > 0))) give(T, on);
}
// THE LAND GOES ON UNDER A ROAD, and its sheet, being lifted, would come up through the tar: what looks up and has another file's floor close over it is left out
const OVER = [0.02, 2.2], BED = 3, EDGE = 1e-4;   // EDGE: a middle that lies on the line between two pieces of the road is over it, whichever way the numbers round
function shown(all) {
  const at = new Map(), cells = (t, f) => { const x = t.p.map((p) => p[0]), z = t.p.map((p) => p[2]); for (let i = Math.floor(Math.min(...x) / BED); i <= Math.floor(Math.max(...x) / BED); i++) for (let j = Math.floor(Math.min(...z) / BED); j <= Math.floor(Math.max(...z) / BED); j++) f(`${i},${j}`); }, flat = (t) => t.n[0][1] > 0.7, high = (t, x, z) => { const [a, b, c] = t.p, d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (!d) return null; const s = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d, r = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d; return s < -EDGE || r < -EDGE || s + r > 1 + EDGE ? null : a[1] + s * (b[1] - a[1]) + r * (c[1] - a[1]); };
  if (new Set(all.map((t) => t.file)).size < 2) return all; for (const t of all) if (flat(t)) cells(t, (k) => { if (!at.has(k)) at.set(k, []); at.get(k).push(t); });
  return all.filter((t) => { if (!flat(t)) return true; const c = [0, 1, 2].map((k) => (t.p[0][k] + t.p[1][k] + t.p[2][k]) / 3); return !(at.get(`${Math.floor(c[0] / BED)},${Math.floor(c[2] / BED)}`) || []).some((q) => { if (q.file === t.file) return false; const y = high(q, c[0], c[2]); return y !== null && y - c[1] > OVER[0] && y - c[1] < OVER[1]; }); });
}
// one picture for all: along it how bright, down it which colour, KINDS shares of green by KINDS of blue against red (at 16 of each a weak blue came out a quarter too strong). One size alone, for the smaller ones would run the colours together
const share = (v, red) => Math.round((KINDS - 1) * clamp(v / Math.max(red, 1e-9)) ** (1 / CURVE)), rowOf = ([r, g, b]) => (share(g, Math.max(r, g)) * KINDS + share(b, Math.max(r, g)) + 0.5) / (KINDS * KINDS);
function picOf() {
  const S = 256, H = KINDS * KINDS, rgba = new Uint8Array(S * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < S; x++) rgba.set([x, Math.round(x * Math.floor(y / KINDS) / (KINDS - 1)), Math.round(x * (y % KINDS) / (KINDS - 1)), 255], 4 * (y * S + x));
  const b = Buffer.from(encodeDds({ width: S, height: H, rgba })).subarray(0, 128 + S * H * 4); b.writeUInt32LE(1, 28); return b;
}
// A WEATHER HAS ONE NUMBER FOR ALL LAMPS AND ANOTHER FOR ALL THAT GLOWS, and a track's script can read neither, only which weather it is. BASE: the patch's own, in linear colour by night (weather/base/src/weather_application.lua: 0.004
// and 0.07); OWN: ours (air/style.js). Under any other the sheets are lit as under the patch's own, and may be too bright or too dark against the lamps they follow
const BASE = 0.004 / 0.07, OWN = LAMPS * 2.6 / GLOW.night;   // 2.6: the hub's own strength of a street lamp, which that air counts in
// share 0 to 1 of the light, and the glow for it goes through the power; a sheet is told only when it changes, and is not drawn at all by day or where its lamps burn
const luaOf = (rows) => `-- written by the track builder: what the lamps light, seen from afar. Each sheet comes up while the settings let its lamps go
local sheets = {
${rows.join('\n')}
}
local style = tostring(ac.INIConfig.cspModule(ac.CSPModuleID.WeatherFX):get('BASIC', 'IMPLEMENTATION', 'base'))
local scale = style:find('t180b_', 1, true) and ${+OWN.toFixed(5)} or ${+BASE.toFixed(5)}
function script.update(dt)
  local sim = ac.getSim()
  local night = math.saturate((ac.getSunAngle() - 87) / 2)
  for _, s in ipairs(sheets) do
    local want = night * math.saturate((sim.cameraPosition:distance(s.at) - s.from) / s.over)
    if math.abs(want - s.now) > 0.004 or (want ~= s.now and (want == 0 or want == 1)) then
      if (want > 0) ~= (s.now > 0) or s.now < 0 then s.sheet:setVisible(want > 0) end
      s.now = want
      local v = (s.power * scale * want) ^ ${+(1 / CURVE).toFixed(6)}
      s.sheet:setMaterialProperty('ksEmissive', vec3(v, v, v))
    end
  end
end
`;

const KN5 = 'fx_lit.kn5', LUA = 'lit.lua';
function litInto(track, from, say = () => {}) {
  const LAY = require('./fxlay.js'), { writeKn5 } = require('./kn5write.js'), settings = path.join(from, LAY.SETTINGS), listed = path.join(from, LAY.LIST), read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''), own = read(path.join(track, 'extension/ext_config.ini')), text = read(settings).split(MARK)[0].trimEnd(); if (!text) throw new Error(`worldglow: ${from} has no ${LAY.SETTINGS}`);
  const street = /^DESCRIPTION = street lamps/m.test(own), lamps = [...lampsOf(own), ...lampsOf(text), ...(street ? [] : lampsOf(read(path.join(from, LAY.STREET))))], glow = openGlow(lamps); if (!lamps.length) throw new Error('worldglow: no lamp burns by night here');
  const models = [...read(path.join(track, 'models.ini')).matchAll(/^FILE\s*=\s*(.+?)\s*$/gm)].map((m) => m[1]).filter((f) => !/^(fx_|ground\.kn5|wild_|roadside_(steel|net|lens))/.test(f)); if (!models.length) throw new Error(`worldglow: ${track} has no models`);
  for (const f of models) { glow.add(fs.readFileSync(path.join(track, f)), f); say(f); } const { scene, ini, lua, said } = glow.done(); if (!scene) throw new Error('worldglow: the lamps light nothing');
  fs.writeFileSync(path.join(from, KN5), writeKn5(scene)); fs.writeFileSync(path.join(from, LUA), lua); fs.writeFileSync(settings, Buffer.from(`${text}\n\n${ini}`.replace(/\r?\n/g, '\r\n')));
  const list = JSON.parse(read(listed)), once = (l, n) => [...l.filter((q) => q !== n), n]; fs.writeFileSync(listed, JSON.stringify({ ...list, models: once(list.models, KN5), beside: once(list.beside, LUA) })); return { ...said, lamps: lamps.length };
}
module.exports = { lampsOf, givenAt, openGlow, litInto, STEPS };
