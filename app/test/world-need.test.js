'use strict';
// app/home/world/areas/need.js: a place is made only once somebody is about to see it; areas/index.js: the loader that goes by it.
const { test } = require('node:test'), assert = require('node:assert/strict'), path = require('path'), { pathToFileURL } = require('url');
const at = (p) => import(pathToFileURL(path.join(__dirname, '..', p)).href);
const TABLE = { land: 'm', hub: ['a'], roof: ['r'], protos: ['a', 'p'], shots: { one: ['b'], two: ['c', 'b'] } }, ALL = [['a', 'b', 'c', 'd', 'p'], ['r']];
const made = async (more = {}) => (await at('home/world/areas/need.js')).createNeed({ table: TABLE, mark: 'm', all: ALL, back: { a: 0, r: 90 }, coming: () => ['two', 'one'], ...more });

test('the hub first, then the cued shot, the way to the protos, the roof and the coming shots in their order', async () => { const n = await made(); assert.deepEqual(n.groups({ shot: 'one' }), [['a'], ['b'], ['a', 'p'], ['r'], ['c', 'b'], ['b']]); assert.ok(!n.groups().flat().includes('d')); });
test('an eye out in the land needs every place', async () => { const n = await made(); assert.equal(n.where({ x: 500, y: 2, z: 0 }), 'out'); assert.equal(n.where({ x: 10, y: 40, z: 0 }), 'out'); assert.deepEqual(n.groups({ at: 'out' }), ALL); });
test('the hub, the way to the protos and the place itself are not out in the land', async () => { const n = await made(); assert.equal(n.where({ x: 0, y: 2, z: 40 }), 'hub'); for (const x of [70, 90, 115]) assert.equal(n.where({ x, y: 3, z: 2 }), 'protos'); assert.equal(n.where({ x: 70, y: 3, z: 26 }), 'out'); assert.equal((await made({ back: null })).where({ x: 90, y: 3, z: 0 }), 'out'); });
test('a table of another land, a broken one or none: every place, and no shot is known', async () => { for (const table of [{ ...TABLE, land: 'x' }, { ...TABLE, hub: null }, { ...TABLE, shots: { one: [3] } }, null]) { const n = await made({ table }); assert.equal(n.known, false); assert.deepEqual(n.groups(), ALL); assert.equal(n.of('one'), null); } });
test('a shot without a row stands in the hub', async () => { assert.deepEqual((await made()).of('round the car'), ['a']); });

const place = { x: 0, y: 0, z: 0, heading: 0, swap: 100, footprint: { r: 1 } }, turn = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
async function rig(wanted, names = ['a', 'b', 'c']) {
  const THREE = await at('vendor/three/build/three.webgpu.js'), I = await at('home/world/areas/index.js'), built = [], near = []; let rests = 0;
  const h = I.loadAreas({ ctx: { THREE, sun: () => ({}), breathe: async () => {}, others: {} }, parent: new THREE.Scene(), compile: async () => {}, order: names, plan: Object.fromEntries(names.map((n) => [n, place])), wanted, onRest: () => { rests++; },
    modules: Object.fromEntries(names.map((n) => [n, async () => ({ build: async () => { built.push(n); if (n === 'x') throw new Error('broken'); return { group: new THREE.Group(), near: async () => { near.push(n); return new THREE.Group(); } }; } })])) });
  return { h, built, near, rests: () => rests };
}
test('the loader makes what is needed, in that order, rests, and goes on when more is', async () => { let need = [['b']]; const { h, built, rests } = await rig(() => need); await turn(); assert.deepEqual(built, ['b']); assert.ok(h.resting()); assert.equal(rests(), 1);
  h.wake(); await turn(); assert.deepEqual(built, ['b'], 'nothing new is needed'); need = [['b'], ['c']]; h.wake(); assert.ok(!h.resting()); await turn(); assert.deepEqual(built, ['b', 'c']); assert.equal(rests(), 2); need = [['a', 'b', 'c']]; h.wake(); await h.done; assert.deepEqual(built, ['b', 'c', 'a']); assert.ok(h.resting()); });
test('a loader that rests ends when the hub is closed', async () => { const { h, built } = await rig(() => []); await turn(); h.dispose(); await h.done; assert.deepEqual(built, []); });
test('a place stands once it is in or was left out', async () => { let need = [['b']]; const e = console.error; console.error = () => {}; try { const { h } = await rig(() => need, ['b', 'x']); await turn(); assert.equal(h.stands('b'), true); assert.equal(h.stands('x'), false); need = [['x']]; h.wake(); await turn(); assert.equal(h.stands('x'), true); assert.equal(h.near('x'), null); } finally { console.error = e; } });
test('a close version asked for before its place stands is made as soon as it does', async () => { let need = []; const { h, near } = await rig(() => need); await turn(); assert.equal(h.near('b'), false, 'there is such a place'); assert.equal(h.near('nowhere'), null); h.near('b', true); need = [['b', 'c']]; h.wake(); await turn(); assert.deepEqual(near, ['b']); assert.equal(h.near('b'), true);
  const far = await rig(() => need); far.h.nearAt([0, 0, 0], true); await turn(); assert.deepEqual(far.near.sort(), ['b', 'c'], 'and round an eye that was asked for'); });
