// world_steer_axle.test.js: node --test test/world_steer_axle.test.js. The showroom's steered parts (app/home/world/kn5car.js assemblyOf) hold no
// axle: a drive shaft hung under a WHEEL_ dummy (under its rim) reaches far inboard from the tyre, and steering it with the wheel swung it out of the
// body. It stays on the body, on the front wheels and the rear ones alike; the tyre, the rim and a small part inside the tyre's faces still turn.
// No car file is used: the car is a kn5 the builder's own writer makes.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readCar, assemblyOf, mergeByMaterial } = require('../app/home/world/kn5car.js');
const { writeKn5 } = require('../src/export/kn5write.js');

const I16 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const tr = (t) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, t[0], t[1], t[2], 1];
const box = (name, P) => ({ type: 'mesh', name, material: 0, positions: new Float32Array(P.flat()), normals: new Float32Array(P.flatMap(() => [0, 1, 0])),
  uvs: new Float32Array(P.flatMap(() => [0, 0])), indices: new Uint16Array([0, 1, 2]), castShadows: true, visible: true, transparent: false, renderable: true });
const bytesOf = (buf) => new Uint8Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const CORNERS = ['LF', 'RF', 'LR', 'RR'], STEERED = (t) => t >= 1 && t <= 8;

// each corner: a SUSP_ with its hub, and beside it a WHEEL_ with a 0.24 m tyre, a rim dummy holding the rim, a nut inside the tyre's faces, and a
// shaft 0.06 m across reaching from 0.09 to 0.92 m inboard (in -x on the left, +x on the right); oneSide keeps only the left wheels
function axleScene(oneSide = false) {
  const corner = (s, x, z) => {
    const inb = -Math.sign(x);
    return [
      { type: 'dummy', name: `SUSP_${s}`, matrix: tr([x, 0.35, z]), children: [box(`hub_${s}`, [[-0.15, 0.3, 0], [0.15, -0.3, 0], [0, 0, 0.3]])] },
      { type: 'dummy', name: `WHEEL_${s}`, matrix: tr([x, 0.35, z]), children: [
        box(`tyre_${s}`, [[-0.12, 0.33, 0], [0.12, -0.33, 0], [0, 0, 0.33]]),
        { type: 'dummy', name: `rim_${s}`, matrix: I16.slice(), children: [
          box(`rimmesh_${s}`, [[-0.1, 0.2, 0], [0.1, -0.2, 0], [0, 0, 0.2]]),
          box(`nut_${s}`, [[0, 0.04, 0], [0.05 * inb, -0.04, 0], [0, 0, 0.04]]),
          box(`shaft_${s}`, [[0.09 * inb, 0.03, 0], [0.92 * inb, -0.03, 0], [0.92 * inb, 0, 0.03]]) ] } ] },
    ];
  };
  const at = { LF: [0.8, 1.4], RF: [-0.8, 1.4], LR: [0.8, -1.4], RR: [-0.8, -1.4] };
  const kids = [box('body', [[0, 0.5, 0], [1, 0.5, 0], [0, 0.5, 1]])];
  for (const s of oneSide ? ['LF', 'LR'] : CORNERS) kids.push(...corner(s, ...at[s]));
  return { textures: [], materials: [{ name: 'm', shader: 'ksPerPixel', alphaBlend: 0, alphaTested: false, depthMode: 0, props: [], samplers: [] }],
    root: { type: 'dummy', name: 'car', matrix: I16.slice(), children: kids } };
}
const load = (oneSide) => { const car = readCar(bytesOf(writeKn5(axleScene(oneSide)))), a = assemblyOf(car); return { car, ...a, by: (n) => a.tagOf(car.meshes.find((m) => m.name === n)) }; };

test('the steered parts hold no axle: a shaft under a front wheel stays on the body', () => {
  const { by } = load();
  for (const s of ['LF', 'RF']) assert.equal(STEERED(by(`shaft_${s}`)), false, `${s}: its shaft steers`);
});

test('the steered parts hold no axle: a shaft under a rear wheel stays on the body', () => {
  const { by } = load();
  for (const s of ['LR', 'RR']) assert.equal(STEERED(by(`shaft_${s}`)), false, `${s}: its shaft steers`);
});

test('the tyre, the rim and a small part inside the tyre\'s faces still turn and roll with their wheel; the hub still steers', () => {
  const { by } = load();
  CORNERS.forEach((s, q) => assert.deepEqual([`tyre_${s}`, `rimmesh_${s}`, `nut_${s}`, `hub_${s}`].map(by), [1 + q, 1 + q, 1 + q, 5 + q], s));
});

test('a held shaft is counted as held, not as the wheel\'s; the wheel\'s radius is its tyre\'s; it merges as body', () => {
  const { car, corners, tagOf } = load();
  for (const c of corners) {
    assert.deepEqual([c.wheel.meshes, c.wheel.verts, c.wheel.held], [3, 9, 1], c.name);
    assert.ok(Math.abs(c.wheel.r - 0.33) < 1e-6, `${c.name} r ${c.wheel.r}`);
  }
  const m = mergeByMaterial(car.meshes, tagOf);
  assert.equal([...m.groups[0].wheel].filter((t) => t === 0).length, 3 + 4 * 3, 'the body and the four shafts');
});

test('with wheels on one side only, inboard is not known, and the shaft turns with its wheel', () => {
  const { by, corners } = load(true);
  assert.deepEqual([by('shaft_LF'), by('shaft_LR')], [1, 3]);
  assert.deepEqual([corners[0].wheel.held, corners[2].wheel.held], [0, 0]);
});
