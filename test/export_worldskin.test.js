// export_worldskin.test.js: node --test test/export_worldskin.test.js. The hub's land painted for the game (src/export/worldskin.js): that the colours are the hub's own,
// that near and far are one colour, and that a picture has no hole. How the game multiplies its pictures is written out here as worldskin.js's head says it was read.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const K = require('../src/export/worldskin.js'), { validateScene } = require('../src/export/scene.js'), { ddsLevel } = require('../src/texture/dds.js');

const OUTSIDE = path.join(__dirname, '..', 'app', 'home', 'world', 'outside'), HUB = fs.readFileSync(path.join(OUTSIDE, 'landskin.js'), 'utf8'), FLOOR = fs.readFileSync(path.join(OUTSIDE, 'grounds.js'), 'utf8');
const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} against ${b}`);
const toLinear = (s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);

const toLinearX = toLinear;   // (past white as well)

// places of the real land, in three kinds: flat sand, slopes, walls
let kinds = null;
async function places() {
  if (kinds) return kinds;
  const { parseLand } = await import(pathToFileURL(path.join(OUTSIDE, 'land.js')).href), { openLand, HALVES } = await import(pathToFileURL(path.join(OUTSIDE, 'landfile.js')).href), land = parseLand(await openLand(HALVES.map((f) => fs.readFileSync(path.join(OUTSIDE, f)))));
  const out = { flat: [], slope: [], wall: [] };
  for (const t of land.tiles) for (let j = 2; j < 128; j += 5) for (let i = 2; i < 128; i += 5) { const x = t.x0 + (i + 0.3) * t.step, z = t.z0 + (j + 0.6) * t.step, n = land.normalAt(x, z), k = 129 * j + i, kind = n[1] > 0.98 ? 'flat' : n[1] < 0.55 ? 'wall' : n[1] > 0.7 && n[1] < 0.9 ? 'slope' : null;
    if (kind) out[kind].push({ x, y: land.at(x, z), z, n, cover: t.cover ? [t.cover[2 * k] / 255, t.cover[2 * k + 1] / 255] : [0, 0] }); }
  const thin = (a) => Array.from({ length: 2500 }, (_, i) => a[Math.floor(i * a.length / 2500)]);
  for (const k of Object.keys(out)) { assert.ok(out[k].length > 200, `the land has ${out[k].length} places of the kind ${k}`); out[k] = thin(out[k]); }
  return kinds = out;
}
const sheet = (list, more = {}) => K.bake({ width: 50, height: 50, at: (u, v) => list[Math.floor(v * 50) * 50 + Math.floor(u * 50)], ...more });

// the hub's shader worked out in plain numbers: its own text, with the few words of three.js it uses. An eye 300 m straight above the place; the rock's broadest beds as from BEDS metres
class V { constructor(...v) { this.v = v; } }
const val = (a) => (a instanceof V ? a.v : [a]), zip = (f) => (...a) => { const p = a.map(val), n = Math.max(...p.map((q) => q.length)); return new V(...Array.from({ length: n }, (_, i) => f(...p.map((q) => (q.length === 1 ? q[0] : q[i]))))); };
const fn = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => a / b, max: Math.max, min: Math.min, abs: Math.abs, negate: (a) => -a };
for (const [k, f] of Object.entries({ lessThan: (a, b) => +(a < b), greaterThan: (a, b) => +(a > b), notEqual: (a, b) => +(a !== b), and: (a, b) => +(a && b), or: (a, b) => +(a || b), dot: null })) if (f) V.prototype[k] = function (b) { return zip(f)(this, b); };
V.prototype.toVar = function () { return new V(...this.v); }; V.prototype.assign = function (b) { const q = val(b); this.v = this.v.map((_, i) => (q.length === 1 ? q[0] : q[i])); return this; }; V.prototype.grad = function () { return this; }; V.prototype.dot = function (b) { return dot(this, b); };
for (const [k, f] of Object.entries(fn)) V.prototype[k] = function (...a) { return zip(f)(this, ...a); };
for (const s of ['x', 'y', 'z', 'r', 'g', 'b', 'a', 'xz', 'rgb']) Object.defineProperty(V.prototype, s, { get() { return new V(...[...s].map((c) => this.v['xyza'.includes(c) && c !== 'a' ? 'xyz'.indexOf(c) : 'rgba'.indexOf(c)])); } });
const vec = (...a) => new V(...a.flatMap(val)), wide = (n) => (...a) => { const v = a.flatMap(val); return new V(...(v.length === 1 ? Array(n).fill(v[0]) : v)); }, dot = (a, b) => { const p = val(a), q = val(b); return new V(p.reduce((s, x, i) => s + x * (q.length === 1 ? q[0] : q[i]), 0)); }, length = (a) => new V(Math.hypot(...val(a)));
const bilinear = ({ s, d }, ch, q) => { const [u, v] = q.v, x = u * s - 0.5, y = v * s - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, w = (n) => ((n % s) + s) % s, p = (m, n, c) => d[(w(n) * s + w(m)) * ch + c];
  return new V(...Array.from({ length: ch }, (_, c) => (p(i, j, c) * (1 - a) + p(i + 1, j, c) * a) * (1 - b) + (p(i, j + 1, c) * (1 - a) + p(i + 1, j + 1, c) * a) * b)); };
function hubSkin() {
  const tsl = { float: (a) => vec(a), vec2: wide(2), vec3: wide(3), dot, length, texture: (pic, q) => (pic ? bilinear(pic.levels[0], pic.ch, q) : new V(0.5, 0.5, 0.5, 0.5)), normalize: (a) => a.div(length(a)), abs: zip(Math.abs), sin: zip(Math.sin), mix: zip((a, b, t) => a + (b - a) * t),
    smoothstep: zip((a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }), mx_noise_float: (p) => new V(K.perlin(...p.v)) };
  // the face that is drawn is the one the point says; nothing else changes across a pixel
  const seen = new V(0, 0, 0), face = { n: [0, 1, 0] }, sides = () => { const [x, y, z] = face.n, a = Math.abs(y) < 0.9 ? [z, 0, -x] : [0, -z, y], l = Math.hypot(...a), t = a.map((v) => v / l); return [t, [y * t[2] - z * t[1], z * t[0] - x * t[2], x * t[1] - y * t[0]]]; }, slope = (k) => (a) => (a === seen ? new V(...sides()[k]) : new V(...val(a).map(() => (val(a).length === 2 ? 2 : 0))));
  Object.assign(tsl, { vec4: wide(4), If: (c, f) => { if (val(c)[0]) f(); }, select: (c, a, b) => (val(c)[0] ? a : b), positionView: seen, cameraWorldMatrix: { mul: (a) => new V(...a.v.slice(0, 3)) }, dFdx: slope(0), dFdy: slope(1), cross: (a, b) => { const [p, q] = [a.v, b.v]; return new V(p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]); } });
  // (a dot of 2 m on the ground: the wind's waves are finer than that, and in the game they are in the sand's own picture, look/ripples.js)
  tsl.TSL = { fract: zip((v) => v - Math.floor(v)), cos: zip(Math.cos) };
  const eye = new V(0, 0, 0), text = HUB.slice(HUB.indexOf('export function makeSkin')).replace('export function', 'return function').replace('smoothstep(120, 700, dCam)', `smoothstep(120, 700, float(${K.BEDS}))`), P = K.pictures(), pic = (c) => ({ c, n: null, mean: [1, 1, 1] });
  // each place's own ground: the text of grounds.js from its numbers on, over the same map
  const { HALF, MOST, GREENERY } = require('../app/home/world/outside/grounds_map.js'), G = P.grounds, layers = [G.lean, G.kinds], words = { ...tsl, HALF, MOST, GREENERY, map: 'the map', texture: (_, q) => ({ depth: (k) => bilinear(layers[k].levels[0], 4, q) }) };
  tsl.patternsAt = new Function(...Object.keys(words), `${FLOOR.slice(FLOOR.indexOf('const layer = '), FLOOR.indexOf('// what tools/hub-grounds.cjs works out')).replace(/export /g, '')}\n${/^export const SLAB = .*$/m.exec(FLOOR)[0].replace('export ', '')}\nreturn patternsAt;`)(...Object.values(words));
  const skin = new Function(...Object.keys(tsl), 'cameraPosition', text)(...Object.values(tsl), eye)({ pics: { noise: P.noise, sand: pic(P.sand), gravel: pic(P.gravel), cliff: pic(P.cliff) } });
  return (p) => { face.n = p.n; eye.v = [p.x, p.y + K.EYE, p.z]; return skin(new V(p.x, p.y, p.z), new V(...p.n), new V(...p.cover)).alb.v; };
}

test('the base is the hub shader\'s own colour for an eye at the distance chosen, on sand, slopes and walls', async () => {
  const hub = hubSkin(), all = await places(); let worst = 0, bent = 0;
  for (const list of Object.values(all)) for (let i = 0; i < list.length; i += 5) for (const cover of [list[i].cover, [0.6, 0.3]]) { const p = { ...list[i], cover }, a = hub(p), b = K.skinAt({ ...p, dot: 1e-4 }).base;
    for (let c = 0; c < 3; c++) worst = Math.max(worst, Math.abs(Math.min(1, a[c]) - b[c])); bent++; }
  assert.match(HUB, /smoothstep\(120, 700, dCam\)/, 'the hub\'s broadest beds still grow with distance by these numbers'); assert.ok(bent > 1000); assert.ok(worst < 1e-6, `${worst} apart`);
});
test('the drifts of tone are the hub\'s, byte for byte', () => {
  const text = HUB.slice(HUB.indexOf('export function driftPixels()'), HUB.indexOf('function drift()')).replace('export ', '');
  assert.ok(Buffer.from(new Function(`${text}; return driftPixels();`)()).equals(Buffer.from(K.drift())));
});
test('sand that is no land has the land\'s own colour where it lies on flat ground', async () => {
  const flat = (await places()).flat.filter((p) => p.y < 100 && p.cover[0] === 0 && p.cover[1] === 0); let n = 0;
  for (const p of flat) { const { base, mask } = K.skinAt({ ...p, n: [0, 1, 0] }), own = K.sandAt(p.x, p.z); if (mask[2] + mask[3] > 0) continue; n++; for (let c = 0; c < 3; c++) near(own[c], base[c], 1e-9, `${p.x}, ${p.z}`); } assert.ok(n > 200, `${n} places`);
});
test('a scan is read right: its mean, in linear light, is the one its list gives', () => {
  for (const [name, s] of Object.entries(K.SCANS)) { const { rgba } = K.readScan(fs.readFileSync(path.join(OUTSIDE, '..', 'assets', s.file))), n = rgba.length / 4;
    for (let c = 0; c < 3; c++) { let sum = 0; for (let i = 0; i < n; i++) sum += toLinear(rgba[4 * i + c] / 255); near(sum / n, s.mean[c], 0.002, `${name} ${'rgb'[c]}`); } }
});
test('every scan says who made it and under what licence', () => { for (const s of Object.values(K.SCANS)) { assert.equal(s.licence, 'CC0-1.0'); assert.ok(s.author && s.source && s.metres > 0); } });

for (const kind of ['flat', 'slope', 'wall']) test(`near and far are one colour on average: ${kind}`, async () => {
  const list = (await places())[kind], { base, mask } = sheet(list), M = K.materials({ name: 'land', baseTexture: 'b', maskTexture: 'm' }), tex = new Map(M.scans.map((t) => [t.name, ddsLevel(t.data)]));
  const num = (m, k) => m.props.find((p) => p.name === k).value[0], pic = (m, k) => tex.get(m.samplers.find((s) => s.name === k).texture), read = (t, u, v, c) => { const w = (q) => Math.floor((q - Math.floor(q)) * t.width); return t.rgba[4 * (w(v) * t.width + w(u)) + c] / 255; };
  const sun = (m) => num(m, 'ksDiffuse') / num(M.far, 'ksDiffuse'), shade = (m) => num(m, 'ksAmbient') / num(M.far, 'ksAmbient'), wall = kind === 'wall'; near(sun(M.wall), shade(M.wall), 1e-12, 'sun and shade alike');
  for (let c = 0; c < 3; c++) { let a = 0, b = 0, n = 0;
    for (let k = 0; k < 2500; k++) { const p = list[(49 - Math.floor(k / 50)) * 50 + k % 50], B = base.rgba[4 * k + c] / 255; assert.equal(base.rgba[4 * k + 3], 0, 'alpha lets the detail in');
      for (let s = 0; s < 4; s++) { const x = p.x + s * 0.37, z = p.z + s * 0.71; n++; b += B;
        if (wall) { const m = num(M.wall, 'detailUVMultiplier'); a += B * read(pic(M.wall, 'txDetail'), (x + z) / 6400 * m, p.y / 6400 * m, c) * sun(M.wall); }
        else a += B * ['R', 'G', 'B', 'A'].reduce((q, l, i) => q + mask.rgba[4 * k + i] / 255 * read(pic(M.floor, `txDetail${l}`), x * num(M.floor, `mult${l}`), z * num(M.floor, `mult${l}`), c), 0) * num(M.floor, 'magicMult') * sun(M.floor); } }
    near(a / n / (b / n), 1, 0.015, `${'rgb'[c]}, near over far`); }
});
test('the mask always sums to 1, in numbers and in bytes, and at a quarter of the size', async () => {
  const all = Object.values(await places()).flat();
  for (const p of all) { const { base, mask } = K.skinAt(p); near(mask.reduce((a, b) => a + b), 1, 1e-9, 'the shares'); assert.ok([...base, ...mask].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)); }
  for (const maskEvery of [1, 2, 5]) { const { mask } = sheet(all.filter((_, i) => i % 3 === 0), { maskEvery }); assert.equal(mask.width, 50 / maskEvery); for (let i = 0; i < mask.rgba.length; i += 4) assert.equal(mask.rgba[i] + mask.rgba[i + 1] + mask.rgba[i + 2] + mask.rgba[i + 3], 255); }
});
test('sand lies on the flat and cliff on the walls; a dry lake is clay', async () => {
  const { flat, wall } = await places(), mean = (l, c, more) => l.reduce((s, p) => s + K.skinAt({ ...p, ...more }).mask[c], 0) / l.length, low = flat.filter((p) => p.y < 100);
  assert.ok(mean(low, 0) + mean(low, 1) > 0.8); assert.ok(mean(wall, 2) > 0.8); assert.ok(mean(low, 3, { cover: [1, 0] }) > 0.95);
});
const P0 = { x: 40, y: 0, z: 40, n: [0, 1, 0], cover: [0, 0] }, WALL = { x: 900, y: 80, z: 40, n: [1, 0.05, 0], cover: [0, 0] };
test('a dot that shows no land takes the nearest painted one', () => {
  const { base, mask } = K.bake({ width: 8, height: 4, at: (u, v) => (v > 0.5 ? null : u < 1 / 8 ? P0 : u > 7 / 8 ? WALL : null) }), px = (img, x, y) => [...img.rgba.slice(4 * (y * 8 + x), 4 * (y * 8 + x) + 4)];
  assert.notDeepEqual(px(base, 0, 3), px(base, 7, 3));
  for (const img of [base, mask]) for (const y of [0, 1, 2, 3]) { assert.deepEqual(px(img, 2, y), px(img, 0, 3)); assert.deepEqual(px(img, 5, y), px(img, 7, 3)); }
});
test('light thrown back never runs into white: a bright bed stays brighter than the next, and the materials give back what the picture is dimmed by', () => {
  const list = Array.from({ length: 64 }, (_, i) => ({ ...WALL, y: 20 + 2 * i })), tint = [2.2, 2, 1.8], pic = (lit) => K.bake({ width: 8, height: 8, at: (u, v) => list[Math.floor(v * 8) * 8 + Math.floor(u * 8)], gain: K.GAIN, lit }).base.rgba, warm = pic(() => tint), cold = pic(() => [1, 1, 1]);
  let most = 0; const reds = new Set(); for (let i = 0; i < 64; i++) { most = Math.max(most, warm[4 * i]); reds.add(warm[4 * i]); for (let c = 0; c < 3; c++) { const [a, b] = [warm[4 * i + c], cold[4 * i + c]], round = tint[c] * 1.25 * (1 / (a + 14) + 1 / (b + 14)); near(toLinearX(a / 255 * K.GAIN) / toLinearX(b / 255 * K.GAIN), tint[c], round, 'the light laid in, to the rounding of two bytes'); } }
  assert.ok(most < 255); assert.ok(reds.size > 8, `${reds.size} reds`);
  const [a, b] = [1, K.GAIN].map((gain) => K.materials({ name: 'x', baseTexture: 'b', maskTexture: 'm', gain })), num = (m, k) => m.props.find((p) => p.name === k).value[0]; for (const kind of ['floor', 'wall', 'far']) for (const k of ['ksAmbient', 'ksDiffuse']) near(num(b[kind], k) / num(a[kind], k), K.GAIN, 1e-12, kind);
});
test('under a ledge of the scan it is darker, on flat sand never', () => {
  const shades = Array.from({ length: 200 }, (_, i) => K.skinAt({ ...WALL, y: 20 + i * 0.7, dot: 0.5 }).shade); assert.ok(Math.max(...shades) - Math.min(...shades) > 0.3); assert.ok(shades.every((v) => v > 0.2 && v < 1.8)); assert.equal(K.skinAt(P0).shade, 1);
});
test('where a wall turns a right angle the rock goes on from one side to the other, with no bars pressed into the turn', () => {
  let most = 0; for (const [X, Z] of [[-5600, -3300], [4200, -900], [-1500, 5200]]) for (const y of [40, 90, 150, 210]) { let was = null; for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI / 2, { base } = K.skinAt({ x: X + 5 * Math.sin(a), y, z: Z + 5 * Math.cos(a), n: [Math.sin(a), 0.05, Math.cos(a)], dot: 0.05 }); if (was) most = Math.max(most, ...base.map((v, c) => Math.abs(v - was[c]))); was = base; } }
  assert.ok(most < 0.12, `the colour jumps by ${most.toFixed(3)} in 5 cm`);   // pressed into bars it was 0.37
});
test('v = 0 is the bottom row of the picture', () => { const { mask } = K.bake({ width: 1, height: 2, at: (u, v) => (v < 0.5 ? WALL : P0) }); assert.ok(mask.rgba[4 + 2] > 250); assert.ok(mask.rgba[2] < 5); });
test('a picture with no land in it, and a place that is not a place, are refused', () => {
  assert.throws(() => K.bake({ width: 2, height: 2, at: () => null }), /shows any land/); assert.throws(() => K.bake({ width: 3, height: 3, at: () => P0, maskEvery: 2 }), /not a picture/);
  for (const bad of [{ x: NaN }, { y: Infinity }, { n: [0, 0, 0] }, { cover: [NaN, 0] }]) assert.throws(() => K.skinAt({ ...P0, ...bad }), /finite/);
});
test('the scans are evened: every channel\'s mean is the one tone, and little is cut', () => {
  for (const [name, s] of Object.entries(K.SCANS)) { const e = K.evenScan(K.readScan(fs.readFileSync(path.join(OUTSIDE, '..', 'assets', s.file)))); for (let c = 0; c < 3; c++) { let sum = 0; for (let i = c; i < e.rgba.length; i += 4) sum += e.rgba[i]; near(sum / (e.rgba.length / 4) / 255, K.TONE, 0.003, name); assert.ok(e.clipped[c] < 0.02, `${name}: ${e.clipped[c]} cut`); } }
});
test('a scan\'s relief is turned over for the game: up the picture is dark green', () => {
  const { rgba } = K.plainNormal({ width: 1, height: 1, rgba: new Uint8Array([0, 255, 0, 128]) }); assert.ok(rgba[1] < 5); near(rgba[0], 128, 1, 'x'); assert.equal(rgba[3], 255);
});
test('the materials pass the scene check, and lay each scan by its metres', () => {
  const M = K.materials({ name: 'land_0', baseTexture: 'base.dds', maskTexture: 'mask.dds', repeat: { sand: 4, gravel: 2, cliff: 8, clay: 5 }, span: 6400 }), num = (m, k) => m.props.find((p) => p.name === k).value[0], own = ['base.dds', 'mask.dds'].map((name) => ({ name, data: Buffer.from('x') }));
  validateScene({ textures: [...own, ...M.scans], materials: [M.floor, M.wall, M.far], root: { type: 'dummy', name: 'root', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], children: [] } });
  assert.deepEqual(['multR', 'multG', 'multB', 'multA'].map((k) => num(M.floor, k)), [0.25, 0.5, 0.125, 0.2]); assert.equal(num(M.wall, 'detailUVMultiplier'), 800); assert.equal(K.materials({ name: 'b', baseTexture: 'x', maskTexture: 'y' }).scans, M.scans);
  assert.throws(() => K.materials({ name: 'b', baseTexture: 'x', maskTexture: 'y', repeat: { sand: 0, gravel: 1, cliff: 1, clay: 1 } }), /sand/);
});
test('the sand\'s scan, which has the wind\'s ripples in it, lies on loose sand alone: hardly on damp soil, never on a dry lake, and not everywhere', () => {
  let full = 0, none = 0, n = 0; for (let x = -600; x <= 600; x += 40) for (let z = 400; z <= 1600; z += 40, n++) { const p = { x, y: 5, z, n: [0, 1, 0] }, r = K.skinAt(p).mask[0]; full += r > 0.9; none += r < 0.05; assert.ok(K.skinAt({ ...p, cover: [0, 1] }).mask[0] <= r * 0.21); assert.ok(K.skinAt({ ...p, cover: [1, 0] }).mask[0] < 1e-9); }
  assert.ok(full > n * 0.1 && none > n * 0.1, `${full} full and ${none} bare of ${n}`);
});
