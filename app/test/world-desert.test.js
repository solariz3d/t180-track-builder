// world-desert.test.js: node --test app/test/world-desert.test.js. The high desert round the hub (app/home/world/outside/): the ruler and the
// props' sizes in it (sizes.js), where the props stand (scatter.js), and the light for a sun height (sky.js). The drawing (desert.js) needs the GPU and
// is seen in stills, not here.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../home/world/outside/sizes.js');
const { scatter, tilesOf, TILE_SECTORS, BANDS } = require('../home/world/outside/scatter.js');
const { TODS, ANCHORS, skyAt } = require('../home/world/outside/sky.js');

const FIELD = { x: -833, z: -1708, r: S.m('field', 'outer')[0] };
const KEEP = 120;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

test('a size in metres is its car lengths times the ruler', () => {
  assert.equal(S.CL, 5.6);
  const [lo, hi] = S.m('joshua', 'h');
  assert.ok(near(lo, S.SIZES.joshua.h[0] * S.CL) && near(hi, S.SIZES.joshua.h[1] * S.CL));
  assert.ok(near(S.m('tower', 'h')[0], 194.88, 1e-6));
});

test('every prop size is a [min, max] pair of positive car lengths, min first', () => {
  for (const [prop, keys] of Object.entries(S.SIZES)) for (const [key, v] of Object.entries(keys)) {
    if (key === 'src') { assert.equal(typeof v, 'string', `${prop}.src`); continue; }
    assert.ok(Array.isArray(v) && v.length === 2 && v.every((x) => Number.isFinite(x) && x > 0) && v[0] <= v[1], `${prop}.${key}`);
  }
});

test('asking for a size that does not exist throws', () => {
  assert.throws(() => S.m('palm', 'h'), /no palm\.h/);
  assert.throws(() => S.m('joshua', 'src'), /no joshua\.src/);
});

test('the same seed places the same desert, another seed another', () => {
  const a = scatter({ seed: 51, keep: KEEP, field: FIELD }), b = scatter({ seed: 51, keep: KEEP, field: FIELD }), c = scatter({ seed: 52, keep: KEEP, field: FIELD });
  assert.deepEqual(a.creosote, b.creosote);
  assert.deepEqual(a.joshua, b.joshua);
  assert.notDeepEqual(a.creosote.slice(0, 50), c.creosote.slice(0, 50));
});

test('nothing stands inside the hub keep, and no plant or rock inside the fence', () => {
  const d = scatter({ seed: 51, keep: KEEP, field: FIELD }), fenceR = FIELD.r + 25;
  for (const kind of ['creosote', 'joshua', 'boulder', 'field']) for (const [x, z] of d[kind]) assert.ok(Math.hypot(x, z) >= KEEP, `${kind} at ${Math.hypot(x, z).toFixed(1)} m`);
  for (const kind of ['creosote', 'joshua', 'boulder']) for (const [x, z] of d[kind]) assert.ok(Math.hypot(x - FIELD.x, z - FIELD.z) >= fenceR, `${kind} inside the fence`);
  for (const [x, z] of d.field) assert.ok(Math.hypot(x - FIELD.x, z - FIELD.z) <= FIELD.r + 1e-6, 'a mirror outside its field');
});

test('every placed prop is sized inside its range on the ruler', () => {
  const d = scatter({ seed: 51, keep: KEEP, field: FIELD });
  const within = (v, [lo, hi]) => v >= lo - 1e-9 && v <= hi + 1e-9;
  assert.ok(d.creosote.every(([, , h]) => within(h, S.m('creosote', 'h'))), 'creosote height');
  assert.ok(d.joshua.every(([, , h]) => within(h, S.m('joshua', 'h'))), 'Joshua tree height');
  assert.ok(d.boulder.every(([, , h]) => within(h, S.m('boulder', 'h'))), 'boulder height');
  assert.ok(d.creosote.every(([, , h, w]) => within(w / h, S.SIZES.creosote.wOverH)), 'creosote spread');
});

test('the heliostat field holds about as many mirrors as the real plant it is sized from', () => {
  const n = scatter({ seed: 51, keep: KEEP, field: FIELD }).field.length;
  assert.ok(n > 9500 && n < 11000, `${n} mirrors`);
});

test('no mirror hangs over ground that something else has taken, a river for one', () => {
  const river = (x) => Math.abs(x - FIELD.x) < 20, land = { normalAt: () => [0, 1, 0], pathOff: () => 1e3, pathHalf: 3, pathEnd: 1, taken: river };
  const d = scatter({ seed: 51, keep: KEEP, field: FIELD, land }), half = S.m('heliostat', 'w')[0] / 2;
  assert.deepEqual(d.field.filter(([x]) => river(x - half) || river(x) || river(x + half)), []);
});

test('scatter refuses a missing field or a keep that is not a distance', () => {
  assert.throws(() => scatter({ seed: 51, keep: KEEP }), /field needs/);
  assert.throws(() => scatter({ seed: 51, keep: KEEP, field: { x: 0, z: NaN, r: 10 } }), /field needs/);
  assert.throws(() => scatter({ seed: 51, keep: -1, field: FIELD }), /keep must be/);
});

test('the cull tiles hold every prop exactly once, each tile one sector of one ring', () => {
  const list = scatter({ seed: 51, keep: KEEP, field: FIELD });
  for (const pts of [list.creosote, list.boulder, list.joshua, list.field, list.fence]) {
    const tiles = tilesOf(pts), seen = new Array(pts.length).fill(0);
    assert.ok(tiles.length > 1 && tiles.length <= 2 * TILE_SECTORS, `${tiles.length} tiles`);
    for (const t of tiles) {
      assert.ok(t.length > 0, 'no empty tile');
      const sec = (i) => Math.floor(((Math.atan2(pts[i][1], pts[i][0]) / (2 * Math.PI)) + 1) % 1 * TILE_SECTORS), out = (i) => Math.hypot(pts[i][0], pts[i][1]) >= BANDS[0].r1;
      for (const i of t) { seen[i]++; assert.equal(sec(i), sec(t[0])); assert.equal(out(i), out(t[0])); }
    }
    assert.ok(seen.every((n) => n === 1), 'every index in exactly one tile');
  }
});

test('tiling nothing gives no tiles, and a point with no finite place throws', () => {
  assert.deepEqual(tilesOf([]), []);
  assert.throws(() => tilesOf([[0, NaN]]), /no finite x and z/);
  assert.throws(() => tilesOf([null]), /no finite x and z/);
  assert.throws(() => tilesOf('x'), /needs a list/);
  assert.throws(() => tilesOf([[1, 1]], 0), /sectors must be/);
});

test('each set time holds exactly at its anchor height', () => {
  for (const [el, name] of ANCHORS) { const k = skyAt(el); for (const f of ['zen', 'hor', 'oSun', 'night', 'fogK']) assert.deepEqual(k[f], TODS[name][f], `${name}.${f}`); }
});

test('beyond the anchors the light holds at night or noon', () => {
  assert.deepEqual(skyAt(-40).zen, TODS.night.zen);
  assert.equal(skyAt(-40).oSun, 0);
  assert.deepEqual(skyAt(70).zen, TODS.noon.zen);
  assert.equal(skyAt(70).oSun, TODS.noon.oSun);
});

test('between two anchors the light is a straight blend, with no jump', () => {
  const mid = (3 + 20) / 2;
  assert.ok(near(skyAt(mid).oSun, (TODS.dusk.oSun + TODS.noon.oSun) / 2, 1e-12));
  const steep = Math.max((TODS.dusk.oSun - TODS.night.oSun) / 11, (TODS.noon.oSun - TODS.dusk.oSun) / 17) * 0.25;   // a quarter degree's step on the steeper of the two lines
  let prev = skyAt(-12).oSun;
  for (let el = -12; el <= 30; el += 0.25) { const o = skyAt(el).oSun; assert.ok(o >= prev - 1e-12 && o - prev < 1.4 * steep, `oSun at ${el}`); prev = o; }
});

test('a sun height that is not a number throws', () => {
  assert.throws(() => skyAt(NaN), /finite number/);
  assert.throws(() => skyAt(undefined), /finite number/);
});
